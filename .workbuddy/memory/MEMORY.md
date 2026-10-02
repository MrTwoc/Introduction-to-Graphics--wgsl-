# 项目长期记忆

## 课程结构

### 现有阶段（2026-06-25更新，已修复顺序）：
1. **📖 开篇**：前言
2. **🟢 基础入门**：第1-4章
3. **🔵 3D 基础**：第5-7章
4. **🟣 进阶工具**：第8-10章
5. **🟠 体素世界**：第11-14章
6. **🔴 光照与优化**：第15-17章
7. **⚪ 终极实战**：第18-19章（含19-pro）
8. **🟡 WGSL着色器深入**：第20-25章（2026-06-24新增）
9. **🟤 进阶优化技术**：第26-29章（2026-06-25新增）
10. **🔮 图形学进阶**：第30章（2026-06-25新增）

### 新增阶段详情：
- **阶段ID**：shaders
- **阶段标签**：🟡 WGSL着色器深入
- **阶段位置**：在"⚪ 终极实战"之后、"🟤 进阶优化技术"之前（2026-06-25调整顺序）
- **章节数量**：6章（第20-25章）

### 第二个新增阶段（2026-06-25）：
- **阶段ID**：advanced-optimization
- **阶段标签**：🟤 进阶优化技术
- **阶段位置**：在"🟡 WGSL着色器深入"之后
- **章节数量**：4章（第26-29章）
- 第26章：LOD技术——用距离换性能
- 第27章：视锥体剔除——不画看不见的东西
- 第28章：GPU端剔除——让GPU自己决定
- 第29章：纹理压缩与内存优化

### 第三个新增阶段（2026-06-25）：
- **阶段ID**：advanced-graphics
- **阶段标签**：🔮 图形学进阶
- **阶段位置**：在"🟤 进阶优化技术"之后（最后阶段）
- **章节数量**：1章（第30章）
- 第30章：图形学进阶知识全景
  - 高级光照模型：镜面反射、PBR、AO、GI、阴影映射、反射折射
  - 后处理效果：模糊、色调映射、HDR、抗锯齿、景深、运动模糊
  - 高级渲染技术：延迟渲染、SSR、体积光照
  - 纹理进阶技术：法线贴图、视差贴图、立方体贴图、环境映射
  - 动画与粒子系统：骨骼动画、蒙皮、粒子系统、GPU粒子
  - 几何处理：曲面细分、网格生成算法

### 章节内容：
1. **第20章**：WGSL类型系统与语法进阶
   - 标量、向量、矩阵、数组、结构体
   - 函数定义、控制流、存储类、内置函数

2. **第21章**：顶点着色器深入——属性与插值
   - 顶点属性、插值机制、实例化渲染、透视校正

3. **第22章**：片元着色器深入——采样与混合
   - 纹理采样、纹理过滤、颜色混合、多渲染目标

4. **第23章**：计算着色器进阶——工作组与共享内存
   - 工作组同步、共享内存、原子操作、子组投票

5. **第24章**：缓冲区类型详解——uniform/storage/vertex
   - 缓冲区类型、绑定组、动态偏移、缓冲区合并

6. **第25章**：着色器调试与性能分析
   - WGSL常见错误、调试技巧、性能分析、优化策略

## 设计原则

### 教学特点：
- 从零基础角度出发，使用多个角度解释重点内容
- 包含详细的类比和生活化解释
- 包含完整的代码示例和逐行注释
- 包含动手练习和优化时刻
- 包含常见卡壳点解答

### 位置安排（2026-06-25调整后）：
阶段顺序调整为按章节编号连续排列：
- 🟢 基础入门（1-4章）→ 🔵 3D 基础（5-7章）→ 🟣 进阶工具（8-10章）→ 🟠 体素世界（11-14章）→ 🔴 光照与优化（15-17章）→ ⚪ 终极实战（18-19章）→ 🟡 WGSL着色器深入（20-25章）→ 🟤 进阶优化技术（26-29章）→ 🔮 图形学进阶（第30章）

这样学习路径连续，不再出现章节编号跳跃的问题。

## 文件更新记录

### 2026-06-24：
- 更新nav-config.json：添加新阶段配置
- 更新js/common.js：添加备用导航配置
- 更新index.html：添加新阶段章节目录
- 创建chapter20-25.html：6个新章节HTML文件
- 完成课程全面审查，生成《课程审查报告.md》

