/**
 * 通用页面检查：加载页面，收集控制台错误，截图关键信息。
 * 用法：node .workbuddy/page-check.js <页面路径> [等待毫秒] [探针JS表达式]
 */
const { spawn } = require('child_process');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9335;
let pageUrl = process.argv[2];
const waitMs = parseInt(process.argv[3] || '9000', 10);
const extraProbe = process.argv[4] || 'null';

if (!/^[a-z]+:\/\//i.test(pageUrl)) {
  pageUrl = 'file:///' + pageUrl.replace(/\\/g, '/');
}

function httpGet(p) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: p }, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => resolve(b));
    });
    req.on('error', reject);
  });
}

function waitForChrome(n) {
  return httpGet('/json/version').catch(() => {
    if (n <= 0) throw new Error('Chrome 调试端口未就绪');
    return new Promise((r) => setTimeout(r, 400)).then(() => waitForChrome(n - 1));
  });
}

(async function () {
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan', '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=/tmp/cr-page-check', 'about:blank'
  ], { stdio: 'ignore' });

  let ws = null;
  const consoleErrors = [];
  try {
    await waitForChrome(40);
    const list = JSON.parse(await httpGet('/json/list'));
    const page = list.find((t) => t.type === 'page');
    if (!page) throw new Error('没有 page target');

    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        consoleErrors.push('例外: ' + (d.exception && d.exception.description || d.text));
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        consoleErrors.push('日志: ' + msg.params.entry.text);
      }
    };
    const send = (method, params) => new Promise((res) => {
      const mid = ++id; pending.set(mid, res);
      ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.navigate', { url: pageUrl });
    await new Promise((r) => setTimeout(r, waitMs));

    const probe = `JSON.stringify((function () {
      var heads = [];
      document.querySelectorAll('h2, h3').forEach(function (h) { heads.push(h.textContent.trim()); });
      var canvases = [];
      document.querySelectorAll('canvas').forEach(function (c) { canvases.push(c.id || '(无id)'); });
      var outs = [];
      document.querySelectorAll('.demo-output').forEach(function (o) { outs.push(o.textContent.trim().slice(0, 90)); });
      return {
        title: document.title,
        h2h3: heads,
        canvases: canvases,
        demoOutputs: outs,
        hasC5: heads.some(function (t) { return t.indexOf('类型简写') >= 0; }),
        extra: ${extraProbe}
      };
    })())`;

    const ev = await send('Runtime.evaluate', { expression: probe, returnByValue: true });
    const r = JSON.parse(ev.result.result.value);
    console.log('标题: ' + r.title);
    console.log('\n章节标题结构:');
    r.h2h3.forEach((h) => console.log('  ' + h));
    console.log('\ncanvas: ' + (r.canvases.length ? r.canvases.join(', ') : '（无）'));
    console.log('demo 输出:');
    r.demoOutputs.forEach((o) => console.log('  ' + o));
    console.log('\n控制台错误: ' + (consoleErrors.length ? '' : '无'));
    consoleErrors.forEach((e) => console.log('  ' + e));
  } catch (err) {
    console.error('检查失败：' + err.message);
    process.exitCode = 1;
  } finally {
    if (ws) { try { ws.close(); } catch (e) {} }
    chrome.kill();
  }
})();
