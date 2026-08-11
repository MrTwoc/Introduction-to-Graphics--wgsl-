// ===== chapter03：WGSL基础语法——变量、向量与常量 =====
// 通过 params uniform 控制偏移与缩放，绘制三角形。
// 该文件被 chapter03.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> params: vec4<f32>;
// params.x = offsetX, params.y = offsetY, params.z = scale

@vertex
fn vertexMain(@location(0) pos: vec2<f32>) -> @builtin(position) vec4<f32> {
    let offset = vec2<f32>(params.x, params.y);
    let scale = params.z;
    let newPos = pos * scale + offset;
    return vec4<f32>(newPos.x, newPos.y, 0.0, 1.0);
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(0.3, 0.8, 0.2, 1.0);
}
