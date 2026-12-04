/* =====================================================================
   GENRE DETECTION
   1. The AI model (Google's YAMNet, run in the browser by MediaPipe)
      listens to ~1 second at a time and scores 521 kinds of sound,
      including ~40 music genres, moods and speech.
   2. If the AI model can't load, a simple backup guesses from tempo
      and tone.
   Both feed a smoothed score per genre; Milo only switches genre when
   a new one clearly leads for a couple of seconds.
   ===================================================================== */
import { FilesetResolver, AudioClassifier } from "@mediapipe/tasks-audio";
import { GENRES, FILES } from "../settings.js";

// ---------------------------------------------------------------------
// EDITABLE: which of the AI model's sound labels count as which genre
// (and how much). Label names must match YAMNet's exactly.
// ---------------------------------------------------------------------
export const AI_LABELS = {
  electronic: { "Electronic music": 1, "House music": 1, "Techno": 1, "Dubstep": 1, "Drum and bass": 1, "Electronica": 1, "Electronic dance music": 1, "Trance music": 1, "Dance music": 0.4 },
  hiphop:     { "Hip hop music": 1, "Beatboxing": 0.5, "Scratching (performance technique)": 0.5 },
  pop:        { "Pop music": 1, "Independent music": 0.4, "Dance music": 0.4, "Music for children": 0.5, "Christmas music": 0.4 },
  rock:       { "Rock music": 1, "Punk rock": 1, "Grunge": 1, "Progressive rock": 1, "Rock and roll": 1, "Psychedelic rock": 1, "Independent music": 0.25 },
  metal:      { "Heavy metal": 1 },
  classical:  { "Classical music": 1, "Opera": 1, "Lullaby": 0.4 },
  jazz:       { "Jazz": 1, "Swing music": 1 },
  latin:      { "Music of Latin America": 1, "Salsa music": 1, "Flamenco": 1 },
  rnb:        { "Rhythm and blues": 1, "Soul music": 1, "Gospel music": 0.8, "Christian music": 0.4 },
  funk:       { "Funk": 1, "Disco": 1 },
  reggae:     { "Reggae": 1, "Ska": 1 },
  country:    { "Country": 1, "Bluegrass": 1 },
  blues:      { "Blues": 1 },
  folk:       { "Folk music": 1, "Traditional music": 0.5 },
  world:      { "Music of Africa": 1, "Afrobeat": 1, "Middle Eastern music": 1, "Music of Asia": 1, "Carnatic music": 1, "Music of Bollywood": 1, "Traditional music": 0.5 },
  ambient:    { "Ambient music": 1, "New-age music": 1, "Lullaby": 0.5, "Background music": 0.3 },
};
// The AI model says "Rock" and "Pop" for lots of songs; these scale them down to keep things fair.
export const AI_GENRE_WEIGHT = { rock: 0.7, pop: 0.85 };
// Mood labels → energy (0 calm … 3 wild); used to pick calmer or wilder moves.
const MOOD = { "Exciting music": 3, "Angry music": 3, "Happy music": 2.3, "Scary music": 2, "Tender music": 0.8, "Sad music": 0.8 };

/* ---------------- the AI model ---------------- */

const TAP_CODE = `class MiloTap extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}
process(i){const c=i[0];if(c&&c.length){const a=c[0],z=c[1];for(let k=0;k<a.length;k++){this.b[this.n++]=z?(a[k]+z[k])*.5:a[k];if(this.n===2048){this.port.postMessage(this.b.slice(0));this.n=0}}}return true}}
registerProcessor('milo-tap',MiloTap)`;
const abs = (p) => new URL(p, document.baseURI).href;

class GenreAI {
  constructor() {
    this.state = "off";                 // off | loading | ready | failed
    this.ring = null; this.pos = 0; this.filled = 0; this.sr = 48000;
    this.reset();
  }
  reset() { this.genre = null; this.strength = 0; this.music = 0; this.speech = 0; this.mood = null; this.top = []; }

