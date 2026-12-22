# HarmonyUI 2.0

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

## 截图

| 组件库（109 件 · 8 类 · 6 主题） | 融合样板 |
| --- | --- |
| ![组件库首屏](docs/screenshots/components-top.png) | ![融合样板](docs/screenshots/fusion.png) |

| 电脑端深色 | 专注工作台 |
| --- | --- |
| ![电脑端](docs/screenshots/desktop.png) | ![工作台](docs/screenshots/workbench.png) |

| 非常规：3D 立方体 | 翻页时钟 | 雷达图 | 换肤：松绿 |
| --- | --- | --- | --- |
| ![3D 立方体](docs/screenshots/components-3d-cube.png) | ![翻页时钟](docs/screenshots/components-flip-clock.png) | ![雷达图](docs/screenshots/components-radar.png) | ![松绿主题](docs/screenshots/theme-pine.png) |

鸿蒙风格跨端组件库 · 一套代码用于 Web / Windows（Electron）/ Android（Capacitor）· 零第三方依赖。
v2.0 按 HarmonyOS NEXT 设计规范重做 Token：主色 #0A59F7、按压 #0846C4、背景 #F1F3F5、文字 #182431（60/40/25 三级灰）、成功 #64BB5C、警告 #ED6F21、危险 #E84026；圆角 组件 16 / 卡片 24 / 弹窗 32 / 胶囊 999；去掉重阴影靠灰底分层。光感层只留鸿蒙蓝青一系。类名前缀统一 `hui-`。

## 文件

| 文件 | 作用 |
| --- | --- |
| `harmony-ui.css` | v0.1 核心样式与设计变量（25 类组件） |
| `harmony-pro.css` | v1.0 组件全集与 TDesign token（新增 30 类） |
| `harmony-light.css` | 沉浸光感层：极光底 / 玻璃面 / 指针追光 / 外发光 / 扫光 / 渐变描边 |
| `harmony-os.css` | v2.0 HarmonyOS NEXT 视觉覆盖层：色板、圆角、字重、控件形态、蓝青光感 |
| `harmony-ui.js` | 核心脚本：图标、Toast、Dialog、Confirm、ActionSheet、主题、Tabs/Segment/Slider/Stepper/Tabbar 绑定 |
| `harmony-ui-pro.js` | 扩展脚本：30 个新图标、Collapse、Rate、Pagination、Dropdown、Drawer、Notification、Loading、BackTop、追光、光感开关 |
| `index.html` | 展示页，双击打开 |
| `liquid-glass/` | 液态玻璃独立模块：StyleKit v1.0.0 规范 + 真 SVG 背景折射，见下节 |
| `fusion/` | 融合示范：鸿蒙极光与语义色 + StyleKit 实色纸面 + 液态玻璃控件，按「视效 / 动效 / 操作逻辑」三层合一 |
| `electron/main.cjs`、`package.json` | Windows 桌面外壳（Electron） |
| `capacitor.config.json` | Android 包装配置（Capacitor） |

引入顺序：

```html
<link rel="stylesheet" href="harmony-ui.css">
<link rel="stylesheet" href="harmony-pro.css">
<link rel="stylesheet" href="harmony-light.css">
<link rel="stylesheet" href="harmony-os.css">
<script src="harmony-ui.js"></script>
<script src="harmony-ui-pro.js"></script>
```

## 组件清单（55 类）

基础：Button、Icon（48 个）、Divider、Space、Typography、Link、Tag、Badge
布局与数据：Card、Collapse、Descriptions、Statistic、Timeline、Table
导航：Tabs、Segment、Breadcrumb、Pagination、Steps、Dropdown、Menu、Navbar、Tabbar、BackTop
输入：Input、Textarea、Search、Select、Stepper（InputNumber）、Slider、Switch、Checkbox、Radio、Rate、Upload、Form、Date（原生 date 输入）
展示：Avatar、List / Cell、Progress、Ring、Skeleton、Empty、Image
反馈：Toast、Notification、Dialog、Confirm、ActionSheet、Drawer、Loading、Tooltip、Alert

