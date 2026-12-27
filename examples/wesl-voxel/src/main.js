// 宿主侧：把 main.wesl 交给 wesl-plugin 打包成 ?link 模块，再在运行时链接。
// ?link = 运行期链接：开关来自页面上的复选框（W5 的两种链接时机）。
import { link } from "wesl";
import mainShader from "../shaders/main.wesl?link";
import "./style.css";

const canvas = document.querySelector("#gpu");
const status = document.querySelector("#status");
const quality = document.querySelector("#quality");

async function start() {
  if (!navigator.gpu) {
    status.textContent = "这个浏览器不支持 WebGPU（请用新版 Chrome / Edge）。";
    return;
  }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) {
    status.textContent = "没有可用的 GPU adapter。";
    return;
  }
  const device = await adapter.requestDevice();
  const context = canvas.getContext("webgpu");
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "opaque" });

  async function draw() {
    // 运行期链接：
    //   conditions  → 决定 @if(HIGH_QUALITY) / @if(DEBUG) 这些链接期分支（W2）
    //   constants   → 注入 constants::NumSamples（W3，实验性特性）
    const linked = await link({
      ...mainShader,
      conditions: { HIGH_QUALITY: quality.checked },
      constants: { NumSamples: 8 },
    });

    const module = device.createShaderModule({ code: linked.dest });
    const info = await module.getCompilationInfo();
    const errors = info.messages.filter(m => m.type === "error");
    if (errors.length) {
      status.textContent = "着色器编译失败：" + errors[0].message;
      return;
    }

    const pipeline = device.createRenderPipeline({
      layout: "auto",
      vertex: { module, entryPoint: "vs" },
      fragment: { module, entryPoint: "fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    });

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: context.getCurrentTexture().createView(),
        clearValue: { r: 0.05, g: 0.07, b: 0.12, a: 1 },
        loadOp: "clear",
        storeOp: "store",
      }],
    });
    pass.setPipeline(pipeline);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
    status.textContent = quality.checked ? "HIGH_QUALITY = true" : "HIGH_QUALITY = false";
  }

  quality.addEventListener("change", draw);
  draw();
}

start().catch(err => {
  status.textContent = String(err);
  console.error(err);
});
