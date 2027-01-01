// ===== chapter28：GPU端剔除——计算着色器 =====
// cullMain 并行剔除并压缩可见索引；finalizeMain 把原子计数写入唯一的 DrawArgs。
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
@group(0) @binding(1) var<storage, read_write> visibleList: array<u32>;
@group(0) @binding(2) var<storage, read_write> counter: atomic<u32>;
@group(0) @binding(3) var<uniform> frustumPlanes: array<vec4<f32>, 6>;
@group(0) @binding(4) var<uniform> params: vec4<u32>;
@group(0) @binding(5) var<storage, read_write> drawArgs: DrawArgs;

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
    if (idx >= params.x) { return; }

    let obj = objects[idx];
    if (isInsideFrustum(obj.center, obj.radius)) {
        let slot = atomicAdd(&counter, 1u);
        visibleList[slot] = idx;
    }
}

@compute @workgroup_size(1)
fn finalizeMain() {
    drawArgs.instanceCount = atomicLoad(&counter);
}
