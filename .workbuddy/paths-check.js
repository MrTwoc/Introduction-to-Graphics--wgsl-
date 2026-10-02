/**
 * chrome-check.js <html文件> —— 运行时断言：侧边栏 / 翻页 / 复制按钮 / 控制台错误
 * 用法： node .workbuddy/chrome-check.js chapter08.html
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9337 + (parseInt(process.env.CH_PORT || '0', 10));
const target = process.argv[2];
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
      } else if (m.method === 'Runtime.consoleAPICalled') {
        c.logs = c.logs || [];
        if (m.params.type === 'error' || m.params.type === 'warning') {
          c.logs.push(m.params.type + ': ' + m.params.args.map(a => a.value || a.description || '').join(' '));
        }
      } else if (m.method === 'Runtime.exceptionThrown') {
        c.logs = c.logs || [];
        c.logs.push('exception: ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text));
      }
    });
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
}

const EXPR = `JSON.stringify({ routeCards: document.querySelectorAll('.route-card').length, quizItems: document.querySelectorAll('[data-quiz-id]').length, optionCount: document.querySelectorAll('[data-quiz-id] input[type=radio]').length, answerBlocks: document.querySelectorAll('[data-quiz-id] details').length, decisionRows: document.querySelectorAll('#decisionTable tbody tr').length, stageList: document.querySelectorAll('#orthodoxPath li').length })`;

(async function () {
  const profile = path.join(os.tmpdir(), 'cr-chk-' + Date.now());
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
    await cdp.send('Runtime.enable');
    await cdp.send('Page.navigate', { url: 'file:///' + path.resolve(ROOT, target).replace(/\\/g, '/') });
    await sleep(4000);
    const r = await cdp.send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
    console.log('==== ' + target + ' ====');
    console.log(r.result.value);
    const logs = cdp.logs || [];
    console.log('控制台错误/警告:', logs.length ? logs : '（无）');
  } finally { chrome.kill(); }
})();
