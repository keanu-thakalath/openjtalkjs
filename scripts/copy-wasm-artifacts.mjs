import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const srcDir = path.resolve(root, "src/wasm");
const distDir = path.resolve(root, "dist");

fs.mkdirSync(distDir, { recursive: true });

const files = ["openjtalk-wasm.wasm"];
for (const name of files) {
  const src = path.resolve(srcDir, name);
  const dest = path.resolve(distDir, name);
  if (!fs.existsSync(src)) {
    console.error(`Missing WASM artifact: ${src}. Run npm run build:wasm first.`);
    process.exit(1);
  }
  fs.copyFileSync(src, dest);
}

console.log("Copied WASM artifacts to dist/");
