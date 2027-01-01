/**
 * ext-link-check.js —— 全站外部链接可达性检查（定期执行，不放进默认 check）
 *
 * 为什么不放进 npm run check：
 *   外链检查依赖网络，站点限流/断网/反爬都会让结果不稳定，
 *   不适合作为本地每次改动的硬门禁；建议定期（如每月/发版前）运行。
 *
 * 用法：
 *   node .workbuddy/ext-link-check.js
 *   npm run links:ext
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort();
const TIMEOUT_MS = 10000;

const map = new Map(); // url -> [files]
for (const f of files) {
  const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /(?:href|src)\s*=\s*"(https?:\/\/[^"]+)"/g;
  let m;
  while ((m = re.exec(txt)) !== null) {
    const before = txt.slice(Math.max(0, m.index - 40), m.index);
    if (/&lt;[a-zA-Z]*\s*$/.test(before)) continue; // 跳过代码示例里的转义标签
    const url = m[1].replace(/&amp;/g, '&');
    if (!map.has(url)) map.set(url, []);
    map.get(url).push(f);
  }
}

async function requestOnce(url, method) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      method,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (ext-link-check; course regression)' }
    });
  } finally {
    clearTimeout(timer);
  }
}

async function probe(url) {
  try {
    let res = await requestOnce(url, 'HEAD');
    // 部分站点不支持 HEAD，退回 GET（每次请求都有独立超时）
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await requestOnce(url, 'GET');
    }
    return { status: res.status, finalUrl: res.url };
  } catch (e) {
    return { error: (e && e.name === 'AbortError') ? ('超时 ' + TIMEOUT_MS + 'ms') : String(e && e.message || e) };
  }
}

(async function () {
  const urls = [...map.keys()].sort();
  console.log('检查 HTML 文件：' + files.length + ' 个');
  console.log('外部链接（去重）：' + urls.length + ' 个\n');
  let ok = 0, blocked = 0, broken = 0;

  for (const url of urls) {
    const r = await probe(url);
    const refs = map.get(url);
    let tag;
    if (r.error) {
      tag = '❌ 错误'; broken++;
      console.log(tag + '  ' + url + '  (' + r.error + ')');
      console.log('     引用：' + refs.join(', '));
    } else if (r.status >= 200 && r.status < 400) {
      tag = '✅'; ok++;
      console.log(tag + '  ' + r.status + '  ' + url);
    } else if (r.status === 401 || r.status === 403 || r.status === 405 || r.status === 429) {
      tag = '⚠️  限流/拒绝自动检查'; blocked++;
      console.log(tag + '  ' + r.status + '  ' + url + '  （人工点开确认）');
    } else {
      tag = '❌ 失效'; broken++;
      console.log(tag + '  ' + r.status + '  ' + url);
      console.log('     引用：' + refs.join(', '));
    }
  }

  console.log('\n汇总：可达 ' + ok + ' | 限流/需人工 ' + blocked + ' | 失效/错误 ' + broken);
  process.exitCode = broken === 0 ? 0 : 1;
})();
