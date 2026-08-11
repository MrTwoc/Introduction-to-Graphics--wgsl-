// ===== chapter05：从三角形到立方体 =====
// 线框立方体：顶点通过 MVP uniform 变换，片元输出草绿色。
// 该文件被 chapter05.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;

@vertex
fn vertexMain(@location(0) pos: vec3<f32>) -> @builtin(position) vec4<f32> {
    return mvp * vec4<f32>(pos, 1.0);
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(0.3, 0.8, 0.2, 1.0);
}
