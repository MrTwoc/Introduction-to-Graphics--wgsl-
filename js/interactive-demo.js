/**
 * 体素世界的光影之旅 - 互动演示增强框架
 * 提供参数面板、调试面板、控制面板等可复用组件
 * 仅支持桌面端浏览器
 */
(function() {
  'use strict';

  // ===== 参数面板 =====

  /**
   * 创建参数调节面板
   * @param {HTMLElement} container - 挂载容器
   * @param {Array} params - 参数定义数组
   * @param {Function} onChange - 参数变化回调 (key, value) => void
   * @returns {Object} 参数面板实例，含 getValues() / setValue(key, val)
   *
   * params 格式示例:
   * [
   *   { key: 'lightX', label: 'X', type: 'range', min: -1, max: 1, step: 0.1, value: 0.5 },
   *   { key: 'color', label: '颜色', type: 'color', value: '#ff6600' },
   *   { key: 'sampler', label: '采样模式', type: 'select', options: [
   *       { value: 'nearest', text: '最近邻' },
   *       { value: 'linear', text: '线性插值' }
   *   ], value: 'nearest' },
   *   { key: 'showGrid', label: '显示网格', type: 'checkbox', value: false },
   *   { key: 'count', label: '数量', type: 'number', min: 1, max: 1000, step: 1, value: 100 },
   * ]
   */
  function ParamPanel(container, params, onChange) {
    this._values = {};
    this._elements = {};
    this._onChange = onChange || function() {};

    var panel = document.createElement('div');
    panel.className = 'param-panel';

    for (var i = 0; i < params.length; i++) {
      var p = params[i];
      this._values[p.key] = p.value;
      var group = this._createGroup(p);
      panel.appendChild(group);
    }

    container.appendChild(panel);
    this._panel = panel;
  }

  ParamPanel.prototype._createGroup = function(p) {
    var self = this;
    var group = document.createElement('div');
    group.className = 'param-group';

    var label = document.createElement('label');
    label.textContent = p.label || p.key;
    group.appendChild(label);

    switch (p.type) {
      case 'range':
        var row = document.createElement('div');
        row.className = 'param-row';

        var input = document.createElement('input');
        input.type = 'range';
        input.min = p.min !== undefined ? p.min : 0;
        input.max = p.max !== undefined ? p.max : 1;
        input.step = p.step !== undefined ? p.step : 0.01;
        input.value = p.value;

        var valSpan = document.createElement('span');
        valSpan.className = 'param-value';
        valSpan.textContent = Number(p.value).toFixed(p.step && p.step < 1 ? 1 : 0);

        input.addEventListener('input', function() {
          var v = parseFloat(input.value);
          self._values[p.key] = v;
          valSpan.textContent = v.toFixed(p.step && p.step < 1 ? 1 : 0);
          self._onChange(p.key, v);
        });

        row.appendChild(input);
        row.appendChild(valSpan);
        group.appendChild(row);
        this._elements[p.key] = { input: input, display: valSpan };
        break;

      case 'color':
        var colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.value = p.value || '#ff6600';

        colorInput.addEventListener('input', function() {
          self._values[p.key] = colorInput.value;
          self._onChange(p.key, colorInput.value);
        });

        group.appendChild(colorInput);
        this._elements[p.key] = { input: colorInput };
        break;

      case 'select':
        var select = document.createElement('select');
        var opts = p.options || [];
        for (var i = 0; i < opts.length; i++) {
          var opt = document.createElement('option');
          opt.value = opts[i].value;
          opt.textContent = opts[i].text || opts[i].value;
          if (opts[i].value === p.value) opt.selected = true;
          select.appendChild(opt);
        }

        select.addEventListener('change', function() {
          self._values[p.key] = select.value;
          self._onChange(p.key, select.value);
        });

        group.appendChild(select);
        this._elements[p.key] = { input: select };
        break;

      case 'checkbox':
        var checkRow = document.createElement('div');
        checkRow.className = 'param-row';

        var checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = !!p.value;

        checkbox.addEventListener('change', function() {
          self._values[p.key] = checkbox.checked;
          self._onChange(p.key, checkbox.checked);
        });

        checkRow.appendChild(checkbox);
        group.appendChild(checkRow);
        this._elements[p.key] = { input: checkbox };
        break;

      case 'number':
        var numInput = document.createElement('input');
        numInput.type = 'number';
        if (p.min !== undefined) numInput.min = p.min;
        if (p.max !== undefined) numInput.max = p.max;
        if (p.step !== undefined) numInput.step = p.step;
        numInput.value = p.value;

        numInput.addEventListener('change', function() {
          var v = parseFloat(numInput.value);
          self._values[p.key] = v;
          self._onChange(p.key, v);
        });

        group.appendChild(numInput);
        this._elements[p.key] = { input: numInput };
        break;
    }

    return group;
  };

  ParamPanel.prototype.getValues = function() {
    return Object.assign({}, this._values);
  };

  ParamPanel.prototype.getValue = function(key) {
    return this._values[key];
  };

  ParamPanel.prototype.setValue = function(key, val) {
    this._values[key] = val;
    var el = this._elements[key];
    if (el && el.input) {
      el.input.value = val;
      if (el.display) {
        el.display.textContent = typeof val === 'number'
          ? val.toFixed(1) : val;
      }
    }
  };


  // ===== 调试面板 =====

  /**
   * 创建可视化调试面板
   * @param {HTMLElement} container - 挂载容器
   * @param {Object} options - 配置项
   * @returns {Object} 调试面板实例，含 update(key, value, level) / clear()
   *
   * options 示例:
   * { title: '着色器变量', rows: [
   *   { key: 'fps', label: '帧率' },
   *   { key: 'normal', label: '法线' },
   * ]}
   */
  function DebugPanel(container, options) {
    options = options || {};
    this._rows = {};

    var panel = document.createElement('div');
    panel.className = 'debug-panel';

    if (options.title) {
      var h4 = document.createElement('h4');
      h4.textContent = options.title;
      panel.appendChild(h4);
    }

    var rows = options.rows || [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var row = document.createElement('div');
      row.className = 'debug-row';

      var lbl = document.createElement('span');
      lbl.className = 'debug-label';
      lbl.textContent = r.label || r.key;

      var val = document.createElement('span');
      val.className = 'debug-value';
      val.textContent = r.defaultValue || '—';

      row.appendChild(lbl);
      row.appendChild(val);
      panel.appendChild(row);

      this._rows[r.key] = val;
    }

    container.appendChild(panel);
    this._panel = panel;
  }

  /**
   * 更新某个调试项
   * @param {string} key
   * @param {string|number} value
   * @param {string} [level] - 'normal' | 'warn' | 'error'
   */
  DebugPanel.prototype.update = function(key, value, level) {
    var el = this._rows[key];
    if (!el) return;
    var str = typeof value === 'number' ? value.toFixed(2) : String(value);
    el.textContent = str;
    el.className = 'debug-value';
    if (level && level !== 'normal') {
      el.classList.add(level);
    }
  };

  DebugPanel.prototype.clear = function() {
    var keys = Object.keys(this._rows);
    for (var i = 0; i < keys.length; i++) {
      this._rows[keys[i]].textContent = '—';
      this._rows[keys[i]].className = 'debug-value';
    }
  };

  /**
   * 动态添加调试行
   */
  DebugPanel.prototype.addRow = function(key, label, defaultValue) {
    var row = document.createElement('div');
    row.className = 'debug-row';

    var lbl = document.createElement('span');
    lbl.className = 'debug-label';
    lbl.textContent = label || key;

    var val = document.createElement('span');
    val.className = 'debug-value';
    val.textContent = defaultValue || '—';

    row.appendChild(lbl);
    row.appendChild(val);
    this._panel.appendChild(row);
    this._rows[key] = val;
  };


  // ===== 控制面板 =====

  /**
   * 创建步骤控制面板
   * @param {HTMLElement} container - 挂载容器
   * @param {Object} handlers - 回调函数 { onPlay, onPause, onStep, onReset, onSpeedChange }
   * @returns {Object} 控制面板实例
   */
  function ControlPanel(container, handlers) {
    handlers = handlers || {};
    this._isPlaying = false;

    var panel = document.createElement('div');
    panel.className = 'ctrl-panel';

    // 重置按钮
    var resetBtn = document.createElement('button');
    resetBtn.className = 'ctrl-btn';
    resetBtn.textContent = '↺ 重置';
    resetBtn.addEventListener('click', function() {
      if (handlers.onReset) handlers.onReset();
    });

    // 单步按钮
    var stepBtn = document.createElement('button');
    stepBtn.className = 'ctrl-btn';
    stepBtn.textContent = '⏭ 单步';
    stepBtn.addEventListener('click', function() {
      if (handlers.onStep) handlers.onStep();
    });

    // 播放/暂停按钮
    var playBtn = document.createElement('button');
    playBtn.className = 'ctrl-btn';
    playBtn.textContent = '⏵ 播放';
    var self = this;
    playBtn.addEventListener('click', function() {
      self._isPlaying = !self._isPlaying;
      playBtn.textContent = self._isPlaying ? '⏸ 暂停' : '⏵ 播放';
      playBtn.classList.toggle('active', self._isPlaying);
      if (self._isPlaying && handlers.onPlay) handlers.onPlay();
      if (!self._isPlaying && handlers.onPause) handlers.onPause();
    });

    // 分隔线
    var divider = document.createElement('div');
    divider.className = 'ctrl-divider';

    // 速度控制
    var speedWrap = document.createElement('div');
    speedWrap.className = 'ctrl-speed';
    var speedLabel = document.createElement('span');
    speedLabel.textContent = '1.0x';
    var speedInput = document.createElement('input');
    speedInput.type = 'range';
    speedInput.min = '0.1';
    speedInput.max = '3';
    speedInput.step = '0.1';
    speedInput.value = '1';
    speedInput.addEventListener('input', function() {
      var v = parseFloat(speedInput.value);
      speedLabel.textContent = v.toFixed(1) + 'x';
      if (handlers.onSpeedChange) handlers.onSpeedChange(v);
    });
    speedWrap.appendChild(speedInput);
    speedWrap.appendChild(speedLabel);

    // 进度条
    var progress = document.createElement('div');
    progress.className = 'ctrl-progress';
    var progressBar = document.createElement('div');
    progressBar.className = 'ctrl-progress-bar';
    progress.appendChild(progressBar);

    panel.appendChild(resetBtn);
    panel.appendChild(stepBtn);
    panel.appendChild(playBtn);
    panel.appendChild(divider);
    panel.appendChild(progress);
    panel.appendChild(speedWrap);

    container.appendChild(panel);

    this._playBtn = playBtn;
    this._progressBar = progressBar;
  }

  ControlPanel.prototype.setProgress = function(pct) {
    this._progressBar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  };

  ControlPanel.prototype.isPlaying = function() {
    return this._isPlaying;
  };

  ControlPanel.prototype.setPlaying = function(v) {
    this._isPlaying = v;
    this._playBtn.textContent = v ? '⏸ 暂停' : '⏵ 播放';
    this._playBtn.classList.toggle('active', v);
  };


  // ===== 性能监控 =====

  /**
   * 创建简易帧率监控
   * @returns {Object} 含 beginFrame() / endFrame() / getFPS() / getFrameTime()
   */
  function PerfMonitor() {
    this._frameTime = 0;
    this._fps = 0;
    this._frames = 0;
    this._lastTime = 0;
    this._start = 0;
  }

  PerfMonitor.prototype.beginFrame = function() {
    this._start = performance.now();
  };

  PerfMonitor.prototype.endFrame = function() {
    this._frameTime = performance.now() - this._start;
    this._frames++;
    var now = performance.now();
    if (now - this._lastTime >= 1000) {
      this._fps = this._frames;
      this._frames = 0;
      this._lastTime = now;
    }
  };

  PerfMonitor.prototype.getFPS = function() { return this._fps; };
  PerfMonitor.prototype.getFrameTime = function() { return this._frameTime; };


  // ===== 导出 =====

  window.InteractiveDemo = {
    ParamPanel: ParamPanel,
    DebugPanel: DebugPanel,
    ControlPanel: ControlPanel,
    PerfMonitor: PerfMonitor
  };

})();
