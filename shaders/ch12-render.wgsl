// ===== chapter12：并行生成世界——计算着色器（渲染部分）=====
// 实例化渲染地形方块，按方块类型着色，带简单朗伯光照。
// 该文件被 chapter12.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

struct Uniforms { mvp: mat4x4<f32>, camPos: vec3<f32> };
@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> blockData: array<u32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec3<f32>,
    @location(1) normal: vec3<f32>
};

@vertex
fn vertexMain(
    @location(0) localPos: vec3<f32>,      // 立方体模板顶点
    @location(1) normal: vec3<f32>,         // 立方体模板法线
    @location(2) instanceOffset: vec3<f32>, // 实例位置偏移
    @builtin(instance_index) iid: u32       // 实例编号
) -> VertexOutput {
    // 从instanceOffset获取方块在16×16×16中的坐标
    let bx = instanceOffset.x;
    let by = instanceOffset.y;
    let bz = instanceOffset.z;

    // 计算方块在storage buffer中的索引
    let blockIdx = u32(bx) + u32(bz) * 16u + u32(by) * 256u;
    let blockType = blockData[blockIdx];

    // 世界坐标 = 方块位置 + 局部顶点偏移
    let worldPos = vec3<f32>(bx, by, bz) + localPos;

    var output: VertexOutput;
    output.position = uniforms.mvp * vec4<f32>(worldPos, 1.0);
    output.normal = normal;

    // 根据方块类型着色
    if (blockType == 1u) { output.color = vec3<f32>(0.3, 0.75, 0.2); }      // 草
    else if (blockType == 2u) { output.color = vec3<f32>(0.55, 0.35, 0.2); }  // 土
    else if (blockType == 3u) { output.color = vec3<f32>(0.5, 0.5, 0.5); }    // 石
    else { output.color = vec3<f32>(0.3, 0.3, 0.3); }                          // 默认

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
