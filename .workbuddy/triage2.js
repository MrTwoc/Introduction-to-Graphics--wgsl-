/**
 * triage2.js —— 对编译失败逐条自动归类
 *
 * 归类：
 *   [分类器]  抽取时被误判为可独立编译（教学片段 / 多写法对照 / WESL / JS）
 *   [真错误]  课程里的实际缺陷，需要修
 */
'use strict';
const fs = require('fs');
const path = require('path');
const r = JSON.parse(fs.readFileSync(path.join(__dirname, 'wgsl-report.json'), 'utf8'));
const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'code-inventory.json'), 'utf8'));
const key = b => b.file + ':' + b.line;
const map = new Map(inv.map(b => [key(b), b]));

function verdict(b, rb) {
  const t = b.text;
  const msgs = rb.errors.map(e => e.msg.split('\n')[0]).join(' | ');
  if (/^\s*\/\/\s*文件：.*\.wesl/m.test(t) || /\bimport\s+package::/.test(t) || /@if\s*\(/.test(t))
    return { tag: '[分类器]', why: 'WESL 源码，不是 WGSL' };
  if (/redeclaration of/.test(msgs))
    return { tag: '[分类器]', why: '同块内放多份对照写法（故意重名）' };
  if (/unresolved type '|unresolved value '/.test(msgs))
    return { tag: '[分类器]', why: '引用其他块定义的结构/变量，是片段' };
  if (/module-scope 'let' is invalid/.test(msgs) && /statement found outside/.test(msgs))
    return { tag: '[分类器]', why: '多段片段拼在一起，缺函数外壳' };
  if (/statement found outside of function body/.test(msgs))
    return { tag: '[分类器]', why: '语句裸露在函数外，是片段' };
  if (/^\s*@\w+\s*\([^)]*\)\s*$/m.test(t) && t.split('\n').filter(l => l.trim() && !l.trim().startsWith('//')).length <= 2)
    return { tag: '[分类器]', why: '只有属性行，无声明' };
  if (/console\.log|createComputePipeline|buffers:\s*\[/.test(t))
    return { tag: '[分类器]', why: 'JS/pseudo 代码' };
  if (/\.\.\./.test(t) && /fn \w+\(\.\.\.\)/.test(t))
    return { tag: '[分类器]', why: '伪代码（省略号占位）' };
  return { tag: '[真错误]', why: msgs.split(' | ')[0] };
}

const bad = r.results.filter(x => !x.ok);
let real = 0, cls = 0;
const rows = bad.map(rb => {
  const b = map.get(key(rb));
  const v = verdict(b, rb);
  if (v.tag === '[真错误]') real++; else cls++;
  return { k: key(rb), tag: v.tag, why: v.why, lines: b.text.split('\n').length };
});

console.log('=== 逐条归类 ===');
rows.forEach(x => console.log(`  ${x.tag} ${x.k.padEnd(26)} ${String(x.lines).padStart(3)}行  ${x.why}`));
console.log(`\n合计 ${rows.length}  →  分类器误判 ${cls}，真错误 ${real}`);

console.log('\n=== 真错误清单 ===');
rows.filter(x => x.tag === '[真错误]').forEach(x => console.log(`  ${x.k}  ${x.lines}行  ${x.why}`));
