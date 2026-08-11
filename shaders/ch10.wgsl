// ===== chapter10：优化纹理切换——纹理图集 =====
// 顶点带位置、UV 与材质 id，片元按图集（atlas）选取子纹理。
// 该文件被 chapter10.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var tex: texture_2d<f32>;

struct VO {
    @builtin(position) pos: vec4<f32>,
    @location(0) uv: vec2<f32>,
    @location(1) worldY: f32,
    @location(2) @interpolate(flat) mid: u32
};

@vertex
fn vs(@location(0) p: vec3<f32>, @location(1) u: vec2<f32>, @location(2) m: f32) -> VO {
    var o: VO;
    o.pos = mvp * vec4<f32>(p, 1.0);
    o.uv = u;
    o.worldY = p.y;
    o.mid = u32(m);
    return o;
}

@fragment
fn fs(i: VO) -> @location(0) vec4<f32> {
    // 根据worldY决定材质：顶面用草地，侧面顶部两行也用草地
    var matId = i.mid;
    // 如果是侧面（mid=2），且 y>0.0（上半部分），改用草地(0)
    if (i.mid == 2u && i.worldY > 0.25) {
        matId = 0u;
    }
    let ts = 0.5;
    let col = f32(matId % 2u);
    let row = f32(matId / 2u);
    let off = vec2<f32>(col * ts, row * ts);
    let auv = i.uv * ts + off;
    return textureSample(tex, s, auv);
}
