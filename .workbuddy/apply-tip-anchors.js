/**
 * apply-tip-anchors.js —— 给各章的「卡壳点 N」标题加 id 锚点
 *
 * 目的：错误手册（debug-cookbook.html）要能「点一下跳到原章那一节看完整解释」，
 *       所以每个卡壳点标题需要一个稳定的 id。
 *
 * 锚点格式：tip-<章节id>-<编号>
 *   例：chapter06.html 的「卡壳点 3」→ id="tip-ch06-3"
 *
 * 编号来自标题里的数字（不是出现顺序），所以以后在中间插入一条也不会错位。
 *
 * 用法：
 *   node .workbuddy/apply-tip-anchors.js          # 干跑
 *   node .workbuddy/apply-tip-anchors.js --apply  # 写入
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPLY = process.argv.includes('--apply');

// 文件 → 章节 id（与 js/nav-config.js 保持一致；这里显式列出，避免解析依赖）
const FILE_TO_ID = {
  'preface.html': 'preface',
  'chapter01.html': 'ch01', 'chapter02.html': 'ch02', 'chapter03.html': 'ch03',
  'chapter04.html': 'ch04', 'chapter05.html': 'ch05', 'chapter06.html': 'ch06',
  'chapter07.html': 'ch07', 'chapter08.html': 'ch08', 'chapter09.html': 'ch09',
  'chapter10.html': 'ch10', 'chapter11.html': 'ch11', 'chapter12.html': 'ch12',
  'chapter13.html': 'ch13', 'chapter14.html': 'ch14', 'chapter15.html': 'ch15',
  'chapter16.html': 'ch16', 'chapter17.html': 'ch17', 'chapter18.html': 'ch18',
  'chapter19.html': 'ch19', 'chapter19-pro.html': 'ch19pro', 'chapter20.html': 'ch20',
  'chapter21.html': 'ch21', 'chapter22.html': 'ch22', 'chapter23.html': 'ch23',
  'chapter23-pro.html': 'ch23pro', 'chapter24.html': 'ch24', 'chapter25.html': 'ch25', 'chapter26.html': 'ch26',
  'chapter27.html': 'ch27', 'chapter28.html': 'ch28', 'chapter29.html': 'ch29',
  'chapter30.html': 'ch30'
};

let added = 0;
let already = 0;
const touchedFiles = [];

for (const [file, chId] of Object.entries(FILE_TO_ID)) {
  const abs = path.join(ROOT, file);
  if (!fs.existsSync(abs)) continue;
  const src = fs.readFileSync(abs, 'utf8');

  // 只在「💡 常见卡壳点」小节内处理，避免误伤别处出现的"卡壳点"字样
  const secRe = /(<h2[^>]*>[^<]*常见卡壳点[^<]*<\/h2>)([\s\S]*?)(?=<h2|$)/g;
  let changed = false;

  const out = src.replace(secRe, (whole, head, body) => {
    // 注意：标题里可能内嵌 <code>（如「卡壳点 3："<code>vec3f</code> 到底是谁的功能？」），
    // 所以不能用 [^<]* 去匹配标题文本，否则会漏掉这类条目。
    const newBody = body.replace(/<h3([^>]*)>([\s\S]*?)<\/h3>/g, (m, attrs, inner) => {
      const text = inner.replace(/<[^>]+>/g, '');
      if (!/卡壳点/.test(text)) return m;
      if (/\bid\s*=/.test(attrs)) { already++; return m; }
      const num = /卡壳点\s*(\d+)/.exec(text);
      if (!num) return m;
      const id = 'tip-' + chId + '-' + num[1];
      changed = true;
      added++;
      return '<h3 id="' + id + '"' + attrs + '>' + inner + '</h3>';
    });
    return head + newBody;
  });

  if (changed) {
    touchedFiles.push(file);
    if (APPLY) fs.writeFileSync(abs, out);
  }
}

console.log((APPLY ? '【已写入】' : '【干跑】') + ' 卡壳点锚点注入');
console.log('新增 id：' + added + ' 个；已有 id 跳过：' + already + ' 个');
console.log('涉及文件：' + touchedFiles.length + ' 个');
if (!APPLY) console.log('\n示例：chapter06.html 会得到 tip-ch06-1 … tip-ch06-7');
