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
const url = pathToFileURL(join(HERE, 'components.html')).href;
const port = 9341;
const shotDir = SHOTS.replace(/\\/g, '/') + '/';
const proc = spawn(edge, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  /* 无头窗口在软件光栅下会被判定遮挡 → rAF / 定时器被节流到 1Hz，焦点事件也可能不派发：关掉这几项节流并强制页面获得焦点 */
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(SHOTS, 'edge-probe-parts')}`,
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
      const t = list.find(x => x.type === 'page' && x.url.includes('components'));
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
  if (r.result?.exceptionDetails) throw new Error('eval fail: ' + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  if (r.result?.data) writeFileSync(shotDir + name, Buffer.from(r.result.data, 'base64'));
}
async function key(k, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  await sleep(60);
}

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + '  ' + (detail === undefined ? '' : (typeof detail === 'string' ? detail : JSON.stringify(detail)))); }
}
const $ = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})`);
const setInput = (sel, v) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); return el.value; })()`);
const click = (sel) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
const keyOn = (sel, k) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true })); return true; })()`);
const txt = (sel) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.textContent.trim() : null; })()`);
/* 轮询等待条件成立（软件光栅 + 无 GPU 的 headless 里过渡/计时器会被拖慢，不能按墙钟硬等） */
async function until(expr, ms = 6000, step = 120) {
  const t0 = Date.now();
  let v = await ev(expr);
  while (!v && Date.now() - t0 < ms) { await sleep(step); v = await ev(expr); }
  return v;
}
const attr = (sel, a) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); return el ? el.getAttribute(${JSON.stringify(a)}) : null; })()`);
const prop = (sel, p) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); return el ? el[${JSON.stringify(p)}] : null; })()`);
const toastState = `(() => { const t = document.getElementById('toast'); return { on: t.classList.contains('is-on'), text: document.getElementById('toastText').textContent, kind: t.dataset.kind, act: !document.getElementById('toastAct').hidden, actLabel: document.getElementById('toastAct').textContent, tone: t.getAttribute('data-liquid-tone') }; })()`;

await connect();
await send('Runtime.enable');
await send('Page.enable');
try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (e) {}
await sleep(1600);

/* ================= 0. 结构与光学 ================= */
const base = await ev(`(() => {
  const glasses = [...document.querySelectorAll('.glass')];
  const svg = glasses.filter(g => g.getAttribute('data-liquid-optics') === 'svg');
  const filters = document.querySelectorAll('filter').length;
  return {
    cards: document.querySelectorAll('.cp-card').length,
    tabs: document.querySelectorAll('#rail [role="tab"]').length,
    secs: document.querySelectorAll('.cp-sec').length,
    count: document.getElementById('countText').textContent,
    glasses: glasses.length, svg: svg.length, filters,
    mrows: document.querySelectorAll('.cp-card .cp-mrow').length,
    overflowX: document.documentElement.scrollWidth - innerWidth
  };
})()`);
check('无运行时异常', errors.length === 0, errors.join(' | '));
check('109 张组件卡 / 8 个分类页签 / 8 个分区', base.cards === 109 && base.tabs === 8 && base.secs === 8, base);
check('顶栏计数：109 个组件 · 8 类', base.count === '109 个组件 · 8 类', base.count);
check('光学：43 处玻璃，29 处可见的已挂 SVG 位移滤镜，滤镜数 = 已挂数（其余 14 处在隐藏浮层里，打开时再挂）', base.glasses === 43 && base.svg === 29 && base.filters === 29, base);
const matrixN = await ev(`document.querySelectorAll('.cp-card .cp-matrix').length`);
  check('规格矩阵：80 张卡带 尺寸/布局/状态 矩阵，共 134 行规格', matrixN === 80 && base.mrows === 134, { matrixN, mrows: base.mrows });
check('无横向溢出', base.overflowX <= 0, base.overflowX);

const tones = await ev(`(() => {
  const g = s => { const el = document.querySelector(s); return el ? el.getAttribute('data-liquid-tone') : null; };
  return { start: g('#gbtnStart'), search: g('.cp-search'), sel: g('#selList'), menu: g('#menu'), pop: g('#pop'), tip: g('.cp-tip'), upload: g('#uploadBtn'), dlg: g('#dlg'), sheet: g('#sheet'), toast: g('#toast') };
})()`);
check('overLight：暗场玻璃保持深色', tones.start === 'dark' && tones.search === 'dark' && tones.sel === 'dark' && tones.dlg === 'dark' && tones.sheet === 'dark', tones);
check('overLight：压在纸面的菜单/气泡/提示/上传/Toast 自动转浅色', [tones.menu, tones.pop, tones.tip, tones.upload, tones.toast].every(t => t === 'light'), tones);
const cols = await ev(`getComputedStyle(document.querySelector('#sec-btn .cp-grid')).gridTemplateColumns.split(' ').length`);
check('栅格：双列布局', cols === 2, cols);
await shot('cp-1-top.png');

/* ================= 1. 按钮 ================= */
await click('#gbtnStart'); await sleep(120);
let t = await ev(toastState);
check('玻璃按钮：点击 → Toast 显示「已开始专注 · 25:00」且转浅色', t.on && t.kind === 'ok' && t.text.includes('已开始专注') && t.tone === 'light', t);
await click('#gbtnDrop'); await sleep(80);
t = await ev(toastState);
check('危险玻璃按钮：Toast 语气 warn', t.kind === 'warn' && t.text.includes('已放弃'), t);

/* ================= 2. 输入 ================= */
await setInput('#cSearch', '周报');
await sleep(60);
check('搜索框：输入出现清空键并回显', (await prop('#cSearchClear', 'hidden')) === false && (await txt('#cSearchEcho')).includes('正在搜索：周报'), await txt('#cSearchEcho'));
await click('#cSearchClear');
check('搜索框：点清空 → 值清空、清空键隐藏', (await prop('#cSearch', 'value')) === '' && (await prop('#cSearchClear', 'hidden')) === true);

await setInput('#cpName', '周');
await sleep(60);
let n = await ev(`({ err: document.getElementById('nameForm').classList.contains('is-error'), invalid: document.getElementById('cpName').getAttribute('aria-invalid'), help: document.getElementById('cpNameHelp').textContent, cnt: document.getElementById('cpNameCount').textContent })`);
check('文本输入：少于 3 字符 → 错误态 + aria-invalid + 提示', n.err === true && n.invalid === 'true' && n.help.includes('至少 3 个字符') && n.cnt === '1 / 24', n);
await setInput('#cpName', '周报整理');
await sleep(60);
n = await ev(`({ err: document.getElementById('nameForm').classList.contains('is-error'), invalid: document.getElementById('cpName').getAttribute('aria-invalid'), help: document.getElementById('cpNameHelp').textContent, cnt: document.getElementById('cpNameCount').textContent })`);
check('文本输入：≥ 3 字符 → 恢复并计数', n.err === false && n.invalid === 'false' && n.cnt === '4 / 24', n);

await setInput('#cpNote', '今天把周报写完');
check('文本域：计数 7 / 80', (await txt('#cpNoteCount')) === '7 / 80', await txt('#cpNoteCount'));

await click('#swAuto'); await sleep(60);
check('开关：点击 → aria-checked=true 且回显联动', (await attr('#swAuto', 'aria-checked')) === 'true' && (await txt('#swEcho')).includes('自动开始：开'), await txt('#swEcho'));
await click('#swSound'); await sleep(60);
check('开关：提示音关闭 → 回显同步', (await attr('#swSound', 'aria-checked')) === 'false' && (await txt('#swEcho')).includes('提示音：关'), await txt('#swEcho'));

let cb = await ev(`({ ind: document.getElementById('cbAll').indeterminate, chk: document.getElementById('cbAll').checked, echo: document.getElementById('cbEcho').textContent })`);
check('复选：初始 1/3 → 全选半选态（indeterminate）', cb.ind === true && cb.chk === false && cb.echo === '已选 1 / 3 项', cb);
await click('#cbAll'); await sleep(60);
cb = await ev(`({ ind: document.getElementById('cbAll').indeterminate, chk: document.getElementById('cbAll').checked, echo: document.getElementById('cbEcho').textContent, all: [...document.querySelectorAll('.cp-item-cb')].every(c => c.checked) })`);
check('复选：点全选 → 三项全勾、半选取消', cb.ind === false && cb.chk === true && cb.all === true && cb.echo === '已选 3 / 3 项', cb);
await click('.cp-item-cb'); await sleep(60);
cb = await ev(`({ ind: document.getElementById('cbAll').indeterminate, chk: document.getElementById('cbAll').checked, echo: document.getElementById('cbEcho').textContent })`);
check('复选：取消一项 → 回到半选 2/3', cb.ind === true && cb.chk === false && cb.echo === '已选 2 / 3 项', cb);

await click('input[name="cpDur"][value="60"]'); await sleep(60);
check('单选：切到沉浸 60 → 回显更新', (await txt('#rdEcho')) === '已选：沉浸 60 分钟', await txt('#rdEcho'));

await setInput('#cpSlider', '90');
check('滑块：input 事件 → 输出 90 分钟', (await txt('#sliderOut')) === '90 分钟', await txt('#sliderOut'));

for (let i = 0; i < 13; i++) await click('#stpPlus');
await sleep(60);
let st = await ev(`({ v: document.getElementById('stpVal').textContent, plus: document.getElementById('stpPlus').disabled, echo: document.getElementById('stpEcho').textContent })`);
check('步进器：连加到上限 90 → + 禁用、回显更新', st.v === '90' && st.plus === true && st.echo.includes('90 分钟'), st);

await click('#cpSeg button[data-val="月"]'); await sleep(60);
check('分段控制：点击「月」→ 回显 + aria-selected', (await txt('#segEcho')) === '当前：月' && (await attr('#cpSeg button[data-val="月"]', 'aria-selected')) === 'true', await txt('#segEcho'));
await ev(`(() => { const b = document.querySelector('#cpSeg button[aria-selected="true"]'); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); return 1; })()`);
await sleep(60);
check('分段控制：← 键切到「周」', (await txt('#segEcho')) === '当前：周', await txt('#segEcho'));

/* ================= 3. 选择 ================= */
await click('#selBtn'); await sleep(100);
let sel = await ev(`({ hid: document.getElementById('selList').hidden, exp: document.getElementById('selBtn').getAttribute('aria-expanded'), optics: document.getElementById('selList').getAttribute('data-liquid-optics') })`);
check('下拉选择：点击展开 listbox（挂上折射 + aria-expanded）', sel.hid === false && sel.exp === 'true' && sel.optics === 'svg', sel);
await keyOn('#selBtn', 'ArrowDown');
sel = await ev(`({ cur: document.querySelector('#selList .is-cur').id, val: document.querySelector('#selList .is-cur').dataset.val })`);
check('下拉选择：↓ 移动高亮到第 2 项（阅读）', sel.cur === 'selOpt1' && sel.val === '阅读', sel);
await keyOn('#selBtn', 'Enter'); await sleep(100);
sel = await ev(`({ hid: document.getElementById('selList').hidden, exp: document.getElementById('selBtn').getAttribute('aria-expanded'), label: document.getElementById('selLabel').textContent, chosen: document.querySelector('#selList [aria-selected="true"]').dataset.val })`);
check('下拉选择：Enter 选定 → 收起、回写「阅读」、打勾', sel.hid === true && sel.exp === 'false' && sel.label === '阅读' && sel.chosen === '阅读', sel);
await click('#selBtn'); await sleep(80);
await ev(`document.getElementById('selBtn').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); 1`);
await sleep(60);
check('下拉选择：Esc 收起', (await prop('#selList', 'hidden')) === true && (await attr('#selBtn', 'aria-expanded')) === 'false');

await click('#cpDates button[data-date="12 月 22 日 周二"]'); await sleep(60);
let dt = await ev(`({ echo: document.getElementById('dateEcho').textContent, on: document.querySelector('#cpDates [aria-checked="true"]').dataset.date, off: document.querySelector('#cpDates button[data-date="12 月 18 日 周五"]').getAttribute('aria-checked') })`);
check('日期条：点 22 号 → 选中迁移、回显', dt.echo === '已选 12 月 22 日 周二' && dt.on === '12 月 22 日 周二' && dt.off === 'false', dt);
await click('#cpDatesSm button[data-date="12 月 20 日 周日"]'); await sleep(60);
check('日期条：小号带圆点版独立单选，不影响标准版', (await ev(`document.querySelector('#cpDatesSm [aria-checked="true"]').dataset.date`)) === '12 月 20 日 周日' && (await txt('#dateEcho')) === '已选 12 月 22 日 周二');

await click('#cpFilters button[data-val="学习"]'); await sleep(50);
check('筛选标签：点「学习」→ 全部取消、学习选中', (await txt('#chipEcho')) === '已选 1 项：学习' && (await attr('#cpFilters button[data-val="全部"]', 'aria-pressed')) === 'false', await txt('#chipEcho'));
await click('#cpFilters button[data-val="阅读"]'); await sleep(50);
check('筛选标签：多选「学习、阅读」→ 已选 2 项', (await txt('#chipEcho')) === '已选 2 项：学习、阅读', await txt('#chipEcho'));
await click('#cpFilters button[data-val="全部"]'); await sleep(50);
check('筛选标签：点「全部」→ 其它项全部取消', (await txt('#chipEcho')) === '已选 1 项：全部', await txt('#chipEcho'));
await shot('cp-2-input-pick.png');

/* ================= 4. 数据 ================= */
await click('#progPlus'); await sleep(80);
let p = await ev(`({ label: document.getElementById('progLabel').textContent, now: document.getElementById('progBar').getAttribute('aria-valuenow'), tf: document.getElementById('progFill').style.transform })`);
check('进度条：+10% → 78%、aria-valuenow 同步', p.label === '78%' && p.now === '78' && p.tf === 'scaleX(0.78)', p);

await click('#ringPlus'); await sleep(80);
let rg = await ev(`({ v: document.getElementById('ringVal').textContent, off: document.getElementById('ringBar').getAttribute('stroke-dashoffset'), now: document.querySelector('.cp-ring').getAttribute('aria-label') })`);
check('进度环：+6% → 78%、dashoffset 重算', rg.v === '78%' && Math.abs(+rg.off - (2 * Math.PI * 48 * 0.22).toFixed(2)) < 0.05 && rg.now.includes('78%'), rg);

let tagN = await ev(`document.querySelectorAll('.cp-tag').length`);
await click('#sec-data .cp-tag__x[aria-label="移除标签 学习"]'); await sleep(80);
check('可移除标签：点 × 移除并 Toast', (await ev(`document.querySelectorAll('.cp-tag').length`)) === tagN - 1 && (await txt('#toastText')) === '已移除标签「学习」', await txt('#toastText'));

await click('#sortDur'); await sleep(60);
let tb = await ev(`({ sort: document.getElementById('thDur').getAttribute('aria-sort'), first: document.querySelector('#tblBody tr').dataset.dur, taskSort: document.getElementById('thTask').getAttribute('aria-sort') })`);
check('表格：点「时长」升序 → 第一行 25 分钟、aria-sort=ascending', tb.sort === 'ascending' && tb.first === '25' && tb.taskSort === null, tb);
await click('#sortDur'); await sleep(60);
tb = await ev(`({ sort: document.getElementById('thDur').getAttribute('aria-sort'), first: document.querySelector('#tblBody tr').dataset.dur })`);
check('表格：再点一次降序 → 第一行 60 分钟', tb.sort === 'descending' && tb.first === '60', tb);
await click('#sortTask'); await sleep(60);
tb = await ev(`({ sort: document.getElementById('thTask').getAttribute('aria-sort'), ds: document.getElementById('thDur').getAttribute('aria-sort') })`);
check('表格：改按任务名排序 → 排序标记切到任务列', tb.sort === 'ascending' && tb.ds === null, tb);
await click('#tblDensity'); await sleep(60);
let dn = await ev(`({ compact: document.getElementById('cpTable').classList.contains('cp-table--compact'), pressed: document.getElementById('tblDensity').getAttribute('aria-pressed'), echo: document.getElementById('tblEcho').textContent })`);
check('表格：切紧凑密度 → 类名 + aria-pressed + 回显', dn.compact === true && dn.pressed === 'true' && dn.echo.includes('紧凑密度'), dn);

await click('#pgNext'); await sleep(60);
let pg = await ev(`({ echo: document.getElementById('pgEcho').textContent, cur: document.querySelector('#cpPager [aria-current="page"]').textContent, prev: document.getElementById('pgPrev').disabled, next: document.getElementById('pgNext').disabled })`);
check('分页：下一页 → 第 2 / 3 页、上一页解禁', pg.echo.startsWith('第 2 / 3 页') && pg.cur === '2' && pg.prev === false && pg.next === false, pg);
await click('#cpPager button[data-page="3"]'); await sleep(60);
check('分页：跳到第 3 页 → 下一页禁用', (await prop('#pgNext', 'disabled')) === true && (await txt('#pgEcho')).startsWith('第 3 / 3 页'));

await click('#skelToggle'); await sleep(950);
let sk = await ev(`({ skel: document.getElementById('cpSkel').hidden, done: document.getElementById('cpSkelDone').hidden, btn: document.getElementById('skelToggle').textContent, pressed: document.getElementById('skelToggle').getAttribute('aria-pressed') })`);
check('骨架屏：加载完成 → 骨架隐藏、内容显示、按钮变重播', sk.skel === true && sk.done === false && sk.btn.includes('重播') && sk.pressed === 'true', sk);
await click('#emptyAction'); await sleep(80);
check('空状态：新建任务 → Toast', (await txt('#toastText')).includes('已新建任务'), await txt('#toastText'));

/* ================= 5. 反馈 ================= */
await click('#cpAlerts .cp-alert__x'); await sleep(80);
let al = await ev(`({ count: document.getElementById('alertCount').textContent, reset: document.getElementById('alertReset').disabled, vis: [...document.querySelectorAll('#cpAlerts .cp-alert')].filter(a => !a.hidden).length })`);
check('横幅提示：关闭一条 → 剩余 3 条、恢复按钮可用', al.count === '剩余 3 条' && al.reset === false && al.vis === 3, al);
await click('#alertReset'); await sleep(60);
al = await ev(`({ count: document.getElementById('alertCount').textContent, reset: document.getElementById('alertReset').disabled })`);
check('横幅提示：恢复全部 → 剩余 4 条、按钮再禁用', al.count === '剩余 4 条' && al.reset === true, al);

await click('[data-action="撤销"]'); await sleep(80);
t = await ev(toastState);
check('Toast：带操作 → 显示「撤销」按钮', t.on && t.act === true && t.actLabel === '撤销' && t.text.includes('已删除任务'), t);
await click('#toastAct'); await sleep(80);
t = await ev(toastState);
check('Toast：点撤销 → 换文案「已撤销」且操作按钮收起', t.on && t.act === false && t.text === '已撤销' && t.tone === 'light', t);

await ev(`document.getElementById('cpMain').scrollTo(0, 0); 1`);
await click('#uploadBtn'); await sleep(1200);
let up = await ev(`({ n: document.querySelectorAll('#upList li').length, st: document.querySelector('#upList li')?.dataset.state, txt: document.querySelector('#upList li .cp-upfile__st')?.textContent })`);
check('上传：整块拖拽区 → 第 1 个文件传完（已上传）', up.n === 1 && up.st === 'done' && up.txt === '已上传', up);
await click('#uploadBtnSm'); await sleep(1200);
up = await ev(`({ n: document.querySelectorAll('#upList li').length, st: [...document.querySelectorAll('#upList li')].map(l => l.dataset.state).join(',') })`);
check('上传：紧凑按钮共用队列 → 第 2 个文件也传完', up.n === 2 && up.st === 'done,done', up);

/* ================= 6. 浮层 ================= */
await click('#dlgOpen'); await sleep(300);
let dl = await ev(`({ open: document.getElementById('dlg').open, optics: document.getElementById('dlg').getAttribute('data-liquid-optics'), tone: document.getElementById('dlg').getAttribute('data-liquid-tone'), focusIn: document.getElementById('dlg').contains(document.activeElement) })`);
check('对话框：打开 → 原生 modal、挂折射、焦点进入、保持深色', dl.open === true && dl.optics === 'svg' && dl.tone === 'dark' && dl.focusIn === true, dl);
await key('Escape', 'Escape', 27);
await sleep(200);
check('对话框：Esc 原生关闭', (await prop('#dlg', 'open')) === false);
await click('#dlgSmOpen'); await sleep(250);
check('紧凑确认框：打开（340 宽）', (await prop('#dlgSm', 'open')) === true && (await ev(`document.getElementById('dlgSm').classList.contains('cp-dialog--sm')`)) === true);
await click('#dlgSmOk'); await sleep(200);
t = await ev(toastState);
check('紧凑确认框：确认 → 关闭、Toast warn + 撤销', (await prop('#dlgSm', 'open')) === false && t.kind === 'warn' && t.act === true, t);

await click('#sheetOpen'); await sleep(450);
let sh = await ev(`({ on: document.getElementById('sheet').classList.contains('is-on'), scrim: document.getElementById('sheetScrim').classList.contains('is-on'), aria: document.getElementById('sheet').getAttribute('aria-hidden'), wide: document.getElementById('sheet').classList.contains('cp-sheet--wide'), optics: document.getElementById('sheet').getAttribute('data-liquid-optics'), focus: document.activeElement.id })`);
check('抽屉：打开 → 滑入 + 暗幕 + aria-hidden=false + 焦点到关闭键', sh.on && sh.scrim && sh.aria === 'false' && sh.wide === false && sh.optics === 'svg' && sh.focus === 'sheetClose', sh);
await shot('cp-3-sheet.png');
await key('Escape', 'Escape', 27);
await sleep(350);
sh = await ev(`({ on: document.getElementById('sheet').classList.contains('is-on'), scrim: document.getElementById('sheetScrim').classList.contains('is-on'), aria: document.getElementById('sheet').getAttribute('aria-hidden') })`);
check('抽屉：Esc 收起', sh.on === false && sh.scrim === false && sh.aria === 'true', sh);
await click('#sheetOpenWide'); await sleep(420);
check('抽屉：宽版 → cp-sheet--wide', (await ev(`document.getElementById('sheet').classList.contains('cp-sheet--wide')`)) === true);
await click('#sheetApply'); await sleep(350);
check('抽屉：应用筛选 → 关闭 + Toast', (await ev(`document.getElementById('sheet').classList.contains('is-on')`)) === false && (await txt('#toastText')) === '已应用筛选', await txt('#toastText'));

await ev(`document.getElementById('cpMain').scrollTo(0, 0); 1`);
await click('#menuBtn'); await sleep(150);
let mn = await ev(`({ hid: document.getElementById('menu').hidden, exp: document.getElementById('menuBtn').getAttribute('aria-expanded'), optics: document.getElementById('menu').getAttribute('data-liquid-optics'), tone: document.getElementById('menu').getAttribute('data-liquid-tone'), rect: document.getElementById('menu').getBoundingClientRect().top })`);
check('菜单：打开 → 显示、挂折射、浅色 overLight', mn.hid === false && mn.exp === 'true' && mn.optics === 'svg' && mn.tone === 'light', mn);
await ev(`(() => { const m = document.getElementById('menu'); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })); return document.activeElement.textContent; })()`);
await sleep(60);
check('菜单：↓ → 焦点进入第一项', (await ev(`document.activeElement.getAttribute('role')`)) === 'menuitem');
await ev(`(() => { const m = document.getElementById('menu'); m.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); return 1; })()`);
await sleep(60);
check('菜单：End → 最后一项（危险项）', (await ev(`document.activeElement.textContent.trim()`)) === '删除');
await click('#menu [data-act="已置为今日重点"]'); await sleep(120);
mn = await ev(`({ hid: document.getElementById('menu').hidden, exp: document.getElementById('menuBtn').getAttribute('aria-expanded'), toast: document.getElementById('toastText').textContent })`);
check('菜单：点「置为今日重点」→ 收起 + Toast「已执行」', mn.hid === true && mn.exp === 'false' && mn.toast === '已执行：已置为今日重点', mn);
await click('#menuSmBtn'); await sleep(120);
check('小号菜单：打开（cp-menu--sm）', (await prop('#menuSm', 'hidden')) === false && (await ev(`document.getElementById('menuSm').classList.contains('cp-menu--sm')`)) === true);
await ev(`document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); 1`);
await sleep(100);
check('小号菜单：点外面收起', (await prop('#menuSm', 'hidden')) === true);

await click('#popBtn'); await sleep(150);
let pp = await ev(`({ hid: document.getElementById('pop').hidden, exp: document.getElementById('popBtn').getAttribute('aria-expanded'), optics: document.getElementById('pop').getAttribute('data-liquid-optics'), tone: document.getElementById('pop').getAttribute('data-liquid-tone') })`);
check('气泡：打开 → 显示、挂折射、浅色', pp.hid === false && pp.exp === 'true' && pp.optics === 'svg' && pp.tone === 'light', pp);
await click('#popDone'); await sleep(120);
check('气泡：点完成 → 收起 + 焦点回到触发钮', (await prop('#pop', 'hidden')) === true && (await ev(`document.activeElement.id`)) === 'popBtn' && (await txt('#toastText')) === '已应用筛选条件');

await ev(`(() => { const w = document.querySelector('.cp-tipwrap'); w.dispatchEvent(new PointerEvent('pointerenter')); return 1; })()`);
await sleep(150);
let tp = await ev(`(() => { const tip = document.querySelector('.cp-tip'); return { hid: tip.hidden, optics: tip.getAttribute('data-liquid-optics'), tone: tip.getAttribute('data-liquid-tone'), side: tip.dataset.side, text: tip.textContent }; })()`);
check('工具提示：pointerenter → 显示、挂折射、浅色、上方', tp.hid === false && tp.optics === 'svg' && tp.tone === 'light' && tp.side === 'top' && tp.text.includes('真折射'), tp);
await ev(`(() => { const w = document.querySelector('.cp-tipwrap'); w.dispatchEvent(new PointerEvent('pointerleave')); return 1; })()`);
await sleep(100);
check('工具提示：pointerleave → 收起', (await ev(`document.querySelector('.cp-tip').hidden`)) === true);
await shot('cp-4-overlay.png');

/* ================= 7. 非常规 ================= */
/* 长按确认：提前松手取消 */
await ev(`(() => { const b = document.getElementById('holdBtn'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })); return 1; })()`);
await sleep(300);
let hd = await ev(`({ st: document.getElementById('holdBtn').dataset.state, echo: document.getElementById('holdEcho').textContent, off: +document.getElementById('holdBar').getAttribute('stroke-dashoffset') })`);
check('长按确认：按住 300ms → holding，环形进度走了一部分', hd.st === 'holding' && hd.echo.includes('继续按住') && hd.off < 163.36, hd);
await ev(`(() => { document.getElementById('holdBtn').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true })); return 1; })()`);
await sleep(120);
hd = await ev(`({ st: document.getElementById('holdBtn').dataset.state, echo: document.getElementById('holdEcho').textContent, off: document.getElementById('holdBar').getAttribute('stroke-dashoffset') })`);
check('长按确认：提前松手 → 取消、进度归零', hd.st === 'idle' && hd.echo.includes('已取消') && +hd.off > 163, hd);
/* 长按确认：按满触发 */
await ev(`(() => { document.getElementById('holdBtn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })); return 1; })()`);
await sleep(1450);
hd = await ev(`({ st: document.getElementById('holdBtn').dataset.state, echo: document.getElementById('holdEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('长按确认：按满 1.2s → done、Toast 删除', hd.st === 'done' && hd.echo.includes('已删除') && hd.toast.includes('已删除「周五复盘」'), hd);
await sleep(1700);
hd = await ev(`({ st: document.getElementById('holdBtn').dataset.state, off: document.getElementById('holdBar').getAttribute('stroke-dashoffset') })`);
check('长按确认：1.6s 后自动复位', hd.st === 'idle' && +hd.off > 163, hd);

await ev(`document.getElementById('dial').focus(); 1`);
await keyOn('#dial', 'ArrowRight'); await sleep(60);
let di = await ev(`({ now: document.getElementById('dial').getAttribute('aria-valuenow'), val: document.getElementById('dialVal').textContent, echo: document.getElementById('dialEcho').textContent, cx: document.getElementById('dialKnob').getAttribute('cx') })`);
check('径向拨盘：→ 键 +5 → 35 分钟、aria-valuenow 与旋钮位置更新', di.now === '35' && di.val === '35' && di.echo.startsWith('35 分钟') && +di.cx < 80, di);
await keyOn('#dial', 'End'); await sleep(60);
di = await ev(`({ now: document.getElementById('dial').getAttribute('aria-valuenow'), cy: document.getElementById('dialKnob').getAttribute('cy') })`);
check('径向拨盘：End → 60 分钟、旋钮转满一圈回到顶部', di.now === '60' && Math.abs(+di.cy - 22) < 0.6, di);

await ev(`document.getElementById('rngLo').focus(); 1`);
await keyOn('#rngLo', 'ArrowRight'); await sleep(60);
let rr = await ev(`({ lo: document.getElementById('rngLo').getAttribute('aria-valuenow'), echo: document.getElementById('rngEcho').textContent, left: document.getElementById('rngLo').style.left })`);
check('双滑块：起点 → 键 +30 分钟 → 08:30、回显重算', rr.lo === '510' && rr.echo === '08:30 – 18:00 · 共 9.5 小时' && Math.abs(parseFloat(rr.left) - 35.4167) < 0.01, rr);
await keyOn('#rngLo', 'End'); await sleep(60);
rr = await ev(`({ lo: document.getElementById('rngLo').getAttribute('aria-valuenow'), echo: document.getElementById('rngEcho').textContent })`);
check('双滑块：起点按 End 不能越过终点（停在 17:30）', rr.lo === '1050' && rr.echo === '17:30 – 18:00 · 共 0.5 小时', rr);

await click('#wheelHour .cp-wheel__it[data-i="10"]'); await sleep(120);
let wh = await ev(`({ echo: document.getElementById('wheelEcho').textContent, sel: document.querySelector('#wheelHour .cp-wheel__it[aria-selected="true"]').textContent })`);
check('滚轮选择器：点小时 10 → 已选 10:30 且高亮迁移', wh.echo === '已选 10:30' && wh.sel === '10', wh);
await click('#wheelMin .cp-wheel__it[data-i="5"]'); await sleep(120);
check('滚轮选择器：点分钟 50 → 已选 10:50', (await txt('#wheelEcho')) === '已选 10:50', await txt('#wheelEcho'));

let hm = await ev(`(() => { const cs = [...document.querySelectorAll('#cpHeat button')]; const c = cs[40]; c.dispatchEvent(new PointerEvent('pointerenter')); return { n: cs.length, lv: c.dataset.level, label: c.getAttribute('aria-label'), echo: document.getElementById('heatEcho').textContent }; })()`);
await sleep(60);
check('热力图：84 格；悬停第 41 格 → 读出当天明细', hm.n === 84 && hm.label === hm.echo && /月 \d+ 日/.test(hm.echo), hm);

await ev(`document.getElementById('cpVoice').scrollIntoView({ block: 'center' })`); await sleep(900);
await click('#voiceBtn'); await sleep(100);
let vo = await ev(`({ on: document.getElementById('cpVoice').dataset.on, pressed: document.getElementById('voiceBtn').getAttribute('aria-pressed'), label: document.getElementById('voiceBtn').textContent, play: getComputedStyle(document.querySelector('.cp-voice__wave i')).animationPlayState, echo: document.getElementById('voiceEcho').textContent })`);
check('声波：开始聆听 → 波形开始播放、按钮转停止', vo.on === 'true' && vo.pressed === 'true' && vo.label === '停止聆听' && vo.play === 'running' && vo.echo.includes('正在聆听'), vo);
await click('#voiceBtn'); await sleep(100);
vo = await ev(`({ on: document.getElementById('cpVoice').dataset.on, play: getComputedStyle(document.querySelector('.cp-voice__wave i')).animationPlayState })`);
check('声波：停止 → 波形暂停', vo.on === 'false' && vo.play === 'paused', vo);

let mg = await ev(`(() => {
  const w = document.getElementById('cpMagnet'), b = document.getElementById('magnetBtn');
  const r = b.getBoundingClientRect();
  w.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + r.width / 2 + 30, clientY: r.top + r.height / 2 + 8 }));
  const t1 = b.style.transform;
  w.dispatchEvent(new PointerEvent('pointerleave'));
  return { t1, t2: b.style.transform, echo: document.getElementById('magnetEcho').textContent };
})()`);
check('磁吸按钮：指针靠近 → 偏移 translate；离开 → 复位', /translate\(/.test(mg.t1) && mg.t2 === '' && mg.echo.includes('复位'), mg);

let tl = await ev(`(() => {
  const t = document.getElementById('cpTilt'); const r = t.getBoundingClientRect();
  t.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + r.width * 0.85, clientY: r.top + r.height * 0.2 }));
  const tf = t.style.transform, mx = t.style.getPropertyValue('--mx');
  t.dispatchEvent(new PointerEvent('pointerleave'));
  return { tf, mx, after: t.style.transform };
})()`);
check('3D 倾斜卡：指针在右上 → rotateX/rotateY + 高光坐标；离开复位', /rotateX\(/.test(tl.tf) && /rotateY\(/.test(tl.tf) && tl.mx !== '' && tl.after === '', tl);

await click('#gaugePlus'); await sleep(80);
let gg = await ev(`({ v: document.getElementById('gaugeVal').textContent, echo: document.getElementById('gaugeEcho').textContent, off: document.getElementById('gaugeArc').getAttribute('stroke-dashoffset'), aria: document.getElementById('gaugeSvg').getAttribute('aria-label') })`);
check('半圆仪表：+15 → 105、70%、弧长重算', gg.v === '105' && gg.echo === '已完成 70% · 距本周目标还差 45 分钟' && Math.abs(+gg.off - 188.5 * 0.3) < 0.05 && gg.aria.includes('70%'), gg);
const kb = await ev(`({ kbd: document.querySelectorAll('#cpKbd kbd').length, hints: document.querySelectorAll('#cpKbd .cp-kbdhint').length })`);
check('键帽：6 组快捷键提示、共 9 个键帽', kb.hints === 6 && kb.kbd === 9, kb);

/* ================= 8. 顶栏搜索过滤 + 分类导航 ================= */
await setInput('#cmdInput', '滑块'); await sleep(120);
let fl = await ev(`({ vis: [...document.querySelectorAll('.cp-card')].filter(c => !c.hidden).length, name: [...document.querySelectorAll('.cp-card')].find(c => !c.hidden)?.dataset.name, count: document.getElementById('countText').textContent, secs: [...document.querySelectorAll('.cp-sec')].filter(s => !s.hidden).length, nores: document.getElementById('cpNoRes').hidden })`);
const names2 = await ev(`[...document.querySelectorAll('.cp-card')].filter(c => !c.hidden).map(c => c.dataset.name)`);
  check('顶栏过滤：「滑块」→ 命中 3 张卡（滑块 / 双滑块范围 / 锚点目录）、3 个分区、计数改写', fl.vis === 3 && names2.includes('滑块') && names2.includes('双滑块范围 Range') && names2.includes('锚点目录') && fl.count === '显示 3 / 109 个组件' && fl.secs === 3 && fl.nores === true, { fl, names2 });
await setInput('#cmdInput', 'zzzz'); await sleep(100);
fl = await ev(`({ vis: [...document.querySelectorAll('.cp-card')].filter(c => !c.hidden).length, nores: document.getElementById('cpNoRes').hidden, text: document.getElementById('cpNoResText').textContent })`);
check('顶栏过滤：无匹配 → 空状态面板出现、写明关键词', fl.vis === 0 && fl.nores === false && fl.text.includes('zzzz'), fl);
await ev(`(() => { const el = document.getElementById('cmdInput'); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return 1; })()`);
await sleep(120);
fl = await ev(`({ val: document.getElementById('cmdInput').value, vis: [...document.querySelectorAll('.cp-card')].filter(c => !c.hidden).length, count: document.getElementById('countText').textContent, nores: document.getElementById('cpNoRes').hidden })`);
check('顶栏过滤：Esc 清空 → 109 张卡全部恢复', fl.val === '' && fl.vis === 109 && fl.count === '109 个组件 · 8 类' && fl.nores === true, fl);
await setInput('#cmdInput', '热力图'); await sleep(100);
fl = await ev(`({ vis: [...document.querySelectorAll('.cp-card')].filter(c => !c.hidden).length, name: [...document.querySelectorAll('.cp-card')].find(c => !c.hidden)?.dataset.name })`);
check('顶栏过滤：「热力图」也能搜到非常规组件', fl.vis === 1 && fl.name === '热力图 Heatmap', fl);
await setInput('#cmdInput', ''); await sleep(120);

await click('#rail [role="tab"][data-cat="x"]'); await sleep(1700);
let rl = await ev(`(() => {
  const tabs = [...document.querySelectorAll('#rail [role="tab"]')];
  const sel = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
  const main = document.getElementById('cpMain').getBoundingClientRect();
  const sec = document.getElementById('sec-x').getBoundingClientRect();
  const pill = document.getElementById('railPill').style.transform;
  return { sel, pill, secTop: Math.round(sec.top - main.top), mainH: Math.round(main.height) };
})()`);
check('分类导航：点「非常规」→ 页签选中（第 8 格）、底座片移 7 格、主区滚到该分区', rl.sel === 7 && rl.pill === 'translateY(490px)' && rl.secTop >= -10 && rl.secTop < rl.mainH, rl);
await shot('cp-5-experimental.png');

/* ================= 9. 主题色：换 data-theme，不动组件 ================= */
const th0 = await ev(`(() => { const b = document.body, cs = getComputedStyle(b); return { theme: b.dataset.theme, brand: cs.getPropertyValue('--t-brand').trim(), echo: document.getElementById('themeEcho').textContent, checked: [...document.querySelectorAll('#themeSwatches [role="radio"]')].filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.dataset.themePick), sw: document.querySelectorAll('#themeSwatches [role="radio"]').length, paper: getComputedStyle(document.querySelector('.cp-card')).backgroundColor }; })()`);
check('主题：默认极光蓝 · 6 个色板 · 品牌 token #0a59f7 · 纸面仍是 #f3f2ed', th0.theme === 'aurora' && th0.brand === '#0a59f7' && th0.sw === 6 && th0.checked.join() === 'aurora' && th0.paper === 'rgb(243, 242, 237)' && th0.echo.includes('极光蓝'), th0);
await click('#themeSwatches [data-theme-pick="tide"]'); await sleep(150);
const th1 = await ev(`(() => { const b = document.body, cs = getComputedStyle(b); const card = getComputedStyle(document.querySelector('.cp-card')); return { theme: b.dataset.theme, brand: cs.getPropertyValue('--t-brand').trim(), echo: document.getElementById('themeEcho').textContent, checked: document.querySelector('#themeSwatches [data-theme-pick="tide"]').getAttribute('aria-checked'), paper: card.backgroundColor, stored: localStorage.getItem('cp-theme') }; })()`);
check('主题：点「潮汐青」→ data-theme=tide、品牌 token #0a7380、纸面不变、localStorage 记住', th1.theme === 'tide' && th1.brand === '#0a7380' && th1.checked === 'true' && th1.paper === 'rgb(243, 242, 237)' && th1.stored === 'tide' && th1.echo.includes('潮汐青'), th1);
await keyOn('#themeSwatches [data-theme-pick="tide"]', 'ArrowRight'); await sleep(120);
const th2 = await ev(`({ theme: document.body.dataset.theme, focus: document.activeElement.dataset.themePick, checked: document.querySelector('#themeSwatches [data-theme-pick="dusk"]').getAttribute('aria-checked') })`);
check('主题：色板上 → 键 → 切到「暮紫」并把焦点带过去', th2.theme === 'dusk' && th2.focus === 'dusk' && th2.checked === 'true', th2);
await click('#themeSwatches [data-theme-pick="aurora"]'); await sleep(120);

/* ================= 10. 新增常规组件 ================= */
await click('#fabBtn'); await sleep(120);
await until(`getComputedStyle(document.querySelector('#fabMenu .cp-fab')).opacity === '1'`, 5000);
let fab = await ev(`({ open: document.getElementById('fabWrap').dataset.open, exp: document.getElementById('fabBtn').getAttribute('aria-expanded'), echo: document.getElementById('fabEcho').textContent, miniOp: getComputedStyle(document.querySelector('#fabMenu .cp-fab')).opacity, miniTf: getComputedStyle(document.querySelector('#fabMenu .cp-fab')).transform })`);
check('FAB：点 + → 展开三枚小钮、aria-expanded=true、小钮淡入到 1 并落位', fab.open === 'true' && fab.exp === 'true' && fab.echo.includes('已展开') && fab.miniOp === '1' && (fab.miniTf === 'none' || parseFloat(fab.miniTf.slice(7)) > 0.97), fab);
await click('#fabMenu [data-fab="新建任务"]'); await sleep(120);
fab = await ev(`({ open: document.getElementById('fabWrap').dataset.open, toast: document.getElementById('toastText').textContent })`);
check('FAB：点展开项 → 收起并 Toast「已新建：新建任务」', fab.open === 'false' && fab.toast === '已新建：新建任务', fab);

await click('#splitCaret'); await sleep(150);
let sp = await ev(`({ hidden: document.getElementById('splitMenu').hidden, exp: document.getElementById('splitCaret').getAttribute('aria-expanded') })`);
check('拆分按钮：点箭头 → 菜单展开、aria-expanded=true', sp.hidden === false && sp.exp === 'true', sp);
await keyOn('#splitMenu', 'ArrowDown'); await sleep(80);
const spFocus = await ev(`document.activeElement.getAttribute('data-act')`);
await keyOn('#splitMenu', 'Escape'); await sleep(100);
sp = await ev(`({ hidden: document.getElementById('splitMenu').hidden, focus: document.activeElement.id })`);
check('拆分按钮：↑↓ 走菜单项、Esc 关闭并还焦点给扳机', spFocus === '导出 PDF' && sp.hidden === true && sp.focus === 'splitCaret', { spFocus, sp });
await click('#splitCaret'); await sleep(120); await click('#splitMenu [role="menuitem"]:nth-child(2)'); await sleep(120);
sp = await ev(`({ hidden: document.getElementById('splitMenu').hidden, toast: document.getElementById('toastText').textContent, main: document.getElementById('splitMain').textContent, echo: document.getElementById('splitEcho').textContent })`);
check('拆分按钮：选「导出 Markdown」→ 关闭菜单、主按钮改文案、回显并回执', sp.hidden === true && sp.main === '导出 Markdown' && sp.echo === '已导出 Markdown · 共 12 条记录' && sp.toast === '已执行：导出 Markdown', sp);

await setInput('#tagInput', '设计'); await keyOn('#tagInput', 'Enter'); await sleep(100);
let tgS = await ev(`({ n: document.querySelectorAll('#tagBox .cp-tag').length, echo: document.getElementById('tagEcho').textContent, val: document.getElementById('tagInput').value })`);
check('标签输入：输入「设计」回车 → 多一个标签、输入框清空', tgS.n === 3 && tgS.echo === '已添加「设计」· 共 3 个标签' && tgS.val === '', tgS);
await setInput('#tagInput', '设计'); await keyOn('#tagInput', 'Enter'); await sleep(80);
let tgDup = await txt('#tagEcho');
check('标签输入：重复标签被拦下并说明', tgDup.includes('已经加过') && (await ev(`document.querySelectorAll('#tagBox .cp-tag').length`)) === 3, tgDup);
await setInput('#tagInput', '阅读'); await keyOn('#tagInput', 'Enter');
await setInput('#tagInput', '健身'); await keyOn('#tagInput', 'Enter');
await setInput('#tagInput', '第六个'); await keyOn('#tagInput', 'Enter'); await sleep(80);
tgS = await ev(`({ n: document.querySelectorAll('#tagBox .cp-tag').length, echo: document.getElementById('tagEcho').textContent })`);
check('标签输入：上限 5 个 → 第 6 个被拦并提示', tgS.n === 5 && tgS.echo.includes('已达上限 5 个'), tgS);
await keyOn('#tagInput', 'Backspace'); await sleep(80);
tgS = await ev(`({ n: document.querySelectorAll('#tagBox .cp-tag').length, echo: document.getElementById('tagEcho').textContent })`);
check('标签输入：输入为空时 Backspace 删掉最后一个', tgS.n === 4 && tgS.echo.includes('已移除最后一个「健身」'), tgS);
await click('#tagBox .cp-tag__x'); await sleep(120);
tgS = await ev(`({ n: document.querySelectorAll('#tagBox .cp-tag').length, echo: document.getElementById('tagEcho').textContent })`);
check('标签输入：点标签上的 × 移除并更新计数', tgS.n === 3 && tgS.echo.includes('已移除「周报」') && tgS.echo.includes('共 3 个'), tgS);

await click('#otpFill'); await sleep(100);
let otp = await ev(`({ echo: document.getElementById('otpEcho').textContent, code: [...document.querySelectorAll('#cpOtp input')].map(i => i.value).join(''), focus: document.activeElement.getAttribute('aria-label') })`);
check('OTP：填入 482913 → 六格填满、回显分组、焦点在末格', otp.echo === '验证码已填满：482 913' && otp.code === '482913' && otp.focus === '第 6 位', otp);
await click('#otpClear'); await sleep(100);
await ev(`(() => { const i = document.querySelectorAll('#cpOtp input')[0]; i.value = '7'; i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`); await sleep(80);
otp = await ev(`({ echo: document.getElementById('otpEcho').textContent, focus: document.activeElement.getAttribute('aria-label'), v0: document.querySelectorAll('#cpOtp input')[0].value, len: document.querySelectorAll('#cpOtp input')[0].value.length })`);
check('OTP：第一格输入数字 → 自动跳下一格、回显 1/6', otp.echo === '已输入 1 / 6 位' && otp.focus === '第 2 位' && otp.v0 === '7', otp);
await keyOn('#cpOtp input:nth-child(2)', 'Backspace'); await sleep(80);
otp = await ev(`({ v0: document.querySelectorAll('#cpOtp input')[0].value, focus: document.activeElement.getAttribute('aria-label') })`);
check('OTP：空格 Backspace → 回退并清掉上一格', otp.v0 === '' && otp.focus === '第 1 位', otp);

await setInput('#pwdInput', 'Focus@2026'); await sleep(100);
let pw = await ev(`({ score: document.getElementById('pwdMeter').dataset.score, label: document.getElementById('pwdLabel').textContent, ok: document.querySelectorAll('#pwdRules li.is-ok').length, aria: document.getElementById('pwdMeter').getAttribute('aria-label') })`);
check('密码强度：Focus@2026 → 4 格（很强）、三条规则全亮', pw.score === '4' && pw.label.startsWith('很强') && pw.ok === 3 && pw.aria === '密码强度：很强', pw);
await click('#pwdEye'); await sleep(80);
pw = await ev(`({ type: document.getElementById('pwdInput').type, pressed: document.getElementById('pwdEye').getAttribute('aria-pressed'), label: document.getElementById('pwdEye').getAttribute('aria-label') })`);
check('密码强度：点眼睛 → 明文、aria-pressed=true、标签改写', pw.type === 'text' && pw.pressed === 'true' && pw.label === '隐藏密码', pw);
await setInput('#pwdInput', 'abc'); await sleep(100);
pw = await ev(`({ score: document.getElementById('pwdMeter').dataset.score, label: document.getElementById('pwdLabel').textContent, ok: document.querySelectorAll('#pwdRules li.is-ok').length })`);
check('密码强度：abc → 1 格（弱）、规则全灭', pw.score === '1' && pw.label.startsWith('弱') && pw.ok === 0, pw);

await ev(`(() => { const i = document.getElementById('comboInput'); i.focus(); i.click(); return 1; })()`); await sleep(200);
let cob = await ev(`({ hidden: document.getElementById('comboList').hidden, exp: document.getElementById('comboInput').getAttribute('aria-expanded'), n: document.querySelectorAll('#comboList [role="option"]').length, focus: document.activeElement.id })`);
check('自动完成：聚焦 / 点击输入框 → 展开 8 条建议、aria-expanded=true', cob.hidden === false && cob.exp === 'true' && cob.n === 8 && cob.focus === 'comboInput', cob);
await setInput('#comboInput', '周'); await sleep(100);
cob = await ev(`({ n: document.querySelectorAll('#comboList [role="option"]').length, names: [...document.querySelectorAll('#comboList [role="option"]')].map(o => o.textContent), act: document.getElementById('comboInput').getAttribute('aria-activedescendant') })`);
check('自动完成：输入「周」→ 筛到 2 条（周报 / 周计划），首条激活', cob.n === 2 && cob.names.join() === '周报,周计划' && cob.act === 'combo-opt-0', cob);
await keyOn('#comboInput', 'ArrowDown'); await sleep(80);
cob = await ev(`({ act: document.getElementById('comboInput').getAttribute('aria-activedescendant'), sel: document.querySelector('#comboList [aria-selected="true"]').textContent })`);
check('自动完成：↓ → 激活项移到第 2 条', cob.act === 'combo-opt-1' && cob.sel === '周计划', cob);
await keyOn('#comboInput', 'Enter'); await sleep(120);
cob = await ev(`({ val: document.getElementById('comboInput').value, echo: document.getElementById('comboEcho').textContent, hidden: document.getElementById('comboList').hidden })`);
check('自动完成：Enter → 采用「周计划」、回显、收起列表', cob.val === '周计划' && cob.echo === '已选标签：周计划' && cob.hidden === true, cob);
await setInput('#comboInput', 'zzz'); await sleep(150);
cob = await ev(`({ empty: document.querySelector('#comboList .cp-combo__empty')?.textContent || '', n: document.querySelectorAll('#comboList [role="option"]').length, hidden: document.getElementById('comboList').hidden })`);
check('自动完成：无匹配 → 一行说明而不是空列表', cob.hidden === false && cob.n === 0 && cob.empty.includes('没有匹配') && cob.empty.includes('zzz'), cob);
await keyOn('#comboInput', 'Escape'); await sleep(80);

await click('#mselBtn'); await sleep(150);
let ms = await ev(`({ hidden: document.getElementById('mselMenu').hidden, exp: document.getElementById('mselBtn').getAttribute('aria-expanded') })`);
check('多选下拉：点扳机 → 菜单展开', ms.hidden === false && ms.exp === 'true', ms);
await ev(`(() => { const c = [...document.querySelectorAll('#mselMenu input')].find(i => i.value === '重要'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await sleep(80);
ms = await ev(`({ val: document.getElementById('mselVal').textContent, count: document.getElementById('mselCount').textContent, echo: document.getElementById('mselEcho').textContent, hidden: document.getElementById('mselMenu').hidden })`);
check('多选下拉：勾「重要」→ 扳机显示「本周、重要」、计数 2、菜单保持展开', ms.val === '本周、重要' && ms.count === '2' && ms.echo === '已选 2 项：本周、重要' && ms.hidden === false, ms);
await ev(`(() => { const c = [...document.querySelectorAll('#mselMenu input')].find(i => i.value === '超时'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await sleep(80);
ms = await ev(`({ val: document.getElementById('mselVal').textContent, count: document.getElementById('mselCount').textContent })`);
check('多选下拉：选到 3 项 → 扳机收成「已选 3 项」', ms.val === '已选 3 项' && ms.count === '3', ms);
await keyOn('#mselMenu', 'Escape'); await sleep(100);
ms = await ev(`({ hidden: document.getElementById('mselMenu').hidden, focus: document.activeElement.id })`);
check('多选下拉：Esc → 收起并把焦点还给扳机', ms.hidden === true && ms.focus === 'mselBtn', ms);

await click('#cpRating button:nth-child(5)'); await sleep(80);
let rt = await ev(`({ out: document.getElementById('ratingOut').textContent, checked: document.querySelector('#cpRating button:nth-child(5)').getAttribute('aria-checked'), on: document.querySelectorAll('#cpRating button.is-on').length })`);
check('评分：点第 5 颗 → 5 / 5 · 太棒了，五颗全亮', rt.out === '5 / 5 · 太棒了' && rt.checked === 'true' && rt.on === 5, rt);
await keyOn('#cpRating', 'ArrowLeft'); await sleep(80);
rt = await ev(`({ out: document.getElementById('ratingOut').textContent, focus: document.activeElement.getAttribute('aria-label'), checked: document.querySelector('#cpRating button:nth-child(4)').getAttribute('aria-checked') })`);
check('评分：← → 4 星并聚焦到第 4 颗', rt.out === '4 / 5 · 很好' && rt.focus === '4 星' && rt.checked === 'true', rt);

let calv = await ev(`({ title: document.getElementById('calTitle').textContent, sel: document.querySelector('#calGrid .is-sel').textContent, today: document.querySelector('#calGrid .is-today').textContent, dots: document.querySelectorAll('#calGrid .is-dot').length, echo: document.getElementById('calEcho').textContent })`);
check('迷你月历：2026 年 12 月 · 今天 22 号（也有记录点）· 选中 22 · 13 个记录点', calv.title === '2026 年 12 月' && calv.sel === '22' && calv.today === '22' && calv.dots === 13 && calv.echo.includes('12 月 22 日 周二'), calv);
await click('#calNext'); await sleep(100);
calv = await ev(`({ title: document.getElementById('calTitle').textContent, sel: document.querySelector('#calGrid .is-sel').textContent, echo: document.getElementById('calEcho').textContent })`);
check('迷你月历：下一月 → 2027 年 1 月，选中回到 1 号', calv.title === '2027 年 1 月' && calv.sel === '1' && calv.echo.includes('1 月 1 日'), calv);
await click('#calPrev'); await sleep(100);
await click('#calGrid [data-day="18"]'); await sleep(100);
calv = await ev(`({ sel: document.querySelector('#calGrid .is-sel').textContent, echo: document.getElementById('calEcho').textContent })`);
check('迷你月历：点 18 号 → 选中转移、回显含星期', calv.sel === '18' && calv.echo.includes('12 月 18 日 周五'), calv);
await keyOn('#calGrid', 'ArrowRight'); await sleep(100);
calv = await ev(`({ sel: document.querySelector('#calGrid .is-sel').textContent, echo: document.getElementById('calEcho').textContent, focus: document.activeElement.textContent })`);
check('迷你月历：→ 键把选中与焦点移到 19 号', calv.sel === '19' && calv.focus === '19' && calv.echo.includes('12 月 19 日 周六'), calv);

await click('#cpTl li:nth-child(3) .cp-tl__btn'); await sleep(100);
let tlv = await ev(`({ active: document.querySelector('#cpTl li.is-active')?.dataset ? [...document.querySelectorAll('#cpTl li')].findIndex(l => l.classList.contains('is-active')) : -1, echo: document.getElementById('tlEcho').textContent })`);
check('时间线：点第 3 条 → 该条高亮、回显详情', tlv.active === 2 && tlv.echo === '查看：14:00 团队同步 · 待开始', tlv);

await click('#cpTree [role="treeitem"][aria-expanded="false"] > .cp-tree__row'); await sleep(120);
let trev = await ev(`(() => { const li = document.querySelectorAll('#cpTree > li')[1]; return { exp: li.getAttribute('aria-expanded'), groupHidden: li.querySelector('ul').hidden, echo: document.getElementById('treeEcho').textContent, sel: li.getAttribute('aria-selected') }; })()`);
check('树形控件：点「生活」→ 展开 2 个子项并选中', trev.exp === 'true' && trev.groupHidden === false && trev.echo.includes('生活 · 已展开 · 2 个子项') && trev.sel === 'true', trev);
await keyOn('#cpTree > li:nth-child(2)', 'ArrowLeft'); await sleep(100);
trev = await ev(`(() => { const li = document.querySelectorAll('#cpTree > li')[1]; return { exp: li.getAttribute('aria-expanded'), groupHidden: li.querySelector('ul').hidden, echo: document.getElementById('treeEcho').textContent }; })()`);
check('树形控件：← 折叠回去、子项隐藏', trev.exp === 'false' && trev.groupHidden === true && trev.echo.includes('已折叠'), trev);
await keyOn('#cpTree > li:nth-child(1)', 'ArrowDown'); await sleep(100);
trev = await ev(`({ focus: document.activeElement.getAttribute('aria-selected'), label: document.activeElement.querySelector('.cp-tree__row').textContent.trim() })`);
check('树形控件：↓ 走到下一个可见节点（工作 → 周报）', trev.focus === 'false' && trev.label.startsWith('周报'), trev);

const sttZero = await ev(`(() => { document.getElementById('statReplay').click(); return document.getElementById('statNum').textContent; })()`);
await until(`document.getElementById('statNum').textContent === '168'`, 8000);
const sttAfter = await ev(`document.getElementById('statNum').textContent`);
check('统计数：点重播 → 立即归 0 再滚上来，最后落定 168', sttZero === '0' && sttAfter === '168', { sttZero, sttAfter });

await click('#carNext'); await sleep(100);
let carv = await ev(`({ echo: document.getElementById('carEcho').textContent, tf: document.getElementById('carTrack').style.transform, cur: [...document.querySelectorAll('#carDots button')].findIndex(b => b.getAttribute('aria-current') === 'true'), hid: [...document.querySelectorAll('.cp-car__slide')].map(s => s.getAttribute('aria-hidden')) })`);
check('轮播：下一张 → 轨道 -100%、圆点 1 号 current、第 1 张 aria-hidden', carv.echo === '第 2 / 3 张' && carv.tf === 'translateX(-100%)' && carv.cur === 1 && carv.hid[0] === 'true' && carv.hid[1] === 'false', carv);
await keyOn('#cpCar', 'ArrowRight'); await sleep(80);
carv = await ev(`({ echo: document.getElementById('carEcho').textContent })`);
check('轮播：→ 键切到第 3 张', carv.echo === '第 3 / 3 张', carv);
await click('#carDots button:nth-child(2)'); await sleep(80);
carv = await ev(`({ echo: document.getElementById('carEcho').textContent })`);
check('轮播：点圆点回到第 2 张', carv.echo === '第 2 / 3 张', carv);

/* ---------- 导航 ---------- */
await click('#tabWeek'); await sleep(80);
await click('#tabMonth'); await sleep(550);
let tbs = await ev(`({ sel: [...document.querySelectorAll('#cpTabs .cp-tab')].findIndex(b => b.getAttribute('aria-selected') === 'true'), panes: [...document.querySelectorAll('.cp-tabpane')].map(p => !p.hidden), ink: document.getElementById('tabsInk').style.transform, inkW: document.getElementById('tabsInk').style.width, echo: document.getElementById('tabsEcho').textContent, tabidx: [...document.querySelectorAll('#cpTabs .cp-tab')].map(b => b.tabIndex) })`);
check('标签页：点「月」→ 页签 3 选中、只有月面板可见、指示条滑到第 3 格', tbs.sel === 2 && tbs.panes.join() === 'false,false,true,false' && tbs.ink.startsWith('translateX(') && parseFloat(tbs.inkW) > 30 && tbs.echo === '当前页签：月' && tbs.tabidx.join() === '-1,-1,0,-1', tbs);
await keyOn('#cpTabs .cp-tab:nth-child(3)', 'ArrowRight'); await sleep(400);
tbs = await ev(`({ sel: [...document.querySelectorAll('#cpTabs .cp-tab')].findIndex(b => b.getAttribute('aria-selected') === 'true'), echo: document.getElementById('tabsEcho').textContent, focus: document.activeElement.id })`);
check('标签页：→ 键切到「年」并把焦点带过去', tbs.sel === 3 && tbs.focus === 'tabYear' && tbs.echo === '当前页签：年', tbs);
await click('#tabWeek');

let cr = await ev(`({ mids: [...document.querySelectorAll('#cpCrumb .cp-crumb__mid')].filter(l => !l.hidden).length, exp: document.getElementById('crumbMore').getAttribute('aria-expanded'), echo: document.getElementById('crumbEcho').textContent })`);
check('面包屑：默认折叠 3 级中段、aria-expanded=false', cr.mids === 0 && cr.exp === 'false' && cr.echo.includes('已折叠 3 级'), cr);
await click('#crumbMore'); await sleep(80);
cr = await ev(`({ mids: [...document.querySelectorAll('#cpCrumb .cp-crumb__mid')].filter(l => !l.hidden).length, exp: document.getElementById('crumbMore').getAttribute('aria-expanded'), echo: document.getElementById('crumbEcho').textContent, cur: document.querySelector('#cpCrumb a[aria-current="page"]').textContent })`);
check('面包屑：点「…」→ 展开全部 5 级、末级 aria-current=page', cr.mids === 3 && cr.exp === 'true' && cr.echo.includes('已展开全部 5 级') && cr.cur === '周报', cr);
await click('#cpCrumb .cp-crumb__mid a'); await sleep(80);
cr = await ev(`({ echo: document.getElementById('crumbEcho').textContent })`);
check('面包屑：点中间层级 → 回显将跳转', cr.echo === '将跳转到：项目', cr);

let stp = await ev(`({ now: document.querySelector('#cpSteps li.is-now b').textContent, done: document.querySelectorAll('#cpSteps li.is-done').length, prevDis: document.getElementById('stepPrev').disabled, echo: document.getElementById('stepEcho').textContent, cur: document.querySelector('#cpSteps [aria-current="step"] b').textContent })`);
check('步骤条：初始第 2 步「定时间」进行中、第 1 步已完成、上一步可用', stp.now === '定时间' && stp.done === 1 && stp.prevDis === false && stp.echo === '第 2 / 3 步 · 定时间' && stp.cur === '定时间', stp);
await click('#stepNext'); await sleep(100);
stp = await ev(`({ now: document.querySelector('#cpSteps li.is-now b').textContent, done: document.querySelectorAll('#cpSteps li.is-done').length, nextDis: document.getElementById('stepNext').disabled, nextTxt: document.getElementById('stepNext').textContent, echo: document.getElementById('stepEcho').textContent })`);
check('步骤条：下一步 → 第 3 步进行中、前两步打勾、下一步按钮改文案并禁用', stp.now === '开始专注' && stp.done === 2 && stp.nextDis === true && stp.nextTxt.includes('开始专注') && stp.echo === '第 3 / 3 步 · 开始专注', stp);
await click('#stepPrev'); await sleep(100);
stp = await ev(`({ now: document.querySelector('#cpSteps li.is-now b').textContent, done: document.querySelectorAll('#cpSteps li.is-done').length })`);
check('步骤条：上一步 → 回到第 2 步', stp.now === '定时间' && stp.done === 1, stp);

await click('#cpTabbar [role="tab"]:nth-child(4)'); await sleep(450);
let tbb = await ev(`({ sel: [...document.querySelectorAll('#cpTabbar [role="tab"]')].findIndex(b => b.getAttribute('aria-selected') === 'true'), echo: document.getElementById('tabbarEcho').textContent, tf: document.getElementById('tabbarPill').style.transform, w: document.getElementById('tabbarPill').style.width, dot: document.querySelector('.cp-tabbar__dot').textContent, tone: document.getElementById('cpTabbar').getAttribute('data-liquid-tone') })`);
check('底部标签栏：点「数据」→ 选中第 3 项、透镜片移位改宽、回显未读', tbb.sel === 2 && tbb.tf.startsWith('translateX(') && parseFloat(tbb.w) > 40 && tbb.echo.includes('当前：数据') && tbb.echo.includes('2 条未读') && tbb.dot === '2' && tbb.tone === 'dark', tbb);
await keyOn('#cpTabbar [role="tab"]:nth-child(4)', 'ArrowRight'); await sleep(400);
tbb = await ev(`({ sel: [...document.querySelectorAll('#cpTabbar [role="tab"]')].findIndex(b => b.getAttribute('aria-selected') === 'true'), focus: document.activeElement.querySelector('span').textContent, echo: document.getElementById('tabbarEcho').textContent })`);
check('底部标签栏：→ 键切到「我的」并聚焦', tbb.sel === 3 && tbb.focus === '我的' && tbb.echo.includes('当前：我的'), tbb);

let sp2 = await ev(`({ now: document.getElementById('splitBar').getAttribute('aria-valuenow'), pct: document.getElementById('cpSplit2').style.getPropertyValue('--split'), echo: document.getElementById('split2Echo').textContent })`);
check('分栏拖拽：初始 44% / 56%、aria-valuenow=44', sp2.now === '44' && sp2.pct === '44%' && sp2.echo === '左栏 44% · 右栏 56%', sp2);
await keyOn('#splitBar', 'ArrowRight'); await keyOn('#splitBar', 'ArrowRight'); await sleep(80);
sp2 = await ev(`({ now: document.getElementById('splitBar').getAttribute('aria-valuenow'), echo: document.getElementById('split2Echo').textContent })`);
check('分栏拖拽：→ 两次 → 52% / 48%', sp2.now === '52' && sp2.echo === '左栏 52% · 右栏 48%', sp2);
const spDrag = await ev(`(() => { const bar = document.getElementById('splitBar'), r = document.getElementById('cpSplit2').getBoundingClientRect(); const x = r.left + r.width * 0.25; bar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 3, clientX: x, clientY: r.top + 20 })); bar.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 3, clientX: x, clientY: r.top + 20 })); bar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3, clientX: x, clientY: r.top + 20 })); return { now: bar.getAttribute('aria-valuenow'), echo: document.getElementById('split2Echo').textContent }; })()`);
check('分栏拖拽：指针拖到 25% 处 → 夹取到 25%、回显已调整', spDrag.now === '25' && spDrag.echo === '已调整：左栏 25% · 右栏 75%', spDrag);
await keyOn('#splitBar', 'End'); await keyOn('#splitBar', 'Home');

/* ---------- 反馈 + 浮层 ---------- */
await click('#loadBtn'); await sleep(120);
let ld = await ev(`({ state: document.getElementById('loadBox').dataset.state, text: document.getElementById('loadBox').textContent, busy: document.getElementById('loadBox').getAttribute('aria-busy'), spin: !!document.querySelector('#loadBox .cp-spin') })`);
check('加载指示：点重新加载 → loading 态、转圈出现、aria-busy=true', ld.state === 'loading' && ld.text.includes('加载中') && ld.busy === 'true' && ld.spin === true, ld);
await until(`document.getElementById('loadBox').dataset.state === 'done'`, 8000);
ld = await ev(`({ state: document.getElementById('loadBox').dataset.state, text: document.getElementById('loadBox').textContent, busy: document.getElementById('loadBox').getAttribute('aria-busy'), toast: document.getElementById('toastText').textContent })`);
check('加载指示：转完之后回落到已加载 6 条并 Toast', ld.state === 'done' && ld.text === '已加载 6 条记录' && ld.busy === null && ld.toast === '已刷新 6 条记录', ld);

await click('#pcBtn'); await sleep(250);
let pc = await ev(`({ hidden: document.getElementById('pcPop').hidden, exp: document.getElementById('pcBtn').getAttribute('aria-expanded'), focus: document.activeElement.id, echo: document.getElementById('pcEcho').textContent, tone: document.getElementById('pcPop').getAttribute('data-liquid-tone'), optics: document.getElementById('pcPop').getAttribute('data-liquid-optics') })`);
check('气泡确认：点扳机 → 气泡弹出并转浅色、焦点在「取消」、已挂折射', pc.hidden === false && pc.exp === 'true' && pc.focus === 'pcCancel' && pc.tone === 'light' && pc.optics === 'svg' && pc.echo.includes('已打开'), pc);
await click('#pcCancel'); await sleep(120);
pc = await ev(`({ hidden: document.getElementById('pcPop').hidden, focus: document.activeElement.id, echo: document.getElementById('pcEcho').textContent })`);
check('气泡确认：取消 → 收起、焦点归还、回显已取消', pc.hidden === true && pc.focus === 'pcBtn' && pc.echo === '已取消删除，什么都没发生', pc);
await click('#pcBtn'); await sleep(200); await click('#pcOk'); await sleep(150);
pc = await ev(`({ hidden: document.getElementById('pcPop').hidden, echo: document.getElementById('pcEcho').textContent, toast: document.getElementById('toastText').textContent, act: document.getElementById('toastAct').hidden, kind: document.getElementById('toast').dataset.kind })`);
check('气泡确认：确认删除 → 收起并给可撤销 Toast', pc.hidden === true && pc.echo.includes('已删除「周报整理」') && pc.toast === '已删除「周报整理」' && pc.act === false && pc.kind === 'warn', pc);

let nf = await ev(`({ count: document.getElementById('notifCount').textContent, unread: document.querySelectorAll('.cp-notif__item[data-read="false"]').length })`);
check('通知列表：初始 2 条未读', nf.count === '2 条未读' && nf.unread === 2, nf);
await click('.cp-notif__item'); await sleep(100);
nf = await ev(`({ count: document.getElementById('notifCount').textContent, unread: document.querySelectorAll('.cp-notif__item[data-read="false"]').length, first: document.querySelector('.cp-notif__item').dataset.read })`);
check('通知列表：点第一条 → 标为已读、未读变 1 条', nf.count === '1 条未读' && nf.unread === 1 && nf.first === 'true', nf);
await click('#notifAll'); await sleep(120);
nf = await ev(`({ count: document.getElementById('notifCount').textContent, unread: document.querySelectorAll('.cp-notif__item[data-read="false"]').length, toast: document.getElementById('toastText').textContent })`);
check('通知列表：全部已读 → 0 条未读、计数改写、回执', nf.count === '全部已读' && nf.unread === 0 && nf.toast === '已全部标为已读', nf);

await click('#paletteBtn'); await sleep(300);
let pal = await ev(`({ open: document.getElementById('palette').open, items: document.querySelectorAll('#paletteList [role="option"]').length, focus: document.activeElement.id, optics: document.getElementById('palette').getAttribute('data-liquid-optics'), echo: document.getElementById('paletteEcho').textContent })`);
check('命令面板：点开 → dialog.showModal 打开、6 条命令、焦点在输入框、玻璃已挂折射', pal.open === true && pal.items === 6 && pal.focus === 'paletteInput' && pal.optics === 'svg' && pal.echo.includes('命令面板已打开'), pal);
await setInput('#paletteInput', '主题'); await sleep(120);
pal = await ev(`({ items: [...document.querySelectorAll('#paletteList [role="option"]')].map(o => o.textContent), sel: document.querySelector('#paletteList [aria-selected="true"]')?.textContent || '' })`);
check('命令面板：输入「主题」→ 筛到 2 条、首条选中', pal.items.length === 2 && pal.items[0].includes('暮紫') && pal.items[1].includes('极光蓝') && pal.sel.includes('暮紫'), pal);
await keyOn('#paletteInput', 'Enter'); await sleep(200);
pal = await ev(`({ open: document.getElementById('palette').open, theme: document.body.dataset.theme, echo: document.getElementById('paletteEcho').textContent })`);
check('命令面板：Enter 执行「切换主题：暮紫」→ 面板关闭、主题真的变了', pal.open === false && pal.theme === 'dusk' && pal.echo === '已执行：切换主题：暮紫', pal);
await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))`); await sleep(300);
pal = await ev(`({ open: document.getElementById('palette').open, items: document.querySelectorAll('#paletteList [role="option"]').length })`);
check('命令面板：Ctrl+Shift+P 从页面任意处唤起', pal.open === true && pal.items === 6, pal);
await setInput('#paletteInput', '极光蓝'); await sleep(100); await keyOn('#paletteInput', 'Enter'); await sleep(200);
pal = await ev(`({ open: document.getElementById('palette').open, theme: document.body.dataset.theme, echo: document.getElementById('paletteEcho').textContent })`);
check('命令面板：执行「切换主题：极光蓝」→ 切回默认主题、面板关闭', pal.open === false && pal.theme === 'aurora' && pal.echo === '已执行：切换主题：极光蓝', pal);
await click('#paletteBtn'); await sleep(250); await keyOn('#paletteInput', 'Escape'); await sleep(350);
pal = await ev(`({ open: document.getElementById('palette').open, focus: document.activeElement.id })`);
check('命令面板：Esc 关闭并把焦点还给「打开命令面板」', pal.open === false && pal.focus === 'paletteBtn', pal);

