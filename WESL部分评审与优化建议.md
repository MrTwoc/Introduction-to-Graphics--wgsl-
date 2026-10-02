# 课程 WESL 部分评审与优化建议

> 评审对象：《体素世界的光影之旅》中全部涉及 WESL 的内容（主体为第8章，另含第7、9、18章引用、导航与文案）  
> 评审依据：wesl-lang.dev 官方规范、WESL Extensions 规范页、wesl crate / npm 包发布记录、W3C GPU Web WG 2026-09-15 会议纪要  
> 评审日期：2026-10-02

---

## 一、结论速览

**方向对，事实错，覆盖面窄，时效性缺失。**

第8章把 WESL 定位成"WGSL 的超集、需要编译成 WGSL 才能运行"——这个大框架<strong>完全正确</strong>，而且类比教学的质量依旧很高。但具体到"WESL 到底新增了什么"，本章有 **3 处硬性事实错误**、**1 处语法错误**、**1 处命名错误**，并且**漏掉了 WESL 真正的三大核心特性**。整章没有任何版本号与日期，而 WESL 恰恰在过去一个月发生了定位级别的变化。

### 分项评分

| 维度              | 得分     | 说明                                       |
| --------------- | ------ | ---------------------------------------- |
| 概念框架（超集 / 编译关系） | 8 / 10 | 方向正确，TypeScript↔JavaScript 类比贴切          |
| 事实准确性           | 3 / 10 | 3 处硬错误：类型简写、`println!`、`#ifdef`          |
| 核心特性覆盖          | 2 / 10 | 三大真特性（imports / `@if` / packages）全部缺位或错位 |
| 时效性与定位          | 1 / 10 | 无任何版本与日期；"非标准、可跳过"的定性已过时                 |
| 教学表达（《我的世界》类比）  | 9 / 10 | 保持全书一贯水准，问题不在讲法而在内容                      |
| 代码示例可用性         | 2 / 10 | WESL 示例无法通过官方 linker 编译                  |
| 练习有效性           | 3 / 10 | 练习2/3 建立在错误语法之上                          |

**总体：约 3.5 / 10 —— 需要的是一次结构性重写，而不是打补丁。**

---

## 二、事实性错误（P0，必须修正）

### ❌ 错误 1：把 `vec3f` / `vec4f` / `mat4x4f` 说成"WESL 新增"

**课程原文**（chapter08.html）：

- 第328行（C1 结构图）：`+ vec3f / vec4f / mat4x4f  类型简写  ← WESL新增`
- 第676–679行（对比表）：`WESL简写，少6字符` / `WESL简写，少5字符`
- 第617、633、647行代码注释：`// WESL新增：可以用更简洁的类型别名`

**事实**：`vec2f` / `vec3f` / `vec4f` / `mat2x2f` … `mat4x4f` 是 **WGSL 规范自身的预声明类型别名（predeclared type aliases）**，写在 WGSL 标准里，与 WESL 无关。任何符合规范的 WebGPU 实现都支持，不需要任何编译工具。

**而且本章自己就存在自相矛盾**：

- 第344行表头写的是"简写（**WESL/WGSL 1.0+**）"——已察觉它属于 WGSL
- 第1043行结尾又写"WESL的类型简写（vec3f等）**在新版WGSL中也被支持**"

也就是说：C1 结构图标为"WESL新增"，C2 表头和结尾却承认是 WGSL 的。**同一章内三处说法互相打架**，这是最容易被读者抓到的破绽。

**修正方向**：从"WESL 新增特性"降级为"WGSL 标准自带的简写，本课程从现在开始统一使用"。它应该是**第3章的语法糖**，不该占据 WESL 章节的 C2 主位。

---

### ❌ 错误 2：`println!()` 被描述为 WESL 功能

**课程原文**：C3 整节（第389–444行）"println!() 调试宏——GPU版的 console.log"，以及第295、329、680、1073行等多处引用。

**事实**：**WESL 没有 `println!`，也没有任何着色器内字符串打印能力。**

