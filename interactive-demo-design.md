# 增强互动演示设计方案

## 一、设计目标

为《体素世界的光影之旅》课程增强互动演示功能，提供：
- **参数调节**：实时调整着色器参数
- **可视化调试**：显示中间计算结果
- **步骤控制**：支持单步执行、暂停、重放
- **对比展示**：同时展示不同参数下的效果

**注意**：本课程仅在桌面端使用，不需要移动端和平板端适配。

## 二、核心功能模块

### 2.1 参数调节面板

#### 功能特性：
- 滑块控件（Slider）
- 颜色选择器（Color Picker）
- 数值输入框（Number Input）
- 下拉选择框（Dropdown）
- 复选框（Checkbox）
- 实时预览

#### UI设计：
```html
<div class="param-panel">
  <div class="param-group">
    <label>光照方向</label>
    <div class="param-row">
      <span>X:</span>
      <input type="range" min="-1" max="1" step="0.1" value="0.5">
      <span class="param-value">0.5</span>
    </div>
    <div class="param-row">
      <span>Y:</span>
      <input type="range" min="-1" max="1" step="0.1" value="0.5">
      <span class="param-value">0.5</span>
    </div>
    <div class="param-row">
      <span>Z:</span>
      <input type="range" min="-1" max="1" step="0.1" value="0.5">
      <span class="param-value">0.5</span>
    </div>
  </div>
  
  <div class="param-group">
    <label>颜色</label>
    <input type="color" value="#ff6600">
  </div>
  
  <div class="param-group">
    <label>采样模式</label>
    <select>
      <option value="nearest">最近邻（像素风）</option>
      <option value="linear">线性插值（平滑）</option>
    </select>
  </div>
</div>
```

### 2.2 可视化调试面板

#### 功能特性：
- 显示着色器变量值
- 显示中间计算结果
- 显示性能指标
- 错误提示和警告

#### 实现方式：
```javascript
// 在着色器中添加调试输出
@fragment
fn fs_main(input: VSOutput) -> @location(0) vec4f {
    // 计算法线
    let normal = normalize(input.normal);
    
    // 计算光照
    let lightDir = normalize(lightDirection);
    let NdotL = max(dot(normal, lightDir), 0.0);
    
    // 调试输出（通过uniform传递到CPU）
    debugOutput.normal = normal;
    debugOutput.NdotL = NdotL;
    debugOutput.uv = input.uv;
    
    return vec4f(NdotL * color, 1.0);
}
```

### 2.3 步骤控制面板

#### 功能特性：
- 播放/暂停按钮
- 单步执行按钮
- 重置按钮
- 速度控制滑块
- 进度条

#### UI设计：
```html
<div class="step-control">
  <button class="ctrl-btn" id="resetBtn">⟲ 重置</button>
  <button class="ctrl-btn" id="stepBtn">▶ 单步</button>
  <button class="ctrl-btn" id="playBtn">⏵ 播放</button>
  <div class="speed-control">
    <span>速度:</span>
    <input type="range" min="0.1" max="3" step="0.1" value="1">
    <span class="speed-value">1.0x</span>
  </div>
  <div class="progress-bar">
    <div class="progress-fill"></div>
  </div>
</div>
```

### 2.4 对比展示面板

#### 功能特性：
- 分屏对比
- 滑动对比
- 参数对比表
- 差异高亮

#### 实现方式：
```html
<div class="comparison-panel">
  <div class="compare-left">
    <h4>原始效果</h4>
    <canvas id="canvasOriginal"></canvas>
    <div class="param-display">
      <p>光照强度: 1.0</p>
      <p>颜色: #ff6600</p>
    </div>
  </div>
  
  <div class="compare-right">
    <h4>修改后效果</h4>
    <canvas id="canvasModified"></canvas>
    <div class="param-display">
      <p>光照强度: 0.5</p>
      <p>颜色: #0066ff</p>
    </div>
  </div>
  
  <div class="compare-slider">
    <input type="range" min="0" max="100" value="50">
  </div>
</div>
```

## 三、WGSL着色器增强

### 3.1 实时参数传递

