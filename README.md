# Plate Estimate

A rough calorie range from a meal photo, computed **in your browser**. The photo is never uploaded.

- Live page: https://fecklesspleb.github.io/plate-estimate/ (after publishing)
- How it works: an image model (ConvNeXt-Tiny fine-tuned on Food-101, 101 dishes, int8, ~34 MB) runs with ONNX Runtime Web (WebAssembly). You confirm the dish and portion; the range comes from a typical serving in `data/dishes.json` (USDA FDC match or composite estimate).
- Free: 3 photo scans per day, unlimited manual dish picking, today's log. Pro (Gumroad license key): unlimited scans, history, CSV export.
- No server, no API keys, no cookies. Each free photo scan and each Pro-button click sends an event-name-only ping to GoatCounter (`https://plate-estimate.goatcounter.com/count`). The only other third-party request is the Gumroad license check when a buyer clicks Unlock (Pro is not on sale yet).

**Estimate only, not medical or nutrition advice.** See `NOTES.md` for limits.

## Files
- `index.html`, `privacy.html`, `assets/` (app code), `data/dishes.json` (calorie ranges)
- `model/` model in two parts + `manifest.json` (SHA-256 of each part, checked before use), model card, Apache-2.0 text
- `vendor/ort/` ONNX Runtime Web 1.31.1 (MIT)
- `assets/config.js` Gumroad product URL + product ID (empty until the product exists; Pro stays off while they are empty) and `COUNTER_ENDPOINT` (`https://plate-estimate.goatcounter.com/count`; pings `p=scan` and `p=pro-click` only)

## License
Code: MIT (`LICENSE`). Third-party parts: `THIRD_PARTY_NOTICES.txt`.
