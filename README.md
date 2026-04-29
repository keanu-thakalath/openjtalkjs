# openjtalkjs

TypeScript/Node.js bindings for Open JTalk with a pyopenjtalk-style API.

## Status

This repository includes:
- Native N-API integration of Open JTalk + HTS Engine.
- Typed TS API for `g2p`, `extractFullContext`, and `synthesize` (sync/async).
- Asset bootstrap for dictionary + default voice.
- Golden parity tests against pinned `pyopenjtalk` fixtures.
- CLI demo executables for each API surface.

## Install

```bash
git clone --recurse-submodules <your-repo-url>
cd openjtalkjs
npm install
npm run build
npm test
```

## API

```ts
import { g2p, extractFullContext, synthesize, configure } from "openjtalkjs";

configure({
  dicPath: "assets/dic",
  voicePath: "assets/voice.htsvoice",
});

const phonemes = g2p("こんにちは", { kana: false });
const labels = extractFullContext("こんにちは");
const wav = synthesize("こんにちは");
```

Note: `synthesize()` returns PCM-scaled samples (`int16` range in a `Float32Array`), not normalized `[-1, 1]` floats.

## Environment Overrides

- `OPENJTALKJS_DIC_PATH`
- `OPENJTALKJS_VOICE_PATH`

## Demos

```bash
npm run demo
npm run demo:g2p
npm run demo:labels
npm run demo:synth
npm run demo:all
```

## Parity Workflow

```bash
npm run parity:venv
npm run parity:install
npm run parity:generate
npm run parity:check
npm run test:parity
```
