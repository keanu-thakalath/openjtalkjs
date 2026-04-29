#!/usr/bin/env node
import { spawnSync } from "node:child_process";

const text = process.argv[2] ?? "プリプリに脂の乗った寒ブリのお寿司が食べたい";

for (const script of [
  "./bin/openjtalkjs-g2p-demo.mjs",
  "./bin/openjtalkjs-labels-demo.mjs",
  "./bin/openjtalkjs-frontend-demo.mjs",
  "./bin/openjtalkjs-synth-demo.mjs",
]) {
  console.log(`\n=== ${script} ===`);
  const r = spawnSync("node", [script, text], { stdio: "inherit", env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
