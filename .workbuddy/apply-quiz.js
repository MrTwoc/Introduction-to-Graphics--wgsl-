/**
 * apply-quiz.js —— 把各章内联的 checkQuiz_XXX() 判分代码迁移到 js/quiz.js
 *
 * 每章做四件事：
 *   1. 从内联函数里抽取出答案序列（按题目顺序）
 *   2. 给容器 <div id="quiz-KEY"> 加上 data-quiz / data-answers
 *   3. 按钮 onclick="checkQuiz_KEY()" → onclick="CourseQuiz.check(this)"
 *   4. 删掉整个内联函数，并补上 <script src="js/quiz.js">
 *
 * 用法： node .workbuddy/apply-quiz.js            # 干跑
 *        node .workbuddy/apply-quiz.js --apply    # 写入
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPLY = process.argv.includes('--apply');

/** 从内联函数文本里按出现顺序抽出答案字母 */
function extractAnswers(fnBody) {
  // 风格一：答案对象  var answers = { q1_ch08: 'b', q2_ch08: 'b', ... };
  const objM = fnBody.match(/var\s+answers\s*=\s*\{([\s\S]*?)\}/);
  if (objM) {
    const out = [];
    const re = /:\s*["']([a-dA-D])["']/g;
    let m;
    while ((m = re.exec(objM[1])) !== null) out.push(m[1].toLowerCase());
    if (out.length) return out;
  }
  // 风格二：逐题 if  if (ans && ans.value === "b") correct++;
  const out = [];
  const re = /\.value\s*===\s*(?:answers\[[^\]]*\]|["']([a-dA-D])["'])/g;
  let m;
  while ((m = re.exec(fnBody)) !== null) out.push((m[1] || '').toLowerCase());
  return out.filter(Boolean);
}

/** 给自测区加上 data-quiz / data-answers；找不到 #quiz-KEY 就退回到所在的 .exercise-box */
function attachQuizData(html, key, answers) {
  const attrs = ' data-quiz="' + key + '" data-answers="' + answers.join(',') + '"';
  const direct = new RegExp('(<div\\s+id="quiz-' + key + '")');
  if (direct.test(html)) return { html: html.replace(direct, '$1' + attrs), where: '#quiz-' + key };

  const resMark = 'id="quiz-result-' + key + '"';
  const resIdx = html.indexOf(resMark);
  if (resIdx < 0) return { html, where: null };

  // 往前找最近的一个 exercise-box 开标签
  const boxMark = '<div class="exercise-box">';
  const boxIdx = html.lastIndexOf(boxMark, resIdx);
  if (boxIdx < 0) return { html, where: null };

  const head = html.slice(0, boxIdx);
  const tail = html.slice(boxIdx + boxMark.length);
  return {
    html: head + '<div class="exercise-box" data-quiz="' + key + '" data-answers="' + answers.join(',') + '">' + tail,
    where: '所在 .exercise-box'
  };
}

function processFile(file) {
  const p = path.join(ROOT, file);
  let src = fs.readFileSync(p, 'utf8');
  const fnRe = /function\s+checkQuiz_(\w+)\s*\(\s*\)\s*\{[\s\S]*?\n\}/;
  const mm = src.match(fnRe);
  if (!mm) return null;

  const key = mm[1];
  const answers = extractAnswers(mm[0]);
  if (!answers.length) return { file, error: '未从函数里解析出答案' };

  let out = src;
  const log = [];

  // 2. 自测区加 data 属性
  const att = attachQuizData(out, key, answers);
  if (!att.where) return { file, error: '找不到容器 #quiz-' + key + '，也找不到所在 .exercise-box' };
  out = att.html;
  log.push('挂到 ' + att.where + '，data-answers="' + answers.join(',') + '"');

  // 3. 按钮改为统一入口
  const btnRe = new RegExp('onclick="checkQuiz_' + key + '\\(\\)"');
  if (btnRe.test(out)) {
    out = out.replace(btnRe, 'onclick="CourseQuiz.check(this)"');
    log.push('按钮改走 CourseQuiz.check');
  } else {
    log.push('⚠ 未找到按钮 onclick');
  }

  // 结果 div 补 class
  const resRe = new RegExp('(<div id="quiz-result-' + key + '")');
  if (resRe.test(out) && !new RegExp('<div class="quiz-result" id="quiz-result-' + key).test(out)) {
    out = out.replace(resRe, '$1 class="quiz-result"');
  }

  // 4. 删除内联函数
  out = out.replace(fnRe, '');
  log.push('删除内联判分函数 ' + mm[0].split('\n').length + ' 行');

  // 5. 引入 quiz.js（放在 nav.js 之后）
  if (!out.includes('js/quiz.js')) {
    const anchor = '<script src="js/nav.js"></script>';
    if (out.includes(anchor)) {
      out = out.replace(anchor, anchor + '\n<script src="js/quiz.js"></script>');
    } else {
      out = out.replace(/<\/body>/, '<script src="js/quiz.js"></script>\n</body>');
    }
    log.push('引入 quiz.js');
  }

  return { file, key, answers, changed: out !== src, out, log, before: src.length, after: out.length };
}

const files = fs.readdirSync(ROOT).filter(f => /^chapter\d+.*\.html$/.test(f)).sort((a, b) =>
  parseInt((a.match(/\d+/) || [0])[0], 10) - parseInt((b.match(/\d+/) || [0])[0], 10));

console.log(APPLY ? '=== 写入模式 ===' : '=== 干跑模式（加 --apply 生效）===');
let n = 0, saved = 0;
const keys = [];
for (const f of files) {
  const r = processFile(f);
  if (!r) continue;
  if (r.error) { console.log(`  ✗ ${f}  ${r.error}`); continue; }
  n++;
  keys.push(r.key + '(' + r.answers.length + ')');
  saved += r.before - r.after;
  console.log(`  ${f}  key=${r.key}  答案=[${r.answers.join(',')}]  ${r.log.join(' / ')}`);
  if (APPLY) fs.writeFileSync(path.join(ROOT, f), r.out, 'utf8');
}
console.log(`\n共处理 ${n} 章，净减 ${saved} 字节`);
console.log('答案键：' + keys.join('  '));
