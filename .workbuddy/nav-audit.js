/**
 * nav-audit.js —— 导航一致性审计
 *
 * 组件化之后，"6 种侧边栏变体"这类问题在结构上已被消灭（每章只有一个挂载点）。
 * 现在真正需要守的是一条不变量：
 *
 *       磁盘上的每个章节文件，必须在 js/nav-config.js 里登记且仅登记一次
 *
 * 这条不变量一旦破坏，就会出现「某章在侧边栏里找不到」的隐性回归。
 *
 * 用法： node .workbuddy/nav-audit.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// ---- 1. 读配置（nav-config.js 是 window.NAV_CONFIG = {...}） ----
const cfgSrc = fs.readFileSync(path.join(ROOT, 'js/nav-config.js'), 'utf8');
const sandbox = { window: {} };
// eslint-disable-next-line no-new-func
new Function('window', cfgSrc)(sandbox.window);
const cfg = sandbox.window.NAV_CONFIG;

if (!cfg || !Array.isArray(cfg.stages)) {
  console.error('✗ 无法从 js/nav-config.js 解析 NAV_CONFIG');
  process.exit(1);
}

const registered = [];
cfg.stages.forEach(s => (s.chapters || []).forEach(c => registered.push({ ...c, stage: s.label })));
const byFile = new Map();
registered.forEach(c => {
  if (!byFile.has(c.file)) byFile.set(c.file, []);
  byFile.get(c.file).push(c);
});

// ---- 2. 磁盘上的章节文件 ----
// chapterW<数字> 是「WESL 工程主线」轨（插在第 25 章之后，不占 1–30 章号），
// 必须一并纳入「未登记」检查，否则它会悄悄变成读者点不到的页面。
const onDisk = fs.readdirSync(ROOT)
  .filter(f => /^(preface|chapter(\d+|W\d+|M\d+)(?:-pro)?)\.html$/.test(f) && /\.html$/.test(f))
  .filter(f => f !== 'index.html')
  .sort((a, b) => {
    const rank = (f) => {
      const w = /^chapterW(\d+)/.exec(f);
      if (w) return 100 + parseInt(w[1], 10);
      const m = /^chapterM(\d+)/.exec(f);
      if (m) return 200 + parseInt(m[1], 10);
      if (f === 'preface.html') return -1;
      return parseInt((f.match(/\d+/) || [0])[0], 10);
    };
    return rank(a) - rank(b) || a.localeCompare(b);
  });

// ---- 3. 逐项检查 ----
let problems = 0;

const notRegistered = onDisk.filter(f => !byFile.has(f));
if (notRegistered.length) {
  problems += notRegistered.length;
  console.log('✗ 磁盘上有、但导航配置里没登记（读者点不到）：');
  notRegistered.forEach(f => console.log('    ' + f));
} else {
  console.log('✓ 磁盘上 ' + onDisk.length + ' 个章节文件全部已登记');
}

const dup = [...byFile.entries()].filter(([, arr]) => arr.length > 1);
if (dup.length) {
  problems += dup.length;
  console.log('✗ 重复登记：');
  dup.forEach(([f, arr]) => console.log('    ' + f + ' × ' + arr.length));
}

const missing = registered.filter(c => !fs.existsSync(path.join(ROOT, c.file)));
if (missing.length) {
  problems += missing.length;
  console.log('✗ 配置里有、但文件不存在（死链）：');
  missing.forEach(c => console.log('    ' + c.file + '  (' + c.title + ')'));
}

// ---- 4. 每页挂载点一致性 ----
// 注意：不能只检查 chapter*.html —— 附录页（错误手册 / 速查卡 / 术语表）同样是
// 读者会打开的正式页面，也必须满足「唯一挂载点 + 三件依赖」这条不变量。
// 所以这里用「已登记文件 ∪ 磁盘章节文件」作为待检集合。
const checkedFiles = [...new Set([...registered.map(c => c.file), ...onDisk])]
  .filter(f => fs.existsSync(path.join(ROOT, f)))
  .sort();
let badMount = [];
checkedFiles.forEach(f => {
  const h = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const navTags = (h.match(/<nav class="sidebar-nav"/g) || []).length;
  const hasScript = h.includes('js/nav.js');
  const hasCfg = h.includes('js/nav-config.js');
  const hasCss = h.includes('styles/course.css');
  if (navTags !== 1 || !hasScript || !hasCfg || !hasCss) {
    badMount.push(f + ': nav=' + navTags + ' nav.js=' + hasScript + ' config=' + hasCfg + ' css=' + hasCss);
  }
});
if (badMount.length) {
  problems += badMount.length;
  console.log('✗ 挂载点/依赖不完整：');
  badMount.forEach(x => console.log('    ' + x));
} else {
  console.log('✓ ' + checkedFiles.length + ' 个页面（含附录）：侧边栏挂载点唯一，nav-config/nav.js/course.css 均已引入');
}

// ---- 4.5 有没有页面被漏掉（在磁盘上、却是读者找不到的孤儿页） ----
const STANDALONE = new Set(['index.html', 'demo-interactive.html']);   // 目录页 / 开发用演示页
const orphans = fs.readdirSync(ROOT)
  .filter(f => /\.html$/.test(f))
  .filter(f => !byFile.has(f))
  .filter(f => !STANDALONE.has(f))
  .sort();
if (orphans.length) {
  problems += orphans.length;
  console.log('✗ 孤儿页面（存在但导航里没有入口）：');
  orphans.forEach(f => console.log('    ' + f));
}

// ---- 5. 阶段统计 ----
console.log('\n阶段划分：');
cfg.stages.forEach(s => {
  console.log('  ' + s.label.padEnd(20) + s.chapters.length + ' 章   ' +
    s.chapters.map(c => c.num).join(', '));
});

console.log('\n' + (problems === 0 ? '★ 导航一致性：全部通过' : '⚠ 共发现 ' + problems + ' 处问题'));
process.exitCode = problems === 0 ? 0 : 1;
