# Parity Fixtures

This directory contains pinned golden fixtures for `openjtalkjs` parity checks against `pyopenjtalk`.

## Baseline

- `pyopenjtalk==0.4.1`
- Corpus: `parity/corpus/sentences.txt`
- Fixture: `parity/fixtures/pyopenjtalk-v0.4.1.json`

## Regenerate

```bash
npm run parity:venv
npm run parity:install
npm run parity:generate
```

## Validate

```bash
npm run parity:check
npm run test:parity
```