### 2026-06-25：
- 创建chapter26.html：LOD技术（离散LOD、距离阈值、迟滞、Dithering、体素LOD）
- 创建chapter27.html：视锥体剔除（六平面、AABB、p-vertex、层级剔除）
- 创建chapter28.html：GPU端剔除（Indirect Draw、计算着色器剔除、原子计数器、Nanite简介）
- 创建chapter29.html：纹理压缩与内存优化（BC/ASTC、Mipmap、流式加载、内存预算）
- 更新nav-config.json：添加🟤进阶优化技术阶段
- 更新js/common.js：添加备用导航配置中的新阶段
- 更新index.html：添加新阶段目录、学习路线图、术语表
- **修复章节顺序问题**：调整阶段顺序，使章节编号连续（1-4→5-7→8-10→11-14→15-17→18-19→20-25→26-29）
  - 更新nav-config.json：重新排列stages数组顺序
  - 更新index.html：重新排列章节目录HTML、更新阶段编号、更新章节数量统计
  - 更新js/common.js：重新排列FALLBACK_NAV_CONFIG中的阶段顺序
- **创建第30章：图形学进阶知识全景**
  - 涵盖所有未涉及的图形学知识点
  - 包含：高级光照模型、后处理效果、高级渲染技术、纹理进阶、动画与粒子系统、几何处理
  - 每个知识点包含：概念解释、《我的世界》类比、使用场景、实现原理、WGSL代码示例
  - 更新nav-config.json：添加🔮图形学进阶阶段
  - 更新index.html：添加第30章目录、更新学习路线图、更新技术覆盖范围
  - 更新js/common.js：更新备用导航配置
- **课程知识覆盖率分析**：补充后课程覆盖约75-80%的图形学/着色器知识

## 课程审查结果（2026-06-24）

### 主要优势：
- 类比教学法效果优秀（《我的世界》场景类比）
- 渐进式学习设计合理（每章1个核心概念）
- 互动性强（每章包含WebGPU演示）
- 界面设计专业（暗色主题、代码高亮）

### 主要问题：
1. ~~章节编号不连续（第10章后跳到第20章）~~ ✅ 已修复（2026-06-25调整阶段顺序）
2. 第20-25章缺乏实战项目支撑
3. 学习路径单一，缺乏灵活性
4. ~~缺乏响应式设计，移动端体验差~~ ✅ 已调整为仅桌面端优化
5. 互动演示功能有限，缺乏参数调节
6. 可访问性支持不足

### 优化建议优先级：
**高优先级**：~~修复编号连续性~~ ✅ 已完成、~~桌面端布局优化~~ ✅ 设计完成（仅桌面端）、~~增强互动演示~~ ✅ 设计完成、多学习路径
**中优先级**：增加实战项目、错误处理指导、学习进度跟踪、可访问性
**低优先级**：学习社区、多语言支持、高级互动功能

## 桌面端布局优化与互动演示设计（2026-06-25）

### 桌面端布局优化设计
**设计文件**：`responsive-design.md`

**关键设计点**：
- **断点设计**：桌面端（>1200px）、大屏桌面（>1600px）
- **侧边栏策略**：固定左侧显示，支持折叠/展开
- **Canvas优化**：固定宽度500-600px，高分辨率支持
- **代码块优化**：字体大小14.5-15px，水平滚动
- **交互优化**：鼠标悬停效果、键盘导航支持
- **注意**：本课程仅在桌面端使用，不需要移动端和平板端适配

### 增强互动演示设计
**设计文件**：`interactive-demo-design.md`

**核心功能模块**：
1. **参数调节面板**：滑块、颜色选择器、数值输入、实时预览
2. **可视化调试面板**：着色器变量显示、中间计算结果、性能指标
3. **步骤控制面板**：播放/暂停、单步执行、速度控制、进度条
4. **对比展示面板**：分屏对比、滑动对比、参数对比表

**WGSL着色器增强**：
- 实时参数传递（Uniform缓冲区）
- 多种可视化模式（法线、UV、深度、光照强度）
- 性能监控（帧时间、绘制调用、顶点数）

**章节特定增强**：
- 第9章：纹理采样增强（实时切换采样模式、UV网格显示）
- 第15章：光照模型增强（实时调整光照方向、切换光照模型）
- 第20-25章：着色器编辑器（实时编译预览、错误提示）

### 实施计划
**第一阶段**（1周）：基础框架
**第二阶段**（2周）：核心功能
**第三阶段**（2周）：章节集成
**第四阶段**（1周）：高级功能

