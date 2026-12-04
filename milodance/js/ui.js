/* =====================================================================
   THE PAGE
   Buttons, the gear menu (moves + sensitivity), the EQ bars, the
   status pills and the Wii sounds. Element ids match milodance.html.
   ===================================================================== */
import { GENRES } from "../settings.js";
import { COMBO_COUNT } from "./combos.js";
import { menuNames } from "./dances.js";
import { hearing, startMic, startShare, stopAudio, onAudioEnded, audioGraph } from "./audio.js";
import { ai, genre } from "./genre.js";
import { brain, events, sens, pickByHand, comboByHand, resetBrain } from "./brain.js";

const $ = (id) => document.getElementById(id);
const el = {
  status: $("milo-status"), badge: $("milo-tempo-badge"), eq: $("milo-eq"), levelPct: $("milo-level-pct"),
  mic: $("milo-btn-mic"), share: $("milo-btn-tab-audio"), stop: $("milo-btn-stop-audio"),
  gear: $("milo-btn-gear"), panel: $("milo-settings"), moves: $("milo-moves"), engine: $("milo-engine"),
  click: $("click-sound"),
};

/* ---------------- status pills ---------------- */

let toastUntil = 0;
export function toast(msg) { el.status.textContent = msg; toastUntil = performance.now() + 4500; }
function showStatus() {
  if (performance.now() < toastUntil) return;
  const txt = hearing.listening && brain.state !== "idle" ? `Dancing: ${brain.move}` : "";
  if (el.status.textContent !== txt) el.status.textContent = txt;
}
function showBadge(text, title = "") {
  el.badge.textContent = text || "";
  el.badge.title = title;
  el.badge.style.display = text ? "block" : "none";
}
events.addEventListener("state", (e) => {
  if (e.detail.state === "music") showBadge("Listening…");
  else if (e.detail.state === "idle") showBadge("");
});
events.addEventListener("genre", (e) => {
  const g = e.detail;
  if (brain.state !== "music") return;
  if (!g) return showBadge("Listening…");
  if (g.unclear) return showBadge("Tempo unclear — keep listening…");
  showBadge(`${GENRES[g.key].label} · ~${Math.round(hearing.bpm)} BPM`,
    g.ranked.slice(0, 3).map(([k, p]) => `${GENRES[k].label} ${Math.round(p * 100)}%`).join("\n") + "\n(approximate)");
});

/* ---------------- EQ bars ---------------- */

const bars = [];
for (let i = 0; i < hearing.eq.length; i++) { const b = document.createElement("div"); b.className = "bar"; el.eq.appendChild(b); bars.push(b); }

/* ---------------- gear menu: moves ---------------- */

export function buildMoveMenu() {
  el.moves.textContent = "";
  for (const m of menuNames()) {
    const b = document.createElement("button");
    b.textContent = m; b.dataset.move = m; b.className = "chip";
    b.onclick = () => pickByHand(m);
    el.moves.appendChild(b);
  }
  const c = document.createElement("button");
  c.textContent = "New combo"; c.className = "chip";
  c.title = `Milo mixes leg + arm patterns into ${COMBO_COUNT.toLocaleString()} possible dances`;
  c.onclick = comboByHand;
  el.moves.appendChild(c);
}
events.addEventListener("move", (e) => {
  el.moves.querySelectorAll(".chip[data-move]").forEach((b) => b.classList.toggle("active", b.dataset.move === e.detail.name));
});

/* ---------------- gear menu: sensitivity ---------------- */

el.gear.onclick = () => {
  const open = el.panel.hidden;
  el.panel.hidden = !open;
  el.gear.classList.toggle("on", open);
  el.gear.setAttribute("aria-expanded", String(open));
};
for (const [key, id] of [["quiet", "milo-th-quiet"], ["music", "milo-th-music"], ["startle", "milo-th-spike"]]) {
  const input = $(id);
  input.value = sens[key];
  input.addEventListener("input", () => { const v = parseFloat(input.value); if (isFinite(v)) sens[key] = v; });
}

// "Hearing: …" line (what the AI model hears), only while listening
setInterval(() => {
  if (el.panel.hidden) return;
  let t = "";
  if (ai.state === "ready" && hearing.listening) {
    const top = ai.top.filter(([k, v]) => !/^(Music|Silence|Musical instrument)$/.test(k) && v >= 0.005).slice(0, 4)
      .map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", ");
    if (top) t = `Hearing: ${top}`;
  }
  if (el.engine.textContent !== t) el.engine.textContent = t;
}, 1000);

/* ---------------- audio buttons ---------------- */

async function begin(kind) {
  try {
    const s = await (kind === "mic" ? startMic() : startShare());
    if (!s) return;                                     // share picker cancelled
    const { ctx, source } = audioGraph();
    ai.attach(ctx, source).catch(() => {});             // the AI genre model loads in the background
    resetBrain();
    el.stop.disabled = false;
    el.mic.classList.toggle("on", kind === "mic");
    el.share.classList.toggle("on", kind === "share");
  } catch (err) { toast(err.message); }
}
function end() {
  ai.detach();
  stopAudio();
  resetBrain();
  el.stop.disabled = true;
  el.mic.classList.remove("on"); el.share.classList.remove("on");
  bars.forEach((b) => (b.style.height = "2px"));
  el.levelPct.textContent = "0%";
}
el.mic.onclick = () => begin("mic");
el.share.onclick = () => begin("share");
el.stop.onclick = end;
onAudioEnded(end);

/* ---------------- Wii sounds ---------------- */
// Your site's click.wav on hover (a soft synth tick if it's missing), and a blip on select.

let clickOk = !!el.click, gestured = false, sfx = null;
if (el.click) el.click.addEventListener("error", () => (clickOk = false));
addEventListener("pointerdown", () => (gestured = true), { capture: true });
function blip(f1, f2, dur, vol) {
  if (!gestured) return;
  try {
    sfx = sfx || new (window.AudioContext || window.webkitAudioContext)();
    const t = sfx.currentTime, o = sfx.createOscillator(), g = sfx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}
document.addEventListener("pointerover", (e) => {
  const b = e.target.closest && e.target.closest(".button, .chip");
  if (!b || b.disabled || (e.relatedTarget && b.contains(e.relatedTarget))) return;
  if (clickOk && el.click.readyState >= 2) { el.click.currentTime = 0; el.click.play().catch(() => {}); }
  else blip(1500, 1900, 0.04, 0.04);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest(".button, .chip");
  if (b && !b.disabled) blip(620, 930, 0.09, 0.07);
});

/* ---------------- every frame ---------------- */

export function updateUI() {
  showStatus();
  if (!hearing.listening) return;
  bars.forEach((bar, i) => (bar.style.height = Math.max(2, hearing.eq[i] * 48) + "px"));
  el.levelPct.textContent = Math.round(hearing.levelAvg * 100) + "%";
}