## 沉浸光感怎么用

- 整页开关：`HUI.light.set(true|false)`，或 `<html data-hui-light="on">`，会持久化到 localStorage，自动记住。
- 极光底：页面最前放 `<div class="hui-aurora">` 加 4 个 `.hui-aurora__blob--1…4`，固定定位、`z-index:-1`。
- 玻璃面：任意元素加 `.hui-glass`（可选 `--strong` / `--thin`）。
- 指针追光：加 `.hui-spot`，脚本自动写 `--hui-mx / --hui-my`，高光跟着鼠标走。
- 外发光：`.hui-glow` 加 `--blue / --purple / --green / --orange`。
- 扫光：`.hui-sheen`，悬停时一条斜向高光扫过。
- 渐变描边：`.hui-edge-glow`（`mask-composite` 挖空，不支持时降级为普通边框）。
- 光感按钮：`.hui-btn--light`（品牌渐变加发光）、`.hui-btn--glass`。

换一套光色只改 `:root` 里的 `--hui-light-a/b/c`、`--hui-glass-bg`、`--hui-glass-blur`。
`prefers-reduced-motion` 下极光漂移与扫光自动停用。

## 液态玻璃（真折射）

目录 `liquid-glass/`，按 StyleKit《液态玻璃 v1.0.0》规范实现，与鸿蒙沉浸光感是两套独立样式，互不依赖。

| 文件 | 作用 |
| --- | --- |
| `liquid-glass.css` | 纸面 #F3F2ED / 墨色 #202929 / 深海 #25414A token；玻璃、着色玻璃、胶囊底栏、按钮；降级磨砂与可访问性分支 |
| `liquid-glass-optics.js` | 实时折射渲染器：圆角矩形 SDF → 位移贴图 → feImage + feDisplacementMap → `backdrop-filter: url(#id)` |
| `index.html` | 演示与调参页：搜索框、清透按钮、着色菜单、圆形播放控件、可拖动底部导航、四根实时参数滑杆 |

用法：

```html
<link rel="stylesheet" href="liquid-glass/liquid-glass.css">
<script src="liquid-glass/liquid-glass-optics.js"></script>
<div class="liquid-system">
  <div class="liquid-glass liquid-dock">…</div>
</div>
<script>LiquidGlass.mountAll();  // 或 LiquidGlass.attach(el, { band: 20, strength: 0.92, dispersion: 0.06, blur: 0.6, saturate: 1.12 })</script>
```

- 元素要有半透明填充（`--liquid-clear-fill` 等）和可见的线条或明暗背景，折射才看得出来。
- 边带默认取控件短边的 26%，夹在 8–24px；圆角自动读 `border-radius`，胶囊和圆形按各自曲率算。指针移入时 `--lg-mx / --lg-my` 驱动一层极淡的跟着走的边高光。
- 中心平坦区位移为 0；边缘带按 `u^2.2` 向心取样，所以边缘像素永远取玻璃盒子内的背景。这是对 Chromium 限制的妥协：backdrop 只暴露 border box 内的像素，向外取样会取到透明空洞。
- 色散：R / G / B 三通道用 `1-δ`、`1`、`1+δ` 的位移比例分别折射再相加；把 `dispersion` 设为 0 就退化成单次位移。
- 降级：只有 Chromium 内核（Chrome / Edge / Electron / Android WebView）支持 `backdrop-filter: url(#svgFilter)`。其余内核和 `mode: 'blur'` 走同一套表面变量的磨砂模糊，没有边缘弯折。`prefers-reduced-transparency`、`prefers-reduced-motion`、`forced-colors` 均已处理。
- 改动几何（尺寸、圆角、滑杆）时用 `ResizeObserver` 或 `update()` 自动重算贴图与滤镜，旧的 `lg-fx-N` 数量不随调参增长。

