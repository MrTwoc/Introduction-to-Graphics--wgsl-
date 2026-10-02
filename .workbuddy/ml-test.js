// 迷你链接器逻辑自测（不涉及 DOM）
const fs = require('fs');
const path = require('path');

global.document = {
  readyState: 'complete',
  querySelectorAll: () => [],
  addEventListener: () => {}
};
global.window = {};

const src = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'mini-linker.js'),
  'utf8'
);
eval(src);

const ML = global.window.MiniLinker;

function show(label, flags) {
  const r = ML.link(ML.sources, 'package::main', flags);
  console.log('\n' + '='.repeat(66));
  console.log('  ' + label);
  console.log('='.repeat(66));
  console.log(r.wgsl);
  console.log('-'.repeat(66));
  console.log('模块数:', r.emitted.length, '| 行数:', r.lineCount, '| @if 删除行数:', r.removed);
  console.log('改名:', r.renamed.map(x => x.from + ' -> ' + x.to).join(', '));
  console.log('警告:', r.warnings.length ? r.warnings : '（无）');
  console.log('步骤:');
  r.steps.forEach(s => console.log('   ' + s.title + ' | ' + s.text));
  return r;
}

const a = show('DEBUG = false, USE_DIRT = true', { DEBUG: false, USE_DIRT: true });
const b = show('DEBUG = true,  USE_DIRT = false', { DEBUG: true, USE_DIRT: false });

// --- 断言 ---
let fails = 0;
function ok(cond, msg) {
  if (!cond) { console.log('  ❌ FAIL: ' + msg); fails++; }
  else console.log('  ✅ ' + msg);
}

console.log('\n' + '='.repeat(66));
console.log('  断言');
console.log('='.repeat(66));

ok(a.wgsl.indexOf('colors_GRASS') >= 0, 'GRASS 被改名为 colors_GRASS');
ok(a.wgsl.indexOf('noise_hash21') >= 0, 'hash21 被改名为 noise_hash21');
ok(a.wgsl.indexOf('fn vs') >= 0, '根模块的 vs 未被改名');
ok(a.wgsl.indexOf('struct VOut') >= 0, '根模块的 VOut 未被改名');
ok(a.wgsl.indexOf('DEBUG_TINT') < 0, 'DEBUG=false 时 DEBUG_TINT 完全不存在');
ok(a.wgsl.indexOf('debug_DEBUG_TINT') < 0, 'DEBUG=false 时 debug 模块未被输出');
ok(a.wgsl.indexOf('@if') < 0, '@if 已被完全翻译掉，输出无残留');
ok(a.wgsl.indexOf('color = colors_DIRT') >= 0, 'USE_DIRT=true 时保留 DIRT 语句');
ok(a.wgsl.indexOf('import') < 0, '输出中不含 import 语句');

ok(b.wgsl.indexOf('debug_DEBUG_TINT') >= 0, 'DEBUG=true 时 debug 模块出现');
ok(b.wgsl.indexOf('const debug_DEBUG_TINT') >= 0, 'debug 常量带模块前缀');
ok(b.wgsl.indexOf('colors_DIRT') < 0, 'USE_DIRT=false 时 DIRT 被删除');

// 顺序检查：依赖必须排在 main 前面
const iColors = a.wgsl.indexOf('package::colors');
const iNoise = a.wgsl.indexOf('package::noise');
const iMain = a.wgsl.indexOf('package::main');
ok(iColors >= 0 && iNoise >= 0 && iMain >= 0, '三个模块都被输出（DEBUG=false 时无 debug）');
ok(iColors < iMain && iNoise < iMain, '被依赖的模块排在根模块之前');

console.log('\n' + (fails === 0 ? '全部断言通过 ✅' : fails + ' 条断言失败 ❌'));
process.exit(fails === 0 ? 0 : 1);
