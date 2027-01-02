# ⛏️ 体素世界的光影之旅 — 从零开始学 WGSL 与 WESL 着色器

> ### ⚡ 这个项目是 **Vibe Coding** 出来的，不是手写的。

整个课程 **47 个页面**（前言 + 第 1–30 章 + 第 19-pro、第 22-pro、第 23-pro 番外 + 7 课 WESL 工程主线 W1–W7 + 6 个附录页）、**25.6 万汉字**的正文 + 31 页含 canvas 的互动演示（其中 6 页是可编辑着色器实验台；W3–W7 需本地 linker / 构建链，不含页内演示），**一行代码都没有手动敲**——全部通过与 AI 对话（vibe coding）生成。每一章的 prompt（提示词）都在仓库里，欢迎围观、复现和魔改。

<sub>体量口径可复现（`node .workbuddy/content-stats.js`）：正文课程（前言 + 30 章 + 19-pro + 22-pro + 23-pro + W1–W7）汉字 256,193（含代码注释），其中不含代码块的讲解文字 191,543 汉字；附录 6 页另有 52,331 汉字；全站合计 47 页、2.52 MB。</sub>

---

## 📖 这是什么？

这是一本面向**小学数学水平**读者的 WebGPU / WGSL 图形学互动教材。从"认识屏幕画布与坐标"开始，一步步带你实现：

- ✅ 用 WebGPU 绘制彩色三角形
- ✅ 旋转的 3D 立方体（带纹理、带光照）
- ✅ 体素（Voxel）世界引擎（Chunk · Instancing · 视锥体剔除）
- ✅ 计算着色器实战：康威生命游戏 & 门格海绵分形
- ✅ 渲染优化：Early-Z · Hi-Z · LOD · GPU 端剔除 · 纹理压缩
- ✅ WGSL 类型系统深入、着色器调试与性能分析

**所有概念都用《我的世界》类比讲解**——矩阵是"旋转打包盒"，法线是"表面朝向"，深度测试是"画家排序难题"。无代数公式、无希腊字母，只有加减乘除和方格纸。

---

## 🤯 关于 Vibe Coding

这个仓库的全部内容——从 `chapter01.html` 到 `chapter30.html`，从 `index.html` 首页到每一个互动演示——**都不是手写代码**。

它的诞生过程是：

1. 写一份详细的写作 prompt（`课程prompt.md`），告诉 AI 要教什么、用什么风格、遵循什么铁律
2. 跟 AI 对话，逐章生成 HTML 内容
3. AI 自动输出完整的、可直接运行的网页（含 WebGPU 初始化、WGSL 着色器、互动演示）
4. 少量人工修复与校对（记录见 `第12章修复总结.md`、`坐标系修复总结.md`、`修复清单-2026-10-01.md`、`WESL部分评审与优化建议.md`、`代码校验报告-2026-10-02.md`）

**这不是"人写代码，AI 补全"，而是"人提需求，AI 写全部"**。每一章的正文、代码、互动演示都是 AI 生成的。

想了解具体是怎么做到的？看 `课程prompt.md` 就知道了——那是整个课程的"种子"。

---

## 🗺️ 课程结构

| 阶段 | 章节 | 内容 |
|------|------|------|
| 🟢 **基础入门** | 第 1-4 章 | 屏幕坐标 · WGSL 语法 · 着色器三兄弟 |
| 🔵 **3D 基础** | 第 5-7 章 | 立方体 · 矩阵旋转 · MVP 变换 |
| 🟣 **进阶工具** | 第 8-10 章 | WESL 模块系统 · 纹理采样 · 纹理图集 |
| 🟠 **体素世界** | 第 11-14 章 | Chunk 结构 · 计算着色器 · 实例化渲染 |
| 🔴 **光照与优化** | 第 15-17 章 | 法线光照 · Early-Z · Hi-Z |
| ⚪ **终极实战** | 第 18-19 章 | 康威生命游戏 · 门格海绵 · SVO 八叉树 |
| 🟡 **WGSL 深入** | 第 20-25 章（含 22-pro、23-pro 番外） | 类型系统 · 顶点/片元/计算着色器 · 颜色管线 · 计算实战 · 缓冲区 · 调试 |
| 🩵 **WESL 工程主线** | 第 W1-W7 课（阶段八） | 模块链接 · 条件翻译 · constants 注入 · 可见性 · 工程接入 · 综合实战 · 真实工具链接线 |
| 🟤 **进阶优化** | 第 26-29 章 | LOD · 视锥体剔除 · Indirect Draw · 纹理压缩 |
| 🔮 **图形学进阶** | 第 30 章 | PBR · 延迟渲染 · 后处理 · 动画 · 粒子系统 |
| 🧰 **附录与速查** | 6 个附录页 | 学习路径与自测 · 知识地图 · 项目串线 · 错误手册 · 速查卡 · 术语表 |

