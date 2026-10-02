/**
 * predump.js <html文件> [pre序号] [--text|--html]
 * 用无头 Chrome 渲染页面，读回 <pre> 的真实 textContent，
 * 用来验证「未转义的 <f32> / <uniform> 是否被浏览器吃掉」
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9336;
const target = process.argv[2];
const idx = process.argv[3] ? parseInt(process.argv[3], 10) : -1;
const mode = process.argv.includes('--html') ? 'innerHTML' : 'textContent';

const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  throw new Error('CDP 超时');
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

(async function () {
  const profile = path.join(os.tmpdir(), 'cr-pre-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });
  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    const url = 'file:///' + path.resolve(ROOT, target).replace(/\\/g, '/');
    await cdp.send('Page.navigate', { url });
    await sleep(4000);
    const expr = idx >= 0
      ? `JSON.stringify([document.querySelectorAll('pre')[${idx}].${mode}])`
      : `JSON.stringify(Array.prototype.map.call(document.querySelectorAll('pre'), p=>p.${mode}))`;
    const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
    const arr = JSON.parse(r.result.value);
    arr.forEach((s, i) => {
      console.log(`===== pre[${i}] (${s.length} 字符) =====`);
      console.log(s);
    });
  } finally { chrome.kill(); }
})();
