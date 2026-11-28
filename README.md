# Plate Estimate

A rough calorie range from a meal photo, computed **in your browser**. The photo is never uploaded.

- Live page: https://fecklesspleb.github.io/plate-estimate/ (after publishing)
- How it works: an image model (ConvNeXt-Tiny fine-tuned on Food-101, 101 dishes, int8, ~34 MB) runs with ONNX Runtime Web (WebAssembly). You confirm the dish and portion; the range comes from a typical serving in `data/dishes.json` (USDA FDC match or composite estimate).
- Free: 3 photo scans per day, unlimited manual dish picking, today's log. Pro (Gumroad license key): unlimited scans, history, CSV export.
- No server, no API keys, no analytics, no cookies. The only third-party request is the Gumroad license check when a buyer clicks Unlock.

**Estimate only, not medical or nutrition advice.** See `NOTES.md` for limits.

## Files
- `index.html`, `privacy.html`, `assets/` (app code), `data/dishes.json` (calorie ranges)
- `model/` model in two parts + `manifest.json` (SHA-256 of each part, checked before use), model card, Apache-2.0 text
- `vendor/ort/` ONNX Runtime Web 1.31.1 (MIT)
- `assets/config.js` Gumroad product URL + product ID (empty until the product exists) and `COUNTER_ENDPOINT` (`COUNTER_TODO` until a GoatCounter site exists)

## License
Code: MIT (`LICENSE`). Third-party parts: `THIRD_PARTY_NOTICES.txt`.