完整 47 个页面，约 **2.52 MB** 内容；课程页面全部可在浏览器中直接打开（双击 HTML 文件即可），W7 配套工程 `examples/wesl-voxel/` 需按工程 README 在根目录 `npm install` 后运行。

六个附录页分别是：

| 页面 | 作用 |
|------|------|
| **学习路径与前置知识自测** | 三条路线（速通 8 章 / 正统 30 章 + 3 个番外 + WESL 工程主线 W1–W7 / 着色器向、体素向两条专精支线）+ 15 道前置知识单选题（每题的答案里写着「答错该回补第几章」） |
| **知识地图** | 概念依赖图（谁是谁的前置，31 个节点 / 55 条边，可点击高亮）+ 66 个概念的「引入章 → 后续用在哪」复用表（含 WESL 工程主线 W1–W7 依赖链） |
| **项目串线** | 把 34 个独立演示映射成一台「体素游戏主机」的模块清单，逐章说明它在整机的哪个位置、缺了会怎样 + 3 个里程碑检查点（W1–W7 工程主线另列装配条目） |
| **错误手册** | 按「现象」而不是按「原因」组织：15 张症状卡 + 27 条报错条目（A/B/C/D 四组，D 组为 WESL 链接期报错）+ 脚本自动汇总的 198 条「卡壳点」索引，可搜索 |
| **速查卡** | 七个板块 22 张表：类型别名 / 地址空间 / 入口点与 IO / 内置函数 / WebGPU 最小流程 / 等价写法 / WESL 工程速查 |
| **术语表** | 213 条术语（中英对照 + 一句话定义 + **首次出现章节的链接**），分 10 组，可搜索 |

> 侧边栏、上一章/下一章、代码复制、学习进度全部由 `js/nav.js` 组件统一渲染——
> 新增一章只需在 `js/nav-config.js` 里加一条记录，不要再改任何章节 HTML。

---

## 🚀 快速开始

```bash
# 克隆仓库
git clone https://github.com/MrTwoc/Introduction-to-Graphics--wgsl-.git

# 直接打开首页
cd Introduction-to-Graphics--wgsl-
start index.html        # Windows
open index.html         # macOS
```

**环境要求：**
- Chrome 113+ 或 Edge 113+
- 2019 年后出厂的集成显卡或独立显卡
- **无需安装任何软件**，无需服务器

---

## ✨ 课程特色

| 特色 | 说明 |
|------|------|
| 🎮 **《我的世界》类比** | 每个概念都用 Minecraft 场景讲解 |
| 📐 **数学降到小学水平** | 无代数公式，只有加减乘除+方格纸 |
| 🖱️ **互动演示** | 31 页含 canvas 的演示（6 页是可编辑着色器实验台）+ 3 页迷你链接器；W3–W7 涉及真实 linker / 构建链，不含页内演示（W7 配套可运行工程 `examples/wesl-voxel/`） |
| 📝 **逐行代码注释** | 每段代码都有中文逐行注释 |
| ⚡ **优化时刻** | 从缓冲复用到 Hi-Z；第 19 章讲实例化与生成结果缓存，第 19-pro 讲 SVO 压缩 |
| 💡 **预判卡壳点** | 5-7 个常见困惑，提前打预防针 |
| 🤖 **Vibe Coding 生成** | 全部内容由 AI 对话生成，非手写 |
| 🧭 **统一导航组件** | 侧边栏/翻页/复制/进度全站一致，新增章节只改一处 |
| ✅ **代码批量编译校验** | 全站 WGSL 代码块用真实 GPU 编译器逐个验过 |
| ♿ **可访问性断言** | 47 个页面的 ARIA（`aria-current` / 跳转链接 / 进度条语义）逐页断言 |
| 🔗 **HTML 标签配平检查** | 少一个 `</em>` 会让后面整张表格变色——这种 bug 现在跑脚本就能发现 |

