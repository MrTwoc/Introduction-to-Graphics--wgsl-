// lighting.wesl —— 光照模块：@if 开关与 constants:: 注入都在这里
// 模块路径：package::lighting
import package::noise::hash21;

const LIGHT_DIRS: array<vec3f, 4> = array<vec3f, 4>(
  vec3f(0.40, 0.80, 0.45),
  vec3f(-0.60, 0.25, 0.30),
  vec3f(0.15, 0.45, -0.85),
  vec3f(-0.20, 0.60, -0.50),
);

fn shade(normal: vec3f, albedo: vec3f, seed: vec2f) -> vec3f {
  // 1) 四个方向光取平均，再加一点点基础环境光
  var acc = albedo * 0.18;
  for (var i = 0u; i < 4u; i = i + 1u) {
    let ndotl = max(dot(normal, normalize(LIGHT_DIRS[i])), 0.0);
    acc = acc + albedo * ndotl * 0.30;
  }

  @if(HIGH_QUALITY) {
    // 2) 高画质：做 constants::NumSamples 次抖动采样，模拟柔和的云影
    var soft = 0.0;
    for (var s = 0u; s < constants::NumSamples; s = s + 1u) {
      soft = soft + hash21(seed + vec2f(f32(s) * 1.37, f32(s) * 0.71));
    }
    soft = soft / f32(constants::NumSamples);
    acc = acc * (0.80 + 0.40 * soft);
  }

  return saturate(acc);
}
