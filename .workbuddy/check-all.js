/**
 * check-all.js —— 全站回归总入口
 *
 * 之前这套校验散在七八个脚本里，每次都得记住「跑哪几个、按什么顺序、哪些要带参数」。
 * 结果就是：改完东西只跑了最顺手的那一个，剩下的悄悄烂掉。
 * 这个脚本把「一条命令跑完全部」固化下来。
 *
 * 用法：
 *   node .workbuddy/check-all.js           # 快速回归
 *   node .workbuddy/check-all.js --full    # 加上样式指纹与逐个 WebGPU 演示
 *
 * 相当于 npm run check / npm run check:full（见 package.json）。
 *
 * ⚠️ 为什么是 require 而不是 spawn 子进程：
 *    本机在这个环境下 spawn / spawnSync 一律返回 EBUSY（连 cmd.exe 都起不来），
 *    换成子进程方案整个脚本会「全部失败但看不出原因」。所以改成在同一个进程里
 *    require 各个校验脚本，并把它们的 console.log 与 process.exit 接管过来。
 *    下面 async 标记就是干这个用的：
 *      async:false —— 脚本是同步的，require 返回即结束（nav-audit / link-check …）
 *      async:true  —— 脚本是异步 IIFE，跑完会调 process.exit(code)，以此收尾
 *
 * 每一项的判据：
 *   nav-audit     磁盘上的章节必须全部登记且仅登记一次
 *   link-check    站内链接与资源引用 0 断链
 *   tag-balance   标签配平
 *   verify-pre    每个 <pre> 的显示文本必须与源码一致（防 <uniform> 被 HTML 吞掉）
 *   js-syntax     全站内联 JS 语法编译检查（vm.Script，不执行）
 *   extract-code  重新抽取全站代码块（后续编译校验读这份清单）
 *   wesl-verify   官方 wesl linker 必跑项：锁定 wesl@0.7.31，复核 W1–W7 示例（W7 含示例工程），
 *                 并把链接产物写到 wesl-linked.json 供 wgsl-runner 真编译
 *   wgsl-runner   可独立编译的 WGSL 必须 0 真错误（豁免项必须有理由）；
 *                 WESL 链接产物必须 0 编译错误且不可豁免
 *   a11y-check    全部页面（当前 47 个）的 ARIA 断言
 *   quiz-check    全部章节页（当前 40 个）的自测：全对 / 全错双向判分
 *   ml-test       迷你链接器 14 条逻辑断言
 *   demo-check    关键 WebGPU 演示必须真的往画布上画了像素（--full）
 *   fingerprint   改动公共 CSS 后，全站计算样式快照会重新输出（--full）
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FULL = process.argv.includes('--full');
const s = ms => (ms / 1000).toFixed(1) + 's';

/**
 * 要逐个验证「真的出画了」的演示。格式：
 *   [页面, canvasId, infoId, 可选点击选择器, 可选读取前同步调用的全局渲染函数名]
 * 分层抽检：保留原有画布/练习台，再覆盖主线核心演示（立方体、体素、光照、
 * 透明、Hi-Z 原理模拟、生命游戏、门格海绵、LOD、视锥剔除、GPU 剔除）。
 */
const DEMOS = [
  ['chapter04.html', 'trioCanvas', 'trioInfo'],
  ['chapter05.html', 'cubeCanvas', 'cubeStatus'],
  ['chapter13.html', 'demoCanvas', 'demoInfo'],
  ['chapter15.html', 'demoCanvas', 'demoInfo'],
  ['chapter16.html', 'demoCanvas', 'demoInfo'],
  ['chapter17.html', 'hiZCanvas', 'hiZInfo'],
  ['chapter18.html', 'gameCanvas', 'demoInfo'],
  ['chapter19.html', 'demoCanvas', 'demoOutput', '#btnGenerate', 'renderScene'],
  ['chapter20.html', 'layoutCanvas', 'layoutInfo'],
  ['chapter21.html', 'interpCanvas', 'interpInfo'],
  ['chapter22.html', 'samplerCanvas', 'samplerInfo'],
  ['chapter22-pro.html', 'colorCanvas', 'colorInfo', '', 'renderColorDemo'],
  ['chapter23.html', 'smemBenchCanvas', 'smemBenchInfo'],
  ['chapter23-pro.html', 'postCanvas', 'postInfo'],
  ['chapter24.html', 'layoutCanvas', 'layoutInfo'],
  ['chapter25.html', 'errLabCanvas', 'errLabInfo'],
  ['chapter26.html', 'demoCanvas', 'demoInfo'],
  ['chapter27.html', 'demoCanvas', 'demoInfo'],
  ['chapter28.html', 'demoCanvas', 'demoInfo']
];

