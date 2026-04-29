# Browser Build Guide

This package supports a browser runtime using WebAssembly and a Web Worker.

## Prerequisites

- Node.js 20+
- Emscripten SDK (`emcc` on PATH)

## Build Browser Artifacts

```bash
npm install
npm run build:wasm
npm run build:ts
```

`build:wasm` runs a vendor compatibility patch (`patch:vendor:wasm`) before compiling.

## Run Demo

```bash
npm --prefix demo install
npm --prefix demo run dev
```

Open the local Vite URL and click:

1. `Initialize`
2. `Synthesize`

## Runtime Asset Requirements

The browser runtime expects:

- dictionary directory URL (`dicUrl`) containing:
  - `sys.dic`
  - `matrix.bin`
  - `char.bin`
  - `unk.dic`
  - `left-id.def`
  - `right-id.def`
  - `pos-id.def`
  - `rewrite.def`
- voice model file URL (`voiceUrl`) pointing to `.htsvoice`

The demo serves these files from `demo/public/assets`.

## CI Coverage

GitHub Actions includes a `browser-wasm` job that runs:

- `npm install`
- `npm run build:browser`

This validates wasm generation, TS/browser packaging, and demo production build.

## Known Limitations

- Browser runtime supports async APIs only (`g2pAsync`, `runFrontendAsync`, `extractFullContextAsync`, `synthesizeAsync`). Calling the sync variants throws an error.
- Vendor compatibility patch is currently applied in-repo for wasm builds.
