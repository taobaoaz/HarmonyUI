import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

/* 路径全部相对本文件推算：换机器 / 换目录只要装了 Edge（或设 EDGE_PATH）就能跑 */
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = pathToFileURL(join(HERE, 'index.html')).href;
const port = 9333;
const proc = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(SHOTS, 'edge-probe')}`,
  '--window-size=1180,1200', url
], { stdio: 'ignore' });

let ws, seq = 0;
const pending = new Map();
const errors = [];

async function connect() {
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const t = list.find(x => x.type === 'page' && x.url.includes('fusion'));
      if (t) {
        ws = new WebSocket(t.webSocketDebuggerUrl);
        await new Promise(res => ws.addEventListener('open', res));
        ws.addEventListener('message', ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
          if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
          if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error');
        });
        return;
      }
    } catch (e) { /* retry */ }
  }
  throw new Error('cannot connect');
}
function send(method, params = {}) {
  return new Promise(res => { const id = ++seq; pending.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function mouse(type, x, y, extra = {}) {
  return send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse', ...extra });
}
async function click(x, y) { await mouse('mousePressed', x, y); await sleep(40); await mouse('mouseReleased', x, y); }

const results = [];
function check(name, cond, detail = '') { results.push({ name, ok: !!cond, detail }); }

try {
  await connect();
  await send('Runtime.enable');
  await send('Page.enable');
  try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (e) {}
  await sleep(1200);
  // 自动演示在 600ms 启动，手动测试前先把它停掉，避免虚拟指针来抢状态
  await ev(`(() => { const t = document.getElementById('demoToggle'); if (t && t.getAttribute('aria-pressed') === 'true') t.click(); })()`);
  await sleep(200);

  // 1 初始
  const init = await ev(`(() => {
    const tabs = [...document.querySelectorAll('#dock [role="tab"]')];
    return { sel: tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'),
             label: document.getElementById('cardLabel').textContent,
             filters: document.querySelectorAll('#lg-optics-defs filter').length,
             optics: document.querySelectorAll('[data-liquid-optics="svg"]').length,
             pill: document.querySelector('.dock__pill').style.transform,
             tone: document.getElementById('chip').getAttribute('data-liquid-tone'),
             chipColor: getComputedStyle(document.getElementById('chip')).color };
  })()`);
  check('初始：第 1 个 tab 选中', init.sel === 0, JSON.stringify(init));
  check('初始：卡片=今日专注', init.label === '今日专注');
  check('折射：5 个滤镜 / 5 处折射', init.filters === 5 && init.optics === 5, `filters=${init.filters} optics=${init.optics}`);
  check('overLight：详情 chip 自动转浅色', init.tone === 'light' && init.chipColor === 'rgb(32, 41, 41)', init.chipColor);
  check('底栏选中片已落位', /translateX\([67](\.\d+)?px\)/.test(init.pill), init.pill);

  // 2 鼠标点第 2 个 tab
  const rects = await ev(`[...document.querySelectorAll('#dock [role="tab"]')].map(t => { const r = t.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })`);
  await click(rects[1].x, rects[1].y);
  await sleep(600);
  const afterClick = await ev(`({ sel: [...document.querySelectorAll('#dock [role="tab"]')].findIndex(t => t.getAttribute('aria-selected') === 'true'), label: document.getElementById('cardLabel').textContent, num: document.getElementById('cardNum').textContent, bar: document.getElementById('cardBar').style.transform, cur: document.querySelector('#dock [aria-current="page"]').textContent })`);
  check('点击 tab2：选中 + 内容切换', afterClick.sel === 1 && afterClick.label === '专注计时' && afterClick.num === '25:00' && afterClick.cur === '专注', JSON.stringify(afterClick));
  check('进度条 scaleX 同步', afterClick.bar === 'scaleX(0.4)', afterClick.bar);

  // 3 拖动底栏到最右
  const d0 = rects[1];
  await mouse('mousePressed', d0.x, d0.y);
  for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', d0.x + i * 22, d0.y); await sleep(16); }
  const midDrag = await ev(`({ dragging: document.getElementById('dock').classList.contains('is-dragging'), pill: document.querySelector('.dock__pill').style.cssText })`);
  await mouse('mouseReleased', d0.x + 220, d0.y);
  await sleep(650);
  const afterDrag = await ev(`({ sel: [...document.querySelectorAll('#dock [role="tab"]')].findIndex(t => t.getAttribute('aria-selected') === 'true'), label: document.getElementById('cardLabel').textContent, dragging: document.getElementById('dock').classList.contains('is-dragging'), pill: document.querySelector('.dock__pill').style.cssText })`);
  check('拖动中：is-dragging + 选中片跟手拉伸', midDrag.dragging && /width/.test(midDrag.pill), midDrag.pill);
  check('松手：落到最近 tab（我的）并回弹', afterDrag.sel === 3 && afterDrag.label === '我的目标' && !afterDrag.dragging, JSON.stringify(afterDrag));

  // 4 键盘 ArrowLeft
  await ev(`document.querySelector('#dock [aria-selected="true"]').focus()`);
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  await sleep(600);
  const afterKey = await ev(`({ sel: [...document.querySelectorAll('#dock [role="tab"]')].findIndex(t => t.getAttribute('aria-selected') === 'true'), label: document.getElementById('cardLabel').textContent, focus: document.activeElement.textContent })`);
  check('方向键 ← 切到「数据」并保持焦点', afterKey.sel === 2 && afterKey.label === '本周趋势' && afterKey.focus === '数据', JSON.stringify(afterKey));

  // 5 播放键
  const playR = await ev(`(() => { const r = document.getElementById('play').getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
  await click(playR.x, playR.y);
  await sleep(300);
  const afterPlay = await ev(`({ pressed: document.getElementById('play').getAttribute('aria-pressed'), playing: document.getElementById('phone').dataset.playing, anim: getComputedStyle(document.querySelector('.bars i')).animationName, label: document.getElementById('play').getAttribute('aria-label') })`);
  check('播放键：aria-pressed + 声波条跳动', afterPlay.pressed === 'true' && afterPlay.playing === 'true' && afterPlay.anim === 'bar', JSON.stringify(afterPlay));

  // 6 焦点可见环（用真实 Tab 键，触发 :focus-visible 启发式）
  await ev(`document.activeElement && document.activeElement.blur(); document.body.focus();`);
  const trail = [];
  let focusRing = null;
  for (let i = 0; i < 12; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await sleep(60);
    const f = await ev(`(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { tag: el.tagName, cls: String(el.className), id: el.id, shadow: cs.boxShadow }; })()`);
    trail.push(f.id || f.cls || f.tag);
    if (f.cls.includes('btn-primary')) { focusRing = f; break; }
  }
  check('Tab 到主按钮：focus-visible 描边存在', !!(focusRing && /rgb\(85, 123, 121\)/.test(focusRing.shadow)), trail.join(' → ') + ' | ' + JSON.stringify(focusRing));

  // 7 运行时错误
  check('无运行时异常', errors.length === 0, errors.join(' | '));
} catch (e) {
  results.push({ name: '脚本异常', ok: false, detail: String(e && e.stack || e) });
} finally {
  try { ws && ws.close(); } catch (e) {}
  try { proc.kill(); } catch (e) {}
}

let pass = 0;
for (const r of results) { console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.detail && !r.ok ? '  → ' + r.detail : '')); if (r.ok) pass++; }
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
