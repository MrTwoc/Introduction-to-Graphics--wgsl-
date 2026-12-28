/**
 * build-cookbook.js —— 生成 debug-cookbook.html（错误手册）
 *
 * 为什么要生成而不是手写：
 *   第三部分「卡壳点总索引」由 .workbuddy/tips.json 自动汇总（当前 198 条，
 *   散落在 39 个章节文件里）。
 *   手抄必然漏、必然与原文不一致。这里从 .workbuddy/tips.json 自动汇总，
 *   改一处章节内容，重跑本脚本即可同步。
 *
 * 用法：node .workbuddy/build-cookbook.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

/** HTML 转义 —— 代码示例里任何 < 都必须转义，否则会被浏览器当成标签吃掉 */
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 纯文本化 —— 给搜索用的 data-search 属性做关键词。
 * 先去标签，再把实体还原成字符，这样「搜 f32 能命中 vec3&lt;f32&gt;」。
 */
function plainText(s) {
  return String(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ============================================================
// 第 1 部分：症状速查表
// ============================================================
const SYMPTOMS = [
  {
    emoji: '⬛',
    sym: '画面全黑，什么都没有',
    badge: '最高频',
    causes: [
      '画布尺寸是 0：<code>canvas.width</code> 没设，或 CSS 把它压成了 0 高',
      '顶点全在裁剪空间外面：坐标超出 <code>−1 ~ 1</code>，或投影矩阵写错',
      '片元着色器返回了黑色，或颜色变量根本没赋值',
      '三角形绕序反了 + 开着背面剔除（<code>cullMode: \'back\'</code>）',
      '深度比较写反，所有像素都没通过深度测试',
      '清屏之后根本没调用 <code>draw()</code>，或参数传了 0'
    ],
    check: '把片元着色器的 <code>return</code> 改成 <code>return vec4f(1.0, 0.0, 1.0, 1.0);</code>（洋红）。<br>变洋红了 → 几何和管线是通的，问题在着色器计算里；<b>还是黑的 → 问题在管线/绘制调用/几何</b>。',
    refs: ['ch02', 'ch05', 'ch07', 'ch16']
  },
  {
    emoji: '⬜',
    sym: '一片白 / 过曝',
    badge: '',
    causes: [
      '颜色值超过 1.0 被裁掉（光照强度累加过头）',
      '纹理采样越界，采样器 <code>addressMode: \'clamp-to-edge\'</code> 一直取到白色边缘像素',
      '材质基础色没乘进去，只剩纯白光照',
      '深度测试被关掉（<code>depthWriteEnabled: false</code>）导致后画的盖住一切'
    ],
    check: '临时改成 <code>return vec4f(uv, 0.0, 1.0);</code>。<br>如果出现漂亮的红绿渐变 → UV 是对的，问题在纹理或光照；<b>如果还是白的 → 采样或绑定组出了问题</b>。',
    refs: ['ch15', 'ch22', 'ch29']
  },
  {
    emoji: '🫥',
    sym: '没报错，但屏幕上只有背景色',
    badge: '',
    causes: [
      '顶点数 / 实例数传了 0',
      '视口（viewport）落到了画布外面',
      '顶点位置算出了 <code>NaN</code>（除以 0、<code>normalize(vec3f(0.0))</code>）',
      '顶点着色器把 <code>position</code> 写成了 <code>w = 0</code>'
    ],
    check: '在顶点着色器最后硬写 <code>out.position = vec4f(0.0, 0.0, 0.0, 1.0);</code>，把整个三角形压成屏幕正中一个点。<br>出现点了 → 矩阵变换有问题；<b>连点都没有 → 管线或绘制调用有问题</b>。',
    refs: ['ch05', 'ch06', 'ch14']
  },
  {
    emoji: '🌈',
    sym: '花屏 / 彩色噪点 / 马赛克',
    badge: '',
    causes: [
      '顶点属性的 <code>stride</code> / <code>offset</code> 写错，数据错位读取',
      '缓冲区被同时读写（storage buffer 没做同步）',
      '计算着色器回读时类型对不上（<code>u32</code> 当成 <code>f32</code> 读）',
      '纹理通道顺序反了（RGBA 当成 BGRA）',
      '代码里的 <code>&lt;</code> 被 HTML 吃掉了 —— 见「报错词典」最后一条'
    ],
    check: '把绘制改成只画第一个三角形（<code>draw(3)</code>）。<br>正常了 → 是属性错位；<b>还花 → 查缓冲区读写同步</b>。',
    refs: ['ch07', 'ch12', 'ch18', 'ch23']
  },
  {
    emoji: '🧊',
    sym: '画面静止不动（动画不跑）',
    badge: '',
    causes: [
      '忘记在 <code>render()</code> 最后再调用一次 <code>requestAnimationFrame(render)</code>',
      '<code>render()</code> 第一帧就抛异常，循环直接断掉（控制台有红字）',
      '时间参数永远是 0（起始时间每帧被重置了）',
      '用了 <code>setInterval</code>，标签页不活跃时被浏览器节流'
    ],
    check: '在 <code>render()</code> 第一行加 <code>console.log(t)</code>。<br>一直打印 → 循环是活的，问题在时间/参数；<b>只打了一次 → 循环断了或抛异常了</b>。',
    refs: ['ch01', 'ch06', 'ch07']
  },
  {
    emoji: '🐌',
    sym: '帧率低 / 一卡一卡',
    badge: '',
    causes: [
      '每一帧都重新 <code>createBuffer</code> / <code>createBindGroup</code>（应该建一次）',
      '每一帧都上传整张大纹理',
      '每个像素都跑重循环，或采样次数过多',
      '在渲染循环里 <code>await device.queue.onSubmittedWorkDone()</code>，CPU 白等 GPU',
      '没有剔除、没有 LOD，把看不见的也全画了'
    ],
    check: '打开 DevTools → Performance 录 3 秒。<br>看主线程是不是满的 → CPU 瓶颈（多半是每帧重复创建对象）；<b>主线程空闲但帧率还低 → GPU 瓶颈（多半是填充率/绘制调用）</b>。',
    refs: ['ch16', 'ch17', 'ch25', 'ch26', 'ch27', 'ch28']
  },
  {
    emoji: '📐',
    sym: '形状变形 / 被拉伸 / 位置不对',
    badge: '',
    causes: [
      '宽高比写反了：应该 <code>canvas.width / canvas.height</code>',
      '矩阵乘法顺序错了：应该是 <code>P × V × M</code>（从右往左作用）',
      '平移矩阵作用在了 <code>w = 0</code> 的向量上（w=0 不参与平移）',
      '行主序和列主序搞混（WGSL 的 <code>mat4x4f</code> 按列构造）'
    ],
    check: '把 MVP 矩阵临时替换成单位矩阵 <code>mat4x4f()</code>。<br>形状正了 → 问题在矩阵；<b>还是歪 → 问题在顶点数据本身</b>。',
    refs: ['ch03', 'ch05', 'ch06']
  },
  {
    emoji: '🎨',
    sym: '颜色不对（太暗 / 太亮 / 发灰）',
    badge: '',
    causes: [
      '法线没归一化，点积结果偏小 → 整体偏暗',
      '漏了环境光，背光面纯黑',
      '光照强度没乘材质基础色，所有物体一个颜色',
      '线性颜色空间和 sRGB 空间混用（整体发灰/发白）'
    ],
    check: '临时 <code>return vec4f(normalize(input.normal) * 0.5 + 0.5, 1.0);</code>。<br>看到法线变成红绿蓝的彩色 → 法线数据是对的，问题在光照公式；<b>颜色乱 → 法线数据传错了</b>。',
    refs: ['ch15', 'ch30']
  },
  {
    emoji: '🖼️',
    sym: '纹理显示不出来（纯黑 / 纯白 / 单色）',
    badge: '高频',
    causes: [
      'UV 超出 0~1，采样器是 <code>clamp-to-edge</code>，一直取边缘那个像素',
      '纹素格式对不上（<code>rgba8unorm</code> / <code>rgba8unorm-srgb</code> / <code>bgra8unorm</code>）',
      'bindGroup 里的 binding 序号和 WGSL 里的 <code>@binding</code> 对不上',
      'UV 上下颠倒了（图片坐标原点在左上，纹理坐标原点在左下）',
      '纹理数据还没写完就开始采样'
    ],
    check: '先 <code>return vec4f(uv, 0.0, 1.0);</code> 看 UV。<br>渐变正常 → UV 没问题，是纹理/绑定的问题；<b>渐变不对 → UV 算错了</b>。',
    refs: ['ch09', 'ch10', 'ch22']
  },
  {
    emoji: '🧩',
    sym: '纹理错乱 / 串图 / 格子上有杂线（图集）',
    badge: '',
    causes: [
      '图集格子索引算错，偏移到了隔壁格子',
      '格子之间没留 padding，<code>linear</code> 采样跨格取到了邻居的颜色',
      '纹理数组的层索引（layer）写错',
      '顶点数据里没把材质 ID 和 UV 一起传下去'
    ],
    check: '把采样器临时改成 <code>nearest</code>。<br>「串图」消失 → 是过滤跨格问题（加 padding 或改用纹理数组）；<b>还串 → 是索引算错了</b>。',
    refs: ['ch10', 'ch29']
  },
  {
    emoji: '🪚',
    sym: '边缘锯齿 / 闪烁 / 摩尔纹',
    badge: '',
    causes: [
      '没生成 mipmap，远处的纹理高频细节在闪',
      '<code>minFilter</code> 用了 <code>linear</code> 却没有 mip 链',
      '没开各向异性过滤，斜视的地面糊成一片或闪烁',
      '没开 MSAA（多重采样抗锯齿）'
    ],
    check: '临时换成 <code>filter: \'nearest\'</code>。<br>闪得更厉害了 → 确认是过滤问题，去建 mipmap；<b>锯齿依旧 → 是几何边缘，需要 MSAA</b>。',
    refs: ['ch22', 'ch29', 'ch30']
  },
  {
    emoji: '✂️',
    sym: '只画出一部分 / 被切掉一半',
    badge: '',
    causes: [
      '索引缓冲区用了 <code>uint16</code>，但顶点数超过 65535',
      '深度范围（近平面/远平面）太小，远处被裁掉了',
      '顶点数/索引数传少了',
      '背面剔除把该留的面剔掉了'
    ],
    check: '先把 <code>cullMode</code> 设成 <code>\'none\'</code> 看是否补全。<br>补全了 → 是绕序/剔除问题；<b>还是缺 → 检查索引数据类型和数量</b>。',
    refs: ['ch05', 'ch07', 'ch13']
  },
  {
    emoji: '⚡',
    sym: '画面一闪一闪 / 抖动',
    badge: '',
    causes: [
      '双缓冲读到了正在写入的那一份（ping-pong 没交换）',
      'LOD 切换阈值正好卡在边界，来回横跳（缺迟滞/hysteresis）',
      '每帧的 uniform 数据半新半旧，与绘制没排好序'
    ],
    check: '把动画停掉（时间参数固定成常数）。<br>抖动消失 → 是帧间数据不同步；<b>还抖 → 是同一帧内的排序问题</b>。',
    refs: ['ch18', 'ch26', 'ch28']
  },
  {
    emoji: '⏳',
    sym: '页面卡在「正在初始化……」，什么都不显示',
    badge: '最高频',
    causes: [
      '浏览器不支持 WebGPU：<code>navigator.gpu</code> 是 <code>undefined</code>',
      '<code>requestAdapter()</code> 返回了 <code>null</code>（没有可用适配器 / 驱动过旧）',
      '<code>requestDevice()</code> 抛异常（多半是 <code>requiredLimits</code> 要得太多）',
      '本地 <code>file://</code> 下用 <code>fetch</code> 读文件被拦（本课程用 <code>loadShaderSource</code> 做了回退）'
    ],
    check: '按 F12，在 Console 里输入 <code>navigator.gpu</code> 回车。<br><code>undefined</code> → 换 Chrome 113+ 或打开 <code>chrome://flags/#enable-unsafe-webgpu</code>；<b>有值 → 看 <code>await navigator.gpu.requestAdapter()</code> 的结果</b>。',
    refs: ['ch02', 'ch08']
  },
  {
    emoji: '🚨',
    sym: '控制台有红字，但画面是正常的',
    badge: '',
    causes: [
      '多半是一次性的弃用警告（例如某个 API 改名），不影响渲染',
      '但 <code>Device lost</code> / <code>Out of memory</code> 必须处理',
      '重复的警告说明每帧都在触发同一个问题，迟早会掉帧'
    ],
    check: '只看两类：以 <code>Uncaught</code> 开头、或带 <code>.html:行号</code> 的。<br>其余的可以先放；<b>但如果同一条警告每帧刷屏，一定要修</b>。',
    refs: ['ch25']
  }
];

// ============================================================
// 第 2 部分：报错词典
// ============================================================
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
        title: 'clamp / min / max / step / pow 不许标量向量混用',
        err: `no matching call to 'clamp(vec3<f32>, f32, f32)'`,
        why: 'GLSL 允许 <code>clamp(v, 0.0, 1.0)</code> 这种偷懒写法，WGSL 不允许：几个参数要么全是标量，要么全是向量。',
        bad: `clamp(color, 0.0, 1.0)`,
        good: `clamp(color, vec3f(0.0), vec3f(1.0))`,
        tip: '<b>唯一例外是 <code>mix</code></b>。本书用无头 Chrome 实测过（<code>.workbuddy/wgsl-overload-test.js</code>）：'
          + '<code>clamp</code>、<code>min</code>、<code>max</code>、<code>step</code>、<code>smoothstep</code>、<code>pow</code> 混用一律报 <code>no matching call</code>；'
          + '只有 <code>mix(vec3f, vec3f, 0.5)</code> 编译通过（规范给它留了 <code>mix(vecN&lt;T&gt;, vecN&lt;T&gt;, T)</code> 重载）。'
          + '不过本课程为了减少记忆负担，统一都写成向量形式。'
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
  },
  {
    group: 'D. WESL 链接期报错（主线 W1-W7）',
    items: [
      {
        title: '用了 @if 却没给 linker 传那个开关',
        err: `（规范要求链接期错误；wesl@0.7.31 实测不报错，静默当 false）`,
        why: 'WESL 规范规定：<b>用了却没提供给 linker 的翻译期特性，是链接期错误</b>，不会静默当 <code>false</code>。但当前 JS 实现（<code>wesl@0.7.31</code>，2026-12-27 复核）还没有跟上：漏传条件不会报错，只会让那一支悄悄变成 <code>false</code>。把条件名拼错同样会被当成没传而不报错。',
        bad: `// 着色器里写了 @if(DEBUG)，但宿主没传 conditions
const linked = await link({ ...appWesl });`,
        good: `const linked = await link({
  ...appWesl,
  conditions: { DEBUG: true }   // 用到的开关必须都传
});`,
        tip: '<b>⚠️ 规范 ≠ 工具现状</b>：课程迷你链接器与 <code>wesl@0.7.31</code> 都会把没提供的开关静默当 <code>false</code>；规范要求报错。别依赖这个静默行为——所有条件名都显式传，并核对拼写与大小写。详见 <a href="chapterW2.html">W2 · 条件翻译进阶</a> 与 <a href="chapterW7.html#tip-chW7-3">W7 卡壳点 3</a>。'
      },
      {
        title: '通配导入 x::* 不被接受',
        err: `（linker 解析 import 失败 / 语法错误）`,
        why: 'WESL <b>规范里定义了</b>通配导入，但<b>当前已发布的 linker 不接受 <code>*</code></b>。这是「规范 ≠ 工具现状」的典型例子。',
        bad: `import package::utils::*;   // 规范里有，linker 不接受`,
        good: `import package::utils::{dot2, cross2};`,
        tip: '官方给 AI 助手的实操指南写得很直接：<b>不要用通配导入，应按名称 import items</b>。详见 <a href="chapterW1.html">W1 · 模块系统深潜</a>。'
      },
      {
        title: '写了 public / private 可见性关键字',
        err: `（linker 不接受该语法）`,
        why: '可见性是 WESL <b>新近规范化</b>的特性，<b>当前已发布的 linker 尚不支持</b>这些关键字，也不支持 <code>public import</code> 重导出。官方明确说「实现状态请查阅你所用 linker 的发布说明」。',
        bad: `public fn dot2(v: vec2f) -> f32 { return dot(v, v); }`,
        good: `fn dot2(v: vec2f) -> f32 { return dot(v, v); }\n// 什么都不写 = package 可见，正是当前 linker 的实际行为`,
        tip: '好消息：<b>「什么都不写」在可见性落地之后语义不变</b>（都是 package 可见），所以现在的代码不需要为将来迁移。详见 <a href="chapterW4.html">W4 · 可见性与流水线接口</a>。'
      },
      {
        title: '子模块的 enable 指令在根模块没重复',
        err: `（链接后产物缺语言扩展，导致编译失败）`,
        why: 'WESL 的 <code>enable</code> 指令<b>不会自动继承</b>：某个子模块用了它，<b>根模块也必须写一遍</b>。官方的理由是「这样每个文件都是自解释的」。',
        bad: `// utils/half.wesl\nenable f16;\n// main.wesl —— 根模块没有重复声明\nimport package::utils::half;`,
        good: `// utils/half.wesl\nenable f16;\n// main.wesl —— 根模块必须重复一遍\nenable f16;\nimport package::utils::half;`,
        tip: '同样的建议适用于 <code>requires</code>：库作者最好在每个用到语言扩展的模块里都写一遍，并在根模块重复。详见 <a href="chapterW1.html">W1 · 模块系统深潜</a> 的 C6。'
      }
    ]
  }
];

