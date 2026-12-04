/* =====================================================================
   LISTENING
   Gets sound from the microphone or a shared tab, and measures it every
   frame: loudness, the EQ bars, kick drums, tempo (BPM), and tone
   features used by the backup genre guesser.
   ===================================================================== */

const FFT_SIZE = 2048, N_BANDS = 24, EQ_BARS = 28;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

// Everything Milo "hears". Other files read these values.
export const hearing = {
  listening: false,
  level: 0, levelAvg: 0, levelSlow: 0, levelLong: 0,   // loudness 0..1 (now, ~0.5 s, ~2 s, ~12 s averages)
  eq: new Float32Array(EQ_BARS),                         // EQ bar heights 0..1
  kick: 0, kickHit: false,                               // kick drum pulse (1 → 0); kickHit is true on the frame of a kick
  bpm: 0, rhythm: 0,                                     // tempo, and how steady the beat is (0..1)
  feat: { centroid: 0, tilt: 0, flat: 0, flux: 0, dyn: 0 }, featReady: false,
};

let audioCtx = null, analyser = null, sourceNode = null, stream = null;
let freqDb, timeBuf, prevBandDb, binHz, bandEdges = [];
const bands = new Float32Array(N_BANDS);
let lowAvg = 0, lastKick = 0, onsets = [], levelHist = [], bpmRaw = [], featAge = 0;

/* ---------------- starting and stopping ---------------- */

const NO_PROCESSING = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

export async function startMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext)
    throw new Error("The microphone only works on a secure (https) page.");
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ audio: NO_PROCESSING }); }
  catch (err) { throw new Error(err && err.name === "NotFoundError" ? "No microphone found." : "Microphone access was blocked."); }
  return attach(s);
}

export async function startShare() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia)
    throw new Error("Audio sharing needs Chrome or Edge on a computer.");
  let s;
  try { s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: NO_PROCESSING, systemAudio: "include" }); }
  catch (err) { return null; }                                   // picker cancelled: stay quiet
  if (!s.getAudioTracks().length) {
    s.getTracks().forEach((t) => t.stop());
    throw new Error("No audio was shared — pick a tab and turn on “Also share tab audio”.");
  }
  s.getVideoTracks().forEach((t) => t.stop());
  return attach(new MediaStream(s.getAudioTracks()));
}

export function stopAudio() {
  hearing.listening = false;
  if (sourceNode) { try { sourceNode.disconnect(); } catch (e) {} sourceNode = null; }
  if (stream) { stream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); stream = null; }
  hearing.eq.fill(0);
  hearing.kick = 0; hearing.level = hearing.levelAvg = 0;
}

// Called when the shared tab / mic stops by itself.
let endedHandler = null;
export const onAudioEnded = (fn) => (endedHandler = fn);

// The audio graph, for the AI genre model to tap into.
export const audioGraph = () => ({ ctx: audioCtx, source: sourceNode });

async function attach(s) {
  stopAudio();
  stream = s;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  await audioCtx.resume();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0;
  freqDb = new Float32Array(analyser.frequencyBinCount);
  timeBuf = new Float32Array(FFT_SIZE);
  binHz = audioCtx.sampleRate / FFT_SIZE;
  bandEdges = [];
  for (let i = 0; i < N_BANDS; i++) {                            // 24 log-spaced bands, 40 Hz – 12 kHz
    const f0 = 40 * Math.pow(300, i / N_BANDS), f1 = 40 * Math.pow(300, (i + 1) / N_BANDS);
    const b0 = Math.max(1, Math.floor(f0 / binHz)), b1 = Math.max(b0, Math.min(freqDb.length - 1, Math.ceil(f1 / binHz)));
    bandEdges.push([b0, b1]);
  }
  prevBandDb = new Float32Array(N_BANDS).fill(-100);
  sourceNode = audioCtx.createMediaStreamSource(s);               // not sent to the speakers → no feedback
  sourceNode.connect(analyser);
  resetHearing();
  hearing.listening = true;
  s.getAudioTracks().forEach((t) => (t.onended = () => endedHandler && endedHandler()));
  return s;
}

// Forget the current song's tempo and tone (when the music stops; loudness keeps going).
export function forgetSong() {
  Object.assign(hearing, { bpm: 0, rhythm: 0, featReady: false });
  bpmRaw = []; featAge = 0;
}

