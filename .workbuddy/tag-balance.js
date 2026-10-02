/**
 * tag-balance.js —— HTML 标签配平检查（全站）
 *
 * 为什么需要它：这次是靠「样式指纹对不上」才顺藤摸瓜发现的 ——
 *   chapter23 里写成了 <em>分块 + 搬运 + 同步</strong>，
 *   于是 <em> 一直没闭合，把它后面的整张表格都包了进去，
 *   表格的字体颜色变成了 em 的橙色、字重变成 500。
 *   chrome 不报错、verify-pre 不报警、人眼也看不出来，只有算样式才发现。
 *
 * 这类 bug 的共性：**少一个闭合标签，后面的内容被悄悄改了样式**。
 * 浏览器对 HTML 有大量容错规则（自动补 </p>、重排表格…），所以它不会报错，
 * 但渲染结果和你想的不是一回事。
 *
 * 用法： node .workbuddy/tag-balance.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 需要配平的标签。刻意不含 br/img/hr/input/meta/link —— 它们本来就自闭合。
const TAGS = [
  'html', 'head', 'body', 'em', 'strong', 'code', 'span', 'div', 'p',
  'table', 'thead', 'tbody', 'tr', 'td', 'th',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'pre', 'details', 'summary', 'section', 'article', 'nav', 'a', 'button',
  'label', 'canvas', 'select', 'option', 'script', 'style', 'title'
];

/** 去掉 script/style 的内容：里面可能有 JS 字符串写成的 '<div ...' 造成假阳性 */
function stripScripts(s) {
  return s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, m => m.replace(/[\s\S]/g, ' '));
}

/** 找出某个标签所有「未闭合」与「多余闭合」的位置 */
function scan(file, html, tag) {
  const problems = [];
  const re = new RegExp('<' + tag + '(?=[\\s>/])[^>]*>|</' + tag + '\\s*>', 'gi');
  const stack = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    // 自闭合写法 <tag ... /> 不计入
    if (!m[0].startsWith('</') && /\/\s*>$/.test(m[0])) continue;
    const line = html.slice(0, m.index).split('\n').length;
    if (m[0].startsWith('</')) {
      if (stack.length) stack.pop();
      else problems.push({ line, kind: 'extra-close', snippet: m[0] });
    } else {
      stack.push({ line, snippet: m[0].slice(0, 60) });
    }
  }
  stack.forEach(o => problems.push({ line: o.line, kind: 'unclosed', snippet: o.snippet }));
  return problems;
}

const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort();
let filesBad = 0;
let totalBad = 0;
const report = [];

for (const f of files) {
  const html = stripScripts(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const items = [];
  for (const tag of TAGS) {
    scan(f, html, tag).forEach(p => items.push(Object.assign({ tag }, p)));
  }
  items.sort((a, b) => a.line - b.line);
  if (items.length) {
    filesBad++;
    totalBad += items.length;
    report.push({ file: f, items });
  }
}

console.log('=== HTML 标签配平检查 ===');
console.log('检查文件：' + files.length + '  有问题：' + filesBad + '  问题条目：' + totalBad + '\n');

report.forEach(({ file, items }) => {
  console.log('  ' + file);
  const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  items.forEach(p => {
    const src = (lines[p.line - 1] || '').trim();
    const what = p.kind === 'unclosed' ? '<' + p.tag + '> 未闭合' : '多余的 </' + p.tag + '>';
    console.log('    第 ' + String(p.line).padStart(5) + ' 行  ' + what.padEnd(20) + '  ' + src.slice(0, 70));
  });
  console.log('');
});

if (totalBad === 0) console.log('★ 全部 ' + files.length + ' 个页面标签配平正常');
else console.log('★ 存在未配平标签 —— 少一个闭合标签会让后面的内容被悄悄套上它的样式，必须修');

process.exit(totalBad === 0 ? 0 : 1);
