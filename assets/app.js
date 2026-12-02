import * as core from "./core.js";
import { loadModel, classify } from "./model.js";

const $ = id => document.getElementById(id);
const store = window.localStorage;
const cfg = window.PE_CONFIG || {};
const COUNTER = cfg.COUNTER_ENDPOINT != null ? cfg.COUNTER_ENDPOINT : core.COUNTER_TODO;
const state = { dishes: null, labels: null, guesses: [], key: null, source: "manual" };
window.PlateEstimate = { state, core, applyGuesses };

const fmt = n => n.toLocaleString("en-US");
function setStatus(text, cls = "") { const s = $("status"); s.textContent = text; s.className = "status " + cls; }

async function init() {
  const d = await (await fetch("data/dishes.json")).json();
  state.dishes = d.dishes; state.labels = d.labels;
  const sel = $("dish");
  const opts = Object.entries(d.dishes).sort((a, b) => a[1].name.localeCompare(b[1].name));
  sel.append(new Option("Choose a dish…", ""));
  for (const [k, v] of opts) sel.append(new Option(v.name, k));
  sel.addEventListener("change", () => pick(sel.value, "manual"));
  $("portion").addEventListener("change", () => { $("grams-row").hidden = $("portion").value !== "grams"; render(); });
  $("grams").addEventListener("input", render);
  $("photo").addEventListener("change", onPhoto);
  $("add").addEventListener("click", onAdd);
  $("unlock").addEventListener("click", onUnlock);
  $("export").addEventListener("click", onExport);
  document.addEventListener("click", ev => {
    const a = ev.target.closest && ev.target.closest("a.buy");
    if (a) core.pingCounter(COUNTER, core.COUNTER_EVENTS.proClick);
  }, true);
  const live = core.gumroadIsLive(cfg.gumroadUrl);
  if (live) for (const a of document.querySelectorAll("a.buy")) { a.href = cfg.gumroadUrl; a.hidden = false; }
  $("soon").hidden = !!(live && cfg.productId);
  $("licform").hidden = !(live && cfg.productId);
  refreshPlan(); renderLog(); render();
}

function refreshPlan() {
  const pro = core.isPro(store);
  document.body.classList.toggle("pro", pro);
  $("scans-left").textContent = pro ? "Unlimited photo scans (Pro)." :
    `${core.scansLeft(store)} of ${core.FREE_SCANS_PER_DAY} free photo scans left today. Picking a dish by hand is always free.`;
  $("pro-active").hidden = !pro; $("pro-offer").hidden = pro;
  $("export").hidden = !pro; $("history").hidden = !pro;
}

async function onPhoto(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const prev = $("preview"); if (prev.src) URL.revokeObjectURL(prev.src);
  prev.src = URL.createObjectURL(file); prev.hidden = false;
  if (!core.canScan(store)) {
    setStatus("You've used today's free photo scans. Pick the dish by hand below, or unlock unlimited scans.", "warn");
    $("paywall").hidden = false; ev.target.value = ""; return;
  }
  try {
    setStatus("Loading the on-device model (about 34 MB, first time only)…", "busy");
    await loadModel(p => setStatus(`Loading the on-device model… ${Math.round(p * 100)}%`, "busy"));
    setStatus("Looking at your photo on this device…", "busy");
    const logits = await classify(file);
    const wasPro = core.isPro(store);
    core.recordScan(store);
    if (!wasPro) core.pingCounter(COUNTER, core.COUNTER_EVENTS.scan);
    const guesses = core.softmaxTopK(logits, 3).map(g => ({ key: state.labels[g.index], p: g.p }));
    applyGuesses(guesses);
  } catch (e) {
    const msg = String(e && e.message || e);
    setStatus(msg.includes("integrity") ? "The model file didn't pass its integrity check, so it wasn't used. Reload the page and try again."
      : "Couldn't analyse this photo on this device. Try another photo or pick the dish by hand.", "err");
  } finally { refreshPlan(); ev.target.value = ""; }
}

// Used by the live photo path and by tests. Does not record a scan or ping the counter.
function applyGuesses(guesses) {
  state.guesses = guesses || [];
  const top = state.guesses[0];
  const low = !top || top.p < core.LOW_CONFIDENCE;
  showGuesses(low);
  if (low) {
    setStatus("Not sure what this is. The model only knows 101 common dishes, and mixed or unknown plates are forced to the nearest of those. Pick a guess only if it looks right, or choose the dish from the list yourself.", "warn");
    pick("", "photo");
  } else {
    setStatus("Done. Check the guess, then set the portion.", "ok");
    pick(top.key, "photo");
  }
}