// ============================================================
// 第 3 部分：卡壳点总索引（按主题域分组）
// ============================================================
const THEMES = [
  { name: '① 坐标、颜色与基础语法', emoji: '🧮', files: ['chapter01.html', 'chapter02.html', 'chapter03.html', 'chapter20.html'] },
  { name: '② 着色器与渲染管线', emoji: '🔀', files: ['chapter04.html', 'chapter05.html', 'chapter07.html', 'chapter21.html'] },
  { name: '③ 3D 变换与摄像机', emoji: '📷', files: ['chapter06.html'] },
  { name: '④ 纹理与采样', emoji: '🖼️', files: ['chapter09.html', 'chapter10.html', 'chapter22.html', 'chapter29.html'] },
  { name: '⑤ 体素数据与缓冲区', emoji: '🧱', files: ['chapter11.html', 'chapter13.html', 'chapter14.html', 'chapter19-pro.html', 'chapter24.html'] },
  { name: '⑥ 计算着色器与并行', emoji: '⚙️', files: ['chapter12.html', 'chapter18.html', 'chapter19.html', 'chapter23.html', 'chapter23-pro.html'] },
  { name: '⑦ 光照计算', emoji: '💡', files: ['chapter15.html'] },
  { name: '⑧ 深度测试与剔除', emoji: '🔍', files: ['chapter16.html', 'chapter17.html', 'chapter27.html', 'chapter28.html'] },
  { name: '⑨ LOD 与性能优化', emoji: '🚀', files: ['chapter25.html', 'chapter26.html'] },
  { name: '⑩ WESL 与工具链', emoji: '🔧', files: ['chapter08.html'] },
  { name: '⑪ 图形学进阶（速览）', emoji: '🔮', files: ['chapter30.html'] },
  { id: 'wesl', name: 'WESL 工程主线（W1-W7）', emoji: '🩵', files: ['chapterW1.html', 'chapterW2.html', 'chapterW3.html', 'chapterW4.html', 'chapterW5.html', 'chapterW6.html', 'chapterW7.html'] }
];

