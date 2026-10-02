/**
 * nav.js —— 全站页面外壳组件
 *
 * 负责三件事（都依赖 js/nav-config.js 的 NAV_CONFIG）：
 *   1. 渲染左侧课程目录（各章只留一个空的 <nav id="sidebarNav"> 占位）
 *   2. 渲染「上一章 / 下一章」翻页
 *   3. 给每个代码块加「复制」按钮
 *
 * 设计约束：
 *   - 不依赖 fetch，双击 HTML（file://）也能用
 *   - 不依赖任何框架，纯 DOM
 *   - 配置缺失或出错时安静降级，绝不抛错影响正文
 *
 * 可访问性（改这个文件时请保持）：
 *   - 侧边栏是 <nav> 地标，带 aria-label；当前页链接带 aria-current="page"
 *   - 阶段标签开头的 emoji 是装饰，用 aria-hidden 包起来，别让读屏念「绿圆 基础入门」
 *   - 正文容器自动获得 id="mainContent"，并在页首插入「跳到正文」链接：
 *     侧边栏有 38 个链接，键盘用户不该被迫 Tab 一遍才能到正文
 *   - 进度条用 role="progressbar" + aria-valuenow 播报
 */
(function () {
  'use strict';

  var cfg = window.NAV_CONFIG;

  /** 当前页面文件名，如 "chapter08.html" */
  function currentFile() {
    var p = window.location.pathname.split('/').pop() || 'index.html';
    return p.split('?')[0].split('#')[0];
  }

  /** 把 stages 拍平成有序数组，便于算上一章/下一章 */
  function flatten() {
    var out = [];
    if (!cfg || !cfg.stages) return out;
    cfg.stages.forEach(function (stage) {
      (stage.chapters || []).forEach(function (ch) {
        out.push({ stage: stage.label, stageId: stage.id, chapter: ch });
      });
    });
    return out;
  }

  // 开头的 emoji（🟢 📖 🧰 🔮 🟤 …）是纯装饰，读屏念出来只是噪音。
  // 用代理对区间匹配，把第一个「符号/emoji + 空格」包进 aria-hidden 的 span。
  var LEAD_EMOJI = /^((?:[\u2190-\u2BFF\uFE0F\u200D]|[\uD83C-\uDBFF][\uDC00-\uDFFF])+)\s+/;
  function hideLeadEmoji(s) {
    return String(s == null ? '' : s).replace(LEAD_EMOJI, '<span aria-hidden="true">$1</span> ');
  }

  /** 没有任何文字、纯装饰的 emoji 直接藏掉 */
  function ariaHide(s) {
    return '<span aria-hidden="true">' + s + '</span>';
  }

  // ---------- 1. 侧边栏 ----------
  function renderSidebar(root, flat) {
    var here = currentFile();
    var html = ''
      + '<div class="nav-header">'
      +   '<h2>' + ariaHide('📚') + ' 课程目录</h2>'
      +   '<p>' + (cfg.courseTitle || '') + '</p>'
      + '</div>';

    (cfg.stages || []).forEach(function (stage) {
      html += '<div class="nav-section">' + hideLeadEmoji(stage.label) + '</div>';
      html += '<ul class="nav-list">';
      (stage.chapters || []).forEach(function (ch) {
        var isHere = ch.file === here;
        html += '<li class="nav-item">'
          + '<a href="' + ch.file + '" class="nav-link' + (isHere ? ' active' : '') + '"'
          +   (isHere ? ' aria-current="page"' : '')
          +   '>'
          +   '<span class="nav-num" aria-hidden="true">' + ch.num + '</span>'
          +   ch.title
          + '</a></li>';
      });
      html += '</ul>';
    });

    root.innerHTML = html;
    root.setAttribute('data-nav-rendered', '1');
    // 让它成为「课程目录」地标；不写 aria-label 的话读屏只会念「导航」
    if (!root.getAttribute('aria-label')) root.setAttribute('aria-label', '课程目录');

    // 让当前项滚进可视区
    var activeEl = root.querySelector('.nav-link.active');
    if (activeEl && activeEl.scrollIntoView) {
      try { activeEl.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
    void flat;
  }

  // ---------- 1.5 学习进度（localStorage，失败则静默降级） ----------
  var STORE_KEY = 'voxel-course-progress';

  function readProgress() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return null; }   // file:// 下可能被浏览器拒绝
  }

  function markVisited(file) {
    var p = readProgress();
    if (!p) return;
    if (!p[file]) {
      p[file] = Date.now();
      try { window.localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) {}
    }
  }

  /** 在侧边栏顶部插入「已读 N/总数」进度条，并给读过的条目打勾 */
  function paintProgress(root, flat) {
    var p = readProgress();
    if (!p) return;                       // 存储不可用就不显示，避免误导
    var total = flat.length;
    var done = flat.filter(function (x) { return p[x.chapter.file]; }).length;

    var header = root.querySelector('.nav-header');
    if (header && !header.querySelector('.nav-progress')) {
      var pct = total ? Math.round(done / total * 100) : 0;
      var wrap = document.createElement('div');
      wrap.className = 'nav-progress';
      wrap.innerHTML = '<div class="nav-progress-text" id="navProgressText">已读 <b>' + done + '</b> / ' + total + ' 章</div>'
        + '<div class="nav-progress-track" role="progressbar" aria-labelledby="navProgressText"'
        + ' aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + done + '"'
        + ' aria-valuetext="已读 ' + done + ' 章，共 ' + total + ' 章">'
        + '<div class="nav-progress-fill" style="width:' + pct + '%"></div></div>';
      header.appendChild(wrap);
    }

    Array.prototype.forEach.call(root.querySelectorAll('.nav-link'), function (a) {
      var href = a.getAttribute('href');
      if (p[href] && !a.querySelector('.nav-done')) {
        var tick = document.createElement('span');
        tick.className = 'nav-done';
        tick.textContent = '✓';
        tick.setAttribute('aria-label', '已读');
        a.appendChild(tick);
      }
    });
  }

  // ---------- 2. 上一章 / 下一章 ----------
  function renderPager(flat) {
    var container = document.querySelector('.container');
    if (!container || !flat.length) return;

    var here = currentFile();
    var i = -1;
    for (var k = 0; k < flat.length; k++) {
      if (flat[k].chapter.file === here) { i = k; break; }
    }
    if (i < 0) return;                       // 非章节页（如 index）不显示
    if (container.querySelector('.chapter-pager')) return;  // 已存在

    var prev = i > 0 ? flat[i - 1] : null;
    var next = i < flat.length - 1 ? flat[i + 1] : null;

    /** 前言等非编号章节不写「第X章」 */
    function chapterLabel(ch) {
      return /^\d/.test(ch.num) ? ('第' + ch.num + '章 ' + ch.title) : ch.title;
    }

    var box = document.createElement('nav');
    box.className = 'chapter-pager';
    box.setAttribute('aria-label', '章节翻页');

    function link(item, dir) {
      if (!item) {
        return '<span class="pager-link pager-disabled">'
          + '<span class="pager-dir">' + (dir === 'prev' ? '← 上一章' : '下一章 →') + '</span>'
          + '<span class="pager-title">' + (dir === 'prev' ? '已经是第一章' : '已经是最后一章') + '</span>'
          + '</span>';
      }
      return '<a class="pager-link" href="' + item.chapter.file + '">'
        + '<span class="pager-dir">' + (dir === 'prev' ? '← 上一章' : '下一章 →') + '</span>'
        + '<span class="pager-title">' + chapterLabel(item.chapter) + '</span>'
        + '</a>';
    }

    box.innerHTML = link(prev, 'prev') + link(next, 'next');
    container.appendChild(box);
  }

  // ---------- 3. 代码块复制按钮 ----------
  function addCopyButtons() {
    var pres = document.querySelectorAll('pre');
    Array.prototype.forEach.call(pres, function (pre) {
      if (pre.querySelector('.code-copy')) return;   // 幂等
      // 代码示例里嵌着 canvas/按钮之类的，不加复制
      if (pre.querySelector('canvas, button, input')) return;

      var btn = document.createElement('button');
      btn.className = 'code-copy';
      btn.type = 'button';
      btn.textContent = '复制';
      btn.setAttribute('aria-label', '复制这段代码');
      // 按钮文字会变成「已复制」再变回来，读屏默认不会播报这种变化
      btn.setAttribute('aria-live', 'polite');
      btn.addEventListener('click', function () {
        var codeEl = pre.querySelector('code');
        var text = (codeEl || pre).innerText;
        function done(ok) {
          btn.textContent = ok ? '已复制' : '复制失败';
          btn.classList.toggle('code-copy-done', ok);
          setTimeout(function () {
            btn.textContent = '复制';
            btn.classList.remove('code-copy-done');
          }, 1400);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else {
          try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            var ok = document.execCommand('copy');
            document.body.removeChild(ta);
            done(ok);
          } catch (e) { done(false); }
        }
      });
      pre.appendChild(btn);
    });
  }

  // ---------- 4. 键盘翻页（可访问性） ----------
  function addKeyboardNav(flat) {
    var here = currentFile();
    var i = -1;
    for (var k = 0; k < flat.length; k++) {
      if (flat[k].chapter.file === here) { i = k; break; }
    }
    if (i < 0) return;
    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target || {};
      var tag = (t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable) return;
      if (e.key === 'ArrowLeft' && i > 0) {
        window.location.href = flat[i - 1].chapter.file;
      } else if (e.key === 'ArrowRight' && i < flat.length - 1) {
        window.location.href = flat[i + 1].chapter.file;
      }
    });
  }

  /**
   * 在页首插入「跳到正文」链接，并给正文容器补 id / tabindex。
   *
   * 为什么必须做：侧边栏在 DOM 里排在正文前面，有 38 个链接。键盘用户（或读屏用户）
   * 每打开一章都要 Tab 过 38 个链接才能到正文。这是「侧边栏布局」最典型的可访问性坑。
   *
   * 用 JS 注入而不是改 38 个 HTML：容器类名 .container 全站一致，注入一次即可，
   * 也不会再出现「加了新页面忘了加 skip link」这种漏。
   */
  function addSkipLink() {
    var main = document.querySelector('.container');
    if (!main) return;
    if (!main.id) main.id = 'mainContent';
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    if (document.querySelector('.skip-link')) return;

    var a = document.createElement('a');
    a.className = 'skip-link';
    a.href = '#mainContent';
    a.textContent = '跳到正文';
    a.addEventListener('click', function () {
      // 让焦点真的落到正文，否则只是滚了一下，下一次 Tab 又回侧边栏
      setTimeout(function () { try { main.focus(); } catch (e) {} }, 0);
    });
    document.body.insertBefore(a, document.body.firstChild);
  }

  function boot() {
    if (!cfg) {
      console.warn('[nav.js] 未找到 window.NAV_CONFIG，请确认已引入 js/nav-config.js');
      return;
    }
    var flat = flatten();
    markVisited(currentFile());

    var root = document.getElementById('sidebarNav') || document.querySelector('.sidebar-nav');
    if (root) {
      try { renderSidebar(root, flat); }
      catch (e) { console.error('[nav.js] 侧边栏渲染失败', e); }
      try { paintProgress(root, flat); } catch (e) {}
    }
    try { renderPager(flat); } catch (e) { console.error('[nav.js] 翻页渲染失败', e); }
    try { addCopyButtons(); } catch (e) {}
    try { addKeyboardNav(flat); } catch (e) {}
    try { addSkipLink(); } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
