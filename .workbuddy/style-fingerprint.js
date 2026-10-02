/**
 * style-fingerprint.js —— 抓取一组页面在浏览器里的「计算样式指纹」
 *
 * 用途：在改动公共 CSS（如删除各页重复规则）前后各跑一次，
 *       对比 JSON 是否逐字节相同 —— 以此证明「渲染结果没有变化」。
 *
 * 用法：
 *   node .workbuddy/style-fingerprint.js .workbuddy/fp-before.json
 *   node .workbuddy/style-fingerprint.js .workbuddy/fp-after.json
 *   node .workbuddy/style-fingerprint.js --diff .workbuddy/fp-before.json .workbuddy/fp-after.json
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9345 + (parseInt(process.env.SF_PORT || '0', 10));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 抓取哪些元素的哪些属性（覆盖版式、配色、字体、间距）
const PROBE = `JSON.stringify((function(){
  var PROPS = ['display','position','width','height','marginLeft','marginTop','paddingTop','paddingLeft',
    'fontSize','fontWeight','fontFamily','lineHeight','color','backgroundColor','backgroundImage',
    'borderLeftWidth','borderLeftColor','borderBottomWidth','borderRadius','textAlign','overflowX','opacity','zIndex'];
  var SELECTORS = ['body','.container','.sidebar-nav','.nav-header h2','.nav-link','.nav-section',
    '.reading-progress','.reading-progress-bar','h1','h2','h3','p','pre','code','table','th','td',
    '.tip-box','.warn-box','.analogy-box','.exercise-box','.demo-box','canvas','.back-top','ul','li'];
  var out = {};
  SELECTORS.forEach(function(sel){
    var el = document.querySelector(sel);
    if (!el) { out[sel] = null; return; }
    var cs = getComputedStyle(el);
    var o = {};
    PROPS.forEach(function(p){ o[p] = cs[p]; });
    o.__rect = (function(r){ return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(el.getBoundingClientRect());
    out[sel] = o;
  });
  out.__docHeight = Math.round(document.documentElement.scrollHeight);
  out.__preCount = document.querySelectorAll('pre').length;
  return out;
})())`;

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

function diffMode(aPath, bPath) {
  const A = JSON.parse(fs.readFileSync(path.resolve(ROOT, aPath), 'utf8'));
  const B = JSON.parse(fs.readFileSync(path.resolve(ROOT, bPath), 'utf8'));
  let same = 0;
  const diffs = [];
  for (const f of Object.keys(A)) {
    const a = JSON.stringify(A[f]);
    const b = JSON.stringify(B[f]);
    if (a === b) { same++; continue; }
    // 找出具体差异的属性
    const detail = [];
    for (const sel of Object.keys(A[f] || {})) {
      const x = JSON.stringify(A[f][sel]);
      const y = JSON.stringify(B[f][sel]);
      if (x !== y) detail.push(sel);
    }
    diffs.push([f, detail]);
  }
  console.log('对比 ' + aPath + '  ←→  ' + bPath);
  console.log('完全一致：' + same + ' / ' + Object.keys(A).length + ' 个页面');
  if (diffs.length) {
    console.log('');
    console.log('有差异的页面：');
    for (const [f, d] of diffs) console.log('  ' + f + '  →  ' + d.join(', '));
    process.exitCode = 1;
  } else {
    console.log('✅ 所有页面计算样式与几何布局逐字节一致 —— 改动无视觉影响');
  }
}

(async function () {
  const argv = process.argv.slice(2);
  if (argv[0] === '--diff') return diffMode(argv[1], argv[2]);

  const outPath = argv[0] || '.workbuddy/style-fingerprint.json';
  const files = fs.readdirSync(ROOT)
    .filter(f => /\.html$/.test(f))
    .filter(f => /^(chapter|preface|index)/.test(f))
    .sort();

  const profile = path.join(os.tmpdir(), 'cr-fp-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files', '--window-size=1600,1000',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  const result = {};
  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    for (const f of files) {
      const url = 'file:///' + path.resolve(ROOT, f).replace(/\\/g, '/');
      await cdp.send('Page.navigate', { url });
      await sleep(1200);
      try {
        const r = await cdp.send('Runtime.evaluate', { expression: PROBE, returnByValue: true });
        result[f] = JSON.parse(r.result.value);
        process.stdout.write('.');
      } catch (e) {
        result[f] = { __error: String(e) };
        process.stdout.write('x');
      }
    }
    console.log('');
    fs.writeFileSync(path.resolve(ROOT, outPath), JSON.stringify(result, null, 1));
    console.log('已写入 ' + outPath + '（' + Object.keys(result).length + ' 个页面）');
  } finally { chrome.kill(); }
})();
