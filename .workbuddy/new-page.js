/**
 * new-page.js —— 按全站标准骨架新建一个页面
 *
 * 为什么需要它：这门课是"零依赖、双击即开"的静态站，没有模板引擎。
 * 每加一个页面（错误手册、速查卡、术语表……）都要抄一遍 head / 侧边栏占位 / 脚本引用，
 * 抄错一处就会出现"导航不见了""样式不对"这类问题。用生成器保证骨架逐字节一致。
 *
 * 用法：
 *   node .workbuddy/new-page.js <输出文件> "<页面标题>" [正文HTML文件|-]
 *
 * 例：
 *   node .workbuddy/new-page.js debug-cookbook.html "错误手册" /tmp/body.html
 *
 * 生成后请别忘了在 js/nav-config.js 里登记（否则侧边栏里看不到它）。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// ---- 第 1 段：head（与各章逐字节一致，只把标题参数化） ----
const HEAD = (title) => `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} — 体素世界的光影之旅</title>
<link rel="stylesheet" href="styles/common.css">
<link rel="stylesheet" href="styles/course.css">
<style>
  /* 说明：侧边栏 / 导航 / 进度条 / 翻页 / 复制按钮的样式在 styles/common.css 与
     styles/course.css 里，本页不再复制。这里只放本页特有的排版规则。 */

  h1 { font-size: 2em; color: #58a6ff; border-bottom: 2px solid #30363d; padding-bottom: 16px; margin-bottom: 32px; }
  h2 { font-size: 1.55em; color: #79c0ff; margin-top: 52px; margin-bottom: 16px; padding-left: 12px; border-left: 4px solid #58a6ff; }
  h3 { font-size: 1.25em; color: #d2a8ff; margin-top: 36px; margin-bottom: 14px; }
  h4 { font-size: 1.1em; color: #ffa657; margin-top: 24px; margin-bottom: 10px; } strong { color: #f0f6fc; } em { color: #ffa657; font-style: normal; }
  .nav-box { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 24px; margin-bottom: 32px; }
  .nav-box h2 { border-left: none; padding-left: 0; margin-top: 0; }
  .word-card { background: #1c2333; border: 1px solid #388bfd; border-radius: 8px; padding: 20px 24px; margin: 24px 0; }
  .word-card h3 { color: #58a6ff; margin-top: 0; }
  .word-card li { padding: 6px 0; }
  pre { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 20px; overflow-x: auto; margin: 20px 0; font-size: 15px; line-height: 1.7; }
  code { font-family: "Fira Code", "Cascadia Code", "JetBrains Mono", "Consolas", monospace; color: #e6edf3; }
  p code, li code { background: #1c2333; padding: 2px 7px; border-radius: 4px; font-size: 0.92em; color: #79c0ff; }
  .tip-box { background: #1c2333; border-left: 4px solid #3fb950; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 20px 0; }
  .warn-box { background: #2d1b00; border-left: 4px solid #d29922; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 20px 0; }
  .analogy-box { background: #1a1e2e; border-left: 4px solid #d2a8ff; border-radius: 0 8px 8px 0; padding: 16px 20px; margin: 20px 0; }
  .analogy-box::before { content: "🎮 《我的世界》类比："; font-weight: bold; color: #d2a8ff; }
  .exercise-box { background: #0d2818; border: 1px solid #3fb950; border-radius: 8px; padding: 20px 24px; margin: 24px 0; }
  .exercise-box h3 { color: #3fb950; margin-top: 0; }
  .demo-box { background: #161b22; border: 2px solid #58a6ff; border-radius: 8px; padding: 24px; margin: 24px 0; text-align: center; }
  .demo-box h3 { color: #58a6ff; margin-top: 0; }
  canvas { border: 1px solid #30363d; border-radius: 4px; display: block; margin: 16px auto; background: #0d1117; }
  .demo-output { background: #0d1117; border: 1px solid #30363d; border-radius: 4px; padding: 12px 16px; margin-top: 12px; font-family: monospace; font-size: 15px; color: #7ee787; text-align: left; }
  .demo-error { color: #f85149 !important; }
  hr { border: none; border-top: 1px solid #30363d; margin: 52px 0; }
  table { width: 100%; border-collapse: collapse; margin: 20px 0; }
  th, td { border: 1px solid #30363d; padding: 10px 14px; text-align: center; }
  th { background: #161b22; color: #58a6ff; } td { background: #0d1117; }
  ul, ol { padding-left: 24px; margin: 12px 0; }
  .back-top { position: fixed; bottom: 24px; right: 24px; background: #58a6ff; color: #0d1117; border: none; border-radius: 50%; width: 44px; height: 44px; font-size: 20px; cursor: pointer; display: none; }
</style>
</head>
<body>
<!-- 阅读进度条（common.js 会在缺失时自动补，这里显式写出避免闪动） -->
<div class="reading-progress"><div class="reading-progress-bar" id="progressBar"></div></div>

<nav class="sidebar-nav" id="sidebarNav"><div class="nav-empty">课程目录加载中……<br>如果一直停在这里，说明浏览器没有执行脚本。<a href="index.html">点此返回课程目录</a></div></nav>

<div class="container">

`;

// ---- 第 3 段：容器闭合 + 脚本（顺序不能改：nav-config → nav → quiz → common） ----
const TAIL = `
</div><!-- .container -->

<script src="js/nav-config.js"></script>
<script src="js/nav.js"></script>
<script src="js/quiz.js"></script>
<script src="js/common.js"></script>
</body>
</html>
`;

(function main() {
  const [, , outFile, title, bodyPath] = process.argv;
  if (!outFile || !title) {
    console.error('用法：node .workbuddy/new-page.js <输出文件> "<页面标题>" [正文HTML文件]');
    process.exit(1);
  }
  const body = bodyPath && bodyPath !== '-'
    ? fs.readFileSync(path.resolve(bodyPath), 'utf8')
    : `<h1>${title}</h1>\n\n<!-- TODO: 正文 -->\n`;

  const out = HEAD(title) + body.replace(/^\s*\n/, '') + TAIL;
  fs.writeFileSync(path.join(ROOT, outFile), out);
  console.log('已生成 ' + outFile + '（' + Buffer.byteLength(out) + ' 字节）');
  console.log('提醒：请在 js/nav-config.js 中登记该页面，否则侧边栏不会有入口。');
})();