### 预期效果
- **学习体验提升**：深入理解着色器原理、快速验证理论知识
- **教学效果提升**：互动性增强、趣味性提高、学习曲线加速
- **技术指标**：参数调节<16ms（60fps）、支持Chrome 113+、复杂场景30fps+
- **适用场景**：仅桌面端使用，不需要移动端和平板端适配

---

## Shader Playground 组件（2026-10-01 落地）

**状态**：已实现并接入第20-25章（`interactive-demo-design.md` 中"着色器编辑器"构想的部分落地）。

**文件**：
- `js/shader-playground.js` —— 组件主体（约620行）+ 6 个章节预设
- `styles/playground.css` —— 组件样式（深色主题）

**用法**：页面放 `<div class="pg-container" data-pg="预设名"></div>`，
引入 `styles/playground.css` + `js/shader-playground.js`（脚本自动扫描挂载）。

**预设对照**：
| 章节 | data-pg | 模式 |
|------|---------|------|
| 20 | `type-system` | render |
| 21 | `vertex-interpolation` | render |
| 22 | `fragment-sampling` | render |
| 23 | `compute-workgroup` | compute |
| 24 | `buffer-uniform` | render |
| 25 | `debug-shader` | render（故意留错） |

**编辑器技术要点**：
- uniform 布局：`vec2f resolution + f32 time + f32 param1 + f32 param2 + f32 pad` = 24 字节
- 编译错误行号需减去自动拼接的 header 行数，才能对应到用户看到的行号
- compute 模式：512×512 输出缓冲区（4MB），dispatch 64×64 工作组（workgroup_size 8×8）
- WebGPU 不可用时显示降级提示而非崩溃

**配套验证工具（`.workbuddy/`）**：
- `pg-cdp-check.js <绝对路径> [等待ms]` —— CDP 驱动无头 Chrome 读取页面状态
- `pg-all-presets.html` —— 六预设一次性回归页
- 启动参数：`--headless=new --enable-unsafe-webgpu --use-webgpu-adapter=swiftshader`
- ⚠️ 必须真实时间等待：`--virtual-time-budget` 下 WebGPU 异步初始化不会推进

## WGSL 语法红线（写课程代码时必须遵守）

1. **模块作用域只能用 `const`** —— `let` / `var` 写在这里会报 `module-scope 'let' is invalid`
2. **函数返回类型可选**（不是必须）——省略即无返回值，不要用 void
3. **没有 string 类型** —— 文字信息用数字编号代替
4. **没有 `let` 重赋值** —— 需要改值就用 `var`
5. 深度纹理类型是 `texture_depth_2d`，不带 `<f32>` 参数
6. 内置变量名固定为下划线形式：`workgroup_id`、`local_invocation_id`、`global_invocation_id`

## 修复记录（2026-10-01）

详见项目根目录 `修复清单-2026-10-01.md`。
P0 五项全部完成（含 9 类连带发现的问题），P1 两项待用户决策（ch30 重定位、练习参考答案）。

## WESL 事实红线（2026-10-02）

⚠️ **第8章现有内容在 WESL 特性清单上基本是错的**，改稿前必读。详见 `WESL部分评审与优化建议.md`。

**WESL 官方只加了三样东西**（wesl-lang.dev）：
1. **imports** —— `::` 模块路径，`package::`（应用自身根前缀）/ `super::` / 嵌套 `{ }`；import 必须在文件顶部；也可内联写限定名而无需 import
2. **conditional translation** —— **`@if(feature)` 属性**（可挂在声明、结构体成员、语句块上），支持 `&&` `||` `!`；开关由 linker 注入
3. **packages** —— npm / cargo 双发布，如 `lygia`、`random_wgsl`

**WESL 没有的东西（课程却讲了）**：
- ❌ `println!()` —— 无任何字符串打印，issue #157 仍 Open（字符串属 milestone 3/4），WGSL 也无 string 类型
- ❌ `#define` —— 无宏系统（最接近的是实验性 Const Injection）
- ❌ `#ifdef` / `#endif` —— 正确写法是 `@if(...)`；规范只说"**概念上**类似 #ifdef / #[cfg]"

**不是 WESL、是 WGSL 自带的东西（课程误标为 WESL 新增）**：
- `vec2f` / `vec3f` / `vec4f` / `mat4x4f` —— **WGSL 规范的预声明类型别名**，无需编译工具

