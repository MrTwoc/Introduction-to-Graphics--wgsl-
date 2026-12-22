# 项目长期记忆（精简版，2026-12-13 整理）

## 课程结构（现况，章节编号保持 1–30 不变，勿重排）
- 📖开篇 preface ｜ 🟢基础 1-4 ｜ 🔵3D基础 5-7 ｜ 🟣进阶工具 8-10 ｜ 🟠体素世界 11-14 ｜ 🔴光照与优化 15-17 ｜ ⚪终极实战 18-19(+19-pro) ｜ 🟡WGSL深入 20-25 ｜ **🩵WESL工程化专题 W1-W6** ｜ 🟤进阶优化 26-29 ｜ 🔮图形学进阶 30
- **W1–W6 专题轨（2026-12-13 落地）**：插在第 25 章之后、第 26 章之前，**不占 1–30 章号**；nav-config 的 `id: chW<n>` / `num: "W<n>"` / `file: chapterW<n>.html`；nav.js 对非数字开头 num 不加「第X章」前缀。
  W1 模块系统深潜 / W2 条件翻译进阶 / W3 宿主注入 / W4 可见性 / W5 工程化落地 / W6 综合实战（voxel_wgsl 包 + 四维量规）。
  ⚠️ W3–W6 **页面内无法演示**（需真实 linker 与构建链），动手环节给最小可运行示例；W1/W2 复用第 8 章的 mini-linker。
- 若需扩充 WESL：第8章保留基础三特性，专题讲完整六项。**不要重排章节**（重命名约27个文件 + 30份侧边栏导航副本 + 全文交叉引用，风险收益失衡）。
- 设计原则：零基础、多角度类比（《我的世界》贯穿）、逐行注释、动手练习、常见卡壳点。仅桌面端优化，无需移动端。

## 课程体量口径（`content-stats.js` 唯一口径，分两组勿混算）
44 页 = 正文 38（前言+1-30+19-pro+**W1-W6**）+ 附录 6；全站 2,404,876 字节（2.29 MB）；正文汉字 228,655（讲解 167,497）+ 附录 48,521（2026-12-22 实测）。
附录：`learning-paths` `knowledge-map` `project-spine` `debug-cookbook` `cheat-sheet` `glossary`（登记在 `nav-config.js` 的 appendix 阶段）。

## 新增页面流程
`node .workbuddy/new-page.js <输出> "<标题>" <正文片段>` → 在 `js/nav-config.js` 加一条 → `npm run check`。不要手抄 head/侧边栏/脚本引用。
⚠️ **新增 `chapterW<n>.html` 必须同时改 3 个脚本的文件匹配正则**，否则新页静默逃过校验/统计（2026-12-13 已改好）：
`extract-code.js`（代码抽取）、`nav-audit.js`（未登记检查）、`content-stats.js`（体量口径）—— 正则由 `chapter\d+` 扩为 `chapter(\d+|W\d+)`，排序给 W 系列 rank 100+（避免与 chapter01 混排）。

## 回归入口
- `npm run check` = `.workbuddy/check-all.js`：导航/链接/标签配平/代码块/WGSL编译/可访问性/章节自测/迷你链接器 + 体量报告
- `npm run check:full`：再加 7 个 WebGPU 演示像素验证 + 样式指纹
- 判据（2026-12-13 实测）：0 孤儿页、0 断链、标签 46/46、683 `<pre>` 完整、685 代码块→141 可编译**真错误 0**（81 豁免需理由）、ARIA 44/44；**2026-12-22 起 check 还包含 `quiz-check.js`（37 页自测双向判分）与 `ml-test.js`（14 条断言）**
- `check-all.js` 用进程内 require 而非 spawn：本机 spawn/spawnSync 一律 EBUSY。Node 22 `process.exitCode` 不可 redefine，跑前清零跑后读。
- ⚠️ `wgsl-runner` 读的是 `code-inventory.json`：**改完代码块必须先重跑 `extract-code.js` 再跑 runner**，否则改动静默不生效。

## 验证工具（`.workbuddy/`，均可复用）
`nav-audit` 页⇄导航 ｜ `link-check` 断链 ｜ `tag-balance` 标签配平 ｜ `verify-pre` `<pre>`显示比对 ｜ `extract-code` 代码抽取 ｜ `wgsl-runner` SwiftShader 真编译 ｜ `wgsl-verdict` 豁免判定 ｜ `a11y-check` ARIA ｜ `quiz-check` 自测双向判分（无参跑全部 37 页）｜ `ml-test` 迷你链接器断言 ｜ `demo-check` canvas像素 ｜ `style-fingerprint` 样式快照 ｜ `content-stats` 体量 ｜ `new-page` 骨架生成 ｜ `wesl-verify.mjs` 官方 wesl linker 复核（可选，需临时 `npm i --no-save --no-package-lock wesl@0.7.31`）
- 浏览器统一参数：`--headless=new --enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --allow-file-access-from-files`；**必须真实时间等待**，`--virtual-time-budget` 下 WebGPU 不 resolve。
- `pg-cdp-check.js` / `pg-all-presets.html`：Shader Playground 预设回归；`ml-test.js`(14断言) / `ml-cdp-check.js`：mini-linker 自测与端到端。

