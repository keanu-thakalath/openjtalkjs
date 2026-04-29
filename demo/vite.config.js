import path from "node:path";
import { defineConfig } from "vite";

const demoRoot = __dirname;
const packageRoot = path.resolve(demoRoot, "..");

export default defineConfig({
  worker: {
    format: "es",
  },
  server: {
    fs: {
      allow: [demoRoot, packageRoot],
    },
  },
});
