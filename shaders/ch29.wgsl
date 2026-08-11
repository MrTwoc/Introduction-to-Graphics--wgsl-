// ===== chapter29：纹理压缩与内存优化 =====
// 顶点带 UV，片元从纹理采样输出。
// 该文件被 chapter29.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var texSampler: sampler;
@group(0) @binding(2) var texView: texture_2d<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>
};

@vertex
fn vertexMain(
    @location(0) pos: vec3<f32>,
    @location(1) uv: vec2<f32>
) -> VertexOutput {
    var output: VertexOutput;
    output.position = mvp * vec4<f32>(pos, 1.0);
    output.uv = uv;
    return output;
}

@fragment
fn fragmentMain(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
    return textureSample(texView, texSampler, uv);
}