- WESL 官方规范页列出的扩展只有三类：**imports / conditional compilation / packages**。没有调试打印。
- WESL 仓库中"添加 debug_printf（类似 Vulkan）"的议题（#157）状态为 **Open**。WESL 核心成员 Stefan Brandmair（stefnotch）的回复是：字符串类型的工作组成员"尚未纳入考虑范围"，属于 milestone 3/4。
- WGSL 本身也**没有 string 类型**，因此基于 `{}` 占位符的格式化打印在当前语言模型下不可能实现。

也就是说，本章花了整整一节、约 60 行篇幅、配了两个类比，去讲一个**不存在的语言特性**。

**修正方向**：这一节应改写为"**着色器里怎么调试？**"，并给出**真实可行**的方法：

1. **输出到 storage buffer 再回读**——即通过 `MAP_READ` / `COPY_DST` 把中间值写进缓冲区，在主程序里读出来打印。**这正是本项目自己在 wgpu 27 里用过的方案**（`MAP_READ` 与 `STORAGE` 不可组合，需要通过 `COPY` 中转），完全可以直接作为教学案例。
2. **`const_assert`**——编译期断言，可配合诊断信息。
3. **`wgsl-test` 的 `@test`**——WESL 生态里的 GPU 着色器测试工具。
4. **浏览器 / 驱动的验证日志**——`getCompilationInfo()` 取编译诊断。

> 附带说明：真正的着色器打印（`debugPrintfEXT` 类）在原生 Vulkan/D3D 里存在，但**不通过 WebGPU 暴露**，因此在 WebGPU 教材里不该出现。

---

### ❌ 错误 3：`#define` / `#ifdef` / `#endif` 被当作 WESL 语法

**课程原文**：C4（第446–516行）、C5（第518–573行），以及第330、681、682、1074行的多处引用。

**事实**：WESL 的"**条件翻译**（Conditional Translation）"用的是 **`@if` 属性**，不是 C 风格的预处理指令。官方规范明确写着它"*Similar to `#ifdef` (C/C++) or `#[cfg]` (Rust)*"——**"概念相似"，而不是"语法相同"**。课程把"概念相似"直接写成了"语法就是这样"。

真实语法：

```wesl
@if(debug_mode && !raytracing_disabled)
var debug_count_iterations: i32 = 0;

@if(is_2d)  alias point = vec2f;
@if(!is_2d) alias point = vec3f;

struct Line {
    start_point: point,
    end_point: point,
    @if(colored) color: vec4f,   // 属性可以直接挂在结构体成员上
}

fn fibonacci(n: u32) {
    @if(use_lookup_table) {       // 也可以挂在语句块上
        const lut = array(0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144);
        return lut[n];
    }
}
```

条件表达式支持 `&&`、`||`、`!`，开关（feature flags）由 linker 在链接时注入。

**另外：WESL 完全没有 `#define` 宏系统。** C1 结构图里那条 `+ #define / #ifdef / #endif 预处理宏  ← WESL新增` 整行都是虚构的。WESL 中最接近"宏"的是 **Const Injection**（实验性）——通过 `import constants::X` 从宿主（Rust/JS）注入常量，机制与文本替换完全不同。

**修正方向**：C4 改写为"条件翻译 `@if`"，用真实语法重写全部示例；C5 整节应删除或改写为 Const Injection（并明确标注实验性）。

---

### ❌ 错误 4：`import` 示例语法不完整

**课程原文**（第1004行）：`import math_utils::{rotateY, translate};`

**事实**：WESL 的模块路径必须落在模块层级里。应用自身的模块带保留前缀 `package::`，外部库带包名：

```wesl
import package::math_utils::{rotateY, translate};  // 应用自己的模块
import sdf::primitives::box;                       // 来自 sdf 库
import random_wgsl::pcg_2u_3f;                     // 来自 npm/cargo 库
import super::util;                                // 同级模块
import package::animals::{ bird, mammals::{ dog, cat } };  // 嵌套导入
```

