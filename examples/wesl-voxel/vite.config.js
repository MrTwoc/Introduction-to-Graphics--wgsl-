import { defineConfig } from "vite";
import viteWesl from "wesl-plugin/vite";

// wesl-plugin/vite 让 `./shaders/main.wesl?link` 和 `?static` 这类 import 能被解析。
// root 指向本目录：这样在仓库根目录执行 `npm run example:build` 也能正确找到 index.html 与 wesl.toml。
export default defineConfig({
  root: import.meta.dirname,
  plugins: [viteWesl()],
});
