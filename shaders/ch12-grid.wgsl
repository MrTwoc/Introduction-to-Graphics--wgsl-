// ===== chapter12：网格线辅助着色器 =====
// 简单网格线，片元输出半透明暗色。
// 该文件被 chapter12.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@vertex
fn vs(@location(0) p: vec3<f32>) -> @builtin(position) vec4<f32> {
    return vec4<f32>(p, 1.0);
}

@fragment
fn fs() -> @location(0) vec4<f32> {
    return vec4<f32>(0.2, 0.2, 0.25, 0.4);
}
