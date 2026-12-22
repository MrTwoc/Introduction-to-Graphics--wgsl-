/**
 * wesl-verify.mjs —— 用官方 wesl linker 复核 W1–W6 的关键示例（可选脚本）
 *
 * 课程本身零依赖，本脚本不参与 npm run check；只在你想核对"官方 linker 现在
 * 到底怎么表现"时手动运行：
 *
 *   npm i --no-save --no-package-lock wesl@0.7.31
 *   node .workbuddy/wesl-verify.mjs
 *   # 验证完可以删掉 node_modules
 *
 * 复核日期：2026-12-22，wesl@0.7.31（npm 最新版）。
 * 结果记录在 WESL官方链接器实测-2026-12-22.md。
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { link } from 'wesl';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
let fail = 0;

function ok(cond, label, detail) {
  if (cond) {
    pass++;
    console.log('  ✅ ' + label);
  } else {
    fail++;
    console.log('  ❌ ' + label + (detail ? ' — ' + detail : ''));
  }
}

async function run(label, params) {
  try {
    return { ok: true, dest: (await link(params)).dest };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e).split('\n')[0] };
  }
}

// 读取迷你链接器内置的 4 个模块源码（W1/W2 演示用）
globalThis.document = { readyState: 'complete', querySelectorAll: () => [], addEventListener: () => {} };
globalThis.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'mini-linker.js'), 'utf8'));
const ML = globalThis.window.MiniLinker;
const SRC = ML.sources;

let weslVersion = '未知';
try {
  weslVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'wesl', 'package.json'), 'utf8')).version;
} catch (e) { /* 允许从其它位置解析到 wesl */ }

console.log('=== 官方 wesl linker 复核（wesl@' + weslVersion + '）===\n');

// ---------- W1 / W2：迷你链接器的 4 个模块 ----------
{
  const r = await run('mini sources (DEBUG=false, USE_DIRT=true)', {
    weslSrc: SRC, rootModuleName: 'package::main',
    conditions: { DEBUG: false, USE_DIRT: true },
  });
  ok(r.ok, 'W1 迷你示例可以链接', r.error);
  if (r.ok) {
    ok(!/@if\b/.test(r.dest), 'W2 产物里不再有 @if');
    ok(!/^\s*import\b/m.test(r.dest), 'W1 产物里不再有 import');
    ok(!/DEBUG_TINT/.test(r.dest), 'W2 DEBUG=false 时 DEBUG_TINT 被删除');
    ok(/\bDIRT\b/.test(r.dest), 'W2 USE_DIRT=true 时 DIRT 保留');
    ok(/\bhash21\b/.test(r.dest) && !/noise_hash21/.test(r.dest), 'W1 JS linker 不改写无冲突的名字（hash21 原样保留）');
  }
}
{
  const r = await run('mini sources (DEBUG=true, USE_DIRT=false)', {
    weslSrc: SRC, rootModuleName: 'package::main',
    conditions: { DEBUG: true, USE_DIRT: false },
  });
  ok(r.ok, 'W1 另一组开关也能链接', r.error);
  if (r.ok) {
    ok(/DEBUG_TINT/.test(r.dest), 'W2 DEBUG=true 时 DEBUG_TINT 保留');
    ok(!/\bDIRT\b/.test(r.dest), 'W2 USE_DIRT=false 时 DIRT 被删除');
  }
}

// ---------- W2：@elif / @else ----------
{
  const r = await run('W2 @if/@elif/@else', {
    weslSrc: {
      'main.wesl': `
        @if(DEBUG)
        const TINT: vec3f = vec3f(1.0, 0.0, 0.0);
        @elif(LOW_END)
        const TINT: vec3f = vec3f(0.0, 1.0, 0.0);
        @else
        const TINT: vec3f = vec3f(0.0, 0.0, 1.0);
        @fragment fn fs() -> @location(0) vec4f { return vec4f(TINT, 1.0); }
      `,
    },
    rootModuleName: 'main',
    conditions: { DEBUG: false, LOW_END: true },
  });
  ok(r.ok && /vec3f\(0\.0, 1\.0, 0\.0\)/.test(r.dest) && !/vec3f\(1\.0, 0\.0, 0\.0\)/.test(r.dest),
    'W2 @elif 命中时只保留对应分支', r.error);
}

// ---------- W2：未提供的开关（规范 vs 实现落差） ----------
{
  const r = await run('W2 missing condition', {
    weslSrc: {
      'main.wesl': `
        @fragment fn fs() -> @location(0) vec4f {
          var c = vec3f(0.5);
          @if(DEBUG) c = vec3f(1.0, 0.0, 0.0);
          return vec4f(c, 1.0);
        }
      `,
    },
    rootModuleName: 'main',
  });
  ok(r.ok && !/1\.0, 0\.0, 0\.0/.test(r.dest),
    'W2 已知落差：0.7.31 缺省开关仍静默当 false（规范要求链接期错误；若此条失败说明实现已变化，请同步更新 W1/W2）',
    r.ok ? '行为已变化：link 抛错 = ' + r.error : r.error);
}

