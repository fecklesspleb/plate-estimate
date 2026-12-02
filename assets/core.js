// Pure logic (no DOM): free-scan cap, calorie maths, license-response checks, CSV, counter URL. Shared by the app and unit tests.
export const FREE_SCANS_PER_DAY = 3;
export const KEYS = { scans: "pe.scans", license: "pe.license", log: "pe.log" };
export const PORTIONS = { small: 0.6, typical: 1, large: 1.5 };
export const COUNTER_TODO = "COUNTER_TODO";
export const COUNTER_EVENTS = { scan: "scan", proClick: "pro-click" };
export const LOW_CONFIDENCE = 0.5;

export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function readJSON(store, key, fallback) {
  try { const v = store.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
export function scansUsed(store, d = new Date()) {
  const s = readJSON(store, KEYS.scans, null);
  return s && s.day === dayKey(d) && Number.isFinite(s.n) ? s.n : 0;
}
export function scansLeft(store, d = new Date()) {
  return isPro(store) ? Infinity : Math.max(0, FREE_SCANS_PER_DAY - scansUsed(store, d));
}
export function canScan(store, d = new Date()) { return scansLeft(store, d) > 0; }
export function recordScan(store, d = new Date()) {
  store.setItem(KEYS.scans, JSON.stringify({ day: dayKey(d), n: scansUsed(store, d) + 1 }));
}

// Portion: "small" | "typical" | "large" | number of grams.
export function portionFactor(dish, portion) {
  if (typeof portion === "number") return portion > 0 ? portion / dish.grams : 0;
  return PORTIONS[portion] ?? 1;
}
const r10 = x => Math.round(x / 10) * 10;
export function kcalRange(dish, portion) {
  const f = portionFactor(dish, portion);
  return [r10(dish.kcalLow * f), r10(dish.kcalHigh * f)];
}

export function softmaxTopK(logits, k = 3) {
  const arr = Array.from(logits); const m = Math.max(...arr);
  const ex = arr.map(v => Math.exp(v - m)); const sum = ex.reduce((a, b) => a + b, 0);
  return ex.map((v, i) => ({ index: i, p: v / sum })).sort((a, b) => b.p - a.p).slice(0, k);
}

// Buy buttons stay hidden unless the URL is a real http(s) link and does not contain "TODO"
// (same rule as the converter's GUMROAD_URL gating).
export function gumroadIsLive(url) {
  return !!(url && /^https?:\/\//i.test(url) && !/TODO/i.test(url));
}

// Gumroad POST /v2/licenses/verify response -> { ok, reason }.
export function checkLicenseResponse(json) {
  if (!json || json.success !== true || !json.purchase) return { ok: false, reason: "invalid" };
  const p = json.purchase;
  if (p.refunded || p.chargebacked || p.disputed) return { ok: false, reason: "refunded" };
  if (p.subscription_cancelled_at || p.subscription_ended_at || p.subscription_failed_at) return { ok: false, reason: "ended" };
  return { ok: true, reason: "ok" };
}
export function isPro(store) { const l = readJSON(store, KEYS.license, null); return !!(l && l.ok === true && l.key); }
export function savePro(store, key, d = new Date()) {
  store.setItem(KEYS.license, JSON.stringify({ ok: true, key, at: d.toISOString() }));
}

export function readLog(store) { const l = readJSON(store, KEYS.log, []); return Array.isArray(l) ? l : []; }
export function addLog(store, entry) { const l = readLog(store); l.push(entry); store.setItem(KEYS.log, JSON.stringify(l)); return l; }
export function logForDay(store, day) { return readLog(store).filter(e => e.day === day); }
export function dayTotals(entries) {
  return entries.reduce((t, e) => [t[0] + e.kcalLow, t[1] + e.kcalHigh], [0, 0]);
}
const csvCell = v => { const s = String(v ?? ""); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; };
export function logToCSV(entries) {
  const head = ["date", "time", "dish", "portion", "kcal_low", "kcal_high", "source"];
  const rows = entries.map(e => [e.day, e.time, e.name, e.portion, e.kcalLow, e.kcalHigh, e.source]);
  return [head, ...rows].map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function sourceLine(dish) {
  const s = dish && dish.source;
  if (!s) return "";
  if (s.type === "fdc") return `Source: USDA FoodData Central ${s.fdcId}, ${s.description}. Not affiliated with USDA.`;
  if (s.type === "composite estimate") return "Source: composite estimate (no close USDA FoodData Central match).";
  return "";
}

// Privacy-friendly counter: only the event name is sent. Nothing is sent when the endpoint is COUNTER_TODO or empty.
// For GoatCounter, set COUNTER_ENDPOINT to https://CODE.goatcounter.com/count — this builds ?p=EVENT&e=true (event name only; no title, referrer or screen size).
export function counterPingUrl(endpoint, event) {
  if (!endpoint || endpoint === COUNTER_TODO) return null;
  if (!/^(scan|pro-click)$/.test(event)) return null;
  const sep = endpoint.includes("?") ? "&" : "?";
  return `${endpoint}${sep}p=${encodeURIComponent(event)}&e=true`;
}
export function pingCounter(endpoint, event, send) {
  const url = counterPingUrl(endpoint, event);
  if (!url) return false;
  const fn = send || (typeof fetch === "function" ? fetch : null);
  if (fn) {
    try { fn(url, { method: "GET", mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true, cache: "no-store" }); } catch (_) {}
  }
  return true;
}