  load() {
    if (this.state !== "off") return;
    // MediaPipe prints harmless "INFO:" lines as errors; hide them
    if (!console.__miloQuiet) {
      const err = console.error.bind(console);
      console.error = (...a) => { if (typeof a[0] === "string" && /^(INFO|W\d{4}|I\d{4}|WARNING: All log messages)/.test(a[0])) return; err(...a); };
      console.__miloQuiet = true;
    }
    this.state = "loading";
    (async () => {
      for (let i = 0; i < FILES.aiModel.length; i++) {
        try {
          const fileset = await FilesetResolver.forAudioTasks(abs(FILES.aiWasm[i] || FILES.aiWasm[0]));
          this.classifier = await AudioClassifier.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: abs(FILES.aiModel[i]) }, maxResults: -1, scoreThreshold: 0,
          });
          this.state = "ready";
          return;
        } catch (e) { /* try the next location */ }
      }
      this.state = "failed";
    })();
  }

  async attach(ctx, source) {
    this.detach();
    this.reset();
    this.sr = ctx.sampleRate;
    this.ring = new Float32Array(Math.round(this.sr * 0.975)); // one YAMNet window
    this.pos = 0; this.filled = 0;
    try {
      if (!ctx.__miloTap) { await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP_CODE], { type: "application/javascript" }))); ctx.__miloTap = true; }
      this.tap = new AudioWorkletNode(ctx, "milo-tap", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2 });
      this.tap.port.onmessage = (e) => this.push(e.data);
    } catch (e) {                                              // very old browsers
      this.tap = ctx.createScriptProcessor(2048, 1, 1);
      this.tap.onaudioprocess = (e) => this.push(e.inputBuffer.getChannelData(0));
    }
    this.sink = ctx.createGain(); this.sink.gain.value = 0;    // silent; keeps the tap running
    source.connect(this.tap); this.tap.connect(this.sink); this.sink.connect(ctx.destination);
    this.load();
  }

  detach() {
    try { if (this.tap) { this.tap.disconnect(); if (this.tap.port) this.tap.port.onmessage = null; } } catch (e) {}
    try { if (this.sink) this.sink.disconnect(); } catch (e) {}
    this.tap = this.sink = null;
  }

  push(chunk) {
    const r = this.ring; if (!r) return;
    for (let i = 0; i < chunk.length; i++) { r[this.pos++] = chunk[i]; if (this.pos === r.length) this.pos = 0; }
    this.filled = Math.min(r.length, this.filled + chunk.length);
  }

  // once a second: score the last second of audio
  listen() {
    if (this.state !== "ready" || !this.ring || this.filled < this.ring.length) return;
    const r = this.ring, n = r.length, buf = new Float32Array(n);
    buf.set(r.subarray(this.pos)); buf.set(r.subarray(0, this.pos), n - this.pos);
    let res;
    try { res = this.classifier.classify(buf, this.sr); } catch (e) { return; }
    if (!res || !res.length) return;
    const wins = res.map((rr) => { const o = {}; for (const c of rr.classifications[0].categories) o[c.categoryName || c.displayName] = c.score; return o; });
    const real = wins.filter((w) => (w["Silence"] || 0) < 0.5);
    const use = real.length ? real : wins, score = {};
    for (const w of use) for (const k in w) score[k] = (score[k] || 0) + w[k] / use.length;
    this.top = Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 6);

    const ema = (old, v) => (old == null ? v : old + (v - old) * 0.35);
    this.music = ema(this.music, score["Music"] || 0);
    this.speech = ema(this.speech, Math.max(score["Speech"] || 0, score["Narration, monologue"] || 0, score["Conversation"] || 0));

    const raw = {}; let sum = 0;
    for (const [g, labels] of Object.entries(AI_LABELS)) {
      // the strongest label counts fully, the rest a little (so genres with many labels don't win by default)
      const parts = Object.entries(labels).map(([lbl, w]) => (score[lbl] || 0) * w).sort((a, b) => b - a);
      raw[g] = ((parts[0] || 0) + 0.25 * parts.slice(1).reduce((a, b) => a + b, 0)) * (AI_GENRE_WEIGHT[g] || 1);
      sum += raw[g];
    }
    this.strength = ema(this.strength, Math.min(1, sum * 2));
    if (sum > 0.02) { this.genre = this.genre || {}; for (const g in raw) this.genre[g] = ema(this.genre[g], raw[g] / sum); }
    let mw = 0, me = 0;
    for (const [lbl, e] of Object.entries(MOOD)) { const s = score[lbl] || 0; mw += s; me += s * e; }
    if (mw > 0.03) this.mood = ema(this.mood, me / mw);
  }

  get talking() { return this.state === "ready" && this.speech > 0.45 && this.speech > this.music * 1.3; }
}

/* ---------------- the backup guesser ----------------
   For each genre: typical [value, spread, importance] of
   bpm, beat steadiness, bass-vs-treble, brightness, noisiness, loudness range, busyness. */
