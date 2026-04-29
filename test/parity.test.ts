import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractFullContext, g2p, synthesize } from "../src/index.js";

interface FixtureItem {
  text: string;
  g2pPhone: string;
  g2pKana: string;
  labels: string[];
  synthesis: {
    sampleRate: number;
    numSamples: number;
    rms: number;
    peakAbs: number;
  };
}

interface FixtureFile {
  meta: {
    pyopenjtalkVersion: string;
    corpusSha256: string;
    generatedAt: string;
  };
  items: FixtureItem[];
}

const fixturePath = path.resolve(process.cwd(), "parity/fixtures/pyopenjtalk-v0.4.1.json");
const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as FixtureFile;

function metricRms(x: Float32Array): number {
  if (!x.length) return 0;
  let s = 0;
  for (let i = 0; i < x.length; i += 1) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

function metricPeak(x: Float32Array): number {
  let p = 0;
  for (let i = 0; i < x.length; i += 1) p = Math.max(p, Math.abs(x[i]));
  return p;
}

describe("pyopenjtalk parity", () => {
  it("matches g2p and full-context labels", () => {
    for (const item of fixture.items) {
      expect(g2p(item.text, { kana: false })).toBe(item.g2pPhone);
      expect(g2p(item.text, { kana: true })).toBe(item.g2pKana);
      expect(extractFullContext(item.text)).toEqual(item.labels);
    }
  });

  it("matches synthesis metrics within tolerance", () => {
    for (const item of fixture.items) {
      const out = synthesize(item.text);
      const rms = metricRms(out.pcm);
      const peak = metricPeak(out.pcm);

      expect(out.sampleRate).toBe(item.synthesis.sampleRate);
      expect(Math.abs(out.pcm.length - item.synthesis.numSamples)).toBeLessThanOrEqual(8);
      expect(Math.abs(rms - item.synthesis.rms)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(peak - item.synthesis.peakAbs)).toBeLessThanOrEqual(0.05);
    }
  });
});