#### Uniform缓冲区设计：
```wgsl
struct Uniforms {
  // 变换矩阵
  mvp: mat4x4<f32>,
  model: mat4x4<f32>,
  
  // 光照参数
  lightDirection: vec3<f32>,
  lightColor: vec3<f32>,
  ambientColor: vec3<f32>,
  
  // 材质参数
  baseColor: vec3<f32>,
  metallic: f32,
  roughness: f32,
  
  // 调试参数
  debugMode: u32,
  showNormals: u32,
  showUVs: u32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;
```

### 3.2 调试可视化模式

#### 多种可视化模式：
```wgsl
@fragment
fn fs_main(input: VSOutput) -> @location(0) vec4f {
    let normal = normalize(input.normal);
    let uv = input.uv;
    
    // 根据调试模式选择输出
    switch (uniforms.debugMode) {
        case 0u: { // 正常渲染
            return calculateLighting(normal, uv);
        }
        case 1u: { // 法线可视化
            return vec4f(normal * 0.5 + 0.5, 1.0);
        }
        case 2u: { // UV坐标可视化
            return vec4f(uv, 0.0, 1.0);
        }
        case 3u: { // 深度可视化
            let depth = input.position.z / input.position.w;
            return vec4f(depth, depth, depth, 1.0);
        }
        case 4u: { // 光照强度可视化
            let lightDir = normalize(uniforms.lightDirection);
            let NdotL = max(dot(normal, lightDir), 0.0);
            return vec4f(NdotL, NdotL, NdotL, 1.0);
        }
        default: {
            return vec4f(1.0, 0.0, 1.0, 1.0); // 错误颜色
        }
    }
}
```

### 3.3 性能监控

#### GPU性能指标：
```javascript
class PerformanceMonitor {
  constructor() {
    this.frameTime = 0;
    this.drawCalls = 0;
    this.vertices = 0;
    this.fragments = 0;
  }
  
  beginFrame() {
    this.startTime = performance.now();
    this.drawCalls = 0;
    this.vertices = 0;
    this.fragments = 0;
  }
  
  endFrame() {
    this.frameTime = performance.now() - this.startTime;
    this.updateDisplay();
  }
  
  updateDisplay() {
    document.getElementById('fps').textContent = 
      Math.round(1000 / this.frameTime);
    document.getElementById('frameTime').textContent = 
      this.frameTime.toFixed(2) + 'ms';
    document.getElementById('drawCalls').textContent = 
      this.drawCalls;
  }
}
```

## 四、章节特定增强

### 4.1 第9章：纹理采样

#### 增强功能：
- 实时切换nearest/linear采样
- 显示UV坐标网格
- 纹理放大/缩小预览
- 纹理图集可视化

#### 实现代码：
```javascript
// 纹理采样演示增强
class TextureSamplingDemo {
  constructor(canvas) {
    this.canvas = canvas;
    this.device = null;
    this.samplerMode = 'nearest';
    this.showUVGrid = false;
    this.zoomLevel = 1;
  }
  
  async init() {
    // 初始化WebGPU
    this.device = await this.initWebGPU();
    
    // 创建参数面板
    this.createParamPanel();
    
    // 开始渲染循环
    this.render();
  }
  
  createParamPanel() {
    const panel = document.createElement('div');
    panel.className = 'param-panel';
    panel.innerHTML = `
      <div class="param-group">
        <label>采样模式</label>
        <select id="samplerMode">
          <option value="nearest">最近邻（像素风）</option>
          <option value="linear">线性插值（平滑）</option>
        </select>
      </div>
      
      <div class="param-group">
        <label>
          <input type="checkbox" id="showUVGrid">
          显示UV网格
        </label>
      </div>
      
      <div class="param-group">
        <label>缩放级别</label>
        <input type="range" id="zoomLevel" 
               min="1" max="10" value="1">
        <span class="param-value">1x</span>
      </div>
    `;
    
    this.canvas.parentNode.insertBefore(panel, this.canvas);
  }
}
```

### 4.2 第15章：光照模型