const BACKUP_PROFILES = {
  electronic: { bpm: [128, 16, 1.2], rhythm: [0.75, 0.25, 1.0], tilt: [34, 9, 0.8], centroid: [2300, 1300, 0.8], flat: [0.25, 0.2, 0.4], dyn: [2.5, 2.0, 0.6], flux: [1.4, 1.0, 0.5] },
  hiphop:     { bpm: [90, 14, 1.2], rhythm: [0.65, 0.25, 1.0], tilt: [38, 9, 1.0], centroid: [1500, 800, 0.9], flat: [0.15, 0.15, 0.3], dyn: [3.0, 2.0, 0.5], flux: [1.1, 0.8, 0.4] },
  pop:        { bpm: [112, 16, 1.0], rhythm: [0.6, 0.25, 0.8], tilt: [28, 8, 0.6], centroid: [2600, 1100, 0.5], flat: [0.35, 0.25, 0.2], dyn: [3.0, 2.0, 0.5], flux: [1.0, 0.7, 0.4] },
  rock:       { bpm: [125, 25, 0.8], rhythm: [0.5, 0.25, 0.7], tilt: [22, 8, 0.6], centroid: [2900, 1000, 0.6], flat: [0.5, 0.25, 0.4], dyn: [3.5, 2.0, 0.5], flux: [1.4, 0.9, 0.5] },
  metal:      { bpm: [150, 35, 0.7], rhythm: [0.45, 0.3, 0.5], tilt: [16, 7, 0.8], centroid: [3800, 1200, 1.2], flat: [0.65, 0.2, 0.6], dyn: [2.5, 2.0, 0.4], flux: [2.0, 1.0, 0.7] },
  classical:  { bpm: [80, 40, 0.4], rhythm: [0.15, 0.2, 1.2], tilt: [26, 10, 0.5], centroid: [1300, 800, 0.7], flat: [0.08, 0.1, 0.7], dyn: [6.0, 3.0, 1.0], flux: [0.3, 0.3, 1.0] },
  jazz:       { bpm: [125, 45, 0.5], rhythm: [0.35, 0.25, 0.7], tilt: [26, 8, 0.6], centroid: [1800, 700, 0.8], flat: [0.15, 0.12, 0.5], dyn: [4.5, 2.5, 0.7], flux: [0.7, 0.5, 0.6] },
  latin:      { bpm: [100, 18, 1.0], rhythm: [0.6, 0.25, 0.9], tilt: [28, 8, 0.6], centroid: [2700, 900, 0.9], flat: [0.2, 0.15, 0.4], dyn: [3.5, 2.0, 0.5], flux: [1.2, 0.8, 0.5] },
  rnb:        { bpm: [78, 14, 1.0], rhythm: [0.5, 0.25, 0.8], tilt: [34, 9, 0.8], centroid: [1400, 600, 0.9], flat: [0.1, 0.12, 0.4], dyn: [3.5, 2.0, 0.6], flux: [0.7, 0.5, 0.5] },
  folk:       { bpm: [100, 30, 0.5], rhythm: [0.3, 0.25, 0.8], tilt: [20, 8, 0.6], centroid: [2000, 700, 0.9], flat: [0.15, 0.12, 0.5], dyn: [4.0, 2.5, 0.6], flux: [0.6, 0.5, 0.6] },
  ambient:    { bpm: [90, 60, 0.15], rhythm: [0.08, 0.15, 1.2], tilt: [30, 12, 0.4], centroid: [1000, 700, 0.8], flat: [0.15, 0.15, 0.4], dyn: [2.0, 1.5, 0.7], flux: [0.15, 0.2, 1.2] },
};

export function backupGuess(f) {
  const logits = {};
  for (const [g, P] of Object.entries(BACKUP_PROFILES)) {
    const z = (key, x) => Math.min(Math.pow((x - P[key][0]) / P[key][1], 2), 9) * P[key][2];
    const zb = f.bpm ? Math.min(z("bpm", f.bpm), z("bpm", f.bpm * 2) + 0.8, z("bpm", f.bpm / 2) + 0.8) : 0.5;
    logits[g] = -0.5 * (zb + z("rhythm", f.rhythm) + z("tilt", f.tilt) + z("centroid", f.centroid) + z("flat", f.flat) + z("dyn", f.dyn) + z("flux", f.flux));
  }
  const top = Math.max(...Object.values(logits));
  let sum = 0; const probs = {};
  for (const g in logits) { probs[g] = Math.exp((logits[g] - top) / 2.2); sum += probs[g]; }
  for (const g in probs) probs[g] /= sum;
  return probs;
}

/* ---------------- deciding the current genre ---------------- */

export const ai = new GenreAI();
export const genre = { current: null, probs: null, ranked: [] };
let leadSince = 0;

export function resetGenre() { genre.current = null; genre.probs = null; genre.ranked = []; leadSince = 0; }

// Call twice a second while music plays. Returns true when the genre changes.
export function updateGenre(now, hearing, musicSeconds, waitSeconds) {
  if (musicSeconds < waitSeconds) return false;
  let probs = null;
  if (ai.genre && ai.strength > 0.06) probs = { ...ai.genre };
  else if (hearing.featReady && (hearing.bpm || musicSeconds > waitSeconds + 4)) probs = backupGuess({ bpm: hearing.bpm, rhythm: hearing.rhythm, ...hearing.feat });
  if (!probs) return false;
  for (const g in GENRES) if (!(probs[g] >= 0)) probs[g] = 0;
  if (!genre.probs) genre.probs = probs;
  else for (const g in probs) genre.probs[g] += (probs[g] - genre.probs[g]) * 0.25;
  genre.ranked = Object.entries(genre.probs).filter(([g]) => GENRES[g]).sort((a, b) => b[1] - a[1]);

  const top = genre.ranked[0][0];
  if (!genre.current) { genre.current = top; return true; }
  if (top !== genre.current && genre.probs[top] > genre.probs[genre.current] + 0.06) {
    leadSince = leadSince || now;
    if (now - leadSince > 2500) { genre.current = top; leadSince = 0; return true; }
  } else leadSince = 0;
  return false;
}
