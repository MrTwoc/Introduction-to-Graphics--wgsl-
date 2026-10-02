/**
 * dedup-css.js —— 删除各章节本地 <style> 中与 styles/common.css 完全重复的规则
 *
 * 原理（保守策略）：
 *   页面里 <link rel="stylesheet" href="styles/common.css"> 在本地 <style> 之前，
 *   所以「与 common.css 逐字节相同的规则」是纯冗余：删掉后由 common.css 提供，渲染结果不变。
 *   只有「归一化后文本完全相同」的规则才会被删；任何本地覆盖（内容不同）都会保留。
 *
 * 用法：
 *   node .workbuddy/dedup-css.js           # 干跑，只报告
 *   node .workbuddy/dedup-css.js --apply   # 实际写入
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const APPLY = process.argv.includes('--apply');

/** 把 CSS 源码切成顶层规则（保留 @media 等 at-rule 整体） */
function splitRules(css) {
  const rules = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  // 跳过注释与字符串中的括号
  while (i < css.length) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      i++;
      while (i < css.length && css[i] !== q) {
        if (css[i] === '\\') i++;
        i++;
      }
      i++;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        rules.push(css.slice(start, i + 1));
        start = i + 1;
      }
    }
    i++;
  }
  if (css.slice(start).trim()) rules.push(css.slice(start));
  return rules;
}

function norm(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};:,>~+])\s*/g, '$1')
    .trim();
}

/** 拆出规则的选择器与声明表；at-rule / 无花括号的返回 null */
function parts(rule) {
  const i = rule.indexOf('{');
  const j = rule.lastIndexOf('}');
  if (i < 0 || j < i) return null;
  const sel = norm(rule.slice(0, i));
  if (!sel || sel.startsWith('@')) return null;
  const body = norm(rule.slice(i + 1, j));
  const decls = body ? body.split(';').map(s => s.trim()).filter(Boolean) : [];
  const map = new Map();
  for (const d of decls) {
    const k = d.indexOf(':');
    if (k < 0) return null; // 有裸写内容，保守放弃
    map.set(d.slice(0, k).trim(), d.slice(k + 1).trim());
  }
  return { sel, map };
}

/**
 * 判定一条本地规则是否「被公共表的同名规则完全覆盖」：
 * 选择器归一化后相同，且本地每条声明在公共规则里都有「同名同值」的对应项。
 * 满足则删掉本地规则不会改变任何属性的最终取值。
 */
function covered(localRule, commonRules) {
  const lp = parts(localRule);
  if (!lp) return false;
  for (const cr of commonRules) {
    const cp = parts(cr);
    if (!cp || cp.sel !== lp.sel) continue;
    let ok = true;
    for (const [k, v] of lp.map) {
      if (cp.map.get(k) !== v) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

function main() {
  const commonCss = fs.readFileSync(path.join(ROOT, 'styles', 'common.css'), 'utf8');
  const commonRules = splitRules(commonCss).filter(norm);
  const commonSet = new Set(commonRules.map(norm));
  const courseCss = fs.readFileSync(path.join(ROOT, 'styles', 'course.css'), 'utf8');
  const courseRules = splitRules(courseCss).filter(norm);
  const courseSet = new Set(courseRules.map(norm));

  const files = fs
    .readdirSync(ROOT)
    .filter(f => /\.html$/.test(f))
    .filter(f => /^(chapter|preface|index)/.test(f));

  let totalRemoved = 0;
  let touched = 0;
  const report = [];

  for (const f of files) {
    const abs = path.join(ROOT, f);
    const src = fs.readFileSync(abs, 'utf8');
    // 关键前提：只有当页面真的引入了公共样式表时，删除其中的重复规则才是安全的。
    // index.html 是自包含页面（不引 common.css / course.css），必须跳过。
    const linksCommon = /<link[^>]+href="styles\/common\.css"/.test(src);
    const linksCourse = /<link[^>]+href="styles\/course\.css"/.test(src);
    if (!linksCommon && !linksCourse) {
      report.push([f, 0, 0, '未引入公共样式表，跳过']);
      continue;
    }
    const m = /(<style>)([\s\S]*?)(<\/style>)/.exec(src);
    if (!m) {
      report.push([f, 0, 0, '无本地 <style>']);
      continue;
    }
    const css = m[2];
    const rules = splitRules(css);
    // 只允许删除「该页确实已加载」的那张公共表里的规则
    const localKnown = new Set();
    if (linksCommon) for (const r of commonSet) localKnown.add(r);
    if (linksCourse) for (const r of courseSet) localKnown.add(r);
    const localRules = [];
    if (linksCommon) localRules.push(...commonRules);
    if (linksCourse) localRules.push(...courseRules);
    // 保险：统计本地每个选择器出现的次数。
    // 若本地同选择器有多条规则，删除其中一条会改变「同优先级后写覆盖先写」的级联结果，
    // 因此这类选择器一律不做「子集覆盖」删除（只保留逐字节相同这一条路径）。
    const selCount = new Map();
    for (const r of rules) {
      const p = parts(r);
      if (p) selCount.set(p.sel, (selCount.get(p.sel) || 0) + 1);
    }
    const kept = [];
    let removedBytes = 0;
    let removedCount = 0;
    for (const r of rules) {
      const n = norm(r);
      const p = parts(r);
      const onlyOne = p ? selCount.get(p.sel) === 1 : false;
      // 删两类：① 与公共规则逐字节相同；② 选择器在同页唯一 + 声明被公共规则完全覆盖
      if (n && (localKnown.has(n) || (onlyOne && covered(r, localRules)))) {
        removedBytes += r.length;
        removedCount++;
      } else {
        kept.push(r);
      }
    }
    if (removedCount === 0) {
      report.push([f, 0, 0, '无需处理']);
      continue;
    }
    let next = m[1] + kept.join('') + m[3];
    // 清理连续空行
    next = next.replace(/\n{3,}/g, '\n\n');
    const outSrc = src.slice(0, m.index) + next + src.slice(m.index + m[0].length);
    totalRemoved += removedBytes;
    touched++;
    report.push([f, removedCount, removedBytes, '']);
    if (APPLY) fs.writeFileSync(abs, outSrc);
  }

  console.log((APPLY ? '【已写入】' : '【干跑】') + ' 重复规则清理报告');
  console.log('');
  console.log('文件'.padEnd(20) + '删除规则数'.padEnd(12) + '删除字节');
  for (const [f, c, b, note] of report.sort((a, b2) => b2[2] - a[2])) {
    console.log(
      f.padEnd(20) + String(c).padStart(8) + '    ' + String(b).padStart(8) + (note ? '  ' + note : '')
    );
  }
  console.log('');
  console.log(`合计：${touched} 个文件，删除 ${totalRemoved} 字节（约 ${(totalRemoved / 1024).toFixed(1)} KB）`);
}

main();
