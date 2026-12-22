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
const url = pathToFileURL(join(HERE, 'workbench.html')).href;
const port = 9338;
const shotDir = SHOTS.replace(/\\/g, '/') + '/';
const proc = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(SHOTS, 'edge-probe-wb')}`,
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
      const t = list.find(x => x.type === 'page' && x.url.includes('workbench'));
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
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  if (r.result?.data) writeFileSync(shotDir + name, Buffer.from(r.result.data, 'base64'));
}

const snapshot = `(() => {
  const vis = document.querySelector('.wk-view:not([hidden])');
  const q = s => vis.querySelector(s);
  const tabs = [...document.querySelectorAll('#rail [role="tab"]')];
  const act = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
  const pr = document.querySelector('.rail__pill').getBoundingClientRect(), tr = tabs[act].getBoundingClientRect();
  const disp = q('[data-tm="display"]');
  const ctx = document.getElementById('ctx');
  const cur = ctx.querySelector('.ctx__item.is-cur');
  const tasks = [...document.querySelectorAll('#tasks .task')];
  return {
    view: vis.querySelector ? vis.dataset.view : '',
    tab: act,
    pillDx: Math.round(Math.abs(pr.top - tr.top)),
    display: disp ? disp.textContent : '',
    taskName: q('[data-tm="task"]') ? q('[data-tm="task"]').textContent : '',
    label: q('[data-tm="label"]') ? q('[data-tm="label"]').textContent : '',
    pressed: q('[data-act="toggle"]') ? q('[data-act="toggle"]').getAttribute('aria-pressed') : '',
    endDisabled: q('[data-act="end"]') ? q('[data-act="end"]').disabled : null,
    selectDisabled: document.getElementById('tmTask').disabled,
    selVal: document.getElementById('tmTask').value,
    durDisabled: [...document.querySelectorAll('[data-dur]')].every(b => b.disabled),
    durOn: [...document.querySelectorAll('[data-dur]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.dur).join(','),
    chipState: [...document.querySelectorAll('[data-state-chip]')].map(c => c.dataset.state).join(','),
    chipText: [...document.querySelectorAll('[data-state-text]')].map(c => c.textContent).join('|'),
    status: document.getElementById('statusText').textContent,
    statusState: document.getElementById('statusPill').dataset.state,
    barNow: document.getElementById('timerBar').getAttribute('aria-valuenow'),
    miniTotal: document.getElementById('miniTotal').textContent,
    miniCount: document.getElementById('miniCount').textContent,
    miniGoal: document.getElementById('miniGoal').textContent,
    miniGoalText: document.getElementById('miniGoalText').textContent,
    focusProgress: document.getElementById('focusProgress').textContent,
    focusLeft: document.getElementById('focusLeft').textContent,
    goalVal: document.getElementById('goalVal').textContent,
    goalMinusDisabled: document.getElementById('goalMinus').disabled,
    goalPlusDisabled: document.getElementById('goalPlus').disabled,
    logCount: document.querySelectorAll('[data-log]')[0].children.length,
    logFirst: (document.querySelectorAll('[data-log]')[0].querySelector('.wk-log__t') || {}).textContent || '',
    logFirstM: (document.querySelectorAll('[data-log]')[0].querySelector('.wk-log__m') || {}).textContent || '',
    logNote: document.querySelector('[data-log-note]').textContent,
    taskCount: tasks.length,
    taskTitles: tasks.map(t => t.dataset.title),
    taskDone: tasks.map(t => t.classList.contains('is-done')),
    taskPin: tasks.map(t => t.classList.contains('is-pin')),
    notes: document.getElementById('taskNote').textContent,
    ctxOpen: ctx.classList.contains('is-open'),
    ctxTone: ctx.getAttribute('data-liquid-tone'),
    ctxCur: cur ? cur.dataset.act : '',
    toastOn: document.getElementById('toast').classList.contains('is-on'),
    toastText: document.getElementById('toastText').textContent,
    toastTone: document.getElementById('toast').getAttribute('data-liquid-tone'),
    cmdFocus: document.getElementById('cmd').matches(':focus-within'),
    cmdVal: document.getElementById('cmdInput').value,
    chartBars: document.querySelectorAll('#dataChart .bar').length,
    chartOn: document.querySelectorAll('#dataChart .bar--on').length,
    chartLabel: (document.querySelector('#dataChart .bar--on') ? document.querySelector('#dataChart .bar--on').getAttribute('height') : ''),
    stWeek: document.getElementById('stWeek').textContent,
    stDelta: document.getElementById('stDelta').textContent,
    stAvg: document.getElementById('stAvg').textContent,
    stMax: document.getElementById('stMax').textContent,
    glasses: document.querySelectorAll('.glass').length,
    svgGlasses: document.querySelectorAll('.glass[data-liquid-optics="svg"]').length,
    filters: document.querySelectorAll('#lg-optics-defs filter').length
  };
})()`;

let pass = 0, total = 0;
function check(name, ok, detail = '') { total++; if (ok) pass++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  → ' + detail)); }
/* 侧栏选中片是 CSS 过渡，无 GPU 的 headless 里会被拖慢：轮询等到位再断言 */
async function until(expr, ms = 8000, step = 150) { const t0 = Date.now(); let v = await ev(expr); while (!v && Date.now() - t0 < ms) { await sleep(step); v = await ev(expr); } return v; }
const PILL_OK = `(() => { const tabs = [...document.querySelectorAll('#rail [role="tab"]')]; const act = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'); if (act < 0) return false; const pr = document.querySelector('.rail__pill').getBoundingClientRect(), tr = tabs[act].getBoundingClientRect(); return Math.abs(pr.top - tr.top) <= 2; })()`;
const waitFor = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await ev(snapshot); if (fn(s)) return s; await sleep(90); } return null; };

try {
  await connect();
  await send('Runtime.enable');
  await send('Page.enable');
  try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (e) {}
  await sleep(400);

  let s = await ev(snapshot);
  check('光学：可见玻璃挂上 SVG 位移滤镜（隐藏视图的 chip 待显示后补挂）', s.glasses === 8 && s.svgGlasses === 7 && s.filters === 7, JSON.stringify({ g: s.glasses, svg: s.svgGlasses, f: s.filters }));
  check('首屏：今日视图 · 25:00 · 3 项任务 · 4 条记录', s.view === 'today' && s.display === '25:00' && s.taskCount === 3 && s.logCount === 4, JSON.stringify({ v: s.view, d: s.display, t: s.taskCount, l: s.logCount }));
  check('首屏统计：今日 2:40 / 4 次 / 目标 67%', s.miniTotal === '2:40' && s.miniCount === '4' && s.miniGoal === '67%' && s.miniGoalText === '4:00', JSON.stringify([s.miniTotal, s.miniCount, s.miniGoal]));
  check('待机状态：按钮「开始专注」、结束禁用、下拉可用', s.label === '开始专注' && s.pressed === 'false' && s.endDisabled === true && s.selectDisabled === false && s.chipState === 'idle,idle', JSON.stringify([s.label, s.endDisabled, s.selectDisabled]));

  /* ---------- 任务下拉：原生 select 只当数据源，可见控件是按钮 + listbox（不再是系统弹层） ---------- */
  const dd1 = await ev(`(async () => {
    const btn = document.getElementById('tmDdBtn'), list = document.getElementById('tmDdList');
    const wait = ms => new Promise(r => setTimeout(r, ms));
    btn.click(); await wait(180);
    const open = { hidden: list.hidden, exp: btn.getAttribute('aria-expanded'), focus: document.activeElement.id, sel: [...list.querySelectorAll('[role="option"]')].findIndex(o => o.getAttribute('aria-selected') === 'true'), n: list.querySelectorAll('[role="option"]').length };
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    const moved = document.activeElement.textContent.trim().slice(0, 8);
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await wait(160);
    const picked = { hidden: list.hidden, val: document.getElementById('tmTask').value, txt: document.getElementById('tmDdTxt').textContent, task: document.querySelector('[data-tm="task"]').textContent, focus: document.activeElement.id };
    btn.click(); await wait(140);
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await wait(160);
    const esc = { hidden: list.hidden, exp: btn.getAttribute('aria-expanded'), focus: document.activeElement.id };
    /* 选回「写周报」这项，后面的用例继续用它 */
    btn.click(); await wait(140);
    list.querySelectorAll('[role="option"]')[1].click(); await wait(160);
    const back = { val: document.getElementById('tmTask').value, txt: document.getElementById('tmDdTxt').textContent };
    return { open, moved, picked, esc, back };
  })()`);
  check('任务下拉：点开 listbox 4 项、焦点落选中项；↓ + Enter 选定并同步隐藏 select 与计时标题', dd1.open.hidden === false && dd1.open.exp === 'true' && dd1.open.n === 4 && dd1.open.sel === 1 && dd1.open.focus === 'tmOpt1' && dd1.moved === '回复设计评审意见' && dd1.picked.hidden === true && dd1.picked.val === '2' && dd1.picked.txt === '回复设计评审意见' && dd1.picked.task === '回复设计评审意见' && dd1.picked.focus === 'tmDdBtn' && dd1.back.val === '1' && dd1.back.txt === '写周报 · 汇总本周专注数据', JSON.stringify(dd1));
  check('任务下拉：Esc 收起并回焦按钮，点选后回填', dd1.esc.hidden === true && dd1.esc.exp === 'false' && dd1.esc.focus === 'tmDdBtn', JSON.stringify(dd1.esc));

  /* ---------- F2 计时：开始 → 走秒 → 暂停 → 继续 → 结束并记录 ---------- */
  await ev(`document.querySelector('[data-act="toggle"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('开始：running / 按钮变暂停 / 下拉与时长锁定 / 状态 chip=计时中', s.pressed === 'true' && s.label === '暂停' && s.selectDisabled === true && s.durDisabled === true && s.chipState === 'running,running' && /专注中 · /.test(s.status), JSON.stringify({ l: s.label, sel: s.selectDisabled, chip: s.chipState, st: s.status }));
  await sleep(1400);
  s = await ev(snapshot);
  check('真实走秒：1.7s 后显示 ≤ 24:59', /^24:5[89]$/.test(s.display), s.display);
  await shot('wb-2-today-running.png');
  const dispA = s.display;
  await ev(`document.querySelector('[data-act="toggle"]').click(); 1`);
  await sleep(200);
  s = await ev(snapshot);
  check('暂停：按钮变继续 / chip=已暂停 / 状态「已暂停 ·」', s.pressed === 'false' && s.label === '继续' && s.chipState === 'paused,paused' && /已暂停 · /.test(s.status), JSON.stringify({ l: s.label, c: s.chipText }));
  const pausedDisp = s.display;
  await sleep(900);
  s = await ev(snapshot);
  check('暂停后剩余时间冻结', s.display === pausedDisp, pausedDisp + ' → ' + s.display);
  await ev(`document.querySelector('[data-act="toggle"]').click(); 1`);
  await sleep(500);
  s = await ev(snapshot);
  check('继续：接着走（不再从 25:00 重来）', s.pressed === 'true' && s.label === '暂停' && s.display <= pausedDisp, JSON.stringify({ d: s.display, pausedDisp }));
  await ev(`document.querySelector('[data-act="end"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('结束并记录：新增记录 1 分钟、今日 2:41 / 5 次、Toast 回执', s.logCount === 5 && s.logFirst === '写周报 · 汇总本周专注数据' && s.logFirstM === '1 分钟' && s.miniTotal === '2:41' && s.miniCount === '5' && s.toastOn && /已记录 1 分钟/.test(s.toastText), JSON.stringify({ n: s.logCount, t: s.logFirst, m: s.logFirstM, total: s.miniTotal, toast: s.toastText }));
  check('结束后回到待机：25:00 / 开始专注 / 下拉解锁 / 结束禁用', s.display === '25:00' && s.label === '开始专注' && s.selectDisabled === false && s.endDisabled === true && s.chipState === 'idle,idle', JSON.stringify({ d: s.display, l: s.label }));
  await sleep(250);

  /* ---------- F3 任务：新增 / 勾选 / 右键 ---------- */
  await ev(`(() => { const i = document.getElementById('addInput'); i.value = '整理会议纪要'; document.getElementById('addForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); })()`);
  await sleep(200);
  s = await ev(snapshot);
  check('新增任务：清单 4 项、含新任务、下拉同步、Toast', s.taskCount === 4 && s.taskTitles.includes('整理会议纪要') && s.notes === '4 项 · 右键管理' && s.toastOn && /已添加任务/.test(s.toastText), JSON.stringify({ n: s.taskCount, notes: s.notes, toast: s.toastText }));
  check('下拉同步出现新任务', await ev(`[...document.getElementById('tmTask').options].some(o => o.textContent.includes('整理会议纪要'))`) === true);
  await ev(`document.querySelector('#tasks .task .task__dot').click(); 1`);
  await sleep(200);
  s = await ev(snapshot);
  check('勾选完成：首项 is-done、aria-checked=true、Toast', s.taskDone[0] === true && s.toastOn && /已完成/.test(s.toastText) && await ev(`document.querySelector('#tasks .task .task__dot').getAttribute('aria-checked')`) === 'true', JSON.stringify({ d: s.taskDone, toast: s.toastText }));

  // 右键菜单（压在纸面上 → 浅色）
  await ev(`(() => { const r = document.querySelectorAll('#tasks .task')[1].getBoundingClientRect(); document.querySelectorAll('#tasks .task')[1].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 130, clientY: r.top + 22, button: 2 })); })()`);
  await sleep(320);
  s = await ev(snapshot);
  check('右键任务：玻璃菜单打开、浅色 overLight、首项高亮', s.ctxOpen && s.ctxTone === 'light' && s.ctxCur === 'start' && s.toastTone !== undefined, JSON.stringify({ o: s.ctxOpen, tone: s.ctxTone, cur: s.ctxCur }));
  await shot('wb-5-ctx.png');
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); 1`);
  await sleep(360);
  s = await ev(snapshot);
  check('菜单「标为今日重点」：第二项 is-pin、菜单关闭、Toast', s.ctxOpen === false && s.taskPin[1] === true && /今日重点/.test(s.toastText), JSON.stringify({ pin: s.taskPin, toast: s.toastText }));
  await shot('wb-6-today-pinned.png');

  // 右键 → 开始这项专注
  await ev(`(() => { const r = document.querySelectorAll('#tasks .task')[2].getBoundingClientRect(); document.querySelectorAll('#tasks .task')[2].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 130, clientY: r.top + 22, button: 2 })); })()`);
  await sleep(280);
  await ev(`document.querySelector('#ctx [data-act="start"]').click(); 1`);
  await sleep(350);
  s = await ev(snapshot);
  check('菜单「开始这项专注」：计时启动并锁定到该任务、Toast', s.pressed === 'true' && s.taskName === '整理安全培训笔记' && s.selVal === '3' && /已开始「整理安全培训笔记」/.test(s.toastText), JSON.stringify({ n: s.taskName, sel: s.selVal, toast: s.toastText }));
  await sleep(900);
  await ev(`document.querySelector('[data-act="end"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('结束后该任务记入今日（2:42 / 6 次）', s.miniTotal === '2:42' && s.logCount === 6 && s.logFirst === '整理安全培训笔记', JSON.stringify({ t: s.miniTotal, n: s.logCount, f: s.logFirst }));

  /* ---------- F4 搜索 + 回车开始第一项 ---------- */
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })); 1`);
  await sleep(150);
  s = await ev(snapshot);
  check('Ctrl+K 聚焦命令条', s.cmdFocus === true);
  await ev(`(() => { const i = document.getElementById('cmdInput'); i.value = '周报'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(160);
  s = await ev(snapshot);
  check('搜索「周报」：清单过滤为 1 项、备注显示匹配数', s.taskCount === 1 && s.taskTitles[0].startsWith('写周报') && s.notes === '匹配 1 / 4 项', JSON.stringify({ n: s.taskCount, notes: s.notes }));
  await ev(`document.getElementById('cmdInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); 1`);
  await sleep(350);
  s = await ev(snapshot);
  check('回车：开始第一项匹配任务，清空搜索并恢复清单', s.pressed === 'true' && s.taskName.startsWith('写周报') && s.cmdVal === '' && s.taskCount === 4 && /已开始「写周报/.test(s.toastText), JSON.stringify({ name: s.taskName, n: s.taskCount, toast: s.toastText }));
  await sleep(800);
  await ev(`document.querySelector('[data-act="end"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('记录累计到 2:43 / 7 次', s.miniTotal === '2:43' && s.miniCount === '7', JSON.stringify({ t: s.miniTotal, c: s.miniCount }));

  // 无结果
  await ev(`(() => { const i = document.getElementById('cmdInput'); i.value = 'zzz'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(150);
  s = await ev(snapshot);
  const emptyMsg = await ev(`document.querySelector('#tasks .task-empty') ? document.querySelector('#tasks .task-empty').textContent : ''`);
  check('无匹配：匹配 0 / 4，清单给出空状态提示', s.taskCount === 0 && s.notes === '匹配 0 / 4 项' && /没有匹配/.test(emptyMsg), JSON.stringify({ notes: s.notes, emptyMsg }));
  await ev(`document.getElementById('cmdInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); 1`);
  await sleep(200);
  s = await ev(snapshot);
  check('无匹配回车：Toast 提示且不误启动计时', s.toastOn && /没有匹配/.test(s.toastText) && s.pressed === 'false', s.toastText);
  await ev(`document.getElementById('cmdInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`);
  await sleep(150);
  s = await ev(snapshot);
  check('Esc：清空搜索、清单恢复 4 项、失焦', s.cmdVal === '' && s.taskCount === 4 && s.cmdFocus === false, JSON.stringify({ v: s.cmdVal, n: s.taskCount, f: s.cmdFocus }));

  /* ---------- F5 数据视图 ---------- */
  await ev(`document.querySelector('#rail [data-view="data"]').click(); 1`);
  await sleep(200); await until(PILL_OK);
  s = await ev(snapshot);
  check('切到数据视图：侧栏选中片对齐、柱状图 7 根、今日高亮', s.view === 'data' && s.tab === 2 && s.pillDx <= 2 && s.chartBars === 7 && s.chartOn === 1, JSON.stringify({ v: s.view, tab: s.tab, dx: s.pillDx, bars: s.chartBars, on: s.chartOn }));
  // 本周 = 1.8+2.4+1.6+2.9+2.2+1.9 + 163/60(2.7167) = 15.5167 → 15.5h；较上周 13.8 → +12%
  check('统计随记录重算：本周 15.5h / 日均 2.2h / 最长 50 分钟 / 较上周 +12%', s.stWeek === '15.5h' && s.stAvg === '2.2h' && s.stMax === '50 分钟' && /↑ 12% 较上周/.test(s.stDelta), JSON.stringify([s.stWeek, s.stAvg, s.stMax, s.stDelta]));
  await shot('wb-3-data.png');

  /* ---------- F6 我的：目标与默认时长 ---------- */
  await ev(`document.querySelector('#rail [data-view="profile"]').click(); 1`);
  await sleep(500);
  s = await ev(snapshot);
  check('切到我的：目标 4 小时 0 分、默认 25 分钟', s.view === 'profile' && s.goalVal === '4 小时 0 分' && s.durOn === '25,25', JSON.stringify({ g: s.goalVal, d: s.durOn }));
  await ev(`document.getElementById('goalPlus').click(); document.getElementById('goalPlus').click(); 1`);
  await sleep(250);
  s = await ev(snapshot);
  check('目标 +15×2 → 4 小时 30 分，里程进度重算 60%', s.goalVal === '4 小时 30 分' && s.miniGoal === '60%' && s.focusLeft === '1:47' && s.miniGoalText === '4:30', JSON.stringify({ g: s.goalVal, p: s.miniGoal, left: s.focusLeft }));
  await ev(`document.getElementById('goalMinus').click(); document.getElementById('goalMinus').click(); 1`);
  await sleep(250);
  s = await ev(snapshot);
  check('目标 −15×2 回到 4 小时 0 分，进度回 68%', s.goalVal === '4 小时 0 分' && s.miniGoal === '68%' && s.miniGoalText === '4:00', JSON.stringify({ g: s.goalVal, p: s.miniGoal }));
  await ev(`document.querySelector('.wk-view:not([hidden]) [data-dur="45"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('默认时长切到 45：两组分段同步、Toast 回执', s.durOn === '45,45' && /45 分钟/.test(s.toastText), JSON.stringify({ d: s.durOn, toast: s.toastText }));
  await shot('wb-4-profile.png');

  /* ---------- 专注视图 + 键盘 ---------- */
  await ev(`document.querySelector('#rail [data-view="focus"]').click(); 1`);
  await sleep(500);
  s = await ev(snapshot);
  check('切到专注视图：45:00 同步、分段按钮可用', s.view === 'focus' && s.display === '45:00' && s.durDisabled === false, JSON.stringify({ v: s.view, d: s.display }));
  check('隐藏视图的玻璃补挂滤镜：8 / 8 全部 SVG', s.svgGlasses === s.glasses && s.filters === s.glasses, JSON.stringify({ g: s.glasses, svg: s.svgGlasses, f: s.filters }));
  await ev(`document.querySelector('.wk-view:not([hidden]) [data-act="toggle"]').click(); 1`);
  await sleep(1400);
  s = await ev(snapshot);
  check('专注视图启动计时：走秒、两组 chip 同步、时长按钮锁定', s.pressed === 'true' && /^44:5[89]$/.test(s.display) && s.chipState === 'running,running' && s.durDisabled === true, JSON.stringify({ d: s.display, chip: s.chipState }));
  await shot('wb-7-focus-running.png');
  await ev(`document.querySelector('.wk-view:not([hidden]) [data-act="end"]').click(); 1`);
  await sleep(300);
  s = await ev(snapshot);
  check('专注视图结束记录：累计 2:44 / 8 次', s.miniTotal === '2:44' && s.miniCount === '8', JSON.stringify({ t: s.miniTotal, c: s.miniCount }));

  // 侧栏方向键
  await ev(`document.querySelectorAll('#rail [role="tab"]')[1].focus(); 1`);
  await sleep(80);
  await ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); 1`);
  await sleep(650);
  await until(PILL_OK);
  s = await ev(snapshot);
  const actView = await ev(`document.activeElement.dataset.view`);
  check('侧栏 ↑ 键：回到今日，焦点随动', s.view === 'today' && s.tab === 0 && s.pillDx <= 2 && actView === 'today', JSON.stringify({ v: s.view, tab: s.tab, pillDx: s.pillDx, act: actView }));
  await ev(`document.activeElement.blur(); 1`);

  // Shift+F10 菜单 + Esc
  await ev(`(() => { const li = document.querySelector('#tasks .task'); li.querySelector('.task__t').dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true })); })()`);
  await sleep(300);
  s = await ev(snapshot);
  check('Shift+F10：键盘也能唤出浅色玻璃菜单', s.ctxOpen === true && s.ctxTone === 'light' && s.ctxCur === 'start', JSON.stringify({ o: s.ctxOpen, tone: s.ctxTone }));
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`);
  await sleep(220);
  s = await ev(snapshot);
  check('Esc 关闭菜单', s.ctxOpen === false);
  await shot('wb-8-today-final.png');

  /* ---------- 布局核对 ---------- */
  const layout = await ev(`(() => {
    const q = s => document.querySelector(s).getBoundingClientRect();
    const rail = q('#rail'), main = q('.wk-view:not([hidden]) .panel--timer');
    const m = document.getElementById('dMain');
    m.scrollTop = m.scrollHeight;
    const foot = q('.d-foot');
    const out = {
      scrollX: document.documentElement.scrollWidth - innerWidth,
      gap: Math.round(main.left - rail.right),
      mainH: Math.round(main.height), colH: Math.round(q('.wk-col').height),
      mainScroll: m.scrollHeight - m.clientHeight,
      footVisibleAfterScroll: foot.bottom <= innerHeight + 1 && foot.top >= 0,
      vh: innerHeight
    };
    m.scrollTop = 0;
    return out;
  })()`);
  check('布局：无横向溢出、侧栏与主卡间距合理', layout.scrollX <= 0 && layout.gap >= 14, JSON.stringify(layout));
  check('布局：左右两列等高、内容过长时主区滚动且页脚可达', Math.abs(layout.mainH - layout.colH) <= 2 && layout.footVisibleAfterScroll, JSON.stringify(layout));
  check('无运行时异常', errors.length === 0, errors.join(' | '));
} catch (e) {
  total++; console.log('FAIL 脚本异常 → ' + (e && e.stack || e));
} finally {
  try { ws && ws.close(); } catch (e) {}
  try { proc.kill(); } catch (e) {}
}
console.log(`\n${pass}/${total} passed`);
process.exit(pass === total ? 0 : 1);
