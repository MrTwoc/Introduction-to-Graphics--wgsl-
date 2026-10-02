/**
 * a11y-check.js —— 可访问性运行时断言（全站逐页）
 *
 * 为什么需要单独一个脚本：ARIA 这类东西「写错了页面照样好看」，
 * 光靠人眼和截图都发现不了。而它的失效方式很具体：
 *   - aria-current 忘了加 → 读屏用户不知道自己在哪一章
 *   - skip link 没排到 body 第一个 → 等于不存在（Tab 时够不到）
 *   - role=progressbar 缺 aria-valuenow → 读屏只会念「进度条」
 *   - 装饰性 emoji 没 aria-hidden → 每进一个阶段都念一遍「绿圆」
 * 这些都必须是断言，不能是「我记得写了」。
 *
 * 用法：
 *   node .workbuddy/a11y-check.js              # 全站（38 个登记页）
 *   node .workbuddy/a11y-check.js chapter08.html
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9371 + (parseInt(process.env.A11Y_PORT || '0', 10));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- 页面清单：以 nav-config.js 为唯一来源（含附录页） ----
function registeredPages() {
  const src = fs.readFileSync(path.join(ROOT, 'js/nav-config.js'), 'utf8');
  const files = [];
  const re = /"file"\s*:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(src)) !== null) files.push(m[1]);
  return files;
}

const EXPR = `JSON.stringify(function () {
  var out = {};
  var nav = document.getElementById('sidebarNav') || document.querySelector('.sidebar-nav');
  out.hasNav = !!nav;
  out.navLabel = nav ? nav.getAttribute('aria-label') : null;

  var cur = nav ? nav.querySelectorAll('[aria-current]') : [];
  out.currentCount = cur.length;
  out.currentIsActive = cur.length === 1 && cur[0].classList.contains('active');
  out.currentValue = cur.length === 1 ? cur[0].getAttribute('aria-current') : null;

  var first = document.body.firstElementChild;
  out.skipIsFirstElement = !!(first && first.classList && first.classList.contains('skip-link'));
  var skip = document.querySelector('.skip-link');
  // 真正的要求：它必须是文档里**第一个可聚焦元素**。
  // 「必须是 body 的第一个元素」这个说法过严 —— 一个不可聚焦的进度条排在前面
  // 并不影响 Tab 顺序，拿它当断言会报出假失败。
  var focusable = document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
  out.skipIsFirstFocusable = !!(focusable.length && skip && focusable[0] === skip);
  out.firstFocusableText = focusable.length ? (focusable[0].textContent.trim().slice(0, 20) || focusable[0].tagName) : null;
  out.skipHref = skip ? skip.getAttribute('href') : null;
  out.skipText = skip ? skip.textContent.trim() : null;

  var main = document.querySelector('.container');
  out.mainId = main ? main.id : null;
  out.mainTabindex = main ? main.getAttribute('tabindex') : null;

  var pb = nav ? nav.querySelector('[role="progressbar"]') : null;
  out.pbMin = pb ? pb.getAttribute('aria-valuemin') : null;
  out.pbMax = pb ? pb.getAttribute('aria-valuemax') : null;
  out.pbNow = pb ? pb.getAttribute('aria-valuenow') : null;
  out.pbText = pb ? pb.getAttribute('aria-valuetext') : null;
  var lb = pb ? pb.getAttribute('aria-labelledby') : null;
  out.pbLabelResolves = !!(lb && document.getElementById(lb));

  var pager = document.querySelector('.chapter-pager');
  out.pagerLabel = pager ? pager.getAttribute('aria-label') : null;

  var copies = document.querySelectorAll('.code-copy');
  out.copyCount = copies.length;
  out.copyAllLabelled = true;
  out.copyAllLive = true;
  Array.prototype.forEach.call(copies, function (b) {
    if (!b.getAttribute('aria-label')) out.copyAllLabelled = false;
    if (b.getAttribute('aria-live') !== 'polite') out.copyAllLive = false;
  });

  out.emojiHidden = document.querySelectorAll('.nav-section [aria-hidden="true"], .nav-header h2 [aria-hidden="true"]').length;
  out.navSectionCount = nav ? nav.querySelectorAll('.nav-section').length : 0;
  return out;
}())`;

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
    const c = new CDP(); c.id = 0; c.pending = new Map(); c.ws = ws;
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id); c.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      } else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
        c.logs = c.logs || [];
        c.logs.push(m.params.type + ': ' + m.params.args.map(a => a.value || a.description || '').join(' '));
      } else if (m.method === 'Runtime.exceptionThrown') {
        c.logs = c.logs || [];
        c.logs.push('exception: ' + ((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text));
      }
    });
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
}

/** 一个页面的断言；返回失败描述数组 */
function assertPage(f, r) {
  const bad = [];
  const need = (cond, msg) => { if (!cond) bad.push(msg); };
  need(r.hasNav, '缺少侧边栏 <nav>');
  need(r.navLabel === '课程目录', '侧边栏 aria-label 应为「课程目录」，实际 ' + JSON.stringify(r.navLabel));
  need(r.currentCount === 1, 'aria-current="page" 应恰好出现 1 次，实际 ' + r.currentCount + ' 次');
  need(r.currentValue === 'page', 'aria-current 的值应为 page，实际 ' + JSON.stringify(r.currentValue));
  need(r.currentIsActive, '带 aria-current 的链接同时应带 active 类');
  need(r.skipIsFirstFocusable, '「跳到正文」必须是文档里第一个可聚焦元素，实际第一个是 ' + JSON.stringify(r.firstFocusableText) + '（DOM 顺序：' + (r.skipIsFirstElement ? 'skip 是首个元素' : 'skip 之前还有别的元素') + '）');
  need(r.skipHref === '#mainContent', 'skip link 的 href 应为 #mainContent，实际 ' + JSON.stringify(r.skipHref));
  need(r.mainId === 'mainContent', '正文容器应有 id="mainContent"');
  need(r.mainTabindex === '-1', '正文容器应有 tabindex="-1"（跳转落点要能接收焦点）');
  need(r.pbMax !== null, '进度条缺少 aria-valuemax');
  need(r.pbNow !== null, '进度条缺少 aria-valuenow');
  need(r.pbText !== null, '进度条缺少 aria-valuetext（读屏只念数字不够）');
  need(r.pbLabelResolves, 'aria-labelledby 指向的 id 不存在');
  need(r.pagerLabel === '章节翻页', '翻页区 aria-label 应为「章节翻页」，实际 ' + JSON.stringify(r.pagerLabel));
  need(r.copyAllLabelled, '有 .code-copy 按钮缺少 aria-label');
  need(r.copyAllLive, '有 .code-copy 按钮缺少 aria-live（复制成功读屏播报不出来）');
  need(r.emojiHidden >= Math.min(1, r.navSectionCount), '阶段标签的装饰 emoji 未被 aria-hidden 包裹');
  return bad;
}

