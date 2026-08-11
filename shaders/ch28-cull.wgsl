// ===== chapter28：GPU端剔除——让GPU自己决定（剔除计算着色器）=====
// 在 GPU 上按视锥体剔除对象，通过原子计数器写入 drawArgs。
// 该文件被 chapter28.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

struct ObjectInfo {
    center: vec3<f32>,
    radius: f32,
};

struct DrawArgs {
    vertexCount: u32,
    instanceCount: u32,
    firstVertex: u32,
    firstInstance: u32,
};

@group(0) @binding(0) var<storage, read> objects: array<ObjectInfo>;
@group(0) @binding(1) var<storage, read_write> drawArgs: array<DrawArgs>;
@group(0) @binding(2) var<storage, read_write> counter: atomic<u32>;
@group(0) @binding(3) var<uniform> frustumPlanes: array<vec4<f32>, 6>;

fn isInsideFrustum(center: vec3<f32>, radius: f32) -> bool {
    for (var i = 0u; i < 6u; i++) {
        let dist = dot(frustumPlanes[i].xyz, center) + frustumPlanes[i].w;
        if (dist < -radius) {
            return false;
        }
    }
    return true;
}

@compute @workgroup_size(64)
fn cullMain(@builtin(global_invocation_id) gid: vec3<u32>) {
    let idx = gid.x;
    if (idx >= arrayLength(&objects)) { return; }

    let obj = objects[idx];
    if (isInsideFrustum(obj.center, obj.radius)) {
        let slot = atomicAdd(&counter, 1u);
        drawArgs[slot].vertexCount = 36u;
        drawArgs[slot].instanceCount = 1u;
        drawArgs[slot].firstVertex = 0u;
        drawArgs[slot].firstInstance = slot;
    }
}
