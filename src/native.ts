import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type { NJDNode } from "./types.js";

const require = createRequire(path.join(process.cwd(), "package.json"));

function findBinaryPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "build", "Release", "openjtalkjs.node"),
    path.resolve(process.cwd(), "node_modules", "openjtalkjs", "build", "Release", "openjtalkjs.node"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `openjtalkjs native addon not found. Build expected at one of: ${candidates.join(", ")}`,
  );
}

export const native = require(findBinaryPath()) as {
  configure: (dicPath: string, voicePath: string) => void;
  g2pSync: (text: string, kana: boolean) => string;
  g2pAsync: (text: string, kana: boolean) => Promise<string>;
  extractFullContextSync: (text: string, runMecab: boolean) => string[];
  extractFullContextAsync: (text: string, runMecab: boolean) => Promise<string[]>;
  synthesizeSync: (text: string, optionsJson: string) => { pcm: number[]; sampleRate: number };
  synthesizeAsync: (text: string, optionsJson: string) => Promise<{ pcm: number[]; sampleRate: number }>;
  runFrontendSync: (text: string) => NJDNode[];
  runFrontendAsync: (text: string) => Promise<NJDNode[]>;
};