**工具与生态**：
- 包名是 `wesl`（npm 0.7.x / crate 0.4.x），`wesl-js` 只是仓库名
- linker 可**构建期或运行期**调用，体积 < 20KB；有 Vite / Webpack / Rollup 插件
- 工具链：`wgsl-test`（`@test`）/ `wgsl-studio` / `wgsl-play` / `wgsl-edit` / `wgsl-analyzer` / lezer-wesl
- 扩展名 `.wesl`，已有 `.wgsl` 可原样使用
- 实验特性：generics、eval / `@const`、`@else`；**Bevy 已采用**；另有 `wesl-go`
- 模块打包从「应用根模块」出发，只含传递引用（天然 tree-shaking）；根模块名字保证不被 mangling，entry point / override / `@binding` 变量必须放根模块

**标准化进度（时效关键）**：
- **2026-09-15** W3C GPU Web WG 接受提案 **#7310（WGSL namespaces）**；纪要："The WESL team will also be preparing a proposal based on WESL modules."
- WESL 官网现措辞："WESL extensions are **proposed WebGPU features that you can use today**."
- ⇒ 课程"非标准、社区增强、可跳过"的定性已过时，应改为"社区标准超集、正在走 W3C 提案流程"

## WESL 部分重写完成（2026-10-02）

**第8章已整章重写**，第3章补 C5，全套文案与 prompt 已同步。详见 `WESL部分评审与优化建议.md`（内含决策、产出清单、验证结果）。

### 章节顺序决策：**保持 1–30 不变，不做重排**
- 第8章留在第 8 位。理由：问题不是"位置"而是"归属"——`vec3f` 搬到第3章，剩下的是纯工程/工具链话题，放"🟣 进阶工具"教学时机恰好
- **不要重排章节**：重命名 ~27 个文件 + **侧边栏导航在 30 个文件里各复制一份** + 正文所有"第X章"交叉引用要重编，风险收益严重失衡

### 第3章新增 C5：类型简写
`vec2f`/`vec3f`/`vec4f`/`mat4x4f` 归位为 **WGSL 自带的预声明类型别名**。后续章节继续用简写。

### mini-linker 组件（可直接复用）
- `js/mini-linker.js` + `styles/mini-linker.css`
- 接入方式：`<div class="ml-container" data-ml="wesl-linker"></div>`，自动挂载
- 暴露 `window.MiniLinker = { mount, link, sources }`，`link(sources, root, flags)` 是纯函数，可在 Console 里调用
- 支持的 WESL 子集：`package::mod::{a,b}` / `package::mod::func` / `package::mod` / `super::` / 嵌套 `{}`；`@if(cond)` 挂在声明、单条语句、语句块上；条件支持 `&& || !` `( )`
- 名称改写规则：非根模块的**声明和引用**都加 `模块名_` 前缀；**根模块（`package::main`）一律保持原名**

### 验证工具（`.workbuddy/`，均可复用）
| 脚本 | 用途 |
|------|------|
| `ml-test.js` | 链接器逻辑自测，14 条断言，纯 Node 不依赖浏览器 |
| `ml-cdp-check.js` | 第8章端到端：挂载/标签页/输出残留/WebGPU 渲染，含切换 DEBUG 复测 |
| `page-check.js` | 通用页面检查：标题结构 / canvas / 控制台错误 |
| `link-check.js` | 全站内部引用完整性（会跳过代码示例里被转义的 `src="..."`） |

统一启动参数：`--headless=new --enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --allow-file-access-from-files`；**必须真实时间等待**。

### 布局坑（已修，其他章节可能同样存在）
章节 HTML 里常有两个 `<style>` 块，后者会覆盖前者的 `.container { margin-left }`，导致**正文压住左侧固定导航栏**。正确做法：`body { padding-left: 260px }` + `.container { max-width: 880px; margin: 0 auto }`。
---

## 课程现状（2026-10-02 收尾，以此为准）

**体量**：38 个页面 = 正文课程 32（前言 + 第1-30章 + 第19-pro番外）+ 附录 6。
全站 2.01 MB；正文课程汉字 188,739（讲解 129,635）+ 附录 43,083。口径由 `content-stats.js` 产出，**分两组统计，不要混算**。

