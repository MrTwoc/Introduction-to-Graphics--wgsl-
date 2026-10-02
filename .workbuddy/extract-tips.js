/**
 * extract-tips.js —— 抽取全站「常见卡壳点」条目
 *
 * 产物：.workbuddy/tips.json
 *   [{ file, chNum, chTitle, q, body, order }]
 *
 * 标记形态（全站统一）：
 *   <h2>💡 常见卡壳点</h2>
 *   <h3>卡壳点 N："问题？"</h3>
 *   ...正文（可能含 <p>/<ul>/<table>/<pre>）...
 *
 * 用法：node .workbuddy/extract-tips.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 章节顺序源自 nav-config.js（单一数据源），避免手工维护
function loadNav() {
  const src = fs.readFileSync(path.join(ROOT, 'js/nav-config.js'), 'utf8');
  const sandbox = {};
  new Function('window', src)(sandbox);
  return sandbox.NAV_CONFIG;
}

function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTips(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const out = [];

  // 定位「常见卡壳点」小节，避免误抓别处的 "卡壳点" 字样
  const secRe = /<h2[^>]*>\s*[^<]*常见卡壳点[^<]*<\/h2>([\s\S]*?)(?=<h2|$)/g;
  let sec;
  while ((sec = secRe.exec(html)) !== null) {
    const chunk = sec[1];
    const h3Re = /<h3([^>]*)>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3|$)/g;
    let h3;
    while ((h3 = h3Re.exec(chunk)) !== null) {
      const rawTitle = stripTags(h3[2]);
      if (!/卡壳点/.test(rawTitle)) continue;
      // 锚点直接读文件里真实写入的 id（由 apply-tip-anchors.js 注入），
      // 不要在这里重新拼——拼错了链接就会静默失效。
      const idMatch = /\bid\s*=\s*"([^"]+)"/.exec(h3[1] || '');
      // 去掉 "卡壳点 N：" 前缀，只留问题本身
      const q = rawTitle
        .replace(/^卡壳点\s*\d+\s*[（(]?[^）)：:]*[）)]?\s*[:：]?\s*/, '')
        .trim() || rawTitle;
      const body = h3[3].trim();
      out.push({
        file,
        order: out.length + 1,
        anchorId: idMatch ? idMatch[1] : null,
        title: rawTitle,
        q,
        body
      });
    }
  }
  return out;
}

function thumbChar(s) {
  return /["“]([^"”]{4,80})["”]/.exec(s) ? /["“]([^"”]{4,80})["”]/.exec(s)[1] : s;
}

(function main() {
  const nav = loadNav();
  const chapters = [];
  for (const stage of nav.stages) {
    for (const ch of stage.chapters) chapters.push({ ...ch, stage: stage.label });
  }

  const all = [];
  const chTitleByFile = {};
  for (const ch of chapters) {
    chTitleByFile[ch.file] = ch;
    if (!fs.existsSync(path.join(ROOT, ch.file))) continue;
    const tips = extractTips(ch.file);
    for (const t of tips) {
      all.push({
        ...t,
        chNum: ch.num,
        chTitle: ch.title,
        stage: ch.stage,
        anchor: t.anchorId
      });
    }
  }

  // 未被 nav 登记但存在的 chapter 文件（兜底，避免漏）
  for (const f of fs.readdirSync(ROOT).filter(x => /^chapter\d+.*\.html$/.test(x))) {
    if (chTitleByFile[f]) continue;
    const tips = extractTips(f);
    for (const t of tips) {
      all.push({ ...t, chNum: f.replace(/\D+/g, ''), chTitle: f, stage: '(未登记)', anchor: 'tip-x-' + all.length });
    }
  }

  fs.writeFileSync(
    path.join(__dirname, 'tips.json'),
    JSON.stringify(all, null, 2)
  );

  // 概览
  const byFile = {};
  for (const t of all) byFile[t.file] = (byFile[t.file] || 0) + 1;
  console.log('总计卡壳点：' + all.length);
  console.log('覆盖章节：' + Object.keys(byFile).length);
  console.log('');
  console.log('章节            条数');
  for (const [f, n] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) {
    console.log(String(n).padStart(4) + '  ' + f);
  }
  console.log('');
  console.log('抽样（前 5 条）：');
  all.slice(0, 5).forEach(t => console.log('  [' + t.file + '] ' + thumbChar(t.q)));
})();