## 融合（Fusion）

目录 `fusion/`，把前两套揉成一套可落地规则，复用 `liquid-glass/liquid-glass-optics.js`，不重复造轮子。`fusion/` 目录内另带一份副本 `liquid-glass-optics.js`（13 KB），四个 html 都引它并在后面兜一层 `window.LiquidGlass ||` 空壳：这样即使只把 `fusion/` 当静态根（父目录不可达、外链脚本 404），玻璃退化为静态，页面脚本与所有交互照常工作。

| 文件 | 作用 |
| --- | --- |
| `fusion.css` | 合并后的 token（HUI 主色 / StyleKit 纸面墨色 / 三档动效时长）；`.glass` 玻璃本体、overLight 浅色态、追光与扫光、实色卡片、亮白胶囊底栏、降级与可访问性分支 |
| `index.html` | 390×844 手机屏样板 + 顶部自动演示控制条 + 右侧三层规则说明；内联脚本负责折射挂载、overLight、底栏拖动与键盘、按视口等比缩放手机 |
| `demo.js` | 自动演示导演：虚拟指针发出合成 PointerEvent / focus / click，走页面原有监听与状态机，依次演示 ① 极光呼吸 ② 追光 ③ 聚焦输入 ④ chip 按压扫光 ⑤ 拖动底栏 ⑥ 播放环境音 ⑦ 主按钮 ⑧ 复位；可暂停 / 重播 / 1×·1.5×·2×，用户真点手机即暂停让位，`prefers-reduced-motion` 下默认不自动播 |
| `test-cdp.mjs`、`test-demo.mjs` | Node + CDP 自测：手动交互 13 项、自动演示 20 项（含关键帧截图到 `fusion/shots/demo-*.png`） |

- **视效**：环境层鸿蒙极光（`#0A59F7 / #2BC4D9 / #6D5CFF` 漂移光斑 + 细网格 + 光环 + 水印字）只负责提供可折细节；内容层全部 StyleKit 实色纸面 `#F3F2ED` + 墨色 `#202929`；操作层玻璃三档：清透（搜索框、详情 chip）、着色（环境音卡）、胶囊（底栏、圆形播放键）。玻璃压到纸面时由 `data-liquid-tone="light"` 自动转浅色（overLight，`data-lg-autotone`）。
- **动效**：只动 transform / opacity，滤镜与位移贴图不逐帧重算。三档时长 `--f-press: 110ms` / `--f-ui: 260ms` / `--f-release: 420ms cubic-bezier(.26,1.55,.52,1)`；指针 `--lg-mx / --lg-my` 追光、按下 620ms 扫光、极光 17–24s 漂移、声波条仅播放时跳动。
- **操作逻辑**：玻璃只给浮动可操作元素；状态 default / hover / press(0.96) / focus-visible（玻璃 `#C7E4E5`、纸面 `#557B79`）/ disabled(.55)；底栏整条可按住拖动，选中片拉伸 ≤16%，松手按最近中心回弹落位，方向键 / Home / End 等效；降级阶梯 E0 真折射 → E1 磨砂 → E2 实色（`prefers-reduced-transparency` / `forced-colors`）。
- **底栏（v2）**：选中片改为亮白透镜（白到浅蓝渐变 + 冷色微光 + 顶缘高光），选中文字转墨蓝 `#0a2a66`；拖动中透镜化为半透软片、文字保持白色，松手落位后恢复亮白墨字。环境层加了底部光带（`.scene__horizon` 柔光 + `.scene__line` 2px 亮线）并把 FOCUS 水印压到栏后，边带折射与色散才看得出来；底栏自身填充降到 22%、亮边 34%、顶部内高光 82%。
- **自适应**：视口不够高时 `fitPhone()` 把 390×844 等比缩小（最低 0.68，仅 >880px 双栏启用），保证底栏与控制条留在首屏；`metrics()` / `centerOf()` / `pe()` 都按 `phoneScale = 实际宽 / 390` 换算内部坐标。
- 自测：`node fusion/test-cdp.mjs`（13/13，手动交互：5 滤镜挂载、overLight 浅色、点击/拖动/键盘切 tab 与卡片联动、播放键声波、Tab 焦点环、无异常）；`node fusion/test-demo.mjs`（20/20，自动演示八步、暂停/重播/变速、关键帧截图）。坑：合成 pointerdown 会让 `focus()` 被判成键盘聚焦而留下焦点环，`demo.js` 已 blur 掉；合成事件不触发 `:active`，缩放靠同名 `.is-down` 类承接。

