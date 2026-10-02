/**
 * wgsl-overload-test.js —— 用真实编译器裁定「标量/向量混用」到底哪些是错的
 *
 * 背景：速查卡写作时发现一处事实分歧 ——
 *   debug-cookbook 里写「clamp/min/max/mix 都不许标量向量混用」，
 *   但 WGSL 规范给 mix 留了 mix(vecN<T>, vecN<T>, T) 重载。
 * 与其争论，不如把三种写法都丢给 SwiftShader 编译一遍，看编译器怎么说。
 *
 * 用法：node .workbuddy/wgsl-overload-test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9371;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 每个用例自带「函数签名」与「调用写法」，避免像上一版那样把 2 参函数用 1 参调用
const RAW_CASES = [
  ['clamp(vec3f, f32, f32)', 'v: vec3f', 'clamp(v, 0.0, 1.0)', 'vec3f(0.5)'],
  ['clamp(vec3f, vec3f, vec3f)', 'v: vec3f', 'clamp(v, vec3f(0.0), vec3f(1.0))', 'vec3f(0.5)'],
  ['max(vec3f, f32)', 'v: vec3f', 'max(v, 0.0)', 'vec3f(0.5)'],
  ['max(vec3f, vec3f)', 'v: vec3f', 'max(v, vec3f(0.0))', 'vec3f(0.5)'],
  ['min(vec3f, f32)', 'v: vec3f', 'min(v, 1.0)', 'vec3f(0.5)'],
  ['min(vec3f, vec3f)', 'v: vec3f', 'min(v, vec3f(1.0))', 'vec3f(0.5)'],
  ['mix(vec3f, vec3f, f32)', 'a: vec3f, b: vec3f', 'mix(a, b, 0.5)', 'vec3f(0.0), vec3f(1.0)'],
  ['mix(vec3f, vec3f, vec3f)', 'a: vec3f, b: vec3f', 'mix(a, b, vec3f(0.5))', 'vec3f(0.0), vec3f(1.0)'],
  ['step(f32, vec3f)', 'v: vec3f', 'step(0.5, v)', 'vec3f(0.5)'],
  ['step(vec3f, vec3f)', 'v: vec3f', 'step(vec3f(0.5), v)', 'vec3f(0.5)'],
  ['smoothstep(f32, f32, vec3f)', 'v: vec3f', 'smoothstep(0.0, 1.0, v)', 'vec3f(0.5)'],
  ['smoothstep(vec3f, vec3f, vec3f)', 'v: vec3f', 'smoothstep(vec3f(0.0), vec3f(1.0), v)', 'vec3f(0.5)'],
  ['pow(vec3f, f32)', 'v: vec3f', 'pow(v, 2.0)', 'vec3f(0.5)'],
  ['pow(vec3f, vec3f)', 'v: vec3f', 'pow(v, vec3f(2.0))', 'vec3f(0.5)'],
  ['saturate 是否存在', 'v: vec3f', 'saturate(v)', 'vec3f(0.5)'],
  ['vec2f 传给 clamp(vec3f)', 'v: vec3f', 'clamp(v, vec2f(0.0), vec2f(1.0))', 'vec3f(0.5)']
];

const CASES = RAW_CASES.map(([label, params, body, call]) => ({
  label,
  code: `@group(0) @binding(0) var<storage, read_write> outBuf: array<f32>;

fn f(${params}) -> vec3f { return ${body}; }

@compute @workgroup_size(1)
fn main() {
  outBuf[0] = f(${call}).x;
}`
}));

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

(async function () {
  const profile = path.join(os.tmpdir(), 'cr-lo-' + Date.now());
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
    // 必须打开一个「可信上下文」的页面才有 navigator.gpu。
    // about:blank 拿不到（navigator.gpu 是 undefined），file:// 可以。
    await cdp.send('Page.navigate', { url: 'file:///' + path.resolve(ROOT, 'index.html').replace(/\\/g, '/') });
    await sleep(1500);

    // 注入一个异步任务，把结果写到 window.__OUT__（同步轮询，避免 awaitPromise 的坑）
    await cdp.send('Runtime.evaluate', {
      expression: `(function(){
        window.__OUT__ = null;
        window.__CASES = ${JSON.stringify(CASES)};
        (async function(){
          try {
            const adapter = await navigator.gpu.requestAdapter();
            if (!adapter) { window.__OUT__ = [{ label: '★ 适配器不可用', ok: null, msg: 'requestAdapter() 返回 null' }]; return; }
            const device = await adapter.requestDevice();
            const results = [];
            for (const c of window.__CASES) {
              try {
                const mod = device.createShaderModule({ code: c.code });
                const info = await mod.getCompilationInfo();
                const errs = info.messages.filter(function(m){ return m.type === 'error'; });
                results.push({ label: c.label, ok: errs.length === 0,
                  msg: errs.length ? errs.map(function(m){return m.message;}).join(' | ').replace(/\\s+/g, ' ') : '编译通过' });
              } catch (e) {
                results.push({ label: c.label, ok: false, msg: 'throw: ' + e.message });
              }
            }
            window.__OUT__ = results;
          } catch (e) {
            window.__OUT__ = [{ label: '★ 运行失败', ok: null, msg: String(e) }];
          }
        })();
      })()`,
      returnByValue: true
    });

    // 真实时间等待（绝不能用 --virtual-time-budget：WebGPU 异步初始化不会推进）
    let results = null;
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      const r = await cdp.send('Runtime.evaluate', {
        expression: 'window.__OUT__ ? JSON.stringify(window.__OUT__) : ""',
        returnByValue: true
      }).catch(() => null);
      const v = r && r.result && r.result.value;
      if (v) { results = JSON.parse(v); break; }
    }
    if (!results) throw new Error('编译结果超时未返回');
    console.log('WGSL 标量/向量混用 —— 真实编译器裁定（SwiftShader / Chrome）');
    console.log('');
    console.log('写法'.padEnd(32) + '结果'.padEnd(8) + '编译器原话');
    console.log('-'.repeat(110));
    for (const x of results) {
      const verdict = x.ok === null ? '?  ' : (x.ok ? '✔ 合法' : '✘ 报错');
      console.log(x.label.padEnd(32) + verdict.padEnd(8) + x.msg.slice(0, 70));
    }
    fs.writeFileSync(path.join(__dirname, 'wgsl-overload-report.json'), JSON.stringify(results, null, 2));
    console.log('');
    console.log('已写入 .workbuddy/wgsl-overload-report.json');
  } finally { chrome.kill(); }
})();