function showGuesses(lowConf) {
  const box = $("guesses"); box.textContent = "";
  for (const g of state.guesses) {
    const b = document.createElement("button"); b.type = "button"; b.className = "guess"; b.dataset.key = g.key;
    b.textContent = `${state.dishes[g.key].name} · ${Math.round(g.p * 100)}%`;
    b.addEventListener("click", () => pick(g.key, "photo"));
    box.append(b);
  }
  if (lowConf) {
    const b = document.createElement("button"); b.type = "button"; b.id = "unsure"; b.className = "guess unsure";
    b.textContent = "None of these — I'll pick the dish myself";
    b.addEventListener("click", () => { pick("", "photo"); $("dish").focus(); });
    box.append(b);
  }
  $("guesses-wrap").hidden = false;
}

function pick(key, source) {
  state.key = key || null; state.source = source;
  $("dish").value = key || "";
  for (const b of document.querySelectorAll(".guess")) b.classList.toggle("on", b.dataset.key === key);
  render();
}

function currentPortion() {
  const v = $("portion").value;
  if (v === "grams") { const g = parseFloat($("grams").value); return Number.isFinite(g) && g > 0 && g < 5000 ? g : null; }
  return v;
}

function render() {
  const out = $("estimate"); const add = $("add");
  const dish = state.key && state.dishes && state.dishes[state.key];
  const portion = currentPortion();
  if (!dish || portion == null) { out.hidden = true; add.disabled = true; return; }
  const [lo, hi] = core.kcalRange(dish, portion);
  $("est-kcal").textContent = `About ${fmt(lo)}–${fmt(hi)} kcal`;
  const extra = typeof portion === "number" ? `; scaled to ${fmt(portion)} g.` : portion === "typical" ? "." : `; ${portion} portion.`;
  const src = core.sourceLine(dish);
  $("est-basis").textContent = `${dish.name}. Typical serving: ${dish.serving}${extra}` + (src ? " " + src : "");
  out.hidden = false; add.disabled = false;
}

function onAdd() {
  const dish = state.dishes[state.key]; const portion = currentPortion(); if (!dish || portion == null) return;
  const [lo, hi] = core.kcalRange(dish, portion); const now = new Date();
  core.addLog(store, { day: core.dayKey(now), time: now.toTimeString().slice(0, 5), key: state.key, name: dish.name,
    portion: typeof portion === "number" ? `${portion} g` : portion, kcalLow: lo, kcalHigh: hi, source: state.source });
  renderLog();
}

function renderLog() {
  const today = core.dayKey();
  const rows = core.logForDay(store, today);
  const tb = $("log-body"); tb.textContent = "";
  for (const e of rows) {
    const tr = document.createElement("tr");
    for (const v of [e.time, e.name, e.portion, `${fmt(e.kcalLow)}–${fmt(e.kcalHigh)}`]) { const td = document.createElement("td"); td.textContent = v; tr.append(td); }
    tb.append(tr);
  }
  const [lo, hi] = core.dayTotals(rows);
  $("log-total").textContent = rows.length ? `Today so far: about ${fmt(lo)}–${fmt(hi)} kcal` : "Nothing logged today.";
  const hist = $("history-body"); hist.textContent = "";
  const byDay = {};
  for (const e of core.readLog(store)) (byDay[e.day] ||= []).push(e);
  for (const day of Object.keys(byDay).sort().reverse()) {
    const [a, b] = core.dayTotals(byDay[day]); const li = document.createElement("li");
    li.textContent = `${day}: ${byDay[day].length} item(s), about ${fmt(a)}–${fmt(b)} kcal`; hist.append(li);
  }
}

async function onUnlock() {
  const key = $("license").value.trim(); const msg = $("licmsg");
  if (!key) { msg.textContent = "Paste the license key from your Gumroad receipt."; msg.className = "status err"; return; }
  if (!cfg.productId) { msg.textContent = "The paid version isn't on sale yet."; msg.className = "status err"; return; }
  msg.textContent = "Checking your key with Gumroad…"; msg.className = "status busy"; $("unlock").disabled = true;
  try {
    const body = new URLSearchParams({ product_id: cfg.productId, license_key: key, increment_uses_count: "false" });
    const res = await fetch("https://api.gumroad.com/v2/licenses/verify", { method: "POST", body, credentials: "omit", referrerPolicy: "no-referrer" });
    let json = null; try { json = await res.json(); } catch {}
    const r = core.checkLicenseResponse(json);
    if (r.ok) { core.savePro(store, key); msg.textContent = "Unlocked. Thanks for your support!"; msg.className = "status ok"; $("paywall").hidden = true; refreshPlan(); renderLog(); }
    else { msg.textContent = r.reason === "refunded" ? "This key belongs to a refunded purchase." : "That key wasn't recognised. Check for typos and try again."; msg.className = "status err"; }
  } catch {
    msg.textContent = "Couldn't reach Gumroad to check the key. Check your connection and try again."; msg.className = "status err";
  } finally { $("unlock").disabled = false; }
}

function onExport() {
  if (!core.isPro(store)) return;
  const blob = new Blob([core.logToCSV(core.readLog(store))], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `plate-estimate-log-${core.dayKey()}.csv`;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

init().catch(() => setStatus("Couldn't start. Reload the page.", "err"));
