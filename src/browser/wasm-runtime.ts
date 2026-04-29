import type { ExtractFullContextOptions, G2POptions, NJDNode, SynthesisOptions, SynthesisResult } from "../types.js";
import type { BrowserConfigure } from "./worker-types.js";

interface OpenJTalkWasmModule {
  configure: (dicUrl: string, voiceUrl: string) => Promise<void>;
  g2p: (text: string, kana: boolean) => string;
  extractFullContext: (text: string, runMecab: boolean) => string[];
  synthesize: (text: string, optionsJson: string) => { pcm: number[]; sampleRate: number };
  runFrontend: (text: string) => NJDNode[];
}

interface EmscriptenModuleArg {
  locateFile?: (path: string) => string;
}

type WasmFactory = (moduleArg?: EmscriptenModuleArg) => Promise<OpenJTalkWasmModule>;

let modulePromise: Promise<OpenJTalkWasmModule> | null = null;
let configured = false;

async function importModuleFactory(): Promise<WasmFactory> {
  const mod = await import("../wasm/openjtalk-wasm-wrapper.js");
  const candidate = (mod as { createOpenJTalkModule?: unknown; default?: unknown }).createOpenJTalkModule
    ?? (mod as { default?: unknown }).default;

  if (typeof candidate !== "function") {
    throw new Error("module factory export missing (expected named createOpenJTalkModule or default export)");
  }

  return candidate as WasmFactory;
}

async function getModule(): Promise<OpenJTalkWasmModule> {
  if (!modulePromise) {
    modulePromise = (async () => {
      const factory = await importModuleFactory();
      const wasmUrl = new URL("../openjtalk-wasm.wasm", import.meta.url);
      return factory({
        locateFile: (file) => (file.endsWith(".wasm") ? wasmUrl.href : file),
      });
    })();
  }
  return modulePromise;
}

export async function configureBrowser(config: BrowserConfigure): Promise<void> {
  const mod = await getModule();
  await mod.configure(config.dicUrl, config.voiceUrl);
  configured = true;
}

async function ensureConfigured(): Promise<OpenJTalkWasmModule> {
  const mod = await getModule();
  if (!configured) {
    throw new Error("openjtalkjs browser runtime not configured. Call configure({ dicUrl, voiceUrl }) first.");
  }
  return mod;
}

export async function g2pBrowser(text: string, options: G2POptions = {}): Promise<string> {
  const mod = await ensureConfigured();
  return mod.g2p(text, Boolean(options.kana));
}

export async function extractFullContextBrowser(
  text: string,
  options: ExtractFullContextOptions = {},
): Promise<string[]> {
  const mod = await ensureConfigured();
  return mod.extractFullContext(text, options.runMecab ?? true);
}

export async function synthesizeBrowser(text: string, options: SynthesisOptions = {}): Promise<SynthesisResult> {
  const mod = await ensureConfigured();
  const result = mod.synthesize(text, JSON.stringify(options));
  return { pcm: new Float32Array(result.pcm), sampleRate: result.sampleRate };
}

export async function runFrontendBrowser(text: string): Promise<NJDNode[]> {
  const mod = await ensureConfigured();
  return mod.runFrontend(text);
}