#### 增强功能：
- 实时调整光照方向
- 切换不同光照模型
- 显示法线贴图
- 环境光遮蔽可视化

### 4.3 第20-25章：WGSL着色器深入

#### 增强功能：
- 着色器代码编辑器
- 实时编译和预览
- 错误提示和高亮
- 性能分析工具

## 五、技术实现

### 5.1 架构设计

```javascript
class InteractiveDemo {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.device = null;
    this.pipeline = null;
    this.uniformBuffer = null;
    this.params = {};
    this.debugMode = 0;
  }
  
  async init() {
    // 1. 初始化WebGPU
    await this.initWebGPU();
    
    // 2. 创建着色器模块
    this.createShaderModules();
    
    // 3. 创建渲染管线
    this.createRenderPipeline();
    
    // 4. 创建Uniform缓冲区
    this.createUniformBuffer();
    
    // 5. 创建参数面板
    this.createParamPanel();
    
    // 6. 创建调试面板
    this.createDebugPanel();
    
    // 7. 开始渲染循环
    this.render();
  }
  
  updateUniforms() {
    // 更新Uniform缓冲区
    this.device.queue.writeBuffer(
      this.uniformBuffer, 0, 
      this.getUniformData()
    );
  }
  
  render() {
    // 渲染一帧
    const commandEncoder = this.device.createCommandEncoder();
    const passEncoder = commandEncoder.beginRenderPass(this.renderPassDescriptor);
    
    passEncoder.setPipeline(this.pipeline);
    passEncoder.setBindGroup(0, this.bindGroup);
    passEncoder.draw(36); // 立方体
    
    passEncoder.end();
    this.device.queue.submit([commandEncoder.finish()]);
    
    // 更新性能监控
    this.performanceMonitor.endFrame();
    
    // 请求下一帧
    requestAnimationFrame(() => this.render());
  }
}
```

### 5.2 WGSL着色器模板

```wgsl
// 通用Uniform结构
struct Uniforms {
  mvp: mat4x4<f32>,
  model: mat4x4<f32>,
  view: mat4x4<f32>,
  projection: mat4x4<f32>,
  
  lightDirection: vec3<f32>,
  lightColor: vec3<f32>,
  ambientColor: vec3<f32>,
  
  baseColor: vec3<f32>,
  metallic: f32,
  roughness: f32,
  
  time: f32,
  debugMode: u32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

// 顶点着色器
struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) uv: vec2<f32>,
  @location(2) worldPos: vec3<f32>,
};

@vertex
fn vs_main(
  @location(0) position: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) uv: vec2<f32>
) -> VSOutput {
  var output: VSOutput;
  let worldPos = (uniforms.model * vec4<f32>(position, 1.0)).xyz;
  output.position = uniforms.mvp * vec4<f32>(position, 1.0);
  output.normal = (uniforms.model * vec4<f32>(normal, 0.0)).xyz;
  output.uv = uv;
  output.worldPos = worldPos;
  return output;
}

// 片元着色器
@fragment
fn fs_main(input: VSOutput) -> @location(0) vec4<f32> {
  let normal = normalize(input.normal);
  let lightDir = normalize(uniforms.lightDirection);
  
  // 根据调试模式选择输出
  if (uniforms.debugMode == 0u) {
    // 正常光照计算
    let NdotL = max(dot(normal, lightDir), 0.0);
    let diffuse = NdotL * uniforms.lightColor;
    let ambient = uniforms.ambientColor;
    return vec4<f32>((ambient + diffuse) * uniforms.baseColor, 1.0);
  } else if (uniforms.debugMode == 1u) {
    // 法线可视化
    return vec4<f32>(normal * 0.5 + 0.5, 1.0);
  } else if (uniforms.debugMode == 2u) {
    // UV坐标可视化
    return vec4<f32>(input.uv, 0.0, 1.0);
  } else if (uniforms.debugMode == 3u) {
    // 深度可视化
    let depth = input.position.z / input.position.w;
    return vec4<f32>(depth, depth, depth, 1.0);
  } else {
    // 错误模式
    return vec4<f32>(1.0, 0.0, 1.0, 1.0);
  }
}
```