// ============================================================
// 生成
// ============================================================
function build() {
  const tips = JSON.parse(fs.readFileSync(path.join(__dirname, 'tips.json'), 'utf8'));

  // —— 章节 id → 文件 的映射（用于生成链接）
  const navSrc = fs.readFileSync(path.join(ROOT, 'js', 'nav-config.js'), 'utf8');
  const sandbox = {};
  new Function('window', navSrc)(sandbox);
  const nav = sandbox.NAV_CONFIG;
  const chById = {};
  const chByFile = {};
  for (const st of nav.stages) {
    for (const ch of st.chapters) { chById[ch.id] = ch; chByFile[ch.file] = ch; }
  }
  const link = (id) => {
    const ch = chById[id];
    return ch ? `<a href="${ch.file}">第 ${ch.num} 章 · ${ch.title}</a>` : '';
  };

  // ---------- 第 1 部分 ----------
  const symptomCards = SYMPTOMS.map((s, i) => {
    const causes = s.causes.map(c => `<li>${c}</li>`).join('\n        ');
    const refs = s.refs.map(r => {
      const ch = chById[r];
      return ch ? `<a class="ck-ref" href="${ch.file}">第 ${ch.num} 章</a>` : '';
    }).join('');
    return `<article class="ck-symptom" data-search="${esc(plainText(s.sym + ' ' + s.causes.join(' ')))}">
  <h3><span class="ck-emoji">${s.emoji}</span>${esc(s.sym)}${s.badge ? `<span class="ck-badge">${s.badge}</span>` : ''}</h3>
  <div class="ck-block">
    <div class="ck-label">可能的原因（从上往下查）</div>
    <ul class="ck-causes">
        ${causes}
    </ul>
  </div>
  <div class="ck-block ck-block-check">
    <div class="ck-label">30 秒定位法</div>
    <p>${s.check}</p>
  </div>
  <div class="ck-refs">相关章节：${refs}</div>
</article>`;
  }).join('\n\n');

  // ---------- 第 2 部分 ----------
  const errorGroups = ERRORS.map(g => {
    const items = g.items.map(e => {
      const hasBad = !!e.bad, hasGood = !!e.good;
      return `<article class="ck-error" data-search="${esc(plainText(e.title + ' ' + e.err + ' ' + e.why))}">
  <h3>${esc(e.title)}</h3>
  <div class="ck-errline"><code>${esc(e.err)}</code></div>
  <p class="ck-why">${e.why}</p>
  ${hasBad || hasGood ? `<div class="ck-code-pair">
    ${hasBad ? `<div class="ck-code bad"><div class="ck-code-label">❌ 错误写法</div><pre><code>${esc(e.bad)}</code></pre></div>` : ''}
    ${hasGood ? `<div class="ck-code good"><div class="ck-code-label">✅ 正确写法</div><pre><code>${esc(e.good)}</code></pre></div>` : ''}
  </div>` : ''}
  ${e.tip ? `<div class="tip-box">${e.tip}</div>` : ''}
</article>`;
    }).join('\n\n');
    return `<section class="ck-group">
<h3 class="ck-group-title">${esc(g.group)}</h3>
${items}
</section>`;
  }).join('\n\n');

  // ---------- 第 3 部分 ----------
  const themeBlocks = THEMES.map((t, ti) => {
    const items = [];
    for (const f of t.files) {
      for (const tip of tips.filter(x => x.file === f)) items.push(tip);
    }
    if (!items.length) return '';
    const lis = items.map(tip => {
      const ch = chByFile[tip.file];
      const href = tip.anchor ? `${tip.file}#${tip.anchor}` : tip.file;
      return `<li data-search="${esc(plainText(tip.q))}">
  <a href="${href}">${esc(tip.q)}</a>
  <span class="ck-src">第 ${esc(ch ? ch.num : '?')} 章</span>
</li>`;
    }).join('\n  ');
    return `<section class="ck-theme" id="${t.id ? 'theme-' + t.id : 'theme-' + (ti + 1)}">
  <h3>${t.emoji} ${esc(t.name)}<span class="ck-count">${items.length} 条</span></h3>
  <ul class="ck-tiplist">
  ${lis}
  </ul>
</section>`;
  }).join('\n\n');

  const coveredFiles = new Set(THEMES.flatMap(t => t.files));
  const uncovered = [...new Set(tips.map(t => t.file))].filter(f => !coveredFiles.has(f));

  // ---------- 组装正文 ----------
  const body = `<h1>🔧 错误手册 · Debug Cookbook</h1>

<p class="ck-lead">这门课里的 300+ 段代码、40 多个可运行演示，出错是必然的。这本手册把「出什么现象 → 大概是什么原因 → 怎么快速验证」整理成三条检索路径，<b>你不必从第 1 章重新读一遍</b>。</p>

<div class="nav-box">
<h2>📋 三条检索路径</h2>
<ol class="ck-paths">
  <li><b>画面出问题了</b> → 直接翻 <a href="#part1">第一部分：症状速查表</a>。按你眼睛看到的现象对号入座。</li>
  <li><b>控制台报红了</b> → 翻 <a href="#part2">第二部分：报错词典</a>。用报错原文里的关键词找（比如搜 <code>module-scope</code>）。</li>
  <li><b>不是报错，是想不明白</b> → 翻 <a href="#part3">第三部分：卡壳点总索引</a>。${tips.length} 条概念困惑按主题分好了，点进去就是原章那一节。</li>
</ol>
<p class="ck-note">下面的搜索框会同时过滤这三部分的所有条目。</p>
</div>

<div class="ck-search">
  <input type="search" id="ckSearch" placeholder="搜关键词：全黑 / module-scope / 纹理 / 剔除 / 对齐 …" autocomplete="off">
  <span class="ck-search-count" id="ckCount"></span>
  <button type="button" class="ck-search-clear" id="ckClear" hidden>清空</button>
</div>

<h2 id="part1">一、症状速查表 <span class="ck-h2sub">按画面现象找病因</span></h2>

<p>用法：先找到最接近你<b>眼睛看到的</b>那一条，然后从「可能的原因」里从上往下排除 —— 排在前面的更常见。每一条都配了一个<b>「30 秒定位法」</b>：用一次修改把问题范围砍一半。</p>

<div class="ck-list" id="listSymptoms">
${symptomCards}
</div>

<h2 id="part2">二、报错词典 <span class="ck-h2sub">按控制台原文找解法</span></h2>

<p>分为四组：<b>A</b> 是 WGSL 编译期报错（红色字、代码根本没跑起来），<b>B</b> 是 WebGPU 运行期报错（JS 侧），<b>C</b> 是这门课在写作过程中真踩过的坑（不报错，但结果不对），<b>D</b> 是 WESL 链接期报错（主线 W1-W7，含规范与当前实现的落差）。</p>

<div class="ck-list" id="listErrors">
${errorGroups}
</div>

<h2 id="part3">三、卡壳点总索引 <span class="ck-h2sub">${tips.length} 条概念困惑</span></h2>

<p>下面是从全部 ${new Set(tips.map(t => t.file)).size} 个章节里汇总出来的 ${tips.length} 条「常见卡壳点」，按主题重新归了类。点击标题会跳到原章对应那一节，看完整解释和类比。</p>

<div class="ck-list" id="listTips">
${themeBlocks}
${uncovered.length ? `<section class="ck-theme"><h3>📎 其它<span class="ck-count">${uncovered.reduce((n, f) => n + tips.filter(t => t.file === f).length, 0)} 条</span></h3><ul class="ck-tiplist">
${uncovered.flatMap(f => tips.filter(t => t.file === f)).map(tip => {
    const ch = chByFile[tip.file];
    const href = tip.anchor ? `${tip.file}#${tip.anchor}` : tip.file;
    return `  <li data-search="${esc(plainText(tip.q))}"><a href="${href}">${esc(tip.q)}</a><span class="ck-src">第 ${esc(ch ? ch.num : '?')} 章</span></li>`;
  }).join('\n')}
</ul></section>` : ''}
</div>

<hr>

<div class="tip-box">
<b>这本手册是怎么来的？</b><br>
第一部分和第二部分是人工整理的；第三部分的 ${tips.length} 条是从各章 HTML 里<b>脚本抽取</b>出来的，不是手抄的 —— 所以永远不会和正文对不上。改完某一章的内容后，重跑一次生成脚本就会自动同步。
</div>

<div class="warn-box">
<b>还找不到答案？</b><br>
那就说明这里有个真空白。把它补进来 —— 这本手册的价值就在于它越来越厚。
</div>
`;

  const style = `
  /* ===== 错误手册专用样式 ===== */
  .ck-lead { font-size: 17.5px; color: #a1a1aa; }
  .ck-paths { margin: 8px 0 12px; }
  .ck-paths li { margin-bottom: 10px; }
  .ck-note { color: #71717a; font-size: 14.5px; margin-bottom: 0; }
  .ck-h2sub { font-size: 0.62em; color: #52525b; font-weight: 400; margin-left: 10px; }

  /* 搜索框 */
  .ck-search {
    position: sticky; top: 0; z-index: 40;
    display: flex; align-items: center; gap: 12px;
    padding: 14px 18px; margin: 24px 0 32px;
    background: #111113; border: 1px solid #27272a; border-radius: 12px;
  }
  .ck-search input {
    flex: 1; min-width: 0;
    background: #09090b; border: 1px solid #3f3f46; border-radius: 8px;
    padding: 10px 14px; color: #e4e4e7; font-size: 15px; font-family: inherit;
    outline: none;
  }
  .ck-search input:focus { border-color: #3b82f6; }
  .ck-search input::placeholder { color: #52525b; }
  .ck-search-count { font-size: 13px; color: #71717a; white-space: nowrap; }
  .ck-search-clear {
    background: #27272a; border: 1px solid #3f3f46; color: #a1a1aa;
    border-radius: 6px; padding: 6px 12px; font-size: 13px; cursor: pointer; font-family: inherit;
  }
  .ck-search-clear:hover { color: #fafafa; border-color: #52525b; }

  /* 症状卡 */
  .ck-symptom {
    background: #111113; border: 1px solid #27272a; border-radius: 12px;
    padding: 22px 24px; margin: 20px 0;
  }
  .ck-symptom > h3 {
    margin: 0 0 16px; font-size: 1.2em; color: #f0f6fc;
    display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  }
  .ck-emoji { font-size: 1.15em; }
  .ck-badge {
    font-size: 11px; font-weight: 700; letter-spacing: 0.05em;
    padding: 3px 9px; border-radius: 999px;
    background: rgba(248,113,113,0.15); color: #fca5a5;
    border: 1px solid rgba(248,113,113,0.35);
  }
  .ck-block { margin-bottom: 16px; }
  .ck-label {
    font-size: 12px; font-weight: 700; letter-spacing: 0.06em;
    color: #52525b; margin-bottom: 8px;
  }
  .ck-causes { margin: 0; padding-left: 22px; }
  .ck-causes li { margin-bottom: 7px; color: #d4d4d8; }
  .ck-block-check {
    background: rgba(59,130,246,0.06);
    border-left: 3px solid #3b82f6; border-radius: 0 8px 8px 0;
    padding: 12px 16px;
  }
  .ck-block-check p { margin: 0; }
  .ck-refs { font-size: 13.5px; color: #71717a; }
  .ck-ref {
    display: inline-block; margin-left: 6px; padding: 2px 9px;
    border-radius: 999px; background: #1c2333; color: #93c5fd;
    text-decoration: none; border: 1px solid #1e3a5f;
  }
  .ck-ref:hover { background: #1e3a5f; }

  /* 报错条目 */
  .ck-group { margin: 36px 0; }
  .ck-group-title {
    font-size: 1.12em; color: #ffa657; margin: 0 0 8px;
    padding-bottom: 10px; border-bottom: 1px dashed #3f3f46;
  }
  .ck-error {
    background: #111113; border: 1px solid #27272a; border-radius: 12px;
    padding: 20px 24px; margin: 18px 0;
  }
  .ck-error > h3 { margin: 0 0 12px; font-size: 1.08em; color: #f0f6fc; }
  .ck-errline {
    background: #1a0f13; border: 1px solid #4c1d24; border-radius: 6px;
    padding: 10px 14px; margin-bottom: 14px;
  }
  .ck-errline code { color: #fca5a5; font-size: 14px; word-break: break-word; }
  .ck-why { color: #d4d4d8; }
  .ck-code-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 14px 0; }
  .ck-code { min-width: 0; }
  .ck-code pre { margin: 0; font-size: 13.5px; }
  .ck-code-label { font-size: 12px; font-weight: 700; margin-bottom: 6px; }
  .ck-code.bad .ck-code-label { color: #f87171; }
  .ck-code.good .ck-code-label { color: #4ade80; }
  .ck-code.bad pre { border-color: #4c1d24; background: #150d10; }
  .ck-code.good pre { border-color: #14532d; background: #0b1a12; }

  /* 卡壳点列表 */
  .ck-theme { margin: 26px 0; }
  .ck-theme > h3 {
    font-size: 1.08em; color: #79c0ff; margin: 0 0 12px;
    display: flex; align-items: baseline; gap: 10px;
  }
  .ck-count {
    font-size: 11px; font-weight: 600; color: #52525b;
    background: #18181b; border: 1px solid #27272a;
    border-radius: 999px; padding: 2px 9px;
  }
  .ck-tiplist { list-style: none; padding: 0; margin: 0; }
  .ck-tiplist li {
    display: flex; align-items: baseline; gap: 12px;
    padding: 9px 14px; margin-bottom: 4px;
    border-radius: 8px; background: #0e0e10; border: 1px solid #1c1c20;
  }
  .ck-tiplist li:hover { background: #141417; border-color: #27272a; }
  .ck-tiplist li::before { content: "→"; color: #3f3f46; flex-shrink: 0; }
  .ck-tiplist a { color: #c4b5fd; text-decoration: none; flex: 1; min-width: 0; }
  .ck-tiplist a:hover { color: #ddd6fe; text-decoration: underline; }
  .ck-src { font-size: 12px; color: #52525b; white-space: nowrap; flex-shrink: 0; }

  /* 搜索时隐藏 */
  .ck-hidden { display: none !important; }
  .ck-list.ck-searching .ck-group-title { display: none; }
  .ck-list.ck-searching .ck-theme > h3 { display: none; }
  .ck-list.ck-searching .ck-theme:not(:has(li:not(.ck-hidden))) { display: none; }
  .ck-list.ck-searching .ck-group:not(:has(article:not(.ck-hidden))) { display: none; }

  @media (max-width: 1200px) {
    .ck-code-pair { grid-template-columns: 1fr; }
  }
`;

  // ---- 页面脚本（搜索过滤） ----
  const pageScript = `
(function () {
  var input = document.getElementById('ckSearch');
  var count = document.getElementById('ckCount');
  var clear = document.getElementById('ckClear');
  if (!input) return;

  // 三部分各自的可过滤单元
  var units = [];
  document.querySelectorAll('#listSymptoms .ck-symptom').forEach(function (el) { units.push({ el: el, root: '#listSymptoms' }); });
  document.querySelectorAll('#listErrors .ck-error').forEach(function (el) { units.push({ el: el, root: '#listErrors' }); });
  document.querySelectorAll('#listTips li').forEach(function (el) { units.push({ el: el, root: '#listTips' }); });
  document.querySelectorAll('#listErrors .ck-group').forEach(function (el) { el.setAttribute('data-group-orig', '1'); });

  function apply() {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    document.querySelectorAll('#listSymptoms, #listErrors, #listTips').forEach(function (r) {
      r.classList.toggle('ck-searching', q.length > 0);
    });
    if (!q) {
      units.forEach(function (u) { u.el.classList.remove('ck-hidden'); });
      count.textContent = '';
      clear.hidden = true;
      return;
    }
    clear.hidden = false;
    units.forEach(function (u) {
      var hay = (u.el.getAttribute('data-search') || '') + ' ' + u.el.textContent;
      var hit = hay.toLowerCase().indexOf(q) >= 0;
      u.el.classList.toggle('ck-hidden', !hit);
      if (hit) shown++;
    });
    count.textContent = '命中 ' + shown + ' 条';
  }

  input.addEventListener('input', apply);
  clear.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });

  // 快捷键：/ 聚焦搜索框
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault(); input.focus();
    }
    if (e.key === 'Escape' && document.activeElement === input) { input.value = ''; apply(); }
  });

  apply();
})();
`;

  return { body, style, pageScript };
}

