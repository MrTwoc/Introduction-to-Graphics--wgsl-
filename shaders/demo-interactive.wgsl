// ===== demo-interactive：可交互的 3D 演示着色器 =====
// 带法线矩阵变换的朗伯光照着色器，通过 uniform 传入 mvp / 法线矩阵 / 光源 / 基础色。
// 该文件被 demo-interactive.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

struct Uniforms {
    mvp: mat4x4<f32>,
    normalMatrix: mat4x4<f32>,
    lightDir: vec3<f32>,
    _pad1: f32,
    baseColor: vec3<f32>,
    _pad2: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;

struct VSOut {
    @builtin(position) pos: vec4<f32>,
    @location(0) normal: vec3<f32>,
};

@vertex
fn vs(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>) -> VSOut {
    var o: VSOut;
    o.pos = u.mvp * vec4<f32>(position, 1.0);
    o.normal = (u.normalMatrix * vec4<f32>(normal, 0.0)).xyz;
    return o;
}

@fragment
fn fs(i: VSOut) -> @location(0) vec4<f32> {
    let n = normalize(i.normal);
    let l = normalize(u.lightDir);
    let ndl = max(dot(n, l), 0.0);
    let ambient = vec3<f32>(0.15);
    let diffuse = ndl * vec3<f32>(0.85);
    return vec4<f32>((ambient + diffuse) * u.baseColor, 1.0);
}
