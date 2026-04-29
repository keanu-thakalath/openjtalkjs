#!/usr/bin/env node
import path from "node:path";
import { configure, g2p, g2pAsync } from "../dist/index.js";

const text = process.argv[2] ?? "プリプリに脂の乗った寒ブリのお寿司が食べたい";

configure({
  dicPath: path.resolve("assets/dic"),
  voicePath: path.resolve("assets/voice.htsvoice"),
});

const phone = g2p(text, { kana: false });
const kana = g2p(text, { kana: true });
const phoneAsync = await g2pAsync(text, { kana: false });

console.log(`Text: ${text}`);
console.log(`g2p(phone): ${phone}`);
console.log(`g2p(kana): ${kana}`);
console.log(`g2pAsync(phone): ${phoneAsync}`);
