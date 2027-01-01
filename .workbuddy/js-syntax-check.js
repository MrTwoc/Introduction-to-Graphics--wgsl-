/**
 * js-syntax-check.js —— 检查全站 HTML 内联 JS 的语法
 *
 * 为什么需要它：
 *   现有 verify-pre 只保证代码块“显示没被 HTML 吞掉”，wgsl-runner 只编译 WGSL；
 *   页面里的 <script> 如果有一处括号/引号写错，静态检查是发现不了的，
 *   只有打开页面才会在控制台看到 SyntaxError。这里用 Node 的 vm.Script
 *   对每个内联脚本做编译（不执行、不访问 DOM），速度快且确定。
 *
 * 用法：
 *   node .workbuddy/js-syntax-check.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const files = fs.readdirSync(ROOT)
  .filter(f => /\.html$/.test(f))
  .sort();

let totalBlocks = 0;
let totalChars = 0;
const errors = [];

for (const f of files) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  let index = 0;
  while ((m = re.exec(html)) !== null) {
    index++;
    const attrs = m[1] || '';
    const code = m[2] || '';
    // 外链脚本（<script src="...">）没有内联正文，不在此处检查
    if (/\bsrc\s*=/i.test(attrs)) continue;
    // 只检查 JavaScript 类型的内联脚本；目前仓库里也都是普通脚本
    const typeMatch = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i);
    if (typeMatch && !/^(?:text\/javascript|application\/javascript|module)$/i.test(typeMatch[1].trim())) continue;
    if (!code.trim()) continue;

    totalBlocks++;
    totalChars += code.length;
    try {
      // 只编译不执行：足以抓出 SyntaxError
      new vm.Script(code, { filename: f + ' inline#' + index });
    } catch (e) {
      errors.push({
        file: f,
        block: index,
        line: e && e.stack ? (e.stack.match(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' inline#' + index + ':(\\d+)')) || [])[1] : null,
        message: e && e.message ? e.message : String(e)
      });
    }
  }
}

console.log('页面数：' + files.length);
console.log('内联脚本块：' + totalBlocks + '（' + totalChars + ' 字符）');
if (!errors.length) {
  console.log('✅ 内联 JS 语法全部通过');
} else {
  console.log('❌ 发现 ' + errors.length + ' 个内联 JS 语法错误：');
  for (const e of errors) {
    console.log('  ' + e.file + ' 内联脚本#' + e.block + (e.line ? ' 第 ' + e.line + ' 行' : '') + '：' + e.message);
  }
  process.exitCode = 1;
}
