/**
 * nav-config.js —— 全站导航的唯一数据源（single source of truth）
 *
 * 为什么用 .js 而不是 .json：
 *   课程要支持「双击 HTML 直接打开」（file:// 协议），此时 fetch 本地 JSON 会被
 *   浏览器同源策略拦截，只能退回到脚本里再抄一份配置 —— 那就成了两份来源，
 *   必然会写歪。改成 .js 直接挂到 window 上，双击也能读到，来源只有一份。
 *
 * 新增一章怎么做：在这里加一条 { id, num, title, file }，
 *   侧边栏、上一章/下一章按钮会自动跟上。不要再改任何章节 HTML。
 *
 * 自检：node .workbuddy/nav-audit.js  （会核对每个章节文件是否都被登记）
 */
window.NAV_CONFIG = {
  "courseTitle": "体素世界的光影之旅",
  "courseSubtitle": "从零开始学 WGSL 与 WESL 着色器",
  "stages": [
    {
      "id": "intro",
      "label": "📖 开篇",
      "chapters": [
        {
          "id": "preface",
          "num": "前",
          "title": "前言：课程导览",
          "file": "preface.html"
        }
      ]
    },
    {
      "id": "basics",
      "label": "🟢 基础入门",
      "chapters": [
        {
          "id": "ch01",
          "num": "1",
          "title": "认识屏幕画布与坐标",
          "file": "chapter01.html"
        },
        {
          "id": "ch02",
          "num": "2",
          "title": "初识WGSL——绘制第一个彩色三角形",
          "file": "chapter02.html"
        },
        {
          "id": "ch03",
          "num": "3",
          "title": "WGSL基础语法——变量、向量与常量",
          "file": "chapter03.html"
        },
        {
          "id": "ch04",
          "num": "4",
          "title": "着色器家族三兄弟",
          "file": "chapter04.html"
        }
      ]
    },
    {
      "id": "3d",
      "label": "🔵 3D 基础",
      "chapters": [
        {
          "id": "ch05",
          "num": "5",
          "title": "从三角形到立方体",
          "file": "chapter05.html"
        },
        {
          "id": "ch06",
          "num": "6",
          "title": "摄像机与观察矩阵",
          "file": "chapter06.html"
        },
        {
          "id": "ch07",
          "num": "7",
          "title": "阶段巩固——彩色旋转立方体",
          "file": "chapter07.html"
        }
      ]
    },
    {
      "id": "tools",
      "label": "🟣 进阶工具",
      "chapters": [
        {
          "id": "ch08",
          "num": "8",
          "title": "WGSL的超集——WESL登场（可先跳过的支线）",
          "file": "chapter08.html"
        },
        {
          "id": "ch09",
          "num": "9",
          "title": "给方块穿衣服——纹理采样",
          "file": "chapter09.html"
        },
        {
          "id": "ch10",
          "num": "10",
          "title": "优化纹理切换——纹理图集",
          "file": "chapter10.html"
        }
      ]
    },
    {
      "id": "voxel",
      "label": "🟠 体素世界",
      "chapters": [
        {
          "id": "ch11",
          "num": "11",
          "title": "构建体素世界的数据地基",
          "file": "chapter11.html"
        },
        {
          "id": "ch12",
          "num": "12",
          "title": "并行生成世界——计算着色器",
          "file": "chapter12.html"
        },
        {
          "id": "ch13",
          "num": "13",
          "title": "组合世界——批量渲染",
          "file": "chapter13.html"
        },
        {
          "id": "ch14",
          "num": "14",
          "title": "极速绘制——实例化渲染",
          "file": "chapter14.html"
        },
        {
          "id": "ch14pro",
          "num": "14-pro",
          "title": "体素渲染进阶——隐藏面剔除与贪婪网格化",
          "file": "chapter14-pro.html"
        }
      ]
    },
    {
      "id": "lighting",
      "label": "🔴 光照与优化",
      "chapters": [
        {
          "id": "ch15",
          "num": "15",
          "title": "光与影的数学——法线与光照",
          "file": "chapter15.html"
        },
        {
          "id": "ch16",
          "num": "16",
          "title": "优化渲染成本（上）——Early-Z",
          "file": "chapter16.html"
        },
        {
          "id": "ch17",
          "num": "17",
          "title": "优化渲染成本（下）——Hi-Z",
          "file": "chapter17.html"
        }
      ]
    },
    {
      "id": "final",
      "label": "⚪ 终极实战",
      "chapters": [
        {
          "id": "ch18",
          "num": "18",
          "title": "终极实战——康威生命游戏",
          "file": "chapter18.html"
        },
        {
          "id": "ch19",
          "num": "19",
          "title": "终极实战——门格海绵",
          "file": "chapter19.html"
        },
        {
          "id": "ch19pro",
          "num": "19-pro",
          "title": "SVO与门格海绵——稀疏体素八叉树实战",
          "file": "chapter19-pro.html"
        }
      ]
    },
    {
      "id": "shaders",
      "label": "🟡 WGSL着色器深入",
      "chapters": [
        {
          "id": "ch20",
          "num": "20",
          "title": "WGSL类型系统与语法进阶",
          "file": "chapter20.html"
        },
        {
          "id": "ch21",
          "num": "21",
          "title": "顶点着色器深入——属性与插值",
          "file": "chapter21.html"
        },
        {
          "id": "ch22",
          "num": "22",
          "title": "片元着色器深入——采样与混合",
          "file": "chapter22.html"
        },
        {
          "id": "ch22pro",
          "num": "22-pro",
          "title": "颜色管线——线性空间、sRGB与色调映射",
          "file": "chapter22-pro.html"
        },
        {
          "id": "ch23",
          "num": "23",
          "title": "计算着色器进阶——工作组与共享内存",
          "file": "chapter23.html"
        },
        {
          "id": "ch23pro",
          "num": "23-pro",
          "title": "计算着色器实战——图像后处理、双缓冲粒子与共享内存规约",
          "file": "chapter23-pro.html"
        },
        {
          "id": "ch24",
          "num": "24",
          "title": "缓冲区类型详解——uniform/storage/vertex",
          "file": "chapter24.html"
        },
        {
          "id": "ch25",
          "num": "25",
          "title": "着色器调试与性能分析",
          "file": "chapter25.html"
        },
        {
          "id": "ch25pro",
          "num": "25-pro",
          "title": "生产级 WebGPU 习惯——把 demo 变成项目",
          "file": "chapter25-pro.html"
        }
      ]
    },
    {
      "id": "wesl-eng",
      "label": "🩵 WESL工程主线",
      "chapters": [
        {
          "id": "chW1",
          "num": "W1",
          "title": "模块系统深潜——从拆文件到懂链接",
          "file": "chapterW1.html"
        },
        {
          "id": "chW2",
          "num": "W2",
          "title": "条件翻译进阶——@if / @elif / @else",
          "file": "chapterW2.html"
        },
        {
          "id": "chW3",
          "num": "W3",
          "title": "宿主注入——constants:: 与虚拟模块",
          "file": "chapterW3.html"
        },
        {
          "id": "chW4",
          "num": "W4",
          "title": "可见性与流水线接口——库作者的一课",
          "file": "chapterW4.html"
        },
        {
          "id": "chW5",
          "num": "W5",
          "title": "工程化落地——wesl.toml / ?static / @test",
          "file": "chapterW5.html"
        },
        {
          "id": "chW6",
          "num": "W6",
          "title": "综合实战——做一个 voxel_wgsl 包",
          "file": "chapterW6.html"
        },
        {
          "id": "chW7",
          "num": "W7",
          "title": "工程收官——把体素着色器接进真实工具链",
          "file": "chapterW7.html"
        }
      ]
    },
    {
      "id": "advanced-optimization",
      "label": "🟤 进阶优化技术",
      "chapters": [
        {
          "id": "ch26",
          "num": "26",
          "title": "LOD技术——用距离换性能",
          "file": "chapter26.html"
        },
        {
          "id": "ch27",
          "num": "27",
          "title": "视锥体剔除——不画看不见的东西",
          "file": "chapter27.html"
        },
        {
          "id": "ch28",
          "num": "28",
          "title": "GPU端剔除——让GPU自己决定",
          "file": "chapter28.html"
        },
        {
          "id": "ch29",
          "num": "29",
          "title": "纹理压缩与内存优化",
          "file": "chapter29.html"
        }
      ]
    },
    {
      "id": "advanced-graphics",
      "label": "🔮 图形学进阶（速览）",
      "chapters": [
        {
          "id": "ch30",
          "num": "30",
          "title": "图形学进阶知识全景（速览·路线图）",
          "file": "chapter30.html"
        }
      ]
    },
    {
      "id": "math",
      "label": "📐 数学专题详解",
      "chapters": [
        {
          "id": "chM1",
          "num": "M1",
          "title": "坐标系统与归一化——像素、NDC、UV 与深度值",
          "file": "chapterM1.html"
        },
        {
          "id": "chM2",
          "num": "M2",
          "title": "向量与模长——方向、长度与归一化",
          "file": "chapterM2.html"
        },
        {
          "id": "chM3",
          "num": "M3",
          "title": "点积——从\"对齐度\"到光照与剔除",
          "file": "chapterM3.html"
        },
        {
          "id": "chM4",
          "num": "M4",
          "title": "弧度与三角函数——角度的 GPU 语言",
          "file": "chapterM4.html"
        },
        {
          "id": "chM5",
          "num": "M5",
          "title": "矩阵与矩阵乘法——变换的打包盒",
          "file": "chapterM5.html"
        },
        {
          "id": "chM6",
          "num": "M6",
          "title": "齐次坐标与透视投影——w 分量的秘密",
          "file": "chapterM6.html"
        },
        {
          "id": "chM7",
          "num": "M7",
          "title": "插值——求\"中间值\"的数学",
          "file": "chapterM7.html"
        },
        {
          "id": "chM8",
          "num": "M8",
          "title": "索引公式与整数运算——三维世界的一维门牌号",
          "file": "chapterM8.html"
        }
      ]
    },
    {
      "id": "appendix",
      "label": "🧰 附录与速查",
      "chapters": [
        {
          "id": "paths",
          "num": "路",
          "title": "学习路径与前置知识自测",
          "file": "learning-paths.html"
        },
        {
          "id": "kmap",
          "num": "图",
          "title": "知识地图 · 概念依赖与复用",
          "file": "knowledge-map.html"
        },
        {
          "id": "spine",
          "num": "线",
          "title": "项目串线 · 从零搭一个体素小游戏",
          "file": "project-spine.html"
        },
        {
          "id": "cookbook",
          "num": "错",
          "title": "错误手册 · Debug Cookbook",
          "file": "debug-cookbook.html"
        },
        {
          "id": "cheatsheet",
          "num": "查",
          "title": "速查卡 · WGSL / WebGPU 备忘",
          "file": "cheat-sheet.html"
        },
        {
          "id": "glossary",
          "num": "词",
          "title": "术语表 · Glossary",
          "file": "glossary.html"
        }
      ]
    }
  ]
};
