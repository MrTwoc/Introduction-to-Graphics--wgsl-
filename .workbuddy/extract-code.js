/**
 * extract-code.js —— 从全站章节 HTML 中抽取 <pre><code> 代码块并分类
 *
 * 分类规则（按优先级）：
 *   wgsl-module   含入口点属性（@vertex/@fragment/@compute）→ 可独立编译
 *   wgsl-func     含 fn / struct 定义但无入口点 → 片段，需包壳才能编译
 *   wgsl-snippet  只有赋值/表达式/单行语句 → 教学片段，豁免编译
 *   js            明显是 JavaScript
 *   other         其它（shell / 输出 / 表格等）
 *
 * 用法： node .workbuddy/extract-code.js [--json out.json]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 附录页也纳入 WGSL 编译校验 —— 速查卡里有大量 WGSL 示例、错误手册里有
// 故意写错的片段，不校验的话它们就成了「没人管的代码」。
const APPENDIX = [
  'learning-paths.html', 'knowledge-map.html', 'project-spine.html',
  'debug-cookbook.html', 'cheat-sheet.html', 'glossary.html'
];

function listHtml() {
  // chapterW<数字> 是「WESL 工程主线」轨（第 25 章之后插入，不占 1–30 章号）。
  // ⚠️ 必须把它纳入抽取范围：正则若只认 chapter\d+，W 系列的代码块会**静默逃过**编译校验，
  //    等于新增内容没有任何人管 —— 这正是「分类器假阴性比不校验更危险」那条教训。
  // chapterM<数字> 是「数学专题详解」轨，同样必须纳入抽取范围，否则其代码块
  // 会静默逃过编译校验（教训：分类器假阴性比不校验更危险）。
  return fs.readdirSync(ROOT)
    .filter(f => /^(preface|chapter(\d+|W\d+|M\d+).*)\.html$/.test(f) || APPENDIX.indexOf(f) >= 0)
    .sort((a, b) => {
      const ka = APPENDIX.indexOf(a), kb = APPENDIX.indexOf(b);
      if (ka >= 0 || kb >= 0) return (ka < 0 ? 999 : ka) - (kb < 0 ? 999 : kb);
      // W 系列排在全部数字章节之后（与导航顺序一致），再排附录
      const rank = (f) => {
        const w = /^chapterW(\d+)/.exec(f);
        if (w) return 100 + parseInt(w[1], 10);
        const m = /^chapterM(\d+)/.exec(f);
        if (m) return 200 + parseInt(m[1], 10);
        if (f === 'preface.html') return -1;
        const n = parseInt((f.match(/\d+/) || [0])[0], 10);
        return /-pro\.html$/.test(f) ? n + 0.5 : n;
      };
      return rank(a) - rank(b) || a.localeCompare(b);
    });
}

function unescapeHtml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/**
 * 只移除「真正的 HTML 标签」。绝不能用 /<[^>]*>/ 粗暴剥离 ——
 * 课程里存在未转义的 `<f32>` / `<uniform>` / `< 5u`，
 * 粗暴正则会连同后面的真实代码一起吃掉，导致抽取结果失真。
 */
const REAL_TAG = /<(\/?)(code|pre|span|b|i|em|strong|a|small|br|u|mark|sub|sup)(\s[^>]*)?\/?>/gi;
function stripTags(s) {
  return s.replace(REAL_TAG, '');
}

/** 抽出所有 <pre>...</pre> 块，返回 {raw, text, line, expectFail} */
function extractPreBlocks(html) {
  const out = [];
  const re = /<pre[^>]*>([\s\S]*?)<\/pre>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const raw = m[1];
    const before = html.slice(0, m.index);
    const line = before.split('\n').length;
    // 错误手册里「❌ 错误写法」那一半是**故意写错的**，它编译失败才说明手册是对的。
    // 用紧邻的 ck-code bad 容器标记把它标出来，交由 verdict 按「预期失败」处理。
    const expectFail = /class="ck-code bad"/.test(html.slice(Math.max(0, m.index - 200), m.index));
    out.push({ raw, text: unescapeHtml(stripTags(raw)), line, expectFail });
  }
  return out;
}

