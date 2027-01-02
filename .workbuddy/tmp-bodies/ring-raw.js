
// ===== 互动演示：环形缓冲区槽位轮转（原理模拟） =====
(function () {
  var canvas = document.getElementById('ring-canvas');
  var ctx = canvas.getContext('2d');
  var info = document.getElementById('ring-info');
  var SLOTS = 3, SLOT_W = 150, X0 = 40, Y0 = 60;
  var frame = 0, paused = false;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var cpuWrite = frame % SLOTS;                 // CPU 本帧要写的槽位
    var gpuRead = Math.max(0, frame - 2) % SLOTS; // GPU 正在读的槽位（落后 2 帧）
    for (var i = 0; i < SLOTS; i++) {
      var x = X0 + i * SLOT_W;
      // 槽位底色
      ctx.fillStyle = '#161b22';
      ctx.fillRect(x, Y0, SLOT_W - 20, 90);
      ctx.strokeStyle = '#30363d';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, Y0, SLOT_W - 20, 90);
      ctx.fillStyle = '#8b949e';
      ctx.font = '14px monospace';
      ctx.fillText('槽位 ' + i, x + 14, Y0 + 24);
      // 状态徽章
      if (i === cpuWrite) {
        ctx.fillStyle = '#d29922';
        ctx.fillText('✍ CPU 正在写（帧 ' + frame + '）', x + 14, Y0 + 56);
      }
      if (i === gpuRead) {
        ctx.fillStyle = '#3fb950';
        ctx.fillText('👁 GPU 正在读（帧 ' + Math.max(0, frame - 2) + '）', x + 14, Y0 + 78);
      }
    }
    // 指针示意：两个箭头
    ctx.fillStyle = '#d29922';
    ctx.fillText('写指针', X0 + cpuWrite * SLOT_W + 48, Y0 - 12);
    ctx.fillStyle = '#3fb950';
    ctx.fillText('读指针', X0 + gpuRead * SLOT_W + 48, Y0 + 118);
    info.textContent = '帧 ' + frame + '：写→槽位 ' + cpuWrite + ' | 读→槽位 ' + gpuRead +
      (cpuWrite === gpuRead ? ' ⚠️ 相遇！' : '（错开 ✓）');
  }

  function tick() {
    if (!paused) { frame++; draw(); }
    requestAnimationFrame(tick);
  }
  document.getElementById('ring-pause').onclick = function () { paused = !paused; };
  draw();
  tick();
})();