另外两条课程没说、但很关键：

- **`import` 语句必须放在文件顶部**；
- 除 `import` 外，还可以在**任意可以使用标识符的位置直接写限定名**（如 `super::util::foo()`、`math::constants::PI`），且**不需要对应的 import 语句**。

**修正方向**：改用 `package::` 前缀，补充 `super::` / 嵌套 / 限定名三点。

---

### ❌ 错误 5：工具名 "wesl-js" 不准确

**课程原文**（第700、899行）："WESL需要通过编译器(**wesl-js**)转换为WGSL"。

**事实**：`wesl-js` 是 GitHub 仓库名。**实际安装的包名是 `wesl`**：

| 生态                      | 包名                                                       | 最新版本               |
| ----------------------- | -------------------------------------------------------- | ------------------ |
| JavaScript / TypeScript | `wesl`（npm）                                              | 0.7.31（2026-09-01） |
| Rust                    | `wesl`（crates.io）                                        | 0.4.4（2026-08-23）  |
| 打包/插件                   | `wesl-packager` / `wesl-plugin`（Vite / Rollup / Webpack） | 0.7.30 / 0.6.81    |

另需注意：linker 同时提供 **构建期** 与 **运行期** 两种用法——官方原话是 "Use them at runtime or at build time"。课程的"必须先编译"表述只覆盖了构建期一半。

---

## 三、核心遗漏（P1，应补全）

### 3.1 三大真·核心特性全部缺位

WESL 官方对"它加了什么"的标准答案只有三条：

> **imports** — split shaders into modular, reusable files  
> **conditional compilation** — configure shader variants at build time or runtime  
> **packages** — share shader libraries on npm and cargo

课程的情况是：**imports 出现在"卡壳点5"角落里**（且语法有误）、**conditional compilation 被错写成 `#ifdef`**、**packages 一次都没提**。相当于把 WESL 的三大卖点讲成了一个。

### 3.2 模块层级体系（完全未提）

WESL 的模块系统有一套完整规则，这才是它区别于"文本拼接"的地方：

- 文件/目录名**自动映射**成模块路径，分隔符是 `::`
- `package::` = 应用自身模块的根前缀
- npm 包 / cargo crate 名列在包名之后，如 `sdf::primitives::box`
- `super::` 表示向上一层
- 链接从"**应用根模块**（application root module）"开始，**只打包被传递引用的模块**（即天然的 tree-shaking / 死代码消除）
- 根模块中的名字**保证不会被重命名**（mangling）；需要暴露给宿主代码的元素（entry point、override、`@binding` 变量）必须放在根模块

最后这条尤其值得讲——它解释了"为什么 `@vertex`/`@fragment` 函数必须写在主文件里"。

### 3.3 库生态（完全未提）

- **`lygia`**——知名 GLSL 着色器库，WESL 官方点名的示例库
- **`random_wgsl`**——随机数库，官方首页 live example 用的就是它（`import random_wgsl::pcg_2u_3f;`）
- 库可以**跨 npm / cargo 双发布**

### 3.4 工具链生态（完全未提）

| 工具                                | 作用                                     |
| --------------------------------- | -------------------------------------- |
| `wgsl-test`                       | GPU 着色器测试，`@test` 注解 + CLI + vitest 集成 |
| `wgsl-studio`                     | VS Code 扩展：测试运行器 + 着色器预览               |
| `wgsl-play`                       | 实时渲染着色器的 Web Component                 |
| `wgsl-edit`                       | 带语法高亮与 lint 的 Web Component 编辑器        |
| `wgsl-analyzer`                   | 语言服务器（IDE 支持，开发中）                      |
| `lezer-wesl` / `tree-sitter-wesl` | 语法高亮                                   |
| **linker 体积 < 20 KB**             | 关键卖点：小到可以嵌进编辑器和网页                      |

### 3.5 其他未提