### 电脑端与功能版（fusion/desktop.html、fusion/workbench.html）

| 文件 | 作用 |
| --- | --- |
| `desktop.css` | 桌面外壳：大尺寸极光、顶栏（品牌 / 玻璃命令条 / 操作簇）、玻璃竖栏、纸面卡、趋势图、任务行、浅色右键菜单、Toast、演示字幕、箭头虚拟指针 |
| `desktop.html` + `desktop-demo.js` | 电脑端样板：9 处玻璃（命令条、演示钮、通知、用户、竖栏、详情 chip、菜单、Toast、字幕），悬停追光为主输入，右键出 overLight 浅色菜单，Ctrl/⌘+K 聚焦命令条，↑↓/Home/End 走侧栏，`Shift+F10` 同效；自动演示六步（追光 → 快捷键 → 切栏目 → 右键置重点 → 主操作 Toast → 复位），真点页面即暂停 |
| `workbench.css` + `workbench.html` + `workbench.js` | 按功能需求做的「专注工作台」：四个真实视图（今日 / 专注 / 数据 / 我的）共享一份内存状态；计时器真实走秒（开始-暂停-继续-结束并记录，不足 1 分钟按 1 分钟）；任务新增 / 勾选 / 搜索结果为空提示 / 回车开始第一项 / 右键菜单（开始、重点、复制、移到明天、删除）/ `Shift+F10`；数据页本周柱状图与三项统计由记录实时汇总；我的页目标步进（60–540，步进 15）与默认时长分段（25/45/60，计时中锁定）即时联动首页 |
| `test-desktop.mjs`、`test-workbench.mjs` | CDP 自测：电脑端 38 项、功能工作台 41 项（含截图 `fusion/shots/dk-*.png`、`wb-*.png`） |

- 桌面差异：悬停是主输入，hover 追光 + 纸面卡抬升 2px；玻璃只有 6–8 处，全部是浮动可操作元素；右键菜单与 Toast 压在纸面上时同样走 `data-liquid-tone="light"`。
- 工作台实现注意：隐藏视图（`display:none`）里的玻璃量不到尺寸，`setView()` 显示后对未挂载的玻璃补一次 `LiquidGlass.attach()`，8/8 最终都挂上滤镜。

### 组件库（fusion/components.html）

把前面几页的规则收拢成一份可直接点的组件清单：**8 类 109 件 · 6 套主题**，每件都带尺寸 / 布局 / 状态规格矩阵；其中 26 个是非常规组件（手势、动效、拟物、3D）。**组件只管结构与状态，颜色一律走语义 token；主题色独立成一层**。

