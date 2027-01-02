# 项目长期记忆（精简版，2027-01-02 更新）

## 课程结构与定位
- 书名《体素世界的光影之旅》：WebGPU / WGSL / WESL 零基础互动教材，以《我的世界》贯穿类比，数学降到小学水平，逐行注释、动手演示、预判卡壳点。仅桌面端优化。
- 57 页 = 正文 51（前言 + 1–30 章 + 19-pro + **14-pro** + **25-pro** + 22-pro + 23-pro + **W1–W7** + **M1–M8**）+ 附录 6（`learning-paths` `knowledge-map` `project-spine` `debug-cookbook` `cheat-sheet` `glossary`）。
- 阶段：📖开篇 ｜ 🟢1-4 ｜ 🔵5-7 ｜ 🟣8-10（ch8 已标「可先跳过的支线」） ｜ 🟠11-14(+**14-pro 贪婪网格化**) ｜ 🔴15-17 ｜ ⚪18-19(+19-pro) ｜ 🟡20-25(+23-pro +**25-pro 生产习惯**) ｜ **🩵WESL工程主线 W1-W7** ｜ 🟤26-29 ｜ 🔮30 ｜ **📐数学专题详解 M1-M8** ｜ 🧰附录。
- **M1–M8 数学专题轨（2027-01-02 新增）**：参考手册式详解，置于附录前、不占 1–30 章号。nav-config 用 `id: chM<n>` / `num: "M<n>"` / `file: chapterM<n>.html`，stage id `math`。统一九段结构：本讲定位→适用场景→定义公式→计算步骤→代码对照→解题技巧→易错点与适用条件→练习→自测(quiz)→小结。M1 坐标系统 / M2 向量模长 / M3 点积 / M4 弧度三角函数 / M5 矩阵乘法 / M6 齐次坐标透视投影 / M7 插值 / M8 索引公式整数运算。每章回链正课章节；内容约定与正课逐项核对过（ch01 NDC 公式、ch09 UV 原点左上、ch16 深度 0~1、ch06 透视矩阵 near→0/far→1、ch27/28 平面判定 s=dot(n,P)+d≥0）。
- **W1–W7 是正式主线、非选学**，插在 ch25 与 ch26 之间、不占 1–30 章号；nav-config 用 `id: chW<n>` / `num: "W<n>"` / `file: chapterW<n>.html`；nav.js 对非数字开头 num 不加「第X章」前缀。W1 模块系统 / W2 条件翻译 / W3 宿主注入 / W4 可见性 / W5 工程化 / W6 voxel_wgsl 包 / W7 真实工具链（配套 `examples/wesl-voxel/`：Vite + `wesl-plugin/vite` + `?link` + `link()`）。W3–W7 无页内演示；W1/W2 复用第 8 章 mini-linker。
- **不要重排 1–30 章号**（需改约 27 文件 + 30 份导航副本 + 全文交叉引用）。第 8 章保留基础三特性，主线讲完整六项。
- 体量唯一口径（`node .workbuddy/content-stats.js`，2027-01-02 第二轮后）：全站 2,807,482 字节（2.68 MB）；正文课程汉字 276,505（讲解 209,340）+ 附录 52,331。
- 练习答案口径：M1–M8 与 ch20–25 有折叠答案；**ch01–19 已全部补「📎 参考答案与自检」details 块（2027-01-02，共 47 个任务）**；**W1–W7 动手环节已补实测答案/参考示例（W6 参考链路真编译验证）**。答案中的关键数字先实测/查证再写（mini-linker 前缀、WebGPU 默认限制 256、门格 20ⁿ、wesl@0.7.31 注入产物与报错原文）。
- **mini-linker 现状口径（2027-01-02 实测）**：按「@if 翻译后仍存在的 import」做模块级收集（DEBUG 关 → debug 模块不进 emitted），**不做声明级 DCE**（没人调用的 fn/const 照进产物）；非根模块声明加 `colors_`/`noise_` 下划线前缀，根模块不改名；DEBUG 关 40 行/开 44 行。W1 的旧口径「所有模块都拼进产物」已修正。
- **wesl@0.7.31 实测补充**：constants 注入产物末尾生成 `const X = 值;`、声明保持符号名；缺失报 `module not found for 'constants::X' in file: ./main.wesl`；同名冲突注入名加数字后缀（CENTER0）并改写引用；string 常量原样注入不校验。**官方文档示例产物 `var<private>`+`arrayLength` 不能过 GPU 编译**（arrayLength 只对 storage/workgroup 动态数组合法）。`get` 是 WGSL 保留字。同包内模块 import 用 `package::palette::GRASS`，`::palette::` 无效。

