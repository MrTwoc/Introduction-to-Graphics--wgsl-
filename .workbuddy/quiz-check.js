/**
 * quiz-check.js <html文件...> —— 运行时验证自测组件
 * 对每个页面做两次：全选正确答案、全选错误答案，读回判分结果。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9341;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** 不带参数时，默认跑全部带 data-quiz 的章节页（供 npm run check 调用） */
function defaultTargets() {
  return fs.readdirSync(ROOT)
    .filter(f => /^chapter.*\.html$/.test(f))
    .filter(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('data-quiz='))
    .sort((a, b) => {
      const rank = s => /^chapter\d+\.html$/.test(s) ? parseInt(s.slice(7), 10)
        : s === 'chapter19-pro.html' ? 19.5
        : s === 'chapter23-pro.html' ? 23.5
        : /^chapterW(\d+)\.html$/.test(s) ? 100 + parseInt(s.match(/W(\d+)/)[1], 10) : 200;
      return rank(a) - rank(b);
    });
}
const targets = process.argv.slice(2).length ? process.argv.slice(2) : defaultTargets();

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

// 在页面里执行：先全对，再全错
const TEST = `JSON.stringify(function(){
  var box = document.querySelector('[data-quiz]');
  if(!box) return {error:'没有 [data-quiz] 容器'};
  var answers = (box.getAttribute('data-answers')||'').split(',').map(function(s){return s.trim();});
  var names = [], map = {};
  Array.prototype.forEach.call(box.querySelectorAll('input[type=radio]'), function(i){
    if(!map[i.name]){ map[i.name]=[]; names.push(i.name); }
    map[i.name].push(i);
  });
  function submit(pickFn){
    names.forEach(function(n,i){
      map[n].forEach(function(inp){ inp.checked = false; });
      var target = pickFn(i, map[n]);
      if(target) target.checked = true;
    });
    var btn = box.querySelector('button');
    btn.click();
    var r = box.querySelector('.quiz-result') || box.querySelector('[id^="quiz-result"]');
    return r ? r.textContent.trim() : null;
  }
  var L = ['a','b','c','d'];
  var allRight = submit(function(i, group){
    var idx = L.indexOf(answers[i]);
    return group[idx] || group[0];
  });
  var allWrong = submit(function(i, group){
    var idx = L.indexOf(answers[i]);
    var wrongIdx = idx === 0 ? 1 : 0;
    return group[wrongIdx] || group[0];
  });
  return { quizKey: box.getAttribute('data-quiz'), answers: answers.join(','), questions: names.length, allRight: allRight, allWrong: allWrong };
}())`;

(async function () {
  const profile = path.join(os.tmpdir(), 'cr-quiz-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader',
    '--allow-file-access-from-files',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });
  let failed = 0;
  let passed = 0;
  try {
    const t = await waitTarget();
    const cdp = await CDP.connect(t.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    for (const f of targets) {
      await cdp.send('Page.navigate', { url: 'file:///' + path.resolve(ROOT, f).replace(/\\/g, '/') });
      await sleep(1500);
      const r = await cdp.send('Runtime.evaluate', { expression: TEST, returnByValue: true });
      let obj = null;
      try { obj = JSON.parse(r.result.value); } catch (e) {}
      const q = obj && obj.questions;
      const allRight = String(obj && obj.allRight || '');
      const allWrong = String(obj && obj.allWrong || '');
      const ok = !!obj && !obj.error && q > 0
        && allRight.includes('答对 ' + q + '/' + q)
        && allWrong.includes('答对 0/' + q);
      if (ok) {
        passed++;
        console.log('  ✅ ' + f + '  [' + obj.quizKey + '] ' + q + ' 题，全对/全错双向判分正常');
      } else {
        failed++;
        console.log('  ❌ ' + f + '  [' + (obj && obj.quizKey) + '] 判分异常：' + JSON.stringify(obj || r.result));
      }
    }
  } catch (e) {
    failed++;
    console.log('  ❌ 自测校验异常：' + (e && e.message ? e.message : e));
  } finally {
    chrome.kill();
  }
  console.log('★ 章节自测：' + passed + '/' + targets.length + ' 页双向验证通过' + (failed ? '，失败 ' + failed + ' 页' : ''));
  process.exit(failed ? 1 : 0);
})();
