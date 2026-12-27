/**
 * wgsl-runner.js —— 全站 WGSL 代码块批量编译校验
 *
 * 流程：
 *   1. 读 code-inventory.json，取出 wgsl-module 块
 *   1b. 读 wesl-linked.json（wesl-verify.js 产出）：WESL 链接产物必须真实编译通过，
 *       且**不参与任何豁免**（链接出的就是 WGSL，编译失败就是真错误）
 *   2. 生成自包含 harness.html（源码内联，无需文件访问权限）
 *   3. 启动无头 Chrome + SwiftShader，CDP 驱动，真实时间等待
 *   4. 逐块 createShaderModule + getCompilationInfo，收集诊断
 *   5. 写出 wgsl-report.json / wgsl-report.txt；有真错误即 exitCode=1
 *
 * 用法： node .workbuddy/wgsl-runner.js [--include-func]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const INCLUDE_FUNC = process.argv.includes('--include-func');

const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'code-inventory.json'), 'utf8'));
const blocks = inv.filter(b =>
  b.lang === 'wgsl-module' || (INCLUDE_FUNC && b.lang === 'wgsl-func')
);

// WESL 链接产物（wesl-verify.js 写出）：必须存在，且每份都要通过 WGSL 编译，不能豁免
const linkedPath = path.join(__dirname, 'wesl-linked.json');
const linked = [];
let linkedError = null;
if (!fs.existsSync(linkedPath)) {
  linkedError = '缺少 .workbuddy/wesl-linked.json —— 请先运行 node .workbuddy/wesl-verify.js（npm run check 会自动先跑）';
} else {
  try {
    const j = JSON.parse(fs.readFileSync(linkedPath, 'utf8'));
    if (!j || !Array.isArray(j.outputs) || !j.outputs.length) {
      linkedError = 'wesl-linked.json 里没有链接产物（wesl-verify.js 未导出任何输出？）';
    } else {
      j.outputs.forEach((o, i) => {
        linked.push({
          file: 'WESL链接产物', line: i, lang: 'wesl-linked', linked: true,
          name: o.name || ('output ' + i), source: o.source || '', code: o.code || ''
        });
      });
    }
  } catch (e) {
    linkedError = '解析 wesl-linked.json 失败：' + e.message;
  }
}

// ---------- 生成 harness ----------
const allBlocks = blocks.concat(linked);
const payload = JSON.stringify(allBlocks.map(b => ({
  file: b.file, line: b.line, lang: b.lang, code: b.code !== undefined ? b.code : b.text,
  linked: !!b.linked, name: b.name || '', source: b.source || ''
}))).replace(/</g, '\\u003c');

const harness = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>wgsl harness</title></head>
<body><pre id="out">running</pre>
<script>
window.__DONE__ = false;
window.RESULTS = [];
window.FATAL = null;
(async function () {
  try {
    if (!navigator.gpu) { window.FATAL = 'navigator.gpu 不存在'; window.__DONE__ = true; return; }
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) { window.FATAL = 'requestAdapter() 返回 null'; window.__DONE__ = true; return; }
    const device = await adapter.requestDevice();
    const BLOCKS = ${payload};
    for (const b of BLOCKS) {
      const r = { file: b.file, line: b.line, lang: b.lang, linked: b.linked, name: b.name, source: b.source,
        ok: false, errors: [], warnings: [], msgs: [] };
      try {
        const mod = device.createShaderModule({ code: b.code });
        const info = await mod.getCompilationInfo();
        for (const m of info.messages) {
          const rec = {
            type: m.type,
            line: m.lineNum,
            pos: m.linePos,
            msg: m.message
          };
          r.msgs.push(rec);
          if (m.type === 'error') r.errors.push(rec); else r.warnings.push(rec);
        }
        r.ok = r.errors.length === 0;
      } catch (e) {
        r.errors.push({ type: 'throw', line: 0, pos: 0, msg: String(e && e.message || e) });
      }
      window.RESULTS.push(r);
      document.getElementById('out').textContent = window.RESULTS.length + '/' + BLOCKS.length;
    }
    window.__DONE__ = true;
  } catch (e) {
    window.FATAL = String(e && e.stack || e);
    window.__DONE__ = true;
  }
})();
</script>
</body></html>`;

const harnessPath = path.join(__dirname, 'wgsl-harness.html');
fs.writeFileSync(harnessPath, harness, 'utf8');
console.log('harness 已生成：', harnessPath, '（ 课程代码块 ', blocks.length, '块 + WESL 链接产物 ', linked.length, '份 ）');
if (linkedError) console.error('⚠️ ' + linkedError);

// ---------- CDP 工具 ----------
function getJSON(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitForTarget(tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const list = await getJSON(`http://127.0.0.1:${PORT}/json/list`);
      const page = list.find(t => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) return page;
    } catch (e) { /* 还没起来 */ }
    await sleep(300);
  }
  throw new Error('等待 CDP target 超时');
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res, { once: true });
      ws.addEventListener('error', rej, { once: true });
    });
    const c = new CDP(ws);
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && c.pending.has(m.id)) {
        const { resolve, reject } = c.pending.get(m.id);
        c.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    });
    return c;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

