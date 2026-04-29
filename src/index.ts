import fs from "node:fs";
import path from "node:path";
import { native } from "./native.js";
import type {
  ExtractFullContextOptions,
  G2POptions,
  NJDNode,
  OpenJTalkConfig,
  SynthesisOptions,
  SynthesisResult,
} from "./types.js";

const state: Required<OpenJTalkConfig> = {
  dicPath: "",
  voicePath: "",
};

function defaultAssetPath(name: string): string {
  return path.resolve(process.cwd(), "assets", name);
}

function ensureConfigured(): void {
  if (!state.dicPath) {
    state.dicPath = process.env.OPENJTALKJS_DIC_PATH ?? defaultAssetPath("dic");
  }
  if (!state.voicePath) {
    state.voicePath = process.env.OPENJTALKJS_VOICE_PATH ?? defaultAssetPath("voice.htsvoice");
  }
  native.configure(state.dicPath, state.voicePath);
}

function validatePath(p: string, kind: string): void {
  if (!fs.existsSync(p)) {
    throw new Error(`${kind} path does not exist: ${p}`);
  }
}

export function configure(config: OpenJTalkConfig): void {
  if (config.dicPath) {
    validatePath(config.dicPath, "Dictionary");
    state.dicPath = config.dicPath;
  }
  if (config.voicePath) {
    validatePath(config.voicePath, "Voice");
    state.voicePath = config.voicePath;
  }
  ensureConfigured();
}

export function g2p(text: string, options: G2POptions = {}): string {
  ensureConfigured();
  return native.g2pSync(text, Boolean(options.kana));
}

export async function g2pAsync(text: string, options: G2POptions = {}): Promise<string> {
  ensureConfigured();
  return native.g2pAsync(text, Boolean(options.kana));
}

export function extractFullContext(text: string, options: ExtractFullContextOptions = {}): string[] {
  ensureConfigured();
  return native.extractFullContextSync(text, options.runMecab ?? true);
}

export async function extractFullContextAsync(
  text: string,
  options: ExtractFullContextOptions = {},
): Promise<string[]> {
  ensureConfigured();
  return native.extractFullContextAsync(text, options.runMecab ?? true);
}

export function synthesize(text: string, options: SynthesisOptions = {}): SynthesisResult {
  ensureConfigured();
  const result = native.synthesizeSync(text, JSON.stringify(options));
  return { pcm: new Float32Array(result.pcm), sampleRate: result.sampleRate };
}

export async function synthesizeAsync(text: string, options: SynthesisOptions = {}): Promise<SynthesisResult> {
  ensureConfigured();
  const result = await native.synthesizeAsync(text, JSON.stringify(options));
  return { pcm: new Float32Array(result.pcm), sampleRate: result.sampleRate };
}

export function runFrontend(text: string): NJDNode[] {
  ensureConfigured();
  return native.runFrontendSync(text);
}

export async function runFrontendAsync(text: string): Promise<NJDNode[]> {
  ensureConfigured();
  return native.runFrontendAsync(text);
}

export * from "./types.js";
