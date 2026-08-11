// ===== chapter27：视锥体剔除——不画看不见的东西 =====
// 通过 mvp + color uniform，顶点带法线，片元做朗伯光照。
// 该文件被 chapter27.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var<uniform> color: vec4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) normal: vec3<f32>
};

@vertex
fn vertexMain(@location(0) pos: vec3<f32>, @location(1) norm: vec3<f32>) -> VertexOutput {
    var o: VertexOutput;
    o.position = mvp * vec4<f32>(pos, 1.0);
    o.normal = norm;
    return o;
}

@fragment
fn fragmentMain(@location(0) normal: vec3<f32>) -> @location(0) vec4<f32> {
    let lightDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
    let ndotl = max(dot(normalize(normal), lightDir), 0.0);
    let lit = 0.3 + 0.7 * ndotl;
    return vec4<f32>(color.rgb * lit, color.a);
}
