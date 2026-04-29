import type { ExtractFullContextOptions, G2POptions, NJDNode, SynthesisOptions, SynthesisResult } from "../types.js";

export type BrowserConfigure = {
  dicUrl: string;
  voiceUrl: string;
};

export type WorkerRequest =
  | { id: number; method: "configure"; args: [BrowserConfigure] }
  | { id: number; method: "g2p"; args: [string, G2POptions] }
  | { id: number; method: "extractFullContext"; args: [string, ExtractFullContextOptions] }
  | { id: number; method: "synthesize"; args: [string, SynthesisOptions] }
  | { id: number; method: "runFrontend"; args: [string] };

export type WorkerResponse =
  | { id: number; ok: true; result: void | string | string[] | SynthesisResult | NJDNode[] }
  | { id: number; ok: false; error: string };