## 新增页面与回归
- 新增页：`node .workbuddy/new-page.js <输出> "<标题>" <正文片段>` → 在 `js/nav-config.js` 加一条 → `npm run check`。勿手抄 head/侧边栏/脚本引用。
- ⚠️ 新增 `chapterX<n>.html`（X 为 W/M 等字母前缀）须同步改 3 个脚本正则（现为 `chapter(\d+|W\d+|M\d+)`，W rank 100+、M rank 200+）：`extract-code.js`、`nav-audit.js`、`content-stats.js`（均已改好）。M 系列还需同步 `index.html` 硬编码目录/阶段表/页数口径。
- `npm run check` = `.workbuddy/check-all.js`：导航/链接/标签配平/verify-pre/内联JS语法/代码抽取/**wesl-verify（必跑）**/WGSL 编译/ARIA/自测/迷你链接器（11 项）+ 体量；`npm run check:full` 再加 8 个演示像素验证 + 样式指纹。
- 2027-01-02 判据（11/11 通过）：0 孤儿页、0 断链、751 `<pre>` 完整（共 753 代码块）、WGSL 173 块（159 课程 + 14 链接产物：89 通过 / 84 有理由豁免 / 真错误 0；链接产物 14/14 零豁免）、ARIA 55/55、quiz-check 48 页、ml-test 14 断言、wesl-verify 32 断言。M 章 9 块 WGSL 全部真实编译通过。
- `check-all.js` 用进程内 require 而非 spawn（本机 spawn/spawnSync 一律 EBUSY）；Node 22 `process.exitCode` 不可 redefine，跑前清零跑后读。
- ⚠️ `wgsl-runner` 读 `code-inventory.json`：改完代码块先重跑 `extract-code.js` 再跑 runner；`wesl-verify` 必须排在 `wgsl-runner` 前（先写出 `wesl-linked.json`）。

## 验证工具与组件
- `.workbuddy/`：`nav-audit` `link-check` `tag-balance` `verify-pre` `extract-code` `wesl-verify`（锁 `wesl@0.7.31`，导出 `wesl-linked.json`）`wgsl-runner`（Chrome+SwiftShader 真编译）`wgsl-verdict` `a11y-check` `quiz-check` `ml-test` `demo-check` `style-fingerprint` `content-stats` `new-page`；另有 `pg-cdp-check.js`/`pg-all-presets.html`、`ml-cdp-check.js`、`apply-tip-anchors.js`、`build-cookbook.js`。
- Chrome 参数：`--headless=new --enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --allow-file-access-from-files`；**必须真实时间等待**，`--virtual-time-budget` 下 WebGPU 不 resolve。
- **Shader Playground**：`js/shader-playground.js` + `styles/playground.css`，`<div class="pg-container" data-pg="预设名">`。6 预设：20/21/22/23/24/25（25 故意留错）。uniform 24B；错误行号减 header 行数；compute 512² 输出 + 64² dispatch。
- **mini-linker**：`js/mini-linker.js` + `styles/mini-linker.css`，`window.MiniLinker={mount,link,sources}`。支持 `package::mod::{a,b}`/`super::`/嵌套`{}`/`@if(cond)`；非根模块声明+引用加前缀，根模块 `package::main` 保持原名。