// Start completely fresh (new audio source).
export function resetHearing() {
  Object.assign(hearing, { level: 0, levelAvg: 0, levelSlow: 0, levelLong: 0, kick: 0, kickHit: false, bpm: 0, rhythm: 0, featReady: false });
  hearing.feat = { centroid: 0, tilt: 0, flat: 0, flux: 0, dyn: 0 };
  lowAvg = 0; onsets = []; levelHist = []; bpmRaw = []; featAge = 0;
}

/* ---------------- every frame ---------------- */

const binOf = (hz) => clamp(Math.round(hz / binHz), 1, freqDb.length - 1);
const power = (db) => Math.pow(10, Math.max(db, -140) / 10);
const amp = (db) => Math.pow(10, Math.max(db, -140) / 20);

export function updateAudio(dt, now) {
  const H = hearing;
  H.kickHit = false;
  if (!H.listening) return;
  analyser.getFloatFrequencyData(freqDb);
  analyser.getFloatTimeDomainData(timeBuf);

  // loudness: RMS in dB, −60…0 dB → 0…1
  let sq = 0;
  for (let i = 0; i < timeBuf.length; i++) sq += timeBuf[i] * timeBuf[i];
  const db = 20 * Math.log10(Math.sqrt(sq / timeBuf.length) + 1e-9);
  H.level = clamp((db + 60) / 60, 0, 1);
  H.levelAvg += (H.level - H.levelAvg) * (1 - Math.exp(-dt / 0.5));
  H.levelSlow += (H.level - H.levelSlow) * (1 - Math.exp(-dt / 2.0));
  H.levelLong += (H.level - H.levelLong) * (1 - Math.exp(-dt / 12.0));
  levelHist.push({ t: now, v: db });
  while (levelHist.length && now - levelHist[0].t > 8000) levelHist.shift();

  // band levels, and "flux" = how sharply they just rose (onsets / beats)
  let maxB = -200;
  for (let b = 0; b < N_BANDS; b++) {
    const [b0, b1] = bandEdges[b];
    let p = 0;
    for (let k = b0; k <= b1; k++) p += power(freqDb[k]);
    bands[b] = 10 * Math.log10(p / (b1 - b0 + 1) + 1e-14);
    maxB = Math.max(maxB, bands[b]);
  }
  const floorDb = maxB - 50;                                      // ignore noise far below the loudest band
  let flux = 0;
  for (let b = 0; b < N_BANDS; b++) {
    const bdb = Math.max(bands[b], floorDb);
    flux += Math.min(10, Math.max(0, bdb - Math.max(prevBandDb[b], floorDb) - 2.5)) * (b < 6 ? 2 : 1);
    prevBandDb[b] = bdb;
  }
  flux /= N_BANDS + 6;
  onsets.push({ t: now, v: flux });
  while (onsets.length && now - onsets[0].t > 10000) onsets.shift();

  // EQ bars
  for (let i = 0; i < H.eq.length; i++) {
    const b = Math.min(N_BANDS - 1, Math.floor(((i + 0.5) / H.eq.length) * N_BANDS));
    H.eq[i] = lerp(H.eq[i], clamp((bands[b] + 105) / 60, 0, 1), 0.5);
  }

  // kick drum (40–150 Hz jumps)
  let lp = 0;
  const kLo = binOf(40), kHi = binOf(150);
  for (let k = kLo; k <= kHi; k++) lp += amp(freqDb[k]);
  lp /= kHi - kLo + 1;
  if (lp > lowAvg * 1.5 && lp > 2e-4 && now - lastKick > 220) { lastKick = now; H.kick = 1; H.kickHit = true; }
  lowAvg += (lp - lowAvg) * (1 - Math.exp(-dt / 0.35));
  H.kick = Math.max(0, H.kick - dt * 5);

  // tone features for the backup genre guesser (smoothed over ~5 s)
  if (H.levelAvg > 0.12) {
    let num = 0, den = 0;
    for (let k = binOf(60); k <= binOf(10000); k++) { const m = amp(freqDb[k]); num += m * k * binHz; den += m; }
    const centroid = den > 0 ? num / den : 0;                     // brightness
    const mean = (lo, hi) => { let s = 0; const a = binOf(lo), b = binOf(hi); for (let k = a; k <= b; k++) s += Math.max(freqDb[k], -140); return s / (b - a + 1); };
    const tilt = mean(40, 250) - mean(2000, 8000);                // bass vs treble
    let logSum = 0, linSum = 0, cnt = 0;
    for (let k = binOf(500); k <= binOf(8000); k++) { const m = amp(freqDb[k]) + 1e-9; logSum += Math.log(m); linSum += m; cnt++; }
    const flat = Math.exp(logSum / cnt) / (linSum / cnt);         // noisiness (distorted guitars are high)

    featAge += dt;
    const a = Math.max(dt / featAge, 1 - Math.exp(-dt / 5));
    const F = H.feat;
    if (!H.featReady) { Object.assign(F, { centroid, tilt, flat, flux }); H.featReady = true; }
    else { F.centroid += (centroid - F.centroid) * a; F.tilt += (tilt - F.tilt) * a; F.flat += (flat - F.flat) * a; F.flux += (flux - F.flux) * a; }
  }
}