await click('#actionBtn'); await sleep(350);
let ac = await ev(`(() => { const s = document.getElementById('actionSheet'); return { on: s.classList.contains('is-on'), aria: s.getAttribute('aria-hidden'), focusIn: s.contains(document.activeElement), focusTxt: document.activeElement.textContent.trim(), echo: document.getElementById('actionEcho').textContent, tone: s.getAttribute('data-liquid-tone') }; })()`);
check('底部操作表：打开 → 玻璃面板滑入、焦点落在首个动作、暗场 tone=dark', ac.on === true && ac.aria === 'false' && ac.focusIn === true && ac.focusTxt === '开始这项专注' && ac.echo.includes('操作表已打开') && ac.tone === 'dark', ac);
await click('#actionCancel'); await sleep(200);
ac = await ev(`({ on: document.getElementById('actionSheet').classList.contains('is-on'), aria: document.getElementById('actionSheet').getAttribute('aria-hidden'), focus: document.activeElement.id, echo: document.getElementById('actionEcho').textContent })`);
check('底部操作表：取消 → 收起、焦点回到扳机、回显已取消', ac.on === false && ac.aria === 'true' && ac.focus === 'actionBtn' && ac.echo.includes('已取消'), ac);
await click('#actionBtn'); await sleep(300); await click('.cp-actionsheet__list button[data-act="标记为重点"]'); await sleep(200);
ac = await ev(`({ on: document.getElementById('actionSheet').classList.contains('is-on'), toast: document.getElementById('toastText').textContent, echo: document.getElementById('actionEcho').textContent })`);
check('底部操作表：点「标记为重点」→ 收起、执行回执', ac.on === false && ac.toast === '已执行：标记为重点' && ac.echo === '已执行：标记为重点', ac);
await click('#actionBtn'); await sleep(250); await ev(`document.getElementById('actionScrim').click()`); await sleep(200);
ac = await ev(`({ on: document.getElementById('actionSheet').classList.contains('is-on'), echo: document.getElementById('actionEcho').textContent })`);
check('底部操作表：点暗幕 → 收起', ac.on === false && ac.echo === '点暗幕收起', ac);

