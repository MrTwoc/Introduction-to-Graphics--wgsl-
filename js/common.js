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
          { "id": "ch18", "num": "18", "title": "终极实战——康威生命游戏", "file": "chapter18.html" }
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
   * 初始化所有通用功能
   */
  function init() {
    initNavigation();
    initProgressBar();
    initBackToTop();
  }

  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
