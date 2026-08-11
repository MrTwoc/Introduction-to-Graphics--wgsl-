// ===== chapter19：终极实战——门格海绵（计算着色器）=====
// 并行判定每个体素是否属于门格海绵，写入 storage buffer。
// 该文件被 chapter19.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<storage, read_write> voxelData: array<u32>;
@group(0) @binding(1) var<uniform> params: vec4<f32>;

fn isMengerSponge(x: u32, y: u32, z: u32, iterations: u32) -> bool {
    var cx = x;
    var cy = y;
    var cz = z;

    for (var i = 0u; i < iterations; i++) {
        let localX = cx % 3u;
        let localY = cy % 3u;
        let localZ = cz % 3u;

        var middleCount = 0u;
        if (localX == 1u) { middleCount++; }
        if (localY == 1u) { middleCount++; }
        if (localZ == 1u) { middleCount++; }

        if (middleCount >= 2u) {
            return false;
        }

        cx = cx / 3u;
        cy = cy / 3u;
        cz = cz / 3u;
    }

    return true;
}

@compute @workgroup_size(4, 4, 4)
fn computeMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let gridSize = u32(params.x);
    let iterations = u32(params.y);

    let x = id.x;
    let y = id.y;
    let z = id.z;

    if (x >= gridSize || y >= gridSize || z >= gridSize) {
        return;
    }

    let index = x + y * gridSize + z * gridSize * gridSize;

    if (isMengerSponge(x, y, z, iterations)) {
        voxelData[index] = 1u;
    } else {
        voxelData[index] = 0u;
    }
}
