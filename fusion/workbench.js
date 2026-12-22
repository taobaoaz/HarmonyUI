/*!
 * fusion/workbench.js · 专注工作台：按功能需求实现的行为层
 * 状态全部在内存：视图 / 任务 / 会话记录 / 计时器 / 目标与默认时长
 */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var desk = $('#desk');
  var panels = $$('.panel', desk);

  /* ==========================================================
     1. 数据模型
     ========================================================== */
  var S = {
    view: 'today',
    goalMin: 240,
    duration: 25,
    lastWeek: 13.8,
    week: [1.8, 2.4, 1.6, 2.9, 2.2, 1.9],   // 周一至周六（小时），周日取今日实时
    sessions: [
      { task: '阅读 · 深度工作', min: 50, time: '09:20' },
      { task: '写作 · 周报', min: 45, time: '10:35' },
      { task: '设计评审 · 回复意见', min: 35, time: '11:30' },
      { task: '冥想 · 呼吸', min: 30, time: '12:45' }
    ],
    tasks: [
      { id: 1, title: '写周报 · 汇总本周专注数据', min: 45, done: false, pin: false },
      { id: 2, title: '回复设计评审意见', min: 25, done: false, pin: false },
      { id: 3, title: '整理安全培训笔记', min: 30, done: false, pin: false }
    ],
    nextId: 4,
    query: ''
  };
  /* 计时器：total/left 单位为秒；startedAt 非 0 表示本次会话已开始（含暂停） */
  var tm = { total: S.duration * 60, left: S.duration * 60, running: false, startedAt: 0, endAt: 0, tick: 0, taskId: 1, title: '' };

  /* ---------- 工具 ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtClock(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + pad2(sec % 60); }
  function fmtHM(min) { min = Math.max(0, Math.round(min)); return Math.floor(min / 60) + ':' + pad2(min % 60); }
  function fmtGoalCN(min) { return Math.floor(min / 60) + ' 小时 ' + (min % 60) + ' 分'; }
  function nowTime() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function findTask(id) { for (var i = 0; i < S.tasks.length; i++) if (S.tasks[i].id === id) return S.tasks[i]; return null; }
  function totalMinutes() { var n = 0; S.sessions.forEach(function (s) { n += s.min; }); return n; }

  /* ==========================================================
     2. 光学挂载 / overLight / Toast
     ========================================================== */
  $$('.glass', desk).forEach(function (el) {
    var o = {};
    if (el.dataset.lgBand) o.band = parseFloat(el.dataset.lgBand);
    if (el.dataset.lgStrength) o.strength = parseFloat(el.dataset.lgStrength);
    LiquidGlass.attach(el, o);
  });

  var autos = $$('[data-lg-autotone]', desk);
  function syncTone() {
    autos.forEach(function (g) {
      var r = g.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var light = panels.some(function (p) {
        var q = p.getBoundingClientRect();
        return cx >= q.left && cx <= q.right && cy >= q.top && cy <= q.bottom;
      });
      g.setAttribute('data-liquid-tone', light ? 'light' : 'dark');
    });
  }

  var toast = $('#toast'), toastText = $('#toastText'), toastTimer = 0;
  function showToast(text) {
    toastText.textContent = text;
    toast.classList.add('is-on');
    syncTone();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2400);
  }

  /* ---------- 元素引用 ---------- */
  var cmdInput = $('#cmdInput');
  var tasksEl = $('#tasks'), taskNote = $('#taskNote');
  var tmSelect = $('#tmTask');
  var tmWrap = $('#tmWrap'), tmBtn = $('#tmDdBtn'), tmTxt = $('#tmDdTxt'), tmList = $('#tmDdList');
  var ddOpen = false, ddIdx = 0, ddType = '', ddTypeAt = 0;
  var timerBar = $('#timerBar');
  var statusPill = $('#statusPill'), statusText = $('#statusText');
  var miniTotal = $('#miniTotal'), miniCount = $('#miniCount'), miniGoal = $('#miniGoal'), miniGoalText = $('#miniGoalText');
  var focusProgress = $('#focusProgress'), focusLeft = $('#focusLeft'), focusGoalNote = $('#focusGoalNote');
  var goalVal = $('#goalVal'), goalMinus = $('#goalMinus'), goalPlus = $('#goalPlus');
  var dataChart = $('#dataChart');
  var stWeek = $('#stWeek'), stDelta = $('#stDelta'), stAvg = $('#stAvg'), stMax = $('#stMax');
  var rail = $('#rail'), pill = $('.rail__pill', rail), tabs = $$('[role="tab"]', rail);
  var dMain = $('#dMain');

  /* ==========================================================
     3. 渲染：任务清单 / 记录 / 统计 / 图表
     ========================================================== */
  function renderTaskSelect() {
    var html = '<option value="free">自由专注（不关联任务）</option>';
    S.tasks.forEach(function (t) {
      html += '<option value="' + t.id + '">' + esc(t.title) + (t.done ? '（已完成）' : '') + '</option>';
    });
    tmSelect.innerHTML = html;
    if (tm.taskId !== 'free' && !findTask(tm.taskId)) tm.taskId = 'free';
    tmSelect.value = String(tm.taskId);
    var opts = [].slice.call(tmSelect.options);
    tmList.innerHTML = opts.map(function (o, i) {
      return '<li class="wk-dd__opt" role="option" id="tmOpt' + i + '" data-val="' + esc(o.value) + '" aria-selected="false" tabindex="-1">' +
        '<span>' + esc(o.textContent) + '</span>' +
        '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2.6 7.4l2.9 2.9 6-6.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></li>';
    }).join('');
    syncDd();
  }

  function currentTaskTitle() {
    if (tm.taskId === 'free') return '自由专注';
    var t = findTask(tm.taskId);
    return t ? t.title : '自由专注';
  }
  function displayTitle() { return (tm.startedAt && tm.title) ? tm.title : currentTaskTitle(); }

  function filteredTasks() {
    var q = S.query.trim().toLowerCase();
    if (!q) return S.tasks.slice();
    return S.tasks.filter(function (t) { return t.title.toLowerCase().indexOf(q) >= 0; });
  }

  function renderTasks() {
    var q = S.query.trim();
    var list = filteredTasks();
    taskNote.textContent = q ? '匹配 ' + list.length + ' / ' + S.tasks.length + ' 项' : S.tasks.length + ' 项 · 右键管理';
    if (!list.length) {
      tasksEl.innerHTML = q
        ? '<li class="task-empty">没有匹配「' + esc(q) + '」的任务，按 <b>Esc</b> 清空搜索</li>'
        : '<li class="task-empty">清单是空的，先在上方添加一项任务</li>';
      return;
    }
    var html = '';
    list.forEach(function (t) {
      html += '<li class="task' + (t.done ? ' is-done' : '') + (t.pin ? ' is-pin' : '') + '" data-id="' + t.id + '" data-title="' + esc(t.title) + '">' +
        '<button class="task__dot" type="button" data-act="check" role="checkbox" aria-checked="' + (t.done ? 'true' : 'false') + '" aria-label="' + (t.done ? '取消完成' : '标记完成') + '：' + esc(t.title) + '"></button>' +
        '<span class="task__t">' + esc(t.title) + '</span>' +
        '<span class="task__tag">重点</span>' +
        '<span class="task__m">' + t.min + ' 分钟</span>' +
        '<button class="task__more" type="button" data-act="menu" aria-haspopup="menu" aria-label="「' + esc(t.title) + '」更多操作">⋯</button>' +
        '</li>';
    });
    tasksEl.innerHTML = html;
  }

  function renderLogs() {
    var note = S.sessions.length + ' 次 · ' + fmtHM(totalMinutes());
    $$('[data-log-note]').forEach(function (n) { n.textContent = note; });
    var html = '';
    if (!S.sessions.length) {
      html = '<li class="wk-log__empty">还没有记录 —— 开始一次专注，结束后会出现在这里。</li>';
    } else {
      S.sessions.forEach(function (s, i) {
        html += '<li><span class="wk-log__dot' + (i === 0 ? ' wk-log__dot--new' : '') + '" aria-hidden="true"></span>' +
          '<span class="wk-log__t">' + esc(s.task) + '</span>' +
          '<span class="wk-log__time">' + esc(s.time) + '</span>' +
          '<span class="wk-log__m">' + s.min + ' 分钟</span></li>';
      });
    }
    $$('[data-log]').forEach(function (n) { n.innerHTML = html; });
  }

  function updateStats() {
    var total = totalMinutes();
    var pct = S.goalMin ? Math.round(total / S.goalMin * 100) : 0;
    miniTotal.textContent = fmtHM(total);
    miniCount.textContent = String(S.sessions.length);
    miniGoal.textContent = pct + '%';
    miniGoalText.textContent = fmtHM(S.goalMin);
    focusProgress.textContent = pct + '%';
    focusLeft.textContent = fmtHM(Math.max(0, S.goalMin - total));
    focusGoalNote.textContent = '目标 ' + fmtHM(S.goalMin);
    goalVal.textContent = fmtGoalCN(S.goalMin);
    goalMinus.disabled = S.goalMin <= 60;
    goalPlus.disabled = S.goalMin >= 540;
    if (S.view === 'data') renderData();
  }

  function renderData() {
    var total = totalMinutes();
    var todayH = Math.round(total / 60 * 100) / 100;
    var vals = S.week.concat([todayH]);
    var sum = 0, maxV = 0;
    vals.forEach(function (v) { sum += v; if (v > maxV) maxV = v; });
    var maxVal = Math.max(3, Math.ceil(maxV));
    var base = 172, top = 36, x0 = 26, colW = (640 - 52) / 7, bw = 42, maxH = base - top;
    var days = ['一', '二', '三', '四', '五', '六', '今日'];
    var svg = '';
    for (var i = 0; i < 7; i++) {
      var v = vals[i];
      var h = Math.max(6, Math.round(v / maxVal * maxH));
      var x = Math.round(x0 + i * colW + (colW - bw) / 2);
      var y = base - h;
      var on = i === 6;
      svg += '<rect class="bar' + (on ? ' bar--on' : '') + '" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="12" style="animation-delay:' + (i * 40) + 'ms"/>';
      svg += '<text class="val' + (on ? ' val--on' : '') + '" x="' + (x + bw / 2) + '" y="' + (y - 10) + '" text-anchor="middle">' + v.toFixed(1) + 'h</text>';
      svg += '<text class="lbl' + (on ? ' lbl--on' : '') + '" x="' + (x + bw / 2) + '" y="198" text-anchor="middle">' + days[i] + '</text>';
    }
    dataChart.innerHTML = '<svg viewBox="0 0 640 224" role="img" aria-label="本周每日专注时长柱状图，今日 ' + todayH.toFixed(1) + ' 小时">' + svg + '</svg>';

    stWeek.textContent = sum.toFixed(1) + 'h';
    var delta = S.lastWeek ? Math.round((sum - S.lastWeek) / S.lastWeek * 100) : 0;
    stDelta.textContent = (delta >= 0 ? '↑ ' : '↓ ') + Math.abs(delta) + '% 较上周';
    stDelta.className = delta >= 0 ? '' : 'wk-down';
    stAvg.textContent = (sum / 7).toFixed(1) + 'h';
    var maxS = 0;
    S.sessions.forEach(function (s) { if (s.min > maxS) maxS = s.min; });
    stMax.textContent = maxS + ' 分钟';
  }

  /* ==========================================================
     4. 计时器
     ========================================================== */
  function syncTimerUI() {
    var disp = fmtClock(tm.left);
    $$('[data-tm="display"]').forEach(function (n) { n.textContent = disp; });
    $$('[data-tm="task"]').forEach(function (n) { n.textContent = displayTitle(); });
    $$('[data-tm="label"]').forEach(function (n) { n.textContent = tm.running ? '暂停' : (tm.startedAt ? '继续' : '开始专注'); });
    $$('[data-act="toggle"]').forEach(function (b) { b.setAttribute('aria-pressed', String(tm.running)); });
    $$('[data-act="end"]').forEach(function (b) { b.disabled = !tm.startedAt; });
    var ratio = tm.total ? (tm.total - tm.left) / tm.total : 0;
    $$('[data-tm="bar"]').forEach(function (n) { n.style.transform = 'scaleX(' + ratio.toFixed(4) + ')'; });
    timerBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));

    var st = tm.running ? 'running' : (tm.startedAt ? 'paused' : 'idle');
    $$('[data-state-chip]').forEach(function (c) {
      c.dataset.state = st;
      c.querySelector('[data-state-text]').textContent = st === 'running' ? '计时中' : (st === 'paused' ? '已暂停' : '待开始');
    });
    statusPill.dataset.state = st;
    statusText.textContent = (st === 'running' ? '专注中 · ' : (st === 'paused' ? '已暂停 · ' : '待机 · ')) + disp;

    var locked = !!tm.startedAt;
    tmSelect.disabled = locked;
    tmSelect.value = String(tm.taskId);
    syncDd();
    $$('[data-dur]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.dataset.dur === S.duration));
      b.disabled = locked;
    });
  }

  function tick() {
    if (!tm.running) return;
    tm.left = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
    if (tm.left <= 0) { completeSession(); return; }
    syncTimerUI();
  }

  function startTimer() {
    if (tm.running) return;
    if (tm.left <= 0) { tm.left = tm.total; tm.startedAt = 0; }
    if (!tm.startedAt) { tm.startedAt = Date.now(); tm.title = currentTaskTitle(); }
    tm.running = true;
    tm.endAt = Date.now() + tm.left * 1000;
    clearInterval(tm.tick);
    tm.tick = setInterval(tick, 200);
    syncTimerUI();
  }
  function pauseTimer() {
    if (!tm.running) return;
    tm.left = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
    tm.running = false;
    clearInterval(tm.tick); tm.tick = 0;
    syncTimerUI();
  }
  function resetTimer() {
    clearInterval(tm.tick); tm.tick = 0;
    tm.total = S.duration * 60;
    tm.left = tm.total;
    tm.running = false;
    tm.startedAt = 0;
    tm.endAt = 0;
    tm.title = '';
    syncTimerUI();
  }

  function logSession(title, mins) {
    S.sessions.unshift({ task: title, min: mins, time: nowTime() });
    renderLogs();
    updateStats();
  }
  function completeSession() {
    var mins = Math.round(tm.total / 60);
    var title = tm.title || currentTaskTitle();
    logSession(title, mins);
    resetTimer();
    showToast('专注完成 · ' + mins + ' 分钟已记入今日');
  }
  function endSession() {
    if (!tm.startedAt) return;
    var elapsed = Math.max(1, tm.total - tm.left);
    var mins = Math.max(1, Math.round(elapsed / 60));
    var title = tm.title || currentTaskTitle();
    logSession(title, mins);
    resetTimer();
    showToast('已记录 ' + mins + ' 分钟 · ' + title);
  }
  function toggleTimer() { if (tm.running) pauseTimer(); else startTimer(); }

  function startWithTask(id) {
    if (tm.running) { clearInterval(tm.tick); tm.running = false; }
    resetTimer();
    tm.taskId = id;
    renderTaskSelect();
    startTimer();
    showToast('已开始「' + currentTaskTitle() + '」· ' + S.duration + ' 分钟');
  }

  $$('[data-act="toggle"]').forEach(function (b) { b.addEventListener('click', toggleTimer); });
  $$('[data-act="end"]').forEach(function (b) { b.addEventListener('click', endSession); });
  tmSelect.addEventListener('change', function () {
    if (tm.startedAt) { tmSelect.value = String(tm.taskId); syncDd(); return; }
    tm.taskId = tmSelect.value === 'free' ? 'free' : +tmSelect.value;
    syncTimerUI();
  });

  /* ---------- 任务下拉：可见按钮 + listbox 弹层（原生 select 只当数据源，见 CSS .wk-select-native） ---------- */
  function ddItems() { return $$('[role="option"]', tmList); }
  function syncDd() {
    var val = tmSelect.value, label = '';
    [].forEach.call(tmSelect.options, function (o) { if (o.value === val) label = o.textContent; });
    tmBtn.disabled = !!tmSelect.disabled;
    if (tmBtn.disabled && ddOpen) ddHide(false);
    tmTxt.textContent = label;
    tmTxt.title = label;
    var on = -1;
    ddItems().forEach(function (it, i) {
      var sel = it.dataset.val === val;
      it.setAttribute('aria-selected', String(sel));
      if (sel) on = i;
    });
    if (!ddOpen) ddIdx = on < 0 ? 0 : on;
    else ddMark(false);
  }
  function ddMark(focus) {
    var items = ddItems(), n = items.length;
    if (!n) return;
    ddIdx = (ddIdx + n) % n;
    items.forEach(function (it, i) { it.classList.toggle('is-cur', i === ddIdx); });
    if (focus) { try { items[ddIdx].focus({ preventScroll: true }); } catch (e) {} }
    if (items[ddIdx].scrollIntoView) items[ddIdx].scrollIntoView({ block: 'nearest' });
  }
  function ddShow(fromKey) {
    if (ddOpen || tmBtn.disabled) return;
    ddOpen = true;
    var host = tmWrap.closest('.panel'); if (host) host.classList.add('wk-dd-host');
    tmList.hidden = false;
    tmBtn.setAttribute('aria-expanded', 'true');
    tmWrap.classList.add('is-open');
    var items = ddItems();
    var sel = -1;
    items.forEach(function (it, i) { if (it.getAttribute('aria-selected') === 'true') sel = i; });
    ddIdx = fromKey === 'last' ? items.length - 1 : (sel < 0 ? 0 : sel);
    ddType = ''; ddTypeAt = 0;
    /* 下方余量不够且上方放得下就向上弹 */
    var br = tmBtn.getBoundingClientRect(), need = tmList.offsetHeight + 14;
    tmWrap.classList.toggle('is-up', br.bottom + need > window.innerHeight - 8 && br.top - need > 8);
    ddMark(true);
  }
  function ddHide(refocus) {
    if (!ddOpen) return;
    ddOpen = false;
    tmList.hidden = true;
    tmBtn.setAttribute('aria-expanded', 'false');
    tmWrap.classList.remove('is-open');
    var host = tmWrap.closest('.panel'); if (host) host.classList.remove('wk-dd-host');
    ddItems().forEach(function (it) { it.classList.remove('is-cur'); });
    if (refocus) { try { tmBtn.focus({ preventScroll: true }); } catch (e) {} }
  }
  function ddPick(i) {
    var items = ddItems();
    var it = items[i == null ? ddIdx : i];
    if (!it) return;
    var val = it.dataset.val;
    ddHide(true);
    if (tmSelect.value === val) return;
    tmSelect.value = val;
    tmSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }
  tmBtn.addEventListener('click', function () { if (ddOpen) ddHide(true); else ddShow(''); });
  tmBtn.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (!ddOpen) ddShow(k === 'ArrowUp' ? 'last' : '');
      else ddMark(true);
    } else if (k === 'Escape') { e.preventDefault(); ddHide(true); }
  });
  tmList.addEventListener('keydown', function (e) {
    if (!ddOpen) return;
    var k = e.key, items = ddItems(), n = items.length;
    if (!n) return;
    if (k === 'ArrowDown') { e.preventDefault(); ddIdx++; ddMark(true); }
    else if (k === 'ArrowUp') { e.preventDefault(); ddIdx--; ddMark(true); }
    else if (k === 'Home') { e.preventDefault(); ddIdx = 0; ddMark(true); }
    else if (k === 'End') { e.preventDefault(); ddIdx = n - 1; ddMark(true); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); ddPick(); }
    else if (k === 'Escape') { e.preventDefault(); ddHide(true); }
    else if (k === 'Tab') { ddHide(false); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var now = Date.now();
      ddType = (now - ddTypeAt < 700 ? ddType : '') + k.toLowerCase();
      ddTypeAt = now;
      var hit = -1;
      items.forEach(function (it, i) { if (hit < 0 && it.textContent.trim().toLowerCase().indexOf(ddType) === 0) hit = i; });
      if (hit >= 0) { ddIdx = hit; ddMark(true); }
    }
  });
  tmList.addEventListener('click', function (e) {
    var it = e.target.closest('[role="option"]');
    if (!it) return;
    ddIdx = ddItems().indexOf(it);
    ddPick();
  });
  tmList.addEventListener('pointermove', function (e) {
    var it = e.target.closest('[role="option"]');
    if (!it) return;
    var i = ddItems().indexOf(it);
    if (i >= 0 && i !== ddIdx) { ddIdx = i; ddMark(false); }
  });
  document.addEventListener('pointerdown', function (e) {
    if (ddOpen && !tmWrap.contains(e.target)) ddHide(false);
  }, true);

  /* ==========================================================
     5. 任务管理：勾选 / 新增 / 搜索过滤 / 右键
     ========================================================== */
  tasksEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var li = btn.closest('.task');
    if (!li) return;
    var t = findTask(+li.dataset.id);
    if (!t) return;
    var act = btn.dataset.act;
    if (act === 'check') {
      t.done = !t.done;
      renderTasks();
      renderTaskSelect();
      renderLogs();
      syncTimerUI();
      showToast(t.done ? '已完成「' + t.title + '」' : '已恢复「' + t.title + '」');
      syncTone();
    } else if (act === 'menu') {
      var r = btn.getBoundingClientRect();
      openCtx(r.left, r.bottom + 6, t.id);
    }
  });

  $('#addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('#addInput');
    var title = input.value.trim();
    if (!title) { showToast('先输入任务名，例如「整理会议纪要」'); input.focus(); return; }
    S.tasks.push({ id: S.nextId++, title: title, min: 25, done: false, pin: false });
    input.value = '';
    if (S.query) { S.query = ''; cmdInput.value = ''; }
    renderTasks();
    renderTaskSelect();
    syncTimerUI();
    showToast('已添加任务「' + title + '」');
  });

  /* 搜索：实时过滤任务；回车开始第一项匹配 */
  cmdInput.addEventListener('input', function () {
    S.query = cmdInput.value;
    if (S.query.trim() && S.view !== 'today') setView('today');
    renderTasks();
  });
  cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { cmdInput.value = ''; S.query = ''; renderTasks(); cmdInput.blur(); }
    if (e.key === 'Enter') {
      e.preventDefault();
      var q = cmdInput.value.trim();
      if (!q) { showToast('输入关键词后回车，开始第一项匹配任务'); return; }
      var list = filteredTasks();
      if (!list.length) { showToast('没有匹配「' + q + '」的任务'); return; }
      var first = list[0];
      cmdInput.value = ''; S.query = ''; cmdInput.blur();
      renderTasks();
      startWithTask(first.id);
      syncTone();
    }
  });
  window.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && (e.key || '').toLowerCase() === 'k') {
      e.preventDefault();
      cmdInput.focus();
      cmdInput.select();
    }
  });

  /* ---------- 右键 / Shift+F10 / ⋯ 菜单 ---------- */
  var ctx = $('#ctx'), ctxItems = $$('.ctx__item', ctx);
  var ctxOpen = false, ctxTaskId = null, curIdx = 0;

  function markCur() { ctxItems.forEach(function (it, i) { it.classList.toggle('is-cur', i === curIdx); }); }
  function openCtx(x, y, id) {
    var t = findTask(id);
    if (!t) return;
    ctxTaskId = id;
    ctx.querySelector('[data-act="pin"] span').textContent = t.pin ? '取消今日重点' : '标为今日重点';
    ctx.classList.add('is-open');
    ctx.style.left = '0px'; ctx.style.top = '0px';
    var w = ctx.offsetWidth, h = ctx.offsetHeight;
    ctx.style.left = Math.max(10, Math.min(x, window.innerWidth - w - 10)) + 'px';
    ctx.style.top = Math.max(10, Math.min(y, window.innerHeight - h - 10)) + 'px';
    curIdx = 0; markCur();
    syncTone();
    ctxOpen = true;
    try { ctx.focus({ preventScroll: true }); } catch (e) {}
  }
  function closeCtx() {
    if (!ctxOpen) return;
    ctxOpen = false;
    ctx.classList.remove('is-open');
    ctxItems.forEach(function (it) { it.classList.remove('is-cur'); });
  }
  function removeTask(t) {
    S.tasks = S.tasks.filter(function (x) { return x.id !== t.id; });
    if (tm.taskId === t.id && !tm.startedAt) tm.taskId = 'free';
    renderTasks();
    renderTaskSelect();
    syncTimerUI();
  }
  function runAct(act) {
    var t = findTask(ctxTaskId);
    closeCtx();
    if (!t) return;
    if (act === 'start') {
      if (t.done) { t.done = false; renderTasks(); }
      if (S.view !== 'today' && S.view !== 'focus') setView('today');
      startWithTask(t.id);
      syncTone();
    } else if (act === 'pin') {
      t.pin = !t.pin;
      renderTasks();
      showToast(t.pin ? '已把「' + t.title + '」标为今日重点' : '已取消「' + t.title + '」的重点');
      syncTone();
    } else if (act === 'copy') {
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.title).catch(function () {}); } catch (e) {}
      showToast('已复制任务名：' + t.title);
      syncTone();
    } else if (act === 'move' || act === 'remove') {
      removeTask(t);
      showToast(act === 'move' ? '已把「' + t.title + '」移到明天' : '已移除「' + t.title + '」');
      syncTone();
    }
  }
  tasksEl.addEventListener('contextmenu', function (e) {
    var li = e.target.closest('.task');
    if (!li) return;
    e.preventDefault();
    openCtx(e.clientX, e.clientY, +li.dataset.id);
  });
  tasksEl.addEventListener('keydown', function (e) {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      var li = e.target.closest('.task');
      if (!li) return;
      e.preventDefault();
      var r = li.getBoundingClientRect();
      openCtx(r.left + 48, r.top + r.height * 0.72, +li.dataset.id);
    }
  });
  ctx.addEventListener('pointermove', function (e) {
    var it = e.target.closest('.ctx__item');
    if (!it) return;
    var i = ctxItems.indexOf(it);
    if (i >= 0 && i !== curIdx) { curIdx = i; markCur(); }
  });
  ctxItems.forEach(function (it) { it.addEventListener('click', function () { runAct(it.dataset.act); }); });
  document.addEventListener('pointerdown', function (e) {
    if (ctxOpen && !ctx.contains(e.target)) closeCtx();
  }, true);
  window.addEventListener('keydown', function (e) {
    if (!ctxOpen) return;
    var k = e.key;
    if (k === 'Escape') { e.preventDefault(); closeCtx(); }
    else if (k === 'ArrowDown') { e.preventDefault(); curIdx = (curIdx + 1) % ctxItems.length; markCur(); }
    else if (k === 'ArrowUp') { e.preventDefault(); curIdx = (curIdx - 1 + ctxItems.length) % ctxItems.length; markCur(); }
    else if (k === 'Home') { e.preventDefault(); curIdx = 0; markCur(); }
    else if (k === 'End') { e.preventDefault(); curIdx = ctxItems.length - 1; markCur(); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); runAct(ctxItems[curIdx].dataset.act); }
    else if (k === 'Tab') { closeCtx(); }
  });
  dMain.addEventListener('scroll', function () { closeCtx(); }, { passive: true });

  /* ==========================================================
     6. 视图切换（玻璃侧栏）
     ========================================================== */
  var VIEWS = ['today', 'focus', 'data', 'profile'];
  function placePill(animate) {
    var item = tabs[Math.max(0, VIEWS.indexOf(S.view))];
    pill.style.transition = animate === false ? 'none' : '';
    pill.style.transform = 'translateY(' + (item.offsetTop - 8) + 'px)';
    if (animate === false) { void pill.offsetWidth; pill.style.transition = ''; }
  }
  function setView(name, opts) {
    opts = opts || {};
    if (VIEWS.indexOf(name) < 0) return;
    S.view = name;
    closeCtx();
    $$('.wk-view', desk).forEach(function (v) { v.hidden = v.dataset.view !== name; });
    tabs.forEach(function (t) {
      var on = t.dataset.view === name;
      t.setAttribute('aria-selected', String(on));
      if (on) { t.setAttribute('aria-current', 'page'); t.removeAttribute('tabindex'); }
      else { t.removeAttribute('aria-current'); t.setAttribute('tabindex', '-1'); }
    });
    placePill(opts.animate);
    dMain.scrollTop = 0;
    /* 隐藏视图里的玻璃在 display:none 时量不到尺寸，显示后补挂一次（已有滤镜则复用） */
    $$('.wk-view:not([hidden]) .glass', desk).forEach(function (g) {
      if (!g.getAttribute('data-liquid-optics')) LiquidGlass.attach(g);
    });
    renderLogs();
    renderTaskSelect();
    updateStats();
    syncTimerUI();
    syncTone();
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { setView(t.dataset.view, { animate: true }); });
  });
  rail.addEventListener('keydown', function (e) {
    var idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    var next = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = Math.min(tabs.length - 1, idx + 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = Math.max(0, idx - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setView(tabs[idx].dataset.view, { animate: true }); return; }
    if (next != null) { e.preventDefault(); setView(tabs[next].dataset.view, { animate: true }); tabs[next].focus(); }
  });

  /* ==========================================================
     7. 设置：每日目标 / 默认时长
     ========================================================== */
  goalMinus.addEventListener('click', function () {
    S.goalMin = Math.max(60, S.goalMin - 15);
    updateStats(); syncTimerUI();
    showToast('每日目标已设为 ' + fmtGoalCN(S.goalMin));
  });
  goalPlus.addEventListener('click', function () {
    S.goalMin = Math.min(540, S.goalMin + 15);
    updateStats(); syncTimerUI();
    showToast('每日目标已设为 ' + fmtGoalCN(S.goalMin));
  });
  $$('[data-dur]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (tm.startedAt) { showToast('计时进行中，先结束或完成本次会话再改时长'); return; }
      S.duration = +b.dataset.dur;
      resetTimer();
      updateStats();
      showToast('默认专注时长已设为 ' + S.duration + ' 分钟');
    });
  });

  /* ==========================================================
     8. 启动与布局同步
     ========================================================== */
  var raf = 0;
  function relayout() {
    placePill(false);
    syncTone();
  }
  window.addEventListener('resize', function () {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(relayout);
  });

  renderTaskSelect();
  renderTasks();
  setView('today', { animate: false });
  requestAnimationFrame(relayout);
  window.addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
})();
