// ===== chapter08：WGSL的超集——WESL 登场 =====
// 本 demo 的互动着色器与 chapter07 相同（彩色旋转立方体）。
// 该文件被 chapter08.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;

struct VO {
    @builtin(position) pos: vec4<f32>,
    @location(0) col: vec3<f32>
};

@vertex
fn vs(@location(0) p: vec3<f32>, @location(1) c: vec3<f32>) -> VO {
    var o: VO;
    o.pos = mvp * vec4<f32>(p, 1.0);
    o.col = c;
    return o;
}

@fragment
fn fs(i: VO) -> @location(0) vec4<f32> {
    return vec4<f32>(i.col, 1.0);
}