## 组件
- **Shader Playground**：`js/shader-playground.js` + `styles/playground.css`，`<div class="pg-container" data-pg="预设名">` 自动挂载。6 预设：20 type-system / 21 vertex-interpolation / 22 fragment-sampling / 23 compute-workgroup / 24 buffer-uniform / 25 debug-shader(故意留错)。uniform 布局 24B；错误行号需减 header 行数；compute 用 512² 输出+64² dispatch。
- **mini-linker**：`js/mini-linker.js` + `styles/mini-linker.css`，`<div class="ml-container" data-ml="wesl-linker">`，暴露 `window.MiniLinker={mount,link,sources}`。支持 `package::mod::{a,b}`/`super::`/嵌套`{}`/`@if(cond)`(`&& || ! ()`)。改写：非根模块声明+引用加前缀，**根模块 `package::main` 保持原名**。

## WGSL 语法红线（课程代码必须遵守）
1. 模块作用域只能用 `const`（`let`/`var` 会报 module-scope invalid）
2. 函数返回类型可省略，不写 void
3. 无 string 类型，文字用数字编号
4. `let` 不可重赋值，改值用 `var`
5. 深度纹理是 `texture_depth_2d`（无 `<f32>`）
6. 内置变量：`workgroup_id`/`local_invocation_id`/`global_invocation_id`

## WESL 事实红线（改稿前必读；2026-12-13 重新核对官网，已覆盖 10-02 旧认知）
**官方特性清单是 6 项，不是 3 项**（wesl-lang.dev/docs/WESL-Extensions；首页仍宣传三件，扩展页列六件）：
三稳定 ①imports（`::` 路径、`package::`/`super::`、嵌套`{}`，须在文件顶部，也可内联限定名）②conditional translation（`@if`/`@elif`/`@else` 属性族）③packages（npm/cargo 双发布，如 lygia、random_wgsl）
+ **Visibility（newly specified）** + **Const Injection（experimental）** + **Virtual Modules（experimental）**。

**WESL 没有**：`println!()`（issue #157 Open）、`#define`、`#ifdef/#endif`（正解 `@if`，规范仅称"概念上类似"）。
**WGSL 自带、非 WESL 新增**：`vec2f/vec3f/vec4f/mat4x4f` 预声明类型别名。
**不是语言特性、是工具提供的**：`@test`（wgsl-test）、`env::u`（wgsl-play 的 resolution/time/mouse）、`requestWeslDevice()`（wesl 包的 WebGPU 层）。

**⚠️ 规范 ≠ 工具现状（专题主线，教学一律双标注）**：
- Visibility 的 `public`/`private` 与 `public import` —— 规范已定义，**当前已发布 linker 不接受，不要用**
- 通配导入 `import x::*;` —— 规范已定义，**linker 不接受 `*`**
- `@elif`/`@else` —— 规范已有，**课程 mini-linker 只实现 `@if`**
- `wesl.toml` 的 `dependencies` —— **未实现，不要写**（依赖由 node_modules 自动发现 / Rust 在 build.rs 声明）
- **没提供的开关**：规范要求是 **link-time error**；但 2026-12-22 实测 npm `wesl@0.7.31` 的 JS 实现仍**静默当 false**（`Conditions.ts`: `conditions[name] ?? false`），与 mini-linker 相同。W1/W2/W3 已按"规范 vs 实现"双标注；缺 `constants::` 则会真的报错（已实测）