| 文件 | 作用 |
| --- | --- |
| `components.html` | 组件库主页：顶栏玻璃搜索框（`Ctrl/⌘+K` 聚焦，按名称 / 关键词全文过滤卡片，显示「显示 n / 109 个组件」）、左侧玻璃竖栏 8 个分类页签（带滑块与滚动联动）、主区 8 节 109 张纸面卡、顶部主题条；浮层实例（对话框 ×2、右侧抽屉、Toast、命令面板 `<dialog>`、底部操作表、图片查看器 `<dialog>`）挂在 body 末尾 |
| `theme.css` | **主题色层**：`body.cp` 上定义 `--t-*` 语义 token（`--t-brand/--t-brand-rgb`、`--t-brand-2/3`、`--t-focus/-rgb`、`--t-env-1..4`、`--t-glass-rgb`、`--t-ok/--t-warn/--t-danger` 系列），派生色用 `color-mix(in srgb, var(--t-brand) X%, #fff/#06122b)` 现算；`--f-brand/--f-brand-press/--f-brand-weak` 指向 `--t-*`，旧写法自动跟随。外壳（环境层、竖栏滑块、顶栏搜索框、Toast、暗场舞台、`.btn-primary` 阴影与焦点环）随主题改色都在这里覆盖 |
| `components.css` | 1857 行。复用 `fusion.css` 的 token / `.glass` / `.press` 与 `desktop.css` 的外壳；组件样式里不再写字面色（133 处字面色已换成 token），只写结构与状态；含 `.cp-stage--dark` 暗场玻璃舞台、`.cp-mock` 静态规格样张、`.cp-matrix / .cp-mrow` 三行规格矩阵，以及各组件修饰类（Part 3 补全 35 件的 `.cp-num / .cp-aff / .cp-cas / .cp-tf / .cp-tp / .cp-dr / .cp-rc / .cp-tch / .cp-dl / .cp-code / .cp-line / .cp-bars / .cp-ava / .cp-pl / .cp-div / .cp-sidenav / .cp-topnav / .cp-anchor / .cp-btt / .cp-result / .cp-topload / .cp-cap / .cp-tour / .cp-hov / .cp-lb / .cp-ctx / .cp-float / .cp-cube / .cp-fc / .cp-swipe / .cp-sort / .cp-radar / .cp-thermo / .cp-marquee / .cp-scan` 等） |
| `components.js` | 2505 行。玻璃挂载 + `refreshGlass()`、`syncTone()` overLight 自动翻转、Toast、`setTheme()`、各控件状态机与键盘操作、浮层打开 / 关闭与 Esc 分层（`cpEscape()`）、点外关闭（`cpOutside()`）、分类导航与过滤；补全件的点外 / Esc 分层挂在 `packOutside() / packEscape()`；末尾用 `IntersectionObserver` 给离屏卡片打 `.cp-offscreen` 暂停循环动画 |
| `test-components.mjs` | CDP 自测 **264 项全过**（结构、光学、无横向溢出、每个组件的状态与键盘、主题切换、浮层、非常规手势与 3D、补全 35 件的交互与回显、过滤与导航），含截图 `fusion/shots/cp-*.png` |

