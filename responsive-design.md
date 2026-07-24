# 桌面端布局优化设计方案

> **适用范围**：本课程仅在桌面端使用，不需要移动端和平板端适配。

## 一、设计目标

为《体素世界的光影之旅》课程优化桌面端布局，专注于：
- **桌面端**（> 1200px）：桌面显示器
- **大屏桌面**（> 1600px）：宽屏显示器

**适用范围**：本课程仅在桌面端使用，不需要移动端和平板端适配。

## 二、断点设计

```css
/* 桌面端 */
@media (min-width: 1201px) { ... }

/* 大屏桌面 */
@media (min-width: 1601px) { ... }
```

**注意**：仅使用桌面端断点，不需要移动端和平板端断点。

## 三、关键组件优化策略

### 3.1 侧边栏导航

**桌面端**：
- 固定左侧，宽度 260px
- 始终显示
- 支持折叠/展开

**大屏桌面**：
- 固定左侧，宽度 300px
- 始终显示
- 支持折叠/展开

### 3.2 主内容区

**桌面端**：
- `margin-left: 280px`
- `max-width: 860px`
- 居中显示

**大屏桌面**：
- `margin-left: 320px`
- `max-width: 1000px`
- 居中显示

### 3.3 Canvas 演示区

**桌面端**：
- 固定宽度 500px
- 居中显示
- 高分辨率支持

**大屏桌面**：
- 固定宽度 600px
- 居中显示
- 高分辨率支持

### 3.4 代码块

**桌面端**：
- 固定字体大小 14.5px
- 水平滚动
- 语法高亮

**大屏桌面**：
- 固定字体大小 15px
- 水平滚动
- 语法高亮

### 3.5 表格

**桌面端**：
- 正常表格布局
- 固定列宽

**大屏桌面**：
- 正常表格布局
- 更大的列宽

**注意**：以上优化策略仅针对桌面端，不需要考虑移动端和平板端。

## 四、交互优化

### 4.1 鼠标交互
- 悬停效果
- 点击反馈
- 滚动优化

### 4.2 键盘导航
- Tab 键切换焦点
- 快捷键支持
- 焦点样式

**注意**：交互优化仅针对桌面端，不需要考虑触摸交互。

## 五、性能优化

### 5.1 渲染优化
- 减少重绘重排
- 优化动画性能
- 使用 CSS 硬件加速

### 5.2 资源优化
- 图片懒加载
- 代码分割
- 缓存策略

**注意**：性能优化仅针对桌面端，不需要考虑移动端性能。

## 六、可访问性

### 6.1 字体大小
- 最小字体：14px
- 支持系统字体缩放
- 高对比度模式

### 6.2 颜色对比
- 确保足够的对比度
- 支持高对比度模式
- 色盲友好

### 6.3 焦点管理
- 清晰的焦点样式
- 合理的 Tab 顺序
- 焦点陷阱

**注意**：可访问性优化仅针对桌面端，不需要考虑移动端可访问性。

## 七、实现步骤

1. **优化侧边栏导航**
2. **调整主内容区布局**
3. **优化 Canvas 演示区**
4. **优化代码块显示**
5. **添加键盘导航**
6. **测试不同分辨率**

## 八、测试分辨率

- 笔记本 (1366px × 768px)
- 桌面 (1920px × 1080px)
- 大屏 (2560px × 1440px)
- 超宽屏 (3440px × 1440px)

**注意**：不需要测试移动端和平板端分辨率。

## 九、代码示例

### 9.1 侧边栏优化

```css
/* 桌面端侧边栏 */
.sidebar-nav {
  position: fixed;
  top: 0;
  left: 0;
  width: 260px;
  height: 100vh;
  background: #0c0c0e;
  border-right: 1px solid #1e1e22;
  overflow-y: auto;
  z-index: 50;
  transition: width 0.3s ease;
}

/* 侧边栏折叠状态 */
.sidebar-nav.collapsed {
  width: 60px;
}

/* 大屏桌面 */
@media (min-width: 1601px) {
  .sidebar-nav {
    width: 300px;
  }
  
  .container {
    margin-left: 320px;
    max-width: 1000px;
  }
}
```

### 9.2 主内容区优化

```css
.container {
  max-width: 860px;
  margin: 0 auto;
  padding: 0 24px 120px;
  margin-left: 280px;
}

/* 大屏桌面 */
@media (min-width: 1601px) {
  .container {
    max-width: 1000px;
    margin-left: 320px;
  }
}
```

### 9.3 Canvas 优化

```css
canvas {
  border: 1px solid #27272a;
  border-radius: 8px;
  display: block;
  margin: 16px auto;
  background: #09090b;
  width: 500px;
  height: 400px;
}

/* 大屏桌面 */
@media (min-width: 1601px) {
  canvas {
    width: 600px;
    height: 480px;
  }
}
```

### 9.4 代码块优化

```css
pre {
  background: #18181b;
  border: 1px solid #27272a;
  border-radius: 12px;
  padding: 24px;
  overflow-x: auto;
  margin: 24px 0;
  font-size: 14.5px;
  line-height: 1.75;
}

/* 大屏桌面 */
@media (min-width: 1601px) {
  pre {
    font-size: 15px;
    padding: 28px;
  }
}
```

### 9.5 键盘导航优化

```css
/* 焦点样式 */
*:focus {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

/* 跳过链接 */
.skip-link {
  position: absolute;
  top: -40px;
  left: 0;
  background: #3b82f6;
  color: white;
  padding: 8px;
  z-index: 100;
}

.skip-link:focus {
  top: 0;
}
```

**注意**：以上代码示例仅适用于桌面端，不需要移动端和平板端适配。

## 十、性能监控

### 10.1 渲染性能
- 监控帧率
- 检测重绘重排
- 优化动画

### 10.2 加载性能
- 监控加载时间
- 优化资源加载
- 使用缓存

**注意**：性能监控仅针对桌面端，不需要考虑移动端性能。

## 十一、测试清单

### 11.1 功能测试
- [ ] 侧边栏导航正常
- [ ] 章节切换正常
- [ ] Canvas 演示正常
- [ ] 代码高亮正常
- [ ] 快捷键正常

### 11.2 性能测试
- [ ] 页面加载 < 2秒
- [ ] 动画流畅 60fps
- [ ] 内存使用合理
- [ ] CPU 使用合理

### 11.3 可访问性测试
- [ ] 键盘导航正常
- [ ] 屏幕阅读器正常
- [ ] 高对比度正常
- [ ] 焦点样式清晰

**注意**：仅在桌面端测试，不需要移动端和平板端测试。