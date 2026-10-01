/**
 * 用 CDP 驱动无头 Chrome，真实时间等待后再取页面结果。
 * 用途：验证 Shader Playground 在无头环境下能否真正编译并渲染。
 * 用法：node .workbuddy/pg-cdp-check.js <页面URL> [等待毫秒]
 */
const { spawn } = require('child_process');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const pageUrl = process.argv[2];
const waitMs = parseInt(process.argv[3] || '9000', 10);

function httpGet(path) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: path }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve(body));
    });
    req.on('error', reject);
  });
}

function waitForChrome(retries) {
  return httpGet('/json/version').catch(() => {
    if (retries <= 0) { throw new Error('Chrome 调试端口未就绪'); }
    return new Promise((r) => setTimeout(r, 400)).then(() => waitForChrome(retries - 1));
  });
}

(async function () {
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu',
    '--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=/tmp/cr-cdp-pg',
    'about:blank'
  ], { stdio: 'ignore' });

  let ws = null;
  try {
    await waitForChrome(40);
    const list = JSON.parse(await httpGet('/json/list'));
    const page = list.find((t) => t.type === 'page');
    if (!page) { throw new Error('没有找到 page target'); }

    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    };
    const send = (method, params) => new Promise((res) => {
      const mid = ++id;
      pending.set(mid, res);
      ws.send(JSON.stringify({ id: mid, method: method, params: params || {} }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: pageUrl });

    // 真实时间等待（不能用虚拟时间，否则 WebGPU 的异步初始化不会推进）
    await new Promise((r) => setTimeout(r, waitMs));

    const evalResult = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        ua: navigator.userAgent,
        gpu: !!navigator.gpu,
        status: (document.querySelector('.pg-status-text') || {}).textContent || null,
        statusClass: (document.querySelector('.pg-status') || {}).className || null,
        overlayShown: !!(document.querySelector('.pg-overlay') && document.querySelector('.pg-overlay').classList.contains('show')),
        overlayText: (document.querySelector('.pg-overlay-body') || {}).textContent || null,
        canvasSize: (function(){ var c=document.querySelector('.pg-canvas'); return c ? c.width + 'x' + c.height : null; })(),
        errors: window.__pgErrors || null,
        report: (document.getElementById('report') || {}).textContent || null
      })`,
      returnByValue: true
    });

    console.log(evalResult.result && evalResult.result.result ?
      evalResult.result.result.value : JSON.stringify(evalResult));
  } catch (err) {
    console.error('检查失败：' + err.message);
    process.exitCode = 1;
  } finally {
    if (ws) { try { ws.close(); } catch (e) {} }
    chrome.kill();
  }
})();
