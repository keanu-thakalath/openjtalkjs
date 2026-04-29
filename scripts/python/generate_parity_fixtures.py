#!/usr/bin/env python3
import hashlib
import json
import pathlib
import datetime
import os

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
CORPUS = ROOT / "parity" / "corpus" / "sentences.txt"
OUT = ROOT / "parity" / "fixtures" / "pyopenjtalk-v0.4.1.json"
os.environ.setdefault("OPEN_JTALK_DICT_DIR", str((ROOT / "assets" / "dic").resolve()))

import pyopenjtalk


def rms(x: np.ndarray) -> float:
    if len(x) == 0:
        return 0.0
    return float(np.sqrt(np.mean(np.square(x))))


sentences = [line.strip() for line in CORPUS.read_text(encoding="utf-8").splitlines() if line.strip()]
corpus_hash = hashlib.sha256("\n".join(sentences).encode("utf-8")).hexdigest()

items = []
for s in sentences:
    g2p_phone = pyopenjtalk.g2p(s, kana=False)
    g2p_kana = pyopenjtalk.g2p(s, kana=True)
    labels = pyopenjtalk.extract_fullcontext(s)
    frontend = pyopenjtalk.run_frontend(s)
    wav, sr = pyopenjtalk.tts(s)
    wav = np.asarray(wav, dtype=np.float64)
    items.append(
        {
            "text": s,
            "g2pPhone": g2p_phone,
            "g2pKana": g2p_kana,
            "labels": labels,
            "frontend": frontend,
            "synthesis": {
                "sampleRate": int(sr),
                "numSamples": int(len(wav)),
                "rms": rms(wav),
                "peakAbs": float(np.max(np.abs(wav))) if len(wav) > 0 else 0.0,
            },
        }
    )

payload = {
    "meta": {
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "pyopenjtalkVersion": pyopenjtalk.__version__,
        "corpusFile": str(CORPUS.relative_to(ROOT)),
        "corpusSha256": corpus_hash,
    },
    "items": items,
}

OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Wrote {OUT}")
