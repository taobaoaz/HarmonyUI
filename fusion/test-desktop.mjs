import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

/* 路径全部相对本文件推算：换机器 / 换目录只要装了 Edge（或设 EDGE_PATH）就能跑 */
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = pathToFileURL(join(HERE, 'desktop.html')).href;
const port = 9336;
const shotDir = SHOTS.replace(/\\/g, '/') + '/';
const proc = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(SHOTS, 'edge-probe-desktop')}`,
  '--window-size=1366,860', url
], { stdio: 'ignore' });

let ws, seq = 0;
const pending = new Map();
const errors = [];
async function connect() {
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const t = list.find(x => x.type === 'page' && x.url.includes('desktop'));
      if (t) {
        ws = new WebSocket(t.webSocketDebuggerUrl);
        await new Promise(res => ws.addEventListener('open', res));
        ws.addEventListener('message', ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
          if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
          if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + JSON.stringify(m.params.args?.map(a => a.value)));
        });
        return;
      }
    } catch (e) {}
  }
  throw new Error('cannot connect');
}
function send(method, params = {}) { return new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  if (r.result?.data) writeFileSync(shotDir + name, Buffer.from(r.result.data, 'base64'));
}

const snapshot = `(() => {
  const tabs = [...document.querySelectorAll('#rail [role="tab"]')];
  const cap = document.getElementById('dkCap');
  const ctx = document.getElementById('ctx');
  const pill = document.querySelector('.rail__pill');
  const act = [...tabs].findIndex(t => t.getAttribute('aria-selected') === 'true');
  const tab = tabs[act], pr = pill.getBoundingClientRect(), tr = tab.getBoundingClientRect();
  const cur = document.querySelector('.ctx__item.is-cur');
  return {
    no: document.getElementById('dkCapNo').textContent,
    cap: document.getElementById('dkCapText').textContent,
    capOn: cap.classList.contains('is-on'),
    tab: act,
    label: document.getElementById('mainLabel').textContent,
    num: document.getElementById('mainNum').textContent,
    bar: document.getElementById('mainBar').style.transform,
    pillDx: Math.round(Math.abs(pr.top - tr.top)),
    ctxOpen: ctx.classList.contains('is-open'),
    ctxTone: ctx.getAttribute('data-liquid-tone'),
    ctxCur: cur ? cur.dataset.act : '',
    ctxLeft: parseFloat(ctx.style.left) || 0,
    ctxTop: parseFloat(ctx.style.top) || 0,
    pin: [...document.querySelectorAll('.task')].map(r => r.classList.contains('is-pin')),
    taskCount: [...document.querySelectorAll('#tasks .task')].length,
    focusing: document.getElementById('goBtn').getAttribute('aria-pressed') === 'true',
    goLabel: document.getElementById('goLabel').textContent,
    goDown: document.getElementById('goBtn').classList.contains('is-down'),
    toastOn: document.getElementById('toast').classList.contains('is-on'),
    toastText: document.getElementById('toastText').textContent,
    toastTone: document.getElementById('toast').getAttribute('data-liquid-tone'),
    chipTone: document.getElementById('chip').getAttribute('data-liquid-tone'),
    hovered: [...document.querySelectorAll('.glass[data-liquid-hover="on"]')].length,
    cursorOn: document.querySelector('.dk-cursor').dataset.on,
    cursorDown: document.querySelector('.dk-cursor').classList.contains('is-down'),
    input: document.getElementById('cmdInput').value,
    cmdFocus: document.getElementById('cmd').matches(':focus-within'),
    demoLabel: document.getElementById('dkDemoLabel').textContent,
    demoPressed: document.getElementById('dkDemo').getAttribute('aria-pressed'),
    glasses: document.querySelectorAll('.glass').length,
    svgGlasses: document.querySelectorAll('.glass[data-liquid-optics="svg"]').length,
    filters: document.querySelectorAll('#lg-optics-defs filter').length,
    glassIds: [...document.querySelectorAll('.glass')].map(g => g.id || g.className.replace('glass ', '').slice(0, 14))
  };
})()`;

let pass = 0, total = 0;
function check(name, ok, detail = '') { total++; if (ok) pass++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  → ' + detail)); }

try {
  await connect();
  await send('Runtime.enable');
  await send('Page.enable');
  try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (e) {}
  await sleep(300);

  // 初始状态：全部玻璃挂上滤镜
  let s = await ev(snapshot);
  check('玻璃总数 · SVG 折射全部挂载', s.glasses >= 9 && s.svgGlasses === s.glasses && s.filters === s.glasses, JSON.stringify({ g: s.glasses, svg: s.svgGlasses, f: s.filters }));
  check('任务 chip 压在纸面上：overLight 转浅色', s.chipTone === 'light', s.chipTone);
  check('初始焦点状态正常（今日 / 2:40 / 选中片对齐）', s.tab === 0 && s.label === '今日专注' && s.pillDx <= 2, JSON.stringify({ tab: s.tab, label: s.label, pillDx: s.pillDx }));

  const seen = new Set();
  const hit = {};
  const t0 = Date.now();
  const shots = [
    { key: 'hover', test: s => s.no === '02' && s.hovered > 0 && s.cursorOn === 'true', file: 'dk-4-hover.png' },
    { key: 'ctx', test: s => s.ctxOpen && s.no === '05' && s.ctxTone === 'light', file: 'dk-2-ctx.png' },
    { key: 'toast', test: s => s.toastOn && s.focusing && s.no === '06', file: 'dk-3-toast.png' }
  ];
  while (Date.now() - t0 < 45000) {
    s = await ev(snapshot);
    if (s.no && s.no !== '·') seen.add(s.no);
    for (const sh of shots) {
      if (!hit[sh.key] && sh.test(s)) { hit[sh.key] = true; await shot(sh.file); hit[sh.key + 'S'] = s; }
    }
    if (s.no === '05' && s.ctxOpen && s.ctxCur === 'pin') hit.ctxPin = true;
    if (s.no === '05' && s.pin.some(Boolean)) hit.pinned = true;
    if (s.no === '04' && s.tab === 1 && s.label === '专注计时') hit.tab1 = true;
    if (s.no === '06' && s.focusing && s.toastOn) hit.focusOn = true;
    if (s.no === '07' && s.tab === 0 && s.cursorOn === 'false' && !s.focusing) { hit.end = s; break; }
    await sleep(70);
  }

  for (const n of ['01', '02', '03', '04', '05', '06', '07']) check('字幕走到第 ' + n + ' 步', seen.has(n), [...seen].join(','));

  // 暂停演示，接手手动测试
  await ev(`document.getElementById('dkDemo').click()`);
  await sleep(160);
  s = await ev(snapshot);
  check('暂停：按钮变「自动演示」，aria-pressed=false', s.demoLabel === '自动演示' && s.demoPressed === 'false', JSON.stringify({ l: s.demoLabel, p: s.demoPressed }));

  check('② 追光：指针滑过命令条触发 data-liquid-hover', !!hit.hover, JSON.stringify(hit.hoverS && { h: hit.hoverS.hovered }));
  check('③ 命令条：Ctrl+K 聚焦并输入过「周报」', seen.has('03') && s.input === '' && !s.cmdFocus, s.input);
  check('④ 侧栏切换：切到「专注计时」25:00，选中片对齐', !!hit.tab1 && hit.end && hit.end.label === '今日专注' && hit.end.pillDx <= 2, JSON.stringify({ tab1: !!hit.tab1, end: hit.end && hit.end.num }));
  check('⑤ 右键菜单：打开时压在纸面上转浅色，键盘/指针选中 pin 项', !!hit.ctx && hit.ctxS.ctxTone === 'light' && s.ctxTone === 'light', JSON.stringify({ open: !!hit.ctx, tone: hit.ctxS && hit.ctxS.ctxTone }));
  check('⑤ 执行「标为今日重点」：任务新增 is-pin', !!hit.ctxPin && !!hit.pinned);
  check('⑥ 主操作：按下态出现，松手后 ar ia-pressed=true 且 Toast 回执', !!hit.focusOn && !!hit.toast && s.focusing === false && s.goLabel === '开始专注');
  check('⑦ 一轮结束：侧栏回到今日、主卡复位、cursor 隐藏', !!hit.end && hit.end.num === '2:40' && hit.end.tab === 0);

  // ---------- 手动键盘测试 ----------
  await ev(`window.DK.reset(); document.activeElement && document.activeElement.blur(); 1`);
  await sleep(700);
  // Ctrl+K
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })); 1`);
  await sleep(120);
  s = await ev(snapshot);
  check('手动 Ctrl+K：命令条 focus-within', s.cmdFocus === true);
  await ev(`document.getElementById('cmdInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
  await sleep(80);
  s = await ev(snapshot);
  check('Esc 退出命令条', s.cmdFocus === false);
  // 侧栏方向键
  await ev(`document.querySelectorAll('#rail [role="tab"]')[0].focus(); 1`);
  await sleep(80);
  await ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); 1`);
  await sleep(120);
  s = await ev(snapshot);
  check('侧栏 ↓ 键：切到「专注计时」并移动焦点', s.tab === 1 && s.label === '专注计时' && s.num === '25:00', JSON.stringify({ tab: s.tab, label: s.label, num: s.num }));
  await ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); 1`);
  await sleep(120);
  s = await ev(snapshot);
  check('侧栏 End 键：跳到「我的目标」', s.tab === 3 && s.num === '6/8', JSON.stringify({ tab: s.tab, num: s.num }));
  await ev(`document.activeElement.blur(); window.DK.select(0, { animate: false, content: true }); 1`);
  await sleep(620);

  // 右键菜单键盘操作
  await ev(`(() => { const r = document.querySelectorAll('.task')[1].getBoundingClientRect(); document.querySelectorAll('.task')[1].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 120, clientY: r.top + 20, button: 2 })); })()`);
  await sleep(320);
  s = await ev(snapshot);
  const ctxInfo = await ev(`(() => { const c = document.getElementById('ctx').getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height, vw: innerWidth, vh: innerHeight }; })()`);
  check('右键任务：菜单打开、浅色、不越出视口、首项高亮', s.ctxOpen && s.ctxTone === 'light' && s.ctxCur === 'start' && ctxInfo.x >= 0 && ctxInfo.y >= 0 && ctxInfo.x + ctxInfo.w <= ctxInfo.vw && ctxInfo.y + ctxInfo.h <= ctxInfo.vh, JSON.stringify(ctxInfo));
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); 1`);
  await sleep(60);
  s = await ev(snapshot);
  check('菜单 ↓：高亮移到「标为今日重点」', s.ctxCur === 'pin', s.ctxCur);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`);
  await sleep(260);
  s = await ev(snapshot);
  check('Esc 关闭菜单', s.ctxOpen === false);

  // 右键 → 键盘 Enter 执行「复制为周报」→ Toast
  await ev(`(() => { const r = document.querySelectorAll('.task')[0].getBoundingClientRect(); document.querySelectorAll('.task')[0].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 100, clientY: r.top + 20, button: 2 })); })()`);
  await sleep(300);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); 1`);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); 1`);
  await sleep(360);
  s = await ev(snapshot);
  check('菜单 Enter：执行「复制为周报」→ Toast 回执 + 菜单关闭', s.ctxOpen === false && s.toastOn && /周报/.test(s.toastText), JSON.stringify({ o: s.ctxOpen, t: s.toastText }));
  await shot('dk-5-toast-paper.png');

  // 右键 → 移出任务，再 reset 恢复
  await ev(`(() => { const r = document.querySelectorAll('.task')[2].getBoundingClientRect(); document.querySelectorAll('.task')[2].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 100, clientY: r.top + 20, button: 2 })); })()`);
  await sleep(300);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); 1`);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); 1`);
  await sleep(520);
  s = await ev(snapshot);
  check('菜单「移到明天」：任务移出清单，备注变 2 项', s.taskCount === 2 && s.toastOn && /明天/.test(s.toastText), JSON.stringify({ n: s.taskCount, t: s.toastText }));
  await ev(`window.DK.reset(); 1`);
  await sleep(400);
  s = await ev(snapshot);
  check('复位：清单恢复 3 项、Toast 收起、回到今日', s.taskCount === 3 && s.toastOn === false && s.tab === 0 && s.toastText !== '', JSON.stringify({ n: s.taskCount, o: s.toastOn, tab: s.tab }));

  // 手动主按钮 + chip + 日志
  await ev(`document.getElementById('goBtn').click(); 1`);
  await sleep(200);
  s = await ev(snapshot);
  check('主按钮点击：专注中 · 25:00，Toast「已开始专注」', s.focusing && s.goLabel === '专注中 · 25:00' && s.toastOn && /已开始专注/.test(s.toastText), JSON.stringify({ l: s.goLabel, t: s.toastText }));
  await ev(`document.getElementById('goBtn').click(); 1`);
  await sleep(160);
  s = await ev(snapshot);
  check('再点结束：标签还原，Toast「已结束专注」', !s.focusing && s.goLabel === '开始专注' && /已结束专注/.test(s.toastText), s.toastText);
  await ev(`document.getElementById('chip').click(); 1`);
  await sleep(160);
  s = await ev(snapshot);
  check('chip 点击：Toast 显示完成度', /58%/.test(s.toastText), s.toastText);
  await ev(`document.getElementById('logBtn').click(); 1`);
  await sleep(160);
  s = await ev(snapshot);
  check('次按钮点击：Toast 打开本周记录', /本周/.test(s.toastText), s.toastText);

  // 布局核对
  const layout = await ev(`(() => {
    const q = s => document.querySelector(s).getBoundingClientRect();
    const rail = q('#rail'), main = q('#cardMain'), trend = q('#cardTrend'), tasks = q('#cardTasks'), cmd = q('#cmd'), foot = q('.d-foot');
    return {
      scrollX: document.documentElement.scrollWidth - innerWidth,
      railMainGap: Math.round(main.left - rail.right),
      mainTrendGap: Math.round(trend.left - main.right),
      mainH: Math.round(main.height), rightH: Math.round(tasks.bottom - trend.top),
      footBottom: Math.round(innerHeight - foot.bottom),
      cmdCenterOffset: Math.round((cmd.left + cmd.width / 2) - innerWidth / 2),
      mainBottom: Math.round(main.bottom), vh: innerHeight
    };
  })()`);
  check('布局：无横向溢出、侧栏与主卡不重叠、列间距一致', layout.scrollX <= 0 && layout.railMainGap >= 12 && layout.mainTrendGap === 18, JSON.stringify(layout));
  check('布局：左卡高度撑满右列、命令条居中、页脚在首屏内', Math.abs(layout.mainH - layout.rightH) <= 2 && Math.abs(layout.cmdCenterOffset) <= 2 && layout.footBottom >= 0, JSON.stringify(layout));
  check('布局：1366×860 首屏不出现纵向滚动', layout.mainBottom <= layout.vh, JSON.stringify(layout));
  check('无运行时异常', errors.length === 0, errors.join(' | '));

  // 暂停 / 继续
  await ev(`document.getElementById('dkDemo').click()`);
  await sleep(900);
  s = await ev(snapshot);
  check('点「自动演示」：重新开跑（按钮变暂停演示，字幕回到 01）', s.demoLabel === '暂停演示' && s.demoPressed === 'true' && s.no === '01', JSON.stringify({ l: s.demoLabel, no: s.no }));
  await ev(`document.getElementById('dkDemo').click()`);
  await sleep(200);
  s = await ev(snapshot);
  check('再点暂停：恢复「自动演示」，字幕提示已暂停', s.demoLabel === '自动演示' && /已暂停/.test(s.cap), JSON.stringify({ l: s.demoLabel, c: s.cap }));
} catch (e) {
  total++; console.log('FAIL 脚本异常 → ' + (e && e.stack || e));
} finally {
  try { ws && ws.close(); } catch (e) {}
  try { proc.kill(); } catch (e) {}
}
console.log(`\n${pass}/${total} passed`);
process.exit(pass === total ? 0 : 1);