/* ---------- 非常规 8 件 ---------- */
await ev(`[0,3,6,4].forEach(i => document.querySelectorAll('#lockPad .cp-pattern__dot')[i].click())`); await sleep(120);
let lk = await ev(`({ echo: document.getElementById('lockEcho').textContent, state: document.getElementById('lockEcho').dataset.state, doneDis: document.getElementById('lockDone').disabled, pressed: document.querySelectorAll('#lockPad [aria-pressed="true"]').length, pts: document.getElementById('lockLine').getAttribute('points'), lineStroke: getComputedStyle(document.getElementById('lockLine')).stroke })`);
check('九宫格：逐点选 1-4-7-5 → 4 个点亮起、连成折线、「完成图案」可用、线色取主题 token', lk.pressed === 4 && lk.echo.includes('已连 4 个点') && lk.doneDis === false && lk.pts.split(' ').length === 4 && lk.lineStroke === 'rgb(10, 89, 247)', lk);
await click('#lockDone'); await sleep(100);
lk = await ev(`({ echo: document.getElementById('lockEcho').textContent, state: document.getElementById('lockEcho').dataset.state, doneDis: document.getElementById('lockDone').disabled })`);
check('九宫格：完成 → 输出图案 1 - 4 - 7 - 5、状态 ok', lk.state === 'ok' && lk.echo.includes('已设置图案：1 - 4 - 7 - 5 · 4 个点') && lk.doneDis === true, lk);
await click('#lockReset'); await sleep(100);
lk = await ev(`({ pressed: document.querySelectorAll('#lockPad [aria-pressed="true"]').length, pts: document.getElementById('lockLine').getAttribute('points'), echo: document.getElementById('lockEcho').textContent })`);
check('九宫格：重置 → 清空连线与选中', lk.pressed === 0 && lk.pts === '' && lk.echo.includes('至少 4 个点'), lk);
await ev(`[0,1].forEach(i => document.querySelectorAll('#lockPad .cp-pattern__dot')[i].click())`); await sleep(100);
lk = await ev(`({ echo: document.getElementById('lockEcho').textContent, doneDis: document.getElementById('lockDone').disabled })`);
check('九宫格：只连 2 个点 → 提示至少 4 个、「完成图案」仍禁用', lk.echo.includes('至少 4 个点') && lk.doneDis === true, lk);
await click('#lockReset');
const lkDrag = await ev(`(() => { const pad = document.getElementById('lockPad'), dots = [...document.querySelectorAll('#lockPad .cp-pattern__dot')]; const c = i => { const r = dots[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }; const a = c(0); dots[0].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 9, clientX: a.x, clientY: a.y })); [1,2,4,5,8].forEach(i => { const p = c(i); pad.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 9, clientX: p.x, clientY: p.y })); }); pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, clientX: c(8).x, clientY: c(8).y })); return { echo: document.getElementById('lockEcho').textContent, state: document.getElementById('lockEcho').dataset.state }; })()`);
check('九宫格：按住拖过 1-2-3-5-6-9 → 松手自动结算为 6 个点', lkDrag.state === 'ok' && lkDrag.echo.includes('1 - 2 - 3 - 5 - 6 - 9') && lkDrag.echo.includes('6 个点'), lkDrag);
await click('#lockReset');

