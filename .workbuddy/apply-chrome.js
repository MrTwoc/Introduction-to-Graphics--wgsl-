/**
 * apply-chrome.js —— 把各章硬编码的侧边栏换成组件挂载点，并统一引入公共样式/脚本
 *
 * 做四件事（幂等，可反复运行）：
 *   1. 删除硬编码的 <nav class="sidebar-nav">…</nav> 整块（29 份复制粘贴的陈旧导航）
 *   2. 在 <div class="container"> 前插入一行挂载点 <nav id="sidebarNav">（含无 JS 兜底）
 *   3. 在 styles/common.css 之后插入 styles/course.css
 *   4. 在 js/common.js 之前插入 js/nav-config.js + js/nav.js
 *
 * 用法： node .workbuddy/apply-chrome.js            # 干跑
 *        node .workbuddy/apply-chrome.js --apply    # 写入
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPLY = process.argv.includes('--apply');

const PLACEHOLDER =
  '<nav class="sidebar-nav" id="sidebarNav">'
  + '<div class="nav-empty">课程目录加载中……<br>'
  + '如果一直停在这里，说明浏览器没有执行脚本。'
  + '<a href="index.html">点此返回课程目录</a></div>'
  + '</nav>';

const NAV_TAG_RE = /<nav class="sidebar-nav"[^>]*>[\s\S]*?<\/nav>\s*/;
const CSS_LINK = '<link rel="stylesheet" href="styles/common.css">';
const COURSE_CSS = '<link rel="stylesheet" href="styles/course.css">';
const SCRIPTS = '<script src="js/nav-config.js"></script>\n<script src="js/nav.js"></script>\n';
const COMMON_JS = '<script src="js/common.js"></script>';

function processFile(file) {
  const p = path.join(ROOT, file);
  let src = fs.readFileSync(p, 'utf8');
  const log = [];
  let out = src;

  // 1. 去掉硬编码侧边栏
  const navMatch = out.match(NAV_TAG_RE);
  if (navMatch) {
    out = out.replace(NAV_TAG_RE, '');
    log.push(`删除硬编码侧边栏 ${navMatch[0].split('\n').length} 行`);
  }

  // 2. 插入挂载点（放在 <div class="container"> 之前）
  if (!out.includes('id="sidebarNav"')) {
    const anchorIdx = out.indexOf('<div class="container');
    if (anchorIdx < 0) throw new Error(file + '：找不到 <div class="container">');
    out = out.slice(0, anchorIdx) + PLACEHOLDER + '\n\n' + out.slice(anchorIdx);
    log.push('插入侧边栏挂载点');
  }

  // 3. 引入 course.css
  if (!out.includes('styles/course.css')) {
    if (!out.includes(CSS_LINK)) throw new Error(file + '：找不到 common.css 引用');
    out = out.replace(CSS_LINK, CSS_LINK + '\n' + COURSE_CSS);
    log.push('引入 course.css');
  }

  // 4. 引入 nav-config.js + nav.js
  if (!out.includes('js/nav.js')) {
    if (out.includes(COMMON_JS)) {
      out = out.replace(COMMON_JS, SCRIPTS + COMMON_JS);
    } else {
      out = out.replace(/<\/body>/, SCRIPTS + COMMON_JS + '\n</body>');
    }
    log.push('引入 nav-config.js + nav.js');
  }

  return { file, changed: out !== src, out, log, before: src.length, after: out.length };
}

const files = fs.readdirSync(ROOT)
  .filter(f => /^(preface|chapter\d+.*|demo-interactive)\.html$/.test(f))
  .sort();

let changed = 0, savedBytes = 0;
console.log(APPLY ? '=== 写入模式 ===' : '=== 干跑模式（加 --apply 生效）===');
for (const f of files) {
  const r = processFile(f);
  if (!r.changed) { console.log(`  ${f}  已就绪`); continue; }
  changed++;
  savedBytes += r.before - r.after;
  console.log(`  ${f}  ${r.log.join(' / ')}   ${r.before} → ${r.after} 字节`);
  if (APPLY) fs.writeFileSync(path.join(ROOT, f), r.out, 'utf8');
}
console.log(`\n处理 ${files.length} 个文件，需改动 ${changed} 个，净减 ${savedBytes} 字节`);
