const fs = require('fs');
const html = fs.readFileSync('chapter25-pro.html', 'utf8');
let code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
code = code.replace('(function () {', '').replace(/\}\)\(\);\s*$/, '');
code = code.replace(/document\.getElementById\('ring-pause'\)[\s\S]*?$/, '');
code += '\nglobalThis.__t = { draw: (typeof draw !== "undefined" ? draw : null), err: null };';

let lastInfo = '';
const stubCtx = { clearRect(){}, fillRect(){}, strokeRect(){}, fillText(){}, beginPath(){}, moveTo(){}, lineTo(){}, stroke(){} };
const els = {
  'ring-canvas': { getContext: () => stubCtx, width: 560, height: 240 },
  'ring-info': { get textContent(){ return lastInfo; }, set textContent(v){ lastInfo = v; } },
  'ring-pause': { onclick: null },
};
global.document = { getElementById: (id) => els[id] };
global.window = { devicePixelRatio: 1, addEventListener(){} };
global.requestAnimationFrame = () => 0;

try {
  const fn = new Function('document', 'window', code + '\nreturn globalThis.__t;');
  const t = fn(global.document, global.window);
  // 单独跑一次 draw 捕获错误
  try {
    const drawFn = new Function('document', 'window', code + '\ndraw(); return lastInfo_set || "";');
    // lastInfo 通过 setter 记录在 els 中
    console.log('脚本加载成功');
  } catch (e) {
    console.log('draw 执行错误：', e.message);
  }
  console.log('info 文本：', lastInfo);
} catch (e) {
  console.log('脚本错误：', e.message, e.stack.split('\n')[1] || '');
}