await click('#pieBtn'); await sleep(200);
await until(`getComputedStyle(document.querySelectorAll('.cp-pie__item')[0]).opacity === '1'`, 5000);
let pieS = await ev(`({ open: document.getElementById('cpPie').dataset.open, exp: document.getElementById('pieBtn').getAttribute('aria-expanded'), echo: document.getElementById('pieEcho').textContent, op: getComputedStyle(document.querySelectorAll('.cp-pie__item')[0]).opacity, items: document.querySelectorAll('.cp-pie__item').length })`);
check('环形菜单：点中心 → 展开 6 个方向、aria-expanded=true、动作淡入到 1', pieS.open === 'true' && pieS.exp === 'true' && pieS.items === 6 && pieS.op === '1' && pieS.echo.includes('已展开'), pieS);
await click('.cp-pie__item:nth-child(3)'); await sleep(200);
pieS = await ev(`({ open: document.getElementById('cpPie').dataset.open, echo: document.getElementById('pieEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('环形菜单：点「记录想法」→ 执行、收起、回执', pieS.open === 'false' && pieS.echo === '已执行：记录想法' && pieS.toast === '已执行：记录想法', pieS);
await click('#pieBtn'); await sleep(350); await keyOn('#cpPie', 'ArrowRight'); await sleep(80);
pieS = await ev(`({ focus: document.activeElement.dataset.act })`);
check('环形菜单：展开后 → 键把焦点转到第 2 个动作', pieS.focus === '新建任务', pieS);
await keyOn('#cpPie', 'Escape'); await sleep(120);
pieS = await ev(`({ open: document.getElementById('cpPie').dataset.open, focus: document.activeElement.id, echo: document.getElementById('pieEcho').textContent })`);
check('环形菜单：Esc 收起并把焦点还给中心', pieS.open === 'false' && pieS.focus === 'pieBtn' && pieS.echo.includes('已收起'), pieS);

let odoS = await ev(`({ cols: document.querySelectorAll('#cpOdo .cp-odo__col').length, echo: document.getElementById('odoEcho').textContent, aria: document.getElementById('cpOdo').getAttribute('aria-label'), tf: document.querySelector('#cpOdo .cp-odo__col .cp-odo__strip').style.transform })`);
check('滚动数字：初始 986（3 列）、首列竖带滚到 9、读屏读整数', odoS.cols === 3 && odoS.echo === '累计专注 986 分钟 · 约 16.4 小时' && odoS.aria === '累计专注 986 分钟' && odoS.tf === 'translateY(-486px)', odoS);
await click('#odoPlus'); await sleep(150);
odoS = await ev(`({ cols: document.querySelectorAll('#cpOdo .cp-odo__col').length, echo: document.getElementById('odoEcho').textContent, aria: document.getElementById('cpOdo').getAttribute('aria-label'), tfs: [...document.querySelectorAll('#cpOdo .cp-odo__strip')].map(s => s.style.transform) })`);
check('滚动数字：+137 → 1123，位数从 3 长到 4，各列滚到对应数字', odoS.cols === 4 && odoS.echo === '累计专注 1123 分钟 · 约 18.7 小时' && odoS.aria === '累计专注 1123 分钟' && odoS.tfs.join('|') === 'translateY(-54px)|translateY(-54px)|translateY(-108px)|translateY(-162px)', odoS);
await click('#odoReset'); await sleep(150);
odoS = await ev(`({ cols: document.querySelectorAll('#cpOdo .cp-odo__col').length, echo: document.getElementById('odoEcho').textContent })`);
check('滚动数字：重置 → 回到 986（3 列）', odoS.cols === 3 && odoS.echo === '累计专注 986 分钟 · 约 16.4 小时', odoS);

let tyS = await ev(`({ text: document.getElementById('typeOut').textContent, echo: document.getElementById('typeEcho').textContent, cur: !!document.querySelector('.cp-type__cursor') })`);
check('打字机：加载后自动打完 25 字全文、光标在末尾', tyS.text === '专注不是把时间填满，而是把注意力收拢到一件事上。' && tyS.echo.includes('已打完') && tyS.cur === true, tyS);
await click('#typeReplay');
let ty0 = await ev(`({ len: document.getElementById('typeOut').textContent.length, echo: document.getElementById('typeEcho').textContent })`);
check('打字机：点重播 → 先清空、回显 0 / 24', ty0.len === 0 && ty0.echo.includes('0 / 24') && ty0.echo.includes('正在打字'), ty0);
await until(`document.getElementById('typeOut').textContent.length === 24 && document.getElementById('typeEcho').textContent.includes('已打完')`, 12000);
tyS = await ev(`({ text: document.getElementById('typeOut').textContent, echo: document.getElementById('typeEcho').textContent })`);
check('打字机：重播 → 把 24 字全文逐字吐完并回显「已打完」', tyS.text === '专注不是把时间填满，而是把注意力收拢到一件事上。' && tyS.echo.includes('已打完 · 共 24 字'), tyS);

await keyOn('#joyBase', 'ArrowRight'); await keyOn('#joyBase', 'ArrowUp'); await sleep(80);
let jy = await ev(`({ echo: document.getElementById('joyEcho').textContent, vt: document.getElementById('joyBase').getAttribute('aria-valuetext'), tf: document.getElementById('joyKnob').style.transform, now: document.getElementById('joyBase').getAttribute('aria-valuenow') })`);
check('摇杆：方向键 → 上右（x .25 / y -.25）、旋钮偏移、aria-valuetext 同步', jy.echo === '上右 · x 0.25 / y -0.25' && jy.vt.includes('上右') && jy.tf.replace(/\.0/g, '').replace(/\s+/g, '') === 'translate(10px,-10px)' && jy.now === '35', jy);
const jyDrag = await ev(`(() => { const b = document.getElementById('joyBase'), r = b.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 5, clientX: cx + 80, clientY: cy })); const mid = document.getElementById('joyEcho').textContent; b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 5, clientX: cx + 80, clientY: cy })); return { mid, after: document.getElementById('joyEcho').textContent, free: document.getElementById('joyKnob').classList.contains('is-free') }; })()`);
check('摇杆：拖到右缘 → 夹到 x 1.00、松手回中并带弹簧过渡', jyDrag.mid === '右 · x 1.00 / y 0.00' && jyDrag.after === '居中 · x 0.00 / y 0.00' && jyDrag.free === true, jyDrag);
await keyOn('#joyBase', 'Home');

let hueS = await ev(`({ echo: document.getElementById('hueEcho').textContent, now: document.getElementById('hueWheel').getAttribute('aria-valuenow'), hex: document.getElementById('hueHex').textContent, scales: document.querySelectorAll('#hueScales i').length, hueNow: getComputedStyle(document.getElementById('cpHue')).getPropertyValue('--hue').trim(), chip: getComputedStyle(document.getElementById('hueChip')).backgroundColor })`);
check('色轮：初始 H 212°、显示 #2C7FDD、5 档明度色阶、主色块为 hsl 现算', hueS.now === '212' && hueS.echo.includes('H 212°') && hueS.hex === '#2C7FDD' && hueS.scales === 5 && hueS.hueNow === '212' && hueS.chip === 'rgb(44, 127, 221)', hueS);
await keyOn('#hueWheel', 'ArrowRight');
await until(`getComputedStyle(document.getElementById('hueChip')).backgroundColor === 'rgb(44, 97, 221)'`, 4000);
hueS = await ev(`({ echo: document.getElementById('hueEcho').textContent, now: document.getElementById('hueWheel').getAttribute('aria-valuenow'), vt: document.getElementById('hueWheel').getAttribute('aria-valuetext'), hex: document.getElementById('hueHex').textContent, chip: getComputedStyle(document.getElementById('hueChip')).backgroundColor })`);
check('色轮：→ 键转 10° → H 222°、色块与读出同步', hueS.now === '222' && hueS.echo.includes('H 222°') && hueS.vt === '色相 222 度' && hueS.hex === '#2C61DD' && hueS.chip === 'rgb(44, 97, 221)', hueS);
const hueDrag = await ev(`(() => { const w = document.getElementById('hueWheel'), r = w.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; w.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 7, clientX: cx, clientY: cy - 60 })); const top = document.getElementById('hueWheel').getAttribute('aria-valuenow'); w.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, clientX: cx + 60, clientY: cy })); const right = document.getElementById('hueWheel').getAttribute('aria-valuenow'); w.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: cx + 60, clientY: cy })); return { top, right }; })()`);
check('色轮：点正上方 → 0°（红），拖到正右方 → 90°（黄）', hueDrag.top === '0' && hueDrag.right === '90', hueDrag);

await click('#cpFlip');
await until(`/matrix3d/.test(getComputedStyle(document.querySelector('.cp-flip__inner')).transform)`, 6000);
let fl2 = await ev(`({ flipped: document.getElementById('cpFlip').dataset.flipped, pressed: document.getElementById('cpFlip').getAttribute('aria-pressed'), front: document.querySelector('.cp-flip__face--front').getAttribute('aria-hidden'), back: document.querySelector('.cp-flip__face--back').getAttribute('aria-hidden'), rot: getComputedStyle(document.querySelector('.cp-flip__inner')).transform })`);
check('翻转卡：点击 → 翻到背面（rotateY 180°）、aria-pressed=true、正反面 aria-hidden 互换', fl2.flipped === 'true' && fl2.pressed === 'true' && fl2.front === 'true' && fl2.back === 'false' && /matrix3d/.test(fl2.rot), fl2);
await keyOn('#cpFlip', 'Enter'); await sleep(150);
fl2 = await ev(`({ flipped: document.getElementById('cpFlip').dataset.flipped, pressed: document.getElementById('cpFlip').getAttribute('aria-pressed'), back: document.querySelector('.cp-flip__face--back').getAttribute('aria-hidden') })`);
check('翻转卡：Enter → 翻回正面', fl2.flipped === 'false' && fl2.pressed === 'false' && fl2.back === 'true', fl2);

const sgS = await ev(`(() => { const c = document.getElementById('signPad'), r = c.getBoundingClientRect(); const x = r.left + r.width * 0.2, y = r.top + r.height * 0.5; c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 11, clientX: x, clientY: y })); c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 11, clientX: x + 60, clientY: y + 20 })); c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 11, clientX: x + 120, clientY: y - 10 })); c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, clientX: x + 120, clientY: y - 10 })); const ctx = c.getContext('2d'); const data = ctx.getImageData(Math.round(c.width * 0.2), Math.round(c.height * 0.5), 60, 6).data; let ink = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 0) ink++; return { strokes: c.dataset.strokes, echo: document.getElementById('signEcho').textContent, ink }; })()`);
check('签名板：按下拖动一笔 → 笔画计数 1、回显、canvas 上真的落了墨', sgS.strokes === '1' && sgS.echo === '已写 1 笔 · 点「清除」重来' && sgS.ink > 0, sgS);
await click('#signClear'); await sleep(100);
const sg2 = await ev(`(() => { const c = document.getElementById('signPad'); const ctx = c.getContext('2d'); const data = ctx.getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 0) ink++; return { strokes: c.dataset.strokes, echo: document.getElementById('signEcho').textContent, ink }; })()`);
check('签名板：清除 → 笔迹清空、计数归零', sg2.strokes === '0' && sg2.echo.includes('已清除') && sg2.ink === 0, sg2);

await ev(`[...document.querySelectorAll('.cp-tipwrap')].forEach(w => { w.dispatchEvent(new PointerEvent('pointerenter')); w.dispatchEvent(new PointerEvent('pointerleave')); }); 1`);
  await sleep(200);
  await ev(`[...document.querySelectorAll('.cp-tipwrap')].forEach(w => { w.dispatchEvent(new PointerEvent('pointerenter')); w.dispatchEvent(new PointerEvent('pointerleave')); }); 1`);
  await sleep(200);

/* ================= 11. 补全 35 件：输入 / 选择 ================= */
await click('#numPlus'); await sleep(60);
let nm = await ev(`({ v: document.getElementById('numVal').value, echo: document.getElementById('numEcho').textContent, now: document.getElementById('numVal').getAttribute('aria-valuenow') })`);
check('数字输入框：+ → 13、aria-valuenow 同步', nm.v === '13' && nm.echo === '已设 13 分钟 · 范围 0–24' && nm.now === '13', nm);
await click('#numMinus'); await click('#numMinus'); await click('#numMinus'); await click('#numMinus'); await sleep(60);
nm = await ev(`({ v: document.getElementById('numVal').value, minus: document.getElementById('numMinus').disabled })`);
await keyOn('#numVal', 'End'); await keyOn('#numVal', 'ArrowUp'); await sleep(60);
let nm2 = await ev(`({ v: document.getElementById('numVal').value, plus: document.getElementById('numPlus').disabled, echo: document.getElementById('numEcho').textContent })`);
check('数字输入框：− 四次到 9；End 到 24 后再加被夹在 24、+ 键禁用', nm.v === '9' && nm.minus === false && nm2.v === '24' && nm2.plus === true && nm2.echo.includes('已设 24 分钟'), { nm, nm2 });

await setInput('#affInput', '12800'); await sleep(60);
let af = await ev(`({ cnt: document.getElementById('affCount').textContent, echo: document.getElementById('affEcho').textContent, clr: document.getElementById('affClear').hidden, full: document.getElementById('affBox').dataset.full })`);
check('前后缀输入：改值 → 字数 5 / 12、清除键出现', af.cnt === '5 / 12' && af.echo.includes('已填 ¥12800 元') && af.clr === false && af.full === 'false', af);
await setInput('#affInput', '123456789012'); await sleep(60);
let af2 = await ev(`({ full: document.getElementById('affBox').dataset.full, cnt: document.getElementById('affCount').textContent, echo: document.getElementById('affEcho').textContent })`);
check('前后缀输入：写满 12 字 → 满格标记、回显还可写 0 字', af2.full === 'true' && af2.cnt === '12 / 12' && af2.echo.includes('还可写 0 字'), af2);
await click('#affClear'); await sleep(60);
let af3 = await ev(`({ v: document.getElementById('affInput').value, echo: document.getElementById('affEcho').textContent, clr: document.getElementById('affClear').hidden })`);
check('前后缀输入：清空 → 回显未填写、清除键隐藏', af3.v === '' && af3.echo === '未填写 · 上限 12 字' && af3.clr === true, af3);

await click('#casBtn'); await sleep(120);
let ca = await ev(`({ hidden: document.getElementById('casPanel').hidden, exp: document.getElementById('casBtn').getAttribute('aria-expanded'), a: document.querySelectorAll('#casColA .cp-cas__opt').length, b: [...document.querySelectorAll('#casColB .cp-cas__opt')].map(x => x.textContent).join(',') })`);
check('级联选择：点扳机 → 展开两列，左 3 省、右列是广东的 3 个城市', ca.hidden === false && ca.exp === 'true' && ca.a === 3 && ca.b === '深圳,广州,珠海', ca);
await ev(`[...document.querySelectorAll('#casColA .cp-cas__opt')][1].click()`); await sleep(100);
ca = await ev(`({ b: [...document.querySelectorAll('#casColB .cp-cas__opt')].map(x => x.textContent).join(',') })`);
check('级联选择：点「浙江」→ 右列联动成杭州 / 宁波 / 温州', ca.b === '杭州,宁波,温州', ca);
await ev(`[...document.querySelectorAll('#casColB .cp-cas__opt')][1].click()`); await sleep(120);
ca = await ev(`({ val: document.getElementById('casVal').textContent, echo: document.getElementById('casEcho').textContent, hidden: document.getElementById('casPanel').hidden, exp: document.getElementById('casBtn').getAttribute('aria-expanded') })`);
check('级联选择：选「宁波」→ 落定并收起、回显「已选：浙江 / 宁波」', ca.val === '浙江 / 宁波' && ca.echo === '已选：浙江 / 宁波' && ca.hidden === true && ca.exp === 'false', ca);

let tf = await ev(`({ l: document.getElementById('tfCountL').textContent, r: document.getElementById('tfCountR').textContent, toR: document.getElementById('tfToRight').disabled, toL: document.getElementById('tfToLeft').disabled, echo: document.getElementById('tfEcho').textContent })`);
check('穿梭框：初态 左 3 / 右 2、两键都禁用', tf.l === '3' && tf.r === '2' && tf.toR === true && tf.toL === true && tf.echo === '已选 2 项：查看报表、导出数据', tf);
await ev(`(() => { const cb = document.querySelector('#tfRight input[value="导出数据"]'); cb.click(); return 1; })()`); await sleep(80);
tf = await ev(`({ toL: document.getElementById('tfToLeft').disabled })`);
await click('#tfToLeft'); await sleep(120);
tf = await ev(`({ l: document.getElementById('tfCountL').textContent, r: document.getElementById('tfCountR').textContent, echo: document.getElementById('tfEcho').textContent })`);
check('穿梭框：勾「导出数据」→ 移回可选 → 左 4 / 右 1', tf.l === '4' && tf.r === '1' && tf.echo === '已选 1 项：查看报表', tf);

await click('#tpBtn'); await sleep(120);
let tpv = await ev(`({ hidden: document.getElementById('tpPop').hidden, h: document.querySelectorAll('#tpHours .cp-tp__opt').length, m: document.querySelectorAll('#tpMins .cp-tp__opt').length, selH: document.querySelector('#tpHours [aria-selected="true"]').textContent, selM: document.querySelector('#tpMins [aria-selected="true"]').textContent })`);
check('时间选择器：展开 → 24 小时 × 4 刻钟两列，待选 10:30 高亮', tpv.hidden === false && tpv.h === 24 && tpv.m === 4 && tpv.selH === '10' && tpv.selM === '30', tpv);
await ev(`[...document.querySelectorAll('#tpHours .cp-tp__opt')].find(b => b.textContent === '09').click()`); await sleep(60);
await ev(`[...document.querySelectorAll('#tpMins .cp-tp__opt')].find(b => b.textContent === '15').click()`); await sleep(60);
await click('#tpOk'); await sleep(100);
tpv = await ev(`({ val: document.getElementById('tpVal').textContent, echo: document.getElementById('tpEcho').textContent, hidden: document.getElementById('tpPop').hidden })`);
check('时间选择器：点 09 + 15 → 确定落定 09:15 并收起', tpv.val === '09:15' && tpv.echo === '已选 09:15' && tpv.hidden === true, tpv);

await ev(`[...document.querySelectorAll('#drChips button')].find(b => b.dataset.days === '30').click()`); await sleep(80);
let dr = await ev(`({ s: document.getElementById('drStart').textContent, e: document.getElementById('drEnd').textContent, echo: document.getElementById('drEcho').textContent, chk: document.querySelector('#drChips [aria-checked="true"]').textContent.trim() })`);
check('日期范围：点「近 30 天」→ 11-23 → 12-22、回显共 30 天', dr.s === '11-23' && dr.e === '12-22' && dr.echo === '11 月 23 日 – 12 月 22 日 · 共 30 天' && dr.chk === '近 30 天', dr);
await keyOn('#drChips [aria-checked="true"]', 'ArrowRight'); await sleep(80);
dr = await ev(`({ s: document.getElementById('drStart').textContent, echo: document.getElementById('drEcho').textContent, chk: document.querySelector('#drChips [aria-checked="true"]').textContent.trim() })`);
check('日期范围：→ 键切到「近 90 天」→ 起点 09-24、共 90 天', dr.s === '09-24' && dr.echo === '9 月 24 日 – 12 月 22 日 · 共 90 天' && dr.chk === '近 90 天', dr);

await ev(`[...document.querySelectorAll('#cpRcards button')][1].click()`); await sleep(80);
let rc = await ev(`({ echo: document.getElementById('rcEcho').textContent, chk: document.querySelector('#cpRcards [aria-checked="true"]').dataset.rc })`);
check('单选卡片组：点「短休 5 分钟」→ 选中转移并回显', rc.echo === '已选：短休 5 分钟' && rc.chk === '短休 5 分钟', rc);
await ev(`document.querySelector('#cpRcards [aria-checked="true"]').focus()`);
await keyOn('#cpRcards [aria-checked="true"]', 'ArrowRight'); await sleep(80);
rc = await ev(`({ echo: document.getElementById('rcEcho').textContent, focus: document.activeElement.dataset.rc })`);
check('单选卡片组：→ 键换到「长休 15 分钟」且焦点跟随', rc.echo === '已选：长休 15 分钟' && rc.focus === '长休 15 分钟', rc);

await ev(`[...document.querySelectorAll('#cpTchips .cp-tch__btn')].find(b => b.textContent.trim() === '需求评审').click()`); await sleep(80);
let tc = await ev(`({ echo: document.getElementById('tchEcho').textContent, on: [...document.querySelectorAll('#cpTchips .cp-tch__btn')].filter(b => b.getAttribute('aria-pressed') === 'true').length })`);
check('多选标签组：按下「需求评审」→ 3 项、顺序按从左到右', tc.echo === '已选 3 项：设计走查、联调、需求评审' && tc.on === 3, tc);
await ev(`[...document.querySelectorAll('#cpTchips .cp-tch__btn')].find(b => b.textContent.trim() === '联调').click()`); await sleep(80);
tc = await ev(`({ echo: document.getElementById('tchEcho').textContent, pressed: [...document.querySelectorAll('#cpTchips .cp-tch__btn')].find(b => b.textContent.trim() === '联调').getAttribute('aria-pressed') })`);
check('多选标签组：再按「联调」→ 撤掉、aria-pressed=false', tc.echo === '已选 2 项：设计走查、需求评审' && tc.pressed === 'false', tc);

/* ================= 12. 补全：数据 / 导航 ================= */
let dlMore = await ev(`({ shown: [...document.querySelectorAll('#cpDesc .cp-dl__more')].filter(x => getComputedStyle(x).display !== 'none').length, exp: document.getElementById('descMore').getAttribute('aria-expanded') })`);
check('描述列表：初态隐藏 2 项折叠行、按钮 aria-expanded=false', dlMore.shown === 0 && dlMore.exp === 'false', dlMore);
await click('#descMore'); await sleep(120);
dlMore = await ev(`({ shown: [...document.querySelectorAll('#cpDesc .cp-dl__more')].filter(x => getComputedStyle(x).display !== 'none').length, txt: document.getElementById('descMore').textContent, exp: document.getElementById('descMore').getAttribute('aria-expanded') })`);
check('描述列表：点展开 → 5 项全出、按钮变「收起」', dlMore.shown === 2 && dlMore.txt === '收起' && dlMore.exp === 'true', dlMore);
await click('#descMore'); await sleep(80);

await click('#codeCopy'); await sleep(300);
let cd = await ev(`({ echo: document.getElementById('codeEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('代码块：点复制 → 回显复制/选中 2 行并 Toast', (cd.echo.startsWith('已复制 2 行') || cd.echo.startsWith('已选中 2 行')) && cd.toast.includes('命令片段'), cd);

await ev(`document.querySelectorAll('#cpLine .cp-line__pts circle')[5].dispatchEvent(new PointerEvent('pointerenter'))`); await sleep(80);
let ln = await ev(`({ out: document.getElementById('lineOut').textContent, on: [...document.querySelectorAll('#cpLine .cp-line__pts circle')].filter(c => c.classList.contains('is-on')).length })`);
check('折线图：悬停第 6 个点 → 读出「周六 · 8.1 小时」、只亮一个点', ln.out === '周六 · 8.1 小时' && ln.on === 1, ln);

await ev(`document.querySelectorAll('#cpBars button')[6].click()`); await sleep(80);
let br = await ev(`({ out: document.getElementById('barOut').textContent, sel: [...document.querySelectorAll('#cpBars button')].findIndex(b => b.getAttribute('aria-selected') === 'true'), peak: document.querySelector('#cpBars .is-peak')?.dataset.v })`);
check('柱状图：点「日」柱 → 选中转移、读出周日 7.4 小时、周六仍是峰值柱', br.out === '周日 · 7.4 小时' && br.sel === 6 && br.peak === '周六 · 8.1 小时', br);
await ev(`document.getElementById('cpBars').focus()`); await keyOn('#cpBars', 'Home'); await sleep(60);
br = await ev(`document.getElementById('barOut').textContent`);
check('柱状图：Home → 选中周一', br === '周一 · 4.2 小时', br);

await click('#avaMore'); await sleep(100);
let av = await ev(`({ extra: [...document.querySelectorAll('#cpAva .is-extra')].filter(x => !x.hidden).length, echo: document.getElementById('avaEcho').textContent, exp: document.getElementById('avaMore').getAttribute('aria-expanded'), moreShown: getComputedStyle(document.getElementById('avaMore')).display !== 'none' })`);
check('头像组：点 +3 → 展开其余 3 人、+3 收起、回显 6 人名单', av.extra === 3 && av.echo.startsWith('6 人：') && av.exp === 'true' && av.moreShown === false, av);

await click('#plBtn');
await until(`+document.getElementById('plTrack').getAttribute('aria-valuenow') > 0`, 6000);
let pv = await ev(`({ pressed: document.getElementById('plBtn').getAttribute('aria-pressed'), echo: document.getElementById('plEcho').textContent.slice(0, 4), label: document.getElementById('plBtn').getAttribute('aria-label'), rects: document.querySelectorAll('#plBtn rect').length })`);
check('播放条：点播放 → 正在播放、按钮变暂停（双竖条）、进度在走', pv.pressed === 'true' && pv.echo === '正在播放' && pv.label === '暂停' && pv.rects === 2, pv);
await click('#plBtn'); await sleep(120);
pv = await ev(`({ echo: document.getElementById('plEcho').textContent.slice(0, 3), pressed: document.getElementById('plBtn').getAttribute('aria-pressed') })`);
check('播放条：再点 → 暂停并停住', pv.echo === '已暂停' && pv.pressed === 'false', pv);
await ev(`document.getElementById('plTrack').focus()`); await keyOn('#plTrack', 'End'); await sleep(80);
pv = await ev(`({ echo: document.getElementById('plEcho').textContent, now: document.getElementById('plTrack').getAttribute('aria-valuenow') })`);
check('播放条：End → 跳到 03:40 并显示已播完', pv.now === '220' && pv.echo === '已播完 · 03:40 / 03:40', pv);
await keyOn('#plTrack', 'ArrowLeft'); await sleep(80);
pv = await ev(`document.getElementById('plEcho').textContent`);
check('播放条：← 回退 5 秒到 03:35', pv === '已暂停 · 03:35 / 03:40', pv);

await click('#divMore'); await sleep(80);
check('分隔线：点「管理成员」→ Toast', (await ev(`document.getElementById('toastText').textContent`)) === '已打开成员管理');

await ev(`[...document.querySelectorAll('#cpSide .cp-sidenav__it')].find(b => b.textContent.startsWith('日历')).click()`); await sleep(80);
let sn = await ev(`({ echo: document.getElementById('sideEcho').textContent, cur: document.querySelector('#cpSide [aria-current="page"]').textContent.trim(), n: document.querySelectorAll('#cpSide [aria-current="page"]').length })`);
check('侧边菜单：点「日历」→ 选中转移、只留一个 aria-current、回显', sn.echo === '当前：日历' && sn.cur === '日历' && sn.n === 1, sn);

await ev(`[...document.querySelectorAll('#cpTopnav .cp-topnav__a')].find(b => b.textContent.trim() === '规范').click()`); await sleep(80);
let tn = await ev(`({ echo: document.getElementById('topnavEcho').textContent, cur: document.querySelector('#cpTopnav .cp-topnav__a[aria-current="page"]').textContent.trim() })`);
check('顶部导航栏：点「规范」→ 选中并回显', tn.echo === '当前：规范' && tn.cur === '规范', tn);
await click('#tnMoreBtn'); await sleep(120);
tn = await ev(`({ hidden: document.getElementById('tnMore').hidden, exp: document.getElementById('tnMoreBtn').getAttribute('aria-expanded'), n: document.querySelectorAll('#tnMore [role="menuitem"]').length })`);
check('顶部导航栏：点「更多」→ 展开 3 项菜单', tn.hidden === false && tn.exp === 'true' && tn.n === 3, tn);
await ev(`document.querySelectorAll('#tnMore [role="menuitem"]')[1].click()`); await sleep(120);
tn = await ev(`({ hidden: document.getElementById('tnMore').hidden, echo: document.getElementById('topnavEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('顶部导航栏：点「快捷键」→ 收起菜单、Toast「已执行」、回显', tn.hidden === true && tn.toast === '已执行：快捷键' && tn.echo === '已打开：快捷键', tn);

await ev(`[...document.querySelectorAll('#cpAnchor button')].find(b => b.textContent.trim() === '交互').click()`); await sleep(80);
let an = await ev(`({ echo: document.getElementById('anchorEcho').textContent, sel: document.querySelector('#cpAnchor [aria-selected="true"]').textContent.trim() })`);
check('锚点目录：点「交互」→ 选中转移并回显', an.echo === '定位到「交互」' && an.sel === '交互', an);

await ev(`(() => { const s = document.getElementById('bttScroll'); s.scrollTop = 80; s.dispatchEvent(new Event('scroll')); return s.scrollTop; })()`); await sleep(120);
let bt = await ev(`({ hidden: document.getElementById('bttBtn').hidden, echo: document.getElementById('bttEcho').textContent })`);
check('返回顶部：滚过 40px → 浮出按钮并回显', bt.hidden === false && bt.echo.includes('已滚过 40px'), bt);
await click('#bttBtn'); await until(`document.getElementById('bttScroll').scrollTop === 0`, 30000);
bt = await ev(`({ st: document.getElementById('bttScroll').scrollTop, echo: document.getElementById('bttEcho').textContent, hidden: document.getElementById('bttBtn').hidden })`);
check('返回顶部：点 ↑ → 回顶、按钮隐去、回显「已回到顶部」', bt.st === 0 && bt.echo === '已回到顶部' && bt.hidden === true, bt);

/* ================= 13. 补全：反馈 / 浮层 ================= */
await click('#resultErr'); await sleep(100);
let rs = await ev(`({ kind: document.getElementById('cpResult').dataset.kind, title: document.getElementById('resultTitle').textContent, ico: document.getElementById('resultIco').textContent, main: document.getElementById('resultMain').textContent, alt: document.getElementById('resultAlt').textContent, echo: document.getElementById('resultEcho').textContent, pressed: document.getElementById('resultErr').getAttribute('aria-pressed') })`);
check('结果页：切到失败态 → 图标 ! / 提交失败 / 主按钮重新提交 / 回显', rs.kind === 'err' && rs.title === '提交失败' && rs.ico === '!' && rs.main === '重新提交' && rs.alt === '联系客服' && rs.pressed === 'true' && rs.echo === '失败 · 网络超时 · 主按钮「重新提交」', rs);
await click('#resultOk'); await sleep(80);
rs = await ev(`({ kind: document.getElementById('cpResult').dataset.kind, main: document.getElementById('resultMain').textContent })`);
check('结果页：切回成功态', rs.kind === 'ok' && rs.main === '查看详情', rs);

await click('#topLoadRun');
let tld = await until(`(() => { const b = document.getElementById('topLoadBox'); return b.dataset.state === 'running' ? document.getElementById('topLoadEcho').textContent : ''; })()`, 3000);
check('顶部加载条：点模拟切页 → 立刻进入 running 并回显加载中', typeof tld === 'string' && tld.includes('加载中'), tld);
await until(`document.getElementById('topLoadBox').dataset.state === 'done' && document.getElementById('topLoadEcho').textContent.includes('加载完成')`, 12000);
tld = await ev(`({ state: document.getElementById('topLoadBox').dataset.state, echo: document.getElementById('topLoadEcho').textContent, p: document.getElementById('topLoadBox').style.getPropertyValue('--p') })`);
check('顶部加载条：冲满 → done、回显已加载完成', tld.state === 'done' && tld.echo === '加载完成 · 已切到「本周复盘」' && parseFloat(tld.p) === 100, tld);

await ev(`document.getElementById('capHandle').focus()`); await keyOn('#capHandle', 'ArrowRight'); await keyOn('#capHandle', 'ArrowRight'); await sleep(80);
let cp1 = await ev(`({ now: document.getElementById('capHandle').getAttribute('aria-valuenow'), echo: document.getElementById('capEcho').textContent, ok: document.getElementById('capWrap').dataset.ok })`);
check('拖动验证：→ 两次 → 20%、回显还差 72%', cp1.now === '20' && cp1.echo === '已拖 20% · 还差 72%' && cp1.ok === 'false', cp1);
await keyOn('#capHandle', 'Home'); await sleep(60);
cp1 = await ev(`({ now: document.getElementById('capHandle').getAttribute('aria-valuenow'), hint: document.getElementById('capHint').textContent })`);
check('拖动验证：Home 复位 → 0%', cp1.now === '0' && cp1.hint === '拖动圆钮完成拼图', cp1);
await keyOn('#capHandle', 'End'); await sleep(100);
cp1 = await ev(`({ ok: document.getElementById('capWrap').dataset.ok, echo: document.getElementById('capEcho').textContent, hint: document.getElementById('capHint').textContent, now: document.getElementById('capHandle').getAttribute('aria-valuenow'), toast: document.getElementById('toastText').textContent })`);
check('拖动验证：End 拉满 → 通过、文案与 Toast 同步', cp1.ok === 'true' && cp1.echo === '验证通过 · 可以继续' && cp1.hint === '验证通过' && cp1.now === '100' && cp1.toast === '验证通过', cp1);

let tr = await ev(`({ step: document.getElementById('tourStep').textContent, prev: document.getElementById('tourPrev').disabled, on: document.querySelector('#cpTour .cp-tour__t.is-on').textContent })`);
check('引导气泡：初态第 1 步、「上一步」禁用、目标 1 高亮', tr.step === '1 / 3' && tr.prev === true && tr.on === '搜索框', tr);
await click('#tourNext'); await sleep(80);
tr = await ev(`({ step: document.getElementById('tourStep').textContent, on: document.querySelector('#cpTour .cp-tour__t.is-on').textContent, echo: document.getElementById('tourEcho').textContent, title: document.getElementById('tourTitle').textContent })`);
check('引导气泡：下一步 → 第 2 步、高亮换到「分类栏」', tr.step === '2 / 3' && tr.on === '分类栏' && tr.echo === '第 2 步：用分类栏跳分区' && tr.title === '用分类栏跳分区', tr);
await click('#tourNext'); await sleep(80);
tr = await ev(`({ next: document.getElementById('tourNext').textContent, step: document.getElementById('tourStep').textContent })`);
check('引导气泡：到最后一步按钮变「完成」', tr.next === '完成' && tr.step === '3 / 3', tr);
await click('#tourNext'); await sleep(120);
tr = await ev(`({ done: document.getElementById('cpTour').dataset.done, echo: document.getElementById('tourEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('引导气泡：点完成 → 气泡收起、回显引导完成、Toast', tr.done === 'true' && tr.echo.includes('引导完成') && tr.toast === '新手引导已完成', tr);

await ev(`document.getElementById('hovBtn').focus()`); await sleep(150);
let hv = await ev(`({ hidden: document.getElementById('hovCard').hidden, exp: document.getElementById('hovBtn').getAttribute('aria-expanded'), echo: document.getElementById('hovEcho').textContent })`);
check('悬停卡片：聚焦 @林可 → 资料卡出现、aria-expanded=true', hv.hidden === false && hv.exp === 'true' && hv.echo.includes('已展开'), hv);
await keyOn('#hovBtn', 'Escape'); await sleep(150);
hv = await ev(`({ hidden: document.getElementById('hovCard').hidden, exp: document.getElementById('hovBtn').getAttribute('aria-expanded'), echo: document.getElementById('hovEcho').textContent, active: document.activeElement.id })`);
check('悬停卡片：Esc 收起 → 卡片隐藏、aria-expanded=false、回显未展开', hv.hidden === true && hv.exp === 'false' && hv.echo === '未展开' && hv.active === 'hovBtn', hv);

await click('#lbT1'); await sleep(250);
let lb = await ev(`({ open: document.getElementById('lightbox').open, big: document.getElementById('lbBig').textContent, cap: document.getElementById('lbCap').textContent, echo: document.getElementById('lbEcho').textContent })`);
check('图片查看器：点第 2 张缩略图 → 对话框打开、图 2、计数 2 / 3', lb.open === true && lb.big === '图 2' && lb.cap === '2 / 3 · 松绿主题 · 暗场舞台' && lb.echo === '已打开 第 2 张 · 共 3 张', lb);
await click('#lbNext'); await sleep(120);
lb = await ev(`({ big: document.getElementById('lbBig').textContent, cap: document.getElementById('lbCap').textContent })`);
check('图片查看器：下一张 → 图 3、3 / 3', lb.big === '图 3' && lb.cap.startsWith('3 / 3'), lb);
await click('#lbPrev'); await click('#lbPrev'); await click('#lbPrev'); await sleep(120);
lb = await ev(`document.getElementById('lbBig').textContent`);
check('图片查看器：上一张循环 → 3 → 2 → 1 → 回到 3', lb === '图 3', lb);
await click('#lbClose'); await sleep(200);
lb = await ev(`({ open: document.getElementById('lightbox').open, echo: document.getElementById('lbEcho').textContent, active: document.activeElement.id })`);
check('图片查看器：关闭 → 回显已关闭、焦点回到第 3 张缩略图', lb.open === false && lb.echo === '已关闭 · 焦点回到第 3 张缩略图' && lb.active === 'lbT2', lb);

await ev(`(() => { const a = document.getElementById('cpCtxArea'); const r = a.getBoundingClientRect(); a.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 80, clientY: r.top + 30 })); return 1; })()`); await sleep(150);
let cx = await ev(`({ hidden: document.getElementById('cpCtx').hidden, left: document.getElementById('cpCtx').style.left, echo: document.getElementById('ctxEcho').textContent, n: document.querySelectorAll('#cpCtx .cp-ctx__it').length })`);
check('右键菜单：右键 → 弹出 4 项菜单、回显已打开', cx.hidden === false && cx.n === 4 && cx.echo.startsWith('已打开 · 右键') && cx.left !== '', cx);
await ev(`document.querySelectorAll('#cpCtx .cp-ctx__it')[1].click()`); await sleep(120);
cx = await ev(`({ hidden: document.getElementById('cpCtx').hidden, echo: document.getElementById('ctxEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('右键菜单：点「标记重点」→ 收起并回显已执行', cx.hidden === true && cx.echo === '已执行：标记重点' && cx.toast === '已执行：标记重点', cx);

let ft = await ev(`({ fx: document.getElementById('cpFloat').style.getPropertyValue('--fx'), echo: document.getElementById('floatEcho').textContent })`);
await ev(`document.getElementById('floatHead').focus()`); await keyOn('#floatHead', 'ArrowRight'); await sleep(80);
let ft2 = await ev(`({ fx: document.getElementById('cpFloat').style.getPropertyValue('--fx'), echo: document.getElementById('floatEcho').textContent })`);
check('迷你浮窗：标题栏按 → → 向右挪约 5%、回显百分比更新', parseFloat(ft2.fx) > parseFloat(ft.fx) && ft2.echo.startsWith('位置 ') && ft2.echo.includes('展开'), { ft, ft2 });
await click('#floatMin'); await sleep(100);
ft2 = await ev(`({ min: document.getElementById('cpFloat').dataset.min, exp: document.getElementById('floatMin').getAttribute('aria-expanded'), echo: document.getElementById('floatEcho').textContent, body: getComputedStyle(document.querySelector('.cp-float__body')).display })`);
check('迷你浮窗：点 – → 折叠成标题条、aria-expanded=false', ft2.min === 'true' && ft2.exp === 'false' && ft2.echo.includes('已折叠') && ft2.body === 'none', ft2);

/* ================= 14. 补全：非常规 8 件 ================= */
await ev(`document.getElementById('cpCube').focus()`); await keyOn('#cpCube', 'ArrowRight'); await keyOn('#cpCube', 'ArrowUp'); await sleep(100);
let cbx = await ev(`({ echo: document.getElementById('cubeEcho').textContent, vt: document.getElementById('cpCube').getAttribute('aria-valuetext'), tf: document.getElementById('cubeInner').style.transform })`);
check('3D 立方体：→ 与 ↑ → X -33°、Y 47°、transform 与读出同步', cbx.echo === 'X -33° · Y 47°' && cbx.vt === 'X -33° · Y 47°' && cbx.tf === 'rotateX(-33deg) rotateY(47deg)', cbx);
await keyOn('#cpCube', 'Home'); await sleep(60);
cbx = await ev(`document.getElementById('cubeEcho').textContent`);
check('3D 立方体：Home 回正 → X -18° · Y 32°', cbx === 'X -18° · Y 32°', cbx);

await click('#clockPlus'); await sleep(80);
let ck = await ev(`({ echo: document.getElementById('clockEcho').textContent, digs: ['fcH1','fcH2','fcM1','fcM2'].map(i => document.getElementById(i).textContent).join(''), flip: document.querySelectorAll('.cp-fc__card.is-flip').length, label: document.getElementById('cpClock').getAttribute('aria-label') })`);
check('翻页时钟：+1 分钟 → 10:25、只有变化的那片翻牌', ck.echo === '当前 10:25' && ck.digs === '1025' && ck.flip === 1 && ck.label === '翻页时钟 10:25', ck);
await ev(`document.getElementById('cpClock').focus()`); await keyOn('#cpClock', 'ArrowUp'); await sleep(60);
ck = await ev(`document.getElementById('clockEcho').textContent`);
check('翻页时钟：↑ → 再走一分钟到 10:26', ck === '当前 10:26', ck);
await click('#clockReset'); await sleep(60);
ck = await ev(`document.getElementById('clockEcho').textContent`);
check('翻页时钟：复位 → 10:24', ck === '当前 10:24', ck);

await ev(`document.getElementById('swipeRow').focus()`); await keyOn('#swipeRow', 'ArrowLeft'); await sleep(320);
let sw = await ev(`({ echo: document.getElementById('swipeEcho').textContent, tf: document.getElementById('swipeRow').style.transform })`);
check('滑动删除：← 打开 → 回显已打开、行位移 -84px', sw.echo.startsWith('已打开') && sw.tf === 'translateX(-84px)', sw);
await keyOn('#swipeRow', 'Delete'); await sleep(150);
sw = await ev(`({ hidden: document.getElementById('cpSwipe').hidden, echo: document.getElementById('swipeEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('滑动删除：Delete → 列表项移除、回显已删除、Toast 警示', sw.hidden === true && sw.echo.includes('已删除') && sw.toast.includes('已删除'), sw);

await ev(`(() => { const its = document.querySelectorAll('#cpSort .cp-sort__it'); its[2].focus(); its[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); return 1; })()`); await sleep(100);
let so = await ev(`({ order: [...document.querySelectorAll('#cpSort .cp-sort__it')].map(x => x.dataset.id).join(' > '), nums: [...document.querySelectorAll('#cpSort .cp-sort__it i')].map(i => i.textContent).join(''), echo: document.getElementById('sortEcho').textContent })`);
check('拖拽排序：在第 3 项按 ↑ → 开发换到第 2 位、编号重排、回显', so.order === '调研 > 开发 > 设计 > 复盘' && so.nums === '1234' && so.echo === '顺序：调研 → 开发 → 设计 → 复盘', so);

await ev(`document.querySelectorAll('#cpRadar .cp-radar__pts circle')[0].focus()`); await sleep(80);
let rd2 = await ev(`document.getElementById('radarOut').textContent`);
await ev(`document.querySelectorAll('#cpRadar .cp-radar__pts circle')[0].blur()`); await sleep(80);
let rd3 = await ev(`document.getElementById('radarOut').textContent`);
check('雷达图：聚焦「专注」顶点 → 读出专注 86 分；失焦回到总分摘要', rd2 === '专注 86 分' && rd3 === '总分 366 · 专注 86 最高', { rd2, rd3 });

await ev(`document.getElementById('cpThermo').focus()`); await keyOn('#cpThermo', 'End'); await sleep(100);
let th = await ev(`({ echo: document.getElementById('thermoEcho').textContent, val: document.getElementById('thermoVal').textContent, now: document.getElementById('cpThermo').getAttribute('aria-valuenow'), lv: document.getElementById('cpThermo').dataset.level })`);
check('温度计：End → 30°C、转偏热警示、读出同步', th.echo === '室温 30°C · 偏热，开窗或调低空调' && th.val === '30°' && th.now === '30' && th.lv === 'hot', th);
await keyOn('#cpThermo', 'ArrowDown'); await keyOn('#cpThermo', 'ArrowDown'); await sleep(80);
th = await ev(`({ echo: document.getElementById('thermoEcho').textContent, lv: document.getElementById('cpThermo').dataset.level })`);
check('温度计：↓↓ 到 28°C → 回到舒适档', th.echo === '室温 28°C · 舒适' && th.lv === 'ok', th);

await ev(`document.getElementById('cpMarquee').scrollIntoView({ block: 'center' })`); await sleep(900);
await click('#marqueeBtn'); await sleep(120);
let mq = await ev(`({ paused: document.getElementById('cpMarquee').dataset.paused, echo: document.getElementById('marqueeEcho').textContent, txt: document.getElementById('marqueeBtn').textContent, ps: getComputedStyle(document.querySelector('.cp-marquee__track')).animationPlayState, pressed: document.getElementById('marqueeBtn').getAttribute('aria-pressed') })`);
check('跑马灯：点暂停 → animation-play-state: paused、按钮变继续、回显', mq.paused === 'true' && mq.ps === 'paused' && mq.txt === '继续' && mq.pressed === 'true' && mq.echo === '已暂停 · 文字停在原地', mq);
await click('#marqueeBtn'); await sleep(120);
mq = await ev(`({ paused: document.getElementById('cpMarquee').dataset.paused, echo: document.getElementById('marqueeEcho').textContent, ps: getComputedStyle(document.querySelector('.cp-marquee__track')).animationPlayState })`);
check('跑马灯：再点继续 → 恢复滚动', mq.paused === 'false' && mq.ps === 'running' && mq.echo === '正在滚动', mq);

await ev(`document.getElementById('cpScan').scrollIntoView({ block: 'center' })`); await sleep(900);
await click('#scanBtn'); await sleep(120);
let sc2 = await ev(`({ run: document.getElementById('cpScan').dataset.run, echo: document.getElementById('scanEcho').textContent, txt: document.getElementById('scanBtn').textContent, ps: getComputedStyle(document.querySelector('.cp-scan__line')).animationPlayState })`);
check('扫码框：暂停 → 扫描线停住、按钮变继续、回显', sc2.run === 'false' && sc2.ps === 'paused' && sc2.txt === '继续' && sc2.echo === '已暂停 · 扫描线停住', sc2);
await click('#scanFill'); await sleep(120);
sc2 = await ev(`({ echo: document.getElementById('scanEcho').textContent, toast: document.getElementById('toastText').textContent })`);
check('扫码框：模拟识别 → 回显一串码并 Toast', sc2.echo === '已识别：FOCUS-2026-1222 · 专注任务「整理本周复盘」' && sc2.toast === '已识别二维码', sc2);

  const allOptics = await ev(`[...document.querySelectorAll('.glass')].every(g => g.getAttribute('data-liquid-optics') === 'svg')`);
  check('浮层全开过之后：43 处玻璃全部挂上折射', allOptics === true);
  check('无运行时异常', errors.length === 0, errors.join(' | '));

console.log(`\n${pass} passed, ${fail} failed`);
ws.close();
proc.kill();
process.exit(fail ? 1 : 0);
