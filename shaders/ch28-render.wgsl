// ===== chapter28：GPU端剔除——让GPU自己决定 =====
// 渲染着色器：顶点经 mvp 变换，输出 UV，片元输出 color uniform。
// 该文件被 chapter28.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var<uniform> color: vec4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>
};

@vertex
fn vertexMain(
    @location(0) pos: vec3<f32>
) -> VertexOutput {
    var output: VertexOutput;
    output.position = mvp * vec4<f32>(pos, 1.0);
    output.uv = pos.xy * 0.5 + 0.5;
    return output;
}

@fragment
fn fragmentMain(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
    return color;
}
