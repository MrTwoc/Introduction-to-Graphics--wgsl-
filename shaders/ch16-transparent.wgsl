// ===== chapter16：优化渲染成本（上）——Early-Z（透明物体）=====
// 透明物体渲染：实例化 + 朗伯光照，alpha 来自每实例属性。
// 该文件被 chapter16.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec4<f32>,
    @location(1) normal: vec3<f32>
};

@vertex
fn vertexMain(
    @location(0) localPos: vec3<f32>,
    @location(1) normal: vec3<f32>,
    @location(2) instanceOffset: vec3<f32>,
    @location(3) instanceColor: vec3<f32>,
    @location(4) instanceAlpha: f32
) -> VertexOutput {
    let worldPos = localPos + instanceOffset;
    var output: VertexOutput;
    output.position = mvp * vec4<f32>(worldPos, 1.0);
    output.normal = normal;
    output.color = vec4<f32>(instanceColor, instanceAlpha);
    return output;
}

@fragment
fn fragmentMain(@location(0) color: vec4<f32>, @location(1) normal: vec3<f32>) -> @location(0) vec4<f32> {
    let lightDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
    let ndotl = max(dot(normalize(normal), lightDir), 0.0);
    let ambient = 0.35;
    let finalColor = color.rgb * (ambient + (1.0 - ambient) * ndotl);
    return vec4<f32>(finalColor, color.a);
}