## WGSL / WESL 红线
WGSL：①模块作用域只用 `const` ②函数返回类型可省略、不写 void ③无 string、文字用数字编号 ④`let` 不可重赋值 ⑤深度纹理 `texture_depth_2d` ⑥内置变量 `workgroup_id`/`local_invocation_id`/`global_invocation_id`。
WESL（官方扩展页 6 项，非 3 项）：三稳定 imports（`/` 路径、`package::`/`super::`、嵌套 `{}`）/ conditional translation（`@if` 族）/ packages；+ Visibility（newly specified）/ Const Injection、Virtual Modules（experimental）。没有 `println!()`/`#define`/`#ifdef`；`vec2f` 等别名是 WGSL 自带；`@test`、`env::u`、`requestWeslDevice()` 是工具提供。
**规范 ≠ 工具现状（教学一律双标注）**：`public`/`private`、`public import`、`import x::*`、 `wesl.toml` 的 `dependencies` 当前 linker 都不接受；`@elif`/`@else` 规范有但 mini-linker 只实现 `@if`；缺开关规范要求 link-time error，实测 `wesl@0.7.31` JS 实现静默当 false（规范 vs 实现已在 W1/W2/W3 双标注），缺 `constants::` 会真报错。
其他：edition `2026_pre`（`wesl.toml` 存在时必填）；`@if` translate-time scope 独立于 module scope，一个节点最多一个；`@else` 不接参；JS linker 只改冲突名、根模块不改 ⇒ 入口点/override/`@binding` 放根模块；未被入口点或 const_assert 传递引用的声明会被 DCE（被删模块不查文件存在）；`enable` 需根模块重复声明；`constants::` 每个值生成一条 `const`（string 原样不校验），与 override（管线期）不同，输出类型为 `const` 名而非字面量；`?static`（构建期，官方推荐）vs `?link`（运行期，+<20KB Brotli），入口 `wesl`/`wesl/core`，插件 `wesl-plugin/<bundler>`，CLI `npx wesl-link`/`wesl-packager`；包名 `@`删、`/`变双下划线、`-`变单下划线；单线程 >25 万行/秒，瓶颈在 GPU 驱动编译，频繁重链用 `linkRegistry()`；2026-09-15 W3C 接受 #7310（namespaces）为 proposal，2026-11 巴黎 F2F 排入专题但**不得写成已通过**。

## 硬教训与坑
1. 分类器假阴性比不校验更危险：括号配平 + 顶层逗号切分，先剥参数注释。
2. 改公共 CSS 一律跑 `style-fingerprint` 前后比对（渲染结果也要当数据验）。
3. 章节会自相矛盾（如 ch30 textureSampleLevel vs textureSample），新增内容必须过 `wgsl-runner`。
4. 可访问性已在 `js/nav.js` 固化（aria-current / 侧边栏 aria-label / emoji aria-hidden / 进度条 role+aria-valuetext / 复制按钮 aria-live / skip link），勿重复实现。
5. 布局：章节常有两个 `<style>` 块，后者覆盖 `.container{margin-left}` 致正文压导航栏；正解 `body{padding-left:260px}` + `.container{max-width:880px;margin:0 auto}`。

## 决策与遗留
- 2026-12-13 拍板 W1–W6 专题轨（不动 1–30 章号与第 8 章）；`@elif` 不扩展 mini-linker；W4 只要求读懂+知道现状；练习答案门控未做（沿用 quiz.js）。2026-12-27 升级为 W1–W7 正式主线。历史设计文档 `WESL课程扩充设计-2026-12-13.md` 保留旧口径作为决策留痕。
- P1 遗留：ch30 重定位；第 1–19 章与 W1–W7 练习参考答案；W3–W7 页内演示（需真实 linker）；全站演示冒烟仅覆盖 8 个关键项。详见根目录 `修复清单-2026-10-01.md`、`代码校验报告-2026-10-02.md`、`WESL官方链接器实测-2026-12-22.md` 及 `.workbuddy/memory/` 每日日志。
