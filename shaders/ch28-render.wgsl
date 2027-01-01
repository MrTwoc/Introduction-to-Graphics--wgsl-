// ===== chapter28：GPU端剔除——渲染着色器 =====
// 所有物体共用同一个立方体网格，通过 instance_index 查 visibleList，
// 再用 objects[索引] 取出每个实例的位置（vertex pulling）。
// 该文件被 chapter28.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

struct ObjectInfo {
    center: vec3<f32>,
    radius: f32,
};

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
};

@group(0) @binding(0) var<uniform> viewProj: mat4x4<f32>;
@group(0) @binding(1) var<storage, read> objects: array<ObjectInfo>;
@group(0) @binding(2) var<storage, read> visibleList: array<u32>;
@group(0) @binding(3) var<uniform> color: vec4<f32>;

@vertex
fn vertexMain(
    @location(0) pos: vec3<f32>,
    @builtin(instance_index) instanceIndex: u32
) -> VertexOutput {
    let obj = objects[visibleList[instanceIndex]];
    var result: VertexOutput;
    result.position = viewProj * vec4<f32>(pos + obj.center, 1.0);
    return result;
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
    return color;
}
