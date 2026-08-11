// ===== chapter15：光与影的数学——法线与光照 =====
// 法线漫反射光照，按面方向着色，环境光与漫反射光来自 lightDir uniform。
// 该文件被 chapter15.html 通过 fetch 加载；若 fetch 失败（如本地 file:// 双击打开），
// HTML 内会回退到内联字符串，保证 demo 仍可运行。

@group(0) @binding(0) var<uniform> mvp: mat4x4<f32>;
@group(0) @binding(1) var<uniform> lightDir: vec4<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) color: vec3<f32>,
    @location(1) normal: vec3<f32>
};

@vertex
fn vertexMain(
    @location(0) localPos: vec3<f32>,
    @location(1) normal: vec3<f32>
) -> VertexOutput {
    var output: VertexOutput;
    output.position = mvp * vec4<f32>(localPos, 1.0);
    output.normal = normal;

    // 根据面的方向设置不同的基础颜色
    if (normal.y > 0.5) {
        output.color = vec3<f32>(0.4, 0.9, 0.3);  // 上面：亮绿色
    } else if (normal.y < -0.5) {
        output.color = vec3<f32>(0.5, 0.3, 0.1);  // 下面：棕色
    } else if (normal.z > 0.5) {
        output.color = vec3<f32>(0.3, 0.8, 0.2);  // 前面：绿色
    } else if (normal.z < -0.5) {
        output.color = vec3<f32>(0.2, 0.6, 0.1);  // 后面：深绿色
    } else if (normal.x > 0.5) {
        output.color = vec3<f32>(0.25, 0.7, 0.15); // 右面：中绿色
    } else {
        output.color = vec3<f32>(0.15, 0.5, 0.1);  // 左面：暗绿色
    }

    return output;
}

@fragment
fn fragmentMain(@location(0) color: vec3<f32>, @location(1) normal: vec3<f32>) -> @location(0) vec4<f32> {
    let ld = normalize(lightDir.xyz);
    let ndotl = max(dot(normalize(normal), ld), 0.0);
    let ambient = lightDir.w;
    let finalColor = color * (ambient + (1.0 - ambient) * ndotl);
    return vec4<f32>(finalColor, 1.0);
}
