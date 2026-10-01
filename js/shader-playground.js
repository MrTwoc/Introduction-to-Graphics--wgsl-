/**
 * 体素世界的光影之旅 —— Shader Playground 组件
 * ------------------------------------------------------------
 * 作用：在章节页面里嵌入"左边改代码、右边立刻看效果"的着色器练习台。
 * 用法：
 *   <div class="pg-container" data-pg="vertex-interpolation"></div>
 *   <script src="js/shader-playground.js"></script>   // 脚本会自动扫描并挂载
 *
 * 说明：
 *  - 需要浏览器支持 WebGPU（Chrome 113+ / Edge 113+）。
 *  - 不支持时不会报错崩溃，而是显示友好提示，代码仍可编辑。
 *  - 每个预设有两个滑块参数，绑定到着色器里的 params.param1 / params.param2。
 */
(function () {
  'use strict';

  // ============================================================
  // 公共着色器头部：所有渲染模式预设都会自动拼上这段
  // ============================================================
  const RENDER_HEADER = `// ===== 公共部分（自动提供，不用你写）=====
struct Params {
  resolution: vec2f,   // 画布尺寸（像素）
  time: f32,           // 运行时间（秒）
  param1: f32,         // 滑块1
  param2: f32,         // 滑块2
  _pad: f32,
};
@group(0) @binding(0) var<uniform> params: Params;

// ===== 下面是你可以随意修改的代码 =====
`;

  // 计算着色器模式的头部
  const COMPUTE_HEADER = `// ===== 公共部分（自动提供，不用你写）=====
const WIDTH: u32 = 512u;
const HEIGHT: u32 = 512u;

struct Params {
  resolution: vec2f,
  time: f32,
  param1: f32,
  param2: f32,
  _pad: f32,
};
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> output: array<vec4f>;

// ===== 下面是你可以随意修改的代码 =====
`;

  // 计算模式的可视化着色器（把计算结果的缓冲区画到屏幕上）
  const COMPUTE_DISPLAY_SHADER = `
struct Params {
  resolution: vec2f,
  time: f32,
  param1: f32,
  param2: f32,
  _pad: f32,
};
@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read> data: array<vec4f>;

@vertex
fn displayVS(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  var pos = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(pos[vi], 0.0, 1.0);
}

@fragment
fn displayFS(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  // 画布是 512×512，和计算着色器输出的数据一一对应
  let coord = vec2u(fragCoord.xy);
  if (coord.x >= 512u || coord.y >= 512u) {
    return vec4f(0.04, 0.04, 0.05, 1.0);
  }
  return data[coord.y * 512u + coord.x];
}
`;

  // ============================================================
  // 预设：每一章对应一个
  // ============================================================
  const PRESETS = {
    // ---------- 第20章：类型系统 ----------
    'type-system': {
      title: '类型练习台 · 用不同类型拼出颜色',
      mode: 'render',
      params: [
        { label: '缩放', min: 0, max: 8, step: 0.1, value: 3.0, key: 'param1' },
        { label: '混合比例', min: 0, max: 1, step: 0.01, value: 0.5, key: 'param2' }
      ],
      code: `// 模块作用域只能用 const（不能用 let / var）——这是一个常见坑
const BASE_COLOR = vec3f(0.2, 0.5, 1.0);   // vec3f：三个小数

// 结构体把不同类型打包在一起
struct BlockInfo {
  blockType: u32,     // 无符号整数
  color: vec3f,       // 向量
  shiny: bool,        // 布尔
}

// 数组：一排相同类型的数据
const PALETTE = array<vec3f, 4>(
  vec3f(1.0, 0.3, 0.3),
  vec3f(0.3, 1.0, 0.4),
  vec3f(0.3, 0.5, 1.0),
  vec3f(1.0, 0.9, 0.3)
);

@fragment
fn fs(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  // 函数内部才可以用 let（不可变）和 var（可变）
  var info: BlockInfo;
  info.blockType = 2u;         // 注意 u32 要写 2u
  info.color = BASE_COLOR;
  info.shiny = true;

  // 用坐标算出一个"格子编号"
  let cell = vec2i(fragCoord.xy / 64.0);
  let index = u32((cell.x + cell.y) % 4);

  // 从数组里取出颜色，再和基础色混合
  let picked = PALETTE[index];
  let alpha = params.param2;                              // 滑块2
  var finalColor = mix(picked, info.color, alpha);

  // 布尔值参与判断（用 select 做条件选择）
  let brightness = select(1.0, 1.2, info.shiny);
  finalColor = finalColor * brightness * (1.0 + params.param1 * 0.05);

  return vec4f(finalColor, 1.0);
}`
    },

    // ---------- 第21章：顶点属性与插值 ----------
    'vertex-interpolation': {
      title: '插值练习台 · 三种插值方式对比',
      mode: 'render',
      params: [
        { label: '三角形大小', min: 0.1, max: 1.0, step: 0.01, value: 0.85, key: 'param1' },
        { label: '旋转速度', min: 0, max: 3, step: 0.1, value: 1.0, key: 'param2' }
      ],
      code: `// 三个顶点分别给红、绿、蓝，看看 GPU 怎么"自动调色"

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) color: vec3f,
  @location(1) @interpolate(flat) vertexId: u32,   // 试试把 flat 改成默认插值？
}

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VertexOutput {
  var output: VertexOutput;

  // 三角形的三个顶点（逆时针）
  var positions = array<vec2f, 3>(
    vec2f( 0.0,  1.0),
    vec2f(-1.0, -1.0),
    vec2f( 1.0, -1.0)
  );
  let colors = array<vec3f, 3>(
    vec3f(1.0, 0.2, 0.2),
    vec3f(0.2, 1.0, 0.3),
    vec3f(0.3, 0.4, 1.0)
  );

  let angle = params.time * params.param2;
  let s = sin(angle);
  let c = cos(angle);
  var p = positions[vi] * params.param1;
  // 手写一个二维旋转
  let rotated = vec2f(p.x * c - p.y * s, p.x * s + p.y * c);

  output.position = vec4f(rotated, 0.0, 1.0);
  output.color = colors[vi];
  output.vertexId = vi;
  return output;
}

@fragment
fn fs(input: VertexOutput) -> @location(0) vec4f {
  // 用平坦插值的 vertexId 做一点"硬边"效果，对比看区别
  let edge = select(0.75, 1.0, input.vertexId < 2u);
  return vec4f(input.color * edge, 1.0);
}`
    },

    // ---------- 第22章：片元采样 ----------
    'fragment-sampling': {
      title: '采样练习台 · 程序化纹理与过滤',
      mode: 'render',
      params: [
        { label: '格子密度', min: 2, max: 40, step: 1, value: 12, key: 'param1' },
        { label: '远近缩放', min: 0.1, max: 3, step: 0.01, value: 1.0, key: 'param2' }
      ],
      code: `// 这里用"算出来的"棋盘格代替真实纹理，感受采样的本质：
// 采样 = 用坐标去问"这个位置是什么颜色"

fn checker(uv: vec2f, density: f32) -> f32 {
  let cell = floor(uv * density);
  return (cell.x + cell.y) % 2.0;
}

@fragment
fn fs(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  // 把像素坐标归一化到 0~1（这就是 UV 坐标）
  var uv = fragCoord.xy / params.resolution;

  // 缩放 UV，越大表示"贴图被放得越大"（放大时更容易看清锯齿）
  uv = (uv - 0.5) / params.param2 + 0.5;

  let grid = checker(uv, params.param1);

  // 用网格做颜色混合
  let colorA = vec3f(0.16, 0.19, 0.26);
  let colorB = vec3f(0.36, 0.62, 0.98);
  var color = mix(colorA, colorB, grid);

  // 加一点随时间移动的光带，方便观察采样位置
  let wave = 0.5 + 0.5 * sin((uv.x + params.time * 0.2) * 12.0);
  color = color + vec3f(wave * 0.08);

  return vec4f(color, 1.0);
}`
    },

    // ---------- 第23章：计算着色器 ----------
    'compute-workgroup': {
      title: '计算着色器练习台 · 工作组画波纹',
      mode: 'compute',
      params: [
        { label: '波纹频率', min: 1, max: 40, step: 0.5, value: 12, key: 'param1' },
        { label: '颜色偏移', min: 0, max: 6.28, step: 0.05, value: 0, key: 'param2' }
      ],
      code: `// 每个线程负责输出一个像素的颜色
// 注意 gid（全局线程id）是怎么映射到像素坐标的
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= 512u || gid.y >= 512u) {
    return;
  }

  // 线程 id → 归一化坐标
  let uv = vec2f(gid.xy) / 512.0;
  let centered = uv - 0.5;

  // 到中心的距离决定波纹
  let dist = length(centered);
  let wave = sin(dist * params.param1 - params.time * 2.0);
  let ring = 0.5 + 0.5 * wave;

  let r = ring * (0.6 + 0.4 * sin(params.param2));
  let g = ring * 0.7;
  let b = ring * (0.7 + 0.3 * cos(params.param2));

  let index = gid.y * 512u + gid.x;
  output[index] = vec4f(r, g, b, 1.0);
}`
    },

    // ---------- 第24章：缓冲区 ----------
    'buffer-uniform': {
      title: '缓冲区练习台 · uniform 数据驱动画面',
      mode: 'render',
      params: [
        { label: '光斑数量', min: 1, max: 24, step: 1, value: 8, key: 'param1' },
        { label: '光斑大小', min: 0.01, max: 0.3, step: 0.005, value: 0.08, key: 'param2' }
      ],
      code: `// 这个例子所有的输入都来自一个 uniform 缓冲区（params）
// 你改的每一个数字，都是"CPU 端写进缓冲区 → GPU 端读出来"的过程

@fragment
fn fs(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  let uv = fragCoord.xy / params.resolution;
  var color = vec3f(0.06, 0.07, 0.10);

  let count = i32(params.param1);
  for (var i = 0; i < count; i++) {
    let fi = f32(i);
    // 让每个光斑沿不同相位绕圈
    let angle = fi * 1.7 + params.time * 0.6;
    let radius = 0.28 + 0.06 * sin(params.time * 0.8 + fi);
    let center = vec2f(0.5 + radius * cos(angle), 0.5 + radius * sin(angle));

    let d = length(uv - center);
    let glow = params.param2 / max(d, 0.0001);
    // 每个光斑一个颜色
    let tint = vec3f(
      0.5 + 0.5 * sin(fi * 1.3),
      0.5 + 0.5 * sin(fi * 1.3 + 2.1),
      0.5 + 0.5 * sin(fi * 1.3 + 4.2)
    );
    color = color + tint * glow * 0.06;
  }

  return vec4f(color, 1.0);
}`
    },

    // ---------- 第25章：调试 ----------
    'debug-shader': {
      title: '调试练习台 · 找错误并修好它',
      mode: 'render',
      params: [
        { label: '颜色强度', min: 0, max: 2, step: 0.01, value: 1.0, key: 'param1' },
        { label: '圆环宽度', min: 0.01, max: 0.5, step: 0.005, value: 0.12, key: 'param2' }
      ],
      code: `// 这段代码暂时编译不过——找到那处类型不匹配并修好它
// 提示：vec3f 和 vec4f 不能直接相加

fn ringMask(uv: vec2f, width: f32) -> f32 {
  let d = abs(length(uv - 0.5) - 0.3);
  return 1.0 - smoothstep(0.0, width, d);
}

@fragment
fn fs(@builtin(position) fragCoord: vec4f) -> @location(0) vec4f {
  let uv = fragCoord.xy / params.resolution;

  let mask = ringMask(uv, params.param2);
  let baseColor = vec3f(0.2, 0.6, 1.0);

  // ↓↓↓ 下面这行有问题：vec3f 加上 vec4f
  let wrong = baseColor + vec4f(0.1, 0.1, 0.1, 0.0);

  return vec4f(wrong.xyz * mask * params.param1, 1.0);
}`
    }
  };

  // ============================================================
  // WebGPU 初始化
  // ============================================================
  async function initGPU(canvas) {
    if (!navigator.gpu) {
      throw new Error('NO_WEBGPU');
    }
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      throw new Error('NO_ADAPTER');
    }
    const device = await adapter.requestDevice();
    const context = canvas.getContext('webgpu');
    if (!context) {
      throw new Error('NO_CONTEXT');
    }
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device: device, format: format, alphaMode: 'opaque' });
    return { device: device, context: context, format: format };
  }

  // ============================================================
  // 组件主体
  // ============================================================
  function Playground(container, presetKey) {
    this.container = container;
    this.presetKey = presetKey;
    this.preset = PRESETS[presetKey];
    this.gpu = null;
    this.ready = false;
    this.destroyed = false;
    this.startTime = performance.now();
    this.paramValues = {};
    this.pendingCode = null;
    this.frameCount = 0;
    this.lastFpsTime = performance.now();
    this.fps = 0;
    this.errorLine = -1;

    for (let i = 0; i < this.preset.params.length; i++) {
      const p = this.preset.params[i];
      this.paramValues[p.key] = p.value;
    }

    this.buildDOM();
    this.attach();
    this.boot();
  }

  Playground.prototype.buildDOM = function () {
    const self = this;
    const p = this.preset;

    const paramsHTML = p.params.map(function (param) {
      return '<div class="pg-param">' +
        '<label>' + param.label + '</label>' +
        '<input type="range" min="' + param.min + '" max="' + param.max +
        '" step="' + param.step + '" value="' + param.value + '" data-key="' + param.key + '">' +
        '<span class="pg-param-value" data-value-for="' + param.key + '">' + param.value + '</span>' +
        '</div>';
    }).join('');

    this.container.className = 'pg-container';
    this.container.innerHTML =
      '<div class="pg-header">' +
        '<div class="pg-title"><span class="pg-dot"></span>' + p.title + '</div>' +
        '<div class="pg-actions">' +
          '<button class="pg-btn" data-action="reset">重置代码</button>' +
          '<button class="pg-btn primary" data-action="run">运行 (Ctrl+Enter)</button>' +
        '</div>' +
      '</div>' +
      '<div class="pg-body">' +
        '<div class="pg-editor-wrap">' +
          '<div class="pg-gutter"></div>' +
          '<textarea class="pg-editor" spellcheck="false"></textarea>' +
        '</div>' +
        '<div class="pg-preview">' +
          '<canvas class="pg-canvas" width="512" height="512"></canvas>' +
          '<div class="pg-overlay"><div class="pg-overlay-title"></div><div class="pg-overlay-body"></div></div>' +
        '</div>' +
      '</div>' +
      (paramsHTML ? '<div class="pg-params">' + paramsHTML + '</div>' : '') +
      '<div class="pg-status"><span class="pg-status-text">正在初始化…</span></div>';

    this.editor = this.container.querySelector('.pg-editor');
    this.gutter = this.container.querySelector('.pg-gutter');
    this.canvas = this.container.querySelector('.pg-canvas');
    this.overlay = this.container.querySelector('.pg-overlay');
    this.overlayTitle = this.container.querySelector('.pg-overlay-title');
    this.overlayBody = this.container.querySelector('.pg-overlay-body');
    this.statusEl = this.container.querySelector('.pg-status');
    this.statusText = this.container.querySelector('.pg-status-text');

    this.editor.value = p.code;
    this.syncGutter();

    this.container.querySelector('[data-action="run"]').addEventListener('click', function () {
      self.pendingCode = self.editor.value;
      self.compileAndRun(self.pendingCode);
    });
    this.container.querySelector('[data-action="reset"]').addEventListener('click', function () {
      self.editor.value = p.code;
      self.syncGutter();
      self.compileAndRun(p.code);
    });

    const sliders = this.container.querySelectorAll('input[type="range"]');
    for (let i = 0; i < sliders.length; i++) {
      sliders[i].addEventListener('input', function (e) {
        const key = e.target.getAttribute('data-key');
        const val = parseFloat(e.target.value);
        self.paramValues[key] = val;
        const label = self.container.querySelector('[data-value-for="' + key + '"]');
        if (label) { label.textContent = String(val); }
      });
    }
  };

  Playground.prototype.syncGutter = function () {
    const lines = this.editor.value.split('\n').length;
    let out = '';
    for (let i = 1; i <= lines; i++) { out += i + '\n'; }
    this.gutter.textContent = out;
    this.gutter.scrollTop = this.editor.scrollTop;
  };

  Playground.prototype.attach = function () {
    const self = this;
    this.editor.addEventListener('input', function () { self.syncGutter(); });
    this.editor.addEventListener('scroll', function () { self.gutter.scrollTop = self.editor.scrollTop; });
    this.editor.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        self.pendingCode = self.editor.value;
        self.compileAndRun(self.pendingCode);
        return;
      }
      // Tab 键插入两个空格，避免焦点跳出编辑器
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = self.editor.selectionStart;
        const end = self.editor.selectionEnd;
        const val = self.editor.value;
        self.editor.value = val.substring(0, start) + '  ' + val.substring(end);
        self.editor.selectionStart = self.editor.selectionEnd = start + 2;
        self.syncGutter();
      }
    });
  };

  Playground.prototype.showOverlay = function (title, bodyHTML) {
    this.overlayTitle.textContent = title;
    this.overlayBody.innerHTML = bodyHTML;
    this.overlay.classList.add('show');
  };

  Playground.prototype.hideOverlay = function () {
    this.overlay.classList.remove('show');
  };

  Playground.prototype.setStatus = function (kind, text) {
    this.statusEl.className = 'pg-status ' + kind;
    this.statusText.textContent = text;
  };

  Playground.prototype.boot = async function () {
    const self = this;
    try {
      this.gpu = await initGPU(this.canvas);
      this.ready = true;
      this.startLoop();
      this.compileAndRun(this.preset.code);
    } catch (err) {
      const msg = String(err.message || err);
      let title = '无法启动实时预览';
      let body = '';
      if (msg === 'NO_WEBGPU') {
        body = '你的浏览器还没有开放 WebGPU。请使用 <code>Chrome 113+</code> 或 <code>Edge 113+</code> 打开本章；' +
               'Chrome 旧版本可在 <code>chrome://flags</code> 里搜索 <code>WebGPU</code> 并启用。<br>（代码依然可以编辑，只是暂时看不到画面）';
      } else if (msg === 'NO_ADAPTER') {
        body = '浏览器支持 WebGPU，但没有找到可用的显卡适配器。如果是虚拟机或远程桌面环境，可能无法使用硬件加速。';
      } else {
        body = '初始化失败：' + msg;
      }
      this.showOverlay(title, body);
      this.setStatus('warn', '预览不可用，但代码编辑功能正常');
    }
  };

  // 编译用户代码并重建管线
  Playground.prototype.compileAndRun = function (userCode) {
    if (!this.ready || this.destroyed) { return; }
    const self = this;
    const isCompute = this.preset.mode === 'compute';

    const header = isCompute ? COMPUTE_HEADER : RENDER_HEADER;
    const fullSource = header + '\n' + userCode;

    this.gpu.device.pushErrorScope('validation');
    const module = this.gpu.device.createShaderModule({ code: fullSource });

    module.getCompilationInfo().then(function (info) {
      const errors = [];
      for (let i = 0; i < info.messages.length; i++) {
        const m = info.messages[i];
        if (m.type === 'error') {
          // 减去头部行数，把行号换算回"用户代码里的行号"
          const headerLines = header.split('\n').length - 1;
          const userLine = Math.max(1, m.lineNum - headerLines);
          errors.push('第 ' + userLine + ' 行：' + m.message);
          self.errorLine = userLine;
        }
      }

      if (errors.length > 0) {
        self.setStatus('error', '编译失败：\n' + errors.join('\n'));
        self.gpu.device.popErrorScope().catch(function () {});
        return;
      }

      self.errorLine = -1;
      try {
        if (isCompute) {
          self.buildComputePipeline(module);
        } else {
          self.buildRenderPipeline(module);
        }
        self.setStatus('ok', '编译通过 · 正在渲染');
        self.hideOverlay();
      } catch (e) {
        self.setStatus('error', '管线创建失败：' + String(e.message || e));
      }
      self.gpu.device.popErrorScope().catch(function () {});
    }).catch(function () {
      self.gpu.device.popErrorScope().catch(function () {});
    });
  };

  Playground.prototype.buildRenderPipeline = function (module) {
    const device = this.gpu.device;
    this.bindGroupLayout = device.createBindGroupLayout({
      entries: [{
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' }
      }]
    });

    this.pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.bindGroupLayout] }),
      vertex: { module: module, entryPoint: 'vs' },
      fragment: { module: module, entryPoint: 'fs', targets: [{ format: this.gpu.format }] },
      primitive: { topology: 'triangle-list' }
    });

    if (!this.uniformBuffer) {
      this.uniformBuffer = device.createBuffer({
        size: 24,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
    }
    this.bindGroup = device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }]
    });
    this.mode = 'render';
  };

  Playground.prototype.buildComputePipeline = function (module) {
    const device = this.gpu.device;
    const dataSize = 512 * 512 * 16;  // 512×512 个 vec4f

    this.computeBindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }
      ]
    });

    this.computePipeline = device.createComputePipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.computeBindGroupLayout] }),
      compute: { module: module, entryPoint: 'main' }
    });

    if (!this.uniformBuffer) {
      this.uniformBuffer = device.createBuffer({
        size: 24,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
    }
    if (!this.dataBuffer) {
      this.dataBuffer = device.createBuffer({
        size: dataSize,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
      });
    }

    this.computeBindGroup = device.createBindGroup({
      layout: this.computeBindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.dataBuffer } }
      ]
    });

    // 用于显示的计算结果读取布局 + 可视化管线
    const displayModule = device.createShaderModule({ code: COMPUTE_DISPLAY_SHADER });
    this.displayBindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } }
      ]
    });

    this.displayPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.displayBindGroupLayout] }),
      vertex: { module: displayModule, entryPoint: 'displayVS' },
      fragment: { module: displayModule, entryPoint: 'displayFS', targets: [{ format: this.gpu.format }] },
      primitive: { topology: 'triangle-list' }
    });

    this.displayBindGroup = device.createBindGroup({
      layout: this.displayBindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.dataBuffer } }
      ]
    });

    this.mode = 'compute';
  };

  Playground.prototype.startLoop = function () {
    const self = this;
    function frame() {
      if (self.destroyed) { return; }
      self.renderFrame();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  Playground.prototype.renderFrame = function () {
    if (!this.ready || !this.uniformBuffer) { return; }
    const device = this.gpu.device;

    // 写入 uniforms：resolution / time / param1 / param2 / pad
    const data = new Float32Array([
      this.canvas.width, this.canvas.height,
      (performance.now() - this.startTime) / 1000,
      this.paramValues.param1,
      this.paramValues.param2,
      0
    ]);
    device.queue.writeBuffer(this.uniformBuffer, 0, data);

    const encoder = device.createCommandEncoder();

    if (this.mode === 'compute' && this.computePipeline) {
      const computePass = encoder.beginComputePass();
      computePass.setPipeline(this.computePipeline);
      computePass.setBindGroup(0, this.computeBindGroup);
      computePass.dispatchWorkgroups(64, 64);  // 512 / 8 = 64
      computePass.end();
    }

    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.gpu.context.getCurrentTexture().createView(),
        clearValue: { r: 0.04, g: 0.04, b: 0.05, a: 1.0 },
        loadOp: 'clear',
        storeOp: 'store'
      }]
    });

    if (this.mode === 'compute' && this.displayPipeline) {
      pass.setPipeline(this.displayPipeline);
      pass.setBindGroup(0, this.displayBindGroup);
      pass.draw(3);
    } else if (this.pipeline) {
      pass.setPipeline(this.pipeline);
      pass.setBindGroup(0, this.bindGroup);
      pass.draw(3);
    }

    pass.end();
    device.queue.submit([encoder.finish()]);

    // 简单的 FPS 统计，显示在状态栏
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastFpsTime >= 1000) {
      this.fps = Math.round(this.frameCount * 1000 / (now - this.lastFpsTime));
      this.frameCount = 0;
      this.lastFpsTime = now;
      if (this.errorLine < 0 && this.statusEl.className.indexOf('ok') >= 0) {
        this.setStatus('ok', '编译通过 · ' + this.fps + ' FPS');
      }
    }
  };

  // ============================================================
  // 自动挂载：扫描页面上所有 .pg-container[data-pg]
  // ============================================================
  function autoMount() {
    const nodes = document.querySelectorAll('.pg-container[data-pg]');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.getAttribute('data-pg-mounted') === '1') { continue; }
      const key = node.getAttribute('data-pg');
      if (!PRESETS[key]) {
        node.innerHTML = '<div style="padding:16px;color:#f87171;font-size:13px;">' +
          '未知的 playground 预设：' + key + '</div>';
        continue;
      }
      node.setAttribute('data-pg-mounted', '1');
      new Playground(node, key);
    }
  }

  window.ShaderPlayground = {
    mount: autoMount,
    presets: PRESETS,
    Playground: Playground
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})();
