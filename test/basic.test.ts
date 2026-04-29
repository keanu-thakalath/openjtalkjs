import { describe, expect, it } from "vitest";
import {
  configure,
  extractFullContext,
  extractFullContextAsync,
  g2p,
  g2pAsync,
  synthesize,
  synthesizeAsync,
} from "../src/index.js";

describe("openjtalkjs API", () => {
  it("supports g2p sync/async", async () => {
    const sync = g2p("こんにちは", { kana: false });
    const asyncVal = await g2pAsync("こんにちは", { kana: true });
    expect(sync.length).toBeGreaterThan(0);
    expect(asyncVal.length).toBeGreaterThan(0);
    expect(sync.includes(" ")).toBe(true);
  });

  it("extracts labels", async () => {
    const labels = extractFullContext("テスト");
    const labelsAsync = await extractFullContextAsync("テスト");
    expect(labels.length).toBeGreaterThan(0);
    expect(labelsAsync.length).toBe(labels.length);
  });

  it("synthesizes waveform", async () => {
    const sync = synthesize("テストです");
    const asyncVal = await synthesizeAsync("テストです");
    expect(sync.sampleRate).toBe(48000);
    expect(sync.pcm.length).toBeGreaterThan(0);
    expect(asyncVal.pcm.length).toBe(sync.pcm.length);
  });

  it("allows configuration", () => {
    configure({
      dicPath: "assets/dic",
      voicePath: "assets/voice.htsvoice",
    });
    expect(true).toBe(true);
  });
});
