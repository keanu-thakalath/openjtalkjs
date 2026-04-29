import createCoreModule from "./openjtalk-wasm.js";

const DIC_FILES = [
  "sys.dic",
  "matrix.bin",
  "char.bin",
  "unk.dic",
  "left-id.def",
  "right-id.def",
  "pos-id.def",
  "rewrite.def",
];

function ensureOk(rc, fn) {
  if (typeof rc !== "number" || rc < 0) {
    throw new Error(`openjtalkjs wasm bridge call failed in ${fn} (code=${rc})`);
  }
}

function decodeLineArray(raw) {
  if (!raw) return [];
  return raw.split("\n").filter(Boolean);
}

async function fetchBytes(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function createOpenJTalkModule(moduleArg = {}) {
  const core = await createCoreModule(moduleArg);

  const ojtConfigure = core.cwrap("ojt_configure", "number", ["string", "string"]);
  const ojtG2p = core.cwrap("ojt_g2p", "number", ["string", "number", "number", "number"]);
  const ojtExtract = core.cwrap("ojt_extract_full_context", "number", ["string", "number", "number"]);
  const ojtSynthesize = core.cwrap("ojt_synthesize", "number", ["string", "string", "number", "number", "number"]);
  const ojtRunFrontend = core.cwrap("ojt_run_frontend", "number", ["string", "number", "number"]);

  return {
    async configure(dicUrl, voiceUrl) {
      const dicRoot = "/ojt/dic";
      const voicePath = "/ojt/voice.htsvoice";

      try {
        core.FS.mkdir("/ojt");
      } catch {}
      try {
        core.FS.mkdir(dicRoot);
      } catch {}

      for (const file of DIC_FILES) {
        const data = await fetchBytes(`${dicUrl.replace(/\/$/, "")}/${file}`);
        core.FS.writeFile(`${dicRoot}/${file}`, data);
      }

      const voiceData = await fetchBytes(voiceUrl);
      core.FS.writeFile(voicePath, voiceData);

      const rc = ojtConfigure(dicRoot, voicePath);
      ensureOk(rc, "configure");
    },

    g2p(text, kana) {
      const cap = Math.max(2048, text.length * 32);
      const outPtr = core._malloc(cap);
      try {
        const rc = ojtG2p(text, kana ? 1 : 0, outPtr, cap);
        ensureOk(rc, "g2p");
        return core.UTF8ToString(outPtr);
      } finally {
        core._free(outPtr);
      }
    },

    extractFullContext(text) {
      const cap = Math.max(16384, text.length * 256);
      const outPtr = core._malloc(cap);
      try {
        const rc = ojtExtract(text, outPtr, cap);
        ensureOk(rc, "extract_full_context");
        return decodeLineArray(core.UTF8ToString(outPtr));
      } finally {
        core._free(outPtr);
      }
    },

    synthesize(text, optionsJson) {
      const maxSamples = 48000 * 20;
      const pcmPtr = core._malloc(maxSamples * 4);
      const ratePtr = core._malloc(4);

      try {
        const rc = ojtSynthesize(text, optionsJson, pcmPtr, maxSamples, ratePtr);
        ensureOk(rc, "synthesize");

        const sampleRate = core.HEAP32[ratePtr >> 2];
        const samples = core.HEAPF32.slice(pcmPtr >> 2, (pcmPtr >> 2) + rc);
        return { pcm: Array.from(samples), sampleRate };
      } finally {
        core._free(pcmPtr);
        core._free(ratePtr);
      }
    },

    runFrontend(text) {
      const cap = Math.max(32768, text.length * 512);
      const outPtr = core._malloc(cap);
      try {
        const rc = ojtRunFrontend(text, outPtr, cap);
        ensureOk(rc, "run_frontend");
        return core.UTF8ToString(outPtr).split("\n").filter(Boolean).map((l) => JSON.parse(l));
      } finally {
        core._free(outPtr);
      }
    },
  };
}

export default createOpenJTalkModule;
