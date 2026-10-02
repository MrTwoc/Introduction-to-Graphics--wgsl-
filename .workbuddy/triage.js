/**
 * triage.js —— 把编译失败逐条展开，附出错行上下文，便于判定
 */
'use strict';
const path = require('path');
const r = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'wgsl-report.json'), 'utf8'));
const inv = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'code-inventory.json'), 'utf8'));
const key = b => b.file + ':' + b.line;
const map = new Map(inv.map(b => [key(b), b]));

const only = process.argv[2] ? parseInt(process.argv[2], 10) : 0;
const from = process.argv[3] ? parseInt(process.argv[3], 10) : 0;

const bad = r.results.filter(x => !x.ok);
const slice = only ? bad.slice(from, from + only) : bad;

console.log(`失败 ${bad.length} 块，本次展示 ${slice.length} 块\n`);
slice.forEach((rb, n) => {
  const b = map.get(key(rb));
  const L = b ? b.text.split('\n') : [];
  console.log(`#### [${from + n + 1}] ${key(rb)}   ${L.length} 行`);
  rb.errors.forEach(e => console.log(`   ✗ 行${e.line}:${e.pos}  ${e.msg.split('\n')[0]}`));
  const lines = new Set();
  rb.errors.forEach(e => { for (let i = Math.max(1, e.line - 2); i <= Math.min(L.length, e.line + 2); i++) lines.add(i); });
  if (lines.size < 6) for (let i = 1; i <= Math.min(L.length, 8); i++) lines.add(i);
  [...lines].sort((a, b2) => a - b2).forEach(i => {
    console.log(`   ${String(i).padStart(3)}| ${L[i - 1]}`);
  });
  console.log('');
});
