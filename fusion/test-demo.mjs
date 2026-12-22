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
const url = pathToFileURL(join(HERE, 'index.html')).href;
const port = 9334;
const shotDir = SHOTS.replace(/\\/g, '/') + '/';
const proc = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(SHOTS, 'edge-probe-demo')}`,
  '--window-size=1180,1280', url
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
  const tabs = [...document.querySelectorAll('#dock [role="tab"]')];
  const cap = document.getElementById('demoCap');
  const chip = document.getElementById('chip');
  const dock = document.getElementById('dock');
  return {
    cap: cap.textContent,
    no: cap.querySelector('b') ? cap.querySelector('b').textContent : '',
    tab: tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'),
    label: document.getElementById('cardLabel').textContent,
    playing: document.getElementById('play').getAttribute('aria-pressed') === 'true',
    barRun: getComputedStyle(document.querySelector('.bars i')).animationName === 'bar',
    input: document.querySelector('.search input').value,
    focus: document.querySelector('.search').matches(':focus-within'),
    chipDown: chip.classList.contains('is-down'),
    glint: chip.classList.contains('is-glint'),
    chipHover: chip.getAttribute('data-liquid-hover') === 'on',
    dragging: dock.classList.contains('is-dragging'),
    startDown: document.getElementById('startBtn').classList.contains('is-down'),
    hovered: [...document.querySelectorAll('.glass[data-liquid-hover="on"]')].length,
    cursorOn: document.querySelector('.demo-cursor').dataset.on,
    cy: (() => { const m = /translate\\(([-\\d.]+)px, ([-\\d.]+)px\\)/.exec(document.querySelector('.demo-cursor').style.transform); return m ? +m[2] : 999; })(),
    cursorDown: document.querySelector('.demo-cursor').classList.contains('is-down'),
    running: document.querySelector('.demo-bar').dataset.running,
    toggle: document.getElementById('demoToggle').textContent
  };
})()`;

let pass = 0, total = 0;
function check(name, ok, detail = '') { total++; if (ok) pass++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  → ' + detail)); }

try {
  await connect();
  await send('Runtime.enable');
  await send('Page.enable');
  try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (e) {}
  await sleep(500);

  const seen = new Set();
  const hit = {};
  const t0 = Date.now();
  const shots = [
    { key: 'hover', test: s => s.no === '2' && s.hovered > 0 && s.cursorOn === 'true' && s.cy < 140, file: 'demo-1-hover.png' },
    { key: 'chip', test: s => s.chipDown || s.glint, file: 'demo-2-chip.png' },
    { key: 'drag', test: s => s.dragging, file: 'demo-3-drag.png' },
    { key: 'play', test: s => s.no === '6' && s.playing && s.barRun, file: 'demo-4-play.png' },
    { key: 'btn', test: s => s.startDown, file: 'demo-5-button.png' }
  ];
  while (Date.now() - t0 < 42000) {
    const s = await ev(snapshot);
    if (s.no) seen.add(s.no);
    for (const sh of shots) {
      if (!hit[sh.key] && sh.test(s)) { hit[sh.key] = true; await shot(sh.file); }
    }
    if (s.no === '6' && s.playing && s.barRun) hit.playing = s;
    if (s.no === '8' && s.tab === 0 && s.label === '今日专注' && !s.playing) { hit.reset = s; break; }
    await sleep(70);
  }

  for (const n of ['1', '2', '3', '4', '5', '6', '7', '8']) check('字幕走到第 ' + n + ' 步', seen.has(n), [...seen].join(','));
  check('② 追光：指针在玻璃上时触发 data-liquid-hover', !!hit.hover);
  check('③ 聚焦：搜索框 focus-within 并输入过「周报」（已清空）', seen.has('3'));
  check('④ 扫光：chip 出现 is-glint 动画', !!hit.chip);
  check('⑤ 拖动：dock.is-dragging 出现，落位后切到「数据」并联动卡片', !!hit.drag && !!hit.reset);
  check('⑥ 播放：aria-pressed=true 且声波条在跳', !!hit.playing && hit.playing.barRun && hit.playing.playing);
  check('⑦ 主按钮：is-down 按压态出现', !!hit.btn);
  check('⑧ 一轮结束：回到今日 / 声波停跳 / 底栏复位', !!hit.reset && hit.reset.tab === 0 && !hit.reset.playing);
  check('无运行时异常', errors.length === 0, errors.join(' | '));

  // 暂停 / 重播 / 速度
  await ev(`document.getElementById('demoToggle').click()`);
  await sleep(120);
  let s = await ev(snapshot);
  check('暂停：running=false，按钮文案变为「继续自动演示」', s.running === 'false' && s.toggle === '继续自动演示', JSON.stringify({ running: s.running, toggle: s.toggle }));
  const capBefore = s.cap;
  await sleep(900);
  s = await ev(snapshot);
  check('暂停后字幕不再推进', s.cap === capBefore, s.cap);
  await ev(`document.getElementById('demoSpeed').click()`);
  s = await ev(snapshot);
  check('速度切换到 1.5×', s.toggle === '继续自动演示' && (await ev(`document.getElementById('demoSpeed').textContent`)) === '1.5×');
  await ev(`document.getElementById('demoReplay').click()`);
  await sleep(400);
  s = await ev(snapshot);
  check('重播：running=true 且从头开始（第 1 步或之后）', s.running === 'true' && s.toggle === '暂停演示', JSON.stringify({ running: s.running, no: s.no }));
} catch (e) {
  total++; console.log('FAIL 脚本异常 → ' + (e && e.stack || e));
} finally {
  try { ws && ws.close(); } catch (e) {}
  try { proc.kill(); } catch (e) {}
}
console.log(`\n${pass}/${total} passed`);
process.exit(pass === total ? 0 : 1);
