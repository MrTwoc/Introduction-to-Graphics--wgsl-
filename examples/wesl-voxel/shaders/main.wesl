// main.wesl —— 根模块：入口点必须写在这里（W1 的规则）
// 模块路径：package::main（在 wesl-plugin 中由 ./shaders/main.wesl 推断）
import package::colors::{GRASS, DIRT, STONE, SKY_TOP, SKY_LOW, MORTAR};
import package::noise::{hash21, column_height};
import package::lighting::shade;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

// 全屏三角形：用 3 个顶点盖满整个画面，片元着色器里再按格子画体素
@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VOut {
  var corners = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f( 3.0, -1.0),
    vec2f(-1.0,  3.0)
  );
  let p = corners[vi];
  var o: VOut;
  o.pos = vec4f(p, 0.0, 1.0);
  o.uv = p * 0.5 + vec2f(0.5, 0.5);
  return o;
}

const ASPECT: f32 = 16.0 / 9.0;
const GRID_H: f32 = 11.0;   // 竖直方向一共 11 格
const GROUND: f32 = 2.0;    // 地面最低从下往上数第 2 格

@fragment
fn fs(input: VOut) -> @location(0) vec4f {
  // 等比例坐标：x 约 [-0.89, 0.89]，y 约 [-0.5, 0.5]
  let p = vec2f((input.uv.x - 0.5) * ASPECT, input.uv.y - 0.5);
  // 把画面切成正方形小格子：每格就是一个"方块像素"
  let g = p * GRID_H;
  let cell = floor(g);
  let f = fract(g);

  // 这一列的地形高度（从下往上数）
  let h = GROUND + column_height(cell.x);
  // cy：当前格子从下往上数是第几格（0 = 最底下一格）
  let cy = cell.y + GRID_H * 0.5;

  // 天空：上深下浅的渐变
  let sky_t = clamp(input.uv.y, 0.0, 1.0);
  var color = mix(SKY_LOW, SKY_TOP, sky_t);

  if (cy < h) {
    // 最上一层是草，往下两层是土，再往下全是石头
    let depth = h - cy;
    var albedo = STONE;
    if (depth <= 3.0) { albedo = DIRT; }
    if (depth <= 1.0) { albedo = GRASS; }

    // 方块之间的缝隙（描边）
    let edge = step(0.06, f.x) * step(f.x, 0.94)
             * step(0.06, f.y) * step(f.y, 0.94);

    // 用 4x4 的小格做"像素颗粒"纹理
    let grain = hash21(cell * 2.0 + floor(f * 4.0));
    albedo = albedo * (0.85 + 0.30 * grain);

    // 假 3D：把每个方块拆成顶面 / 左侧面 / 正面，给不同法线
    var normal = vec3f(0.0, 0.0, 1.0);
    if (f.y > 0.76) {
      normal = vec3f(0.0, 1.0, 0.0);
    } else if (f.x < 0.24) {
      normal = vec3f(-1.0, 0.0, 0.0);
    }

    let lit = shade(normal, albedo, cell);
    color = mix(MORTAR, lit, edge);
  }

  return vec4f(color, 1.0);
}
