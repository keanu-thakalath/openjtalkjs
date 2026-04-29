#!/usr/bin/env python3
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
fixture = ROOT / "parity" / "fixtures" / "pyopenjtalk-v0.4.1.json"

if not fixture.exists():
    raise SystemExit(f"Missing parity fixture: {fixture}")

obj = json.loads(fixture.read_text(encoding="utf-8"))
if obj.get("meta", {}).get("pyopenjtalkVersion") != "0.4.1":
    raise SystemExit("Fixture pyopenjtalkVersion mismatch (expected 0.4.1)")
if not obj.get("items"):
    raise SystemExit("Fixture has no items")

print("Parity fixture manifest looks valid")
