// ===== chapter09：给方块穿衣服——纹理采样 =====
// 顶点带颜色与 UV，片元在颜色与纹理颜色之间混合。
// 该文件被 chapter09.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var tex: texture_2d<f32>;

struct VO {
    @builtin(position) pos: vec4<f32>,
    @location(0) col: vec3<f32>,
    @location(1) uv: vec2<f32>
};

@vertex
fn vs(@location(0) p: vec3<f32>, @location(1) c: vec3<f32>, @location(2) u: vec2<f32>) -> VO {
    var o: VO;
    o.pos = mvp * vec4<f32>(p, 1.0);
    o.col = c;
    o.uv = u;
    return o;
}

@fragment
fn fs(i: VO) -> @location(0) vec4<f32> {
    let tc = textureSample(tex, samp, i.uv);
    return mix(vec4<f32>(i.col, 1.0), tc, 0.7);
}