## 六、UI组件库

### 6.1 参数面板组件

```css
.param-panel {
  background: #18181b;
  border: 1px solid #27272a;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.param-group {
  margin-bottom: 12px;
}

.param-group label {
  display: block;
  color: #a1a1aa;
  font-size: 12px;
  margin-bottom: 6px;
}

.param-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.param-row span {
  color: #71717a;
  font-size: 12px;
  min-width: 20px;
}

.param-value {
  color: #93c5fd;
  font-family: monospace;
  font-size: 12px;
  min-width: 40px;
}

input[type="range"] {
  flex: 1;
  height: 4px;
  background: #27272a;
  border-radius: 2px;
  outline: none;
}

input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  background: #3b82f6;
  border-radius: 50%;
  cursor: pointer;
}

select, input[type="number"] {
  background: #09090b;
  border: 1px solid #27272a;
  border-radius: 6px;
  padding: 6px 10px;
  color: #d4d4d8;
  font-size: 13px;
  width: 100%;
}

input[type="color"] {
  width: 40px;
  height: 30px;
  border: 1px solid #27272a;
  border-radius: 6px;
  cursor: pointer;
}
```

### 6.2 调试面板组件

```css
.debug-panel {
  background: #0f0f11;
  border: 1px solid #27272a;
  border-radius: 12px;
  padding: 16px;
  font-family: monospace;
  font-size: 12px;
}

.debug-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  border-bottom: 1px solid #1e1e22;
}

.debug-label {
  color: #71717a;
}

.debug-value {
  color: #4ade80;
}

.debug-value.warning {
  color: #eab308;
}

.debug-value.error {
  color: #f87171;
}
```

### 6.3 控制面板组件

```css
.control-panel {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #18181b;
  border: 1px solid #27272a;
  border-radius: 12px;
  margin-top: 12px;
}

.ctrl-btn {
  background: #27272a;
  border: 1px solid #3f3f46;
  border-radius: 8px;
  padding: 8px 16px;
  color: #d4d4d8;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.ctrl-btn:hover {
  background: #3f3f46;
  border-color: #52525b;
}

.ctrl-btn.active {
  background: #3b82f6;
  border-color: #60a5fa;
  color: white;
}

.speed-control {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.speed-control span {
  color: #71717a;
  font-size: 12px;
}

.progress-bar {
  flex: 1;
  height: 4px;
  background: #27272a;
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #8b5cf6);
  width: 0%;
  transition: width 0.1s;
}
```

## 七、实施计划

### 7.1 第一阶段：基础框架（1周）
1. 创建桌面端布局优化系统（仅桌面端，不需要移动端适配）
2. 实现参数面板组件
3. 实现调试面板组件
4. 实现控制面板组件

### 7.2 第二阶段：核心功能（2周）
1. 实现实时参数传递
2. 实现可视化调试模式
3. 实现步骤控制功能
4. 实现性能监控

### 7.3 第三阶段：章节集成（2周）
1. 第9章：纹理采样增强
2. 第15章：光照模型增强
3. 第20-25章：着色器编辑器
4. 测试和优化（仅桌面端，不需要移动端和平板端测试）

### 7.4 第四阶段：高级功能（1周）
1. 实现对比展示
2. 实现代码编辑器
3. 实现导出功能
4. 文档和教程

**注意**：所有实施计划仅针对桌面端，不需要考虑移动端和平板端。

## 八、预期效果

### 8.1 学习体验提升
- **理解深度**：通过可视化调试，深入理解着色器工作原理
- **实践能力**：通过参数调节，快速验证理论知识
- **调试技能**：通过步骤控制，学习着色器调试方法

### 8.2 教学效果提升
- **互动性**：从被动观看变为主动探索
- **趣味性**：游戏化的参数调节体验
- **效率**：实时反馈加速学习曲线

### 8.3 技术指标
- **响应时间**：参数调节 < 16ms（60fps）
- **兼容性**：支持Chrome 113+、Edge 113+
- **性能**：复杂场景保持30fps以上
- **适用场景**：仅桌面端使用，不需要移动端和平板端适配