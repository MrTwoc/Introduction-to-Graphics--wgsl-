/**
 * 体素世界的光影之旅 - 共享交互逻辑
 * 所有章节页面引用此文件，自动处理导航栏、进度条等
 */

(function() {
  'use strict';

  // 当前页面文件名
  const currentPage = window.location.pathname.split('/').pop() || 'preface.html';

  /**
   * 获取基础路径（支持子目录部署）
   */
  function getBasePath() {
    // 尝试从 script 标签的 data-base 属性获取
    const scriptTag = document.querySelector('script[data-base]');
    if (scriptTag) {
      return scriptTag.getAttribute('data-base');
    }
    
    // 获取当前脚本文件的路径，然后提取目录
    const scripts = document.getElementsByTagName('script');
    for (let i = 0; i < scripts.length; i++) {
      const src = scripts[i].getAttribute('src');
      if (src && src.includes('common.js')) {
        // 从 common.js 的路径推导出根目录
        const lastSlash = src.lastIndexOf('/');
        if (lastSlash > 0) {
          // js/common.js -> 需要向上一级
          return src.substring(0, lastSlash + 1).replace('js/', '');
        }
        // common.js 在根目录
        return '';
      }
    }
    
    // 备用方案：使用相对路径
    return '';
  }

  /**
   * 初始化阅读进度条
   */
  function initProgressBar() {
    // 检查是否已存在进度条
    let progressBar = document.getElementById('progressBar');
    if (!progressBar) {
      const progressContainer = document.createElement('div');
      progressContainer.className = 'reading-progress';
      progressContainer.innerHTML = '<div class="reading-progress-bar" id="progressBar"></div>';
      // 插在「跳到正文」链接（由 nav.js 注入）之后，而不是直接插到 body 最前面 ——
      // 否则这个自动补出来的进度条会把跳转链接挤到第二位，DOM 顺序看着就不对了。
      const skip = document.querySelector('.skip-link');
      if (skip && skip.nextSibling) {
        document.body.insertBefore(progressContainer, skip.nextSibling);
      } else if (skip) {
        document.body.appendChild(progressContainer);
      } else {
        document.body.insertBefore(progressContainer, document.body.firstChild);
      }
      progressBar = document.getElementById('progressBar');
    }

    // 监听滚动事件
    window.addEventListener('scroll', function() {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? (scrollTop / docHeight * 100) : 0;
      progressBar.style.width = progress + '%';
    });
  }

  /**
   * 初始化回到顶部按钮
   */
  function initBackToTop() {
    // 检查是否已存在按钮
    let backTop = document.getElementById('backTop');
    if (!backTop) {
      backTop = document.createElement('button');
      backTop.id = 'backTop';
      backTop.className = 'back-top';
      backTop.textContent = '↑';
      backTop.onclick = function() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
      document.body.appendChild(backTop);
    }

    // 监听滚动事件
    window.addEventListener('scroll', function() {
      backTop.style.display = window.scrollY > 400 ? 'flex' : 'none';
    });
  }

  /**
   * 初始化章节目录导航（TOC）
   */
  function initTableOfContents() {
    // 只在章节页面显示TOC（排除index.html等非章节页面）
    const container = document.querySelector('.container');
    if (!container) return;

    // 收集所有标题（H2、H3、H4）
    const headings = container.querySelectorAll('h2, h3, h4');
    if (headings.length < 2) return; // 标题太少不显示TOC

    // 创建TOC容器
    const toc = document.createElement('nav');
    toc.className = 'toc-nav';
    toc.id = 'tocNav';

    // TOC头部
    toc.innerHTML = `
      <div class="toc-header">
        <span class="toc-title">📑 本章目录</span>
        <button class="toc-toggle" id="tocToggle" aria-label="收起目录">−</button>
      </div>
      <div class="toc-body" id="tocBody"></div>
    `;

    // 生成TOC项
    const tocBody = toc.querySelector('.toc-body');
    let currentH2List = null;
    let currentH3List = null;

    headings.forEach((heading, index) => {
      // 为标题添加ID（如果没有）
      if (!heading.id) {
        heading.id = 'heading-' + index;
      }

      const level = parseInt(heading.tagName.charAt(1));
      const text = heading.textContent.trim();
      
      // 跳过过长的标题
      if (text.length > 50) return;

      const item = document.createElement('a');
      item.className = 'toc-item toc-level-' + level;
      item.href = '#' + heading.id;
      item.textContent = text;
      item.dataset.targetId = heading.id;

      // 点击平滑滚动
      item.addEventListener('click', function(e) {
        e.preventDefault();
        const target = document.getElementById(heading.id);
        if (target) {
          const offset = 20; // 顶部偏移
          const top = target.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });

      // 根据层级组织结构
      if (level === 2) {
        tocBody.appendChild(item);
        currentH2List = null;
        currentH3List = null;
      } else if (level === 3) {
        if (!currentH2List) {
          currentH2List = document.createElement('div');
          currentH2List.className = 'toc-sub-list';
          tocBody.appendChild(currentH2List);
        }
        currentH2List.appendChild(item);
        currentH3List = null;
      } else if (level === 4) {
        if (!currentH3List) {
          currentH3List = document.createElement('div');
          currentH3List.className = 'toc-sub-list toc-sub-sub-list';
          if (currentH2List) {
            currentH2List.appendChild(currentH3List);
          } else {
            tocBody.appendChild(currentH3List);
          }
        }
        currentH3List.appendChild(item);
      }
    });

    // 插入到页面
    document.body.appendChild(toc);

    // 折叠/展开功能
    const tocToggle = document.getElementById('tocToggle');
    let isCollapsed = false;

    tocToggle.addEventListener('click', function() {
      isCollapsed = !isCollapsed;
      toc.classList.toggle('collapsed', isCollapsed);
      tocToggle.textContent = isCollapsed ? '+' : '−';
    });

    // 使用IntersectionObserver高亮当前章节
    const tocItems = toc.querySelectorAll('.toc-item');
    const observerOptions = {
      root: null,
      rootMargin: '-80px 0px -80% 0px',
      threshold: 0
    };

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        const id = entry.target.id;
        const tocItem = toc.querySelector('.toc-item[data-target-id="' + id + '"]');
        if (tocItem) {
          if (entry.isIntersecting) {
            // 移除所有高亮
            tocItems.forEach(item => item.classList.remove('active'));
            // 高亮当前项
            tocItem.classList.add('active');
            // 滚动TOC使当前项可见
            tocItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }
      });
    }, observerOptions);

    // 观察所有标题
    headings.forEach(heading => {
      if (heading.id) {
        observer.observe(heading);
      }
    });
  }

  /**
   * 初始化所有通用功能
   */
  function init() {
    initProgressBar();
    initBackToTop();
    initTableOfContents();
  }

  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /**
   * 加载 WGSL 着色器源码（供各章节互动 demo 使用）
   *
   * 设计目标：让 WGSL 抽成独立 .wgsl 文件（GitHub 才能识别为 WGSL 语言），
   * 同时不破坏"双击 HTML 即开"的体验。
   *
   * 原理：
   *   - 部署在服务器 / GitHub Pages（http/https）时，fetch 能成功 → 用 .wgsl 文件。
   *   - 本地双击打开（file://）时，fetch 会被浏览器同源策略拦截 → 回退到内联字符串。
   *
   * @param {string}   shaderUrl     .wgsl 文件的相对路径，如 "shaders/ch06.wgsl"
   * @param {string}   inlineCode    内联兜底的 WGSL 源码（保持与 .wgsl 文件一致）
   * @returns {Promise<string>}      解析后的 WGSL 源码
   */
  window.loadShaderSource = async function(shaderUrl, inlineCode) {
    try {
      const base = getBasePath();
      const response = await fetch(base + shaderUrl);
      if (response.ok) {
        const source = await response.text();
        // 仅当非空时才采用外部文件，避免空文件兜底
        if (source && source.trim()) {
          return source;
        }
      }
    } catch (error) {
      // fetch 失败（file:// 协议等），忽略并回退
    }
    // 回退：使用内联字符串（保证本地双击可运行）
    return inlineCode;
  };

})();
