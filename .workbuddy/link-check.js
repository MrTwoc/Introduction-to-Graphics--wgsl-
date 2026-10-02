// 全站内部链接 / 资源引用完整性检查
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));

let broken = 0, checked = 0;
const detail = [];

for (const f of files) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /(?:href|src)\s*=\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(txt)) !== null) {
    const url = m[1];
    if (/^(https?:)?\/\//.test(url)) continue;
    if (url.startsWith('#') || url.startsWith('data:') || url.startsWith('mailto:')) continue;
    // 跳过写在代码示例里的「被转义的」标签，如 &lt;script src="main.js"&gt;
    const before = txt.slice(Math.max(0, m.index - 40), m.index);
    if (/&lt;[a-zA-Z]*\s*$/.test(before)) continue;
    const clean = url.split('#')[0].split('?')[0];
    if (!clean) continue;
    checked++;
    const target = path.join(ROOT, clean);
    if (!fs.existsSync(target)) {
      broken++;
      detail.push(f + '  ->  ' + clean);
    }
  }
}

console.log('检查 HTML 文件：' + files.length + ' 个');
console.log('内部引用总数：' + checked);
console.log('失效引用：' + broken);
if (detail.length) {
  console.log('\n失效清单：');
  detail.forEach((d) => console.log('  ' + d));
}

// 课程连续性与章节文件完整性
const missingCh = [];
for (let i = 1; i <= 30; i++) {
  const n = 'chapter' + String(i).padStart(2, '0') + '.html';
  if (!fs.existsSync(path.join(ROOT, n))) missingCh.push(n);
}
console.log('\n第 1~30 章文件缺失：' + (missingCh.length ? missingCh.join(', ') : '无'));
console.log('index.html / preface.html：' +
  (fs.existsSync(path.join(ROOT, 'index.html')) ? 'index ✓ ' : 'index ✗ ') +
  (fs.existsSync(path.join(ROOT, 'preface.html')) ? 'preface ✓' : 'preface ✗'));

// 新增组件是否就位
['js/mini-linker.js', 'styles/mini-linker.css', 'js/shader-playground.js', 'styles/playground.css']
  .forEach((p) => {
    console.log('  ' + p + ' : ' + (fs.existsSync(path.join(ROOT, p)) ? '✓' : '✗ 缺失'));
  });

process.exit(broken === 0 && missingCh.length === 0 ? 0 : 1);
