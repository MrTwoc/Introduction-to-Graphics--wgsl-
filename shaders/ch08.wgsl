// ===== chapter08：linker 输出的样子 =====
//
// 这不是手写的着色器，而是「链接之后」的结果。
// 它来自 4 个 WESL 模块：
//
//   package::colors   定义调色板
//   package::noise    随机数工具
//   package::debug    @if(DEBUG) 包着的调试色
//   package::main     根模块（入口点写在这里）
//
// linker 做了三件事：
//   1. 按 import 收集模块
//   2. 把 @if 全部处理掉（该留的留，该删的删）
//   3. 给外来名字加模块前缀，防止撞名
//
// 注意几点：
//   - 输出的就是普通 WGSL，浏览器直接就能跑
//   - 里面没有 import、没有 @if，所有条件都已经翻译完毕
//   - 非根模块的名字都带上了前缀（colors_ / noise_ / debug_）
//   - 根模块的名字一个字母都没改（vs / fs / VOut）——
//     因为 JavaScript 那边要靠名字找到入口点
//
// 这个小 demo 演示的是「DEBUG 关、USE_DIRT 开」时的产物。

// ---------- 来自 package::colors ----------

const colors_GRASS: vec3f = vec3f(0.30, 0.80, 0.20);

// 开关关掉时，这个常量连「存在」都谈不上
const colors_DIRT: vec3f = vec3f(0.55, 0.35, 0.15);

// ---------- 来自 package::noise ----------

fn noise_hash21(p: vec2f) -> f32 {
    let h = dot(p, vec2f(127.1, 311.7));
    return fract(sin(h) * 43758.5453);
}

// ---------- 来自 package::main（根模块）----------

struct VOut {
    @builtin(position) pos: vec4f,
    @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VOut {
    // 一个盖住整个屏幕的三角形，用它来铺满画面
    var corners = array<vec2f, 3>(
        vec2f(-1.0, -1.0),
        vec2f( 3.0, -1.0),
        vec2f(-1.0,  3.0)
    );
    let p = corners[vi];
    var o: VOut;
    o.pos = vec4f(p, 0.0, 1.0);
    o.uv = p * 0.5 + vec2f(0.5, 0.5);
    return o;
}

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
    // GRASS 已经被改写成 colors_GRASS
    var color = colors_GRASS;
    // USE_DIRT 开着，所以这一行保留了下来
    color = colors_DIRT;
    // hash21 已经被改写成 noise_hash21
    let n = noise_hash21(input.uv * 8.0);
    color = color * (0.75 + 0.5 * n);
    // DEBUG 关着——原来这里有一行 color = debug_DEBUG_TINT;
    // 它连同整个 debug 模块一起，被 linker 彻底删掉了
    return vec4f(color, 1.0);
}