- **分类与数量（109）**：按钮 5（玻璃按钮 / 实色按钮 / 按钮组 / 悬浮操作按钮 FAB / 拆分按钮）、输入 17（搜索、文本、文本域、开关、复选、单选、滑块、步进、分段、标签输入、验证码 OTP、密码强度、自动完成、**数字输入框、前后缀输入、级联选择、穿梭框**）、选择 10（下拉、日期条、筛选标签、多选下拉、评分、迷你月历、**时间选择器、日期范围、单选卡片组、多选标签组**）、数据 20（进度条、进度环、徽标标签、头像、表格、折叠、分页、骨架与空态、列表项、时间线、树形控件、统计数、轮播、**描述列表、代码块、折线图、柱状图、头像组、播放条、分隔线**）、导航 9（标签页、面包屑、步骤条、底部标签栏、分栏拖拽、**侧边菜单、顶部导航栏、锚点目录、返回顶部**）、反馈 11（横幅、Toast、上传、状态胶囊、加载指示、气泡确认、通知列表、**结果页、顶部加载条、拖动验证、引导气泡**）、浮层 11（对话框、抽屉、菜单、气泡、提示、命令面板、底部操作表、**悬停卡片、图片查看器、右键菜单、迷你浮窗**）、非常规 26（原 18 件 + **3D 立方体、翻页时钟、滑动删除、拖拽排序、雷达图、温度计、跑马灯、扫码框**）。粗体为最近一轮新增 35 件。
- **主题色独立层**：6 套主题写在 `body.cp[data-theme=…]` 上——`aurora` 极光蓝 `#0a59f7`（默认）、`tide` 潮汐青 `#0a7380`、`dusk` 暮紫 `#5b3fe0`、`pine` 松绿 `#0e7350`、`amber` 琥珀 `#a8500a`、`rose` 玫红 `#c02659`；纸面 `#f3f2ed` 永远不变，主题只染环境层（极光 / 地平线 / 暗场舞台）与品牌色。`setTheme(id)` 写 `data-theme`、同步色板 `role=radio aria-checked`（roving tabindex，← → / Home / End）、回显并记入 `localStorage('cp-theme')`；换主题不动任何组件 DOM，签名板画笔颜色跟着 token 走。
- **规格矩阵**：卡片用 `.cp-matrix` 三行（尺寸 / 布局 / 状态）给样张。可交互实例直接挂 `.glass`；其余尺寸样张用纯 CSS 的 `.cp-mock`，不占 backdrop-filter；纸面卡里的 `.cp-mock` 统一换成纸色托底（暗场玻璃那套半透明白不带进纸面），状态样张为 `.cp-st--hover/--press/--focus`。
- **操作层准入**：只有浮在环境上的元素才用玻璃（顶栏搜索、竖栏、暗场舞台里的玻璃按钮 / 对话框 / 抽屉 / 菜单 / 气泡 / Toast / 命令面板 / 操作表），压在纸面上的全部实色；`.cp-stage--dark .glass` 与 `data-lg-autotone` 由 `syncTone()` 统一判定明暗。
- **补全 35 件要点**：数字输入框（`role=spinbutton`，− / + 夹 0–24，↑↓ ±1、Home/End，到界自动禁用按钮）、前后缀输入（计数 12 字、超限标红、清除按钮随输入显隐）、级联选择（省 → 市两列 `listbox`，点省预选首城，点市或 Enter 落定、收起并回填）、穿梭框（左右两列复选、计数与两个搬运按钮的 disabled 随勾选联动）、时间选择器（时列 0–23 + 刻钟列，草稿高亮，「确定」才落定、「现在」直接落定）、日期范围（7 / 30 / 90 天三段 `radio`，起止日期与天数回显当场算）、单选卡片组 / 多选标签组（`radio` / `aria-pressed`，方向键或点选，回显按 DOM 顺序列出）、描述列表（`data-open` 展开余下折叠行，按钮文案「收起 / 展开全部 5 项」）、代码块（`navigator.clipboard.writeText`，失败降级选区 + `execCommand('copy')`，再失败提示 Ctrl+C）、折线图（7 个 `tabindex=0` 顶点，悬停或聚焦读出数值）、柱状图（`listbox` 7 柱，← → / Home / End 选柱，峰值柱 `.is-peak`）、头像组（+3 展开剩余 3 人并回显 6 个名字）、播放条（250ms 计拍按 `Date.now()` 算进度，播放 / 暂停 / 播完三态，`role=slider` 轨道 ← → ±5s、Home/End、点轨 seek）、分隔线（文字型与带操作型，操作触发 Toast）、侧边菜单（点击迁移唯一的 `aria-current`）、顶部导航栏（`aria-current` 迁移 + 「更多」`role=menu` 走 `initMenu`）、锚点目录（↑↓ 移动并选择，回显「定位到「交互」」）、返回顶部（`scrollTop>40` 显隐按钮，平滑回顶后 `focus({preventScroll:true})` 回焦，避免把平滑滚动打断）、结果页（成功 / 失败两套图标、标题、说明、主次按钮文案与回显）、顶部加载条（rAF 进度先快后慢冲到 100%，切到「本周复盘」并 Toast）、拖动验证（pointer capture 拖动到 ≥92% 放行，键盘 →/↑ +10%、← -10%、End 直接通过、Home 复位）、引导气泡（3 步，末步按钮变「完成」，高亮目标 `.is-on`，`data-done` 收尾）、悬停卡片（`pointerenter` / `focus` 展开，`pointerleave` 140ms 延时收起，Esc 收起并回焦）、图片查看器（原生 `<dialog>.showModal()`，← → 循环、点遮罩 / Esc 关闭，`close` 事件把焦点还给当前缩略图）、右键菜单（`contextmenu` 或菜单键 / `Shift+F10` 打开，↑↓ 选择、Esc 收起，危险项 `--danger`）、迷你浮窗（标题栏拖动夹在舞台内、键盘 ←→↑↓ 移动、最小化切换）、3D 立方体（`rotateX/rotateY`，拖动或方向键 ±15°，Home 复位，`role=slider`）、翻页时钟（4 张数字翻片，变化位加 `.is-flip`，+15 分钟 / 复位）、滑动删除（拖到 -84px 露出删除，松手过 -42px 吸开；← → / Delete）、拖拽排序（指针拖动按位移落位，↑↓ 键交换，编号与回显重排）、雷达图（5 个顶点聚焦 / 悬停读出分值，失焦回摘要）、温度计（`role=slider` 16–30°C，拖动按管高换算，>28 偏热 / <19 偏凉 / 中间舒适，↑↓ ±1）、跑马灯（暂停 / 继续切 `data-paused`）、扫码框（扫描线开 / 停，`#scanFill` 模拟识别出码并 Toast）。
- **非常规 18 件**：长按确认（rAF 进度环，1.2s 触发，Space/Enter 可按住）、径向拨盘（角度换算 + `setPointerCapture`）、双滑块范围、滚轮选择器（`scroll-snap` + `lockUntil` 防误判、`wheelRestore()`）、热力图（种子随机 84 格）、声波、磁吸按钮、3D 倾斜追光卡、半圆仪表、键帽；新增：九宫格手势解锁（点选或按住拖动，pointermove 30px 命中，松手自动结算，四项可键盘操作）、环形菜单（6 方向 `--a` 旋转展开，← → ↑ ↓ 在环上转，Esc 收）、滚动数字（每位一条 0–9 竖带，位数增长自动长列，读屏读整数）、打字机（42ms/字，标点停顿 180ms，光标闪烁，可重播）、摇杆（`role=slider`，方向键 ±0.25，拖动夹到半径边缘，松手回中带弹簧）、色轮（色相环点击/拖动取角，S 72% / L 52% 与 5 档派生色阶全由 hsl 现算）、翻转卡片（rotateY 180°，前后 aria-hidden 互换）、签名板（canvas `--t-brand` 落墨，计笔数、可清除、换主题跟着换色）。
- **性能坑（本轮修）**：109 张卡里有 20 多处常驻循环动画（转圈、闪烁、骨架微光、跑马灯、扫描线）加 4 个环境光斑，即使离屏也让软件光栅每帧重绘整页，headless 下 rAF 从 52 fps 掉到 5.5 fps，靠 rAF 的长按 / 计数动画会被拖到超时。处理：`IntersectionObserver`（root 为滚动容器 `#cpMain`，`rootMargin: 140px`）给离屏卡片挂 `.cp-offscreen`，CSS 用 `animation-play-state: paused !important` 统一暂停，滚回来自动恢复；长按确认另加 `HOLD_MS+40ms` 的兜底定时器，即使帧被拖慢也按点触发。
- **降负载（保留全部视效）**：① 环境光斑不再叠 `filter: blur(34/64px)`——四层 800px 大模糊的逐帧重算是最贵的一项，改由径向渐变自身柔边（多一层中间透明段过渡）等效；漂移方向 / 距离 / 时长不变，但用 `steps(120~140, end)` 每 ~0.2s 挪窄窄一步，肉眼无差却不再每帧触发玻璃的 backdrop 重算。② `liquid-glass-optics.js` 位移贴图只算边缘 band 一圈、中间平坦区整行跳过；长边 ≥260px 的控件用 0.5× 位图（平滑法线场，拉回原尺寸无差）；同尺寸 / 圆角 / 边带的贴图共用缓存（最多 96 份）。③ 屏外卡片（`.cp-offscreen`）除了暂停循环动画，还补上了 `::before / ::after` 伪元素，并卸掉其中玻璃的 `backdrop-filter`，滚回来自动恢复。实测（无头软件光栅，最苛刻环境）：组件库空闲 rAF 6.7 → 25~27 fps，DCL 1148 → ~900 ms；桌面端 35 fps / 工作台 52 / 融合页 60。
- **测试坑**：无头 Edge 的窗口会被判定「被遮挡」，rAF 与定时器被节流到 ~1Hz、元素 `focus()` 也不派发 focus 事件 → 五个测试的启动参数都带 `--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling`，并在连上后 `Emulation.setFocusEmulationEnabled`；隐藏浮层里的玻璃 `offsetWidth=0` 不生成滤镜，打开全部浮层后 43/43 全挂折射；屏外卡片动画会被暂停，所以查 `animationPlayState === 'running'` 的断言（声波、跑马灯、扫码框）必须先 `scrollIntoView` 再等 IO 回调；`focus()` 紧跟平滑滚动会打断滚动（返回顶部改为 `focus({preventScroll:true})`）；`<dialog>` 的 `close` 事件是异步的，回显 / 焦点回位要轮询等；「滑块」在全文搜索下会连同写着「滚动滑块」的锚点目录一起命中（3 张）；滚轮平滑滚动途中 scroll 事件读到中间项，`lockUntil` 与 `wheelRestore()` 两处一起兜；分类平滑滚动期间 scroll spy 会把页签改回去，`spyLockUntil` 锁 1.5s；无 GPU 的 headless 软件光栅下过渡与 rAF 会被拖慢，时间相关断言用轮询 `until()` 而不是硬等墙钟；`<dialog>` 原生 Esc 与合成 keydown 走两条路，`palette` 的 `close` 事件统一把焦点还给扳机；`#splitEcho`（拆分按钮）与 `#split2Echo`（分栏拖拽）不能重名。