---

## ✅ 代码是怎么被验证的

一条命令跑完全部校验（先在仓库根目录执行一次 `npm install`，安装锁在 `package-lock.json` 里的官方 WESL linker 与 W7 示例工程依赖）：

```bash
npm run check          # 回归：导航 / 链接 / 标签配平 / 代码块 / WESL 链接校验 / WGSL 编译 / 可访问性 / 章节自测 / 迷你链接器
npm run check:full     # 再加上 19 个 WebGPU 演示的像素级验证与样式指纹快照
```

单独跑某一项：

```bash
npm run nav      # node .workbuddy/nav-audit.js        导航一致性（每章都登记了没）
npm run links    # node .workbuddy/link-check.js       全站内部链接完整性
npm run tags     # node .workbuddy/tag-balance.js      HTML 标签配平
npm run pre      # node .workbuddy/verify-pre.js       代码块显示文本 vs 源码逐块比对
npm run wesl-verify  # node .workbuddy/wesl-verify.js  官方 wesl@0.7.31 链接校验（check 必跑项）
npm run wgsl     # node .workbuddy/wgsl-runner.js      无头 Chrome + SwiftShader 逐块真实编译（含 WESL 链接产物）
npm run a11y     # node .workbuddy/a11y-check.js       47 页 ARIA 断言
npm run quiz     # node .workbuddy/quiz-check.js       40 页章节自测全对 / 全错双向判分
npm run ml       # node .workbuddy/ml-test.js          迷你链接器 14 条断言
npm run example:build         # 构建 W7 配套工程 examples/wesl-voxel/（Vite + wesl-plugin）
npm run example:link-preview  # 打印 W7 两个变体的链接产物对比（高画质 119 行 / 快速 108 行）
npm run stats    # node .workbuddy/content-stats.js    体量口径
```

当前状态（全部由上面这些脚本产出，可复现）：

| 校验项 | 结果 |
|--------|------|
| 导航一致性 | 47 个页面全部登记且仅登记一次，无孤儿页 |
| 内部链接 | 0 断链 |
| HTML 标签配平 | 49 个文件全部配平 |
| 代码块未被 HTML 吞掉 | 712 个 `<pre>` 显示文本与源码逐字节一致（全站共 714 个代码块） |
| WGSL 编译 | 150 个课程代码块 + 14 份 WESL 链接产物进入真实编译：80 个直接通过，84 个为教学片段/多写法对照/WESL/JS 风格伪代码而豁免（各条豁免都有理由），**真错误 0**；14 份链接产物 **14/14 通过且不可豁免** |
| 可访问性 | 47 个页面 ARIA 断言全部通过 |
| 章节自测 | 40 个章节页的 `data-quiz` 全部通过全对 / 全错双向判分 |
| 迷你链接器 | 14 条逻辑断言全部通过 |
| WESL 官方 linker（必跑） | `wesl@0.7.31` 复核 **32 项断言**全部通过（版本锁定；常量注入 / 虚拟模块 / `@elif` 通过；未提供开关目前静默 `false`（规范要求报错）；通配导入与 `public` 按预期不支持），导出 14 份链接产物交给 Chrome/Tint 真编译 |
| W7 示例工程 | `npm run example:build` 成功；两个变体产物：高画质 119 行 / 3767 字节、快速 108 行 / 3426 字节（差 11 行 / 341 字节；快速变体把 `NumSamples` 与柔影采样循环在链接期整体删掉） |
| WebGPU 演示 | 19 个关键演示像素级验证「确实出画了」（`check:full`） |

WGSL 编译明细见 `代码校验报告-2026-10-02.md`（2026-10 历史口径）；WESL 官方 linker 实测见 `WESL官方链接器实测-2026-12-22.md`。