/**
 * 在同一个进程里跑一个校验脚本，接管它的输出、退出码与结束时机。
 *
 * 结束时机为什么这么绕：这套脚本有两种收尾习惯 ——
 *   · 一部分调 process.exit(code)
 *   · 另一部分只在失败时写 process.exitCode = 1，成功就让它自然跑完
 * 后者如果不做处理，会出现「脚本跑完了但 runner 还以为它在跑」的假死：
 * 事件循环一空，整个进程就静默退出了。
 * 所以这里同时做两件事：接管 process.exit / process.exitCode，
 * 并挂一个 beforeExit —— 脚本的异步活干完、循环即将空掉时，那就是它结束的信号。
 *
 * @param {string} file  相对项目根目录的脚本路径
 * @param {string[]} args  伪装成命令行参数（脚本里的 process.argv[2..]）
 * @param {boolean} async  是否是异步脚本（需要等 beforeExit / process.exit）
 */
function runInProcess(file, args, async) {
  return new Promise(resolve => {
    const util = require('util');
    const realLog = console.log;
    const realExit = process.exit;
    const realArgv = process.argv;
    const realWrite = process.stdout.write.bind(process.stdout);
    const realExitCodeDesc = Object.getOwnPropertyDescriptor(process, 'exitCode');
    void realExitCodeDesc;   // Node 里 exitCode 不可 redefine，只能「先清零、跑完再读」

    let out = '';
    let settled = false;

    /** 每个脚本开跑前清零，否则上一项的失败码会漏给下一项 */
    function resetExitCode() {
      try { process.exitCode = undefined; } catch (e) { /* 老版本 Node 可能不接受 */ }
    }
    function readExitCode() {
      const v = process.exitCode;
      return typeof v === 'number' && v !== 0 ? v : 0;
    }

    const capture = (...a) => {
      out += a.map(x => (typeof x === 'string' ? x : util.inspect(x))).join(' ') + '\n';
    };

    const onBeforeExit = () => finish(readExitCode());
    const cleanup = () => {
      console.log = realLog;
      process.exit = realExit;
      process.argv = realArgv;
      process.stdout.write = realWrite;
      process.removeListener('beforeExit', onBeforeExit);
    };
    function finish(code) {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ code: code == null ? 0 : code, out: out.trim() });
    }

    console.log = capture;
    process.stdout.write = chunk => { out += String(chunk); return true; };
    process.argv = [realArgv[0], path.join(ROOT, file)].concat(args || []);
    process.exit = code => finish(code == null ? readExitCode() : code);
    resetExitCode();

    const abs = path.join(ROOT, file);
    try {
      delete require.cache[require.resolve(abs)];
      require(abs);
      if (!async) {
        finish(readExitCode());            // 同步脚本：require 返回即结束
      } else {
        process.on('beforeExit', onBeforeExit);
      }
    } catch (e) {
      out += '\n' + (e && e.stack ? e.stack : String(e));
      finish(1);
    }
  });
}

const results = [];

async function step(label, file, args, async, digest) {
  process.stdout.write('▶ ' + label + ' … ');
  const t0 = Date.now();
  const r = await runInProcess(file, args, async);
  r.ms = Date.now() - t0;
  r.label = label;
  r.ok = r.code === 0;
  results.push(r);
  console.log(r.ok ? '✅  ' + s(r.ms) : '❌  ' + s(r.ms));
  if (digest) {
    const line = digest(r.out);
    if (line) String(line).split('\n').forEach(l => console.log('    ' + l));
  }
  if (!r.ok) {
    console.log('    ── 输出末尾 ──');
    r.out.split('\n').slice(-20).forEach(l => console.log('    ' + l));
  }
  return r;
}

