/*!
 * fusion/desktop-demo.js · 电脑端自动演示导演
 * 与手机端同一原则：虚拟箭头只负责「画手」，发出的全是合成的 PointerEvent /
 * MouseEvent / KeyboardEvent —— 追光、快捷键、右键菜单、扫光、回弹、Toast
 * 都走 desktop.html 里原有的监听。
 */
(function () {
  'use strict';
  var desk = document.getElementById('desk');
  if (!desk || !window.DK) return;

  var cmd = document.getElementById('cmd');
  var cmdInput = document.getElementById('cmdInput');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.rail [role="tab"]'));
  var goBtn = document.getElementById('goBtn');
  var tasks = document.getElementById('tasks');
  var ctx = document.getElementById('ctx');
  var ctxItems = Array.prototype.slice.call(ctx.querySelectorAll('.ctx__item'));
  var pill = document.querySelector('.rail__pill');
  var demoBtn = document.getElementById('dkDemo');
  var demoLabel = document.getElementById('dkDemoLabel');
  var cap = document.getElementById('dkCap');
  var capNo = document.getElementById('dkCapNo');
  var capText = document.getElementById('dkCapText');
  var glasses = Array.prototype.slice.call(desk.querySelectorAll('.glass'));
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 虚拟指针（箭头） ---------- */
  var cursor = document.createElement('div');
  cursor.className = 'dk-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M3.2 2.6l6.6 17.2 2.7-6.9 7-2.6z" fill="#ffffff" stroke="#0a2a66" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  desk.appendChild(cursor);

  var cur = { x: 0, y: 0 };
  function placeCursor() {
    cursor.style.transform = 'translate(' + (cur.x - 3).toFixed(1) + 'px,' + (cur.y - 3).toFixed(1) + 'px)';
  }
  function showCursor(on) { cursor.dataset.on = on ? 'true' : 'false'; }
  cur.x = Math.round(window.innerWidth * 0.6); cur.y = 170; placeCursor();

  var state = { playing: false };
  var token = 0;

  function abortErr() { var e = new Error('demo-aborted'); e.aborted = true; return e; }
  function sleep(ms) {
    var my = token;
    return new Promise(function (res, rej) {
      setTimeout(function () { if (my !== token) rej(abortErr()); else res(); }, ms);
    });
  }

  /* ---------- 坐标与事件 ---------- */
  function centerOf(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function pe(type, pt, extra) {
    var init = {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 11, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1,
      clientX: pt.x, clientY: pt.y
    };
    if (extra) for (var k in extra) init[k] = extra[k];
    return new PointerEvent(type, init);
  }
  function hover(el, pt) { el.dispatchEvent(pe('pointermove', pt, { buttons: 0 })); }
  function unhover(el) { el.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 11, pointerType: 'mouse' })); }
  function isPressable(el) { return el.classList.contains('press') || el.classList.contains('btn-primary'); }
  function down(el, pt) {
    cursor.classList.add('is-down');
    if (isPressable(el)) el.classList.add('is-down');
    el.dispatchEvent(pe('pointerdown', pt));
  }
  function up(el, pt) {
    cursor.classList.remove('is-down');
    if (isPressable(el)) el.classList.remove('is-down');
    el.dispatchEvent(pe('pointerup', pt));
  }

  /* ---------- 补间与字幕 ---------- */
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function glide(x, y, ms, onFrame) {
    var my = token, x0 = cur.x, y0 = cur.y, t0 = performance.now();
    return new Promise(function (res, rej) {
      function frame(now) {
        if (my !== token) return rej(abortErr());
        var k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
        var e = ease(k);
        cur.x = x0 + (x - x0) * e;
        cur.y = y0 + (y - y0) * e;
        placeCursor();
        if (onFrame) onFrame(cur);
        if (k < 1) requestAnimationFrame(frame); else res();
      }
      requestAnimationFrame(frame);
    });
  }
  function step(no, text) {
    capNo.textContent = no;
    capText.textContent = text;
    cap.classList.add('is-on');
  }

  /* ---------- 一轮演示 ---------- */
  async function cycle() {
    DK.reset();
    glasses.forEach(unhover);
    showCursor(false);
    cur.x = Math.round(window.innerWidth * 0.6); cur.y = 170; placeCursor();
    await sleep(240);

    /* ① 环境呼吸 */
    step('01', '环境呼吸：桌面极光在底层 24–30s 缓慢漂移，给玻璃提供可折的细节');
    await sleep(1400);

    /* ② 悬停追光：划过命令条 */
    step('02', '悬停追光：指针划过命令条，径向高光跟着走（只写 --lg-mx / --lg-my，滤镜不重算）');
    showCursor(true);
    var c = centerOf(cmd);
    await glide(c.x - 190, c.y + 4, 460);
    await glide(c.x + 40, c.y - 4, 900, function (p) { hover(cmd, p); });
    await glide(c.x + 150, c.y + 10, 420, function (p) { hover(cmd, p); });
    unhover(cmd);
    await sleep(140);

    /* ③ Ctrl+K + 输入 */
    step('03', '快捷键：Ctrl / ⌘ + K 聚焦命令条，输入「周报」——原生 search 语义不丢');
    var c2 = centerOf(cmd);
    await glide(c2.x - 20, c2.y, 360);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true }));
    await sleep(300);
    cmdInput.value = '';
    for (var ch of '周报') { cmdInput.value += ch; await sleep(170); }
    await sleep(520);
    cmdInput.value = '';
    cmdInput.blur();
    await sleep(160);

    /* ④ 侧栏切换 */
    step('04', '切换栏目：点侧栏「专注」，亮白选中片 420ms 回弹落位，主卡数据与进度联动上浮');
    var t1 = centerOf(tabs[1]);
    await glide(t1.x, t1.y + 8, 560);
    down(tabs[1], cur);
    await sleep(130);
    up(tabs[1], cur);
    tabs[1].click();
    await sleep(980);

    /* ⑤ 右键任务 → 玻璃菜单（overLight） */
    step('05', '右键菜单：玻璃菜单压在纸面上自动转浅色（overLight），选中「标为今日重点」');
    var row = tasks.querySelector('.task');
    var rr = row.getBoundingClientRect();
    var rp = { x: rr.left + Math.min(240, rr.width * 0.5), y: rr.top + rr.height / 2 };
    await glide(rp.x, rp.y, 700);
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: rp.x, clientY: rp.y, button: 2 }));
    await sleep(520);
    var pinIt = ctx.querySelector('[data-act="pin"]');
    var pp = centerOf(pinIt);
    pp.x = Math.min(pp.x, centerOf(ctx).x + 30);
    await glide(pp.x, pp.y, 480, function (p) { hover(pinIt, p); });
    await sleep(160);
    down(pinIt, cur);
    await sleep(90);
    up(pinIt, cur);
    pinIt.click();
    await sleep(1000);
    unhover(pinIt);

    /* ⑥ 主操作 */
    step('06', '主操作：按下变深蓝 #0846C4 并收 0.975 → 松手 420ms 过冲回弹 → Toast 回执');
    var gb = centerOf(goBtn);
    await glide(gb.x - 30, gb.y, 600);
    await sleep(120);
    down(goBtn, cur);
    await sleep(220);
    up(goBtn, cur);
    goBtn.click();
    await sleep(1200);

    /* ⑦ 复位 */
    step('07', '收尾：再按一次结束专注并写入记录，侧栏回到「今日」——所有状态有回执');
    down(goBtn, cur);
    await sleep(140);
    up(goBtn, cur);
    goBtn.click();
    await sleep(560);
    var t0 = centerOf(tabs[0]);
    await glide(t0.x, t0.y + 8, 560);
    down(tabs[0], cur);
    await sleep(120);
    up(tabs[0], cur);
    tabs[0].click();
    await sleep(900);
    showCursor(false);
    await sleep(450);
    cap.classList.remove('is-on');
  }

  /* ---------- 播放控制 ---------- */
  function run() {
    var my = ++token;
    state.playing = true;
    updateUI();
    (async function loop() {
      try {
        while (my === token) {
          await cycle();
          if (my !== token) break;
          await sleep(700);
        }
      } catch (e) {
        if (!e || !e.aborted) console.error(e);
      }
    })();
  }
  function pause() {
    token++;
    state.playing = false;
    updateUI();
    Array.prototype.forEach.call(desk.querySelectorAll('.is-down'), function (n) { n.classList.remove('is-down'); });
    cursor.classList.remove('is-down');
    showCursor(false);
    glasses.forEach(unhover);
  }
  function updateUI() {
    demoLabel.textContent = state.playing ? '暂停演示' : '自动演示';
    demoBtn.setAttribute('aria-pressed', String(state.playing));
  }

  demoBtn.addEventListener('click', function () {
    if (state.playing) {
      pause();
      step('·', '已暂停 · 点「自动演示」继续，或直接上手操作');
      setTimeout(function () { if (!state.playing) cap.classList.remove('is-on'); }, 1800);
    } else {
      run();
    }
  });

  /* 用户真正碰页面（按钮本身除外）：立刻让位，交还手动 */
  desk.addEventListener('pointerdown', function (e) {
    if (!e.isTrusted || !state.playing) return;
    if (e.target.closest && e.target.closest('#dkDemo')) return;
    pause();
    step('·', '已交给手动操作 · 点右上角「自动演示」再看一遍');
    setTimeout(function () { if (!state.playing) cap.classList.remove('is-on'); }, 2200);
  }, true);

  /* ---------- 启动 ---------- */
  updateUI();
  if (reduced) {
    step('·', '系统开启了「减少动态效果」，自动演示默认关闭；可点右上角「自动演示」观看');
    cap.classList.add('is-on');
  } else {
    setTimeout(function () { if (!state.playing && token === 0) run(); }, 650);
  }
})();
