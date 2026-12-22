/*!
 * fusion/demo.js · 自动演示导演
 *
 * 原则：不复制任何交互逻辑。虚拟指针只是把「手」画出来，它发出的是合成的
 * PointerEvent / focus / click —— 按下、扫光、拖动、落位、overLight 全部走
 * 页面原有的监听与 CSS 状态机，所以看到的就是真交互。
 * 合成事件不会触发 :active，缩放由同名 .is-down 类承接（见 fusion.css）。
 */
(function () {
  'use strict';
  var phone = document.getElementById('phone');
  if (!phone) return;

  var dock = document.getElementById('dock');
  var tabs = Array.prototype.slice.call(dock.querySelectorAll('[role="tab"]'));
  var search = phone.querySelector('.search');
  var input = search.querySelector('input');
  var chip = document.getElementById('chip');
  var play = document.getElementById('play');
  var startBtn = document.getElementById('startBtn');
  var bar = document.querySelector('.demo-bar');
  var toggle = document.getElementById('demoToggle');
  var replay = document.getElementById('demoReplay');
  var speedBtn = document.getElementById('demoSpeed');
  var cap = document.getElementById('demoCap');
  var glasses = Array.prototype.slice.call(phone.querySelectorAll('.glass'));
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 虚拟指针 ---------- */
  var cursor = document.createElement('div');
  cursor.className = 'demo-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  phone.appendChild(cursor);

  var cur = { x: 330, y: 712 };
  function placeCursor() {
    cursor.style.transform = 'translate(' + (cur.x - 11).toFixed(1) + 'px,' + (cur.y - 11).toFixed(1) + 'px)';
  }
  function showCursor(on) { cursor.dataset.on = on ? 'true' : 'false'; }
  placeCursor();

  var state = { playing: false, speed: 1 };
  var token = 0;

  function abortErr() { var e = new Error('demo-aborted'); e.aborted = true; return e; }
  function sleep(ms) {
    var my = token;
    return new Promise(function (res, rej) {
      setTimeout(function () { if (my !== token) rej(abortErr()); else res(); }, ms / state.speed);
    });
  }

  /* ---------- 坐标与事件 ---------- */
  /* 手机可能被等比缩小（fitPhone），getBoundingClientRect 是缩放后像素，
     而虚拟指针写在手机内部坐标系里，两者相差一个缩放比 */
  function phoneRect() { return phone.getBoundingClientRect(); }
  function phoneScale() { var p = phoneRect(); return p.width > 0 ? p.width / 390 : 1; }
  function centerOf(el) {
    var p = phoneRect(), r = el.getBoundingClientRect(), s = phoneScale();
    return { x: (r.left - p.left + r.width / 2) / s, y: (r.top - p.top + r.height / 2) / s };
  }
  function pe(type, pt, extra) {
    var p = phoneRect(), s = phoneScale();
    var init = {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 7, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: 1,
      clientX: p.left + pt.x * s, clientY: p.top + pt.y * s
    };
    if (extra) for (var k in extra) init[k] = extra[k];
    return new PointerEvent(type, init);
  }
  function hover(el, pt) { el.dispatchEvent(pe('pointermove', pt)); }
  function unhover(el) { el.dispatchEvent(new PointerEvent('pointerleave', { pointerId: 7, pointerType: 'mouse' })); }
  function isPressable(el) { return el.classList.contains('press') || el.classList.contains('btn-primary'); }
  function down(el, pt) {
    cursor.classList.add('is-down');
    if (isPressable(el)) el.classList.add('is-down');
    el.dispatchEvent(pe('pointerdown', pt));
    // 合成的 pointerdown 会让 focus() 被判成键盘聚焦，留下不该有的 :focus-visible 焦点环
    var ae = document.activeElement;
    if (ae && ae !== document.body && dock.contains(ae)) ae.blur();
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
        var k = ms <= 0 ? 1 : Math.min(1, (now - t0) / (ms / state.speed));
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
  function step(no, text) { cap.innerHTML = '<b>' + no + '</b>' + text; }

  /* ---------- 复位 ---------- */
  function resetScene() {
    glasses.forEach(unhover);
    if (play.getAttribute('aria-pressed') === 'true') play.click();
    input.value = '';
    input.blur();
    if (tabs[0].getAttribute('aria-selected') !== 'true') {
      var t = centerOf(tabs[0]);
      down(tabs[0], t);
      up(tabs[0], t);
    }
  }

  /* ---------- 一轮演示 ---------- */
  async function cycle() {
    resetScene();
    showCursor(false);
    cur.x = 330; cur.y = 712; placeCursor();

    /* ① 环境呼吸 */
    step(1, '环境呼吸：极光 17–24s 缓慢漂移，玻璃只负责折光');
    await sleep(1500);

    /* ② 追光 */
    step(2, '追光：指针滑过玻璃，径向高光跟着走（只改 --lg-mx / --lg-my，不重算滤镜）');
    showCursor(true);
    var s = centerOf(search);
    await glide(s.x - 150, s.y + 4, 460, function (p) { hover(search, p); });
    await glide(s.x + 40, s.y - 6, 520, function (p) { hover(search, p); });
    await glide(s.x + 130, s.y + 16, 340, function (p) { hover(search, p); });
    unhover(search);
    await sleep(180);

    /* ③ 聚焦与输入 */
    step(3, '聚焦与输入：focus-within 亮起 2px 描边，原生 search 语义不丢');
    await glide(s.x, s.y, 320);
    input.focus();
    await sleep(260);
    input.value = '';
    for (var ch of '周报') { input.value += ch; await sleep(170); }
    await sleep(480);
    input.value = '';
    input.blur();
    await sleep(140);

    /* ④ 详情 chip：按压 + 扫光 */
    step(4, '轻按 chip：0.96 压缩 110ms → 扫光 620ms → 松手 420ms 过冲回弹');
    var c = centerOf(chip);
    await glide(c.x + 10, c.y + 6, 440, function (p) { hover(chip, p); });
    down(chip, cur);
    await sleep(190);
    up(chip, cur);
    await sleep(760);
    unhover(chip);

    /* ⑤ 拖动底栏 */
    step(5, '拖动底栏：选中片跟手拉伸 ≤16%，松手按最近中心落位，卡片数据联动');
    var t0 = centerOf(tabs[0]), t2 = centerOf(tabs[2]);
    await glide(t0.x, t0.y + 15, 500);
    down(tabs[0], cur);
    await sleep(150);
    await glide(t2.x + 4, t0.y + 15, 900, function () { dock.dispatchEvent(pe('pointermove', cur)); });
    await sleep(200);
    up(dock, cur);
    await sleep(860);

    /* ⑥ 播放环境音 */
    step(6, '播放：按下 110ms 弹起，图标弹性形变，声波条只在这时才跳');
    var pb = centerOf(play);
    await glide(pb.x + 12, pb.y + 12, 520, function (p) { hover(play, p); });
    down(play, cur);
    await sleep(150);
    up(play, cur);
    play.click();
    await sleep(1300);
    unhover(play);

    /* ⑦ 主操作 */
    step(7, '主操作：按下变深蓝 #0846C4 并收 0.975，松手 420ms 过冲回弹');
    var sb = centerOf(startBtn);
    await glide(sb.x, sb.y, 560);
    down(startBtn, cur);
    await sleep(250);
    up(startBtn, cur);
    await sleep(720);

    /* ⑧ 暂停并复位 */
    step(8, '暂停与复位：aria-pressed 回写，声波停跳，底栏回到「今日」');
    await glide(pb.x + 12, pb.y + 12, 500);
    down(play, cur);
    await sleep(130);
    up(play, cur);
    play.click();
    await sleep(420);
    down(tabs[0], cur);
    await sleep(120);
    up(tabs[0], cur);
    await sleep(540);
    showCursor(false);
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
          await sleep(650);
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
    Array.prototype.forEach.call(phone.querySelectorAll('.is-down'), function (n) { n.classList.remove('is-down'); });
    cursor.classList.remove('is-down');
    try { dock.dispatchEvent(pe('pointerup', cur)); } catch (e) {}
    glasses.forEach(unhover);
  }

  function updateUI() {
    toggle.textContent = state.playing ? '暂停演示' : '继续自动演示';
    toggle.setAttribute('aria-pressed', String(state.playing));
    bar.dataset.running = String(state.playing);
  }

  toggle.addEventListener('click', function () {
    if (state.playing) {
      pause();
      cap.innerHTML = '<b>·</b>已暂停 · 点「继续自动演示」或「重播」';
    } else {
      run();
    }
  });
  replay.addEventListener('click', function () { run(); });

  var speeds = [1, 1.5, 2], si = 0;
  speedBtn.addEventListener('click', function () {
    si = (si + 1) % speeds.length;
    state.speed = speeds[si];
    speedBtn.textContent = state.speed + '×';
    if (state.playing) run();
  });

  /* 用户真正碰到手机：立刻让位，交还手动 */
  phone.addEventListener('pointerdown', function (e) {
    if (!e.isTrusted || !state.playing) return;
    pause();
    cap.innerHTML = '<b>·</b>已交给手动操作 · 想再看点「继续自动演示」';
  }, true);

  /* ---------- 启动 ---------- */
  updateUI();
  if (reduced) {
    cap.innerHTML = '<b>·</b>系统开启了「减少动态效果」，自动演示默认关闭；可点「继续自动演示」观看';
  } else {
    setTimeout(function () { if (!state.playing && token === 0) run(); }, 600);
  }
})();
