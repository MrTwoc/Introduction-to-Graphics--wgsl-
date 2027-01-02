// ===== 第 22-Pro 章：颜色管线演示（线性空间 → 曝光 → 色调映射 → sRGB 编码）=====
// 所有场景颜色都按「线性光」构造；最后一步才根据开关做 sRGB 编码。
// 如果把最后一层开关关掉，你会看到把线性值直接丢给显示器时的典型错误画面。

struct ColorParams {
  exposure: f32,    // 曝光倍数：在线性空间里乘
  toneMode: u32,    // 0 = 直接截断，1 = Reinhard，2 = ACES 近似
  encodeSrgb: u32,  // 1 = 正确做 sRGB 编码，0 = 线性直出（错误示范）
  pad: u32,
};

@group(0) @binding(0) var<uniform> params: ColorParams;

struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vsMain(@builtin(vertex_index) vid: u32) -> VSOut {
  // 一个覆盖全屏的大三角形：比两个三角形少一条对角线接缝
  var positions = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f( 3.0, -1.0),
    vec2f(-1.0,  3.0)
  );
  let p = positions[vid];
  var out: VSOut;
  out.pos = vec4f(p, 0.0, 1.0);
  // uv 左上角为 (0,0)，和贴图坐标习惯一致
  out.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}

// sRGB 编码（线性光 → 显示器码值）：分段函数，暗部近似线性，亮部是 2.4 次幂
fn srgbEncode(c: vec3f) -> vec3f {
  let x = clamp(c, vec3f(0.0), vec3f(1.0));
  let lo = x * 12.92;
  let hi = 1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055;
  return select(hi, lo, x <= vec3f(0.0031308));
}

// 色调映射：把可能超过 1 的 HDR 线性值压回 [0, 1]
fn toneMap(c: vec3f, mode: u32) -> vec3f {
  if (mode == 1u) {
    // Reinhard：c / (1 + c)，柔和但会压暗中间调
    return c / (vec3f(1.0) + c);
  }
  if (mode == 2u) {
    // ACES 近似（Narkowicz 拟合）：对比更强，高光滚降更「电影感」
    let x = max(c, vec3f(0.0));
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14),
                 vec3f(0.0), vec3f(1.0));
  }
  // mode 0：不做压缩，直接截断到 [0, 1] —— 高光会爆成纯白
  return clamp(c, vec3f(0.0), vec3f(1.0));
}

// 场景全部按线性光生成：太阳亮度故意设成 8.0，远超普通屏幕能显示的上限
fn scene(uv: vec2f) -> vec3f {
  let aspect = 16.0 / 9.0;
  let q = vec2f((uv.x - 0.5) * aspect, 0.5 - uv.y);

  // 天空：地平线暖色 → 天顶深蓝
  let skyMix = smoothstep(0.0, 0.55, q.y);
  var col = mix(vec3f(0.90, 0.35, 0.12), vec3f(0.03, 0.08, 0.28), skyMix);
  col = col * (0.35 + 0.65 * clamp(q.y + 0.15, 0.0, 1.0));

  // 太阳：圆盘是 HDR 高亮，外面一圈柔和光晕
  let sunPos = vec2f(0.18, 0.10);
  let d = length(q - sunPos);
  let disk = 1.0 - smoothstep(0.070, 0.076, d);
  let halo = exp(-d * 14.0);
  col += vec3f(8.0, 5.2, 2.0) * disk;
  col += vec3f(1.6, 0.65, 0.18) * halo * 0.45;

  // 地面：棋盘格反射率（线性值），越远越混入地平线雾色
  if (q.y < -0.05) {
    let gp = vec2f(q.x * 6.0, (q.y + 0.05) * 14.0);
    let checker = (i32(floor(gp.x)) + i32(floor(gp.y))) % 2;
    let albedoA = vec3f(0.05, 0.14, 0.10);
    let albedoB = vec3f(0.32, 0.22, 0.08);
    let albedo = select(albedoB, albedoA, checker == 0);
    let fog = smoothstep(-0.55, -0.05, q.y);
    let ground = albedo * vec3f(1.0, 0.85, 0.70);
    col = mix(ground, vec3f(0.55, 0.32, 0.18), fog * 0.65);
  }

  // 底部灰阶参考条：线性值 0.02 ~ 1.50，最后一个故意超过 1 用来观察高光截断
  if (uv.y > 0.86) {
    var steps = array<f32, 7>(0.02, 0.05, 0.10, 0.20, 0.40, 0.70, 1.50);
    let idx = min(u32(uv.x * 7.0), 6u);
    col = vec3f(steps[idx]);
  }
  return col;
}

@fragment
fn fsMain(in: VSOut) -> @location(0) vec4f {
  // 记住顺序：线性场景 → 曝光 → 色调映射 → sRGB 编码
  var linear = scene(in.uv) * params.exposure;
  var mapped = toneMap(linear, params.toneMode);
  var outRgb = mapped;
  if (params.encodeSrgb == 1u) {
    outRgb = srgbEncode(mapped);
  }
  return vec4f(outRgb, 1.0);
}