而这一轮校验确实挖出了人眼漏掉的问题，其中三类最值得记下来：

1. **代码块里的 `<` 没转义** —— 浏览器会把 `var<uniform>` 显示成 `var`，**页面上是错的，源码里看不出来**，而且 `< pre` 这种又会侥幸正常显示，所以它时隐时现，读十遍也读不出来。
2. **少一个闭合标签** —— 某章把 `</em>` 写成了 `</strong>`，于是后面整张表格的字体颜色、字重都被 `em` 的样式接管了。chrome 不报错、代码检查不报警，是**对比计算样式**才发现的。现在有 `tag-balance.js` 守着。
3. **章节自相矛盾** —— 某章前文刚写明「这里必须用 `textureSampleLevel`，因为它只能出现在一致控制流里」，后文示例里却用了 `textureSample`，编译器直接拒绝。这种只有把代码丢进真编译器才会暴露。

---

## 🔧 涵盖的技术栈

- **WGSL** — WebGPU Shading Language（全书主线）
- **WebGPU API** — 浏览器 GPU 接口
- **JavaScript** — CPU 端控制与数据准备
- **WESL** — WGSL 的社区标准超集（模块导入 · 条件翻译 · 着色器库）
- **Canvas 2D** — 基础绘图（第 1 章）
- **HTML / CSS** — 页面容器与样式

---

## 📂 仓库导航

```
/
├── readme.md              ← 就是这个文件
├── package.json           ← 回归校验与 W7 示例工程命令入口（npm run check / example:*；devDependencies 锁定 wesl / wesl-plugin / vite）
├── 课程prompt.md           ← 写给 AI 的完整 prompt（Vibe Coding 的"种子"，含页面骨架与代码红线）
├── 课程审查报告.md          ← 课程质量审查报告
├── 代码校验报告-2026-10-02.md ← 全站 WGSL 代码块批量编译校验报告
├── 第12章修复总结.md        ← Vibe Coding 修复记录
├── 坐标系修复总结.md        ← 坐标系问题修复记录
├── 修复清单-2026-10-01.md   ← 语法与代码修复记录
├── WESL部分评审与优化建议.md ← 第 8 章 WESL 内容的评审与重写依据
├── WESL官方链接器实测-2026-12-22.md ← wesl@0.7.31 复核 W1–W7 关键示例与 W7 工程的记录（2026-12-22 初测 / 2026-12-27 复核）
├── index.html              ← 课程首页（导航目录）
├── preface.html            ← 前言
├── chapter01.html ~ chapter30.html, chapter19-pro.html, chapter22-pro.html, chapter23-pro.html, chapterW1.html ~ chapterW7.html  ← 40 个正文页面（另有前言）
├── examples/wesl-voxel/    ← W7 配套可运行工程（Vite + wesl-plugin：npm run example:dev / build / link-preview）
├── learning-paths.html     ← 附录：学习路径与前置知识自测
├── knowledge-map.html      ← 附录：知识地图（概念依赖与复用）
├── project-spine.html      ← 附录：项目串线（从零搭一个体素小游戏）
├── debug-cookbook.html     ← 附录：错误手册（按现象查）
├── cheat-sheet.html        ← 附录：速查卡
├── glossary.html           ← 附录：术语表（213 条）
├── js/                     ← 通用 JavaScript 组件
│   ├── nav-config.js       ← 全站导航唯一数据源（新增章节改这里）
│   ├── nav.js              ← 侧边栏 / 上下章 / 代码复制 / 学习进度 / 跳转链接
│   ├── quiz.js             ← 本章自测判分（答案写在 data-answers 上）
│   ├── common.js           ← 阅读进度条 / 回顶部 / 章内目录(TOC)
│   ├── mini-linker.js      ← 第 8 章的「迷你链接器」演示组件
│   ├── interactive-demo.js ← 互动演示通用逻辑
│   └── shader-playground.js ← 第 20-25 章的可编辑着色器实验台
├── styles/                 ← 通用样式
│   ├── common.css          ← 排版 / 侧边栏 / TOC / 可访问性（跳转链接、减少动效、高对比度）
│   ├── course.css          ← 翻页 / 复制按钮 / 进度条 / 折叠答案
│   ├── playground.css      ← 着色器实验台
│   └── mini-linker.css     ← 迷你链接器
├── shaders/                ← 各章独立 .wgsl 源码（29 个，便于 GitHub 语法高亮）
├── .workbuddy/             ← 校验与维护脚本（不影响课程运行，见下）
└── svo-builder.js          ← 稀疏体素八叉树构建器
```