- **文件扩展名 `.wesl`**（与 `.wgsl` 并存；**已有 `.wgsl` 文件可以原样使用**）
- **实验特性**：generics（用户自定义类型生成器与泛型函数）、eval / `@const` 属性（CPU 端预计算）、`@else`
- **宿主常量注入**：`import constants::...`，从 Rust/JS 注入 `int` / `float` / `string` 常量
- **真实采用方**：**Bevy**、TypeGPU、@timefold/webgpu——对用户（Bevy 引擎开发者）来说这条尤其相关
- **Go 生态**：`wesl-go`（通过内嵌 JS 运行时转译，无需 Node）

---

## 四、时效性与定性问题（P1）

### 4.1 全课程零版本、零日期

第8章通篇没有出现任何一个版本号或时间点。对于一个"2025 年 2 月发布 0.1.1、2026 年 8 月起周下载量从 4000 跳到 3 万+"（Rust crate 口径）的**高速演进**项目，这是硬伤——读者无从判断自己看到的信息是哪个时间点的。

**建议**：在章节开头加一个"**信息时效**"小框，列出 `wesl` 包/crate 版本号与核对日期，并注明"WESL 迭代很快，请以官网为准"。

### 4.2 "非标准、可跳过"的定性已经过时

课程反复强调（第240、1023–1044、1075行）：

> "**重要提醒：WESL 非 WebGPU 官方标准，掌握 WGSL 才是通用基础。**"  
> "WESL 作为**社区增强语言**存在，而不是官方标准。"

这个说法在**事实层面仍然成立**（WESL 确实还不是官方标准），但**定性层面已经落后于现实**：

- **2026-09-15**，W3C GPU Web WG 的 WGSL 会议上，提案 **#7310「Add proposal for WGSL namespaces」被正式接受为 proposal**（RESOLVED: accept as proposal）。会议纪要明确记载：**"The WESL team will also be preparing a proposal based on WESL modules."**——即 WESL 的模块系统正在**直接走进 W3C 标准化流程**。
- WESL 官网现在的官方措辞是：**"WESL extensions are proposed WebGPU features that you can use today."**（WESL 的扩展是**你已经可以使用的、正在提案中的 WebGPU 特性**。）

也就是说，两边正在**相向而行**：WGSL 自己要加 namespaces，WESL 要以 modules 形态提案。课程把它描述成"社区山寨扩展、了解一下就行"，已经不是 2026 年的准确图景了。

**建议的重新定性**：

> *WESL 是 WGSL 的社区标准超集。它的核心扩展（模块、条件翻译、包）目前正以提案形式进入 W3C 标准化流程，同时已经可以在今天的项目中使用。本课程仍以标准 WGSL 为主线，但你需要知道这条路正在往哪走。*

同时，第1023–1036行"卡壳点6"给出的**理由是错的**：它说 WESL 的 `println!()` 和条件编译"增加了复杂性，可能不满足简洁性要求"。而 `println!` 根本不是 WESL 特性。真实的理由是：**WGSL 追求跨实现的一致性、确定性与最小实现成本；WESL 的模块/条件翻译需要引入链接期概念，属于语言层面的较大变更，因此走提案流程推进。** 这样解释才对，也更尊重读者智商。

---

## 五、影响面清单

| 文件                 | 位置                        | 问题                                                   |
| ------------------ | ------------------------- | ---------------------------------------------------- |
| **chapter08.html** | 全章（196 处匹配）               | 核心问题，需结构性重写                                          |
| chapter07.html     | 第815行                     | 前向引用"体验更便捷的语法和**调试宏**"                               |
| chapter09.html     | 第228行                     | 回顾"学会了调试宏 `println!` 和条件编译 `#ifdef`"                 |
| chapter18.html     | 第956–993行                 | "C8（可选）WESL版本对比"——**方向基本正确**，仅需修正 import 语法与补充 `@if` |
| preface.html       | 第591、726行                 | 副标题 + 阶段描述（措辞笼统，可借机精确化）                              |
| readme.md          | 第1、47、97行                 | 副标题 + "WESL 超集（**调试宏、条件编译**）"                        |
| nav-config.json    | 第3行                       | `courseSubtitle`                                     |
| js/common.js       | 第48行                      | 导航标题（标题本身可保留）                                        |
| index.html         | TOC 相关行                   | 章节目录中的描述文案                                           |
| **课程prompt.md**    | 第40、149、153、155、157、159行等 | **根因**：原始生成 prompt 本身就写错了特性清单，并指示"必须警告非官方标准"         |

