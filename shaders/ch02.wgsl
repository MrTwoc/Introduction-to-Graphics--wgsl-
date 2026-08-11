// ===== chapter02：初识WGSL——绘制第一个彩色三角形 =====
// 静态红色三角形，顶点扩展为齐次坐标，片元输出纯红色。
// 该文件被 chapter02.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@vertex
fn vertexMain(@location(0) pos: vec2<f32>) -> @builtin(position) vec4<f32> {
    return vec4<f32>(pos.x, pos.y, 0.0, 1.0);
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(1.0, 0.0, 0.0, 1.0);
}