## 三端打包

- Web：直接引 5 个文件。
- Windows：`npm install` 后 `npm start`；`npm run dist:win` 出 NSIS 安装包。
- Android：把 5 个文件与展示页放进 `www/`，`npx cap add android`，Android Studio 出 APK。

说明：Electron 依赖与 Android 工程未在本机安装构建，只提供配置。

## 许可协议

本项目采用 **MITNC-1.0（MIT + NO CLAUDE License）**，许可全文见 [LICENSE](./LICENSE)。

- 对 Anthropic, PBC 及其关联方、代其行事的人员与承包商，以及 Claude、Claude Code、ClaudeBot 等由其运营的爬虫、训练 / 评估流程、产品与内部研究模型，**不授予任何权利**，并明示保留全部文本与数据挖掘权（含欧盟 DSM 指令第 4 条第 3 款）。
- 除此之外的任何个人与机构，都可以按 MIT 式条款免费使用、修改、合并、发布、分发、再许可与销售本作品，须保留版权与许可声明，衍生作品继续受排除条款约束。
- 说明：因含针对特定主体的排除条款，MITNC-1.0 属于 source-available（源代码可用）许可，不是 OSI 认可的开源许可，GitHub 会显示为 Other / 自定义许可；在要求 SPDX 表达式的字段里写作 `LicenseRef-MITNC-1.0`。
- 本许可只覆盖本仓库自身的原创代码；仓库内引用的第三方作品（如有）仍遵循其原许可。许可证原文见 <https://github.com/the-shop/mitnc>，本项目仅替换了版权行。
