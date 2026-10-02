/**
 * fix-escape.js —— 修复「代码块内未转义的 < 」导致的浏览器吞字问题
 *
 * 病因：HTML 里代码块中的 vec4<f32> / var<uniform> / <u32> 若写成生的 `<`，
 *       浏览器会把它当成未知标签吃掉 → 页面上显示成 vec4 / var / vec3。
 *       实测 chapter30 源码 `var<uniform> uniforms` 渲染为 `var uniforms`。
 *
 * 策略：只在 <pre>/<code> 区域内，把「非真实标签」的 `<` 转义为 &lt;。
 *       白名单内的真实标签（code/span/br/strong/a/em/b/i/small/u/mark/sub/sup）原样保留。
 *
 * 用法： node .workbuddy/fix-escape.js           # 干跑，只列出会改的地方
 *        node .workbuddy/fix-escape.js --apply   # 实际写入
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPLY = process.argv.includes('--apply');
const LIST = process.argv.includes('--list');

const REAL = new Set(['pre', 'code', 'span', 'b', 'i', 'em', 'strong', 'a',
  'small', 'br', 'u', 'mark', 'sub', 'sup']);
const NESTING = new Set(['pre', 'code']);
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?\/?>/g;

function processHtml(html, box) {
  TAG_RE.lastIndex = 0;
  let out = '';
  let last = 0;
  let depth = 0;
  let m;
  let escapedCount = 0;
  const samples = box.samples;
  while ((m = TAG_RE.exec(html))) {
    const isClose = m[1] === '/';
    const name = m[2].toLowerCase();
    const isReal = REAL.has(name);

    // 标签之前的纯文本
    const text = html.slice(last, m.index);
    if (depth > 0) {
      if (text.includes('<')) {
        escapedCount += (text.match(/</g) || []).length;
        const at = text.indexOf('<');
        samples.push(text.slice(Math.max(0, at - 18), at + 22).replace(/\n/g, '⏎'));
      }
      out += text.replace(/</g, '&lt;');
    } else {
      out += text;
    }

    if (depth > 0) {
      if (NESTING.has(name)) {
        depth += isClose ? -1 : 1;
        out += m[0];
      } else if (isReal) {
        out += m[0];                       // span/br/strong 等原样
      } else {
        out += '&lt;' + (m[1] || '') + m[2] + (m[3] || '') + '>';
        escapedCount++;
        samples.push('<' + (m[1] || '') + m[2] + (m[3] || '') + '>');
      }
    } else {
      if (!isClose && NESTING.has(name)) depth = 1;
      out += m[0];
    }
    last = TAG_RE.lastIndex;
  }
  const tail = html.slice(last);
  if (depth > 0) {
    if (tail.includes('<')) {
      escapedCount += (tail.match(/</g) || []).length;
      samples.push(tail.slice(0, 40).replace(/\n/g, '⏎'));
    }
    out += tail.replace(/</g, '&lt;');
  } else {
    out += tail;
  }
  box.escapedCount = escapedCount;
  return out;
}

const files = fs.readdirSync(ROOT)
  .filter(f => f.endsWith('.html'))
  .sort();

let totalChanged = 0;
const report = [];

for (const f of files) {
  const p = path.join(ROOT, f);
  const src = fs.readFileSync(p, 'utf8');
  const box = { escapedCount: 0, samples: [] };
  const fixed = processHtml(src, box);
  if (fixed !== src) {
    totalChanged++;
    report.push(`  ${f}  ${box.escapedCount} 处  ${box.samples.slice(0, 5).join(' ')}`);
    if (APPLY) fs.writeFileSync(p, fixed, 'utf8');
  }
}

console.log(APPLY ? '=== 已写入 ===' : '=== 干跑（未写入，加 --apply 生效） ===');
console.log(`涉及文件：${totalChanged}`);
report.forEach(r => console.log(r));
if (LIST) {
  // 列出具体改动行
  console.log('\n=== 改动明细 ===');
  for (const f of files) {
    const p = path.join(ROOT, f);
    const src = fs.readFileSync(p, 'utf8');
    const fixed = processHtml(src, () => {});
    if (fixed !== src) {
      const a = src.split('\n'), b = fixed.split('\n');
      for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
          console.log(`  ${f}:${i + 1}`);
          console.log(`    源: ${a[i].trim().slice(0, 110)}`);
          console.log(`    改: ${b[i].trim().slice(0, 110)}`);
        }
      }
    }
  }
}