> 注：第8章的 196 处匹配中包含大量 `vec3f` 用法——这些用法本身**在 WGSL 里是合法的**，只有"标注为 WESL 新增"这件事是错的。

---

## 六、优化建议（按优先级）

### P0 — 纠错（不改结构，先止血）

1. **删除** C1 结构图中 `+ vec3f/vec4f/mat4x4f 类型简写`、`+ #define/#ifdef/#endif 预处理宏` 两行
2. **改写** C1 结构图剩下的三行，改为 WESL 真实特性：
   ```
   + imports 模块导入（:: 路径）           ← WESL新增
   + @if(...) 条件翻译                     ← WESL新增
   + packages 包（npm / cargo）            ← WESL新增
   ```
3. **删除** C5 整节（`#define` 宏定义），**重写** C4（`#ifdef` → `@if`）
4. **重写** C3：从"println! 调试宏"改为"**着色器调试的四种真实手段**"（storage buffer 回读 / `const_assert` / `wgsl-test` / 编译诊断）
5. 修正 `import` 示例为 `package::` 前缀
6. 全文替换 `wesl-js` → `wesl`（npm 包 / crate），并补一句"构建期或运行期均可链接"
7. **同步修正** chapter07 / chapter09 / readme.md 中被动继承的同类错误

### P1 — 补全核心特性（重排 C1–C6）

建议新结构：

| 小节 | 新内容                                                                                  |
| -- | ------------------------------------------------------------------------------------ |
| C1 | WESL 是什么——超集关系 + **它现在正走在 W3C 提案路上**                                                 |
| C2 | **imports**：`::` 路径、`package::` / `super::` / 嵌套、限定名、根模块规则                           |
| C3 | **`@if` 条件翻译**：真实语法、布尔表达式、挂在声明/成员/语句块上                                               |
| C4 | **packages**：npm / cargo 双发布、`lygia` 与 `random_wgsl`                                 |
| C5 | **工具链**：linker < 20KB、Vite/Webpack/Rollup 插件、wgsl-test / wgsl-studio / wgsl-analyzer |
| C6 | 逐行对比：把第6章代码**真正用 WESL 语法**改写（拆模块 + `@if`），而不是只把 `vec4<f32>` 换成 `vec4f`               |

### P2 — 时效性与定位

1. 每章开头加"信息时效"框（版本号 + 核对日期）
2. 重写"卡壳点6"的**理由**（见 4.2），并把定性从"社区山寨、可跳过"上调为"社区标准超集、正在标准化"

### P3 — 教学机会（本项目独有）

1. **用我们自己的 `js/shader-playground.js` 讲清楚"linker 到底做了什么"。**  
   该组件目前的实现方式是：**在用户代码前面自动拼接一段公共 header（`Params` 结构体 + `@group/@binding` 声明），再把用户写的简化代码补全成合法 WGSL，最后交给 `createShaderModule`。** 这本质上就是一个**极简版 WESL linker 的雏形**——模块拼接 + 名称补全 + 编译期组合。

   可以做一个"mini-linker"演示块，让学生亲眼看到：
   ```
   你写的（WESL 风格）           →  linker 处理后交给浏览器（纯 WGSL）
   ------------------------------+------------------------------------
   ```


````
import package::common::Params; |  struct Params { resolution: vec2f, ... };
fn fs() { ... }                 |  @group(0) @binding(0) var<uniform> params: Params;
                                |  @fragment fn fs() { ... }
