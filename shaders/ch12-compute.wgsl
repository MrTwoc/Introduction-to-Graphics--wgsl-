// ===== chapter12：并行生成世界——计算着色器 =====
// 地形生成计算着色器：根据 (x,z) 计算高度，填充 16×16×16 方块类型。
// 该文件被 chapter12.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0)
var<storage, read_write> blockData: array<u32>;

fn terrainHeight(x: f32, z: f32) -> f32 {
    let h1 = sin(x * 0.3) * 2.0;
    let h2 = sin(z * 0.5) * 1.0;
    let h3 = sin(x * 0.7 + z * 0.7) * 0.5;
    return 8.0 + h1 + h2 + h3;
}

@compute @workgroup_size(8, 8, 8)
fn computeMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let x = id.x; let y = id.y; let z = id.z;
    if (x >= 16u || y >= 16u || z >= 16u) { return; }
    let index = x + z * 16u + y * 256u;
    if (index >= arrayLength(&blockData)) { return; }
    let gh = terrainHeight(f32(x), f32(z));
    if (f32(y) >= gh) { blockData[index] = 0u; }  // 空气
    else if (f32(y) >= gh - 1.0) { blockData[index] = 1u; }  // 草
    else if (f32(y) >= gh - 4.0) { blockData[index] = 2u; }  // 土
    else { blockData[index] = 3u; }  // 石
}
