#!/usr/bin/env node
import path from "node:path";
import { configure, runFrontend, runFrontendAsync } from "../dist/index.js";

const text = process.argv[2] ?? "プリプリに脂の乗った寒ブリのお寿司が食べたい";

configure({
  dicPath: path.resolve("assets/dic"),
  voicePath: path.resolve("assets/voice.htsvoice"),
});

const nodes = runFrontend(text);
const nodesAsync = await runFrontendAsync(text);

console.log(`Text: ${text}`);
console.log(`Words: ${nodes.length}`);
console.log("");

const col = (s, w) => String(s).padEnd(w);

console.log(
  col("surface", 14) +
  col("reading", 14) +
  col("pron", 14) +
  col("pos", 10) +
  col("acc", 5) +
  col("mora", 5) +
  "chain"
);
console.log("-".repeat(72));

for (const n of nodes) {
  console.log(
    col(n.string, 14) +
    col(n.read, 14) +
    col(n.pron, 14) +
    col(n.pos, 10) +
    col(n.acc, 5) +
    col(n.mora_size, 5) +
    n.chain_flag
  );
}

console.log(`\nasync result matches sync: ${nodesAsync.length === nodes.length}`);
