/*!
 * liquid-glass-optics.js v1.0.0
 * 液态玻璃实时背景折射渲染器 · 用于 Chromium / Electron / Android WebView
 *
 * 做法：
 *   1. 解析圆角矩形 SDF，得到每条边与圆角处的向外法线；
 *   2. 只取 8–28px 的曲面边带，按 u^2.2 衰减写出位移贴图（R = X 位移，G = Y 位移）；
 *   3. 把贴图作为 feImage 喂给 feDisplacementMap，Chromium 允许该滤镜直接用于 backdrop-filter: url(#id)；
 *   4. 可选把 R/G/B 三通道按略不同的比例位移，得到克制的边缘色散。
 *
 * 思路参考 StyleKit Liquid Glass 规范（stylekit.top/zh/styles/liquid-glass）
 * 与 rdev/liquid-glass-react（MIT）。不依赖任何第三方库。
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var uid = 0;
  var instances = new WeakMap();

  var DEFAULTS = {
    band: null,        // 边带宽度 px；null = 自动（控件短边的 26%，夹在 8–24）
    strength: 0.92,    // 折射强度 0–1.5
    dispersion: 0.06,  // 色散比例 0–0.2（红蓝位移差）
    blur: 0.6,         // 滤镜内轻微柔化标准差 px（保持中心清晰）
    saturate: 1.12,    // 透出背景的饱和度补偿
    mode: 'svg'        // 'svg' 真实折射 | 'blur' 磨砂降级
  };

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function detectSupport() {
    if (typeof document === 'undefined' || typeof CSS === 'undefined' || !CSS.supports) return false;
    var ua = navigator.userAgent || '';
    var chromium = /Chrome|Chromium|Edg\//.test(ua) && !/Firefox/.test(ua);
    if (!chromium) return false;
    return CSS.supports('backdrop-filter', 'url(#lg-probe)') || CSS.supports('-webkit-backdrop-filter', 'url(#lg-probe)');
  }

  var SUPPORTED = detectSupport();

  function ensureDefs() {
    var defs = document.getElementById('lg-optics-defs');
    if (!defs) {
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('id', 'lg-optics-defs');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      defs = document.createElementNS(SVG_NS, 'defs');
      svg.appendChild(defs);
      document.body.appendChild(svg);
    }
    return defs;
  }

  function el(tag, attrs) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  /**
   * 生成位移贴图。
   * 返回 { url, scale, width, height, band }，scale 是 feDisplacementMap 的 scale 值。
   * 性能：① 贴图只描述边缘法线（平滑渐变），大控件降为 0.5× 位图，像素与内存少 4 倍；
   *       ② 同尺寸 / 同圆角 / 同边带的贴图共用一份（缓存 dataURL）；
   *       ③ 只算四周 band 宽的一圈，中间平坦区整行跳过。
   */
  var mapCache = new Map();
  var MAP_CACHE_MAX = 96;

  function paintDisplacementMap(w, h, cw, ch, r, b, res) {
    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, cw, ch);
    var img = ctx.getImageData(0, 0, cw, ch);
    var data = img.data;
    var hw = w / 2, hh = h / 2;
    var bandD = b * res;
    var hwD = hw * res, hhD = hh * res, rD = r * res;
    var flatY = hhD - rD - bandD;          /* |py| 小于它：整行都在平坦区，不位移 */
    var i = 0;

    for (var y = 0; y < ch; y++) {
      var py = y + 0.5 - hhD;
      var apy = Math.abs(py);
      if (apy <= flatY) { i += cw * 4; continue; }
      var qy = apy - (hhD - rD);
      var sy = py < 0 ? -1 : 1;
      for (var x = 0; x < cw; x++, i += 4) {
        var px = x + 0.5 - hwD;
        var apx = Math.abs(px);
        var qx = apx - (hwD - rD);
        var ax = qx > 0 ? qx : 0;
        var ay = qy > 0 ? qy : 0;
        var sd;
        var nx = 0, ny = 0;
        var len = 0;
        if (ax > 0 && ay > 0) {
          len = Math.sqrt(ax * ax + ay * ay);
          sd = len - rD;
        } else {
          sd = Math.max(qx, qy) - rD;
        }
        // 形状外，或中心平坦区（离边界超过一个边带宽度）：不位移
        if (sd >= 0 || sd <= -bandD) {
          data[i] = 128; data[i + 1] = 128; data[i + 2] = 128; data[i + 3] = 255;
          continue;
        }
        var t = -sd;                       // 距边界向内的深度
        var u = 1 - t / bandD;             // 0 = 边带内缘，1 = 边界
        var f = Math.pow(u, 2.2);          // 曲面轮廓：越靠边偏折越强
        var sx = px < 0 ? -1 : 1;
        if (ax > 0 && ay > 0) {
          nx = sx * ax / len;
          ny = sy * ay / len;
        } else if (qx > qy) {
          nx = sx;
        } else {
          ny = sy;
        }
        // 向心取样：边缘像素回看玻璃内部，保证取样点始终落在 backdrop 范围内。
        // （向外取样会越过元素盒子，Chromium 的 backdrop 只有盒内像素，会得到透明空洞）
        data[i] = Math.round(128 - nx * f * 127);
        data[i + 1] = Math.round(128 - ny * f * 127);
        data[i + 2] = 128;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function buildDisplacementMap(w, h, radius, band, strength) {
    var dpr = clamp(global.devicePixelRatio || 1, 1, 2);
    var b = clamp(band, 2, Math.min(w, h) / 2);
    var r = clamp(radius, 0, Math.min(w, h) / 2);
    // 贴图是平滑法线场，不是像素画：长边超过 260px 的控件用 0.5× 位图，feImage 会拉回原尺寸
    var res = dpr * (Math.max(w, h) >= 260 ? 0.5 : 1);
    var cw = Math.max(1, Math.round(w * res));
    var ch = Math.max(1, Math.round(h * res));
    var key = [Math.round(w), Math.round(h), Math.round(r * 10), Math.round(b * 10), Math.round(res * 100)].join('|');
    var hit = mapCache.get(key);
    if (!hit) {
      hit = { url: paintDisplacementMap(w, h, cw, ch, r, b, res) };
      if (mapCache.size >= MAP_CACHE_MAX) mapCache.delete(mapCache.keys().next().value);
      mapCache.set(key, hit);
    }
    var maxDisp = b * 0.98 * strength * dpr;
    return {
      url: hit.url,
      scale: maxDisp / 0.498,
      width: w,
      height: h,
      band: b
    };
  }

  function readRadius(element) {
    var cs = getComputedStyle(element);
    var raw = cs.borderTopLeftRadius || '0px';
    var first = raw.split(' ')[0];
    var v = parseFloat(first) || 0;
    if (/%$/.test(first)) v = v / 100 * Math.min(element.offsetWidth, element.offsetHeight);
    return v;
  }

  function buildFilter(state) {
    var element = state.el;
    var o = state.opts;
    var w = Math.round(element.offsetWidth);
    var h = Math.round(element.offsetHeight);
    if (!w || !h) return;
    var radius = readRadius(element);
    var band = o.band == null ? clamp(Math.round(Math.min(w, h) * 0.26), 8, 24) : clamp(o.band, 2, Math.min(w, h) / 2);
    var map = buildDisplacementMap(w, h, radius, band, o.strength);

    // 尺寸或参数没变就复用旧滤镜（仍要重新套一次，模式可能刚从 blur 切回 svg）
    var sig = [w, h, radius, band, o.strength, o.dispersion, o.blur, o.saturate].join('|');
    if (state.sig === sig && state.filter) { apply(element, state); return; }
    state.sig = sig;

    if (!state.filter) {
      state.filter = el('filter', {
        id: 'lg-fx-' + (++uid),
        x: '0', y: '0', width: '100%', height: '100%',
        filterUnits: 'objectBoundingBox',
        primitiveUnits: 'userSpaceOnUse',
        'color-interpolation-filters': 'sRGB'
      });
      state.defs.appendChild(state.filter);
    }
    var filter = state.filter;
    while (filter.firstChild) filter.removeChild(filter.firstChild);

    filter.appendChild(el('feImage', {
      result: 'map',
      x: '0', y: '0', width: String(w), height: String(h),
      preserveAspectRatio: 'none',
      href: map.url
    }));

    var S = map.scale;
    var refrOut = 'refr';
    var disp = clamp(o.dispersion, 0, 0.2);
    if (disp > 0.001) {
      var channels = [
        ['R', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1', S * (1 - disp), 'dR'],
        ['G', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1', S, 'dG'],
        ['B', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 0 1', S * (1 + disp), 'dB']
      ];
      channels.forEach(function (c) {
        filter.appendChild(el('feColorMatrix', {
          in: 'SourceGraphic', type: 'matrix', values: c[1], result: 'src' + c[0]
        }));
        filter.appendChild(el('feDisplacementMap', {
          in: 'src' + c[0], in2: 'map', scale: c[2].toFixed(3),
          xChannelSelector: 'R', yChannelSelector: 'G', result: c[3]
        }));
      });
      filter.appendChild(el('feComposite', {
        in: 'dR', in2: 'dG', operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: 'dRG'
      }));
      filter.appendChild(el('feComposite', {
        in: 'dRG', in2: 'dB', operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: refrOut
      }));
    } else {
      filter.appendChild(el('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'map', scale: S.toFixed(3),
        xChannelSelector: 'R', yChannelSelector: 'G', result: refrOut
      }));
    }

    var last = refrOut;
    if (o.blur > 0.01) {
      filter.appendChild(el('feGaussianBlur', { in: last, stdDeviation: String(o.blur), result: 'soft' }));
      last = 'soft';
    }
    if (Math.abs(o.saturate - 1) > 0.001) {
      filter.appendChild(el('feColorMatrix', { in: last, type: 'saturate', values: String(o.saturate), result: 'final' }));
      last = 'final';
    }
    // 显式 feMerge 收尾，保证最后一个节点一定是完整结果
    var merge = el('feMerge', {});
    merge.appendChild(el('feMergeNode', { in: last }));
    filter.appendChild(merge);

    state.mapInfo = { width: w, height: h, band: band, scale: S, radius: radius };
    apply(element, state);
  }

  function apply(element, state) {
    if (!state.filter) return;
    if (state.opts.mode === 'svg' && SUPPORTED) {
      element.style.setProperty('--liquid-refraction-filter', 'url(#' + state.filter.id + ')');
      element.setAttribute('data-liquid-optics', 'svg');
    } else {
      element.removeAttribute('data-liquid-optics');
    }
  }

  function onPointerMove(e) {
    var st = instances.get(e.currentTarget);
    if (!st) return;
    var r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--lg-mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    e.currentTarget.style.setProperty('--lg-my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    e.currentTarget.setAttribute('data-liquid-hover', 'on');
  }
  function onPointerLeave(e) {
    e.currentTarget.removeAttribute('data-liquid-hover');
  }

  function attach(element, options) {
    if (instances.has(element)) {
      return update(element, options || {});
    }
    var state = {
      el: element,
      opts: Object.assign({}, DEFAULTS, options || {}),
      defs: ensureDefs(),
      filter: null,
      sig: '',
      mapInfo: null
    };
    instances.set(element, state);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerleave', onPointerLeave);
    state.ro = new ResizeObserver(function () { buildFilter(state); });
    state.ro.observe(element);
    // 字体加载完毕会改变尺寸
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { buildFilter(state); });
    }
    buildFilter(state);
    return state.api = {
      refresh: function () { state.sig = ''; buildFilter(state); },
      update: function (o) { return update(element, o); },
      destroy: function () { destroy(element); },
      info: function () { return Object.assign({ supported: SUPPORTED, mode: element.getAttribute('data-liquid-optics') || 'blur' }, state.mapInfo || {}); },
      get id() { return state.filter ? state.filter.id : null; }
    };
  }

  function update(element, options) {
    var state = instances.get(element);
    if (!state) return attach(element, options);
    Object.assign(state.opts, options || {});
    if (state.opts.mode === 'svg' && SUPPORTED) {
      buildFilter(state);
    } else {
      apply(element, state);
    }
    return state.api;
  }

  function destroy(element) {
    var state = instances.get(element);
    if (!state) return;
    if (state.ro) state.ro.disconnect();
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerleave', onPointerLeave);
    if (state.filter && state.filter.parentNode) state.filter.parentNode.removeChild(state.filter);
    element.removeAttribute('data-liquid-optics');
    element.style.removeProperty('--liquid-refraction-filter');
    instances.delete(element);
  }

  /** 给页面上所有 .liquid-glass 自动挂载（可用 data-lg-band / data-lg-strength 覆写参数） */
  function mountAll(root) {
    var nodes = (root || document).querySelectorAll('.liquid-glass');
    var out = [];
    Array.prototype.forEach.call(nodes, function (n) {
      if (instances.has(n)) return;
      var opt = {};
      if (n.hasAttribute('data-lg-band')) opt.band = parseFloat(n.getAttribute('data-lg-band'));
      if (n.hasAttribute('data-lg-strength')) opt.strength = parseFloat(n.getAttribute('data-lg-strength'));
      if (n.hasAttribute('data-lg-dispersion')) opt.dispersion = parseFloat(n.getAttribute('data-lg-dispersion'));
      out.push(attach(n, opt));
    });
    return out;
  }

  var LiquidGlass = {
    supported: SUPPORTED,
    defaults: DEFAULTS,
    attach: attach,
    update: update,
    destroy: destroy,
    mountAll: mountAll,
    instance: function (element) { var s = instances.get(element); return s ? s.api : null; },
    _buildMap: buildDisplacementMap
  };

  global.LiquidGlass = LiquidGlass;
})(typeof window !== 'undefined' ? window : this);
