/* ==========================================================================
   Components · 33 个常规组件 + 10 个非常规组件的交互脚本
   全部走真实监听（click / input / pointer / keydown），无外部依赖
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var main = $('#cpMain');

  /* ======================================================================
     0. 折射挂载 / overLight / 扫光
     ====================================================================== */
  $$('.glass').forEach(function (el) {
    var o = {};
    if (el.dataset.lgBand) o.band = parseFloat(el.dataset.lgBand);
    if (el.dataset.lgStrength) o.strength = parseFloat(el.dataset.lgStrength);
    if (el.dataset.lgDispersion) o.dispersion = parseFloat(el.dataset.lgDispersion);
    LiquidGlass.attach(el, o);
  });

  function refreshGlass(root) {
    var list = $$('.glass', root || document);
    if (root && root.classList && root.classList.contains('glass')) list.push(root);
    list.forEach(function (g) {
      var api = LiquidGlass.instance(g);
      if (api) api.refresh();
    });
  }

  /* overLight：玻璃在暗场/暗幕里保持深色；压到纸面上自动转浅色墨字 */
  function syncTone() {
    $$('.glass[data-lg-autotone], .cp-stage--dark .glass').forEach(function (g) {
      var want = g.closest('.cp-stage--dark, .cp-dark') ? 'dark' : 'light';
      if (g.getAttribute('data-liquid-tone') !== want) g.setAttribute('data-liquid-tone', want);
    });
  }
  syncTone();

  /* 按下扫光 */
  $$('.press').forEach(function (el) {
    el.addEventListener('pointerdown', function () {
      el.classList.remove('is-glint'); void el.offsetWidth; el.classList.add('is-glint');
    });
    el.addEventListener('animationend', function (e) { if (e.animationName === 'glint') el.classList.remove('is-glint'); });
  });

  /* ======================================================================
     1. Toast
     ====================================================================== */
  var toast = $('#toast'), toastText = $('#toastText'), toastIco = $('#toastIco'), toastAct = $('#toastAct'), toastTimer = 0;
  var T_ICONS = { ok: '✓', info: 'i', warn: '!', err: '✕' };
  function showToast(text, kind, action, onAction) {
    kind = kind || 'ok';
    toast.dataset.kind = kind;
    toastIco.textContent = T_ICONS[kind] || '✓';
    toastText.textContent = text;
    if (action) {
      toastAct.textContent = action;
      toastAct.hidden = false;
      toastAct.onclick = function () { toast.classList.remove('is-on'); if (onAction) onAction(); };
    } else {
      toastAct.hidden = true;
      toastAct.onclick = null;
    }
    toast.classList.add('is-on');
    syncTone();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2200);
  }
  $$('[data-toast]').forEach(function (b) {
    b.addEventListener('click', function () {
      var act = b.getAttribute('data-action');
      showToast(b.getAttribute('data-msg'), b.getAttribute('data-toast'), act, act ? function () { showToast('已撤销', 'info'); } : null);
    });
  });

  /* ======================================================================
     2. 按钮演示
     ====================================================================== */
  $('#gbtnStart').addEventListener('click', function () { showToast('已开始专注 · 25:00', 'ok'); });
  $('#gbtnShare').addEventListener('click', function () { showToast('已复制分享链接', 'ok'); });
  $('#gbtnDrop').addEventListener('click', function () { showToast('已放弃本次专注', 'warn'); });
  $('#gbtnBell').addEventListener('click', function () { showToast('3 条未读通知', 'info'); });
  $('#pbtnMain').addEventListener('click', function () { showToast('已开始专注 · 25:00', 'ok'); });
  $('#pbtnDel').addEventListener('click', function () { showToast('示例：已删除', 'warn'); });

  /* ======================================================================
     3. 输入
     ====================================================================== */
  /* 3.1 搜索框 */
  var cSearch = $('#cSearch'), cClear = $('#cSearchClear'), cEcho = $('#cSearchEcho');
  cSearch.addEventListener('input', function () {
    var v = cSearch.value;
    cClear.hidden = !v;
    cEcho.textContent = v ? '正在搜索：' + v + ' · 3 条记录' : '输入关键词试试';
  });
  cClear.addEventListener('click', function () {
    cSearch.value = ''; cClear.hidden = true;
    cEcho.textContent = '已清空 · 输入关键词试试';
    cSearch.focus();
  });

  /* 3.2 文本输入：字数 + 校验 */
  var cpName = $('#cpName'), nameForm = $('#nameForm'), nameCount = $('#cpNameCount'), nameHelp = $('#cpNameHelp');
  cpName.addEventListener('input', function () {
    var v = cpName.value, t = v.trim();
    nameCount.textContent = v.length + ' / 24';
    var err = v.length > 0 && t.length < 3;
    nameForm.classList.toggle('is-error', err);
    cpName.setAttribute('aria-invalid', err ? 'true' : 'false');
    nameHelp.textContent = err ? '至少 3 个字符，当前 ' + t.length + ' 个' : '显示在顶栏与分享卡片上';
  });

  /* 3.3 文本域：计数 */
  var cpNote = $('#cpNote'), cpNoteCount = $('#cpNoteCount');
  cpNote.addEventListener('input', function () { cpNoteCount.textContent = cpNote.value.length + ' / 80'; });

  /* 3.4 开关（含尺寸 / 说明 / 弹层内实例） */
  function updSwEcho() {
    var auto = $('#swAuto').getAttribute('aria-checked') === 'true';
    var snd = $('#swSound').getAttribute('aria-checked') === 'true';
    $('#swEcho').textContent = '自动开始：' + (auto ? '开' : '关') + ' · 提示音：' + (snd ? '开' : '关');
  }
  $$('.cp-sw').forEach(function (sw) {
    sw.addEventListener('click', function () {
      if (sw.disabled) return;
      sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
      updSwEcho();
    });
  });
  updSwEcho();

  /* 3.5 复选框：全选 / 半选 */
  var cbAll = $('#cbAll'), itemCbs = $$('.cp-item-cb'), cbEcho = $('#cbEcho');
  function syncAll() {
    var n = itemCbs.filter(function (c) { return c.checked; }).length;
    cbAll.checked = n === itemCbs.length;
    cbAll.indeterminate = n > 0 && n < itemCbs.length;
    cbEcho.textContent = '已选 ' + n + ' / ' + itemCbs.length + ' 项';
  }
  cbAll.addEventListener('change', function () { itemCbs.forEach(function (c) { c.checked = cbAll.checked; }); syncAll(); });
  itemCbs.forEach(function (c) { c.addEventListener('change', syncAll); });
  syncAll();

  /* 3.6 单选框 */
  $$('input[name="cpDur"]').forEach(function (r) {
    r.addEventListener('change', function () {
      if (!r.checked) return;
      $('#rdEcho').textContent = '已选：' + r.parentNode.textContent.trim() + ' 分钟';
    });
  });

  /* 3.7 滑块 */
  var slider = $('#cpSlider'), sliderOut = $('#sliderOut');
  function syncSlider() {
    var v = +slider.value, min = +slider.min, max = +slider.max;
    slider.style.setProperty('--p', ((v - min) / (max - min) * 100).toFixed(1) + '%');
    sliderOut.textContent = v + ' 分钟';
  }
  slider.addEventListener('input', syncSlider);
  syncSlider();

  /* 3.8 步进器 */
  var stp = { v: 25, min: 5, max: 90, step: 5 };
  function syncStep() {
    $('#stpVal').textContent = stp.v;
    $('#stpMinus').disabled = stp.v <= stp.min;
    $('#stpPlus').disabled = stp.v >= stp.max;
    $('#stpEcho').textContent = '每次 ' + stp.v + ' 分钟 · 范围 5–90';
  }
  $('#stpMinus').addEventListener('click', function () { stp.v = Math.max(stp.min, stp.v - stp.step); syncStep(); });
  $('#stpPlus').addEventListener('click', function () { stp.v = Math.min(stp.max, stp.v + stp.step); syncStep(); });
  syncStep();

  /* 3.9 分段控制 */
  var seg = $('#cpSeg'), segTabs = $$('button', seg);
  function pickSeg(k) {
    segTabs.forEach(function (b, i) { b.setAttribute('aria-selected', i === k ? 'true' : 'false'); b.tabIndex = i === k ? 0 : -1; });
    $('#segEcho').textContent = '当前：' + segTabs[k].dataset.val;
  }
  segTabs.forEach(function (b, i) {
    b.addEventListener('click', function () { pickSeg(i); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var n = (i + (e.key === 'ArrowRight' ? 1 : -1) + segTabs.length) % segTabs.length;
      segTabs[n].focus(); pickSeg(n);
    });
  });
  pickSeg(1);

  /* ======================================================================
     4. 选择
     ====================================================================== */
  /* 4.1 下拉选择 listbox */
  var selBtn = $('#selBtn'), selList = $('#selList'), selLabel = $('#selLabel');
  var opts = $$('[role="option"]', selList);
  var selChosen = 0, selActive = 0, selOpen = false;
  function selPaint() {
    opts.forEach(function (o, i) {
      o.setAttribute('aria-selected', i === selChosen ? 'true' : 'false');
      o.classList.toggle('is-cur', i === selActive);
    });
    selLabel.textContent = opts[selChosen].dataset.val;
  }
  function selOpenFn() {
    selOpen = true; selActive = selChosen;
    selList.hidden = false; selBtn.setAttribute('aria-expanded', 'true');
    selPaint(); syncTone(); refreshGlass(selList);
  }
  function selClose() {
    if (!selOpen) return;
    selOpen = false; selList.hidden = true; selBtn.setAttribute('aria-expanded', 'false');
  }
  function selPick(i) {
    selChosen = i; selPaint(); selClose(); selBtn.focus();
    showToast('已切换到「' + opts[i].dataset.val + '」', 'info');
  }
  selBtn.addEventListener('click', function () { if (selOpen) selClose(); else selOpenFn(); });
  selBtn.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      if (!selOpen) { selOpenFn(); if (k === 'ArrowUp') { selActive = opts.length - 1; selPaint(); } return; }
      selActive = (selActive + (k === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; selPaint();
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (selOpen) selPick(selActive); else selOpenFn();
    } else if (k === 'Escape') { selClose(); }
  });
  opts.forEach(function (o, i) {
    o.addEventListener('click', function () { selChosen = i; selPaint(); selClose(); selBtn.focus(); });
  });
  selPaint();

  /* 4.2 日期条（标准 + 小号带圆点，两组各自单选） */
  $$('.cp-dates').forEach(function (group) {
    var btns = $$('button', group);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) {
          var on = x === b;
          x.setAttribute('aria-checked', on ? 'true' : 'false');
          x.tabIndex = on ? 0 : -1;
        });
        if (group.id === 'cpDates') $('#dateEcho').textContent = '已选 ' + b.dataset.date;
      });
    });
  });

  /* 4.3 筛选标签 */
  var chips = $$('#cpFilters .cp-filter'), chipEcho = $('#chipEcho');
  function chipPaint() {
    var on = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(function (c) { return c.dataset.val; });
    chipEcho.textContent = on.length ? '已选 ' + on.length + ' 项：' + on.join('、') : '未筛选';
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      if (c.dataset.val === '全部') {
        chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      } else {
        c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        chips[0].setAttribute('aria-pressed', 'false');
      }
      chipPaint();
    });
  });
  chipPaint();

  /* ======================================================================
     5. 数据
     ====================================================================== */
  /* 5.1 进度条 */
  var prog = { v: 68 }, progFill = $('#progFill'), progLabel = $('#progLabel'), progBar = $('#progBar');
  function progPaint() {
    progFill.style.transform = 'scaleX(' + (prog.v / 100) + ')';
    progLabel.textContent = prog.v + '%';
    progBar.setAttribute('aria-valuenow', prog.v);
  }
  $('#progMinus').addEventListener('click', function () { prog.v = Math.max(0, prog.v - 10); progPaint(); });
  $('#progPlus').addEventListener('click', function () { prog.v = Math.min(100, prog.v + 10); progPaint(); });
  progPaint();

  /* 5.2 进度环 */
  var ring = { v: 72 }, RING_C = 2 * Math.PI * 48;
  var ringBar = $('#ringBar'), ringVal = $('#ringVal'), ringSvg = $('.cp-ring');
  function ringPaint() {
    ringBar.setAttribute('stroke-dashoffset', (RING_C * (1 - ring.v / 100)).toFixed(2));
    ringVal.textContent = ring.v + '%';
    ringSvg.setAttribute('aria-label', '本周完成度 ' + ring.v + '%');
  }
  $('#ringMinus').addEventListener('click', function () { ring.v = Math.max(0, ring.v - 6); ringPaint(); });
  $('#ringPlus').addEventListener('click', function () { ring.v = Math.min(100, ring.v + 6); ringPaint(); });
  ringPaint();

  /* 5.3 可移除标签 */
  $$('.cp-tag__x').forEach(function (b) {
    b.addEventListener('click', function () {
      var tag = b.closest('.cp-tag');
      var name = tag.textContent.replace('×', '').trim();
      tag.parentNode.removeChild(tag);
      showToast('已移除标签「' + name + '」', 'info');
    });
  });

  /* 5.4 表格：排序 + 密度 */
  var tbody = $('#tblBody'), rows = $$('tr', tbody), sortState = { key: null, dir: null };
  var ths = { task: $('#thTask'), dur: $('#thDur') };
  function sortBy(key) {
    var dir = sortState.key === key && sortState.dir === 'ascending' ? 'descending' : 'ascending';
    sortState = { key: key, dir: dir };
    ths.task.removeAttribute('aria-sort'); ths.dur.removeAttribute('aria-sort');
    ths[key].setAttribute('aria-sort', dir);
    var sign = dir === 'ascending' ? 1 : -1;
    rows.slice().sort(function (a, b) {
      if (key === 'dur') return sign * (+a.dataset.dur - +b.dataset.dur);
      return sign * a.dataset.name.localeCompare(b.dataset.name, 'zh-Hans-CN');
    }).forEach(function (r) { tbody.appendChild(r); });
  }
  $('#sortTask').addEventListener('click', function () { sortBy('task'); });
  $('#sortDur').addEventListener('click', function () { sortBy('dur'); });

  var tbl = $('#cpTable'), tblDensity = $('#tblDensity'), tblEcho = $('#tblEcho');
  tblDensity.addEventListener('click', function () {
    var compact = tbl.classList.toggle('cp-table--compact');
    tblDensity.setAttribute('aria-pressed', compact ? 'true' : 'false');
    tblDensity.textContent = compact ? '切回舒适密度' : '切换紧凑密度';
    tblEcho.textContent = '当前：' + (compact ? '紧凑密度' : '舒适密度') + ' · 5 条记录';
  });

  /* 5.5 分页 */
  var pg = { page: 1, max: 3 };
  var pgBtns = $$('#cpPager button[data-page]');
  function pgPaint() {
    pgBtns.forEach(function (b) {
      if (+b.dataset.page === pg.page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('#pgPrev').disabled = pg.page <= 1;
    $('#pgNext').disabled = pg.page >= pg.max;
    $('#pgEcho').textContent = '第 ' + pg.page + ' / ' + pg.max + ' 页 · 共 24 条';
  }
  pgBtns.forEach(function (b) { b.addEventListener('click', function () { pg.page = +b.dataset.page; pgPaint(); }); });
  $('#pgPrev').addEventListener('click', function () { if (pg.page > 1) { pg.page--; pgPaint(); } });
  $('#pgNext').addEventListener('click', function () { if (pg.page < pg.max) { pg.page++; pgPaint(); } });
  pgPaint();

  /* 5.6 骨架屏 + 空状态 */
  var skel = $('#cpSkel'), skelDone = $('#cpSkelDone'), skelBtn = $('#skelToggle'), skelBusy = false, skelTimer = 0;
  skelBtn.addEventListener('click', function () {
    if (skelBusy) return;
    if (!skelDone.hidden) {
      skelDone.hidden = true; skel.hidden = false;
      skelBtn.textContent = '模拟加载完成'; skelBtn.setAttribute('aria-pressed', 'false');
      return;
    }
    skelBusy = true; skelBtn.disabled = true; skelBtn.textContent = '加载中…';
    skelTimer = setTimeout(function () {
      skel.hidden = true; skelDone.hidden = false;
      skelBtn.disabled = false; skelBtn.textContent = '重播骨架屏'; skelBtn.setAttribute('aria-pressed', 'true');
      skelBusy = false;
    }, 650);
  });
  $('#emptyAction').addEventListener('click', function () { showToast('已新建任务「未命名」', 'ok'); });

  /* ======================================================================
     6. 反馈
     ====================================================================== */
  /* 6.1 横幅 */
  var alerts = $$('#cpAlerts .cp-alert'), alertCount = $('#alertCount'), alertReset = $('#alertReset');
  function alertPaint() {
    var n = alerts.filter(function (a) { return !a.hidden; }).length;
    alertCount.textContent = '剩余 ' + n + ' 条';
    alertReset.disabled = n === alerts.length;
  }
  $$('#cpAlerts .cp-alert__x').forEach(function (b) {
    b.addEventListener('click', function () {
      b.closest('.cp-alert').hidden = true;
      alertPaint();
      showToast('已关闭一条提示', 'info');
    });
  });
  alertReset.addEventListener('click', function () {
    alerts.forEach(function (a) { a.hidden = false; });
    alertPaint();
  });
  alertPaint();

  /* 6.2 文件上传（整块拖拽区 + 紧凑按钮共用队列） */
  var upList = $('#upList'), upFiles = ['专注周报.pdf', '会议纪要.md', '数据截图.png'], upIdx = 0;
  function upAdd() {
    if (upIdx >= upFiles.length) { showToast('示例文件已全部上传', 'info'); return; }
    var name = upFiles[upIdx++];
    var ext = (name.split('.').pop() || '').toUpperCase();
    var li = document.createElement('li');
    li.className = 'cp-upfile'; li.dataset.state = 'uploading';
    li.innerHTML = '<span class="cp-upfile__ico">' + ext + '</span><span class="cp-upfile__name">' + name + '</span><span class="cp-upfile__bar"><i></i></span><span class="cp-upfile__st">0%</span>';
    upList.appendChild(li);
    var pct = 0, bar = $('.cp-upfile__bar i', li), st = $('.cp-upfile__st', li);
    var t = setInterval(function () {
      pct = Math.min(100, pct + 10 + Math.round(Math.random() * 6));
      bar.style.width = pct + '%';
      st.textContent = pct + '%';
      if (pct >= 100) {
        clearInterval(t);
        li.dataset.state = 'done';
        st.textContent = '已上传';
        showToast('「' + name + '」已上传', 'ok');
      }
    }, 70);
  }
  $('#uploadBtn').addEventListener('click', upAdd);
  $('#uploadBtnSm').addEventListener('click', upAdd);

  /* ======================================================================
     7. 浮层
     ====================================================================== */
  /* 7.1 对话框（原生 dialog，Esc 天生可关） */
  function openDlg(dlg) {
    if (!dlg.open) dlg.showModal();
    syncTone();
    requestAnimationFrame(function () { refreshGlass(dlg); });
  }
  var dlg = $('#dlg'), dlgSm = $('#dlgSm');
  $('#dlgOpen').addEventListener('click', function () { openDlg(dlg); });
  $('#dlgCancel').addEventListener('click', function () { dlg.close(); });
  $('#dlgOk').addEventListener('click', function () { dlg.close(); showToast('已结束并记录本次专注', 'ok'); });
  $('#dlgSmOpen').addEventListener('click', function () { openDlg(dlgSm); });
  $('#dlgSmCancel').addEventListener('click', function () { dlgSm.close(); });
  $('#dlgSmOk').addEventListener('click', function () { dlgSm.close(); showToast('已删除这条记录', 'warn', '撤销', function () { showToast('已恢复记录', 'ok'); }); });

  /* 7.2 抽屉（标准 / 宽版） */
  var scrim = $('#sheetScrim'), sheet = $('#sheet'), sheetOpen = $('#sheetOpen'), sheetWide = $('#sheetOpenWide');
  function openSheet(wide) {
    sheet.classList.toggle('cp-sheet--wide', !!wide);
    scrim.classList.add('is-on'); scrim.setAttribute('aria-hidden', 'false');
    sheet.classList.add('is-on'); sheet.setAttribute('aria-hidden', 'false');
    syncTone();
    requestAnimationFrame(function () { refreshGlass(sheet); });
    $('#sheetClose').focus();
  }
  function closeSheet() {
    if (!sheet.classList.contains('is-on')) return;
    scrim.classList.remove('is-on'); scrim.setAttribute('aria-hidden', 'true');
    sheet.classList.remove('is-on'); sheet.setAttribute('aria-hidden', 'true');
    sheetOpen.focus();
  }
  sheetOpen.addEventListener('click', function () { openSheet(false); });
  sheetWide.addEventListener('click', function () { openSheet(true); });
  $('#sheetClose').addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);
  var sheetChips = $$('#sheetFilters .cp-filter');
  sheetChips.forEach(function (c) {
    c.addEventListener('click', function () {
      sheetChips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      updSwEcho();
    });
  });
  $('#sheetReset').addEventListener('click', function () {
    sheetChips.forEach(function (c, i) { c.setAttribute('aria-pressed', i === 1 ? 'true' : 'false'); });
    $('#sheetSw1').setAttribute('aria-checked', 'true');
    $('#sheetSw2').setAttribute('aria-checked', 'false');
    $('#sheetSw3').setAttribute('aria-checked', 'false');
    showToast('筛选已重置', 'info');
  });
  $('#sheetApply').addEventListener('click', function () { closeSheet(); showToast('已应用筛选', 'ok'); });

  /* 7.3 下拉菜单（标准 + 小号，共用工厂） */
  function initMenu(btn, menu) {
    var items = $$('[role="menuitem"]', menu);
    var ctl = {
      open: function (focusFirst) {
        closeMenus();
        menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
        syncTone(); refreshGlass(menu);
        if (focusFirst && items[0]) items[0].focus();
      },
      close: function (refocus) {
        if (menu.hidden) return;
        menu.hidden = true; btn.setAttribute('aria-expanded', 'false');
        if (refocus) btn.focus();
      },
      isOpen: function () { return !menu.hidden; }
    };
    btn.addEventListener('click', function () { if (menu.hidden) ctl.open(false); else ctl.close(false); });
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); ctl.open(true); } });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); ctl.close(true); }
      else if (e.key === 'Tab') { ctl.close(false); }
    });
    items.forEach(function (it) {
      it.addEventListener('click', function () {
        var act = it.dataset.act || it.textContent.trim();
        ctl.close(true);
        showToast('已执行：' + act, 'ok');
      });
    });
    return ctl;
  }
  var menuCtl = initMenu($('#menuBtn'), $('#menu'));
  var menuSmCtl = initMenu($('#menuSmBtn'), $('#menuSm'));
  function closeMenus() {
    if (splitCtl) splitCtl.close(false);
    if (menuCtl) menuCtl.close(false);
    if (menuSmCtl) menuSmCtl.close(false);
  }

  /* 7.4 弹出气泡 */
  var popBtn = $('#popBtn'), pop = $('#pop');
  function popOpenFn() { pop.hidden = false; popBtn.setAttribute('aria-expanded', 'true'); syncTone(); refreshGlass(pop); }
  function popCloseFn(refocus) {
    if (pop.hidden) return;
    pop.hidden = true; popBtn.setAttribute('aria-expanded', 'false');
    if (refocus) popBtn.focus();
  }
  popBtn.addEventListener('click', function () { if (pop.hidden) popOpenFn(); else popCloseFn(false); });
  popBtn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (pop.hidden) popOpenFn(); var cb = $('input', pop); if (cb) cb.focus(); }
  });
  pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); popCloseFn(true); } });
  $('#popDone').addEventListener('click', function () { popCloseFn(true); showToast('已应用筛选条件', 'ok'); });

  /* 7.5 工具提示：悬停 / 聚焦出现，四个方向 */
  $$('.cp-tipwrap').forEach(function (w) {
    var tip = $('.cp-tip', w);
    function show() { tip.hidden = false; syncTone(); refreshGlass(tip); }
    function hide() { tip.hidden = true; }
    w.addEventListener('pointerenter', show);
    w.addEventListener('pointerleave', hide);
    w.addEventListener('focusin', show);
    w.addEventListener('focusout', hide);
  });

  /* 全局点外关闭 + Esc 分层收起 */
  document.addEventListener('pointerdown', function (e) {
    cpOutside(e);
    if (selOpen && !e.target.closest('#cpSelect')) selClose();
    if (!pop.hidden && !pop.contains(e.target) && !popBtn.contains(e.target)) popCloseFn(false);
    if (menuCtl.isOpen() && !e.target.closest('#menu') && !e.target.closest('#menuBtn')) menuCtl.close(false);
    if (menuSmCtl.isOpen() && !e.target.closest('#menuSm') && !e.target.closest('#menuSmBtn')) menuSmCtl.close(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (cpEscape()) return;
    if (sheet.classList.contains('is-on')) { closeSheet(); return; }
    if (!pop.hidden) { popCloseFn(true); return; }
    if (menuCtl.isOpen()) { menuCtl.close(true); return; }
    if (menuSmCtl.isOpen()) { menuSmCtl.close(true); return; }
    if (selOpen) { selClose(); selBtn.focus(); }
  });

  /* ======================================================================
     8. 非常规
     ====================================================================== */
  /* 8.1 长按确认 */
  var holdBtn = $('#holdBtn'), holdBar = $('#holdBar'), holdEcho = $('#holdEcho');
  var HOLD_C = 2 * Math.PI * 26, HOLD_MS = 1200;
  var hold = { raf: 0, start: 0, on: false, done: false, resetT: 0, endT: 0 };
  function holdPaint(p) { holdBar.setAttribute('stroke-dashoffset', (HOLD_C * (1 - p)).toFixed(2)); }
  function holdStart(e) {
    if (hold.on || hold.done) return;
    if (e && e.type === 'pointerdown' && e.button !== 0) return;
    if (e && e.cancelable) e.preventDefault();
    clearTimeout(hold.resetT);
    hold.on = true;
    holdBtn.dataset.state = 'holding';
    holdEcho.textContent = '继续按住，松手即取消…';
    hold.start = performance.now();
    function tick(now) {
      if (!hold.on) return;
      var p = Math.min(1, (now - hold.start) / HOLD_MS);
      holdPaint(p);
      if (p >= 1) { holdDone(); return; }
      hold.raf = requestAnimationFrame(tick);
    }
    hold.raf = requestAnimationFrame(tick);
    clearTimeout(hold.endT);
    hold.endT = setTimeout(function () { if (hold.on) holdDone(); }, HOLD_MS + 40); /* 帧被拖慢时也按点触发 */
  }
  function holdCancel() {
    if (!hold.on) return;
    hold.on = false;
    clearTimeout(hold.endT);
    cancelAnimationFrame(hold.raf);
    holdBtn.dataset.state = 'idle';
    holdPaint(0);
    holdEcho.textContent = '已取消 · 再按住 1.2 秒可删除';
  }
  function holdDone() {
    if (!hold.on) return;
    hold.on = false; hold.done = true;
    clearTimeout(hold.endT);
    cancelAnimationFrame(hold.raf);
    holdPaint(1);
    holdBtn.dataset.state = 'done';
    holdEcho.textContent = '已删除「周五复盘」';
    showToast('已删除「周五复盘」', 'ok');
    hold.resetT = setTimeout(function () {
      hold.done = false;
      holdBtn.dataset.state = 'idle';
      holdPaint(0);
      holdEcho.textContent = '松手即取消 · 键盘按住空格同样有效';
    }, 1600);
  }
  holdBtn.addEventListener('pointerdown', holdStart);
  holdBtn.addEventListener('pointerup', holdCancel);
  holdBtn.addEventListener('pointercancel', holdCancel);
  holdBtn.addEventListener('pointerleave', holdCancel);
  holdBtn.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) holdStart(e); });
  holdBtn.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') holdCancel(); });
  holdBtn.addEventListener('click', function (e) { e.preventDefault(); });

  /* 8.2 径向拨盘 */
  var dial = $('#dial'), dialArc = $('#dialArc'), dialKnob = $('#dialKnob'), dialVal = $('#dialVal'), dialEcho = $('#dialEcho');
  var DIAL_R = 62, DIAL_C = 2 * Math.PI * DIAL_R, dialV = 30, dialDrag = false;
  function dialPaint() {
    var p = dialV / 60;
    dialArc.setAttribute('stroke-dashoffset', (DIAL_C * (1 - p)).toFixed(2));
    var a = (-90 + p * 360) * Math.PI / 180;
    dialKnob.setAttribute('cx', (84 + DIAL_R * Math.cos(a)).toFixed(2));
    dialKnob.setAttribute('cy', (84 + DIAL_R * Math.sin(a)).toFixed(2));
    dialVal.textContent = dialV;
    dial.setAttribute('aria-valuenow', dialV);
    dial.setAttribute('aria-valuetext', dialV + ' 分钟');
    dialEcho.textContent = dialV + ' 分钟 · 按住拖动或按 ← →';
  }
  function dialSet(v) { dialV = Math.max(0, Math.min(60, v)); dialPaint(); }
  function dialFromEvent(e) {
    var r = dial.getBoundingClientRect();
    var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    var deg = Math.atan2(y, x) * 180 / Math.PI + 90;
    if (deg < 0) deg += 360;
    dialSet(Math.round(deg / 360 * 60 / 5) * 5);
  }
  dial.addEventListener('pointerdown', function (e) {
    dialDrag = true;
    try { dial.setPointerCapture(e.pointerId); } catch (err) {}
    dial.focus();
    dialFromEvent(e);
  });
  dial.addEventListener('pointermove', function (e) { if (dialDrag) dialFromEvent(e); });
  function dialEnd() { dialDrag = false; }
  dial.addEventListener('pointerup', dialEnd);
  dial.addEventListener('pointercancel', dialEnd);
  dial.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'ArrowUp') { e.preventDefault(); dialSet(dialV + 5); }
    else if (k === 'ArrowLeft' || k === 'ArrowDown') { e.preventDefault(); dialSet(dialV - 5); }
    else if (k === 'Home') { e.preventDefault(); dialSet(0); }
    else if (k === 'End') { e.preventDefault(); dialSet(60); }
  });
  dialPaint();

  /* 8.3 双滑块范围 */
  var rng = $('#cpRange'), rngLo = $('#rngLo'), rngHi = $('#rngHi'), rngFill = $('#rngFill'), rngEcho = $('#rngEcho');
  var rngS = { lo: 480, hi: 1080, step: 30, max: 1440, drag: null };
  function fmtMin(m) {
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function rngPaint() {
    var a = rngS.lo / rngS.max * 100, b = rngS.hi / rngS.max * 100;
    rngFill.style.left = a + '%'; rngFill.style.width = (b - a) + '%';
    rngLo.style.left = a + '%'; rngHi.style.left = b + '%';
    rngLo.setAttribute('aria-valuenow', rngS.lo); rngLo.setAttribute('aria-valuetext', fmtMin(rngS.lo));
    rngHi.setAttribute('aria-valuenow', rngS.hi); rngHi.setAttribute('aria-valuetext', fmtMin(rngS.hi));
    var hours = (rngS.hi - rngS.lo) / 60;
    rngEcho.textContent = fmtMin(rngS.lo) + ' – ' + fmtMin(rngS.hi) + ' · 共 ' + (hours % 1 === 0 ? hours : hours.toFixed(1)) + ' 小时';
  }
  function rngSet(which, v) {
    v = Math.max(0, Math.min(rngS.max, Math.round(v / rngS.step) * rngS.step));
    if (which === 'lo') rngS.lo = Math.min(v, rngS.hi - rngS.step);
    else rngS.hi = Math.max(v, rngS.lo + rngS.step);
    rngPaint();
  }
  function rngFromX(which, clientX) {
    var r = rng.getBoundingClientRect();
    rngSet(which, (clientX - r.left) / r.width * rngS.max);
  }
  [[rngLo, 'lo'], [rngHi, 'hi']].forEach(function (pair) {
    var el = pair[0], which = pair[1];
    el.addEventListener('pointerdown', function (e) {
      rngS.drag = which; rng.classList.add('is-drag');
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      rngFromX(which, e.clientX);
    });
    el.addEventListener('pointermove', function (e) { if (rngS.drag === which) rngFromX(which, e.clientX); });
    function up() { rngS.drag = null; rng.classList.remove('is-drag'); }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', function (e) {
      var k = e.key, cur = which === 'lo' ? rngS.lo : rngS.hi;
      if (k === 'ArrowRight' || k === 'ArrowUp') { e.preventDefault(); rngSet(which, cur + rngS.step); }
      else if (k === 'ArrowLeft' || k === 'ArrowDown') { e.preventDefault(); rngSet(which, cur - rngS.step); }
      else if (k === 'Home') { e.preventDefault(); rngSet(which, 0); }
      else if (k === 'End') { e.preventDefault(); rngSet(which, rngS.max); }
    });
  });
  rngPaint();

  /* 8.4 滚轮选择器 */
  var wheel = { hour: { col: $('#wheelHour'), vals: [], sel: 9, lockUntil: 0 }, min: { col: $('#wheelMin'), vals: [], sel: 3, lockUntil: 0 } };
  var WH = 30;
  for (var wh = 0; wh < 24; wh++) wheel.hour.vals.push(wh);
  for (var wm = 0; wm < 60; wm += 10) wheel.min.vals.push(wm);
  function wheelEchoPaint() {
    var hh = wheel.hour.vals[wheel.hour.sel], mm = wheel.min.vals[wheel.min.sel];
    $('#wheelEcho').textContent = '已选 ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function wheelSet(unit, i, scroll) {
    var u = wheel[unit], col = u.col;
    i = Math.max(0, Math.min(u.vals.length - 1, i));
    if (u.sel !== i) {
      u.sel = i;
      $$('.cp-wheel__it', col).forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    }
    if (scroll) { u.lockUntil = Date.now() + 560; col.scrollTo({ top: i * WH, behavior: 'smooth' }); }
    wheelEchoPaint();
  }
  function wheelFill(unit) {
    var u = wheel[unit], col = u.col;
    col.innerHTML = '';
    u.vals.forEach(function (v, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cp-wheel__it'; b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === u.sel ? 'true' : 'false');
      b.dataset.i = i;
      b.textContent = (v < 10 ? '0' : '') + v;
      b.addEventListener('click', function () { wheelSet(unit, i, true); });
      col.appendChild(b);
    });
    var timer = 0;
    col.addEventListener('scroll', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (Date.now() < u.lockUntil) return;
        var i = Math.round(col.scrollTop / WH);
        if (i !== u.sel) wheelSet(unit, i, false);
      }, 110);
    }, { passive: true });
    col.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); wheelSet(unit, u.sel + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); wheelSet(unit, u.sel - 1, true); }
    });
  }
  wheelFill('hour');
  wheelFill('min');
  wheelEchoPaint();
  /* 落位：关掉 scroll-snap 直接设 scrollTop，再恢复；隐藏后重新显示时也用它复原 */
  function wheelRestore() {
    ['hour', 'min'].forEach(function (unit) {
      var u = wheel[unit], col = u.col;
      if (!col.offsetParent) return;
      col.style.scrollSnapType = 'none';
      col.scrollTop = u.sel * WH;
      u.lockUntil = Date.now() + 600;
      requestAnimationFrame(function () { col.style.scrollSnapType = ''; });
    });
    wheelEchoPaint();
  }
  requestAnimationFrame(wheelRestore);

  /* 8.5 热力图：12 周 × 7 天 */
  var heatWrap = $('#cpHeat'), heatEcho = $('#heatEcho');
  var heatSeed = 20261222;
  function heatRnd() { heatSeed = (heatSeed * 1664525 + 1013904223) >>> 0; return heatSeed / 4294967296; }
  var heatBase = new Date(2026, 11, 22).getTime();
  for (var hi = 0; hi < 84; hi++) {
    var hd = new Date(heatBase - (83 - hi) * 86400000);
    var hr = heatRnd();
    var level = hr < 0.18 ? 0 : hr < 0.42 ? 1 : hr < 0.66 ? 2 : hr < 0.86 ? 3 : 4;
    var mins = level === 0 ? 0 : [0, 35, 70, 110, 165][level] + Math.floor(heatRnd() * 5) * 5;
    var label;
    if (level === 0) label = (hd.getMonth() + 1) + ' 月 ' + hd.getDate() + ' 日 · 没有记录';
    else if (mins < 60) label = (hd.getMonth() + 1) + ' 月 ' + hd.getDate() + ' 日 · 专注 ' + mins + ' 分钟';
    else label = (hd.getMonth() + 1) + ' 月 ' + hd.getDate() + ' 日 · 专注 ' + Math.floor(mins / 60) + ' 小时 ' + (mins % 60) + ' 分钟';
    var cell = document.createElement('button');
    cell.type = 'button';
    cell.dataset.level = level;
    cell.setAttribute('aria-label', label);
    cell.title = label;
    cell.addEventListener('pointerenter', function () { heatEcho.textContent = this.getAttribute('aria-label'); });
    cell.addEventListener('focus', function () { heatEcho.textContent = this.getAttribute('aria-label'); });
    heatWrap.appendChild(cell);
  }

  /* 8.6 声波 */
  var voiceBox = $('#cpVoice'), voiceBtn = $('#voiceBtn'), voiceEcho = $('#voiceEcho');
  voiceBtn.addEventListener('click', function () {
    var on = voiceBox.dataset.on !== 'true';
    voiceBox.dataset.on = on ? 'true' : 'false';
    voiceBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    voiceBtn.textContent = on ? '停止聆听' : '开始聆听';
    voiceEcho.textContent = on ? '正在聆听…（模拟波形，不采集麦克风）' : '已停止 · 波形收平';
  });

  /* 8.7 磁吸按钮 */
  var magnetWrap = $('#cpMagnet'), magnetBtn = $('#magnetBtn'), magnetEcho = $('#magnetEcho');
  magnetWrap.addEventListener('pointermove', function (e) {
    var r = magnetBtn.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    var tx = Math.max(-14, Math.min(14, dx * 0.34)), ty = Math.max(-10, Math.min(10, dy * 0.34));
    magnetBtn.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px)';
    magnetEcho.textContent = '指针距离 ' + Math.round(Math.sqrt(dx * dx + dy * dy)) + ' px · 偏移 ' + tx.toFixed(0) + ' / ' + ty.toFixed(0) + ' px';
  });
  magnetWrap.addEventListener('pointerleave', function () {
    magnetBtn.style.transform = '';
    magnetEcho.textContent = '指针离开 · 复位';
  });
  magnetBtn.addEventListener('click', function () { showToast('已复制邀请链接', 'ok'); });

  /* 8.8 3D 倾斜追光卡 */
  var tilt = $('#cpTilt');
  tilt.addEventListener('pointermove', function (e) {
    var r = tilt.getBoundingClientRect();
    var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    tilt.style.transform = 'perspective(800px) rotateX(' + (-py * 8).toFixed(2) + 'deg) rotateY(' + (px * 10).toFixed(2) + 'deg)';
    tilt.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%');
    tilt.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%');
  });
  tilt.addEventListener('pointerleave', function () {
    tilt.style.transform = '';
    tilt.style.setProperty('--mx', '50%');
    tilt.style.setProperty('--my', '30%');
  });

  /* 8.9 半圆仪表 */
  var gauge = { v: 90, max: 150, step: 15 }, GAUGE_LEN = 188.5;
  function gaugePaint() {
    var p = gauge.v / gauge.max, pct = Math.round(p * 100);
    $('#gaugeArc').setAttribute('stroke-dashoffset', (GAUGE_LEN * (1 - p)).toFixed(2));
    $('#gaugeVal').textContent = gauge.v;
    $('#gaugeSvg').setAttribute('aria-label', '本周目标完成度 ' + pct + '%');
    $('#gaugeEcho').textContent = gauge.v >= gauge.max ? '已达成本周目标 · 150 / 150 分钟' : '已完成 ' + pct + '% · 距本周目标还差 ' + (gauge.max - gauge.v) + ' 分钟';
    $('#gaugeMinus').disabled = gauge.v <= 0;
    $('#gaugePlus').disabled = gauge.v >= gauge.max;
  }
  $('#gaugeMinus').addEventListener('click', function () { gauge.v = Math.max(0, gauge.v - gauge.step); gaugePaint(); });
  $('#gaugePlus').addEventListener('click', function () { gauge.v = Math.min(gauge.max, gauge.v + gauge.step); gaugePaint(); });
  gaugePaint();

  /* ======================================================================
     9. 分类导航（滚动定位 + 滚动联动）与顶栏搜索过滤
     ====================================================================== */
  var rail = $('#rail'), pill = $('#railPill'), tabs = $$('[role="tab"]', rail), cur = 0;
  var spyLockUntil = 0;
  var secs = $$('.cp-sec', main);
  function secTop(sec) {
    return sec.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
  }
  function setTab(i, scroll) {
    cur = i;
    tabs.forEach(function (t, k) {
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
      t.tabIndex = k === i ? 0 : -1;
    });
    var stride = tabs.length > 1 ? (tabs[1].offsetTop - tabs[0].offsetTop) : 86;
    pill.style.transform = 'translateY(' + (i * stride) + 'px)';
    if (scroll) {
      var sec = $('#sec-' + tabs[i].dataset.cat);
      spyLockUntil = Date.now() + 1500;
      main.scrollTo({ top: secTop(sec) - 4, behavior: 'smooth' });
    }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { setTab(i, true); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      var n = e.key === 'ArrowDown' ? (i + 1) % tabs.length
        : e.key === 'ArrowUp' ? (i - 1 + tabs.length) % tabs.length
        : e.key === 'Home' ? 0 : tabs.length - 1;
      tabs[n].focus();
      setTab(n, true);
    });
  });
  var spyTick = false;
  main.addEventListener('scroll', function () {
    if (spyTick) return;
    spyTick = true;
    requestAnimationFrame(function () {
      spyTick = false;
      if (Date.now() < spyLockUntil) return;
      var top = main.scrollTop + 100, idx = 0;
      secs.forEach(function (s, k) { if (!s.hidden && secTop(s) <= top) idx = k; });
      if (idx !== cur) setTab(idx, false);
    });
  }, { passive: true });
  setTab(0, false);

  var cmdInput = $('#cmdInput'), countText = $('#countText'), cards = $$('.cp-card', main), noRes = $('#cpNoRes');
  var total = cards.length;
  countText.textContent = total + ' 个组件 · ' + tabs.length + ' 类';
  function applyFilter() {
    var q = (cmdInput.value || '').trim().toLowerCase();
    var visible = 0;
    cards.forEach(function (c) {
      var hay = ((c.dataset.name || '') + ' ' + (c.dataset.kw || '') + ' ' + c.textContent).toLowerCase();
      var hit = !q || hay.indexOf(q) >= 0;
      c.hidden = !hit;
      if (hit) visible++;
    });
    secs.forEach(function (s) {
      s.hidden = !$$('.cp-card', s).some(function (c) { return !c.hidden; });
    });
    noRes.hidden = visible > 0;
    if (visible === 0) $('#cpNoResText').textContent = '没有匹配「' + q + '」的组件，换个关键词试试';
    countText.textContent = q ? '显示 ' + visible + ' / ' + total + ' 个组件' : total + ' 个组件 · ' + tabs.length + ' 类';
    if (q) {
      if (selOpen) selClose();
      popCloseFn(false);
      closeMenus();
    }
    requestAnimationFrame(wheelRestore);
  }
  cmdInput.addEventListener('input', applyFilter);
  cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (cmdInput.value) { cmdInput.value = ''; applyFilter(); }
      cmdInput.blur();
    } else if (e.key === 'Enter') {
      var q = cmdInput.value.trim();
      showToast(q ? '筛选「' + q + '」· ' + countText.textContent : '输入关键词筛选组件', 'info');
    }
  });
  window.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'k') {
      e.preventDefault();
      cmdInput.focus();
      cmdInput.select();
    }
  });


  /* ======================================================================
     10. 主题色：组件不动，只换 body[data-theme]
     ====================================================================== */
  var THEMES = {
    aurora: { name: '极光蓝', brand: '#0A59F7' }, tide: { name: '潮汐青', brand: '#0A7380' },
    dusk: { name: '暮紫', brand: '#5B3FE0' }, pine: { name: '松绿', brand: '#0E7350' },
    amber: { name: '琥珀', brand: '#A8500A' }, rose: { name: '玫红', brand: '#C02659' }
  };
  var swatches = $$('#themeSwatches [data-theme-pick]');
  function setTheme(id, focus) {
    if (!THEMES[id]) return;
    document.body.dataset.theme = id;
    swatches.forEach(function (b) {
      var on = b.dataset.themePick === id;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    if (focus) { var cur = swatches.filter(function (b) { return b.dataset.themePick === id; })[0]; if (cur) cur.focus(); }
    var echo = $('#themeEcho');
    if (echo) echo.textContent = '当前主题：' + THEMES[id].name + ' · 品牌 ' + THEMES[id].brand + ' · 纸面不随主题变';
    try { localStorage.setItem('cp-theme', id); } catch (e) { }
    if (typeof signStroke === 'function' && signCtx) signStroke();
  }
  swatches.forEach(function (b) {
    b.addEventListener('click', function () { setTheme(b.dataset.themePick); });
    b.addEventListener('keydown', function (e) {
      var k = e.key;
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].indexOf(k) < 0) return;
      e.preventDefault();
      var i = swatches.indexOf(b), n = (k === 'ArrowRight' || k === 'ArrowDown') ? (i + 1) % swatches.length
        : (k === 'ArrowLeft' || k === 'ArrowUp') ? (i - 1 + swatches.length) % swatches.length
        : k === 'Home' ? 0 : swatches.length - 1;
      setTheme(swatches[n].dataset.themePick, true);
    });
  });
  try { var savedTheme = localStorage.getItem('cp-theme'); if (savedTheme && THEMES[savedTheme]) setTheme(savedTheme); } catch (e) { }

  /* ======================================================================
     11. 按钮 · FAB / 拆分按钮
     ====================================================================== */
  var fabWrap = $('#fabWrap'), fabBtn = $('#fabBtn'), fabEcho = $('#fabEcho');
  function fabSet(open) {
    fabWrap.dataset.open = open ? 'true' : 'false';
    fabBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    fabEcho.textContent = open ? '已展开 · 3 个快捷动作（开始专注 / 新建任务 / 记录想法）' : '已收起 · 点 + 展开三枚快捷动作';
  }
  fabBtn.addEventListener('click', function () { fabSet(fabWrap.dataset.open !== 'true'); });
  $$('#fabMenu [data-fab]').forEach(function (b) {
    b.addEventListener('click', function () { var t = b.dataset.fab; fabSet(false); showToast('已新建：' + t, 'ok'); });
  });
  var splitCtl = initMenu($('#splitCaret'), $('#splitMenu'));
  $$('#splitMenu [role="menuitem"]').forEach(function (it) {
    it.addEventListener('click', function () {
      var act = it.dataset.act || it.textContent.trim();
      $('#splitMain').textContent = act;
      $('#splitEcho').textContent = '已' + act + ' · 共 12 条记录';
    });
  });
  $('#splitMain').addEventListener('click', function () {
    $('#splitEcho').textContent = '已导出 CSV · 共 12 条记录';
    showToast('已导出 CSV', 'ok');
  });

  /* ======================================================================
     12. 输入 · 标签 / OTP / 密码强度 / 自动完成
     ====================================================================== */
  var tagBox = $('#tagBox'), tagInput = $('#tagInput'), tagEcho = $('#tagEcho'), TAG_MAX = 5;
  function tagNames() { return $$('.cp-tag', tagBox).map(function (t) { return t.textContent.replace('×', '').trim(); }); }
  function tagSync(msg) { tagEcho.textContent = msg || (tagNames().length + ' / ' + TAG_MAX + ' 个标签 · 回车添加，为空时 Backspace 删最后一个'); }
  function tagAdd(raw) {
    var v = (raw || '').trim().replace(/[,，]$/, '').trim();
    if (!v) return;
    var names = tagNames();
    if (names.length >= TAG_MAX) { tagInput.value = ''; tagEcho.textContent = '已达上限 5 个，先移除一个再添加'; showToast('最多 5 个标签', 'warn'); return; }
    if (names.indexOf(v) >= 0) { tagInput.value = ''; tagEcho.textContent = '「' + v + '」已经加过了，换个标签试试'; return; }
    var tag = document.createElement('span'); tag.className = 'cp-tag cp-tag--brand cp-tag--s';
    tag.appendChild(document.createTextNode(v + ' '));
    var x = document.createElement('button'); x.type = 'button'; x.className = 'cp-tag__x'; x.setAttribute('aria-label', '移除 ' + v); x.textContent = '×';
    tag.appendChild(x); tagBox.insertBefore(tag, tagInput);
    tagInput.value = '';
    tagSync('已添加「' + v + '」· 共 ' + tagNames().length + ' 个标签');
  }
  tagBox.addEventListener('click', function (e) {
    var x = e.target.closest('.cp-tag__x'); if (!x) return;
    var tag = x.parentNode; if (!tag) return;
    var name = tag.textContent.replace('×', '').trim();
    if (tag.parentNode) tag.parentNode.removeChild(tag); /* 卡片里原有的 × 处理器可能已先移除 */
    tagInput.focus();
    tagSync('已移除「' + name + '」· 共 ' + tagNames().length + ' 个标签');
  });
  tagInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault(); tagAdd(tagInput.value);
    } else if (e.key === 'Backspace' && !tagInput.value) {
      var all = $$('.cp-tag', tagBox); if (!all.length) return;
      e.preventDefault();
      var last = all[all.length - 1], name = last.textContent.replace('×', '').trim();
      last.parentNode.removeChild(last);
      tagSync('已移除最后一个「' + name + '」· 共 ' + tagNames().length + ' 个标签');
    }
  });

  var otpBox = $('#cpOtp'), otpInputs = $$('.cp-otp__box', otpBox), otpEcho = $('#otpEcho');
  function otpSync(msg) {
    var v = otpInputs.map(function (i) { return i.value; }).join('');
    otpEcho.textContent = msg || (v.length >= 6 ? '验证码已填满：' + v.slice(0, 3) + ' ' + v.slice(3) : '已输入 ' + v.length + ' / 6 位');
  }
  otpInputs.forEach(function (inp, i) {
    inp.addEventListener('input', function () {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 1);
      if (inp.value && i < otpInputs.length - 1) otpInputs[i + 1].focus();
      otpSync();
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace') {
        if (!inp.value && i > 0) { e.preventDefault(); otpInputs[i - 1].value = ''; otpInputs[i - 1].focus(); otpSync(); }
      } else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); otpInputs[i - 1].focus(); }
      else if (e.key === 'ArrowRight' && i < otpInputs.length - 1) { e.preventDefault(); otpInputs[i + 1].focus(); }
    });
    inp.addEventListener('focus', function () { inp.select(); });
    inp.addEventListener('paste', function (e) {
      var t = (e.clipboardData || window.clipboardData).getData('text') || '';
      var d = t.replace(/\D/g, '').slice(0, 6); if (!d) return;
      e.preventDefault();
      otpInputs.forEach(function (b, k) { b.value = d[k] || ''; });
      otpInputs[Math.min(d.length, 6) - 1].focus(); otpSync();
    });
  });
  $('#otpFill').addEventListener('click', function () {
    var d = '482913'; otpInputs.forEach(function (b, k) { b.value = d[k]; });
    otpInputs[5].focus(); otpSync('验证码已填满：482 913');
  });
  $('#otpClear').addEventListener('click', function () { otpInputs.forEach(function (b) { b.value = ''; }); otpEcho.focus && otpInputs[0].focus(); otpSync(); });

  var pwdInput = $('#pwdInput'), pwdEye = $('#pwdEye'), pwdMeter = $('#pwdMeter'), pwdLabel = $('#pwdLabel'), pwdRules = $$('#pwdRules li');
  var PWD_LABELS = ['未输入', '弱', '一般', '强', '很强'];
  function pwdSync() {
    var v = pwdInput.value;
    var r = { len: v.length >= 8, mix: /[A-Za-z]/.test(v) && /\d/.test(v), sym: /[^A-Za-z0-9]/.test(v) };
    var met = (r.len ? 1 : 0) + (r.mix ? 1 : 0) + (r.sym ? 1 : 0);
    var score = 0;
    if (v.length) score = met >= 3 ? 4 : met === 2 ? ((r.len && r.mix) ? 3 : 2) : 1;
    pwdMeter.dataset.score = score;
    pwdMeter.setAttribute('aria-label', '密码强度：' + PWD_LABELS[score]);
    pwdLabel.textContent = PWD_LABELS[score] + (score ? ' · 满足 ' + met + ' / 3 条规则' : ' · 输入后实时计算');
    pwdRules.forEach(function (li) { li.classList.toggle('is-ok', !!r[li.dataset.rule]); });
  }
  pwdInput.addEventListener('input', pwdSync);
  pwdEye.addEventListener('click', function () {
    var show = pwdInput.type === 'password';
    pwdInput.type = show ? 'text' : 'password';
    pwdEye.setAttribute('aria-pressed', show ? 'true' : 'false');
    pwdEye.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
  });
  pwdSync();

  var COMBO = ['周报', '复盘', '周计划', '深度工作', '阅读', '健身', '设计评审', '专注力'];
  var comboInput = $('#comboInput'), comboList = $('#comboList'), comboCaret = $('#comboCaret'), comboEcho = $('#comboEcho');
  var comboOpen = false, comboItems = [], comboCur = -1;
  function comboActive() {
    comboItems.forEach(function (b, i) { b.setAttribute('aria-selected', i === comboCur ? 'true' : 'false'); b.classList.toggle('is-cur', i === comboCur); });
    if (comboItems[comboCur]) comboInput.setAttribute('aria-activedescendant', comboItems[comboCur].id);
    else comboInput.removeAttribute('aria-activedescendant');
  }
  function comboRender(q) {
    var list = COMBO.filter(function (t) { return !q || t.indexOf(q) >= 0; });
    comboList.innerHTML = ''; comboItems = []; comboCur = list.length ? 0 : -1;
    if (!list.length) {
      var p = document.createElement('div'); p.className = 'cp-combo__empty'; p.textContent = '没有匹配「' + q + '」的标签，回车可直接新建';
      comboList.appendChild(p); comboActive(); return;
    }
    list.forEach(function (t, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-menu__item cp-combo__item';
      b.setAttribute('role', 'option'); b.id = 'combo-opt-' + i; b.dataset.val = t; b.textContent = t;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); comboPick(t); });
      comboList.appendChild(b); comboItems.push(b);
    });
    comboActive();
  }
  function comboOpenFn() {
    if (comboOpen) return;
    comboOpen = true; comboList.hidden = false;
    comboInput.setAttribute('aria-expanded', 'true'); comboCaret.setAttribute('aria-expanded', 'true');
    comboRender(comboInput.value.trim()); syncTone(); refreshGlass(comboList);
  }
  function comboCloseFn() {
    if (!comboOpen) return;
    comboOpen = false; comboList.hidden = true;
    comboInput.setAttribute('aria-expanded', 'false'); comboCaret.setAttribute('aria-expanded', 'false');
    comboInput.removeAttribute('aria-activedescendant');
  }
  function comboPick(t) { comboInput.value = t; comboCloseFn(); comboEcho.textContent = '已选标签：' + t; }
  comboInput.addEventListener('focus', comboOpenFn);
  comboInput.addEventListener('click', comboOpenFn);
  comboInput.addEventListener('input', function () { if (!comboOpen) comboOpenFn(); else comboRender(comboInput.value.trim()); });
  comboInput.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!comboOpen) { comboOpenFn(); e.preventDefault(); return; }
      e.preventDefault(); if (!comboItems.length) return;
      comboCur = e.key === 'ArrowDown' ? (comboCur + 1) % comboItems.length : (comboCur - 1 + comboItems.length) % comboItems.length;
      comboActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (comboOpen && comboCur >= 0 && comboItems[comboCur]) comboPick(comboItems[comboCur].dataset.val);
      else { var t = comboInput.value.trim(); if (t) { comboPick(t); comboEcho.textContent = '已新建并选择标签：' + t; } }
    } else if (e.key === 'Escape' && comboOpen) { e.preventDefault(); e.stopPropagation(); comboCloseFn(); }
  });
  comboCaret.addEventListener('click', function () { if (comboOpen) comboCloseFn(); else { comboInput.focus(); comboOpenFn(); } });

  /* ======================================================================
     13. 选择 · 多选下拉 / 评分 / 迷你月历
     ====================================================================== */
  var mselBtn = $('#mselBtn'), mselMenu = $('#mselMenu'), mselVal = $('#mselVal'), mselCount = $('#mselCount'), mselEcho = $('#mselEcho');
  var mselCbs = $$('input[type="checkbox"]', mselMenu), mselOpen = false;
  function mselPaint(msg) {
    var vals = mselCbs.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    mselCount.hidden = vals.length === 0; mselCount.textContent = vals.length;
    mselVal.textContent = !vals.length ? '选择维度…' : vals.length <= 2 ? vals.join('、') : '已选 ' + vals.length + ' 项';
    mselEcho.textContent = msg || (vals.length ? '已选 ' + vals.length + ' 项：' + vals.join('、') : '未选择 · 结果为全部记录');
  }
  function mselOpenFn(focusFirst) { mselOpen = true; mselMenu.hidden = false; mselBtn.setAttribute('aria-expanded', 'true'); if (focusFirst && mselCbs[0]) mselCbs[0].focus(); }
  function mselClose(refocus) { if (!mselOpen) return; mselOpen = false; mselMenu.hidden = true; mselBtn.setAttribute('aria-expanded', 'false'); if (refocus) mselBtn.focus(); }
  mselBtn.addEventListener('click', function () { if (mselOpen) mselClose(false); else mselOpenFn(false); });
  mselBtn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); mselOpenFn(true); } });
  mselCbs.forEach(function (c) { c.addEventListener('change', function () { mselPaint(); }); });
  mselMenu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); mselClose(true); } });
  mselPaint();

  var rating = $('#cpRating'), ratingBtns = $$('button', rating), ratingOut = $('#ratingOut');
  var RATE_LABELS = ['', '再试试', '一般', '不错', '很好', '太棒了'], rateVal = 4;
  function ratingPaint(preview) {
    var show = preview || rateVal;
    ratingBtns.forEach(function (b, i) {
      b.classList.toggle('is-preview', !!preview && i < preview);
      b.classList.toggle('is-on', !preview && i < rateVal);
      b.setAttribute('aria-checked', i === rateVal - 1 ? 'true' : 'false');
      b.tabIndex = i === rateVal - 1 ? 0 : -1;
    });
    if (!preview) ratingOut.textContent = rateVal + ' / 5 · ' + RATE_LABELS[rateVal];
  }
  ratingBtns.forEach(function (b, i) {
    b.addEventListener('pointerenter', function () { ratingPaint(i + 1); });
    b.addEventListener('pointerleave', function () { ratingPaint(0); });
    b.addEventListener('click', function () { rateVal = i + 1; ratingPaint(0); });
  });
  rating.addEventListener('keydown', function (e) {
    var k = e.key; if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(k) < 0) return;
    e.preventDefault();
    var n = (k === 'ArrowRight' || k === 'ArrowUp') ? Math.min(5, rateVal + 1) : (k === 'ArrowLeft' || k === 'ArrowDown') ? Math.max(1, rateVal - 1) : k === 'Home' ? 1 : 5;
    rateVal = n; ratingPaint(0); ratingBtns[rateVal - 1].focus();
  });
  ratingPaint(0);

  var cal = { y: 2026, m: 11, sel: 22 };
  var CAL_DOTS = [2, 3, 5, 8, 9, 10, 12, 15, 16, 17, 18, 19, 22], CAL_WK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var calGrid = $('#calGrid'), calTitle = $('#calTitle'), calEcho = $('#calEcho'), calStat = $('#calStat');
  function calIsDec() { return cal.y === 2026 && cal.m === 11; }
  function calRender(focusDay) {
    var first = new Date(cal.y, cal.m, 1), start = (first.getDay() + 6) % 7, days = new Date(cal.y, cal.m + 1, 0).getDate();
    calTitle.textContent = cal.y + ' 年 ' + (cal.m + 1) + ' 月';
    calGrid.setAttribute('aria-label', cal.y + ' 年 ' + (cal.m + 1) + ' 月日历');
    calGrid.innerHTML = '';
    for (var i = 0; i < 42; i++) {
      var d = i - start + 1, b = document.createElement('button'), out = d < 1 || d > days;
      b.type = 'button'; b.textContent = out ? '' : d; b.dataset.day = out ? '' : d;
      if (out) { b.className = 'is-out'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.disabled = true; }
      else {
        if (calIsDec() && d === 22) b.classList.add('is-today');
        if (d === cal.sel) b.classList.add('is-sel');
        if (calIsDec() && CAL_DOTS.indexOf(d) >= 0) b.classList.add('is-dot');
        b.tabIndex = d === cal.sel ? 0 : -1;
        b.setAttribute('aria-label', cal.y + ' 年 ' + (cal.m + 1) + ' 月 ' + d + ' 日 · ' + CAL_WK[new Date(cal.y, cal.m, d).getDay()]);
        b.setAttribute('aria-pressed', d === cal.sel ? 'true' : 'false');
      }
      calGrid.appendChild(b);
    }
    if (focusDay) { var t = calGrid.querySelector('[data-day="' + focusDay + '"]'); if (t) t.focus(); }
    var wd = CAL_WK[new Date(cal.y, cal.m, cal.sel).getDay()];
    calEcho.textContent = '已选 ' + (cal.m + 1) + ' 月 ' + cal.sel + ' 日 ' + wd + (calIsDec() ? ' · 当天有 2 条记录' : '');
    calStat.textContent = calIsDec() ? '本月已记录 9 天 · 共 6 小时 40 分' : (cal.y + ' 年 ' + (cal.m + 1) + ' 月 · 暂无记录，可先做一次专注');
  }
  function calPick(d) { cal.sel = d; calRender(); }
  calGrid.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.disabled || !b.dataset.day) return; calPick(+b.dataset.day); });
  function calMonth(step) {
    cal.m += step; if (cal.m < 0) { cal.m = 11; cal.y--; } else if (cal.m > 11) { cal.m = 0; cal.y++; }
    cal.sel = calIsDec() ? 22 : 1; calRender();
  }
  $('#calPrev').addEventListener('click', function () { calMonth(-1); });
  $('#calNext').addEventListener('click', function () { calMonth(1); });
  calGrid.addEventListener('keydown', function (e) {
    var k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(k) < 0) return;
    e.preventDefault();
    var days = new Date(cal.y, cal.m + 1, 0).getDate(), d = cal.sel;
    if (k === 'ArrowLeft') d = Math.max(1, d - 1); else if (k === 'ArrowRight') d = Math.min(days, d + 1);
    else if (k === 'ArrowUp') d = Math.max(1, d - 7); else if (k === 'ArrowDown') d = Math.min(days, d + 7);
    else if (k === 'Home') d = 1; else d = days;
    cal.sel = d; calRender(d);
  });
  calRender();

  /* ======================================================================
     14. 数据 · 时间线 / 树 / 统计数 / 轮播
     ====================================================================== */
  var cpTl = $('#cpTl'), tlEcho = $('#tlEcho');
  cpTl.addEventListener('click', function (e) {
    var btn = e.target.closest('.cp-tl__btn'); if (!btn) return;
    var li = btn.parentNode;
    $$('li', cpTl).forEach(function (x) { x.classList.toggle('is-active', x === li); });
    tlEcho.textContent = '查看：' + btn.dataset.tl;
  });

  var tree = $('#cpTree'), treeRows = $$('[role="treeitem"]', tree), treeEcho = $('#treeEcho');
  function treeLabel(li) {
    var row = li.querySelector(':scope > .cp-tree__row'); if (!row) return '';
    var c = row.cloneNode(true), n = c.querySelector('.cp-tree__n'); if (n) n.parentNode.removeChild(n);
    return c.textContent.trim();
  }
  function treeVisible() {
    return treeRows.filter(function (li) {
      var p = li.parentElement ? li.parentElement.closest('[role="treeitem"]') : null;
      while (p) { if (p.getAttribute('aria-expanded') === 'false') return false; p = p.parentElement ? p.parentElement.closest('[role="treeitem"]') : null; }
      return true;
    });
  }
  function treeFocus(li) { treeRows.forEach(function (x) { x.tabIndex = x === li ? 0 : -1; }); li.focus(); }
  function treeAct(li, toggle) {
    var has = li.getAttribute('aria-expanded') !== null;
    treeRows.forEach(function (x) { x.setAttribute('aria-selected', x === li ? 'true' : 'false'); });
    if (has && toggle) {
      var open = li.getAttribute('aria-expanded') === 'true';
      li.setAttribute('aria-expanded', open ? 'false' : 'true');
      var grp = li.querySelector(':scope > ul[role="group"]'); if (grp) grp.hidden = open;
      var kids = li.querySelectorAll('[role="treeitem"]').length;
      treeEcho.textContent = treeLabel(li) + ' · ' + (open ? '已折叠' : '已展开') + ' · ' + kids + ' 个子项';
    } else treeEcho.textContent = '已选中：' + treeLabel(li) + ' · ↑↓ 走可见节点，→ 展开，← 折叠';
    treeFocus(li);
  }
  tree.addEventListener('click', function (e) { var li = e.target.closest('[role="treeitem"]'); if (li) treeAct(li, true); });
  tree.addEventListener('keydown', function (e) {
    var li = e.target.closest('[role="treeitem"]'); if (!li) return;
    var vis = treeVisible(), i = vis.indexOf(li), k = e.key;
    if (k === 'ArrowDown') { e.preventDefault(); if (vis[i + 1]) treeFocus(vis[i + 1]); }
    else if (k === 'ArrowUp') { e.preventDefault(); if (vis[i - 1]) treeFocus(vis[i - 1]); }
    else if (k === 'Home') { e.preventDefault(); treeFocus(vis[0]); }
    else if (k === 'End') { e.preventDefault(); treeFocus(vis[vis.length - 1]); }
    else if (k === 'ArrowRight') {
      e.preventDefault(); var has = li.getAttribute('aria-expanded');
      if (has === 'false') treeAct(li, true);
      else if (has === 'true' && vis[i + 1] && vis[i + 1].parentElement.closest('[role="treeitem"]') === li) treeFocus(vis[i + 1]);
    } else if (k === 'ArrowLeft') {
      e.preventDefault(); var has2 = li.getAttribute('aria-expanded');
      if (has2 === 'true') treeAct(li, true);
      else { var p = li.parentElement.closest('[role="treeitem"]'); if (p) treeFocus(p); }
    } else if (k === 'Enter' || k === ' ') { e.preventDefault(); treeAct(li, true); }
  });

  var statNum = $('#statNum'), STAT_TARGET = 168, statRaf = 0;
  function statRun() {
    cancelAnimationFrame(statRaf);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { statNum.textContent = STAT_TARGET; return; }
    var t0 = performance.now(), D = 900;
    function tick(now) {
      var p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3);
      statNum.textContent = Math.round(STAT_TARGET * e);
      if (p < 1) statRaf = requestAnimationFrame(tick);
    }
    statNum.textContent = '0'; statRaf = requestAnimationFrame(tick);
  }
  $('#statReplay').addEventListener('click', statRun);
  statRun();

  var car = { i: 0, n: 3 }, carTrack = $('#carTrack'), carDots = $('#carDots'), carEcho = $('#carEcho'), cpCar = $('#cpCar');
  var carDotsBtns = [];
  for (var cdi = 0; cdi < car.n; cdi++) {
    (function (k) {
      var db = document.createElement('button'); db.type = 'button'; db.setAttribute('aria-label', '第 ' + (k + 1) + ' 张');
      db.setAttribute('aria-current', k === 0 ? 'true' : 'false');
      db.addEventListener('click', function () { carGo(k); });
      carDots.appendChild(db); carDotsBtns.push(db);
    })(cdi);
  }
  function carGo(i) {
    car.i = (i + car.n) % car.n;
    carTrack.style.transform = 'translateX(-' + (car.i * 100) + '%)';
    carDotsBtns.forEach(function (b, k) { b.setAttribute('aria-current', k === car.i ? 'true' : 'false'); });
    $$('.cp-car__slide', carTrack).forEach(function (s, k) { s.setAttribute('aria-hidden', k === car.i ? 'false' : 'true'); });
    carEcho.textContent = '第 ' + (car.i + 1) + ' / ' + car.n + ' 张';
  }
  $('#carPrev').addEventListener('click', function () { carGo(car.i - 1); });
  $('#carNext').addEventListener('click', function () { carGo(car.i + 1); });
  cpCar.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); carGo(car.i - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); carGo(car.i + 1); }
  });
  carGo(0);

  /* ======================================================================
     15. 导航 · Tabs / 面包屑 / 步骤条 / 底栏 / 分栏
     ====================================================================== */
  var cpTabs = $('#cpTabs'), cpTabsBtns = $$('.cp-tab', cpTabs), tabsInk = $('#tabsInk'), tabsEcho = $('#tabsEcho');
  function tabsPaint(i, animate) {
    cpTabsBtns.forEach(function (b, k) {
      b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1;
      var pane = $('#' + b.getAttribute('aria-controls')); if (pane) pane.hidden = k !== i;
    });
    var b = cpTabsBtns[i];
    tabsInk.style.width = b.offsetWidth + 'px';
    tabsInk.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    if (!animate) { tabsInk.style.transition = 'none'; void tabsInk.offsetWidth; tabsInk.style.transition = ''; }
    tabsEcho.textContent = '当前页签：' + b.textContent.replace(/\d+/g, '').trim();
  }
  cpTabsBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { tabsPaint(i, true); });
    b.addEventListener('keydown', function (e) {
      var k = e.key; if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(k) < 0) return;
      e.preventDefault();
      var n = k === 'ArrowRight' ? (i + 1) % cpTabsBtns.length : k === 'ArrowLeft' ? (i - 1 + cpTabsBtns.length) % cpTabsBtns.length : k === 'Home' ? 0 : cpTabsBtns.length - 1;
      tabsPaint(n, true); cpTabsBtns[n].focus();
    });
  });
  tabsPaint(1, false);

  var cpCrumb = $('#cpCrumb'), crumbMore = $('#crumbMore'), crumbMids = $$('.cp-crumb__mid', cpCrumb), crumbEcho = $('#crumbEcho');
  function crumbPaint() {
    var open = crumbMore.getAttribute('aria-expanded') === 'true';
    crumbMids.forEach(function (li) { li.hidden = !open; });
    crumbEcho.textContent = open ? '工作台 › 项目 › 2026 年度 › 专注计划 › 周报（已展开全部 5 级）' : '工作台 › … › 周报（已折叠 3 级）';
  }
  crumbMore.addEventListener('click', function () {
    crumbMore.setAttribute('aria-expanded', crumbMore.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
    crumbPaint();
  });
  cpCrumb.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-crumb]'); if (!a) return;
    e.preventDefault();
    crumbEcho.textContent = a.getAttribute('aria-current') === 'page' ? '已在当前页：' + a.dataset.crumb : '将跳转到：' + a.dataset.crumb;
  });
  crumbPaint();

  var steps = $('#cpSteps'), stepItems = $$('li', steps), stepEcho = $('#stepEcho'), stepPrev = $('#stepPrev'), stepNext = $('#stepNext');
  var stepNames = ['选任务', '定时间', '开始专注'], stepAt = 1;
  function stepsPaint(msg) {
    stepItems.forEach(function (li, i) {
      li.classList.toggle('is-done', i < stepAt); li.classList.toggle('is-now', i === stepAt);
      if (i === stepAt) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      var ic = li.querySelector('i'); ic.textContent = i < stepAt ? '✓' : String(i + 1);
    });
    stepPrev.disabled = stepAt === 0; stepNext.disabled = stepAt === stepItems.length - 1;
    stepPrev.style.opacity = stepAt === 0 ? '.45' : ''; stepNext.style.opacity = stepAt === stepItems.length - 1 ? '.45' : '';
    stepNext.textContent = stepAt === stepItems.length - 1 ? '开始专注 ✓' : '下一步 →';
    stepEcho.textContent = msg || ('第 ' + (stepAt + 1) + ' / ' + stepItems.length + ' 步 · ' + stepNames[stepAt]);
  }
  stepPrev.addEventListener('click', function () { if (stepAt > 0) { stepAt--; stepsPaint(); } });
  stepNext.addEventListener('click', function () {
    if (stepAt < stepItems.length - 1) { stepAt++; stepsPaint(); }
    else showToast('已开始专注 · 25 分钟', 'ok');
  });
  stepsPaint();

  var cpTabbar = $('#cpTabbar'), tabbarBtns = $$('[role="tab"]', cpTabbar), tabbarPill = $('#tabbarPill'), tabbarEcho = $('#tabbarEcho');
  var TB_NAMES = ['首页', '专注', '数据', '我的'];
  function tabbarPaint(i) {
    tabbarBtns.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
    var b = tabbarBtns[i], w = b.offsetWidth;
    tabbarPill.style.width = w + 'px';
    tabbarPill.style.transform = 'translateX(' + (b.offsetLeft - 6) + 'px)';
    tabbarEcho.textContent = '当前：' + TB_NAMES[i] + (i === 2 ? '（2 条未读）' : '') + ' · ← → 切换，选中片回弹落位';
  }
  tabbarBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { tabbarPaint(i); });
    b.addEventListener('keydown', function (e) {
      var k = e.key; if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].indexOf(k) < 0) return;
      e.preventDefault();
      var n = k === 'ArrowRight' ? (i + 1) % tabbarBtns.length : k === 'ArrowLeft' ? (i - 1 + tabbarBtns.length) % tabbarBtns.length : k === 'Home' ? 0 : tabbarBtns.length - 1;
      tabbarPaint(n); tabbarBtns[n].focus();
    });
  });
  tabbarPaint(0);

  var cpSplit2 = $('#cpSplit2'), splitBar = $('#splitBar'), splitEcho = $('#split2Echo'), splitPct = 44, splitDrag = false;
  function splitPaint(msg) {
    cpSplit2.style.setProperty('--split', splitPct + '%');
    splitBar.setAttribute('aria-valuenow', splitPct);
    splitEcho.textContent = msg || ('左栏 ' + splitPct + '% · 右栏 ' + (100 - splitPct) + '%');
  }
  function splitFromX(clientX) {
    var r = cpSplit2.getBoundingClientRect();
    var p = Math.round((clientX - r.left) / r.width * 100);
    splitPct = Math.max(20, Math.min(80, p)); splitPaint();
  }
  splitBar.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return; splitDrag = true; splitBar.classList.add('is-drag');
    try { splitBar.setPointerCapture(e.pointerId); } catch (err) { }
    splitFromX(e.clientX);
  });
  splitBar.addEventListener('pointermove', function (e) { if (splitDrag) splitFromX(e.clientX); });
  function splitEnd() { if (!splitDrag) return; splitDrag = false; splitBar.classList.remove('is-drag'); splitEcho.textContent = '已调整：左栏 ' + splitPct + '% · 右栏 ' + (100 - splitPct) + '%'; }
  splitBar.addEventListener('pointerup', splitEnd); splitBar.addEventListener('pointercancel', splitEnd);
  splitBar.addEventListener('keydown', function (e) {
    var k = e.key, next = splitPct;
    if (k === 'ArrowLeft') next = splitPct - 4; else if (k === 'ArrowRight') next = splitPct + 4;
    else if (k === 'Home') next = 20; else if (k === 'End') next = 80; else return;
    e.preventDefault(); splitPct = Math.max(20, Math.min(80, next)); splitPaint();
  });
  splitPaint();

  /* ======================================================================
     16. 反馈 · 加载 / 气泡确认 / 通知
     ====================================================================== */
  var loadBox = $('#loadBox'), loadTimer = 0;
  $('#loadBtn').addEventListener('click', function () {
    clearTimeout(loadTimer);
    loadBox.dataset.state = 'loading'; loadBox.setAttribute('aria-busy', 'true');
    loadBox.innerHTML = '<span class="cp-spin" aria-hidden="true"></span><b>加载中…</b>';
    loadTimer = setTimeout(function () {
      loadBox.dataset.state = 'done'; loadBox.removeAttribute('aria-busy');
      loadBox.innerHTML = '<b>已加载 6 条记录</b>';
      showToast('已刷新 6 条记录', 'ok');
    }, 900);
  });

  var pcBtn = $('#pcBtn'), pcPop = $('#pcPop'), pcEcho = $('#pcEcho');
  function pcOpen() { pcPop.hidden = false; pcBtn.setAttribute('aria-expanded', 'true'); syncTone(); refreshGlass(pcPop); pcEcho.textContent = '确认气泡已打开 · 焦点在「取消」'; $('#pcCancel').focus(); }
  function pcClose(refocus, msg) { if (pcPop.hidden) return; pcPop.hidden = true; pcBtn.setAttribute('aria-expanded', 'false'); if (msg) pcEcho.textContent = msg; if (refocus) pcBtn.focus(); }
  pcBtn.addEventListener('click', function () { if (pcPop.hidden) pcOpen(); else pcClose(false, '已收起确认气泡'); });
  $('#pcCancel').addEventListener('click', function () { pcClose(true, '已取消删除，什么都没发生'); });
  $('#pcOk').addEventListener('click', function () {
    pcClose(true, '已删除「周报整理」· 可在 Toast 里撤销');
    showToast('已删除「周报整理」', 'warn', '撤销', function () { showToast('已恢复「周报整理」', 'ok'); });
  });
  pcPop.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') { var f = $$('button', pcPop), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); pcClose(true, '已取消删除'); }
  });

  var cpNotif = $('#cpNotif'), notifCount = $('#notifCount');
  function notifPaint(msg) {
    var items = $$('.cp-notif__item', cpNotif), unread = items.filter(function (b) { return b.dataset.read !== 'true'; }).length;
    notifCount.textContent = unread ? unread + ' 条未读' : '全部已读';
    if (msg) showToast(msg, 'info');
  }
  cpNotif.addEventListener('click', function (e) {
    var it = e.target.closest('.cp-notif__item'); if (!it) return;
    it.dataset.read = it.dataset.read === 'true' ? 'false' : 'true';
    notifPaint();
  });
  $('#notifAll').addEventListener('click', function () {
    $$('.cp-notif__item', cpNotif).forEach(function (b) { b.dataset.read = 'true'; });
    notifPaint('已全部标为已读');
  });
  notifPaint();

  /* ======================================================================
     17. 浮层 · 命令面板 / 底部操作表
     ====================================================================== */
  var palette = $('#palette'), paletteInput = $('#paletteInput'), paletteList = $('#paletteList'), paletteEmpty = $('#paletteEmpty'), paletteBtn = $('#paletteBtn'), paletteEcho = $('#paletteEcho');
  var palRefocus = true;
  var PAL = [
    { icon: '▶', label: '开始一次专注', hint: 'Enter', run: function () { showToast('已开始一次专注 · 25 分钟', 'ok'); } },
    { icon: '☱', label: '打开筛选抽屉', hint: '抽屉', run: function () { openSheet(false); } },
    { icon: '◐', label: '切换主题：暮紫', hint: '主题', run: function () { setTheme('dusk'); } },
    { icon: '◑', label: '切换主题：极光蓝', hint: '主题', run: function () { setTheme('aurora'); } },
    { icon: '✦', label: '跳到「非常规」', hint: '导航', run: function () { setTab(tabs.length - 1, true); } },
    { icon: '✓', label: '显示 Toast 回执', hint: '反馈', run: function () { showToast('这是一条回执 · 2.2 秒后自动收起', 'info'); } }
  ];
  var palVisible = [], palItems = [], palCur = 0;
  function palPaint() {
    palItems.forEach(function (li, i) { li.setAttribute('aria-selected', i === palCur ? 'true' : 'false'); li.classList.toggle('is-cur', i === palCur); });
    if (palItems[palCur]) paletteInput.setAttribute('aria-activedescendant', palItems[palCur].id);
    else paletteInput.removeAttribute('aria-activedescendant');
  }
  function palRender(q) {
    q = (q || '').trim().toLowerCase();
    palVisible = PAL.filter(function (c) { return !q || (c.label + ' ' + c.hint).toLowerCase().indexOf(q) >= 0; });
    paletteList.innerHTML = ''; palItems = []; palCur = 0;
    palVisible.forEach(function (c, i) {
      var li = document.createElement('li'); li.className = 'cp-palette__item'; li.id = 'pal-item-' + i;
      li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      li.innerHTML = '<i aria-hidden="true">' + c.icon + '</i><span>' + c.label + '</span><b>' + c.hint + '</b>';
      li.addEventListener('pointerdown', function (e) { e.preventDefault(); palRun(i); });
      li.addEventListener('pointerenter', function () { palCur = i; palPaint(); });
      paletteList.appendChild(li); palItems.push(li);
    });
    paletteEmpty.hidden = palVisible.length > 0; paletteList.hidden = palVisible.length === 0;
    palPaint();
  }
  function palRun(i) {
    var c = palVisible[i]; if (!c) return;
    palRefocus = false; palette.close(); c.run();
    paletteEcho.textContent = '已执行：' + c.label;
  }
  function palOpen() {
    if (palette.open) return;
    palRefocus = true; /* 每次重新打开都重置：上一次「执行命令」留下的 false 不能带进来 */
    paletteInput.value = ''; palRender('');
    palette.showModal(); refreshGlass(palette);
    paletteEcho.textContent = '命令面板已打开 · ' + PAL.length + ' 条命令';
  }
  paletteBtn.addEventListener('click', palOpen);
  paletteInput.addEventListener('input', function () { palRender(paletteInput.value); });
  paletteInput.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (palVisible.length) { palCur = (palCur + 1) % palVisible.length; palPaint(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (palVisible.length) { palCur = (palCur - 1 + palVisible.length) % palVisible.length; palPaint(); } }
    else if (e.key === 'Enter') { e.preventDefault(); if (palVisible.length) palRun(palCur); }
  });
  palette.addEventListener('click', function (e) { if (e.target === palette) palette.close(); });
  /* 原生 Esc 走 dialog 的 cancel / close；关闭后（按 Esc / 点暗幕 / 点关闭）焦点一律还给扳机，
     执行命令后再关则把焦点留给命令自己安排（比如打开抽屉） */
  palette.addEventListener('close', function () {
    if (palRefocus && !palette.open) paletteBtn.focus();
    palRefocus = true;
  });
  window.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && k === 'p') { e.preventDefault(); palOpen(); }
  });

  var actionScrim = $('#actionScrim'), actionSheet = $('#actionSheet'), actionBtn = $('#actionBtn'), actionCancel = $('#actionCancel'), actionEcho = $('#actionEcho');
  function openAction() {
    actionScrim.classList.add('is-on'); actionSheet.classList.add('is-on'); actionSheet.setAttribute('aria-hidden', 'false');
    syncTone();
    requestAnimationFrame(function () { refreshGlass(actionSheet); });
    var first = $('.cp-actionsheet__list button', actionSheet); if (first) first.focus();
    actionEcho.textContent = '操作表已打开 · 4 个动作（Esc / 暗幕 / 取消 都能收）';
  }
  function closeAction(refocus, msg) {
    if (!actionSheet.classList.contains('is-on')) return;
    actionScrim.classList.remove('is-on'); actionSheet.classList.remove('is-on'); actionSheet.setAttribute('aria-hidden', 'true');
    if (refocus) actionBtn.focus(); if (msg) actionEcho.textContent = msg;
  }
  actionBtn.addEventListener('click', openAction);
  actionCancel.addEventListener('click', function () { closeAction(true, '已取消 · 焦点回到「打开操作表」'); });
  actionScrim.addEventListener('click', function () { closeAction(true, '点暗幕收起'); });
  $$('.cp-actionsheet__list button', actionSheet).forEach(function (b) {
    b.addEventListener('click', function () { var act = b.dataset.act; closeAction(true, '已执行：' + act); showToast('已执行：' + act, act === '删除记录' ? 'warn' : 'ok'); });
  });
  actionSheet.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var f = $$('button', actionSheet), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });

  /* ======================================================================
     18. 非常规 8 件
     ====================================================================== */
  /* 18.1 九宫格手势解锁 */
  var lockPad = $('#lockPad'), lockDots = $$('.cp-pattern__dot', lockPad), lockLine = $('#lockLine'), lockEcho = $('#lockEcho'), lockReset = $('#lockReset'), lockDone = $('#lockDone');
  var lockSeq = [], lockDrag = false, lockSet = false;
  function lockXY(i) {
    var d = lockDots[i].getBoundingClientRect(), p = lockPad.getBoundingClientRect();
    return [((d.left + d.width / 2 - p.left) / p.width * 200).toFixed(1), ((d.top + d.height / 2 - p.top) / p.height * 200).toFixed(1)];
  }
  function lockPaint() {
    lockLine.setAttribute('points', lockSeq.map(function (i) { var xy = lockXY(i); return xy[0] + ',' + xy[1]; }).join(' '));
    lockDots.forEach(function (d, i) { d.setAttribute('aria-pressed', lockSeq.indexOf(i) >= 0 ? 'true' : 'false'); });
  }
  function lockAdd(i) {
    if (lockSeq.indexOf(i) >= 0) return;
    lockSeq.push(i); lockPaint();
    lockEcho.dataset.state = 'idle';
    lockEcho.textContent = '已连 ' + lockSeq.length + ' 个点' + (lockSeq.length >= 4 ? ' · 松手结算或点「完成图案」' : ' · 至少 4 个点');
  }
  function lockFinish(auto) {
    if (!lockSeq.length || lockSet) return;
    if (lockSeq.length >= 4) {
      lockSet = true; lockDone.disabled = true;
      lockEcho.dataset.state = 'ok';
      lockEcho.textContent = '已设置图案：' + lockSeq.map(function (i) { return i + 1; }).join(' - ') + ' · ' + lockSeq.length + ' 个点（点重置可重来）';
    } else if (auto) {
      lockEcho.dataset.state = 'short';
      lockEcho.textContent = '至少 4 个点，当前只有 ' + lockSeq.length + ' 个 · 继续连或点「完成图案」';
    } else {
      lockEcho.dataset.state = 'short';
      lockEcho.textContent = '至少 4 个点，当前只有 ' + lockSeq.length + ' 个 · 再连几个';
    }
  }
  function lockResetFn() {
    lockSeq = []; lockDrag = false; lockSet = false; lockDone.disabled = true; lockPaint();
    lockEcho.dataset.state = 'idle'; lockEcho.textContent = '按住拖动连线，或逐点选择 · 至少 4 个点';
  }
  lockDots.forEach(function (d, i) {
    d.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || lockSet) return;
      lockDrag = true; lockSeq = []; lockPaint(); lockAdd(i);
      try { lockPad.setPointerCapture(e.pointerId); } catch (err) { }
    });
    d.addEventListener('click', function (e) {
      if (e.detail !== 0 || lockSet) return; /* 真实鼠标点击走 pointer 事件；detail=0 是键盘 Enter / 合成 click */
      lockAdd(i); lockDone.disabled = lockSeq.length < 4;
    });
  });
  lockPad.addEventListener('pointermove', function (e) {
    if (!lockDrag) return;
    var best = -1, bd = 30;
    lockDots.forEach(function (d, i) {
      if (lockSeq.indexOf(i) >= 0) return;
      var r = d.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < bd) { bd = dist; best = i; }
    });
    if (best >= 0) lockAdd(best);
  });
  function lockEnd() { if (!lockDrag) return; lockDrag = false; lockFinish(true); }
  lockPad.addEventListener('pointerup', lockEnd);
  lockPad.addEventListener('pointercancel', lockEnd);
  lockReset.addEventListener('click', lockResetFn);
  lockDone.addEventListener('click', function () { lockFinish(false); });

  /* 18.2 环形菜单 */
  var pie = $('#cpPie'), pieBtn = $('#pieBtn'), pieItems = $$('.cp-pie__item', pie), pieEcho = $('#pieEcho'), pieIdx = -1, pieOpen = false;
  function pieSet(open) {
    pieOpen = open; pie.dataset.open = open ? 'true' : 'false'; pieBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    pieIdx = open ? 0 : -1;
    pieItems.forEach(function (b, i) { b.tabIndex = open && i === 0 ? 0 : -1; });
  }
  function pieFocus(i) { pieIdx = (i + pieItems.length) % pieItems.length; pieItems.forEach(function (b, k) { b.tabIndex = k === pieIdx ? 0 : -1; }); pieItems[pieIdx].focus(); }
  pieBtn.addEventListener('click', function () {
    if (pieOpen) { pieSet(false); pieEcho.textContent = '已收起 · 点中心展开六个方向'; }
    else { pieSet(true); pieEcho.textContent = '已展开 · 6 个动作 · 方向键在环上转，Enter 执行，Esc 收起'; }
  });
  pieBtn.addEventListener('keydown', function (e) {
    if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].indexOf(e.key) < 0) return;
    e.preventDefault(); if (!pieOpen) pieSet(true); pieFocus(0);
  });
  pieItems.forEach(function (b) {
    b.addEventListener('click', function () {
      var act = b.dataset.act; pieSet(false); pieEcho.textContent = '已执行：' + act; pieBtn.focus(); showToast('已执行：' + act, 'ok');
    });
  });
  pie.addEventListener('keydown', function (e) {
    if (!pieOpen) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); pieFocus(pieIdx + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); pieFocus(pieIdx - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pieSet(false); pieEcho.textContent = '已收起 · 点中心展开六个方向'; pieBtn.focus(); }
  });

  /* 18.3 滚动数字 */
  var odoEl = $('#cpOdo'), odoEcho = $('#odoEcho'), odoVal = 986, ODO_H = 54;
  function odoBuild(s) {
    odoEl.innerHTML = '';
    for (var i = 0; i < s.length; i++) {
      var col = document.createElement('span'); col.className = 'cp-odo__col';
      var strip = document.createElement('span'); strip.className = 'cp-odo__strip';
      for (var d = 0; d < 10; d++) { var sp = document.createElement('span'); sp.textContent = String(d); strip.appendChild(sp); }
      col.appendChild(strip); odoEl.appendChild(col);
    }
    odoEl.dataset.len = String(s.length);
  }
  function odoRender(v) {
    var s = String(v); if (odoEl.dataset.len !== String(s.length)) odoBuild(s);
    $$('.cp-odo__col', odoEl).forEach(function (col, i) { col.firstChild.style.transform = 'translateY(-' + (+s[i] * ODO_H) + 'px)'; });
    odoEl.setAttribute('aria-label', '累计专注 ' + v + ' 分钟');
    odoEcho.textContent = '累计专注 ' + v + ' 分钟 · 约 ' + (v / 60).toFixed(1) + ' 小时';
  }
  $('#odoPlus').addEventListener('click', function () { odoVal += 137; odoRender(odoVal); });
  $('#odoReset').addEventListener('click', function () { odoVal = 986; odoRender(odoVal); });
  odoRender(odoVal);

  /* 18.4 打字机 */
  var TYPE_TEXT = '专注不是把时间填满，而是把注意力收拢到一件事上。';
  var typeOut = $('#typeOut'), typeEcho = $('#typeEcho'), typeTimer = 0;
  function typeRun() {
    clearTimeout(typeTimer); typeOut.textContent = '';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { typeOut.textContent = TYPE_TEXT; typeEcho.textContent = '已直接显示全文 · ' + TYPE_TEXT.length + ' 字'; return; }
    var i = 0; typeEcho.textContent = '正在打字… 0 / ' + TYPE_TEXT.length + ' 字';
    function step() {
      if (i >= TYPE_TEXT.length) { typeEcho.textContent = '已打完 · 共 ' + TYPE_TEXT.length + ' 字 · 可点重播'; return; }
      var ch = TYPE_TEXT.charAt(i); typeOut.textContent += ch; i++;
      typeEcho.textContent = '正在打字… ' + i + ' / ' + TYPE_TEXT.length + ' 字';
      typeTimer = setTimeout(step, /[，。！？、；：]/.test(ch) ? 180 : 42);
    }
    typeTimer = setTimeout(step, 100);
  }
  $('#typeReplay').addEventListener('click', typeRun);
  typeRun();

  /* 18.5 摇杆 */
  var joyBase = $('#joyBase'), joyKnob = $('#joyKnob'), joyEcho = $('#joyEcho'), joyBarX = $('#joyBarX'), joyBarY = $('#joyBarY');
  var joy = { x: 0, y: 0, id: null }, JOY_R = 40;
  function joyPaint(free) {
    joyKnob.style.transform = 'translate(' + (joy.x * JOY_R).toFixed(1) + 'px,' + (joy.y * JOY_R).toFixed(1) + 'px)';
    joyKnob.classList.toggle('is-free', !!free);
    var ax = Math.abs(joy.x), ay = Math.abs(joy.y);
    var label = (ax < .1 && ay < .1) ? '居中' : ((joy.y < -.1 ? '上' : '') + (joy.y > .1 ? '下' : '') + (joy.x < -.1 ? '左' : '') + (joy.x > .1 ? '右' : ''));
    joyEcho.textContent = label + ' · x ' + joy.x.toFixed(2) + ' / y ' + joy.y.toFixed(2);
    joyBase.setAttribute('aria-valuetext', label + '，x ' + joy.x.toFixed(2) + '，y ' + joy.y.toFixed(2));
    joyBase.setAttribute('aria-valuenow', Math.round(Math.sqrt(joy.x * joy.x + joy.y * joy.y) * 100));
    joyBarX.style.width = (ax * 50) + '%'; joyBarY.style.width = (ay * 50) + '%';
  }
  function joyFromPointer(e) {
    var r = joyBase.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / JOY_R, dy = (e.clientY - (r.top + r.height / 2)) / JOY_R;
    var len = Math.sqrt(dx * dx + dy * dy); if (len > 1) { dx /= len; dy /= len; }
    joy.x = dx; joy.y = dy; joyPaint(false);
  }
  joyBase.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return; joy.id = e.pointerId;
    try { joyBase.setPointerCapture(e.pointerId); } catch (err) { }
    joyFromPointer(e);
  });
  joyBase.addEventListener('pointermove', function (e) { if (joy.id === null) return; joyFromPointer(e); });
  function joyEnd() { if (joy.id === null) return; joy.id = null; joy.x = 0; joy.y = 0; joyPaint(true); }
  joyBase.addEventListener('pointerup', joyEnd); joyBase.addEventListener('pointercancel', joyEnd);
  joyBase.addEventListener('keydown', function (e) {
    var k = e.key, s = 0.25, used = true;
    if (k === 'ArrowLeft') joy.x -= s; else if (k === 'ArrowRight') joy.x += s;
    else if (k === 'ArrowUp') joy.y -= s; else if (k === 'ArrowDown') joy.y += s;
    else if (k === 'Home' || k === 'Escape') { joy.x = 0; joy.y = 0; } else used = false;
    if (!used) return; e.preventDefault();
    var len = Math.sqrt(joy.x * joy.x + joy.y * joy.y); if (len > 1) { joy.x /= len; joy.y /= len; }
    joyPaint(false);
  });
  joyPaint(false);

  /* 18.6 色轮 */
  var cpHue = $('#cpHue'), hueWheel = $('#hueWheel'), hueThumb = $('#hueThumb'), hueHex = $('#hueHex'), hueEcho = $('#hueEcho'), hueScales = $('#hueScales');
  var hueVal = 212, hueDrag = false;
  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))); }
    function to(x) { return ('0' + Math.round(x * 255).toString(16)).slice(-2); }
    return '#' + to(f(0)) + to(f(8)) + to(f(4));
  }
  function huePaint() {
    cpHue.style.setProperty('--hue', hueVal);
    var rad = (hueVal - 90) * Math.PI / 180;
    hueThumb.style.transform = 'translate(' + (Math.cos(rad) * 66).toFixed(1) + 'px,' + (Math.sin(rad) * 66).toFixed(1) + 'px)';
    hueWheel.setAttribute('aria-valuenow', hueVal); hueWheel.setAttribute('aria-valuetext', '色相 ' + hueVal + ' 度');
    hueHex.textContent = hsl2hex(hueVal, 72, 52).toUpperCase();
    hueEcho.textContent = 'H ' + hueVal + '° · S 72% · L 52% · 派生色阶 5 档由 hsl 现算';
    if (!hueScales.children.length) { [80, 66, 52, 40, 28].forEach(function (l) { var i = document.createElement('i'); i.dataset.l = l; hueScales.appendChild(i); }); }
    $$('i', hueScales).forEach(function (el) { el.style.background = 'hsl(' + hueVal + ' 72% ' + el.dataset.l + '%)'; el.title = 'hsl(' + hueVal + ' 72% ' + el.dataset.l + '%)'; });
  }
  function hueFromEvent(e) {
    var r = hueWheel.getBoundingClientRect();
    var ang = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI + 90;
    ang = Math.round(ang); if (ang < 0) ang += 360; if (ang >= 360) ang -= 360;
    hueVal = ang; huePaint();
  }
  hueWheel.addEventListener('pointerdown', function (e) { if (e.button !== 0) return; hueDrag = true; try { hueWheel.setPointerCapture(e.pointerId); } catch (err) { } hueFromEvent(e); });
  hueWheel.addEventListener('pointermove', function (e) { if (hueDrag) hueFromEvent(e); });
  hueWheel.addEventListener('pointerup', function () { hueDrag = false; });
  hueWheel.addEventListener('pointercancel', function () { hueDrag = false; });
  hueWheel.addEventListener('keydown', function (e) {
    var k = e.key, next = hueVal;
    if (k === 'ArrowRight' || k === 'ArrowUp') next = hueVal + 10; else if (k === 'ArrowLeft' || k === 'ArrowDown') next = hueVal - 10;
    else if (k === 'Home') next = 0; else if (k === 'End') next = 359; else return;
    e.preventDefault(); hueVal = ((next % 360) + 360) % 360; huePaint();
  });
  huePaint();

  /* 18.7 翻转卡 */
  var cpFlip = $('#cpFlip');
  function flipSet(v) {
    cpFlip.dataset.flipped = v ? 'true' : 'false'; cpFlip.setAttribute('aria-pressed', v ? 'true' : 'false');
    var f = cpFlip.querySelector('.cp-flip__face--front'), b = cpFlip.querySelector('.cp-flip__face--back');
    f.setAttribute('aria-hidden', v ? 'true' : 'false'); b.setAttribute('aria-hidden', v ? 'false' : 'true');
  }
  function flipToggle() { flipSet(cpFlip.dataset.flipped !== 'true'); }
  cpFlip.addEventListener('click', flipToggle);
  cpFlip.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipToggle(); } });

  /* 18.8 签名板 */
  var signPad = $('#signPad'), signEcho = $('#signEcho'), signCtx = signPad.getContext('2d');
  var sign = { down: false, last: null, strokes: 0 };
  function signStroke() {
    if (!signCtx) return;
    var brand = getComputedStyle(document.body).getPropertyValue('--t-brand').trim() || '#0a59f7';
    signCtx.lineWidth = 3.2; signCtx.lineCap = 'round'; signCtx.lineJoin = 'round'; signCtx.strokeStyle = brand; signCtx.fillStyle = brand;
  }
  function signPos(e) { var r = signPad.getBoundingClientRect(); return { x: (e.clientX - r.left) * (signPad.width / r.width), y: (e.clientY - r.top) * (signPad.height / r.height) }; }
  signPad.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return; sign.down = true; sign.last = signPos(e); signStroke();
    try { signPad.setPointerCapture(e.pointerId); } catch (err) { }
    signCtx.beginPath(); signCtx.arc(sign.last.x, sign.last.y, 1.6, 0, Math.PI * 2); signCtx.fill();
  });
  signPad.addEventListener('pointermove', function (e) {
    if (!sign.down) return; var p = signPos(e);
    signCtx.beginPath(); signCtx.moveTo(sign.last.x, sign.last.y); signCtx.lineTo(p.x, p.y); signCtx.stroke(); sign.last = p;
  });
  function signUp() {
    if (!sign.down) return; sign.down = false; sign.strokes++;
    signPad.dataset.strokes = String(sign.strokes);
    signEcho.textContent = '已写 ' + sign.strokes + ' 笔 · 点「清除」重来';
  }
  signPad.addEventListener('pointerup', signUp); signPad.addEventListener('pointercancel', signUp);
  $('#signClear').addEventListener('click', function () {
    signCtx.clearRect(0, 0, signPad.width, signPad.height); sign.strokes = 0; signPad.dataset.strokes = '0';
    signEcho.textContent = '已清除 · 按住并拖动画笔'; signStroke();
  });

  /* ======================================================================
     19. 新增浮层的点外关闭 / Esc 分层
     ====================================================================== */
  function cpOutside(e) {
    if (!e.target || typeof e.target.closest !== 'function') return; /* 合成事件落在 document 上时没有 closest */
    packOutside(e);
    if (splitCtl && splitCtl.isOpen() && !e.target.closest('#splitMenu') && !e.target.closest('#splitCaret')) splitCtl.close(false);
    if (comboOpen && !e.target.closest('#cpCombo')) comboCloseFn();
    if (mselOpen && !e.target.closest('#cpMsel')) mselClose(false);
    if (!pcPop.hidden && !e.target.closest('#pcPop') && !e.target.closest('#pcBtn')) pcClose(false, '点外收起');
    if (pieOpen && !e.target.closest('#cpPie')) { pieSet(false); pieEcho.textContent = '已收起 · 点中心展开六个方向'; }
  }
  function cpEscape() {
    if (packEscape()) return true;
    if (actionSheet.classList.contains('is-on')) { closeAction(true, '已取消 · 焦点回到「打开操作表」'); return true; }
    if (palette.open) { palette.close(); return true; }
    if (splitCtl && splitCtl.isOpen()) { splitCtl.close(true); return true; }
    if (comboOpen) { comboCloseFn(); return true; }
    if (mselOpen) { mselClose(true); return true; }
    if (!pcPop.hidden) { pcClose(true, '已取消删除'); return true; }
    if (pieOpen) { pieSet(false); pieEcho.textContent = '已收起 · 点中心展开六个方向'; pieBtn.focus(); return true; }
    return false;
  }

  /* ======================================================================
     20. 补全 · 输入（数字 / 前后缀 / 级联 / 穿梭框）
     ====================================================================== */
  var numBox = $('#numBox'), numVal = $('#numVal'), numMinus = $('#numMinus'), numPlus = $('#numPlus'), numEcho = $('#numEcho'), numNow = 12;
  function numSet(v, say) {
    v = Math.max(0, Math.min(24, Math.round(v)));
    numNow = v;
    numVal.value = String(v); numVal.setAttribute('aria-valuenow', String(v));
    numMinus.disabled = v <= 0; numPlus.disabled = v >= 24;
    if (say !== false) numEcho.textContent = '已设 ' + v + ' 分钟 · 范围 0–24';
  }
  numMinus.addEventListener('click', function () { numSet(numNow - 1); });
  numPlus.addEventListener('click', function () { numSet(numNow + 1); });
  numVal.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); numSet(numNow + 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); numSet(numNow - 1); }
    else if (e.key === 'Home') { e.preventDefault(); numSet(0); }
    else if (e.key === 'End') { e.preventDefault(); numSet(24); }
  });
  numVal.addEventListener('change', function () { var n = parseInt(numVal.value, 10); numSet(isNaN(n) ? numNow : n); });
  numSet(12, false);

  var affBox = $('#affBox'), affInput = $('#affInput'), affClear = $('#affClear'), affCount = $('#affCount'), affEcho = $('#affEcho');
  function affSync() {
    var n = affInput.value.length, max = 12;
    affCount.textContent = n + ' / ' + max;
    affBox.dataset.full = n >= max ? 'true' : 'false';
    affClear.hidden = n === 0;
    affEcho.textContent = n === 0 ? '未填写 · 上限 12 字' : '已填 ¥' + affInput.value + ' 元 · 还可写 ' + (max - n) + ' 字';
  }
  affInput.addEventListener('input', affSync);
  affClear.addEventListener('click', function () { affInput.value = ''; affSync(); affInput.focus(); });
  affSync();

  var CITIES = { '广东': ['深圳', '广州', '珠海'], '浙江': ['杭州', '宁波', '温州'], '江苏': ['南京', '苏州', '无锡'] };
  var casBox = $('#casBox'), casBtn = $('#casBtn'), casPanel = $('#casPanel'), casColA = $('#casColA'), casColB = $('#casColB'), casVal = $('#casVal'), casEcho = $('#casEcho');
  var casProv = '广东', casCity = '深圳', casOpen = false;
  function casPaint() {
    casColA.innerHTML = ''; casColB.innerHTML = '';
    Object.keys(CITIES).forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-cas__opt'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', p === casProv ? 'true' : 'false');
      var sp = document.createElement('span'); sp.textContent = p;
      var ic = document.createElement('i'); ic.textContent = '›';
      b.appendChild(sp); b.appendChild(ic);
      b.addEventListener('click', function () { if (casProv !== p) { casProv = p; casCity = CITIES[p][0]; casPaint(); } });
      casColA.appendChild(b);
    });
    CITIES[casProv].forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-cas__opt'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', c === casCity ? 'true' : 'false');
      b.textContent = c;
      b.addEventListener('click', function () { casCity = c; casPick(); });
      casColB.appendChild(b);
    });
  }
  function casSetOpen(on, noFocus) {
    casOpen = on; casPanel.hidden = !on; casBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) casPaint();
    else if (!noFocus) casBtn.focus();
  }
  function casPick() {
    casVal.textContent = casProv + ' / ' + casCity;
    casEcho.textContent = '已选：' + casProv + ' / ' + casCity;
    casSetOpen(false, true);
    showToast('已选城市：' + casProv + ' / ' + casCity, 'ok');
  }
  casBtn.addEventListener('click', function () { casSetOpen(!casOpen); });
  casBtn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); casSetOpen(true); var f = $('[aria-selected="true"]', casColA) || casColA.firstChild; if (f) f.focus(); }
  });
  casPanel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); casSetOpen(false); } });
  casPaint();

  var tfAll = ['查看报表', '导出数据', '修改配置', '邀请成员', '管理账单'], tfRight = ['查看报表', '导出数据'];
  var tfLeftEl = $('#tfLeft'), tfRightEl = $('#tfRight'), tfCountL = $('#tfCountL'), tfCountR = $('#tfCountR'), tfToRight = $('#tfToRight'), tfToLeft = $('#tfToLeft'), tfEcho = $('#tfEcho');
  function tfChecked(box) { return $$('input:checked', box).map(function (i) { return i.value; }); }
  function tfBtns() { tfToRight.disabled = tfChecked(tfLeftEl).length === 0; tfToLeft.disabled = tfChecked(tfRightEl).length === 0; }
  function tfPaint() {
    var lefts = tfAll.filter(function (x) { return tfRight.indexOf(x) < 0; });
    var fill = function (box, arr) {
      box.innerHTML = '';
      arr.forEach(function (name) {
        var li = document.createElement('li');
        var lb = document.createElement('label'); lb.className = 'cp-tf__it';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = name;
        cb.addEventListener('change', tfBtns);
        var sp = document.createElement('span'); sp.textContent = name;
        lb.appendChild(cb); lb.appendChild(sp); li.appendChild(lb); box.appendChild(li);
      });
    };
    fill(tfLeftEl, lefts); fill(tfRightEl, tfRight);
    tfCountL.textContent = String(lefts.length); tfCountR.textContent = String(tfRight.length);
    tfEcho.textContent = '已选 ' + tfRight.length + ' 项：' + (tfRight.length ? tfRight.join('、') : '（空）');
    tfBtns();
  }
  tfToRight.addEventListener('click', function () { var mv = tfChecked(tfLeftEl); if (!mv.length) return; tfRight = tfRight.concat(mv); tfPaint(); showToast('已移入已选 ' + mv.length + ' 项', 'ok'); });
  tfToLeft.addEventListener('click', function () { var mv = tfChecked(tfRightEl); if (!mv.length) return; tfRight = tfRight.filter(function (x) { return mv.indexOf(x) < 0; }); tfPaint(); showToast('已移回可选 ' + mv.length + ' 项', 'ok'); });
  tfPaint();

  /* ======================================================================
     21. 补全 · 选择（时间 / 日期范围 / 单选卡片 / 多选标签组）
     ====================================================================== */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  var tpBtn = $('#tpBtn'), tpPop = $('#tpPop'), tpVal = $('#tpVal'), tpEcho = $('#tpEcho'), tpHours = $('#tpHours'), tpMins = $('#tpMins'), tpNowBtn = $('#tpNow'), tpOk = $('#tpOk');
  var tpSel = { h: 10, m: 30 }, tpDraft = { h: 10, m: 30 }, tpOpen = false, TP_MINS = [0, 15, 30, 45];
  function tpPaint() {
    tpHours.innerHTML = ''; tpMins.innerHTML = '';
    for (var h = 0; h < 24; h++) {
      (function (h) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-tp__opt'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', h === tpDraft.h ? 'true' : 'false'); b.textContent = pad2(h);
        b.addEventListener('click', function () { tpDraft.h = h; tpPaint(); });
        tpHours.appendChild(b);
      })(h);
    }
    TP_MINS.forEach(function (m) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cp-tp__opt'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', m === tpDraft.m ? 'true' : 'false'); b.textContent = pad2(m);
      b.addEventListener('click', function () { tpDraft.m = m; tpPaint(); });
      tpMins.appendChild(b);
    });
  }
  function tpSetOpen(on, noFocus) {
    tpOpen = on; tpPop.hidden = !on; tpBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { tpDraft.h = tpSel.h; tpDraft.m = tpSel.m; tpPaint(); }
    else if (!noFocus) tpBtn.focus();
  }
  function tpCommit() { tpSel.h = tpDraft.h; tpSel.m = tpDraft.m; var s = pad2(tpSel.h) + ':' + pad2(tpSel.m); tpVal.textContent = s; tpEcho.textContent = '已选 ' + s; tpSetOpen(false, true); }
  tpBtn.addEventListener('click', function () { tpSetOpen(!tpOpen); });
  tpOk.addEventListener('click', function () { tpCommit(); showToast('提醒时间定为 ' + tpVal.textContent, 'ok'); });
  tpNowBtn.addEventListener('click', function () { var d = new Date(); tpDraft.h = d.getHours(); tpDraft.m = TP_MINS[Math.floor(d.getMinutes() / 15)]; tpCommit(); });
  tpPop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); tpSetOpen(false); } });

  var drChips = $('#drChips'), drStart = $('#drStart'), drEnd = $('#drEnd'), drEcho = $('#drEcho'), drBtns = $$('button', drChips);
  function drSet(days) {
    var s = new Date(2026, 11, 22 - (days - 1));
    drStart.textContent = pad2(s.getMonth() + 1) + '-' + pad2(s.getDate());
    drEnd.textContent = '12-22';
    drEcho.textContent = (s.getMonth() + 1) + ' 月 ' + s.getDate() + ' 日 – 12 月 22 日 · 共 ' + days + ' 天';
    drBtns.forEach(function (b) { var on = +b.dataset.days === days; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  }
  drBtns.forEach(function (b, i) {
    b.addEventListener('click', function () { drSet(+b.dataset.days); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var j = (i + (e.key === 'ArrowRight' ? 1 : drBtns.length - 1)) % drBtns.length;
      drBtns[j].focus(); drSet(+drBtns[j].dataset.days);
    });
  });
  drSet(7);

  var rcCards = $$('#cpRcards button'), rcEcho = $('#rcEcho');
  function rcPick(i, say) {
    rcCards.forEach(function (b, k) {
      var on = k === i; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      if (on) { rcEcho.textContent = '已选：' + b.dataset.rc; if (say) showToast('已切换为「' + b.dataset.rc + '」', 'ok'); }
    });
  }
  rcCards.forEach(function (b, i) {
    b.addEventListener('click', function () { rcPick(i, true); });
    b.addEventListener('keydown', function (e) {
      var j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % rcCards.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i + rcCards.length - 1) % rcCards.length;
      if (j !== null) { e.preventDefault(); rcCards[j].focus(); rcPick(j, false); }
    });
  });

  var tchBtns = $$('#cpTchips .cp-tch__btn'), tchEcho = $('#tchEcho');
  function tchSync() {
    var on = tchBtns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.textContent.trim(); });
    tchEcho.textContent = '已选 ' + on.length + ' 项：' + (on.length ? on.join('、') : '（空）');
  }
  tchBtns.forEach(function (b) {
    b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('is-on', on); tchSync(); });
  });

  /* ======================================================================
     22. 补全 · 数据（描述列表 / 代码块 / 折线 / 柱状 / 头像组 / 播放条 / 分隔线）
     ====================================================================== */
  var descMore = $('#descMore'), cpDesc = $('#cpDesc');
  descMore.addEventListener('click', function () {
    var on = cpDesc.dataset.open !== 'true'; cpDesc.dataset.open = on ? 'true' : 'false';
    descMore.setAttribute('aria-expanded', on ? 'true' : 'false'); descMore.textContent = on ? '收起' : '展开全部 5 项';
  });

  var codeCopy = $('#codeCopy'), codeEcho = $('#codeEcho'), codeLines = $('#codeLines');
  codeCopy.addEventListener('click', function () {
    var txt = $$('code', codeLines).map(function (c) { return c.textContent; }).join('\n');
    var done = function () { codeEcho.textContent = '已复制 2 行到剪贴板 · focus.sh'; showToast('已复制命令片段', 'ok'); };
    var fallback = function () {
      var ok = false;
      try {
        var r = document.createRange(); r.selectNodeContents(codeLines);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        ok = !!(document.execCommand && document.execCommand('copy'));
      } catch (e) { ok = false; }
      if (ok) done(); else { codeEcho.textContent = '已选中 2 行 · 按 Ctrl+C 复制'; showToast('已选中命令片段', 'info'); }
      codeCopy.focus();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  });

  var lineOut = $('#lineOut'), linePts = $$('#cpLine .cp-line__pts circle');
  function linePick(c) { linePts.forEach(function (p) { p.classList.toggle('is-on', p === c); }); lineOut.textContent = c.dataset.v; }
  linePts.forEach(function (c) {
    c.addEventListener('pointerenter', function () { linePick(c); });
    c.addEventListener('focus', function () { linePick(c); });
  });

  var barBtns = $$('#cpBars button'), barOut = $('#barOut'), barSel = 4;
  function barPick(i) {
    barSel = (i + barBtns.length) % barBtns.length;
    barBtns.forEach(function (b, k) { b.setAttribute('aria-selected', k === barSel ? 'true' : 'false'); });
    barOut.textContent = barBtns[barSel].dataset.v;
  }
  barBtns.forEach(function (b, i) { b.addEventListener('click', function () { barPick(i); }); });
  $('#cpBars').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); barPick(barSel + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); barPick(barSel - 1); }
    else if (e.key === 'Home') { e.preventDefault(); barPick(0); }
    else if (e.key === 'End') { e.preventDefault(); barPick(barBtns.length - 1); }
  });

  var cpAva = $('#cpAva'), avaMore = $('#avaMore'), avaEcho = $('#avaEcho');
  avaMore.addEventListener('click', function () {
    var on = cpAva.dataset.open !== 'true'; cpAva.dataset.open = on ? 'true' : 'false'; avaMore.setAttribute('aria-expanded', on ? 'true' : 'false');
    var extras = $$('.cp-ava__i.is-extra', cpAva);
    extras.forEach(function (x) { x.hidden = !on; });
    if (on) { avaEcho.textContent = '6 人：林可、周舟、陈默、苏安、何川、唐可'; if (extras[0]) extras[0].focus(); }
    else { avaEcho.textContent = '林可、周舟、陈默 + 还有 3 人'; avaMore.focus(); }
  });

  var plBox = $('#cpPl'), plBtn = $('#plBtn'), plTime = $('#plTime'), plTrack = $('#plTrack'), plEcho = $('#plEcho'), plDur = 220, plT = 0, plPlaying = false, plTimer = 0, plStart = 0;
  var PL_PLAY = '<svg width="15" height="15" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M3 1.8v8.4c0 .5.6.9 1.1.6l6.6-4.2c.4-.3.4-.9 0-1.2L4.1 1.2C3.6.9 3 1.3 3 1.8Z"/></svg>';
  var PL_PAUSE = '<svg width="15" height="15" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="2.6" y="1.8" width="2.6" height="8.4" rx="1"/><rect x="6.8" y="1.8" width="2.6" height="8.4" rx="1"/></svg>';
  function plFmt(s) { s = Math.max(0, Math.round(s)); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); }
  function plPaint() {
    var pct = plDur ? plT / plDur * 100 : 0;
    plBox.style.setProperty('--p', pct.toFixed(2));
    plTime.textContent = plFmt(plT); plTrack.setAttribute('aria-valuenow', String(Math.round(plT)));
    plEcho.textContent = (plPlaying ? '正在播放' : (plT >= plDur ? '已播完' : '已暂停')) + ' · ' + plFmt(plT) + ' / ' + plFmt(plDur);
  }
  function plStop() { plPlaying = false; clearInterval(plTimer); plTimer = 0; plBox.dataset.playing = 'false'; plBtn.setAttribute('aria-pressed', 'false'); plBtn.setAttribute('aria-label', '播放'); plBtn.innerHTML = PL_PLAY; }
  function plTick() { plT = Math.min(plDur, (Date.now() - plStart) / 1000); if (plT >= plDur) { plT = plDur; plStop(); } plPaint(); }
  function plPlay() {
    if (plT >= plDur) plT = 0;
    plPlaying = true; plStart = Date.now() - plT * 1000; plBox.dataset.playing = 'true';
    plBtn.setAttribute('aria-pressed', 'true'); plBtn.setAttribute('aria-label', '暂停'); plBtn.innerHTML = PL_PAUSE;
    clearInterval(plTimer); plTimer = setInterval(plTick, 250); plPaint();
  }
  plBtn.addEventListener('click', function () { if (plPlaying) { plStop(); plPaint(); } else plPlay(); });
  function plSeek(clientX) { var r = plTrack.getBoundingClientRect(); var p = Math.max(0, Math.min(1, (clientX - r.left) / r.width)); plT = p * plDur; if (plPlaying) plStart = Date.now() - plT * 1000; plPaint(); }
  plTrack.addEventListener('pointerdown', function (e) { plSeek(e.clientX); });
  plTrack.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); plT = Math.min(plDur, plT + 5); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); plT = Math.max(0, plT - 5); }
    else if (e.key === 'Home') { e.preventDefault(); plT = 0; }
    else if (e.key === 'End') { e.preventDefault(); plT = plDur; plStop(); }
    else return;
    if (plPlaying && plT < plDur) plStart = Date.now() - plT * 1000;
    plPaint();
  });
  plPaint();

  $('#divMore').addEventListener('click', function () { showToast('已打开成员管理', 'ok'); });

  /* ======================================================================
     23. 补全 · 导航（侧边菜单 / 顶部导航 / 锚点目录 / 返回顶部）
     ====================================================================== */
  var sideIts = $$('#cpSide .cp-sidenav__it'), sideEcho = $('#sideEcho');
  sideIts.forEach(function (b) {
    b.addEventListener('click', function () {
      sideIts.forEach(function (x) { if (x.hasAttribute('aria-current')) x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'page');
      sideEcho.textContent = '当前：' + b.textContent.replace(/\s+/g, ' ').trim();
    });
  });

  var topnavLinks = $$('#cpTopnav .cp-topnav__a:not(.cp-topnav__morebtn)'), topnavEcho = $('#topnavEcho');
  topnavLinks.forEach(function (b) {
    b.addEventListener('click', function () {
      topnavLinks.forEach(function (x) { if (x.hasAttribute('aria-current')) x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'page');
      topnavEcho.textContent = '当前：' + b.textContent.trim();
    });
  });
  var tnMoreCtl = initMenu($('#tnMoreBtn'), $('#tnMore'));
  $$('#tnMore [role="menuitem"]').forEach(function (it) { it.addEventListener('click', function () { topnavEcho.textContent = '已打开：' + it.textContent.trim(); }); });

  var anchorIts = $$('#cpAnchor button'), anchorEcho = $('#anchorEcho');
  function anchorPick(i) {
    i = Math.max(0, Math.min(anchorIts.length - 1, i));
    anchorIts.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    anchorEcho.textContent = '定位到「' + anchorIts[i].textContent.trim() + '」';
  }
  anchorIts.forEach(function (b, i) {
    b.addEventListener('click', function () { anchorPick(i); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); var j = Math.min(anchorIts.length - 1, i + 1); anchorPick(j); anchorIts[j].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); var k = Math.max(0, i - 1); anchorPick(k); anchorIts[k].focus(); }
    });
  });

  var bttScroll = $('#bttScroll'), bttBtn = $('#bttBtn'), bttEcho = $('#bttEcho'), bttHome = false;
  bttScroll.addEventListener('scroll', function () {
    var far = bttScroll.scrollTop > 40;
    bttBtn.hidden = !far;
    if (far) { bttHome = false; bttEcho.textContent = '已滚过 40px · 点 ↑ 回顶'; }
    else if (!bttHome) bttEcho.textContent = '已在顶部';
  });
  bttBtn.addEventListener('click', function () { bttHome = true; bttScroll.scrollTo({ top: 0, behavior: 'smooth' }); bttEcho.textContent = '已回到顶部'; bttBtn.hidden = true; bttScroll.focus({ preventScroll: true }); });

  /* ======================================================================
     24. 补全 · 反馈（结果页 / 顶部加载条 / 拖动验证 / 引导气泡）
     ====================================================================== */
  var cpResult = $('#cpResult'), resultIco = $('#resultIco'), resultTitle = $('#resultTitle'), resultDesc = $('#resultDesc'), resultMain = $('#resultMain'), resultAlt = $('#resultAlt'), resultOkBtn = $('#resultOk'), resultErrBtn = $('#resultErr'), resultEcho = $('#resultEcho');
  var RESULT = {
    ok: { ico: '✓', t: '提交成功', d: '已提交审核，结果会通过通知告诉你。', m: '查看详情', a: '再提一份', e: '成功 · 已提交审核 · 主按钮「查看详情」' },
    err: { ico: '!', t: '提交失败', d: '网络超时，内容已保留在本地草稿里。', m: '重新提交', a: '联系客服', e: '失败 · 网络超时 · 主按钮「重新提交」' }
  };
  function resultSet(kind) {
    var r = RESULT[kind];
    cpResult.dataset.kind = kind; resultIco.textContent = r.ico; resultTitle.textContent = r.t; resultDesc.textContent = r.d; resultMain.textContent = r.m; resultAlt.textContent = r.a; resultEcho.textContent = r.e;
    resultOkBtn.setAttribute('aria-pressed', kind === 'ok' ? 'true' : 'false'); resultErrBtn.setAttribute('aria-pressed', kind === 'err' ? 'true' : 'false');
  }
  resultOkBtn.addEventListener('click', function () { resultSet('ok'); });
  resultErrBtn.addEventListener('click', function () { resultSet('err'); });
  resultMain.addEventListener('click', function () { showToast(resultTitle.textContent + ' → ' + resultMain.textContent, 'ok'); });
  resultAlt.addEventListener('click', function () { showToast(resultAlt.textContent, 'info'); });

  var topLoadBox = $('#topLoadBox'), topLoadRun = $('#topLoadRun'), topLoadEcho = $('#topLoadEcho'), topLoadRaf = 0;
  function topLoadDo() {
    cancelAnimationFrame(topLoadRaf);
    var t0 = performance.now(), dur = 900;
    topLoadBox.dataset.state = 'running'; topLoadBox.style.setProperty('--p', '0'); topLoadEcho.textContent = '加载中… 切到「本周复盘」';
    (function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var shown = p < 0.72 ? (p / 0.72) * 88 : 88 + ((p - 0.72) / 0.28) * 12;
      topLoadBox.style.setProperty('--p', shown.toFixed(1));
      if (p < 1) { topLoadRaf = requestAnimationFrame(tick); }
      else { topLoadBox.dataset.state = 'done'; topLoadEcho.textContent = '加载完成 · 已切到「本周复盘」'; showToast('已切到「本周复盘」', 'ok'); }
    })(t0);
  }
  topLoadRun.addEventListener('click', topLoadDo);

  var capWrap = $('#capWrap'), capHandle = $('#capHandle'), capHint = $('#capHint'), capEcho = $('#capEcho'), capPct = 0, capDrag = false, capOk = false;
  function capReset() { capOk = false; capPct = 0; capWrap.dataset.ok = 'false'; capWrap.style.setProperty('--p', '0'); capHandle.setAttribute('aria-valuenow', '0'); capHandle.firstChild.textContent = '→'; capHint.textContent = '拖动圆钮完成拼图'; }
  function capPass() {
    if (capOk) return;
    capOk = true; capPct = 100; capWrap.dataset.ok = 'true'; capWrap.style.setProperty('--p', '100'); capHint.textContent = '验证通过'; capHandle.firstChild.textContent = '✓';
    capHandle.setAttribute('aria-valuenow', '100');
    capEcho.textContent = '验证通过 · 可以继续';
    showToast('验证通过', 'ok');
  }
  function capShow(say) {
    capWrap.style.setProperty('--p', capPct.toFixed(1));
    capHandle.setAttribute('aria-valuenow', String(Math.round(capPct)));
    if (say && !capOk) capEcho.textContent = capPct >= 92 ? '松手即可通过…' : '已拖 ' + Math.round(capPct) + '% · 还差 ' + Math.max(0, 92 - Math.round(capPct)) + '%';
  }
  function capFromX(clientX, say) {
    if (capOk) return;
    var r = capWrap.getBoundingClientRect(), max = Math.max(1, r.width - 38);
    capPct = Math.max(0, Math.min(100, (clientX - r.left - 19) / max * 100));
    capShow(say);
  }
  capHandle.addEventListener('pointerdown', function (e) { if (capOk) return; capDrag = true; try { capHandle.setPointerCapture(e.pointerId); } catch (err) {} capFromX(e.clientX, true); });
  capHandle.addEventListener('pointermove', function (e) { if (capDrag) capFromX(e.clientX, true); });
  function capUp() {
    if (!capDrag) return; capDrag = false;
    if (capPct >= 92) capPass();
    else { var miss = Math.ceil(92 - capPct); capReset(); capEcho.textContent = '还差 ' + miss + '% · 再往右拖一点'; }
  }
  capHandle.addEventListener('pointerup', capUp); capHandle.addEventListener('pointercancel', capUp);
  capHandle.addEventListener('keydown', function (e) {
    if (capOk) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault(); capPct = Math.min(100, capPct + 10);
      if (capPct >= 92) capPass(); else { capShow(true); }
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); capPct = Math.max(0, capPct - 10); capShow(true); }
    else if (e.key === 'End') { e.preventDefault(); capPass(); }
    else if (e.key === 'Home') { e.preventDefault(); capReset(); capEcho.textContent = '未开始 · 拖到最右通过'; }
  });

  var cpTour = $('#cpTour'), tourTitle = $('#tourTitle'), tourDesc = $('#tourDesc'), tourStep = $('#tourStep'), tourPrev = $('#tourPrev'), tourNext = $('#tourNext'), tourEcho = $('#tourEcho'), tourTargets = $$('#cpTour .cp-tour__t'), tourAt = 0;
  var TOUR = [
    { t: '先用搜索框找组件', d: '输入名称或关键词即可过滤卡片。' },
    { t: '用分类栏跳分区', d: '左栏 8 个页签直达各分区，还带滑块跟随。' },
    { t: '换一套主题色', d: '主题色独立成层，组件不动、只换颜色。' }
  ];
  function tourGo(i) {
    tourAt = Math.max(0, Math.min(TOUR.length - 1, i));
    cpTour.dataset.step = String(tourAt); cpTour.dataset.done = 'false';
    tourTitle.textContent = TOUR[tourAt].t; tourDesc.textContent = TOUR[tourAt].d;
    tourStep.textContent = (tourAt + 1) + ' / ' + TOUR.length;
    tourPrev.disabled = tourAt === 0; tourNext.textContent = tourAt === TOUR.length - 1 ? '完成' : '下一步';
    tourTargets.forEach(function (x) { x.classList.toggle('is-on', +x.dataset.tour === tourAt); });
    tourEcho.textContent = '第 ' + (tourAt + 1) + ' 步：' + TOUR[tourAt].t;
  }
  tourPrev.addEventListener('click', function () { tourGo(tourAt - 1); });
  tourNext.addEventListener('click', function () {
    if (tourAt === TOUR.length - 1) { cpTour.dataset.done = 'true'; tourEcho.textContent = '引导完成 · 共 3 步，可点「上一步」回看'; showToast('新手引导已完成', 'ok'); }
    else tourGo(tourAt + 1);
  });
  tourGo(0);

  /* ======================================================================
     25. 补全 · 浮层（悬停卡片 / 图片查看器 / 右键菜单 / 迷你浮窗）
     ====================================================================== */
  var cpHov = $('#cpHov'), hovBtn = $('#hovBtn'), hovCard = $('#hovCard'), hovEcho = $('#hovEcho'), hovTimer = 0;
  function hovShow() { clearTimeout(hovTimer); if (!hovCard.hidden) return; hovCard.hidden = false; hovBtn.setAttribute('aria-expanded', 'true'); hovEcho.textContent = '已展开 @林可 的资料卡 · 移开或 Esc 收起'; }
  function hovHide() { clearTimeout(hovTimer); if (hovCard.hidden) return; hovCard.hidden = true; hovBtn.setAttribute('aria-expanded', 'false'); hovEcho.textContent = '未展开'; }
  cpHov.addEventListener('pointerenter', hovShow);
  cpHov.addEventListener('pointerleave', function () { clearTimeout(hovTimer); hovTimer = setTimeout(hovHide, 140); });
  hovBtn.addEventListener('focus', hovShow);
  cpHov.addEventListener('focusout', function (e) { if (!cpHov.contains(e.relatedTarget)) hovHide(); });

  var lightbox = $('#lightbox'), lbFig = $('#lbFig'), lbBig = $('#lbBig'), lbCap = $('#lbCap'), lbEcho = $('#lbEcho'), lbPrev = $('#lbPrev'), lbNext = $('#lbNext'), lbClose = $('#lbClose'), lbThumbs = [$('#lbT0'), $('#lbT1'), $('#lbT2')], lbAt = 0, lbBack = null;
  var LB_CAP = ['极光主题 · 组件库首屏', '松绿主题 · 暗场舞台', '玫红主题 · 非常规手势'];
  function lbPaint() { lbFig.dataset.i = String(lbAt); lbBig.textContent = '图 ' + (lbAt + 1); lbCap.textContent = (lbAt + 1) + ' / ' + LB_CAP.length + ' · ' + LB_CAP[lbAt]; }
  function lbOpen(i) { lbAt = i; lbBack = lbThumbs[i]; lbPaint(); try { lightbox.showModal(); } catch (e) { lightbox.setAttribute('open', ''); } lbEcho.textContent = '已打开 第 ' + (lbAt + 1) + ' 张 · 共 3 张'; }
  function lbGo(step) { lbAt = (lbAt + step + LB_CAP.length) % LB_CAP.length; lbBack = lbThumbs[lbAt]; lbPaint(); lbEcho.textContent = '已打开 第 ' + (lbAt + 1) + ' 张 · 共 3 张'; }
  lbThumbs.forEach(function (b, i) { b.addEventListener('click', function () { lbOpen(i); }); });
  lbPrev.addEventListener('click', function () { lbGo(-1); });
  lbNext.addEventListener('click', function () { lbGo(1); });
  lbClose.addEventListener('click', function () { lightbox.close(); });
  lightbox.addEventListener('cancel', function (e) { e.preventDefault(); lightbox.close(); });
  lightbox.addEventListener('close', function () { lbEcho.textContent = '已关闭 · 焦点回到第 ' + (lbAt + 1) + ' 张缩略图'; if (lbBack) lbBack.focus(); });
  lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); lbGo(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); lbGo(1); } });

  var cpCtxArea = $('#cpCtxArea'), cpCtx = $('#cpCtx'), ctxEcho = $('#ctxEcho'), ctxItems = $$('#cpCtx .cp-ctx__it');
  function ctxOpen(x, y, key) {
    cpCtx.hidden = false;
    var ar = cpCtxArea.getBoundingClientRect(), w = cpCtx.offsetWidth || 148, h = cpCtx.offsetHeight || 150;
    var lx = Math.max(6, Math.min(ar.width - w - 6, x - ar.left));
    var ly = Math.max(6, Math.min(ar.height - h - 6, y - ar.top));
    cpCtx.style.left = Math.round(lx) + 'px'; cpCtx.style.top = Math.round(ly) + 'px';
    ctxEcho.textContent = '已打开 · ' + (key ? '键盘菜单键' : '右键') + ' · ↑↓ 选择，Esc 收起';
    if (key) ctxItems[0].focus();
  }
  function ctxClose(noEcho) { if (cpCtx.hidden) return false; cpCtx.hidden = true; if (!noEcho) ctxEcho.textContent = '未打开 · 在灰蓝区域右键'; return true; }
  cpCtxArea.addEventListener('contextmenu', function (e) { e.preventDefault(); ctxOpen(e.clientX, e.clientY, e.button !== 2); });
  cpCtxArea.addEventListener('keydown', function (e) { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); ctxOpen(20, 20, true); } });
  ctxItems.forEach(function (it) { it.addEventListener('click', function () { ctxClose(true); ctxEcho.textContent = '已执行：' + it.textContent.trim(); showToast('已执行：' + it.textContent.trim(), 'ok'); }); });
  cpCtx.addEventListener('keydown', function (e) {
    var i = ctxItems.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); ctxItems[(i + 1) % ctxItems.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ctxItems[(i - 1 + ctxItems.length) % ctxItems.length].focus(); }
    else if (e.key === 'Escape') { e.stopPropagation(); ctxClose(true); ctxEcho.textContent = '已收起 · Esc'; cpCtxArea.focus(); }
    else if (e.key === 'Tab') { ctxClose(true); }
  });

  var cpFloatStage = $('#cpFloatStage'), cpFloat = $('#cpFloat'), floatHead = $('#floatHead'), floatMin = $('#floatMin'), floatEcho = $('#floatEcho'), flt = { fx: 46, fy: 34, min: false }, fltDrag = false, fltGX = 0, fltGY = 0;
  function fltEchoNow() { floatEcho.textContent = '位置 ' + Math.round(flt.fx) + '% / ' + Math.round(flt.fy) + '% · ' + (flt.min ? '已折叠' : '展开'); }
  function fltSet(px, py) {
    var sr = cpFloatStage.getBoundingClientRect(), w = cpFloat.offsetWidth || 186, h = cpFloat.offsetHeight || 70;
    var maxX = Math.max(1, sr.width - w), maxY = Math.max(1, sr.height - h);
    flt.fx = Math.max(0, Math.min(maxX, px)) / sr.width * 100;
    flt.fy = Math.max(0, Math.min(maxY, py)) / sr.height * 100;
    cpFloat.style.setProperty('--fx', flt.fx.toFixed(1)); cpFloat.style.setProperty('--fy', flt.fy.toFixed(1));
  }
  function fltFromPct() { var sr = cpFloatStage.getBoundingClientRect(); return { x: flt.fx / 100 * sr.width, y: flt.fy / 100 * sr.height }; }
  floatHead.addEventListener('pointerdown', function (e) {
    if (e.target.closest('#floatMin')) return;
    fltDrag = true;
    var sr = cpFloatStage.getBoundingClientRect(), cur = fltFromPct();
    fltGX = e.clientX - sr.left - cur.x; fltGY = e.clientY - sr.top - cur.y;
    try { floatHead.setPointerCapture(e.pointerId); } catch (err) {}
  });
  floatHead.addEventListener('pointermove', function (e) { if (!fltDrag) return; var sr = cpFloatStage.getBoundingClientRect(); fltSet(e.clientX - sr.left - fltGX, e.clientY - sr.top - fltGY); });
  function fltUp() { if (!fltDrag) return; fltDrag = false; fltEchoNow(); }
  floatHead.addEventListener('pointerup', fltUp); floatHead.addEventListener('pointercancel', fltUp);
  floatHead.addEventListener('keydown', function (e) {
    var sr = cpFloatStage.getBoundingClientRect(), cur = fltFromPct(), dx = sr.width * 0.05, dy = sr.height * 0.08, moved = true;
    if (e.key === 'ArrowRight') fltSet(cur.x + dx, cur.y);
    else if (e.key === 'ArrowLeft') fltSet(cur.x - dx, cur.y);
    else if (e.key === 'ArrowDown') fltSet(cur.x, cur.y + dy);
    else if (e.key === 'ArrowUp') fltSet(cur.x, cur.y - dy);
    else moved = false;
    if (moved) { e.preventDefault(); fltEchoNow(); }
  });
  floatMin.addEventListener('click', function () {
    flt.min = !flt.min; cpFloat.dataset.min = flt.min ? 'true' : 'false';
    floatMin.setAttribute('aria-expanded', flt.min ? 'false' : 'true'); floatMin.setAttribute('aria-label', flt.min ? '展开浮窗' : '折叠浮窗'); floatMin.textContent = flt.min ? '+' : '–';
    fltEchoNow();
  });

  /* ======================================================================
     26. 补全 · 非常规（立方体 / 翻页时钟 / 滑动删除 / 拖拽排序 / 雷达 / 温度计 / 跑马灯 / 扫码框）
     ====================================================================== */
  var cpCube = $('#cpCube'), cubeInner = $('#cubeInner'), cubeEcho = $('#cubeEcho'), cube = { x: -18, y: 32 }, cubeDrag = false, cubeLast = { x: 0, y: 0 };
  function cubeWrap() { cube.x = Math.round(Math.max(-180, Math.min(180, cube.x))); cube.y = Math.round(((cube.y + 180) % 360 + 360) % 360 - 180); }
  function cubePaint() {
    cubeWrap();
    cubeInner.style.transform = 'rotateX(' + cube.x + 'deg) rotateY(' + cube.y + 'deg)';
    cubeEcho.textContent = 'X ' + cube.x + '° · Y ' + cube.y + '°';
    cpCube.setAttribute('aria-valuetext', 'X ' + cube.x + '° · Y ' + cube.y + '°');
  }
  cpCube.addEventListener('pointerdown', function (e) { cubeDrag = true; cubeLast.x = e.clientX; cubeLast.y = e.clientY; cubeInner.style.transition = 'none'; try { cpCube.setPointerCapture(e.pointerId); } catch (err) {} });
  cpCube.addEventListener('pointermove', function (e) {
    if (!cubeDrag) return;
    cube.y += (e.clientX - cubeLast.x) * 0.8; cube.x -= (e.clientY - cubeLast.y) * 0.8;
    cubeLast.x = e.clientX; cubeLast.y = e.clientY; cubePaint();
  });
  function cubeUp() { if (!cubeDrag) return; cubeDrag = false; cubeInner.style.transition = ''; }
  cpCube.addEventListener('pointerup', cubeUp); cpCube.addEventListener('pointercancel', cubeUp);
  cpCube.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') cube.y += 15;
    else if (e.key === 'ArrowLeft') cube.y -= 15;
    else if (e.key === 'ArrowUp') cube.x -= 15;
    else if (e.key === 'ArrowDown') cube.x += 15;
    else if (e.key === 'Home') { cube.x = -18; cube.y = 32; }
    else return;
    e.preventDefault(); cubePaint();
  });
  cubePaint();

  var cpClock = $('#cpClock'), clockPlus = $('#clockPlus'), clockReset = $('#clockReset'), clockEcho = $('#clockEcho'), fcEls = [$('#fcH1'), $('#fcH2'), $('#fcM1'), $('#fcM2')], clockMin = 624;
  function clockPaint(flip) {
    var hh = Math.floor(clockMin / 60) % 24, mm = clockMin % 60;
    var dig = [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10];
    dig.forEach(function (d, i) {
      var el = fcEls[i];
      if (el.textContent === String(d)) return;
      el.textContent = String(d);
      if (flip) { var card = el.parentNode; card.classList.remove('is-flip'); void card.offsetWidth; card.classList.add('is-flip'); }
    });
    clockEcho.textContent = '当前 ' + pad2(hh) + ':' + pad2(mm);
    cpClock.setAttribute('aria-label', '翻页时钟 ' + pad2(hh) + ':' + pad2(mm));
  }
  function clockAdd(n) { clockMin = (clockMin + n + 1440) % 1440; clockPaint(true); }
  clockPlus.addEventListener('click', function () { clockAdd(1); });
  clockReset.addEventListener('click', function () { clockMin = 624; clockPaint(true); });
  cpClock.addEventListener('keydown', function (e) { if (e.key === 'ArrowUp') { e.preventDefault(); clockAdd(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); clockAdd(-1); } });
  clockPaint(false);

  var cpSwipe = $('#cpSwipe'), swipeRow = $('#swipeRow'), swipeDel = $('#swipeDel'), swipeEcho = $('#swipeEcho'), sw = { x: 0, open: false, drag: false, base: 0, sx: 0 };
  function swPaint(say, msg) { swipeRow.style.transform = 'translateX(' + sw.x + 'px)'; if (say) swipeEcho.textContent = msg || (sw.open ? '已打开 · 点「删除」移除这条' : '关闭 · 左滑或按 ← 露出删除'); }
  function swSnap(open, msg) { sw.open = open; sw.x = open ? -84 : 0; swPaint(true, msg); }
  swipeRow.addEventListener('pointerdown', function (e) { sw.drag = true; sw.sx = e.clientX; sw.base = sw.x; swipeRow.classList.add('is-drag'); try { swipeRow.setPointerCapture(e.pointerId); } catch (err) {} });
  swipeRow.addEventListener('pointermove', function (e) { if (!sw.drag) return; sw.x = Math.max(-84, Math.min(0, sw.base + (e.clientX - sw.sx))); swPaint(false); });
  function swUp() { if (!sw.drag) return; sw.drag = false; swipeRow.classList.remove('is-drag'); swSnap(sw.x < -42); }
  swipeRow.addEventListener('pointerup', swUp); swipeRow.addEventListener('pointercancel', swUp);
  swipeRow.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); swSnap(true); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); swSnap(false); }
    else if (e.key === 'Delete') { e.preventDefault(); swipeDel.click(); }
  });
  swipeDel.addEventListener('click', function () { cpSwipe.hidden = true; swipeEcho.textContent = '已删除「整理本周复盘」· 这条记录已移走'; showToast('已删除「整理本周复盘」', 'warn'); });

  var cpSort = $('#cpSort'), sortEcho = $('#sortEcho');
  function sortSync() {
    var its = $$('.cp-sort__it', cpSort);
    its.forEach(function (it, i) { $('i', it).textContent = String(i + 1); });
    sortEcho.textContent = '顺序：' + its.map(function (it) { return it.dataset.id; }).join(' → ');
  }
  $$('.cp-sort__it', cpSort).forEach(function (it) {
    var drag = false, y0 = 0, lastDy = 0;
    it.addEventListener('pointerdown', function (e) { drag = true; y0 = e.clientY; lastDy = 0; it.classList.add('is-drag'); try { it.setPointerCapture(e.pointerId); } catch (err) {} });
    it.addEventListener('pointermove', function (e) { if (!drag) return; lastDy = e.clientY - y0; it.style.transform = 'translateY(' + lastDy + 'px)'; });
    function drop() {
      if (!drag) return; drag = false; it.classList.remove('is-drag'); it.style.transform = '';
      var its = $$('.cp-sort__it', cpSort), idx = its.indexOf(it), rowH = it.offsetHeight + 6;
      var target = Math.max(0, Math.min(its.length - 1, idx + Math.round(lastDy / rowH)));
      if (target !== idx) { if (target > idx) cpSort.insertBefore(it, its[target].nextSibling); else cpSort.insertBefore(it, its[target]); }
      sortSync();
      try { it.focus({ preventScroll: true }); } catch (err2) {}
    }
    it.addEventListener('pointerup', drop); it.addEventListener('pointercancel', drop);
    it.addEventListener('keydown', function (e) {
      var its = $$('.cp-sort__it', cpSort), idx = its.indexOf(it);
      if (e.key === 'ArrowUp' && idx > 0) { e.preventDefault(); cpSort.insertBefore(it, its[idx - 1]); sortSync(); it.focus(); }
      else if (e.key === 'ArrowDown' && idx < its.length - 1) { e.preventDefault(); cpSort.insertBefore(it, its[idx + 2] || null); sortSync(); it.focus(); }
    });
  });

  var radarOut = $('#radarOut'), radarPts = $$('#cpRadar .cp-radar__pts circle'), RADAR_SUM = '总分 366 · 专注 86 最高';
  radarPts.forEach(function (c) {
    c.addEventListener('pointerenter', function () { radarOut.textContent = c.dataset.v; });
    c.addEventListener('focus', function () { radarOut.textContent = c.dataset.v; });
    c.addEventListener('pointerleave', function () { radarOut.textContent = RADAR_SUM; });
    c.addEventListener('blur', function () { radarOut.textContent = RADAR_SUM; });
  });

  var cpThermo = $('#cpThermo'), thermoVal = $('#thermoVal'), thermoEcho = $('#thermoEcho'), temp = 24, thDrag = false;
  function thermoSet(t) {
    t = Math.max(16, Math.min(30, Math.round(t))); temp = t;
    cpThermo.style.setProperty('--p', ((t - 16) / 14 * 100).toFixed(1));
    thermoVal.textContent = t + '°';
    var lv = t > 28 ? 'hot' : (t < 19 ? 'cold' : 'ok');
    cpThermo.dataset.level = lv;
    cpThermo.setAttribute('aria-valuenow', String(t)); cpThermo.setAttribute('aria-valuetext', t + ' 摄氏度');
    thermoEcho.textContent = '室温 ' + t + '°C · ' + (lv === 'hot' ? '偏热，开窗或调低空调' : lv === 'cold' ? '偏凉，加件外套' : '舒适');
  }
  function thermoFromY(clientY) { var r = $('.cp-thermo__tube', cpThermo).getBoundingClientRect(); thermoSet(16 + ((r.bottom - clientY) / r.height) * 14); }
  cpThermo.addEventListener('pointerdown', function (e) { thDrag = true; try { cpThermo.setPointerCapture(e.pointerId); } catch (err) {} thermoFromY(e.clientY); });
  cpThermo.addEventListener('pointermove', function (e) { if (thDrag) thermoFromY(e.clientY); });
  cpThermo.addEventListener('pointerup', function () { thDrag = false; });
  cpThermo.addEventListener('pointercancel', function () { thDrag = false; });
  cpThermo.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); thermoSet(temp + 1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); thermoSet(temp - 1); }
    else if (e.key === 'Home') { e.preventDefault(); thermoSet(16); }
    else if (e.key === 'End') { e.preventDefault(); thermoSet(30); }
  });
  thermoSet(24);

  var cpMarquee = $('#cpMarquee'), marqueeBtn = $('#marqueeBtn'), marqueeEcho = $('#marqueeEcho');
  marqueeBtn.addEventListener('click', function () {
    var paused = cpMarquee.dataset.paused !== 'true'; cpMarquee.dataset.paused = paused ? 'true' : 'false';
    marqueeBtn.setAttribute('aria-pressed', paused ? 'true' : 'false'); marqueeBtn.textContent = paused ? '继续' : '暂停';
    marqueeEcho.textContent = paused ? '已暂停 · 文字停在原地' : '正在滚动';
  });

  var cpScan = $('#cpScan'), scanBtn = $('#scanBtn'), scanFill = $('#scanFill'), scanEcho = $('#scanEcho'), scanRun = true;
  scanBtn.addEventListener('click', function () {
    scanRun = !scanRun; cpScan.dataset.run = scanRun ? 'true' : 'false';
    scanBtn.setAttribute('aria-pressed', scanRun ? 'false' : 'true'); scanBtn.textContent = scanRun ? '暂停' : '继续';
    scanEcho.textContent = scanRun ? '扫描中… 把二维码放进框里' : '已暂停 · 扫描线停住';
  });
  scanFill.addEventListener('click', function () { scanEcho.textContent = '已识别：FOCUS-2026-1222 · 专注任务「整理本周复盘」'; showToast('已识别二维码', 'ok'); });

  /* ---------- 补全件的点外关闭 / Esc 分层，挂在 cpOutside / cpEscape 最前 ---------- */
  function packOutside(e) {
    var t = e.target;
    if (casOpen && !t.closest('#casBox')) casSetOpen(false);
    if (tpOpen && !t.closest('#tpBox')) tpSetOpen(false);
    if (tnMoreCtl && tnMoreCtl.isOpen() && !t.closest('#tnMore') && !t.closest('#tnMoreBtn')) tnMoreCtl.close(false);
    if (!hovCard.hidden && !t.closest('#cpHov')) hovHide();
    if (!cpCtx.hidden && !t.closest('#cpCtx') && !t.closest('#cpCtxArea')) ctxClose(true);
  }
  function packEscape() {
    if (casOpen) { casSetOpen(false); return true; }
    if (tpOpen) { tpSetOpen(false); return true; }
    if (tnMoreCtl && tnMoreCtl.isOpen()) { tnMoreCtl.close(true); return true; }
    if (!hovCard.hidden) { hovHide(); hovBtn.focus(); return true; }
    if (!cpCtx.hidden) { ctxClose(true); ctxEcho.textContent = '已收起 · Esc'; cpCtxArea.focus(); return true; }
    return false;
  }

  /* ---------- 屏外暂停循环动画：离屏卡片里的转圈 / 闪烁 / 跑马灯 / 扫描线不再驱动整页重绘 ---------- */
  (function () {
    var main = $('#cpMain');
    if (!main || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { en.target.classList.toggle('cp-offscreen', !en.isIntersecting); });
    }, { root: main, rootMargin: '140px 0px' });
    $$('.cp-card').forEach(function (c) { io.observe(c); });
  })();

  syncTone();
})();