(async function () {
  console.log('=== 全站回归 ===' + (FULL ? '（--full）' : '') + '\n');

  await step('导航一致性 nav-audit', '.workbuddy/nav-audit.js', [], false,
    o => (o.match(/★.*/) || [''])[0]);

  await step('站内链接 link-check', '.workbuddy/link-check.js', [], false,
    o => (o.match(/失效引用：.*/) || [''])[0]);

  await step('标签配平 tag-balance', '.workbuddy/tag-balance.js', [], false,
    o => (o.match(/★.*|检查文件：.*/) || [''])[0]);

  await step('代码块未被 HTML 吞掉 verify-pre', '.workbuddy/verify-pre.js', [], true,
    o => (o.match(/✅.*/) || [''])[0]);

  await step('内联 JS 语法 js-syntax-check', '.workbuddy/js-syntax-check.js', [], false, o => {
    const a = (o.match(/内联脚本块：.*/) || [''])[0];
    const b = (o.match(/✅.*/) || [''])[0];
    return a + (b ? '   ' + b : '');
  });

  // 先重抽代码清单再编译，保证校验的是当前磁盘内容
  await step('代码块抽取 extract-code', '.workbuddy/extract-code.js', [], false,
    o => (o.match(/文件数：.*/) || [''])[0]);

  // WESL：官方 linker 必跑项。必须在 wgsl-runner 之前，因为它要写出 wesl-linked.json
  await step('WESL 链接校验 wesl-verify', '.workbuddy/wesl-verify.js', [], true,
    o => (o.match(/★.*/) || [''])[0]);

  await step('WGSL 编译校验 wgsl-runner', '.workbuddy/wgsl-runner.js', ['--include-func'], true, () => {
    const rep = path.join(__dirname, 'wgsl-report.txt');
    if (!fs.existsSync(rep)) return '';
    const t = fs.readFileSync(rep, 'utf8');
    return [
      (t.match(/编译块数：.*/) || [''])[0],
      (t.match(/其中：可豁免.*/) || [''])[0],
      (t.match(/  WESL 链接产物：.*/) || [''])[0].trim()
    ].join('\n');
  });

  await step('可访问性 a11y-check', '.workbuddy/a11y-check.js', [], true, o => {
    const a = (o.match(/检查页面：.*/) || [''])[0];
    const b = (o.match(/★.*/) || [''])[0];
    return a + '   ' + b;
  });

  await step('章节自测 quiz-check', '.workbuddy/quiz-check.js', [], true, o =>
    (o.match(/★.*/) || [''])[0]);

  await step('迷你链接器 ml-test', '.workbuddy/ml-test.js', [], false, o => {
    const n = (o.match(/^\s*✅/gm) || []).length;
    const r = (o.match(/全部断言通过.*/) || [''])[0];
    return r ? (n + ' 条断言通过') : '';
  });

  if (FULL) {
    for (const [page, canvas, info, click, renderFn] of DEMOS) {
      const args = [page, canvas, info];
      if (click || renderFn) args.push(click || '');
      if (renderFn) args.push(renderFn);
      await step('演示出画 ' + page + ' #' + canvas, '.workbuddy/demo-check.js', args, true,
        o => {
          const m = o.match(/非背景像素：(\d+) \/ (\d+)\s+\(([\d.]+)%\)/);
          return m ? '非背景 ' + m[3] + '%' : '';
        });
    }
    await step('样式指纹快照', '.workbuddy/style-fingerprint.js', ['.workbuddy/fp-check.json'], true,
      () => '已输出 .workbuddy/fp-check.json（内容改动会带来坐标位移属正常，重点看颜色/字体/背景是否变化）');
  }

  console.log('\n=== 汇总 ===');
  const pass = results.filter(r => r.ok).length;
  results.forEach(r => console.log((r.ok ? '  ✅ ' : '  ❌ ') + r.label.padEnd(36) + s(r.ms).padStart(8)));
  console.log('\n通过 ' + pass + ' / ' + results.length);

  // 内容体量始终报告（不参与判定）
  console.log('\n--- 内容体量实测 ---');
  const cs = await runInProcess('.workbuddy/content-stats.js', [], false);
  const lines = cs.out.split('\n');
  const pct = lines.filter(l => /【|总字节|汉字总数（|正文汉字（去|讲解汉字（再/.test(l));
  pct.forEach(l => console.log(l));
  if (!cs.out) console.log('（无输出）');

  process.exit(pass === results.length ? 0 : 1);
})();
