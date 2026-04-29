#!/usr/bin/env node
import path from "node:path";
import { configure, extractFullContext, extractFullContextAsync } from "../dist/index.js";

const text = process.argv[2] ?? "本日は音声合成の動作確認を行います。";

configure({
  dicPath: path.resolve("assets/dic"),
  voicePath: path.resolve("assets/voice.htsvoice"),
});

const labels = extractFullContext(text);
const labelsAsync = await extractFullContextAsync(text);

console.log(`Text: ${text}`);
console.log(`labels(sync): ${labels.length}`);
console.log(`labels(async): ${labelsAsync.length}`);
console.log("first 5 labels:");
for (const line of labels.slice(0, 5)) {
  console.log(`- ${line}`);
}
