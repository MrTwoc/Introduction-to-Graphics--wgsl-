// scripts/link-preview.mjs —— 不启动浏览器，直接用官方 linker 看两种变体的产物。
// 运行：npm run link-preview   （等价于 node scripts/link-preview.mjs）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { link } from "wesl/core";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shadersDir = path.join(dir, "shaders");

// 读取 shaders/ 下所有 .wesl，键是相对 shaders/ 的文件名（与 wesl-plugin 的映射一致）
const weslSrc = {};
for (const f of fs.readdirSync(shadersDir).filter(f => f.endsWith(".wesl")).sort()) {
  weslSrc[f] = fs.readFileSync(path.join(shadersDir, f), "utf8");
}

const outDir = path.join(dir, "dist-linked");
fs.mkdirSync(outDir, { recursive: true });

for (const HIGH_QUALITY of [true, false]) {
  const linked = await link({
    weslSrc,
    rootModuleName: "main",
    conditions: { HIGH_QUALITY },
    constants: { NumSamples: 8 },
  });
  const name = HIGH_QUALITY ? "main-hq.wgsl" : "main-fast.wgsl";
  const outFile = path.join(outDir, name);
  fs.writeFileSync(outFile, linked.dest, "utf8");
  const lines = linked.dest.split("\n").length;
  console.log(`HIGH_QUALITY=${HIGH_QUALITY}  →  ${path.relative(dir, outFile)}  ${lines} 行 / ${Buffer.byteLength(linked.dest)} 字节`);
}
