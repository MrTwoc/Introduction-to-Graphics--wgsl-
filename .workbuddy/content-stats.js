/**
 * content-stats.js —— 课程体量实测（readme 里的数字必须由本脚本产出，可复现）
 *
 * 分两组统计，不要混在一起算：
 *   【正文课程】preface + chapter01~30 + chapter19-pro + chapter23-pro + chapterW1~W7（WESL 工程主线）
 *   【附录页】  学习路径 / 知识地图 / 项目串线 / 错误手册 / 速查卡 / 术语表
 * 理由是这两组性质不同：写文章时引用「课程正文 18 万字」与引用「全站 23 万字」
 * 都合理，但混着算就会得出一个既不是正文也不是全站、谁也复现不了的数。
 *
 * W 主线归入「正文课程」而非附录：它是讲解内容（正式课程正文），不是工具页。
 * ⚠️ 2026-12-13 修正：正则原先只认 chapter\d+，导致 W1-W6 从体量口径里静默消失；
 *   2026-12-27 W7 落地后扩展为 W1-W7。
 *
 * 用法： node .workbuddy/content-stats.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const REAL_TAG = /<(\/?)(html|head|body|style|script|link|meta|title|div|span|p|h[1-6]|ul|ol|li|a|table|thead|tbody|tr|td|th|pre|code|b|i|em|strong|small|br|u|mark|sub|sup|nav|button|label|input|canvas|hr|details|summary|section|article|img|svg|path|option|select|audio|video)(\s[^>]*)?\/?>/gi;
const SCRIPT_OR_STYLE = /<(script|style)\b[\s\S]*?<\/\1>/gi;

// 附录页（顺序 = 侧边栏顺序）
const APPENDIX = [
  'learning-paths.html', 'knowledge-map.html', 'project-spine.html',
  'debug-cookbook.html', 'cheat-sheet.html', 'glossary.html'
];

function chineseCount(s) { return (s.match(/[\u4e00-\u9fa5]/g) || []).length; }

const files = fs.readdirSync(ROOT)
  // chapterW<数字> 是「WESL 工程主线」轨：它是课程正文（讲解内容），不是附录工具页，
  // 所以归入 chapter 组。⚠️ 正则若只认 chapter\d+，W 系列会静默从体量口径里消失。
  // chapterM<数字> 是「数学专题详解」轨：同样是课程正文，归入 chapter 组。
  // ⚠️ 正则若不认 M 系列，新轨会静默从体量口径里消失。
  .filter(f => /^(preface|chapter(\d+|W\d+|M\d+).*)\.html$/.test(f) || APPENDIX.indexOf(f) >= 0)
  .sort((a, b) => {
    const ka = APPENDIX.indexOf(a), kb = APPENDIX.indexOf(b);
    if (ka >= 0 || kb >= 0) return (ka < 0 ? 999 : ka) - (kb < 0 ? 999 : kb);
    if (a === 'preface.html') return -1;
    if (b === 'preface.html') return 1;
    const rank = (f) => {
      const w = /^chapterW(\d+)/.exec(f);
      if (w) return 100 + parseInt(w[1], 10);
      const m = /^chapterM(\d+)/.exec(f);
      if (m) return 200 + parseInt(m[1], 10);
      const n = parseInt((f.match(/\d+/) || [0])[0], 10);
      return /-pro\.html$/.test(f) ? n + 0.5 : n;
    };
    return rank(a) - rank(b) || a.localeCompare(b);
  });

const acc = {
  chapter: { n: 0, bytes: 0, chars: 0, cnAll: 0, cnProse: 0, cnProseNoCode: 0, rows: [] },
  appendix: { n: 0, bytes: 0, chars: 0, cnAll: 0, cnProse: 0, cnProseNoCode: 0, rows: [] }
};

for (const f of files) {
  const p = path.join(ROOT, f);
  const raw = fs.readFileSync(p, 'utf8');
  const bin = Buffer.byteLength(raw, 'utf8');
  const kind = APPENDIX.indexOf(f) >= 0 ? 'appendix' : 'chapter';
  const a = acc[kind];

  a.n += 1;
  a.bytes += bin;
  a.chars += raw.length;

  // 去掉 script/style 后统计正文汉字
  const noJs = raw.replace(SCRIPT_OR_STYLE, '');
  const cn = chineseCount(noJs.replace(REAL_TAG, ''));
  a.cnProse += cn;

  // 再去掉 <pre> 代码块，得到「纯讲解文字」
  const noCode = noJs.replace(/<pre\b[\s\S]*?<\/pre>/gi, '').replace(REAL_TAG, '');
  a.cnProseNoCode += chineseCount(noCode);

  a.cnAll += chineseCount(raw);
  a.rows.push({ file: f, kb: (bin / 1024).toFixed(1), cn, kind });
}

// 其他资产
function dirStats(dir, ext) {
  const d = path.join(ROOT, dir);
  if (!fs.existsSync(d)) return { n: 0, kb: 0 };
  const list = fs.readdirSync(d).filter(x => x.endsWith(ext));
  let kb = 0;
  list.forEach(x => { kb += Buffer.byteLength(fs.readFileSync(path.join(d, x), 'utf8'), 'utf8') / 1024; });
  return { n: list.length, kb: kb.toFixed(1) };
}
const js = dirStats('js', '.js');
const css = dirStats('styles', '.css');
const wgsl = dirStats('shaders', '.wgsl');

function block(title, a) {
  console.log('【' + title + '】' + a.n + ' 个文件');
  console.log('  总字节  ：' + a.bytes + '  (' + (a.bytes / 1024 / 1024).toFixed(2) + ' MB)');
  console.log('  总字符（含标签/脚本/代码）：' + a.chars);
  console.log('  汉字总数（含代码注释）    ：' + a.cnAll);
  console.log('  正文汉字（去标签+去脚本+去样式）：' + a.cnProse);
  console.log('  讲解汉字（再去掉代码块）        ：' + a.cnProseNoCode);
  console.log('');
}

console.log('=== 课程体量实测 ===\n');
block('正文课程 preface + chapter01~30', acc.chapter);
block('附录页', acc.appendix);

const allBytes = acc.chapter.bytes + acc.appendix.bytes;
const allCnAll = acc.chapter.cnAll + acc.appendix.cnAll;
const allProse = acc.chapter.cnProse + acc.appendix.cnProse;
console.log('【全站合计】' + (acc.chapter.n + acc.appendix.n) + ' 个页面');
console.log('  总字节  ：' + allBytes + '  (' + (allBytes / 1024 / 1024).toFixed(2) + ' MB)');
console.log('  汉字总数：' + allCnAll);
console.log('  正文汉字：' + allProse);
console.log('');

console.log('辅助资产：');
console.log('  js/      ' + js.n + ' 个文件  ' + js.kb + ' KB');
console.log('  styles/  ' + css.n + ' 个文件  ' + css.kb + ' KB');
console.log('  shaders/ ' + wgsl.n + ' 个文件  ' + wgsl.kb + ' KB');

const all = acc.chapter.rows.concat(acc.appendix.rows);
console.log('\n逐页正文字数：');
all.sort((a, b) => b.cn - a.cn).forEach(r =>
  console.log('  ' + r.file.padEnd(22) + String(r.cn).padStart(6) + ' 字   ' + r.kb.padStart(7) + ' KB' + (r.kind === 'appendix' ? '   [附录]' : '')));
