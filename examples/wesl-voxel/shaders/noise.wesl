// noise.wesl —— 哈希与地形函数（源自第 8 章的 hash21）
// 模块路径：package::noise
fn hash21(p: vec2f) -> f32 {
  let h = dot(p, vec2f(127.1, 311.7));
  return fract(sin(h) * 43758.5453);
}

fn column_height(cx: f32) -> f32 {
  // 每一列的地面高度：2 到 6 格，看起来像起伏的小山坡
  return 2.0 + floor(hash21(vec2f(cx, 7.3)) * 5.0);
}
