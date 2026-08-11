/**
 * 体素世界的光影之旅 - 共享交互逻辑
 * 所有章节页面引用此文件，自动处理导航栏、进度条等
 */

(function() {
  'use strict';

  // 当前页面文件名
  const currentPage = window.location.pathname.split('/').pop() || 'preface.html';

  /**
   * 备用导航配置（当无法加载 nav-config.json 时使用）
   */
  const FALLBACK_NAV_CONFIG = {
    "courseTitle": "体素世界的光影之旅",
    "stages": [
      {
        "id": "intro",
        "label": "📖 开篇",
        "chapters": [
          { "id": "preface", "num": "前", "title": "前言：课程导览", "file": "preface.html" }
        ]
      },
      {
        "id": "basics",
        "label": "🟢 基础入门",
        "chapters": [
          { "id": "ch01", "num": "1", "title": "认识屏幕画布与坐标", "file": "chapter01.html" },
          { "id": "ch02", "num": "2", "title": "初识WGSL——绘制第一个彩色三角形", "file": "chapter02.html" },
          { "id": "ch03", "num": "3", "title": "WGSL基础语法——变量、向量与常量", "file": "chapter03.html" },
          { "id": "ch04", "num": "4", "title": "着色器家族三兄弟", "file": "chapter04.html" }
        ]
      },
      {
        "id": "3d",
        "label": "🔵 3D 基础",
        "chapters": [
          { "id": "ch05", "num": "5", "title": "从三角形到立方体", "file": "chapter05.html" },
          { "id": "ch06", "num": "6", "title": "摄像机与观察矩阵", "file": "chapter06.html" },
          { "id": "ch07", "num": "7", "title": "阶段巩固——彩色旋转立方体", "file": "chapter07.html" }
        ]
      },
      {
        "id": "tools",
        "label": "🟣 进阶工具",
        "chapters": [
          { "id": "ch08", "num": "8", "title": "WGSL的超集——WESL登场", "file": "chapter08.html" },
          { "id": "ch09", "num": "9", "title": "给方块穿衣服——纹理采样", "file": "chapter09.html" },
          { "id": "ch10", "num": "10", "title": "优化纹理切换——纹理图集", "file": "chapter10.html" }
        ]
      },
      {
        "id": "voxel",
        "label": "🟠 体素世界",
        "chapters": [
          { "id": "ch11", "num": "11", "title": "构建体素世界的数据地基", "file": "chapter11.html" },
          { "id": "ch12", "num": "12", "title": "并行生成世界——计算着色器", "file": "chapter12.html" },
          { "id": "ch13", "num": "13", "title": "组合世界——批量渲染", "file": "chapter13.html" },
          { "id": "ch14", "num": "14", "title": "极速绘制——实例化渲染", "file": "chapter14.html" }
        ]
      },
      {
        "id": "lighting",
        "label": "🔴 光照与优化",
        "chapters": [
          { "id": "ch15", "num": "15", "title": "光与影的数学——法线与光照", "file": "chapter15.html" },
          { "id": "ch16", "num": "16", "title": "优化渲染成本（上）——Early-Z", "file": "chapter16.html" },
          { "id": "ch17", "num": "17", "title": "优化渲染成本（下）——Hi-Z", "file": "chapter17.html" }
        ]
      },
      {
        "id": "final",
        "label": "⚪ 终极实战",
        "chapters": [
          { "id": "ch18", "num": "18", "title": "终极实战——康威生命游戏", "file": "chapter18.html" },
          { "id": "ch19", "num": "19", "title": "终极实战——门格海绵", "file": "chapter19.html" },
          { "id": "ch19pro", "num": "19-pro", "title": "SVO与门格海绵——稀疏体素八叉树实战", "file": "chapter19-pro.html" }
        ]
      },
      {
        "id": "shaders",
        "label": "🟡 WGSL着色器深入",
        "chapters": [
          { "id": "ch20", "num": "20", "title": "WGSL类型系统与语法进阶", "file": "chapter20.html" },
          { "id": "ch21", "num": "21", "title": "顶点着色器深入——属性与插值", "file": "chapter21.html" },
          { "id": "ch22", "num": "22", "title": "片元着色器深入——采样与混合", "file": "chapter22.html" },
          { "id": "ch23", "num": "23", "title": "计算着色器进阶——工作组与共享内存", "file": "chapter23.html" },
          { "id": "ch24", "num": "24", "title": "缓冲区类型详解——uniform/storage/vertex", "file": "chapter24.html" },
          { "id": "ch25", "num": "25", "title": "着色器调试与性能分析", "file": "chapter25.html" }
        ]
      },
      {
        "id": "advanced-optimization",
        "label": "🟤 进阶优化技术",
        "chapters": [
          { "id": "ch26", "num": "26", "title": "LOD技术——用距离换性能", "file": "chapter26.html" },
          { "id": "ch27", "num": "27", "title": "视锥体剔除——不画看不见的东西", "file": "chapter27.html" },
          { "id": "ch28", "num": "28", "title": "GPU端剔除——让GPU自己决定", "file": "chapter28.html" },
          { "id": "ch29", "num": "29", "title": "纹理压缩与内存优化", "file": "chapter29.html" }
        ]
      },
      {
        "id": "advanced-graphics",
        "label": "🔮 图形学进阶",
        "chapters": [
          { "id": "ch30", "num": "30", "title": "图形学进阶知识全景", "file": "chapter30.html" }
        ]
      }
    ]
  };

  /**
   * 从 nav-config.json 加载导航配置并渲染侧边栏
   */
  async function initNavigation() {
    try {
      // 尝试从配置文件加载
      const configPath = getBasePath() + 'nav-config.json';
      const response = await fetch(configPath);
      
      if (response.ok) {
        const config = await response.json();
        renderSidebar(config);
      } else {
        // 使用备用配置
        console.log('使用内置备用导航配置');
        renderSidebar(FALLBACK_NAV_CONFIG);
      }
    } catch (error) {
      // fetch 失败（可能是本地文件协议），使用备用配置
      console.log('使用内置备用导航配置（本地文件模式）');
      renderSidebar(FALLBACK_NAV_CONFIG);
    }
  }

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
   * 渲染侧边导航栏
   */
  function renderSidebar(config) {
    // 检查是否已存在导航栏
    let nav = document.getElementById('sidebarNav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'sidebarNav';
      nav.className = 'sidebar-nav';
      document.body.insertBefore(nav, document.body.firstChild);
    }

    // 构建导航栏 HTML
    let html = `
      <div class="nav-header">
        <h2>📚 课程目录</h2>
        <p>${config.courseTitle}</p>
      </div>
    `;

    // 遍历每个阶段
    config.stages.forEach(stage => {
      html += `<div class="nav-section">${stage.label}</div>`;
      html += '<ul class="nav-list">';
      
      stage.chapters.forEach(chapter => {
        const isActive = chapter.file === currentPage;
        const activeClass = isActive ? ' active' : '';
        
        html += `
          <li class="nav-item">
            <a href="${chapter.file}" class="nav-link${activeClass}">
              <span class="nav-num">${chapter.num}</span>
              ${chapter.title}
            </a>
          </li>
        `;
      });
      
      html += '</ul>';
    });

    nav.innerHTML = html;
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
      document.body.insertBefore(progressContainer, document.body.firstChild);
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
    initNavigation();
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