**附录六页**（登记在 `nav-config.js` 的 `appendix` 阶段，序号 路/图/线/错/查/词）：
`learning-paths.html`（三条路线 + 15 题前置自测）、`knowledge-map.html`（概念依赖 SVG + 58 行复用表）、
`project-spine.html`（32 演示 → 整机模块装配表）、`debug-cookbook.html`（15 症状卡 + 23 报错 + 145 条卡壳点索引）、
`cheat-sheet.html`、`glossary.html`（186 条术语，含首次出现章节链接）。

**新增页面怎么加**：`node .workbuddy/new-page.js <输出> "<标题>" <正文片段>` → 再往 `js/nav-config.js` 加一条 → 最后 `npm run check`。
不要手抄 head/侧边栏/脚本引用。

## 回归入口：`npm run check`（= `.workbuddy/check-all.js`）

```
npm run check        # 导航 / 链接 / 标签配平 / 代码块 / WGSL编译 / 可访问性  + 体量报告
npm run check:full   # 再加 7 个 WebGPU 演示的像素级验证 + 样式指纹快照
```
判据：导航 0 孤儿页、链接 0 断链、标签 40/40 配平、590 个 `<pre>` 显示完整、
592 个代码块 → 108 可编译 **真错误 0**（52 块豁免须逐条有理由）、ARIA 38/38、视觉类样式差异 0。

**`check-all.js` 为什么是进程内 require 而不是 spawn**：本机沙箱内 `spawn/spawnSync` 一律返回 `EBUSY`（连 `cmd.exe` 都起不来）。
它接管了各脚本的 `console.log` / `process.exit` / `process.exitCode`，并挂 `beforeExit` 收尾。
注意 `process.exitCode` 在 Node 22 **不可 redefine**，只能开跑前清零、跑完再读。

## 验证工具全集（`.workbuddy/`）

| 脚本 | 用途 |
|------|------|
| `nav-audit.js` | 磁盘页面 ⇄ nav-config 登记一致性 + 孤儿页检测 |
| `link-check.js` | 全站内部引用完整性 |
| `tag-balance.js` | **标签配平**（少一个 `</em>` 会静默改掉后面内容的样式） |
| `verify-pre.js` | 每个 `<pre>` 的浏览器显示文本 vs 源码逐块比对（防 `<uniform>` 被吞） |
| `extract-code.js` | 代码块抽取分类 → `code-inventory.json` |
| `wgsl-runner.js` | 无头 Chrome + SwiftShader 逐块真实编译 → `wgsl-report.txt` |
| `wgsl-verdict.js` | 判定编译失败块是「豁免」还是「真错误」 |
| `a11y-check.js` | 38 页 ARIA 逐页断言 |
| `demo-check.js` | 把 canvas 像素读回来，统计非背景占比（证明演示真出画） |
| `style-fingerprint.js` | 计算样式快照 + `--diff`（改公共 CSS 前后各抓一次） |
| `content-stats.js` | 体量唯一口径 |
| `new-page.js` | 页面骨架生成器 |

## 三条硬教训（改工具/改内容前先读）

1. **分类器的假阴性比不校验更危险**。给 `extract-code.js` 加「C 风格伪代码」规则时，正则被 `@location(0)` 的右括号截断，
   把 35 个真模块判成伪代码（可编译数 93→63）= 静默丢掉 30 块校验。必须用**括号配平扫描 + 顶层逗号切分**，且先剥参数列表里的注释。
2. **渲染结果也要当数据验**。`</em>` 写成 `</strong>` 那个 bug，chrome 不报错、verify-pre 不报警、肉眼看不出，
   靠「某张表格颜色变了」才定位到。改公共 CSS 一律跑 `style-fingerprint` 前后比对。
3. **章节会自相矛盾**。ch30 前文刚说「必须用 `textureSampleLevel`」，后文示例就用了 `textureSample`。
   只有把代码丢进真编译器才会暴露 —— 所以新增内容必须过 `wgsl-runner`。

## 可访问性约定（`js/nav.js` 里已固化，勿重复实现）

`aria-current="page"` 当前页 ｜ 侧边栏 `aria-label="课程目录"` ｜ 装饰 emoji 一律 `aria-hidden` ｜
进度条 `role="progressbar"` + `aria-valuetext` ｜ 复制按钮 `aria-live="polite"` ｜
「跳到正文」链接由 `nav.js` 注入（`.skip-link` → `#mainContent`，`.container` 补 `id` + `tabindex="-1"`）。
**不要在页面里手写 `<nav>` / skip link / 进度条**，会破坏 38 页一致性断言。