**其余关键事实**：
- edition `2026_pre`；`wesl.toml` 可选，存在时 edition 必填。
- `@if` 族：translate-time scope 独立于 module scope（`@if(f)` 里的 f 永远是开关）；不能挂表达式/函数返回类型/花括号本体；一个节点最多一个；`@elif`/`@else` 装饰下一个兄弟节点且保证最多一个分支存活；`@else` 不接参数；增量翻译仅 Rust 支持。
- name mangling：Rust linker 改所有非根模块声明，JS linker 只改冲突名，根模块都不改 ⇒ 入口点/override/`@binding` 必须放根模块。
- 死代码消除：未被入口点/const_assert 传递引用的声明被删，**被删模块不检查文件存在、被删代码不校验**；`enable` 需根模块重复声明。
- `constants::`：number 直接输出、**string 原样输出且不校验**，每个值变成一条 `const`；可用在 attribute 位置（`@binding(constants::slot)`，实测输出 `@binding(slot)` + `const slot = 3;`）；链接期固化，与 `override`（管线期）不同。实测 `array<vec3f, constants::NumLights>` 输出为 `array<vec3f, NumLights>` + `const NumLights = 7;`（不是字面量 7）；缺 constants 会报 `module not found`。
- 链接时机：`?static`（构建期烘焙、无运行时依赖、**官方推荐大多数项目用**）vs `?link`（运行期、+<20KB Brotli）；入口 `wesl`（含 WebGPU 层）/ `wesl/core`（无 DOM，供构建脚本）；插件 `wesl-plugin/<bundler>`；TS 需 `wesl-plugin/suffixes`；CLI `npx wesl-link` / `wesl-packager`。
- 包名清洗：`@` 删除、`/` 变**双**下划线、`-` 变单下划线；文件名连字符同样变下划线；建议只用字母数字下划线 + `_wgsl` 后缀；`lib.wesl` 可在包根级寻址。
- 性能：单线程 >25 万行/秒，1400 行约 5ms；**瓶颈在 GPU 驱动编译**；频繁重链用 `linkRegistry()`。
- 标准化：2026-09-15 W3C 接受 #7310（namespaces）为 proposal；2026-11-03/04 巴黎 F2F 议程排入 WESL 与 namespaces/modules 专题（**纪要正文未取到，不得写成已通过**）。

## 三条硬教训
1. 分类器假阴性比不校验更危险：括号配平扫描+顶层逗号切分，先剥参数注释（曾误判35块）。
2. 渲染结果也要当数据验：改公共 CSS 一律跑 `style-fingerprint` 前后比对。
3. 章节会自相矛盾（ch30 textureSampleLevel vs textureSample）：新增内容必须过 `wgsl-runner`。

## 可访问性（已在 `js/nav.js` 固化，勿重复实现）
`aria-current="page"`｜侧边栏 `aria-label="课程目录"`｜装饰 emoji `aria-hidden`｜进度条 `role="progressbar"`+`aria-valuetext`｜复制按钮 `aria-live`｜skip link 由 nav.js 注入。勿手写 `<nav>`/skip link/进度条。

## 布局坑
章节 HTML 常有两个 `<style>` 块，后者覆盖前者 `.container{margin-left}` 致正文压住导航栏。正解：`body{padding-left:260px}` + `.container{max-width:880px;margin:0 auto}`。

## 设计文档与决策
- `WESL课程扩充设计-2026-12-13.md`（根目录）：来源清单含更新时间、逐章设计、落地清单。
- **2026-12-13 已拍板并落地**：采用 W1–W6 专题轨（不动 1–30 章号、不动第 8 章）；`@elif` 不扩展 mini-linker（只讲语法+指路官方）；W4 只要求"读懂+知道现状"；**练习答案门控未做**（沿用 quiz.js 判分，与现有 30 章一致）。
- 待决策（P1 遗留）：ch30 重定位、练习参考答案——详见 `修复清单-2026-10-01.md`、`代码校验报告-2026-10-02.md`。

## 2026-12-22 优化批次（按课程评价建议）
- 第 8/9 章与 W1 统一口径：第 8 章保留"基础三件套"，但把"只加三件事/没有第四件"改为"最核心三项 + 完整清单六项见 W1–W6"，时效框更新到 2026-12；`chapter09.html`、`chapterW1.html` 同步。
- 用官方 `wesl@0.7.31` 实测 W1–W6 关键示例（`wesl-verify.mjs`，19 项通过，记录在 `WESL官方链接器实测-2026-12-22.md`）：发现并修正 W2 缺失开关（规范要求报错，JS 实现静默 false）、W3 常量注入输出（`array<vec3f, NumLights>` + `const NumLights = 7;`，不是 `array<vec3f, 7>`）、W1 C5 差异表。
- `npm run check` 接入 `quiz-check.js`（无参跑全部 37 页自测）与 `ml-test.js`（14 条断言）；新增 `npm run wesl-verify`（可选，需临时装 wesl）。
- 第 19 章与第 19-pro 补"⚡ 优化时刻"（实例化/生成结果缓存；SVO 压缩三手段）。
- 文档卫生：`课程prompt.md` 38→44 页；`overview.md` 加历史存档横幅；`readme.md` 修正 clone 地址、互动演示/优化/校验覆盖表述、仓库导航与校验表。
- 仍未做：第 1–19 章与 W1–W6 的练习参考答案（门控未做）；W3–W6 页内演示（需真实 linker）；全站演示冒烟检查仅覆盖 7 个关键演示。