const JS_HINTS = [
  /navigator\.gpu/, /getContext\(/, /document\./, /=>\s*\{/, /\bconst\s+device\b/,
  /\bawait\b/, /\.createShaderModule\(/, /requestAnimationFrame/, /function\s+\w+\s*\(/,
  /\bconsole\.log\b/, /querySelector/, /JSON\./, /\bnew\s+\w+\(/
];
const WGSL_ENTRY = /@(vertex|fragment|compute)\b/;
const WGSL_DECL = /\bfn\s+\w+\s*\(/;
const WGSL_TYPES = /(\bvar\s*<|\bstruct\s+\w+\s*\{|\blet\s+\w+\s*:|\bconst\s+\w+\s*:|\bvec[234][fiu]\b|\bmat[234]x[234]f\b|@group\s*\(|@binding\s*\(|@location\s*\(|@builtin\s*\()/;
const OTHER_HINTS = [
  /^\s*[\$#>]\s/m, /\bnpm\s+(install|run)\b/, /\bgit\s+\w+/, /^\s*\/\//m,
  /\bcargo\b/, /\bpnpm\b/, /\byarn\b/
];

/** JS 里嵌入 WGSL 字符串：var shaderCode = `...` —— 不是 WGSL 块 */
const JS_EMBEDS_WGSL = /^\s*(?:var|const|let)\s+[\w$]+\s*=\s*`/m;

/**
 * 去掉「整行都是注释」的行。
 *
 * 为什么必须这么做：课程里有一类块是「JS 代码 + 注释里附一段 WGSL」（chapter11 的
 * 上传缓冲区那一块就是）。如果把注释一起拿去检测，`// @group(0) @binding(0) var<storage>`
 * 这些字会把纯 JS 的块判成 WGSL 模块，然后编译必然失败，报出一堆假错误。
 */
function stripCommentLines(text) {
  return text.split('\n').filter(l => !/^\s*(\/\/|#)/.test(l)).join('\n');
}

/** 去掉注释后仍然像 JS 的特征 */
const JS_CODE_MARKERS = [
  /device\.(createBuffer|queue|createShaderModule|createBindGroup|createTexture)/,
  /navigator\.gpu/, /getContext\(/, /new\s+(Float32Array|Uint8Array|Uint32Array|Int32Array)\s*\(/,
  /console\.log\s*\(/, /GPUBufferUsage/, /requestAnimationFrame/, /=>\s*\{/
];

/**
 * `fn isMengerSponge(x, y, z, iterations)` —— 参数没有 `: 类型`，这是 C 风格伪代码。
 * 真 WGSL 的每个参数都必须写成 `x: i32`，所以「有参数但存在某个参数没写冒号」就是伪代码。
 *
 * ⚠️ 这里必须做**括号配平**的扫描，不能用 /\(([^)\n]*)\)/ 这种正则：
 *    `fn vertexMain(@location(0) pos: vec2f)` 里第一个 `)` 属于 `@location(0)`，
 *    朴素正则会把参数截成 `@location(0`，看不到冒号，于是把一个真模块误判成伪代码。
 *    （本项目真实踩过：那一版规则把可编译模块数从 93 压到 63，等于静默丢掉 30 块校验。）
 */
function fnParamLists(text) {
  const out = [];
  const re = /^[ \t]*fn[ \t]+\w+[ \t]*\(/gm;
  let m;
  while ((m = re.exec(text)) !== null) {
    let i = m.index + m[0].length;
    let depth = 1;
    let buf = '';
    while (i < text.length) {
      const ch = text[i];
      if (ch === '(') depth++;
      else if (ch === ')') { depth--; if (depth === 0) break; }
      buf += ch;
      i++;
    }
    out.push(buf);
    re.lastIndex = i + 1;
  }
  return out;
}

/** 按顶层逗号切分（括号 / 方括号 / 尖括号内的逗号不算）——为了正确切 `array<vec2f, 4>` */
function topLevelSplit(s) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '<') depth++;
    else if (ch === ')' || ch === ']' || ch === '>') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  return parts.map(x => x.trim()).filter(Boolean);
}

/**
 * 参数列表里的注释必须先剥掉再切分。
 * 反例：`@builtin(instance_index) instanceId: u32  // 当前实例编号（0, 1, 2, ...）`
 *   注释里的逗号（0, 1, 2）会被当成顶层逗号，切出一个没有冒号的碎片，
 *   于是 chapter14 那种**完全正确的多行签名**被判成伪代码。
 */
function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
}

function looksLikePseudocode(text) {
  for (const params of fnParamLists(text)) {
    const parts = topLevelSplit(stripComments(params));
    if (parts.length && parts.some(p => !/:\s*\S/.test(p))) return true;
  }
  return false;
}

function classify(text) {
  const codeOnly = stripCommentLines(text);
  const hasEntry = WGSL_ENTRY.test(text);
  const hasDecl = WGSL_DECL.test(text);
  const hasWgslTypes = WGSL_TYPES.test(text);

  // 先判 WGSL：有入口点或 WGSL 特有类型/属性，且不像 JS
  const jsScore = JS_HINTS.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);

  // JS 以模板字符串包裹着色器源码 —— 归为 js，避免反引号被当成 WGSL 非法字符。
  // 这一条必须排在伪代码判定**前面**：模板字符串里的着色器签名跨行且带注释，
  // 先判伪代码会把 chapter07 那种「JS 包着色器」的块错标成伪代码。
  if (JS_EMBEDS_WGSL.test(text)) {
    return { lang: 'js', reason: 'JS 模板字符串内嵌着色器' };
  }
  // C 风格伪代码（参数无类型标注）—— 教学示意，不参与编译
  if (looksLikePseudocode(text)) {
    return { lang: 'pseudo', reason: 'C 风格伪代码（fn 参数未标注类型）' };
  }
  // 去掉注释后既没有入口点也没有 fn/struct，却明显是 JS —— 说明 WGSL 只出现在注释里
  if (!WGSL_ENTRY.test(codeOnly) && !WGSL_DECL.test(codeOnly) && !/\bstruct\s+\w+\s*\{/.test(codeOnly)
      && JS_CODE_MARKERS.some(re => re.test(codeOnly))) {
    return { lang: 'js', reason: 'JS 主体（WGSL 只出现在注释里）' };
  }
  if (hasEntry && !/=>|navigator\.gpu|document\./.test(text)) {
    return { lang: 'wgsl-module', reason: '含入口点属性' };
  }
  if ((hasDecl || hasWgslTypes) && jsScore === 0) {
    if (hasWgslTypes && !hasDecl) return { lang: 'wgsl-snippet', reason: '只有类型/属性，无函数定义' };
    return { lang: 'wgsl-func', reason: hasDecl ? '含 fn/struct 定义，无入口点' : '含 WGSL 类型' };
  }
  if (jsScore >= 2) return { lang: 'js', reason: `JS 特征 ${jsScore} 项` };
  if (OTHER_HINTS.some(re => re.test(text))) return { lang: 'other', reason: 'shell/注释等' };
  if (hasWgslTypes) return { lang: 'wgsl-snippet', reason: '零星 WGSL 类型' };
  return { lang: 'other', reason: '无法判定' };
}

function main() {
  const files = listHtml();
  const all = [];
  for (const f of files) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const blocks = extractPreBlocks(html);
    blocks.forEach((b, i) => {
      const c = classify(b.text);
      all.push({
        file: f,
        idx: i,
        line: b.line,
        lang: c.lang,
        reason: c.reason,
        expectFail: !!b.expectFail,
        chars: b.text.length,
        lines: b.text.split('\n').length,
        text: b.text
      });
    });
  }

  const byLang = {};
  all.forEach(b => { byLang[b.lang] = (byLang[b.lang] || 0) + 1; });

  console.log('=== 代码块分类汇总 ===');
  console.log('文件数：', files.length, '  代码块总数：', all.length);
  Object.entries(byLang).sort((a, b) => b[1] - a[1])
    .forEach(([k, v]) => console.log(`  ${k.padEnd(14)} ${v}`));

  const compilable = all.filter(b => b.lang === 'wgsl-module');
  console.log('\n=== wgsl-module（可独立编译）逐条 ===');
  compilable.forEach(b => {
    console.log(`  ${b.file}:${b.line}  ${b.lines} 行 / ${b.chars} 字符`);
  });
  console.log(`  小计 ${compilable.length} 块`);

  const funcs = all.filter(b => b.lang === 'wgsl-func');
  console.log('\n=== wgsl-func（需包壳）按文件 ===');
  const g = {};
  funcs.forEach(b => { g[b.file] = (g[b.file] || 0) + 1; });
  Object.entries(g).forEach(([k, v]) => console.log(`  ${k}  ${v}`));
  console.log(`  小计 ${funcs.length} 块`);

  const outArg = process.argv.indexOf('--json');
  const outPath = outArg > -1 ? process.argv[outArg + 1] : path.join(__dirname, 'code-inventory.json');
  fs.writeFileSync(outPath, JSON.stringify(all, null, 1), 'utf8');
  console.log('\n明细已写出：', outPath);
}

main();