// ---------- W1：通配导入、传递引用收集 ----------
{
  const r = await run('W1 wildcard import', {
    weslSrc: {
      'main.wesl': 'import package::utils::*;\n@fragment fn fs() -> @location(0) vec4f { return vec4f(helper(), 0.0, 0.0, 1.0); }',
      'utils.wesl': 'fn helper() -> f32 { return 1.0; }',
    },
    rootModuleName: 'main',
  });
  ok(!r.ok && /invalid import/i.test(r.error || ''), 'W1 通配导入被当前 linker 拒绝（规范有、工具未支持）', r.error);
}
{
  const r = await run('W1 unused import of nonexistent module', {
    weslSrc: {
      'main.wesl': 'import package::ghost::nothing;\n@fragment fn fs() -> @location(0) vec4f { return vec4f(0.5); }',
    },
    rootModuleName: 'main',
  });
  ok(r.ok, 'W1 没被引用的模块不会被检查/加载（即使文件不存在）', r.error);
}
{
  const r = await run('W1 unused import of existing module', {
    weslSrc: {
      'main.wesl': 'import package::colors::GRASS;\n@fragment fn fs() -> @location(0) vec4f { return vec4f(0.5); }',
      'colors.wesl': 'const GRASS: vec3f = vec3f(0.3, 0.8, 0.2);',
    },
    rootModuleName: 'main',
  });
  ok(r.ok && !/GRASS/.test(r.dest), 'W1 只 import 不引用时模块不进产物（传递引用收集）', r.error);
}

// ---------- W3：常量注入 / 虚拟模块 ----------
{
  const r = await run('W3 constants injection', {
    weslSrc: {
      'main.wesl': `
        var<private> lights: array<vec3f, constants::NumLights>;
        @fragment fn fs() -> @location(0) vec4f { return vec4f(f32(arrayLength(&lights))); }
      `,
    },
    rootModuleName: 'main',
    constants: { NumLights: 7 },
  });
  ok(r.ok && /const NumLights = 7;/.test(r.dest) && /array<vec3f, NumLights>/.test(r.dest),
    'W3 常量注入：注入 const 声明，数组声明保留常量名（不是字面量 7）', r.error);
}
{
  const r = await run('W3 constants in attribute', {
    weslSrc: {
      'main.wesl': `
        @group(0) @binding(constants::slot) var<uniform> u: f32;
        @fragment fn fs() -> @location(0) vec4f { return vec4f(u); }
      `,
    },
    rootModuleName: 'main',
    constants: { slot: 3 },
  });
  ok(r.ok && /@binding\(slot\)/.test(r.dest) && /const slot = 3;/.test(r.dest),
    'W3 常量可用于 attribute：输出 @binding(slot) 与 const slot = 3;', r.error);
}
{
  const r = await run('W3 missing constants', {
    weslSrc: {
      'main.wesl': `
        var<private> lights: array<vec3f, constants::NumLights>;
        @fragment fn fs() -> @location(0) vec4f { return vec4f(f32(arrayLength(&lights))); }
      `,
    },
    rootModuleName: 'main',
  });
  ok(!r.ok && /module not found/i.test(r.error || ''), 'W3 缺少 constants 时确实报链接错误', r.error);
}
{
  const r = await run('W3 virtualLibs', {
    weslSrc: {
      'main.wesl': 'import my_generated::generated;\n@fragment fn fs() -> @location(0) vec4f { return vec4f(generated()); }',
    },
    rootModuleName: 'main',
    virtualLibs: { my_generated: () => 'fn generated() -> f32 { return 1.0; }' },
  });
  ok(r.ok && /fn generated\(\) -> f32/.test(r.dest), 'W3 虚拟模块：宿主生成的函数被注入产物', r.error);
}

// ---------- W4：Visibility ----------
{
  const r = await run('W4 public fn visibility', {
    weslSrc: {
      'main.wesl': 'public fn helper() -> f32 { return 1.0; }\n@fragment fn fs() -> @location(0) vec4f { return vec4f(helper()); }',
    },
    rootModuleName: 'main',
  });
  ok(!r.ok, 'W4 可见性关键字目前仍不被 0.7.31 linker 接受（规范已定义、实现未跟上）', r.ok ? '居然通过了' : '');
}

console.log('\n=== 汇总 ===');
console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
process.exit(fail ? 1 : 0);
