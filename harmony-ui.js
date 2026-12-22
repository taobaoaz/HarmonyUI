/* ============================================================
   HarmonyUI 0.1.0 — 鸿蒙风格跨端组件库脚本
   零依赖。全局对象：window.HUI
   ============================================================ */
(function (global) {
  "use strict";

  var ICONS = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    "chevron-right": '<polyline points="9 18 15 12 9 6"/>',
    "chevron-left": '<polyline points="15 18 9 12 15 6"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
    battery: '<rect x="1" y="6" width="18" height="12" rx="2" ry="2"/><line x1="23" y1="13" x2="23" y2="11"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    "arrow-left": '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'
  };

  function icon(name, size) {
    var p = ICONS[name];
    if (!p) return "";
    var s = size ? ' style="font-size:' + Number(size) + 'px"' : "";
    return '<span class="hui-icon"' + s + ' aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg></span>";
  }

  function mountIcons(root) {
    var list = (root || document).querySelectorAll("[data-hui-icon]");
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.getAttribute("data-hui-icon-done")) continue;
      var name = el.getAttribute("data-hui-icon");
      var size = el.getAttribute("data-hui-size");
      var html = icon(name);
      if (html) {
        if (size) el.style.fontSize = Number(size) + "px";
        el.innerHTML = html.replace(/^<span[^>]*>|<\/span>$/g, "");
        el.setAttribute("data-hui-icon-done", "1");
      }
    }
  }

  /* ---------- Toast ---------- */
  function toast(message, opts) {
    opts = opts || {};
    var el = document.createElement("div");
    el.className = "hui-toast";
    el.setAttribute("role", "status");
    if (opts.icon) el.insertAdjacentHTML("beforeend", icon(opts.icon, opts.iconSize || 30));
    var txt = document.createElement("span");
    txt.textContent = message;
    el.appendChild(txt);
    document.body.appendChild(el);
    var dur = opts.duration == null ? 2000 : opts.duration;
    setTimeout(function () {
      el.classList.add("is-leave");
      setTimeout(function () { el.remove(); }, 220);
    }, dur);
    return el;
  }

  /* ---------- Dialog ---------- */
  function dialog(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      overlay.className = "hui-overlay";
      var box = document.createElement("div");
      box.className = "hui-dialog";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      var h = "";
      if (opts.title) h += '<div class="hui-dialog__title"></div>';
      if (opts.message) h += '<div class="hui-dialog__body"></div>';
      box.innerHTML = h;
      if (opts.title) box.querySelector(".hui-dialog__title").textContent = opts.title;
      if (opts.message) box.querySelector(".hui-dialog__body").textContent = opts.message;
      var actions = document.createElement("div");
      actions.className = "hui-dialog__actions";
      var buttons = opts.buttons && opts.buttons.length ? opts.buttons : [{ text: "确定", value: true, primary: true }];
      buttons.forEach(function (b) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hui-dialog__btn" + (b.danger ? " hui-dialog__btn--danger" : b.primary ? " hui-dialog__btn--primary" : "");
        btn.textContent = b.text;
        btn.addEventListener("click", function () { close(b.value); });
        actions.appendChild(btn);
      });
      box.appendChild(actions);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      var closed = false;
      function close(val) {
        if (closed) return;
        closed = true;
        overlay.remove();
        document.removeEventListener("keydown", onKey);
        resolve(val);
      }
      function onKey(e) { if (e.key === "Escape") close(opts.maskClosable === false ? undefined : null); }
      overlay.addEventListener("click", function (e) { if (e.target === overlay && opts.maskClosable !== false) close(null); });
      document.addEventListener("keydown", onKey);

      if (opts.content) {
        // 自定义内容节点，追加到 body 区域之后、actions 之前
        var c = typeof opts.content === "string" ? null : opts.content;
        if (c) { c.classList.add("hui-dialog__body"); box.insertBefore(c, actions); }
      }
    });
  }

  function confirm(title, message, opts) {
    opts = opts || {};
    return dialog({
      title: title,
      message: message,
      buttons: opts.buttons || [
        { text: opts.cancelText || "取消", value: false },
        { text: opts.okText || "确定", value: true, primary: true }
      ]
    }).then(function (v) { return v === true; });
  }

  function alert(title, message, okText) {
    return dialog({ title: title, message: message, buttons: [{ text: okText || "我知道了", value: true, primary: true }] });
  }

  /* ---------- ActionSheet ---------- */
  function actionSheet(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var sheet = document.createElement("div");
      sheet.className = "hui-sheet";
      var panel = document.createElement("div");
      panel.className = "hui-sheet__panel";
      if (opts.title) {
        var t = document.createElement("div");
        t.className = "hui-sheet__title";
        t.textContent = opts.title;
        panel.appendChild(t);
      }
      (opts.items || []).forEach(function (it) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "hui-sheet__item" + (it.danger ? " hui-sheet__item--danger" : "");
        b.textContent = it.text;
        b.addEventListener("click", function () { close(it.value); });
        panel.appendChild(b);
      });
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "hui-sheet__item hui-sheet__cancel";
      cancel.textContent = opts.cancelText || "取消";
      cancel.addEventListener("click", function () { close(null); });
      panel.appendChild(cancel);
      sheet.appendChild(panel);
      document.body.appendChild(sheet);

      var closed = false;
      function close(val) {
        if (closed) return;
        closed = true; sheet.remove(); resolve(val);
      }
      sheet.addEventListener("click", function (e) { if (e.target === sheet) close(null); });
    });
  }

  /* ---------- 自动交互初始化 ---------- */
  function bindTabs(root) {
    (root || document).querySelectorAll(".hui-tab[data-hui-tab]").forEach(function (tab) {
      if (tab.__huiBound) return; tab.__huiBound = true;
      tab.addEventListener("click", function () {
        var sel = tab.getAttribute("data-hui-tab");
        var wrap = tab.closest(".hui-tabs");
        if (!wrap) return;
        var group = wrap.getAttribute("data-hui-tabs");
        wrap.querySelectorAll(".hui-tab").forEach(function (t) { t.classList.toggle("is-active", t === tab); });
        if (group) {
          document.querySelectorAll('.hui-tab-panel[data-hui-panel="' + group + '"]').forEach(function (p) {
            p.classList.toggle("is-active", p.id === sel.replace(/^#/, ""));
          });
        } else {
          document.querySelectorAll(sel).forEach(function (p) { p.classList.add("is-active"); });
        }
      });
    });
  }

  function bindSegment(root) {
    (root || document).querySelectorAll(".hui-segment").forEach(function (seg) {
      if (seg.__huiBound) return; seg.__huiBound = true;
      seg.addEventListener("click", function (e) {
        var item = e.target.closest(".hui-segment__item");
        if (!item || !seg.contains(item)) return;
        seg.querySelectorAll(".hui-segment__item").forEach(function (i) { i.classList.remove("is-active"); });
        item.classList.add("is-active");
        var ev = new CustomEvent("hui-change", { detail: { value: item.getAttribute("data-value") } });
        seg.dispatchEvent(ev);
      });
    });
  }

  function bindSliders(root) {
    (root || document).querySelectorAll("input.hui-slider").forEach(function (s) {
      if (s.__huiBound) return; s.__huiBound = true;
      var update = function () {
        var min = Number(s.min || 0), max = Number(s.max || 100), v = Number(s.value);
        s.style.setProperty("--val", ((v - min) / (max - min)) * 100 + "%");
      };
      s.addEventListener("input", update); update();
    });
  }

  function bindStepper(root) {
    (root || document).querySelectorAll(".hui-stepper").forEach(function (st) {
      if (st.__huiBound) return; st.__huiBound = true;
      var num = st.querySelector(".hui-stepper__num");
      if (!num) return;
      function render() {
        var min = st.hasAttribute("data-min") ? Number(st.getAttribute("data-min")) : 0;
        var max = st.hasAttribute("data-max") ? Number(st.getAttribute("data-max")) : Infinity;
        var v = Number(num.textContent) || 0;
        num.textContent = v;
        var btns = st.querySelectorAll("button");
        btns.forEach(function (b) {
          var step = Number(b.getAttribute("data-hui-step"));
          b.disabled = (step < 0 && v <= min) || (step > 0 && v >= max);
        });
      }
      st.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-hui-step]");
        if (!b || b.disabled) return;
        var min = st.hasAttribute("data-min") ? Number(st.getAttribute("data-min")) : 0;
        var max = st.hasAttribute("data-max") ? Number(st.getAttribute("data-max")) : Infinity;
        var v = Number(num.textContent) || 0;
        v = Math.min(max, Math.max(min, v + Number(b.getAttribute("data-hui-step"))));
        num.textContent = v; render();
        st.dispatchEvent(new CustomEvent("hui-change", { detail: { value: v } }));
      });
      render();
    });
  }

  function bindTabbar(root) {
    (root || document).querySelectorAll(".hui-tabbar").forEach(function (bar) {
      if (bar.__huiBound) return; bar.__huiBound = true;
      bar.addEventListener("click", function (e) {
        var it = e.target.closest(".hui-tabbar__item");
        if (!it || !bar.contains(it)) return;
        bar.querySelectorAll(".hui-tabbar__item").forEach(function (i) { i.classList.remove("is-active"); });
        it.classList.add("is-active");
      });
    });
  }

  function init(root) {
    root = root || document;
    mountIcons(root); bindTabs(root); bindSegment(root); bindSliders(root); bindStepper(root); bindTabbar(root);
  }

  /* ---------- 主题 ---------- */
  var THEME_KEY = "hui-theme";
  var theme = {
    get: function () {
      try { return localStorage.getItem(THEME_KEY) || "auto"; } catch (e) { return "auto"; }
    },
    set: function (mode) {
      if (mode === "dark") document.documentElement.setAttribute("data-theme", "dark");
      else if (mode === "light") document.documentElement.setAttribute("data-theme", "light");
      else document.documentElement.removeAttribute("data-theme");
      try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
      document.dispatchEvent(new CustomEvent("hui-theme", { detail: { mode: mode } }));
    },
    toggle: function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      theme.set(cur); return cur;
    }
  };

  // 首次进入按保存值应用（auto 跟随系统）
  try {
    if (theme.get() === "dark") document.documentElement.setAttribute("data-theme", "dark");
    if (theme.get() === "light") document.documentElement.setAttribute("data-theme", "light");
  } catch (e) {}

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(); });
  else init();

  global.HUI = {
    version: "0.1.0",
    icons: ICONS,
    icon: icon,
    init: init,
    toast: toast,
    dialog: dialog,
    confirm: confirm,
    alert: alert,
    actionSheet: actionSheet,
    theme: theme
  };
})(typeof window !== "undefined" ? window : this);
