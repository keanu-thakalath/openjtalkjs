#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { configure, extractFullContext, g2p, runFrontend, synthesize } from "../dist/index.js";

function usage() {
  console.log("Usage: openjtalkjs-demo [text] [output.wav]");
}

function writeWavPcm16Mono(pcm, sampleRate, outPath) {
  const bytesPerSample = 2;
  const blockAlign = bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcm.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < pcm.length; i += 1) {
    const s = Math.max(-32768, Math.min(32767, pcm[i]));
    buffer.writeInt16LE(Math.round(s), 44 + i * 2);
  }

  fs.writeFileSync(outPath, buffer);
}

const text = process.argv[2] ?? "こんにちは、openjtalkjs のデモです。";
const wavOut = path.resolve(process.argv[3] ?? "demo.wav");

if (text === "-h" || text === "--help") {
  usage();
  process.exit(0);
}

configure({
  dicPath: path.resolve("assets/dic"),
  voicePath: path.resolve("assets/voice.htsvoice"),
});

const phone = g2p(text, { kana: false });
const kana = g2p(text, { kana: true });
const labels = extractFullContext(text);
const nodes = runFrontend(text);
const wav = synthesize(text);

writeWavPcm16Mono(wav.pcm, wav.sampleRate, wavOut);

console.log(`Text: ${text}`);
console.log(`G2P (phone): ${phone}`);
console.log(`G2P (kana): ${kana}`);
console.log(`Labels: ${labels.length}`);
console.log(`Pitch accent (${nodes.length} words):`);
for (const n of nodes) {
  console.log(`  ${n.string}  pron=${n.pron}  acc=${n.acc}  mora=${n.mora_size}`);
}
console.log(`Sample rate: ${wav.sampleRate}`);
console.log(`Samples: ${wav.pcm.length}`);
console.log(`Wrote WAV: ${wavOut}`);