(async function () {
  const only = process.argv[2];
  const pages = only ? [only] : registeredPages();
  const profile = path.join(os.tmpdir(), 'cr-a11y-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  let failed = 0;
  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    for (const f of pages) {
      const blank = Math.random().toString(36).slice(2);
      await cdp.send('Page.navigate', { url: 'file:///' + path.resolve(ROOT, f).replace(/\\/g, '/') + '?n=' + blank });
      await sleep(1500);
      let r;
      try {
        let raw = await cdp.send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
        r = JSON.parse(raw.result.value);
        // 偶发：导航慢一点时 nav.js 还没跑完。重试一次，别把「慢」报成「坏」。
        if (!r.hasNav || !r.navLabel) {
          await sleep(1800);
          raw = await cdp.send('Runtime.evaluate', { expression: EXPR, returnByValue: true });
          r = JSON.parse(raw.result.value);
        }
      } catch (e) {
        console.log('✗ ' + f + '  —— 页面求值失败：' + e.message);
        failed++;
        continue;
      }
      const bad = assertPage(f, r);
      if (bad.length) {
        failed++;
        console.log('✗ ' + f);
        bad.forEach(x => console.log('    · ' + x));
      } else {
        console.log('✓ ' + f.padEnd(24) + ' aria-current=1  skip=#mainContent  进度条 ' + r.pbNow + '/' + r.pbMax + '  复制按钮 ' + r.copyCount);
      }
    }
  } finally {
    chrome.kill();
  }

  console.log('\n=== 可访问性断言 ===');
  console.log('检查页面：' + pages.length + '   失败：' + failed);
  console.log(failed === 0 ? '★ 全部通过' : '★ 存在未通过项，见上方 ✗');
  process.exit(failed === 0 ? 0 : 1);
})();