```

这比任何类比都更能解释"为什么 WESL 需要编译"。而且它**已经写好了**，只需要加一层可视化。
````

11\. **`@test` 与练习结合**：练习目前是"读代码找错"，可以借用 `wgsl-test` 的思路改成"给一个着色器写一个 `@test` 断言"。

1. **补一个"WESL 真跑起来"的最小可运行示例**——用 `wesl` npm 包在页面里做**运行期链接**（官网首页的 live example 就是这么做的）。目前第8章的 demo 只有一句"WESL 需要编译工具"，学生看不到实际效果。

---

## 七、验证方式

| 项目             | 验证方法                                             |
| -------------- | ------------------------------------------------ |
| 修正后的 WESL 示例语法 | 用 `wesl` npm 包（0.7.x）运行期链接，确认输出合法 WGSL           |
| `@if` 示例       | 传不同 feature flags（如 `DEBUG=true/false`），确认输出随之变化 |
| 避免再次误标 WGSL 特性 | 对照 WGSL 规范 §Predeclared Types 确认别名清单             |
| 避免再次虚构特性       | 对照 wesl-lang.dev「WESL Extensions」页面逐条核对          |
| 时效性            | 每季度核对 `wesl` npm / crate 版本号与官网用例                |
| 页面渲染           | 沿用 `.workbuddy/pg-cdp-check.js` 的 CDP 无头验证流程     |

---

## 八、待确认事项

1. **第8章是重写还是精简？**
   - **方案A（推荐）**：按 6 节结构重写，保留《我的世界》类比风格，把"WESL 真实特性"讲透
   - **方案B**：把第8章降级为附录页，主课程 30 章保持纯 WGSL
2. **是否把第8章的位置从"进阶工具"前移到第3章之后？** 因为真正的语法糖（`vec3f`）其实是 WGSL 自带，早讲更自然；WESL 专题则更适合放到第20–25章着色器深入之后。
3. **是否更新 `课程prompt.md`？** 它是根因文件，不改的话未来任何"按 prompt 重新生成"都会再次引入同样的错误。
4. **是否落地 P3-10 的 mini-linker 演示？** 需要复用 `js/shader-playground.js` 的 header 拼接逻辑，属于增量开发。

---

## 附：核心事实速查（供改稿时直接引用）

**WESL 官方三大扩展**（wesl-lang.dev）

1. imports — 把着色器拆成模块化、可复用的文件
2. conditional compilation — 在构建期或运行期配置着色器变体
3. packages — 在 npm 和 cargo 上共享着色器库

**WESL 明确没有的东西**

- ❌ `println!` 或任何字符串打印（议题 #157 仍 Open；WGSL/WESL 均无 string 类型）
- ❌ `#define` 宏系统
- ❌ `#ifdef` / `#endif` 预处理指令（正确写法是 `@if(...)` 属性）

**WESL 确实有、课程漏掉的东西**

- ✅ `::` 模块路径、`package::` / `super::` / 嵌套导入 / 限定名
- ✅ linker 可从构建期或运行期调用；linker 体积 < 20 KB
- ✅ Vite / Webpack / Rollup 插件
- ✅ `wgsl-test` / `wgsl-studio` / `wgsl-play` / `wgsl-edit` / `wgsl-analyzer`
- ✅ `lygia`、`random_wgsl` 库；npm / cargo 双发布
- ✅ `.wesl` 扩展名（已有 `.wgsl` 文件可原样使用）
- ✅ 实验特性：generics、eval / `@const`、`@else`
- ✅ 采用方：**Bevy**、TypeGPU、@timefold/webgpu

**WGSL 自带、被课程误标为 WESL 的东西**

- `vec2f` / `vec3f` / `vec4f` / `mat4x4f` 等预声明类型别名

**标准化进程**

- 2026-09-15，W3C GPU Web WG 接受提案 #7310（WGSL namespaces）
- 同次会议记录：WESL 团队将提交基于 WESL modules 的提案
