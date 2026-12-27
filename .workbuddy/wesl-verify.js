/**
 * wesl-verify.js —— 官方 wesl linker 回归校验（npm run check 的必跑项）
 *
 * 为什么从"可选脚本"升级为必跑项：
 *   W1–W7 的示例只有在真实 linker 下链接成功、且链接出的 WGSL 能被
 *   Chrome/Tint 编译通过，才算"仍然有效"。可选脚本没人跑，示例会悄悄烂掉。
 *
 * 它做三件事：
 *   1. 断言 node_modules 里的 wesl 版本严格等于 PINNED_WESL（package.json 同版本锁定）
 *   2. 对 W1–W7 的关键示例（W7 为 examples/wesl-voxel/shaders）逐条链接断言
 *   3. 把所有应能编译的链接产物写到 wesl-linked.json，由 wgsl-runner.js 交给
 *      Chrome + SwiftShader 做真实 WGSL 编译（链接产物必须 0 错误，不参与豁免）
 *
 * 运行：npm run wesl-verify   （或 node .workbuddy/wesl-verify.js）
 * 首次使用前在仓库根目录执行：npm install
 *
 * 历史复核：2026-12-22 首次实测 wesl@0.7.31（记录见 WESL官方链接器实测-2026-12-22.md）。
 * 本次复核：2026-12-27，wesl@0.7.31（锁定版本）。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PINNED_WESL = '0.7.31';
const VERIFY_DATE = '2026-12-27';

const linkedOutputs = []; // { name, source, code }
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

function readWeslVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'wesl', 'package.json'), 'utf8')).version;
  } catch (e) {
    return null;
  }
}

(async function main() {
  try {
    const weslVersion = readWeslVersion();
    console.log('=== 官方 wesl linker 回归校验（wesl@' + (weslVersion || '未安装') + '，复核日期 ' + VERIFY_DATE + '）===\n');

    if (!weslVersion) {
      console.error('❌ 未找到 node_modules/wesl —— 请先在仓库根目录执行 npm install');
      process.exit(1);
      return;
    }

    ok(weslVersion === PINNED_WESL,
      'wesl 版本锁定：package.json 的 devDependencies 与已安装版本一致（期望 ' + PINNED_WESL + '，实际 ' + weslVersion + '）');

    const { link } = await import('wesl/core');

    function emit(name, source, dest) {
      linkedOutputs.push({ name, source, code: dest });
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
    // eslint-disable-next-line no-eval
    eval(fs.readFileSync(path.join(ROOT, 'js', 'mini-linker.js'), 'utf8'));
    const ML = globalThis.window.MiniLinker;
    const SRC = ML.sources;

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
        emit('W1/W2 迷你示例 DEBUG=false USE_DIRT=true', 'js/mini-linker.js sources（W1/W2 演示）', r.dest);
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
        emit('W1/W2 迷你示例 DEBUG=true USE_DIRT=false', 'js/mini-linker.js sources（W1/W2 演示）', r.dest);
      }
    }

    // ---------- W2：@if / @elif / @else ----------
    const W2_CHAIN = `
        @if(DEBUG)
        const TINT: vec3f = vec3f(1.0, 0.0, 0.0);
        @elif(LOW_END)
        const TINT: vec3f = vec3f(0.0, 1.0, 0.0);
        @else
        const TINT: vec3f = vec3f(0.0, 0.0, 1.0);
        @fragment fn fs() -> @location(0) vec4f { return vec4f(TINT, 1.0); }
      `;
    {
      const r = await run('W2 @if/@elif/@else -> @elif', {
        weslSrc: { 'main.wesl': W2_CHAIN },
        rootModuleName: 'main',
        conditions: { DEBUG: false, LOW_END: true },
      });
      ok(r.ok && /vec3f\(0\.0, 1\.0, 0\.0\)/.test(r.dest) && !/vec3f\(1\.0, 0\.0, 0\.0\)/.test(r.dest),
        'W2 @elif 命中时只保留对应分支', r.error);
      if (r.ok) emit('W2 @elif 分支（DEBUG=false LOW_END=true）', 'chapterW2.html @if/@elif/@else 链', r.dest);
    }
    {
      const r = await run('W2 @if/@elif/@else -> @else', {
        weslSrc: { 'main.wesl': W2_CHAIN },
        rootModuleName: 'main',
        conditions: { DEBUG: false, LOW_END: false },
      });
      ok(r.ok && /vec3f\(0\.0, 0\.0, 1\.0\)/.test(r.dest) && !/vec3f\(0\.0, 1\.0, 0\.0\)/.test(r.dest),
        'W2 @else 兜底分支只保留一份', r.error);
      if (r.ok) emit('W2 @else 分支（DEBUG=false LOW_END=false）', 'chapterW2.html @if/@elif/@else 链', r.dest);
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
      if (r.ok) emit('W2 未提供开关（0.7.31 静默 false）', 'chapterW2.html 未提供开关对照', r.dest);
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
            @fragment fn fs() -> @location(0) vec4f { return vec4f(lights[0], 1.0); }
          `,
        },
        rootModuleName: 'main',
        constants: { NumLights: 7 },
      });
      ok(r.ok && /const NumLights = 7;/.test(r.dest) && /array<vec3f, NumLights>/.test(r.dest),
        'W3 常量注入：注入 const 声明，数组声明保留常量名（不是字面量 7）', r.error);
      if (r.ok) emit('W3 constants::NumLights=7', 'chapterW3.html constants 注入', r.dest);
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
      if (r.ok) emit('W3 @binding(constants::slot)', 'chapterW3.html constants 用于 attribute', r.dest);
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
      if (r.ok) emit('W3 virtualLibs 虚拟模块', 'chapterW3.html virtualLibs', r.dest);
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

    // ---------- W5：最小工程 shaders/app.wesl（两种 DEBUG） ----------
    {
      const APP = `fn base_color() -> vec3f {
  return vec3f(0.30, 0.80, 0.20);        // 草绿
}

@fragment
fn fs_main() -> @location(0) vec4f {
  var c = base_color();
  @if(DEBUG) c = vec3f(1.0, 0.0, 1.0);   // 调试品红
  return vec4f(c, 1.0);
}`;
      const off = await run('W5 app.wesl DEBUG=false', {
        weslSrc: { 'app.wesl': APP }, rootModuleName: 'app', conditions: { DEBUG: false },
      });
      ok(off.ok && !/1\.0, 0\.0, 1\.0/.test(off.dest) && /base_color/.test(off.dest),
        'W5 app.wesl：DEBUG=false 时品红调试行被删掉', off.error);
      if (off.ok) emit('W5 app.wesl DEBUG=false', 'chapterW5.html 最小工程 shaders/app.wesl', off.dest);

      const on = await run('W5 app.wesl DEBUG=true', {
        weslSrc: { 'app.wesl': APP }, rootModuleName: 'app', conditions: { DEBUG: true },
      });
      ok(on.ok && /1\.0, 0\.0, 1\.0/.test(on.dest) && !/@if\b/.test(on.dest),
        'W5 app.wesl：DEBUG=true 时品红调试行保留，@if 已消失', on.error);
      if (on.ok) emit('W5 app.wesl DEBUG=true', 'chapterW5.html 最小工程 shaders/app.wesl', on.dest);
    }

    // ---------- W6：voxel_wgsl 包（libs + lib.wesl 根级寻址） ----------
    {
      const voxelPkg = {
        name: 'voxel_wgsl',
        edition: '2026_pre',
        modules: {
          './colors.wesl': 'const GRASS: vec3f = vec3f(0.30, 0.80, 0.20);\nconst DIRT: vec3f = vec3f(0.55, 0.35, 0.15);',
          './noise.wesl': 'fn hash21(p: vec2f) -> f32 { let h = dot(p, vec2f(127.1, 311.7)); return fract(sin(h) * 43758.5453); }',
          './lighting.wesl': 'fn shade(normal: vec3f, albedo: vec3f) -> vec3f { let ndotl = max(dot(normal, vec3f(0.0, 1.0, 0.0)), 0.0); return albedo * ndotl; }',
          './lib.wesl': 'import voxel_wgsl::colors::{GRASS, DIRT};\nfn voxel_color(id: u32) -> vec3f { if (id == 0u) { return GRASS; } if (id == 1u) { return DIRT; } return vec3f(0.5); }',
        },
      };
      const r = await run('W6 voxel_wgsl package', {
        weslSrc: {
          'main.wesl': `import voxel_wgsl::voxel_color;
import voxel_wgsl::colors::GRASS;
import voxel_wgsl::noise::hash21;
import voxel_wgsl::lighting::shade;

@fragment fn fs_main() -> @location(0) vec4f {
  let c = shade(vec3f(0.0, 1.0, 0.0), GRASS);
  let v = voxel_color(0u);
  return vec4f(c * (0.8 + 0.2 * hash21(vec2f(1.0, 2.0))) + v * 0.1, 1.0);
}`,
        },
        rootModuleName: 'main',
        libs: [voxelPkg],
      });
      ok(r.ok && /fn voxel_color/.test(r.dest) && /fn shade/.test(r.dest) && /fn hash21/.test(r.dest) && !/^\s*import\b/m.test(r.dest),
        'W6 voxel_wgsl 包：lib.wesl 根级寻址（voxel_wgsl::voxel_color）+ 跨包模块合并进产物', r.error);
      if (r.ok) emit('W6 voxel_wgsl 包 + lib.wesl 根级寻址', 'chapterW6.html 使用方 main.wesl', r.dest);
    }

    // ---------- W7：示例工程 examples/wesl-voxel ----------
    {
      const EXAMPLE = path.join(ROOT, 'examples', 'wesl-voxel');
      const SHADERS = path.join(EXAMPLE, 'shaders');
      const weslSrc = {};
      try {
        for (const f of fs.readdirSync(SHADERS).filter(x => /\.w[eg]sl$/.test(x)).sort()) {
          weslSrc[f] = fs.readFileSync(path.join(SHADERS, f), 'utf8');
        }
      } catch (e) { /* 下面用断言报告 */ }
      const names = Object.keys(weslSrc);
      ok(names.join(',') === 'colors.wesl,lighting.wesl,main.wesl,noise.wesl',
        'W7 示例工程定位到 4 个着色器模块（colors / noise / lighting / main）', names.join(',') || '目录缺失');

      const hqOn = await run('W7 example HIGH_QUALITY=true', {
        weslSrc, rootModuleName: 'main',
        conditions: { HIGH_QUALITY: true }, constants: { NumSamples: 8 },
      });
      ok(hqOn.ok && /const NumSamples = 8;/.test(hqOn.dest) && /soft/.test(hqOn.dest)
        && !/@if\b/.test(hqOn.dest) && !/^\s*import\b/m.test(hqOn.dest),
        'W7 示例 HIGH_QUALITY=true：保留柔影采样循环，注入 const NumSamples = 8;，@if/import 已清除', hqOn.error);
      if (hqOn.ok) emit('W7 示例 HIGH_QUALITY=true NumSamples=8', 'examples/wesl-voxel/shaders/*.wesl', hqOn.dest);

      const hqOff = await run('W7 example HIGH_QUALITY=false', {
        weslSrc, rootModuleName: 'main',
        conditions: { HIGH_QUALITY: false }, constants: { NumSamples: 8 },
      });
      ok(hqOff.ok && !/NumSamples/.test(hqOff.dest) && !/soft/.test(hqOff.dest) && /fn shade/.test(hqOff.dest),
        'W7 示例 HIGH_QUALITY=false：整段柔影采样与 NumSamples 常量在链接期被删掉（只剩基础光照）', hqOff.error);
      if (hqOff.ok && hqOn.ok) {
        ok(hqOff.dest.split('\n').length < hqOn.dest.split('\n').length,
          'W7 示例两个变体的产物行数不同（高画质更长）',
          hqOff.ok ? hqOff.dest.split('\n').length + ' vs ' + hqOn.dest.split('\n').length : '');
      }
      if (hqOff.ok) emit('W7 示例 HIGH_QUALITY=false NumSamples=8', 'examples/wesl-voxel/shaders/*.wesl', hqOff.dest);

      const hq4 = await run('W7 example NumSamples=4', {
        weslSrc, rootModuleName: 'main',
        conditions: { HIGH_QUALITY: true }, constants: { NumSamples: 4 },
      });
      ok(hq4.ok && /const NumSamples = 4;/.test(hq4.dest) && !/const NumSamples = 8;/.test(hq4.dest),
        'W7 示例 constants::NumSamples 由宿主决定：传 4 时产物变成 const NumSamples = 4;', hq4.error);
      if (hq4.ok) emit('W7 示例 HIGH_QUALITY=true NumSamples=4', 'examples/wesl-voxel/shaders/*.wesl', hq4.dest);

      const read = (rel) => { try { return fs.readFileSync(path.join(EXAMPLE, rel), 'utf8'); } catch (e) { return ''; } };
      const mainJs = read('src/main.js');
      const viteCfg = read('vite.config.js');
      const toml = read('wesl.toml');
      ok(/from\s+["']wesl["']/.test(mainJs) && /\.wesl\?link/.test(mainJs)
        && /conditions\s*:/.test(mainJs) && /constants\s*:/.test(mainJs),
        'W7 示例宿主接线：src/main.js 用 ?link + link({ conditions, constants })');
      ok(/wesl-plugin\/vite/.test(viteCfg) && /viteWesl\s*\(/.test(viteCfg),
        'W7 示例构建接线：vite.config.js 挂载 viteWesl()');
      ok(/edition\s*=\s*"2026_pre"/.test(toml) && /root\s*=\s*"\.\/shaders"/.test(toml),
        'W7 示例配置：wesl.toml 写了 edition = "2026_pre" 与 root = "./shaders"');
    }

    // ---------- 导出链接产物 ----------
    const outFile = path.join(__dirname, 'wesl-linked.json');
    fs.writeFileSync(outFile, JSON.stringify({
      date: VERIFY_DATE,
      weslVersion,
      outputs: linkedOutputs,
    }, null, 1), 'utf8');

    console.log('\n=== 汇总 ===');
    console.log('复核日期：' + VERIFY_DATE + '   锁定版本：wesl@' + PINNED_WESL + '   实际版本：wesl@' + weslVersion);
    console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项；导出链接产物 ' + linkedOutputs.length + ' 份 → ' + path.basename(outFile));
    if (fail === 0) {
      console.log('★ 官方 wesl linker 复核全部通过（' + pass + ' 项断言），' + linkedOutputs.length + ' 份链接产物交由 wgsl-runner 做真实 WGSL 编译');
    }
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error('❌ wesl-verify 运行异常：' + (e && e.stack ? e.stack : e));
    process.exit(1);
  }
})();
