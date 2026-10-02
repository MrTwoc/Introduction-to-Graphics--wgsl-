/**
 * 用 CDP 驱动无头 Chrome，真实时间等待后检查 chapter08 的迷你链接器。
 * 必须用真实时间等待——虚拟时间下 WebGPU 的异步初始化不会推进。
 *
 * 用法：node .workbuddy/ml-cdp-check.js <页面路径或URL> [等待毫秒]
 */
const { spawn } = require('child_process');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
let pageUrl = process.argv[2];
const waitMs = parseInt(process.argv[3] || '9000', 10);

if (!/^[a-z]+:\/\//i.test(pageUrl)) {
  pageUrl = 'file:///' + pageUrl.replace(/\\/g, '/');
}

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
    if (retries <= 0) throw new Error('Chrome 调试端口未就绪');
    return new Promise((r) => setTimeout(r, 400)).then(() => waitForChrome(retries - 1));
  });
}

const PROBE = `JSON.stringify((function () {
  function txt(sel) { var e = document.querySelector(sel); return e ? e.textContent : null; }
  var out = txt('[data-role="output"]') || '';
  var statusEl = document.querySelector('.ml-status');
  return {
    mlMounted: !!document.querySelector('.ml-container[data-mounted]'),
    tabCount: document.querySelectorAll('.ml-tab').length,
    activeTab: (document.querySelector('.ml-tab.active') || {}).textContent || null,
    sourceHead: (txt('[data-role="source"]') || '').split('\\n').slice(0, 3).join(' / '),
    meta: txt('[data-role="meta"]'),
    outLines: out ? out.split('\\n').length : 0,
    stepCount: document.querySelectorAll('.ml-step').length,
    renameCount: document.querySelectorAll('.ml-map').length,
    warnText: txt('[data-role="warn"]'),
    ifResidue: out.indexOf('@if') >= 0,
    importResidue: out.indexOf('import') >= 0,
    hasColorsPrefix: out.indexOf('colors_GRASS') >= 0,
    hasDebugModule: out.indexOf('package::debug') >= 0,
    status: statusEl ? statusEl.textContent : null,
    statusClass: statusEl ? statusEl.className : null,
    quizFn: typeof window.checkQuiz_ch08,
    linkerApi: typeof (window.MiniLinker && window.MiniLinker.link)
  };
})())`;

(async function () {
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu',
    '--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=/tmp/cr-cdp-ml',
    'about:blank'
  ], { stdio: 'ignore' });

  let ws = null;
  try {
    await waitForChrome(40);
    const list = JSON.parse(await httpGet('/json/list'));
    const page = list.find((t) => t.type === 'page');
    if (!page) throw new Error('没有找到 page target');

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
    await new Promise((r) => setTimeout(r, waitMs));

    const ev1 = await send('Runtime.evaluate', { expression: PROBE, returnByValue: true });
    console.log('=== 初始状态（DEBUG=false, USE_DIRT=true）===');
    console.log(JSON.stringify(JSON.parse(ev1.result.result.value), null, 2));

    // 打开 DEBUG，再观察一次
    await send('Runtime.evaluate', {
      expression: `(function(){
        var cb = document.querySelector('input[data-flag="DEBUG"]');
        cb.checked = true;
        cb.dispatchEvent(new Event('change'));
        return true;
      })()`,
      returnByValue: true
    });
    await new Promise((r) => setTimeout(r, 4000));

    const ev2 = await send('Runtime.evaluate', { expression: PROBE, returnByValue: true });
    console.log('\n=== 打开 DEBUG 之后 ===');
    const r2 = JSON.parse(ev2.result.result.value);
    console.log(JSON.stringify({
      meta: r2.meta,
      outLines: r2.outLines,
      renameCount: r2.renameCount,
      warnText: r2.warnText,
      hasDebugModule: r2.hasDebugModule,
      ifResidue: r2.ifResidue,
      status: r2.status,
      statusClass: r2.statusClass
    }, null, 2));
  } catch (err) {
    console.error('检查失败：' + err.message);
    process.exitCode = 1;
  } finally {
    if (ws) { try { ws.close(); } catch (e) {} }
    chrome.kill();
  }
})();
