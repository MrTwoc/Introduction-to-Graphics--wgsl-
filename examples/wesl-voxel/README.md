# WESL 体素世界 —— 最小可运行工程

配套课程 **W7：WESL 综合落地——把体素着色器接进真实工具链**。

- `shaders/colors.wesl`：调色板常量（`package::colors`）
- `shaders/noise.wesl`：`hash21` 与地形高度（`package::noise`）
- `shaders/lighting.wesl`：光照；含 `@if(HIGH_QUALITY)` 变体与 `constants::NumSamples` 注入（`package::lighting`）
- `shaders/main.wesl`：根模块与入口点 `vs` / `fs`（`package::main`）
- `wesl.toml`：`edition = "2026_pre"`、`root`、`include`
- `vite.config.js`：`viteWesl()` 插件
- `src/main.js`：`import mainShader from "../shaders/main.wesl?link"`，运行期 `link({ ...mainShader, conditions, constants })`

## 运行

需要 Node 20+ 与支持 WebGPU 的浏览器（新版 Chrome / Edge）。

```bash
cd examples/wesl-voxel
npm install
npm run dev           # 打开终端里提示的地址，勾选/取消 HIGH_QUALITY 看画面变化
npm run build         # 产物在 dist/
npm run preview
npm run link-preview  # 不开浏览器，直接对比两种变体的链接产物（写到 dist-linked/）
```

如果已经在仓库根目录执行过 `npm install`，也可以直接在根目录：

```bash
npm run example:dev
npm run example:build
```

`link-preview` 的实测输出（`wesl@0.7.31`）：

```
HIGH_QUALITY=true  →  dist-linked/main-hq.wgsl  119 行 / 3767 字节
HIGH_QUALITY=false  →  dist-linked/main-fast.wgsl  108 行 / 3426 字节
```

（字节数随源文件注释略有差异；行数固定为 119 / 108。）

## 版本锁定

`wesl@0.7.31`、`wesl-plugin@0.6.81`、`vite@8.4.6`（与仓库根目录的回归校验使用同一组版本）。