// ---------- 主流程 ----------
(async function main() {
  const profile = path.join(os.tmpdir(), 'cr-wgsl-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    'about:blank'
  ], { stdio: 'ignore' });

  let results = null, fatal = null;
  try {
    const target = await waitForTarget();
    const cdp = await CDP.connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    const url = 'file:///' + harnessPath.replace(/\\/g, '/');
    await cdp.send('Page.navigate', { url });

    // 真实时间等待（不可用虚拟时间，否则 requestAdapter 永不 resolve）
    const deadline = Date.now() + 180000;
    let done = false;
    while (Date.now() < deadline) {
      await sleep(2000);
      const r = await cdp.send('Runtime.evaluate', {
        expression: 'JSON.stringify({done: window.__DONE__===true, n: (window.RESULTS||[]).length, fatal: window.FATAL||null})',
        returnByValue: true
      }).catch(() => null);
      if (r && r.result && r.result.value) {
        const s = JSON.parse(r.result.value);
        process.stdout.write(`\r编译进度 ${s.n}/${allBlocks.length}   `);
        if (s.done) { done = true; break; }
      }
    }
    console.log('');
    if (!done) throw new Error('等待编译结果超时');

    const out = await cdp.send('Runtime.evaluate', {
      expression: 'JSON.stringify({results: window.RESULTS, fatal: window.FATAL})',
      returnByValue: true
    });
    const parsed = JSON.parse(out.result.value);
    results = parsed.results;
    fatal = parsed.fatal;
    cdp.close();
  } finally {
    chrome.kill();
  }

  if (fatal) {
    console.error('致命错误：', fatal);
    process.exitCode = 1;
  }

  fs.writeFileSync(path.join(__dirname, 'wgsl-report.json'),
    JSON.stringify({ fatal, results }, null, 1), 'utf8');

  const bad = results.filter(r => !r.ok);
  const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'code-inventory.json'), 'utf8'));
  const byKey = new Map(inv.map(b => [b.file + ':' + b.line, b]));
  const { verdict } = require('./wgsl-verdict.js');

  const lines = [];
  const exempt = [], real = [];
  if (linkedError) {
    real.push({
      r: { file: 'WESL链接产物', line: 0, linked: true, errors: [{ line: 0, pos: 0, msg: linkedError }] },
      why: 'WESL 链接产物校验缺失（必跑项）'
    });
  }
  bad.forEach(r => {
    // WESL 链接产物本身就是 WGSL：编译失败一律算真错误，绝不走豁免判定
    if (r.linked) {
      real.push({ r, why: 'WESL 链接产物（' + (r.name || '') + '，不可豁免）' });
      return;
    }
    const b = byKey.get(r.file + ':' + r.line);
    const msgs = r.errors.map(e => e.msg.split('\n')[0]).join(' | ');
    const v = verdict(b ? b.text : '', msgs, b);
    (v.exempt ? exempt : real).push({ r, why: v.why });
  });

  const linkedResults = results.filter(r => r.linked);
  const linkedOk = linkedResults.filter(r => r.ok).length;
  lines.push('=== WGSL 批量编译校验 ===');
  lines.push(`编译块数：${results.length}（课程代码块 ${blocks.length} + WESL 链接产物 ${linkedResults.length}）   通过：${results.length - bad.length}   失败：${bad.length}`);
  lines.push(`  其中：可豁免 ${exempt.length}（片段/对照/WESL/JS），真错误 ${real.length}`);
  lines.push(`  WESL 链接产物：${linkedOk}/${linkedResults.length} 通过（wesl@${(() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'wesl-linked.json'), 'utf8')).weslVersion; } catch (e) { return '?'; } })()}，不可豁免）`);
  lines.push('');

  if (real.length === 0) {
    lines.push('★ 可独立编译的 WGSL 模块与 WESL 链接产物：全部通过，无未处理错误。');
  } else {
    lines.push('=== 真错误（需要修） ===');
    real.forEach(({ r, why }) => {
      const where = r.linked ? `${r.file} #${r.line}  ${r.name || ''}` : `${r.file}:${r.line}`;
      lines.push(`--- ${where}   ${why}`);
      r.errors.slice(0, 6).forEach(e => {
        lines.push(`    行 ${e.line}:${e.pos}  ${e.msg.split('\n')[0]}`);
      });
    });
  }
  lines.push('');
  lines.push('=== 已豁免（不参与单独编译，原因如下） ===');
  exempt.forEach(({ r, why }) => {
    const first = r.errors[0];
    lines.push(`  ${r.file}:${r.line}  →  ${why}`);
    void first;
  });
  const warn = results.filter(r => r.ok && r.warnings.length);
  if (warn.length) {
    lines.push('=== 有告警（非致命） ===');
    warn.forEach(r => {
      r.warnings.slice(0, 3).forEach(w => {
        lines.push(`  ${r.file}:${r.line}  行 ${w.line}:${w.pos}  ${w.msg.split('\n')[0]}`);
      });
    });
  }
  const txt = lines.join('\n');
  fs.writeFileSync(path.join(__dirname, 'wgsl-report.txt'), txt, 'utf8');
  console.log(txt.slice(0, 8000));

  // 真错误（含 WESL 链接产物编译失败 / 校验缺失）必须让整个步骤失败
  if (real.length > 0 || fatal || linkedError) process.exitCode = 1;
})();