/* ---------------- twice a second: tempo ---------------- */

export function updateTempo(now) {
  const H = hearing;
  if (!H.listening) return;
  const tp = estimateTempo(now);
  if (tp && tp.strength > 0.2 && tp.bpm > 0) {
    let nb = tp.bpm;                                              // stay in the octave we're tracking
    if (H.bpm) { while (nb < H.bpm * 0.75) nb *= 2; while (nb > H.bpm * 1.5) nb /= 2; }
    bpmRaw.push(nb); if (bpmRaw.length > 5) bpmRaw.shift();
    const med = [...bpmRaw].sort((a, b) => a - b)[Math.floor(bpmRaw.length / 2)];
    H.bpm = H.bpm ? H.bpm * 0.6 + med * 0.4 : med;
    while (H.bpm < 72) H.bpm *= 2; while (H.bpm >= 165) H.bpm /= 2;
  }
  if (tp) H.rhythm = H.rhythm * 0.5 + tp.strength * 0.5;
  // dynamics: how much the loudness varies (dB) over ~8 s
  if (levelHist.length >= 30) {
    let m = 0; levelHist.forEach((e) => (m += e.v)); m /= levelHist.length;
    let v = 0; levelHist.forEach((e) => (v += (e.v - m) ** 2));
    H.feat.dyn = Math.sqrt(v / levelHist.length);
  }
}

// Tempo from the autocorrelation of the onset pattern over the last 8 s.
function estimateTempo(now) {
  const GR = 50, SECS = 8, N = GR * SECS;
  if (onsets.length < 60 || now - onsets[0].t < 4500) return null;
  const grid = new Float32Array(N), t0 = now - SECS * 1000;
  for (const e of onsets) { const i = Math.floor(((e.t - t0) / 1000) * GR); if (i >= 0 && i < N && e.v > grid[i]) grid[i] = e.v; }
  let mean = 0; for (let i = 0; i < N; i++) mean += grid[i]; mean /= N;
  let e0 = 0; for (let i = 0; i < N; i++) { grid[i] -= mean; e0 += grid[i] * grid[i]; }
  if (e0 < 1e-6) return { bpm: 0, strength: 0 };
  const lagMin = Math.floor((GR * 60) / 200), lagMax = Math.ceil((GR * 60) / 55);
  const r = new Float32Array(lagMax * 2 + 3);
  for (let l = 1; l < r.length && l < N / 2; l++) {
    let s = 0; for (let i = 0; i + l < N; i++) s += grid[i] * grid[i + l];
    r[l] = (s / e0) * Math.sqrt(N / (N - l));
  }
  let best = -Infinity, bestLag = 0;
  for (let l = lagMin; l <= lagMax; l++) {
    const prior = Math.exp(-0.5 * Math.pow(Math.log2((GR * 60) / l / 112) / 0.9, 2)); // prefer ~112 BPM
    const sc = (r[l] + 0.25 * (r[l * 2] || 0)) * prior;
    if (sc > best) { best = sc; bestLag = l; }
  }
  if (!bestLag) return { bpm: 0, strength: 0 };
  const y0 = r[bestLag - 1], y1 = r[bestLag], y2 = r[bestLag + 1], den = y0 - 2 * y1 + y2;
  const off = den !== 0 ? clamp((0.5 * (y0 - y2)) / den, -0.5, 0.5) : 0;
  let meanR = 0; for (let l = lagMin; l <= lagMax; l++) meanR += r[l]; meanR /= lagMax - lagMin + 1;
  return { bpm: (GR * 60) / (bestLag + off), strength: clamp((r[bestLag] - meanR) * 3, 0, 1) };
}
