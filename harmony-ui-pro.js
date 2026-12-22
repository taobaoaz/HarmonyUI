/* ============================================================
   HarmonyUI Pro 1.0 — 扩展脚本
   依赖 harmony-ui.js（window.HUI），零第三方依赖
   新增：30 个图标、Collapse、Rate、Pagination、Dropdown、
        Notification、Loading、Drawer、追光、BackTop、光感开关
   ============================================================ */
(function (global) {
  "use strict";
  var HUI = global.HUI;
  if (!HUI) return;

  var EXTRA_ICONS = {
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    location: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    "chevron-down": '<polyline points="6 9 12 15 18 9"/>',
    "chevron-up": '<polyline points="18 15 12 9 6 15"/>',
    file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    "rotate-ccw": '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>'
  };
  for (var k in EXTRA_ICONS) HUI.icons[k] = EXTRA_ICONS[k];

  function closest(el, sel) { return el && el.closest ? el.closest(sel) : null; }

  /* ---------- 全局委托：Dropdown / Collapse / Rate / Pagination / Drawer ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;

    /* Dropdown */
    var trig = closest(t, "[data-hui-dropdown]");
    if (trig) {
      var dd = closest(trig, ".hui-dropdown");
      if (dd) {
        var was = dd.classList.contains("is-open");
        document.querySelectorAll(".hui-dropdown.is-open").forEach(function (d) { d.classList.remove("is-open"); });
        if (!was) dd.classList.add("is-open");
        return;
      }
    }
    var menuItem = closest(t, ".hui-dropdown__item");
    if (menuItem) { var p = closest(menuItem, ".hui-dropdown"); if (p) p.classList.remove("is-open"); return; }
    if (!closest(t, ".hui-dropdown")) document.querySelectorAll(".hui-dropdown.is-open").forEach(function (d) { d.classList.remove("is-open"); });

    /* Collapse */
    var ch = closest(t, ".hui-collapse__header");
    if (ch) { var item = closest(ch, ".hui-collapse__item"); if (item) item.classList.toggle("is-open"); return; }

    /* Rate */
    var r = closest(t, ".hui-rate");
    if (r && !r.classList.contains("hui-rate--readonly")) {
      var it = closest(t, ".hui-rate__item");
      if (it) {
        var items = Array.prototype.slice.call(r.querySelectorAll(".hui-rate__item"));
        var idx = items.indexOf(it) + 1;
        r.setAttribute("data-value", idx);
        items.forEach(function (x, i) { x.classList.toggle("is-on", i < idx); });
        r.dispatchEvent(new CustomEvent("hui-change", { detail: { value: idx } }));
      }
      return;
    }

    /* Pagination */
    var pg = closest(t, ".hui-pager");
    if (pg && !pg.disabled && !pg.classList.contains("hui-pager--more")) {
      var wrap = closest(pg, ".hui-pagination");
      if (wrap && pg.hasAttribute("data-page")) {
        wrap.querySelectorAll(".hui-pager").forEach(function (b) { b.classList.remove("is-active"); });
        pg.classList.add("is-active");
        var cur = wrap.querySelector(".hui-pagination__cur");
        if (cur) cur.textContent = pg.getAttribute("data-page");
        wrap.dispatchEvent(new CustomEvent("hui-change", { detail: { page: pg.getAttribute("data-page") } }));
      }
      return;
    }

    /* Drawer 打开/关闭 */
    var dOpen = closest(t, "[data-hui-drawer]");
    if (dOpen) {
      var sel = dOpen.getAttribute("data-hui-drawer");
      var drawer = sel ? document.querySelector(sel) : null;
      if (drawer) toggleDrawer(drawer, !drawer.classList.contains("is-open"));
      return;
    }
    if (t.classList && t.classList.contains("hui-drawer-mask")) { closeAllDrawers(); return; }
    var dClose = closest(t, "[data-hui-drawer-close]");
    if (dClose) { var dw = closest(dClose, ".hui-drawer"); if (dw) toggleDrawer(dw, false); return; }

    /* Alert 关闭 */
    var ac = closest(t, ".hui-alert__close");
    if (ac) { var al = closest(ac, ".hui-alert"); if (al) al.remove(); return; }
  });

  function toggleDrawer(el, open) {
    var mask = el.previousElementSibling;
    var hasMask = mask && mask.classList.contains("hui-drawer-mask");
    if (open) closeAllDrawers();
    el.classList.toggle("is-open", open);
    if (hasMask) mask.classList.toggle("is-open", open);
    el.setAttribute("aria-hidden", open ? "false" : "true");
  }
  function closeAllDrawers() {
    document.querySelectorAll(".hui-drawer.is-open").forEach(function (d) { d.classList.remove("is-open"); });
    document.querySelectorAll(".hui-drawer-mask.is-open").forEach(function (m) { m.classList.remove("is-open"); });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAllDrawers(); });

  /* ---------- 追光：指针位置写入 CSS 变量 ---------- */
  var spotRaf = null, spotEl = null, spotEv = null;
  document.addEventListener("pointermove", function (e) {
    var el = closest(e.target, ".hui-spot");
    if (!el) return;
    spotEl = el; spotEv = e;
    if (spotRaf) return;
    spotRaf = requestAnimationFrame(function () {
      spotRaf = null;
      if (!spotEl || !spotEv) return;
      var rect = spotEl.getBoundingClientRect();
      spotEl.style.setProperty("--hui-mx", (spotEv.clientX - rect.left) + "px");
      spotEl.style.setProperty("--hui-my", (spotEv.clientY - rect.top) + "px");
    });
  }, { passive: true });

  /* ---------- BackTop ---------- */
  function bindBackTop() {
    var btns = document.querySelectorAll(".hui-backtop");
    if (!btns.length) return;
    function update() {
      var show = (global.scrollY || document.documentElement.scrollTop) > 360;
      btns.forEach(function (b) { b.classList.toggle("is-show", show); });
    }
    global.addEventListener("scroll", update, { passive: true });
    btns.forEach(function (b) {
      if (b.__huiBound) return; b.__huiBound = true;
      b.addEventListener("click", function () { global.scrollTo({ top: 0, behavior: "smooth" }); });
    });
    update();
  }

  /* ---------- Notification ---------- */
  var NOTIFY_ICON = { info: "info", success: "check", warning: "alert", danger: "x" };
  function notify(opts) {
    opts = opts || {};
    var el = document.createElement("div");
    el.className = "hui-notify" + (opts.type ? " hui-notify--" + opts.type : "");
    el.setAttribute("role", "alert");
    el.innerHTML =
      '<span class="hui-notify__icon">' + HUI.icon(opts.icon || NOTIFY_ICON[opts.type] || "bell", 20) + "</span>" +
      '<div style="flex:1;min-width:0"><div class="hui-notify__title"></div>' +
      (opts.desc ? '<div class="hui-notify__desc"></div>' : "") + "</div>" +
      '<button type="button" class="hui-notify__close" aria-label="关闭">×</button>';
    el.querySelector(".hui-notify__title").textContent = opts.title || "通知";
    if (opts.desc) el.querySelector(".hui-notify__desc").textContent = opts.desc;
    var close = function () {
      if (el.__closed) return; el.__closed = true;
      el.classList.add("is-leave");
      setTimeout(function () { el.remove(); }, 220);
    };
    el.querySelector(".hui-notify__close").addEventListener("click", close);
    document.body.appendChild(el);
    if (opts.duration !== 0) setTimeout(close, opts.duration || 3600);
    return el;
  }

  /* ---------- Loading 遮罩 ---------- */
  function loading(text) {
    var mask = document.createElement("div");
    mask.className = "hui-loading-mask";
    mask.innerHTML = '<div class="hui-loading hui-glass" style="padding:16px 22px;border-radius:18px"><span class="hui-spinner"></span><span></span></div>';
    mask.querySelector("span:last-child").textContent = text || "加载中…";
    document.body.appendChild(mask);
    return { close: function () { mask.remove(); } };
  }

  /* ---------- 沉浸光感开关 ---------- */
  var LIGHT_KEY = "hui-light";
  var light = {
    get: function () { try { return localStorage.getItem(LIGHT_KEY) !== "off"; } catch (e) { return true; } },
    set: function (on) {
      if (on) document.documentElement.setAttribute("data-hui-light", "on");
      else document.documentElement.removeAttribute("data-hui-light");
      try { localStorage.setItem(LIGHT_KEY, on ? "on" : "off"); } catch (e) {}
      document.dispatchEvent(new CustomEvent("hui-light", { detail: { on: !!on } }));
    },
    toggle: function () { var on = document.documentElement.getAttribute("data-hui-light") !== "on"; light.set(on); return on; }
  };
  try { if (light.get()) document.documentElement.setAttribute("data-hui-light", "on"); } catch (e) {}

  /* ---------- 兜底初始化 ---------- */
  function boot() { HUI.init(document); bindBackTop(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

  HUI.version = "1.0.0";
  HUI.notify = notify;
  HUI.message = HUI.toast;
  HUI.loading = loading;
  HUI.light = light;
  HUI.drawer = toggleDrawer;
})(typeof window !== "undefined" ? window : this);
