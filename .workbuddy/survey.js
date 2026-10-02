// 课程现状盘点：尺寸 / 互动演示 / 导航完整性 / 组件接入
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(ROOT).filter((f) => /^(chapter\d+(-pro)?|preface|index)\.html$/.test(f))
  .sort((a, b) => {
    const na = parseInt((a.match(/\d+/) || [0])[0], 10);
    const nb = parseInt((b.match(/\d+/) || [0])[0], 10);
    if (a.startsWith('preface')) return -1;
    if (b.startsWith('preface')) return 1;
    if (a.startsWith('index')) return 1;
    if (b.startsWith('index')) return -1;
    return na - nb;
  });

const rows = [];
for (const f of files) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const count = (re) => (txt.match(re) || []).length;
  rows.push({
    文件: f,
    KB: Math.round(fs.statSync(path.join(ROOT, f)).size / 1024),
    汉字数: Math.round((txt.match(/[\u4e00-\u9fa5]/g) || []).length / 100) / 10 + 'k',
    canvas: count(/<canvas/g),
    演示: count(/class="demo-box"/g),
    练习: count(/class="exercise-box"/g),
    卡壳点: count(/卡壳点\s*\d/g),
    playground: count(/class="pg-container"/g),
    minilinker: count(/class="ml-container"/g),
    details折叠: count(/<details/g),
    '导航含30章': /chapter30\.html/.test(txt) ? 'yes' : 'NO',
    引用shaders: count(/shaders\/ch\d+/g)
  });
}

const pad = (s, n) => String(s).padEnd(n, ' ');
const cols = Object.keys(rows[0]);
console.log(cols.map((c) => pad(c, c.length > 6 ? 10 : 8)).join(''));
console.log('-'.repeat(cols.length * 11));
rows.forEach((r) => console.log(cols.map((c) => pad(r[c], c.length > 6 ? 10 : 8)).join('')));

// 汇总
const totalHan = rows.reduce((s, r) => s + parseFloat(r.汉字数), 0).toFixed(1);
console.log('\n汉字总量约 ' + totalHan + 'k');
console.log('无 canvas 演示的章节: ' + rows.filter((r) => r.canvas === '0' && r.文件.startsWith('chapter')).map((r) => r.文件).join(', '));
console.log('导航未包含第 20~30 章的文件数: ' + rows.filter((r) => r['导航含30章'] === 'NO').length + ' / ' + rows.length);
console.log('接入 shader playground 的章节: ' + rows.filter((r) => r.playground !== '0').map((r) => r.文件).join(', ') || '（无）');
console.log('接入 mini-linker 的章节: ' + rows.filter((r) => r.minilinker !== '0').map((r) => r.文件).join(', ') || '（无）');

// 根目录其他文档
console.log('\n根目录文档:');
fs.readdirSync(ROOT).filter((f) => f.endsWith('.md')).forEach((f) => {
  console.log('  ' + f + '  (' + Math.round(fs.statSync(path.join(ROOT, f)).size / 1024) + ' KB)');
});
