/* ============================================================
 * mini-linker.js —— 极简 WESL linker 演示组件
 * ------------------------------------------------------------
 * 这是一个「真的会工作」的迷你链接器，用来把 WESL 的三件事
 * 当场演示给学生看：
 *
 *   1. imports  —— 把多个模块的代码收集起来
 *   2. 条件翻译 —— @if(flag) 在链接期决定某段代码「存在」还是「不存在」
 *   3. 名称改写 —— 非根模块的符号会被加上模块前缀，根模块的不会
 *
 * 输出的就是一个普通的 WGSL 字符串，直接交给 createShaderModule，
 * 并且真的画到 canvas 上 —— 让学生看到「链接之后确实能跑」。
 *
 * 用法：页面里放 <div class="ml-container" data-ml="wesl-linker"></div>
 * 引入 styles/mini-linker.css + js/mini-linker.js（脚本自动扫描挂载）
 * ============================================================ */
(function () {
  'use strict';

  /* ------------------------------------------------------------
   * 一、演示用的 WESL 源码（虚拟文件系统）
   * ------------------------------------------------------------ */

  var SOURCES = {
    'package::colors':
      '// 调色板模块 —— 只负责定义颜色，不画任何东西\n' +
      '// 在 WESL 里，一个 .wesl 文件就是一个「模块」\n' +
      '\n' +
      'const GRASS: vec3f = vec3f(0.30, 0.80, 0.20);\n' +
      '\n' +
      '// 开关关掉时，这个常量连「存在」都谈不上\n' +
      '@if(USE_DIRT)\n' +
      'const DIRT:  vec3f = vec3f(0.55, 0.35, 0.15);',

    'package::noise':
      '// 随机数模块 —— 给画面加一点颗粒感\n' +
      '// 想用这个函数的人，必须自己 import 进来\n' +
      '\n' +
      'fn hash21(p: vec2f) -> f32 {\n' +
      '  let h = dot(p, vec2f(127.1, 311.7));\n' +
      '  return fract(sin(h) * 43758.5453);\n' +
      '}',

    'package::debug':
      '// 调试模块 —— 只有 DEBUG 开关打开时，这个常量才存在\n' +
      '// 注意 @if 写在声明的「前面」，而不是包住它\n' +
      '\n' +
      '@if(DEBUG)\n' +
      'const DEBUG_TINT: vec3f = vec3f(1.0, 0.0, 1.0);',

    'package::main':
      '// 主模块（也就是「应用根模块」）—— 入口点写在这里\n' +
      '// import 必须放在文件最顶部\n' +
      '\n' +
      'import package::colors::{GRASS, DIRT};\n' +
      'import package::noise::hash21;\n' +
      'import package::debug::DEBUG_TINT;\n' +
      '\n' +
      'struct VOut {\n' +
      '  @builtin(position) pos: vec4f,\n' +
      '  @location(0) uv: vec2f,\n' +
      '};\n' +
      '\n' +
      '@vertex\n' +
      'fn vs(@builtin(vertex_index) vi: u32) -> VOut {\n' +
      '  var corners = array<vec2f, 3>(\n' +
      '    vec2f(-1.0, -1.0),\n' +
      '    vec2f( 3.0, -1.0),\n' +
      '    vec2f(-1.0,  3.0)\n' +
      '  );\n' +
      '  let p = corners[vi];\n' +
      '  var o: VOut;\n' +
      '  o.pos = vec4f(p, 0.0, 1.0);\n' +
      '  o.uv = p * 0.5 + vec2f(0.5, 0.5);\n' +
      '  return o;\n' +
      '}\n' +
      '\n' +
      '@fragment\n' +
      'fn fs(input: VOut) -> @location(0) vec4f {\n' +
      '  var color = GRASS;\n' +
      '  @if(USE_DIRT) color = DIRT;\n' +
      '  let n = hash21(input.uv * 8.0);\n' +
      '  color = color * (0.75 + 0.5 * n);\n' +
      '  @if(DEBUG) color = DEBUG_TINT;\n' +
      '  return vec4f(color, 1.0);\n' +
      '}'
  };

  var ROOT = 'package::main';
  var FILE_ORDER = ['package::main', 'package::colors', 'package::noise', 'package::debug'];

  function shortName(path) {
    return path.replace(/^package::/, '') + '.wesl';
  }

  /* ------------------------------------------------------------
   * 二、链接器本体（纯函数，不碰 DOM）
   * ------------------------------------------------------------ */

  // 去掉一行里的 // 注释，避免注释里的花括号干扰计数
  function stripComment(line) {
    var idx = line.indexOf('//');
    return idx >= 0 ? line.slice(0, idx) : line;
  }

  function braceDelta(line) {
    var s = stripComment(line), d = 0;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '{') d++;
      else if (s[i] === '}') d--;
    }
    return d;
  }

  // 匹配行首的 @if(...)，支持条件里带括号
  function matchIf(line) {
    var head = line.match(/^(\s*)@if\s*\(/);
    if (!head) return null;
    var indent = head[1];
    var start = head[0].length;
    var depth = 1, i = start;
    while (i < line.length) {
      if (line[i] === '(') depth++;
      else if (line[i] === ')') { depth--; if (depth === 0) break; }
      i++;
    }
    if (depth !== 0) return null;
    return { indent: indent, cond: line.slice(start, i), rest: line.slice(i + 1) };
  }

  // 条件求值：只支持 标识符 / ! / && / || / ( )
  function evalCond(expr, flags) {
    var tokens = expr.match(/[A-Za-z_][A-Za-z0-9_]*|&&|\|\||!|\(|\)/g) || [];
    var pos = 0;

    function peek() { return tokens[pos]; }

    function parsePrimary() {
      var t = tokens[pos];
      if (t === '(') {
        pos++;
        var v = parseOr();
        if (tokens[pos] === ')') pos++;
        return v;
      }
      pos++;
      if (t === undefined) return false;
      if (t === 'true') return true;
      if (t === 'false') return false;
      return flags[t] === true;
    }

    function parseUnary() {
      if (tokens[pos] === '!') { pos++; return !parseUnary(); }
      return parsePrimary();
    }

    function parseAnd() {
      var v = parseUnary();
      while (tokens[pos] === '&&') { pos++; var r = parseUnary(); v = (v && r) === true; }
      return v;
    }

    function parseOr() {
      var v = parseAnd();
      while (tokens[pos] === '||') { pos++; var r = parseAnd(); v = (v || r) === true; }
      return v;
    }

    try { return parseOr() === true; } catch (e) { return false; }
  }

  // 条件翻译：把 @if 处理掉，返回 { body, removed }
  function translateModule(src, flags) {
    var lines = src.split('\n');
    var out = [];
    var removed = 0;
    var i = 0;

    function collectElement(fromIndex, inlineRest) {
      // 收集一个「元素」：从 fromIndex 开始，到配对的 } 或行尾 ; 结束
      var collected = [];
      var depth = 0, seenOpen = false, finished = false, j = fromIndex;

      while (j < lines.length && !finished) {
        var raw = (j === fromIndex && inlineRest !== null) ? inlineRest : lines[j];
        collected.push(raw);
        depth += braceDelta(raw);
        if (stripComment(raw).indexOf('{') >= 0) seenOpen = true;

        if (seenOpen && depth <= 0) finished = true;
        else if (!seenOpen && stripComment(raw).indexOf(';') >= 0) finished = true;
        j++;
      }
      return { lines: collected, next: Math.max(j, fromIndex + 1) };
    }

    while (i < lines.length) {
      var hit = matchIf(lines[i]);

      if (!hit) { out.push(lines[i]); i++; continue; }

      var rest = hit.rest.trim();

      if (rest === '') {
        // 形式一：@if(...) 单独占一行，作用于「下一个声明」
        var el = collectElement(i + 1, null);
        if (evalCond(hit.cond, flags)) {
          for (var a = 0; a < el.lines.length; a++) out.push(el.lines[a]);
        } else {
          removed += el.lines.length;
        }
        i = el.next;
        continue;
      }

      if (rest.charAt(0) === '{') {
        // 形式二：@if(...) { ... } 语句块
        var blk = collectElement(i, hit.rest);
        if (evalCond(hit.cond, flags)) {
          out.push(hit.indent + blk.lines[0]);
          for (var b = 1; b < blk.lines.length; b++) out.push(blk.lines[b]);
        } else {
          removed += blk.lines.length;
        }
        i = blk.next;
        continue;
      }

      // 形式三：@if(...) 单条语句
      if (evalCond(hit.cond, flags)) out.push(hit.indent + rest);
      else removed += 1;
      i++;
    }

    return { body: out.join('\n'), removed: removed };
  }

  // 拆顶层逗号（忽略 { } 里面的逗号）
  function splitTopLevel(text) {
    var parts = [], buf = '', depth = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      if (c === ',' && depth === 0) { parts.push(buf); buf = ''; }
      else buf += c;
    }
    if (buf.trim()) parts.push(buf);
    return parts;
  }

  // 解析一个文件头部的 import 语句
  function parseImports(src) {
    var lines = src.split('\n');
    var imports = [];
    var bodyLines = [];
    var inHeader = true;

    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim();
      if (inHeader && (t === '' || t.indexOf('//') === 0)) continue;
      if (inHeader && /^import\s+/.test(t)) {
        imports.push(parseImportLine(t));
        continue;
      }
      inHeader = false;
      bodyLines.push(lines[i]);
    }
    return { imports: imports, body: bodyLines.join('\n') };
  }

  function parseImportLine(line) {
    var s = line.replace(/^import\s+/, '').replace(/;\s*$/, '').trim();
    var braceIdx = s.indexOf('{');
    if (braceIdx < 0) return { raw: s, items: null, tree: null };

    var modPath = s.slice(0, braceIdx).replace(/::\s*$/, '').trim();
    var inner = s.slice(braceIdx).trim();
    if (inner.charAt(0) === '{' && inner.charAt(inner.length - 1) === '}') {
      inner = inner.slice(1, -1);
    }
    var tree = [];
    expandItems(modPath, splitTopLevel(inner).map(function (x) { return x.trim(); }).filter(Boolean), tree);
    return { raw: modPath, items: tree.map(function (x) { return x.name; }), tree: tree };
  }

  // 展开 import package::a::{x, sub::{y, z}} 这种嵌套写法
  function expandItems(modPath, items, out) {
    items.forEach(function (it) {
      var bi = it.indexOf('{');
      if (bi >= 0) {
        var sub = it.slice(0, bi).replace(/::\s*$/, '').trim();
        var inner = it.slice(bi).trim();
        if (inner.charAt(0) === '{' && inner.charAt(inner.length - 1) === '}') {
          inner = inner.slice(1, -1);
        }
        expandItems(modPath + '::' + sub, splitTopLevel(inner).map(function (x) { return x.trim(); }).filter(Boolean), out);
      } else {
        out.push({ module: modPath, name: it });
      }
    });
  }

  // 把模块路径转成名称前缀：package::colors -> colors
  function manglePrefix(path) {
    return path.replace(/^package::/, '').replace(/::/g, '_');
  }

  // 扫描顶层声明，取出名字
  function collectDecls(body) {
    var names = [];
    var i = 0, depth = 0, start = 0, n = body.length;

    function push(end) {
      var text = body.slice(start, end);
      start = end;
      if (!text.trim()) return;

      // 去掉注释行与空行，只留下真正的声明代码
      var flat = text.split('\n')
        .map(function (l) { return l.replace(/\/\/.*$/, '').trim(); })
        .filter(function (l) { return l.length > 0; })
        .join(' ');
      if (!flat) return;

      // 去掉开头的属性（@vertex / @compute / @if 等）
      var t = flat.replace(/^(?:@[A-Za-z_]\w*\s*(?:\([^)]*\))?\s*)+/, '');
      var m = t.match(/^(fn|struct|const|var|alias|override)\b\s*(<[^>]*>)?\s*([A-Za-z_]\w*)/);
      if (m) names.push(m[3]);
    }

    while (i < n) {
      var c = body[i];
      if (c === '/' && body[i + 1] === '/') {
        while (i < n && body[i] !== '\n') i++;
        continue;
      }
      if (c === '{') { depth++; i++; continue; }
      if (c === '}') { depth--; i++; if (depth === 0) push(i); continue; }
      if (c === ';' && depth === 0) { i++; push(i); continue; }
      i++;
    }
    if (start < n && body.slice(start).trim()) push(n);
    return names;
  }

  function resolvePath(from, raw) {
    if (raw.indexOf('super::') === 0) {
      var parts = from.split('::');
      parts.pop();
      return parts.join('::') + '::' + raw.replace(/^super::/, '');
    }
    return raw;
  }

  // 一条 import 可能指向哪些模块（用于排依赖顺序）
  function importTargets(from, im) {
    var list = [];
    if (im.tree) {
      im.tree.forEach(function (t) { list.push(resolvePath(from, t.module)); });
      return list;
    }
    var raw = resolvePath(from, im.raw);
    list.push(raw);
    var idx = raw.lastIndexOf('::');
    if (idx > 0) list.push(raw.slice(0, idx));
    return list;
  }

  // 把一条 import 解析成 [{ module, name }]，返回 null 表示模块导入
  function resolveImport(from, im, files) {
    if (im.tree) {
      return im.tree.map(function (t) {
        return { module: resolvePath(from, t.module), name: t.name };
      });
    }
    var raw = resolvePath(from, im.raw);

    // 整条就是一个模块路径 → 模块导入（该模块所有声明都可用）
    if (files[raw]) {
      return files[raw].decls.map(function (n) { return { module: raw, name: n }; });
    }
    // package::noise::hash21 → 模块 package::noise 里的符号 hash21
    var idx = raw.lastIndexOf('::');
    if (idx > 0) {
      var mod = raw.slice(0, idx);
      if (files[mod]) return [{ module: mod, name: raw.slice(idx + 2) }];
    }
    return null;
  }

  // 依赖拓扑排序：被 import 的模块排在前面
  function topoOrder(files) {
    var visited = {}, out = [];
    function visit(path) {
      if (visited[path]) return;
      visited[path] = true;
      var f = files[path];
      if (f) {
        f.imports.forEach(function (im) {
          importTargets(path, im).forEach(function (t) {
            if (files[t]) visit(t);
          });
        });
      }
      if (f) out.push(path);
    }
    Object.keys(files).forEach(visit);
    return out;
  }

  // 只改写代码部分，不动注释
  function rewriteLine(line, map) {
    var idx = line.indexOf('//');
    var code = idx >= 0 ? line.slice(0, idx) : line;
    var comment = idx >= 0 ? line.slice(idx) : '';
    var out = code.replace(/[A-Za-z_]\w*/g, function (w) {
      return Object.prototype.hasOwnProperty.call(map, w) ? map[w] : w;
    });
    return out + comment;
  }

  /**
   * 主链接函数
   * @param {Object} sources  path -> 源码
   * @param {string} root     根模块路径
   * @param {Object} flags    特性开关
   */
  function link(sources, root, flags) {
    var steps = [];
    var warnings = [];
    var files = {};
    var removedTotal = 0;

    // 第 1 步：解析 import + 条件翻译
    Object.keys(sources).forEach(function (path) {
      var parsed = parseImports(sources[path]);
      var tr = translateModule(parsed.body, flags);
      files[path] = {
        imports: parsed.imports,
        body: tr.body,
        removed: tr.removed,
        decls: collectDecls(tr.body)
      };
      removedTotal += tr.removed;
    });

    var importCount = 0;
    Object.keys(files).forEach(function (p) { importCount += files[p].imports.length; });

    steps.push({
      title: '1  解析 import',
      text: '读到 ' + importCount + ' 条 import 语句，涉及 ' +
            Object.keys(sources).length + ' 个模块。'
    });

    steps.push({
      title: '2  条件翻译 @if',
      text: removedTotal > 0
        ? '按当前开关，删除了 ' + removedTotal + ' 行代码（它们根本不会进入最终结果）。'
        : '所有 @if 条件当前都成立，没有代码被删除。'
    });

    // 第 2 步：建立名称映射
    //   - selfMap：模块自己的声明要不要改名（根模块不改，其他模块加前缀）
    //   - maps    ：本模块里「外来名字」→ 链接后的名字
    var maps = {};
    var selfMaps = {};
    var renamed = [];

    Object.keys(files).forEach(function (p) {
      maps[p] = {};
      selfMaps[p] = {};
      if (p === root) return;
      var prefix = manglePrefix(p);
      files[p].decls.forEach(function (name) {
        var mangled = prefix + '_' + name;
        selfMaps[p][name] = mangled;
        renamed.push({ from: name, to: mangled, module: p, self: true });
      });
    });

    Object.keys(files).forEach(function (p) {
      files[p].imports.forEach(function (im) {
        var resolved = resolveImport(p, im, files);
        if (!resolved) {
          warnings.push('无法解析：import ' + im.raw);
          return;
        }
        resolved.forEach(function (r) {
          var targetFile = files[r.module];
          if (targetFile.decls.indexOf(r.name) < 0) {
            warnings.push(r.name + ' 被 @if 删掉了：当前开关下它不存在，引用它的语句也一并消失。这正是 @if 想要的效果。');
            return;
          }
          var mangled = (r.module === root)
            ? r.name
            : (manglePrefix(r.module) + '_' + r.name);
          maps[p][r.name] = mangled;
        });
      });
    });

    var externalCount = 0;
    Object.keys(maps).forEach(function (p) {
      if (p !== root) return;
      externalCount = Object.keys(maps[p]).length;
    });

    steps.push({
      title: '3  改写名称',
      text: renamed.length > 0
        ? externalCount + ' 个外来名字被指向带前缀的新名字；非根模块的 '
            + renamed.length + ' 个声明也全部加了前缀，根模块的一律保持原名。'
        : '没有需要改写的名字。'
    });

    // 第 3 步：按依赖顺序拼接
    var order = topoOrder(files);
    var chunks = [];
    var emitted = [];

    order.forEach(function (p) {
      var body = files[p].body.trim();
      if (!body) return;
      var map = Object.assign({}, selfMaps[p], maps[p]);
      var rewritten = body.split('\n').map(function (l) { return rewriteLine(l, map); }).join('\n');
      emitted.push(p);
      chunks.push('// ---------- 来自 ' + p + ' ----------\n' + rewritten);
    });

    var wgsl = chunks.join('\n\n');
    var lineCount = wgsl.split('\n').length;

    steps.push({
      title: '4  拼接输出',
      text: '把 ' + emitted.length + ' 个模块按依赖顺序拼成 1 个 WGSL 字符串，共 '
            + lineCount + ' 行。浏览器只认这个结果。'
    });

    return {
      wgsl: wgsl,
      steps: steps,
      warnings: warnings,
      renamed: renamed,
      lineCount: lineCount,
      removed: removedTotal,
      emitted: emitted
    };
  }

  /* ------------------------------------------------------------
   * 三、语法高亮（轻量版，够用就行）
   * ------------------------------------------------------------ */

  var KW = ['fn', 'var', 'let', 'const', 'struct', 'return', 'import', 'if', 'else',
            'array', 'alias', 'override', 'for', 'while', 'switch', 'break', 'continue'];
  var TY = ['vec2f', 'vec3f', 'vec4f', 'vec2u', 'vec3u', 'vec4u', 'vec2i', 'vec3i',
            'vec4i', 'mat4x4f', 'f32', 'u32', 'i32', 'bool'];

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlight(code) {
    return esc(code)
      .replace(/(\/\/[^\n]*)/g, '<span class="ml-c">$1</span>')
      .replace(/(@[A-Za-z_]\w*)/g, '<span class="ml-a">$1</span>')
      .replace(new RegExp('\\b(' + KW.join('|') + ')\\b', 'g'), '<span class="ml-k">$1</span>')
      .replace(new RegExp('\\b(' + TY.join('|') + ')\\b', 'g'), '<span class="ml-t">$1</span>')
      .replace(/\b(\d+\.?\d*)\b/g, '<span class="ml-n">$1</span>');
  }

  /* ------------------------------------------------------------
   * 四、WebGPU 渲染（把链接结果真的画出来）
   * ------------------------------------------------------------ */

  function renderLinked(canvas, statusEl, wgsl) {
    if (!navigator.gpu) {
      statusEl.textContent = '当前浏览器不支持 WebGPU，仅展示链接结果';
      statusEl.className = 'ml-status warn';
      return;
    }
    navigator.gpu.requestAdapter().then(function (adapter) {
      if (!adapter) throw new Error('没有可用的 GPU 适配器');
      return adapter.requestDevice();
    }).then(function (device) {
      var ctx = canvas.getContext('webgpu');
      var format = navigator.gpu.getPreferredCanvasFormat();
      ctx.configure({ device: device, format: format });

      var shader = device.createShaderModule({ code: wgsl });
      return shader.getCompilationInfo().then(function (info) {
        var errs = info.messages.filter(function (m) { return m.type === 'error'; });
        if (errs.length) {
          throw new Error('链接结果编译失败：' + errs[0].message);
        }
        var pipeline = device.createRenderPipeline({
          layout: 'auto',
          vertex: { module: shader, entryPoint: 'vs' },
          fragment: { module: shader, entryPoint: 'fs', targets: [{ format: format }] },
          primitive: { topology: 'triangle-list' }
        });

        var encoder = device.createCommandEncoder();
        var pass = encoder.beginRenderPass({
          colorAttachments: [{
            view: ctx.getCurrentTexture().createView(),
            clearValue: { r: 0.05, g: 0.05, b: 0.08, a: 1 },
            loadOp: 'clear',
            storeOp: 'store'
          }]
        });
        pass.setPipeline(pipeline);
        pass.draw(3);
        pass.end();
        device.queue.submit([encoder.finish()]);

        statusEl.textContent = '✅ 链接结果编译通过，已渲染（这就是 WESL 最终变成的东西）';
        statusEl.className = 'ml-status ok';
      });
    }).catch(function (e) {
      statusEl.textContent = '❌ ' + e.message;
      statusEl.className = 'ml-status error';
    });
  }

  /* ------------------------------------------------------------
   * 五、UI 挂载
   * ------------------------------------------------------------ */

  function mount(container) {
    var flags = { DEBUG: false, USE_DIRT: true };
    var currentFile = ROOT;

    container.innerHTML =
      '<div class="ml-head">' +
        '<div class="ml-title">迷你链接器：看看 linker 到底做了什么</div>' +
        '<div class="ml-flags">' +
          '<label class="ml-flag"><input type="checkbox" data-flag="USE_DIRT" checked><span>USE_DIRT</span></label>' +
          '<label class="ml-flag"><input type="checkbox" data-flag="DEBUG"><span>DEBUG</span></label>' +
        '</div>' +
      '</div>' +
      '<div class="ml-grid">' +
        '<div class="ml-pane">' +
          '<div class="ml-pane-title">你写的 WESL（4 个模块）</div>' +
          '<div class="ml-tabbar"></div>' +
          '<pre class="ml-code" data-role="source"></pre>' +
        '</div>' +
        '<div class="ml-pane">' +
          '<div class="ml-pane-title">linker 输出的 WGSL（1 个字符串）</div>' +
          '<div class="ml-outmeta" data-role="meta"></div>' +
          '<pre class="ml-code" data-role="output"></pre>' +
        '</div>' +
      '</div>' +
      '<div class="ml-steps" data-role="steps"></div>' +
      '<div class="ml-warn" data-role="warn"></div>' +
      '<div class="ml-stage">' +
        '<canvas width="360" height="240"></canvas>' +
        '<div class="ml-status" data-role="status">正在链接…</div>' +
      '</div>';

    var tabbar = container.querySelector('.ml-tabbar');
    var sourceEl = container.querySelector('[data-role="source"]');
    var outputEl = container.querySelector('[data-role="output"]');
    var metaEl = container.querySelector('[data-role="meta"]');
    var stepsEl = container.querySelector('[data-role="steps"]');
    var warnEl = container.querySelector('[data-role="warn"]');
    var statusEl = container.querySelector('[data-role="status"]');
    var canvas = container.querySelector('canvas');

    FILE_ORDER.forEach(function (path) {
      var btn = document.createElement('button');
      btn.className = 'ml-tab';
      btn.textContent = shortName(path);
      btn.setAttribute('data-file', path);
      btn.addEventListener('click', function () {
        currentFile = path;
        refreshSource();
        updateTabs();
      });
      tabbar.appendChild(btn);
    });

    function updateTabs() {
      Array.prototype.forEach.call(tabbar.children, function (b) {
        b.classList.toggle('active', b.getAttribute('data-file') === currentFile);
      });
    }

    function refreshSource() {
      sourceEl.innerHTML = highlight(SOURCES[currentFile]);
    }

    function refresh() {
      var result = link(SOURCES, ROOT, flags);

      outputEl.innerHTML = highlight(result.wgsl);
      metaEl.textContent = result.emitted.length + ' 个模块 → ' + result.lineCount + ' 行 WGSL' +
        (result.removed > 0 ? '（@if 删掉了 ' + result.removed + ' 行）' : '');

      stepsEl.innerHTML = result.steps.map(function (s) {
        return '<div class="ml-step"><div class="ml-step-t">' + esc(s.title) +
               '</div><div class="ml-step-x">' + esc(s.text) + '</div></div>';
      }).join('');

      if (result.renamed.length) {
        stepsEl.innerHTML += '<div class="ml-step ml-step-wide"><div class="ml-step-t">名称对照</div>' +
          '<div class="ml-rename">' + result.renamed.map(function (r) {
            return '<span class="ml-map"><b>' + esc(r.from) + '</b> → <i>' + esc(r.to) + '</i></span>';
          }).join('') + '</div></div>';
      }

      if (result.warnings.length) {
        warnEl.innerHTML = result.warnings.map(function (w) {
          return '<div>· ' + esc(w) + '</div>';
        }).join('');
        warnEl.style.display = 'block';
      } else {
        warnEl.innerHTML = '';
        warnEl.style.display = 'none';
      }

      renderLinked(canvas, statusEl, result.wgsl);
    }

    Array.prototype.forEach.call(container.querySelectorAll('input[data-flag]'), function (cb) {
      cb.addEventListener('change', function () {
        flags[cb.getAttribute('data-flag')] = cb.checked;
        refresh();
      });
    });

    refreshSource();
    updateTabs();
    refresh();
  }

  /* ------------------------------------------------------------
   * 六、自动挂载
   * ------------------------------------------------------------ */

  function boot() {
    var nodes = document.querySelectorAll('.ml-container[data-ml="wesl-linker"]');
    Array.prototype.forEach.call(nodes, function (n) {
      if (!n.getAttribute('data-mounted')) {
        n.setAttribute('data-mounted', '1');
        mount(n);
      }
    });
  }

  window.MiniLinker = { mount: mount, link: link, sources: SOURCES };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
