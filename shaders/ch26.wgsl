// ===== chapter26：LOD技术——用距离换性能 =====
// 通过 mvp + color uniform，顶点带法线，片元做朗伯光照。
// 该文件被 chapter26.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var<uniform> color: vec4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) normal: vec3<f32>
};

@vertex
fn vertexMain(
    @location(0) localPos: vec3<f32>,
    @location(1) normal: vec3<f32>
) -> VertexOutput {
    var output: VertexOutput;
    output.position = mvp * vec4<f32>(localPos, 1.0);
    output.normal = normal;
    return output;
}

@fragment
fn fragmentMain(@location(0) normal: vec3<f32>) -> @location(0) vec4<f32> {
    let lightDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
    let ndotl = max(dot(normalize(normal), lightDir), 0.0);
    let ambient = 0.3;
    let lit = ambient + (1.0 - ambient) * ndotl;
    return vec4<f32>(color.rgb * lit, color.a);
}