`.workbuddy/` 里的脚本分三类：**新增内容的生成器**（`new-page.js` 生成逐字节一致的页面骨架）、**一次性迁移工具**（`dedup-css.js` 清掉各页重复的侧边栏 CSS、`apply-tip-anchors.js` 给 198 条「卡壳点」注入锚点）、以及**常驻回归校验**（`check-all.js` 串起 10 个常驻脚本，也是 `npm run check` 的实际入口；`--full` 再加 19 个演示出画检查与样式指纹快照；其中 `wesl-verify.js` 是必跑项，`wesl` / `wesl-plugin` / `vite` 的版本锁在 `package.json` 与 `package-lock.json`）。

每个 HTML 文件都是**独立、可直接运行**的——打开即学，无需配置（公共外壳由 `js/` 里的小组件注入，不依赖服务器）。

---

## 💬 关于 Vibe Coding 的思考

这个项目是一个实验：

> **用 AI 写一个完整的、系统性的、面向零基础的学习教材，质量能做到什么程度？**

结论是：**远比我预期的好，但也需要人工把关。**

- ✅ **教学逻辑**：AI 对渐进式教学的理解非常好，每章只引入 1 个新概念
- ✅ **类比能力**：AI 能给出非常生动的 Minecraft 类比，甚至比我想到的还要好
- ⚠️ **代码质量**：宏观结构对，细节会错。把 700+ 个代码块丢进真实编译器后，抓出了 10 处实打实的 WGSL 缺陷（WGSL 没有三元运算符、`var<workgroup>` 必须在模块作用域、模块作用域只能写 `const` 或带地址空间的 `var`、`textureSample` 只能用在一致控制流里、`vec3` 的 16 字节对齐……），以及两个隐藏得极深的 HTML 问题：代码块里 `<` 没转义（页面上少字但源码看不出）、少一个 `</em>`（后面整张表格被改了颜色）
- ⚠️ **自我一致性**：同一章前后可能互相矛盾——前文刚讲完「必须用 A」，后文的示例里却用了 B。这类问题必须把代码拿去编译才会暴露
- ⚠️ **需要修复**：坐标系、光线方向、字节对齐、章节顺序需要人工校对（见各修复总结）
- ⚠️ **内容深度**：需要精确的 prompt 控制，否则 AI 容易跑偏

> **最有价值的两条经验**：
> 1. 不要相信"看起来对"。把技术内容当数据来验证——抽取、编译、出报告、把豁免项逐条写明理由。人眼读十遍，不如编译器跑一遍。
> 2. 把**渲染结果也当成数据**。页面变没变样，不该靠眼睛比，该靠对比改动前后的计算样式快照（`style-fingerprint.js` 干的就是这件事）。上面那个 `</em>` 的 bug，就是它抓出来的。

如果你想用类似的方法创建自己的课程，`课程prompt.md` 是一个不错的起点。

---

## 📚 推荐进阶资源

学完本课程后，如果想进一步深入：

- [Learn Wgpu 中文版](https://jinleili.github.io/learn-wgpu-zh/) — Rust + wgpu 教程
- [WebGPU Samples](https://webgpu.github.io/webgpu-samples/) — 官方示例
- [WebGPU Fundamentals](https://webgpufundamentals.org/) — 深入理解 WebGPU
- [Bevy Engine](https://bevyengine.org/) — Rust 游戏引擎（使用 WGSL）

---

## 📄 许可证

本项目采用 MIT 许可证。

---

<p align="center">
  ⛏️ 用 💬 写的图形学教程 · 不是用手 ✍️<br>
  <sub>Vibe Coded with ❤️ and a lot of tokens</sub>
</p>
