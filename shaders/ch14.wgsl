// ===== chapter14：极速绘制——实例化渲染 =====
// 实例化渲染，按实例编号生成不同颜色，带简单朗伯光照。
// 该文件被 chapter14.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec3<f32>,
    @location(1) normal: vec3<f32>
};

@vertex
fn vertexMain(
    @location(0) localPos: vec3<f32>,
    @location(1) normal: vec3<f32>,
    @location(2) instanceOffset: vec3<f32>,
    @builtin(instance_index) iid: u32
) -> VertexOutput {
    let worldPos = localPos + instanceOffset;

    var output: VertexOutput;
    output.position = mvp * vec4<f32>(worldPos, 1.0);
    output.normal = normal;

    // 根据实例编号生成不同颜色
    let r = f32(iid % 10u) / 10.0;
    let g = 0.3 + f32(iid % 7u) / 10.0;
    let b = 0.2 + f32(iid % 5u) / 10.0;
    output.color = vec3<f32>(r, g, b);

    return output;
}

@fragment
fn fragmentMain(@location(0) color: vec3<f32>, @location(1) normal: vec3<f32>) -> @location(0) vec4<f32> {
    let lightDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
    let ndotl = max(dot(normalize(normal), lightDir), 0.0);
    let ambient = 0.35;
    let finalColor = color * (ambient + (1.0 - ambient) * ndotl);
    return vec4<f32>(finalColor, 1.0);
}
