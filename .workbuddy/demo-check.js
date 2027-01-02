/**
 * demo-check.js —— 验证某个页面里的 WebGPU 演示「真的出画了」
 *
 * 为什么需要它：章节里的 demo 一旦初始化失败，往页面上写的往往是一句话
 * （如"❌ 出错: ..."），而控制台可能是干净的 —— 光看 console 检查会漏掉。
 * 这个脚本做两件更实在的事：
 *   1. 把画布上的像素读回来，以主色为背景统计非背景像素的占比
 *   2. 顺带把指定的信息栏文字抓出来（多半会写着报错原因）
 *
 * 用法：
 *   node .workbuddy/demo-check.js <页面> <canvas的id> [信息栏的id] [加载后要点击的元素选择器] [读取前同步调用的全局渲染函数名]
 *
 * 为什么有最后两个可选参数：
 *   有的演示要先点按钮才生成（第 19 章门格海绵）；有的演示是按需渲染、
 *   只在交互时画一帧，帧呈现后 WebGPU 画布缓冲可能已被丢弃，直接 drawImage 会读到全黑，
 *   因此需要在读取像素的同一段脚本里先同步调用一次渲染函数。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// 端口默认取随机值，避免上一次运行留下的 TIME_WAIT 造成"复用竞态"
// （表现为连到上一次的 Chrome，读不到 canvas，报成假失败）
const PORT = process.env.DC_PORT
  ? 9381 + parseInt(process.env.DC_PORT, 10)
  : 9400 + Math.floor(Math.random() * 500);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const page = process.argv[2];
const canvasId = process.argv[3];
const infoId = process.argv[4];
const clickSelector = process.argv[5] || '';
const renderFn = process.argv[6] || '';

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
    const c = new CDP(ws); c.id = 0; c.pending = new Map(); c.ws = ws; c.logs = [];
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id); c.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      } else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
        c.logs.push(m.params.type + ': ' + m.params.args.map(a => a.value || a.description || '').join(' '));
      } else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        c.logs.push('exception: ' + ((d.exception && d.exception.description) || d.text));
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
  if (!page || !canvasId) {
    console.error('用法：node .workbuddy/demo-check.js <页面> <canvas的id> [信息栏的id] [加载后要点击的元素选择器] [读取前同步调用的全局渲染函数名]');
    process.exit(1);
  }
  const profile = path.join(os.tmpdir(), 'cr-dc-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files', '--window-size=1600,1000',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    const target = 'file:///' + path.resolve(ROOT, page).replace(/\\/g, '/');

    const expr = `JSON.stringify((function(){
      var c = document.getElementById(${JSON.stringify(canvasId)});
      if (!c) return { error: '找不到 canvas#' + ${JSON.stringify(canvasId)}, href: location.href, ready: document.readyState };
      var out = { w: c.width, h: c.height, href: location.href };
      var info = ${infoId ? `document.getElementById(${JSON.stringify(infoId)})` : 'null'};
      out.info = info ? info.textContent.slice(0, 300) : null;
      out.infoClass = info ? info.className : null;
      try {
        // 按需渲染的演示：先同步渲染一帧，避免读取到已丢弃的画布缓冲
        ${renderFn ? `if (typeof window[${JSON.stringify(renderFn)}] === 'function') window[${JSON.stringify(renderFn)}]();` : ''}
        // 用 2D 画布把 WebGPU 画布画过来再读像素（WebGPU canvas 不能直接 getImageData）
        var tmp = document.createElement('canvas');
        tmp.width = c.width; tmp.height = c.height;
        var ctx2d = tmp.getContext('2d');
        ctx2d.drawImage(c, 0, 0);
        var d = ctx2d.getImageData(0, 0, c.width, c.height).data;
        var counts = {};
        var total = c.width * c.height;
        for (var i = 0; i < d.length; i += 4) {
          var key = d[i] + ',' + d[i+1] + ',' + d[i+2];
          counts[key] = (counts[key] || 0) + 1;
        }
        // 以出现次数最多的颜色作为背景色（各页 clearValue 不一定相同）；
        // 非背景像素 = 与主色不同的像素。空白画布会得到 0。
        var entries = Object.keys(counts).map(function(k){ return [k, counts[k]]; })
          .sort(function(a,b){ return b[1] - a[1]; });
        var bgKey = entries.length ? entries[0][0] : '';
        var bgCount = entries.length ? entries[0][1] : 0;
        var nonBg = total - bgCount;
        var top = entries.slice(0,4).map(function(e){ return e[0] + '×' + e[1]; });
        out.pixels = { total: total, background: bgKey, nonBackground: nonBg, ratio: +(nonBg/total).toFixed(4), topColors: top };
      } catch (e) { out.pixels = { error: String(e) }; }
      return out;
    })())`;

    let res = null;
    // 连续跑多个页面时偶发「求值落在了导航前的旧上下文（about:blank）」，
    // 表现是读不到 canvas。这里做显式校验 + 重试，避免把它误报成页面故障。
    for (let attempt = 1; attempt <= 3; attempt++) {
      await cdp.send('Page.navigate', { url: target });
      if (clickSelector) {
        // 有的演示要点击按钮才开始生成（如第 19 章门格海绵）：
        // 等页面初始化完成后点一下，再留时间给生成动画/渲染。
        await sleep(2500);
        await cdp.send('Runtime.evaluate', {
          expression: `(function(){var el=document.querySelector(${JSON.stringify(clickSelector)}); if(el){el.click(); return true;} return false;})()`,
          returnByValue: true
        });
        await sleep(7000);
      } else {
        // 真实时间等待：SwiftShader 上 WebGPU 初始化 + 首帧渲染要几秒
        await sleep(9000);
      }
      const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true });
      res = JSON.parse(r.result.value);
      if (!res.error) break;
      console.log('（第 ' + attempt + ' 次未落到目标页：' + res.error + ' @ ' + res.href + '，重试…）');
      await sleep(1500);
    }
    if (res.error) {
      console.log('❌ 三次都没能读到 canvas#' + canvasId + '（最后停在 ' + res.href + '）');
      process.exitCode = 1;
      return;
    }

    console.log('==== ' + page + '  #' + canvasId + ' ====');
    console.log('画布尺寸：' + res.w + '×' + res.h);
    if (res.info !== undefined) {
      console.log('信息栏：' + (res.info ? JSON.stringify(res.info) : '（无）'));
      if (res.infoClass) console.log('信息栏样式：' + res.infoClass);
      if ((res.info && /❌/.test(res.info)) || /demo-error/.test(res.infoClass || '')) {
        console.log('❌ 信息栏显示错误状态');
        process.exitCode = 1;
      }
    }
    if (res.pixels && !res.pixels.error) {
      const p = res.pixels;
      console.log('非背景像素：' + p.nonBackground + ' / ' + p.total + '  (' + (p.ratio * 100).toFixed(1) + '%)');
      console.log('出现最多的颜色：' + p.topColors.join('　'));
      console.log('');
      if (p.ratio > 0.2) console.log('✅ 演示确实出画了');
      else if (p.ratio >= 0.001) console.log('✅ 演示有绘制内容（画面较稀疏）');
      else {
        console.log('❌ 画布几乎只有背景色 —— 演示没跑起来');
        process.exitCode = 1;
      }
    } else {
      console.log('像素读取失败：' + (res.pixels && res.pixels.error));
      process.exitCode = 1;
    }
    console.log('控制台错误/警告：' + ((cdp.logs && cdp.logs.length) ? cdp.logs.join(' | ') : '（无）'));
  } finally { chrome.kill(); }
})();
