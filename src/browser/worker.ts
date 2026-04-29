import { configureBrowser, extractFullContextBrowser, g2pBrowser, synthesizeBrowser } from "./wasm-runtime.js";
import type { WorkerRequest, WorkerResponse } from "./worker-types.js";

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    let result: void | string | string[] | { pcm: Float32Array; sampleRate: number };
    if (request.method === "configure") {
      await configureBrowser(request.args[0]);
      result = undefined;
    } else if (request.method === "g2p") {
      result = await g2pBrowser(request.args[0], request.args[1]);
    } else if (request.method === "extractFullContext") {
      result = await extractFullContextBrowser(request.args[0], request.args[1]);
    } else {
      result = await synthesizeBrowser(request.args[0], request.args[1]);
    }
    const response: WorkerResponse = { id: request.id, ok: true, result };
    self.postMessage(response);
  } catch (error) {
    const response: WorkerResponse = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
};
