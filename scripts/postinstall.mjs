import { spawnSync } from "node:child_process";

const result = spawnSync(process.execPath, ["scripts/fetch-assets.mjs"], {
  stdio: "inherit",
  env: process.env,
});

if (result.status !== 0) {
  console.error("openjtalkjs: postinstall asset preparation failed");
  process.exit(result.status ?? 1);
}
