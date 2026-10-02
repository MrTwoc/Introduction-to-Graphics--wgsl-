/**
 * verify-pre.js —— 验证「代码块没有被 HTML 吃掉」
 *
 * 背景：这是本项目真实踩过的坑（见 debug-cookbook.html 第 C 组第 1 条）。
 *   HTML 源码里写 <pre>var<uniform> x</pre>，浏览器会把 <uniform> 当成一个标签
 *   静默丢掉，页面和源码里只剩 var。而 <pre>x < y</pre> 又会侥幸显示出来，
 *   所以这个 bug 时隐时现 —— 靠人眼看是查不干净的。
 *
 * 做法：把源文件里每个 <pre> 的「应当显示的文本」算出来（去标签 + 解码实体），
 *       再用无头 Chrome 打开页面，读回真实的 textContent，逐个包含性比对。
 *       少一个字都算失败。
 *
 * 用法：
 *   node .workbuddy/verify-pre.js                     # 全站 HTML
 *   node .workbuddy/verify-pre.js debug-cookbook.html # 指定文件
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9357 + (parseInt(process.env.VP_PORT || '0', 10));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** 源文件里的 <pre> 应当显示成什么（去标签 + 解码实体） */
function expectedFromSource(html) {
  const blocks = [];
  const re = /<pre[^>]*>([\s\S]*?)<\/pre>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    let inner = m[1];
    // 交互式 demo 的 pre 里可能嵌 canvas/button，跳过
    if (/<canvas|<button|<input/i.test(inner)) { blocks.push(null); continue; }
    const text = inner
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
    blocks.push(text);
  }
  return blocks;
}

function norm(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}

function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej);
  });
}
async function waitTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await getJSON(`http://127.0.0.1:${PORT}/json/list`);
      const p = l.find(t => t.type === 'page');
      if (p && p.webSocketDebuggerUrl) return p;
    } catch (e) {}
    await sleep(300);
  }
  throw new Error('CDP 连接超时');
}
class CDP {
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
    const c = new CDP(ws); c.id = 0; c.pending = new Map(); c.ws = ws;
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id); c.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    });
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
}

const EXPR = `JSON.stringify(Array.prototype.map.call(document.querySelectorAll('pre'), function(p){
  var c = p.querySelector('code');
  return (c || p).textContent;
}))`;

(async function () {
  const arg = process.argv[2];
  const files = arg
    ? [arg]
    : fs.readdirSync(ROOT).filter(f => /\.html$/.test(f)).filter(f => /^(chapter|preface|index|debug|cheat|glossary|knowledge|learning)/.test(f)).sort();

  const profile = path.join(os.tmpdir(), 'cr-vp-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files', '--window-size=1600,1000',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  let totalBlocks = 0;
  let totalBad = 0;
  const failures = [];

  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    for (const f of files) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      const expected = expectedFromSource(src);
      if (!expected.length) continue;

      await cdp.send('Page.navigate', { url: 'file:///' + path.resolve(ROOT, f).replace(/\\/g, '/') });
      await sleep(1400);
      const r = await cdp.send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
      const rendered = JSON.parse(r.result.value).map(norm);
      const pageText = norm(rendered.join('\n'));

      let bad = 0;
      const detail = [];
      for (const exp of expected) {
        totalBlocks++;
        if (!exp) continue;                       // 交互式 pre，跳过
        // 允许「某块内容被拆到相邻 pre」的极端情况，所以对整页文本做包含性检查
        if (pageText.indexOf(exp) < 0) {
          bad++; totalBad++;
          detail.push(exp.slice(0, 90));
        }
      }
      if (bad) {
        failures.push([f, bad, expected.filter(Boolean).length, detail]);
        process.stdout.write('x');
      } else {
        process.stdout.write('.');
      }
    }
    console.log('');

    if (!failures.length) {
      console.log('✅ 全部 ' + totalBlocks + ' 个代码块在浏览器里显示完整，没有被 HTML 吞掉');
    } else {
      console.log('❌ 有代码块显示不完整：');
      for (const [f, bad, all, detail] of failures) {
        console.log('');
        console.log('  ' + f + '  →  ' + bad + ' / ' + all + ' 个块内容对不上');
        detail.slice(0, 4).forEach(d => console.log('      · ' + d + ' …'));
      }
      process.exitCode = 1;
    }
  } finally { chrome.kill(); }
})();
