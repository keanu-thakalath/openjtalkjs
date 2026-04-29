import type {
  ExtractFullContextOptions,
  G2POptions,
  NJDNode,
  SynthesisOptions,
  SynthesisResult,
} from "./types.js";
import type { BrowserConfigure, WorkerRequest, WorkerResponse } from "./browser/worker-types.js";

let nextId = 1;
const pending = new Map<number, { resolve: (value: any) => void; reject: (reason?: unknown) => void }>();
const worker = new Worker(new URL("./browser/worker.js", import.meta.url), { type: "module" });
const REQUEST_TIMEOUT_MS = 20000;
let workerFailure: Error | null = null;

worker.addEventListener("error", (event) => {
  workerFailure = new Error(`openjtalkjs browser worker failed to load: ${event.message || "unknown error"}`);
  for (const [, entry] of pending) {
    entry.reject(workerFailure);
  }
  pending.clear();
});

worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
  const msg = event.data;
  const entry = pending.get(msg.id);
  if (!entry) return;
  pending.delete(msg.id);
  if (msg.ok) {
    entry.resolve(msg.result);
  } else {
    entry.reject(new Error(msg.error));
  }
});

function callWorker<T>(method: WorkerRequest["method"], args: unknown[]): Promise<T> {
  if (workerFailure) {
    return Promise.reject(workerFailure);
  }

  const id = nextId++;
  const request = { id, method, args } as WorkerRequest;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      reject(new Error(`openjtalkjs browser worker timed out after ${REQUEST_TIMEOUT_MS}ms while calling ${method}`));
    }, REQUEST_TIMEOUT_MS);

    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value as T);
      },
      reject: (reason) => {
        clearTimeout(timer);
        reject(reason);
      },
    });

    worker.postMessage(request);
  });
}

export function configure(config: BrowserConfigure): Promise<void> {
  return callWorker<void>("configure", [config]);
}

export function g2p(text: string, options: G2POptions = {}): never {
  void text;
  void options;
  throw new Error("Browser g2p() sync API is unavailable. Use g2pAsync().");
}

export function g2pAsync(text: string, options: G2POptions = {}): Promise<string> {
  return callWorker<string>("g2p", [text, options]);
}

export function extractFullContext(text: string, options: ExtractFullContextOptions = {}): never {
  void text;
  void options;
  throw new Error("Browser extractFullContext() sync API is unavailable. Use extractFullContextAsync().");
}

export function extractFullContextAsync(text: string, options: ExtractFullContextOptions = {}): Promise<string[]> {
  return callWorker<string[]>("extractFullContext", [text, options]);
}

export function synthesize(text: string, options: SynthesisOptions = {}): never {
  void text;
  void options;
  throw new Error("Browser synthesize() sync API is unavailable. Use synthesizeAsync().");
}

export function synthesizeAsync(text: string, options: SynthesisOptions = {}): Promise<SynthesisResult> {
  return callWorker<SynthesisResult>("synthesize", [text, options]);
}

export function runFrontend(text: string): never {
  void text;
  throw new Error("Browser runFrontend() sync API is unavailable. Use runFrontendAsync().");
}

export function runFrontendAsync(text: string): Promise<NJDNode[]> {
  return callWorker<NJDNode[]>("runFrontend", [text]);
}

export * from "./types.js";
export type { BrowserConfigure } from "./browser/worker-types.js";
