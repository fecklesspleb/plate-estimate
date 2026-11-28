// On-device dish recognition: ONNX Runtime Web (WASM, single thread) + a 101-dish ConvNeXt-Tiny model
// served from this site in two parts, each checked against SHA-256 before use. No photo leaves the device.
import * as ort from "../vendor/ort/ort.wasm.min.mjs";

ort.env.wasm.wasmPaths = new URL("../vendor/ort/", import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let session = null, manifest = null, loading = null;

async function sha256hex(buf) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function loadModel(onProgress = () => {}) {
  if (session) return session;
  if (loading) return loading;
  loading = (async () => {
    const base = new URL("../model/", import.meta.url);
    manifest = await (await fetch(new URL("manifest.json", base))).json();
    const total = manifest.parts.reduce((a, p) => a + p.bytes, 0);
    const all = new Uint8Array(total); let off = 0;
    for (const part of manifest.parts) {
      const res = await fetch(new URL(part.file, base));
      if (!res.ok) throw new Error("model-download");
      const reader = res.body.getReader(); const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        chunks.push(value); got += value.length; onProgress((off + got) / total);
      }
      const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
      if (buf.length !== part.bytes || (await sha256hex(buf)) !== part.sha256) throw new Error("model-integrity");
      all.set(buf, off); off += buf.length;
    }
    session = await ort.InferenceSession.create(all, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    return session;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

// ConvNeXt preprocessing: shortest edge -> size/cropPct (256), centre crop size (224), ImageNet mean/std, NCHW.
export function toTensorData(source, w, h, m) {
  const short = Math.round(m.size / m.cropPct);
  const scale = short / Math.min(w, h);
  const rw = Math.max(m.size, Math.round(w * scale)), rh = Math.max(m.size, Math.round(h * scale));
  const c = document.createElement("canvas"); c.width = m.size; c.height = m.size;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, -Math.floor((rw - m.size) / 2), -Math.floor((rh - m.size) / 2), rw, rh);
  const px = ctx.getImageData(0, 0, m.size, m.size).data;
  const n = m.size * m.size, out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let ch = 0; ch < 3; ch++) out[ch * n + i] = (px[i * 4 + ch] / 255 - m.mean[ch]) / m.std[ch];
  return out;
}

export async function classify(file) {
  const s = await loadModel();
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const data = toTensorData(bmp, bmp.width, bmp.height, manifest); bmp.close?.();
  const t = new ort.Tensor("float32", data, [1, 3, manifest.size, manifest.size]);
  const out = await s.run({ [manifest.input]: t });
  return out[manifest.output].data;
}
