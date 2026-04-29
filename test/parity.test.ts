import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractFullContext, g2p, runFrontend, synthesize } from "../src/index.js";
import type { NJDNode } from "../src/types.js";

interface FixtureItem {
  text: string;
  g2pPhone: string;
  g2pKana: string;
  labels: string[];
  frontend: NJDNode[];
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

  it("matches run_frontend output", () => {
    for (const item of fixture.items) {
      const nodes = runFrontend(item.text);
      expect(nodes).toHaveLength(item.frontend.length);
      for (let i = 0; i < nodes.length; i++) {
        const got = nodes[i];
        const want = item.frontend[i];
        expect(got.string).toBe(want.string);
        expect(got.pos).toBe(want.pos);
        expect(got.pos_group1).toBe(want.pos_group1);
        expect(got.pos_group2).toBe(want.pos_group2);
        expect(got.pos_group3).toBe(want.pos_group3);
        expect(got.ctype).toBe(want.ctype);
        expect(got.cform).toBe(want.cform);
        expect(got.orig).toBe(want.orig);
        expect(got.read).toBe(want.read);
        expect(got.pron).toBe(want.pron);
        expect(got.acc).toBe(want.acc);
        expect(got.mora_size).toBe(want.mora_size);
        expect(got.chain_rule).toBe(want.chain_rule);
        expect(got.chain_flag).toBe(want.chain_flag);
      }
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
