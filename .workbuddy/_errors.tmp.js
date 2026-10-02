const ERRORS = [
  {
    group: 'A. WGSL 编译期报错（最常遇到）',
    items: [
      {
        title: '模块作用域不能用 let / var',
        err: `module-scope 'let' is invalid`,
        why: '函数外面（模块作用域）只允许写 <code>const</code>。这是 WGSL 和 JavaScript 差得最远的一条。',
        bad: `let SCALE = 2.0f;\nvar count = 0;`,
        good: `const SCALE = 2.0f;\nvar<private> count = 0;`,
        tip: '为什么这么严？因为模块作用域的东西是「编译期常量」，必须在编译时就能确定，不能让运行时去改。'
      },
      {
        title: '模块作用域的 var 没写存储空间',
        err: `'var' declarations must have an explicit address space`,
        why: '函数外面写 <code>var</code>，必须告诉 GPU「这份数据存在哪儿」。',
        bad: `var count: u32;`,
        good: `var<private> count: u32;   // 每个线程私有一份`,
        tip: '四个可选：<code>var&lt;private&gt;</code>（线程私有）、<code>var&lt;workgroup&gt;</code>（工作组共享）、<code>var&lt;uniform&gt;</code>、<code>var&lt;storage&gt;</code>。'
      },
      {
        title: 'var 的 workgroup 空间写进了函数里',
        err: `function-scope 'var' declaration must use 'function' address space`,
        why: '<code>var&lt;workgroup&gt;</code> 是「整个工作组共享」的内存，它必须活在工作组整个生命周期里，所以只能写在函数外面。',
        bad: `fn computeMain() {\n  var<workgroup> tile: array<u32, 16>;\n}`,
        good: `var<workgroup> tile: array<u32, 16>;\n\nfn computeMain() {\n  // 直接读写 tile\n}`,
        tip: '函数内部如果要局部临时变量，写普通 <code>var x</code> 就行（它自动就是 function 空间）。'
      },
      {
        title: 'WGSL 没有三元运算符',
        err: `unexpected token '?'  /  expected ')'`,
        why: 'WGSL 没有 <code>a ? b : c</code>。这是从 C / GLSL / JS 过来的人第一个踩的坑。',
        bad: `let c = a > b ? a : b;`,
        good: `let c = select(b, a, a > b);`,
        tip: '<b>注意参数顺序</b>：<code>select(条件为假时取的值, 条件为真时取的值, 条件)</code> —— 和直觉相反，假值在前。'
      },
      {
        title: 'clamp / min / max / mix 不许标量向量混用',
        err: `no matching call to 'clamp(vec3<f32>, f32, f32)'`,
        why: 'GLSL 允许 <code>clamp(v, 0.0, 1.0)</code> 这种偷懒写法，WGSL 不允许：三个参数要么全是标量，要么全是向量。',
        bad: `clamp(color, 0.0, 1.0)`,
        good: `clamp(color, vec3f(0.0), vec3f(1.0))`,
        tip: '同理：<code>mix(a, b, 0.5)</code> 要把 0.5 写成 <code>vec3f(0.5)</code>；<code>max(v, 0.0)</code> 要写成 <code>max(v, vec3f(0.0))</code>。'
      },
      {
        title: 'log / pow 之类对负数或零求值',
        err: `（不报错，但结果是 NaN，画面整块变黑）`,
        why: '<code>log(0)</code> 是负无穷，<code>pow(负数, 小数)</code> 是 NaN。NaN 会在后续运算里「传染」，最后输出被裁成黑色。',
        bad: `let h = pow(1.0 - ndoth, 5.0);   // ndoth 可能 > 1`,
        good: `let h = pow(max(1.0 - ndoth, 0.0), 5.0);`,
        tip: '凡是可能取到 0 或负数的输入，先 <code>max(x, 0.0)</code> 兜一下 —— 这是写光照代码的基本功。'
      },
      {
        title: 'const 数组的大小和元素个数对不上',
        err: `array count '256' doesn't match the number of elements '8'`,
        why: '写 <code>array&lt;u32, 256&gt;</code> 时，后面括号里必须正好有 256 个元素。改大小时很容易只改一处。',
        bad: `const EDGE_TABLE: array<u32, 256> = array<u32, 256>(0u, 1u, 2u);`,
        good: `const EDGE_TABLE: array<u32, 3> = array<u32, 3>(0u, 1u, 2u);`,
        tip: '稳妥做法：让长度和内容一起改，或者先定义 <code>const N = 3u;</code> 再两处都引用 <code>N</code>。'
      },
      {
        title: '@location 不能修饰矩阵',
        err: `cannot be used as a vertex output / @location is not valid here`,
        why: '顶点着色器传给片元着色器时，<code>@location</code> 只支持标量和向量，矩阵不行。',
        bad: `struct VSOut {\n  @location(0) position: vec4f,\n  @location(1) tbn: mat3x3f,\n};`,
        good: `struct VSOut {\n  @location(0) position: vec4f,\n  @location(1) tangent: vec3f,\n  @location(2) bitangent: vec3f,\n  @location(3) normal: vec3f,\n};\n// 片元里自己拼：\nlet tbn = mat3x3f(input.tangent, input.bitangent, input.normal);`,
        tip: '三个向量分开传，进片元着色器再组合 —— 这是标准做法，不损失精度。'
      },
      {
        title: 'textureSample 不能在分支里调用',
        err: `textureSample must be called in uniform control flow`,
        why: '<code>textureSample</code> 需要根据相邻像素的 UV 变化率自动选 mipmap 级别，这要求所有像素走同一条分支。放进 <code>if</code> 里就做不到了。',
        bad: `if (condition) {\n  let c = textureSample(tex, samp, uv);\n}`,
        good: `let c = textureSampleLevel(tex, samp, uv, 0.0);`,
        tip: '<code>textureSampleLevel</code> 让你自己指定 mip 级别（0.0 = 最清晰那层），就不需要邻域信息了。'
      },
      {
        title: '分量名混用了两套写法',
        err: `type 'vec3<f32>' has no member named 'xg'`,
        why: '向量分量有 <code>.x .y .z .w</code>（位置）和 <code>.r .g .b .a</code>（颜色）两套名字，但<b>一次 swizzle 里不能混用</b>。',
        bad: `let v = color.xg;`,
        good: `let v = color.xz;   // 或写成 color.rb`,
        tip: '两套都合法，只是别串着用。<code>.xyz</code> 和 <code>.rgb</code> 完全等价。'
      },
      {
        title: 'let 不能再赋值',
        err: `cannot assign to a 'let' declaration`,
        why: '<code>let</code> 是一次性绑定的值；需要改就用 <code>var</code>。',
        bad: `let sum = 0.0;\nsum = sum + x;`,
        good: `var sum = 0.0;\nsum = sum + x;`,
        tip: '经验法则：能不改就用 <code>let</code>（编译器更容易优化），确实要改才用 <code>var</code>。'
      },
      {
        title: '函数返回类型不是必须的',
        err: `（常见误解：以为要写 void）`,
        why: 'WGSL 规范里函数返回类型是可选的（<code>function_decl</code> 里那段带 <code>?</code>）。省略它就是「没有返回值」，<b>不要写 <code>void</code></b>。',
        bad: `fn helper() -> void {\n  // ...\n}`,
        good: `fn helper() {\n  // ...\n}`,
        tip: '有返回值时才写 <code>-&gt; f32</code> 这种形式。空函数直接省略。'
      }
    ]
  },
  {
    group: 'B. WebGPU 运行期报错（JavaScript 侧）',
    items: [
      {
        title: '浏览器没有 WebGPU',
        err: `TypeError: Cannot read properties of undefined (reading 'requestAdapter')`,
        why: '<code>navigator.gpu</code> 不存在，说明这个浏览器没开 WebGPU。',
        bad: `const adapter = await navigator.gpu.requestAdapter();`,
        good: `if (!navigator.gpu) {\n  alert('这个浏览器不支持 WebGPU，请用 Chrome 113+');\n  return;\n}\nconst adapter = await navigator.gpu.requestAdapter();\nif (!adapter) { alert('没有可用的 GPU 适配器'); return; }`,
        tip: '先判断再使用，比等它抛异常友好得多。<code>requestAdapter()</code> 也可能返回 <code>null</code>，同样要判。'
      },
      {
        title: '缓冲区大小必须是 4 的倍数',
        err: `Buffer size (13) must be a multiple of 4`,
        why: 'GPU 的最小寻址单位是 4 字节，创建缓冲区时大小要向上补到 4 的倍数。',
        bad: `device.createBuffer({ size: 13, usage: GPUBufferUsage.UNIFORM })`,
        good: `const size = Math.ceil(13 / 4) * 4;   // 补到 16\ndevice.createBuffer({ size, usage: GPUBufferUsage.UNIFORM })`,
        tip: 'uniform 缓冲区更严格：结构体整体要按 16 字节对齐，见下一条。'
      },
      {
        title: 'uniform 结构体的对齐陷阱（vec3 占 16 字节）',
        err: `（Chrome 不报错，但数据整体错位、画面乱七八糟）`,
        why: 'WGSL 里 <code>vec3f</code> 虽然只有 3 个数，但按规范会按 16 字节对齐。如果 JS 侧按 12 字节紧密排列，GPU 读到的就全错位了。',
        bad: `// 三处数据，JS 按 4+12+4 = 20 字节排，WGSL 却按 4+(4+12)+4 = 24 字节读\nstruct Params {\n  time: f32,\n  color: vec3f,\n  scale: f32,\n}`,
        good: `// 最稳的写法：显式补齐，肉眼可数\nstruct Params {\n  resolution: vec2f,   // 偏移 0 ，占 8\n  time: f32,           // 偏移 8 ，占 4\n  param1: f32,         // 偏移 12，占 4  → 前 16 字节排满\n  param2: f32,         // 偏移 16\n  pad0: f32, pad1: f32, pad2: f32,   // 补齐到 32\n}`,
        tip: '本课程的 Shader Playground 用的就是这种「显式 pad」写法：<code>vec2f resolution + f32 time + f32 param1 + f32 param2 + f32 pad</code> = 24 字节。'
      },
      {
        title: '绑定组的 size 小于着色器要求',
        err: `Binding size (48) is smaller than minimum binding size (64)`,
        why: 'Chrome 会把 WGSL 里声明的结构体大小算出来，如果 bindGroup 里给的 <code>size</code> 比它小，就会拒绝。',
        bad: `{ buffer, offset: 0, size: 48 }`,
        good: `{ buffer, offset: 0 }   // 省略 size = 用整个缓冲区`,
        tip: '拿不准就省略 <code>size</code>，让它自动取整个缓冲区长度。'
      },
      {
        title: '顶点跨距 stride 必须是 4 的倍数',
        err: `Vertex buffer slot 0 has stride 18 which is not a multiple of 4`,
        why: '和缓冲区大小同理，跨距也要 4 字节对齐。',
        bad: `{ arrayStride: 18, ... }`,
        good: `{ arrayStride: 24, ... }`,
        tip: '本课程里 <code>arrayStride</code> 和 <code>offset</code> 是所有「数据错位」类花屏的头号嫌疑，先查它们。'
      },
      {
        title: '画布尺寸是 0',
        err: `（不报错，但什么都不显示）`,
        why: '<code>canvas.width/height</code> 默认为 0；如果 CSS 把宽高绑到了没有确定尺寸的父元素上，也会变成 0。',
        bad: `<canvas id="c"></canvas>   // 没有 width/height，CSS 也没给宽`,
        good: `<canvas id="c" width="600" height="400"></canvas>`,
        tip: '在 JS 里 <code>console.log(canvas.width, canvas.height)</code>，如果是 0 就一定是这个问题。'
      },
      {
        title: '管线格式和画布格式不一致',
        err: `Invalid RenderPipelineDescriptor: target format does not match`,
        why: '<code>context.configure({ format })</code> 里的格式必须和渲染管线 <code>targets[0].format</code> 完全一致。',
        bad: `context.configure({ format: 'bgra8unorm' });\n// 管线里写死成 'rgba8unorm'`,
        good: `const format = navigator.gpu.getPreferredCanvasFormat();\ncontext.configure({ format });\n// 管线里也用同一个 format 变量`,
        tip: '把格式存成一个变量，两边引用同一个，就不会写歪。'
      },
      {
        title: '设备丢失（Device lost）',
        err: `GPUDevice lost: reason 'unknown'`,
        why: '通常是一次提交了太大的工作量、显存不足，或着色器里跑了太久。',
        bad: `// 一次 dispatch 出几千万个线程`,
        good: `// 分帧 / 分块提交；并给 device 挂上 lost 回调定位时机\ndevice.lost.then(info => console.error('device lost:', info));`,
        tip: '开发期先加 <code>device.lost.then(...)</code>，能知道是第几帧、在什么操作之后丢的。'
      }
    ]
  },
  {
    group: 'C. 本项目特有（写这门课时踩出来的）',
    items: [
      {
        title: '★ 代码里的 &lt; 被 HTML「吃掉」了',
        err: `（不报错，但代码显示不全 / 复制出来是坏的）`,
        why: 'HTML 把 <code>&lt;</code> 当成标签的开头。写 <code>var&lt;uniform&gt;</code> 时，浏览器会把它解析成一个叫 <code>uniform</code> 的标签并<b>静默丢掉</b>，页面和源码里只剩 <code>var</code>。更麻烦的是 Chrome 的容错规则让 <code>&lt; </code>、<code>&lt;=</code> 看起来「像是文本」而侥幸显示出来 —— 所以这个 bug 时隐时现，极难发现。',
        bad: `<pre>var<uniform> uniforms: Globals;</pre>`,
        good: `<pre>var&lt;uniform&gt; uniforms: Globals;</pre>`,
        tip: '<b>本项目真实踩过</b>：全站扫出 391 处、18 个文件受影响，其中 <code>&lt;pre&gt;</code> 里的 34 个代码块被吞。规则很简单 —— <b>代码块里所有 <code>&lt;</code> 都必须写成 <code>&amp;lt;</code></b>。'
      },
      {
        title: '代码里的中文全角标点',
        err: `invalid character found  /  expected ';'`,
        why: '从文档里复制代码时，全角逗号 <code>，</code>、全角分号 <code>；</code>、全角括号 <code>（）</code> 混了进来。它们长得像，但完全不是 ASCII 字符。',
        bad: `let color = vec3f(1.0，0.0，0.0);`,
        good: `let color = vec3f(1.0, 0.0, 0.0);`,
        tip: '带中文注释的 WGSL 最容易出这个问题。写完代码后把注释先删掉再编译一次，能立刻暴露出来。'
      },
      {
        title: '本地双击打开时读不到 .wgsl 文件',
        err: `TypeError: Failed to fetch（在 file:// 协议下）`,
        why: '<code>file://</code> 下浏览器的同源策略会拦截 <code>fetch</code>，读不了本地文件。',
        bad: `const src = await (await fetch('shaders/ch06.wgsl')).text();`,
        good: `// 用本课程提供的 loadShaderSource：先试 fetch，失败自动回退内联\nconst src = await loadShaderSource('shaders/ch06.wgsl', INLINE_WGSL);`,
        tip: '这样设计的好处：部署到 GitHub Pages / 服务器时用真实 <code>.wgsl</code> 文件（GitHub 能正确识别语言），本地双击时回退到内联字符串，两种场景都能跑。'
      }
    ]
  }
];