(function main() {
  const { body, style, pageScript } = build();

  // 用标准骨架包起来（与 .workbuddy/new-page.js 的模板一致）
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>错误手册 · Debug Cookbook — 体素世界的光影之旅</title>
<link rel="stylesheet" href="styles/common.css">
<link rel="stylesheet" href="styles/course.css">
<style>
  /* 说明：侧边栏 / 导航 / 进度条 / 翻页 / 复制按钮的样式在 styles/common.css 与
     styles/course.css 里，本页不再复制。这里只放本页特有的排版规则。 */

  h1 { font-size: 2em; color: #58a6ff; border-bottom: 2px solid #30363d; padding-bottom: 16px; margin-bottom: 32px; }
  h2 { font-size: 1.55em; color: #79c0ff; margin-top: 52px; margin-bottom: 16px; padding-left: 12px; border-left: 4px solid #58a6ff; }
  h3 { font-size: 1.25em; color: #d2a8ff; margin-top: 36px; margin-bottom: 14px; }
  h4 { font-size: 1.1em; color: #ffa657; margin-top: 24px; margin-bottom: 10px; } strong { color: #f0f6fc; } em { color: #ffa657; font-style: normal; }
  a { color: #58a6ff; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .nav-box { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 24px; margin-bottom: 32px; }
  .nav-box h2 { border-left: none; padding-left: 0; margin-top: 0; }
  pre { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 20px; overflow-x: auto; margin: 20px 0; font-size: 15px; line-height: 1.7; }
  code { font-family: "Fira Code", "Cascadia Code", "JetBrains Mono", "Consolas", monospace; color: #e6edf3; }
  p code, li code { background: #1c2333; padding: 2px 7px; border-radius: 4px; font-size: 0.92em; color: #79c0ff; }
  .tip-box { background: #1c2333; border-left: 4px solid #3fb950; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 20px 0; }
  .warn-box { background: #2d1b00; border-left: 4px solid #d29922; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 20px 0; }
  hr { border: none; border-top: 1px solid #30363d; margin: 52px 0; }
  ul, ol { padding-left: 24px; margin: 12px 0; }
  .back-top { position: fixed; bottom: 24px; right: 24px; background: #58a6ff; color: #0d1117; border: none; border-radius: 50%; width: 44px; height: 44px; font-size: 20px; cursor: pointer; display: none; }
${style}
</style>
</head>
<body>
<!-- 阅读进度条（common.js 会在缺失时自动补，这里显式写出避免闪动） -->
<div class="reading-progress"><div class="reading-progress-bar" id="progressBar"></div></div>

<nav class="sidebar-nav" id="sidebarNav"><div class="nav-empty">课程目录加载中……<br>如果一直停在这里，说明浏览器没有执行脚本。<a href="index.html">点此返回课程目录</a></div></nav>

<div class="container">

${body}
</div><!-- .container -->

<script>
${pageScript}
</script>

<script src="js/nav-config.js"></script>
<script src="js/nav.js"></script>
<script src="js/quiz.js"></script>
<script src="js/common.js"></script>
</body>
</html>
`;

  const out = path.join(ROOT, 'debug-cookbook.html');
  fs.writeFileSync(out, html);
  console.log('已生成 debug-cookbook.html（' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB）');
  console.log('  症状条目：' + SYMPTOMS.length);
  console.log('  报错条目：' + ERRORS.reduce((n, g) => n + g.items.length, 0) + '（' + ERRORS.length + ' 组）');
})();
