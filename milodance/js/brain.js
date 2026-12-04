/* =====================================================================
   MILO'S BRAIN
   Decides what Milo is doing:
     idle      → resting, waiting for music
     startled  → a sudden loud bang (plays the startle move)
     music     → dancing; picks moves for the genre and the song's energy
   Tune the numbers in settings.js (BEHAVIOUR / SENSITIVITY), not here.
   ===================================================================== */
import { GENRES, BEHAVIOUR, SENSITIVITY } from "../settings.js";
import { hearing, updateTempo, forgetSong } from "./audio.js";
import { ai, genre, updateGenre, resetGenre } from "./genre.js";
import { exists, energyOf, menuNames, newCombo } from "./dances.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rand = (a, b) => a + Math.random() * (b - a);

export const sens = { ...SENSITIVITY };           // the gear menu changes these
export const events = new EventTarget();          // "move", "state", "genre" (the page listens)
const emit = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));

export const brain = {
  state: "idle", move: "idle", mirror: false,
  manualUntil: 0,          // a move picked from the menu holds until then
  energy: 2,               // the song's current energy, 0..3
  accent: 0,               // 1 → a happy hop (genre found / the beat drops), fades to 0
  musicSeconds: 0,
  wantsChange: false,      // change move at the start of the next musical phrase
};
let loudFor = 0, quietFor = 0, startleLeft = 0, nextChangeAt = 0, changeAskedAt = 0;
let lowSince = 0, lastDrop = 0, lastAi = 0;
const recent = [];

/* ---------------- moves ---------------- */

export function setMove(name, how = "auto") {
  if (!exists(name)) return;
  brain.move = name;
  brain.mirror = how === "auto" && Math.random() < 0.5;
  brain.wantsChange = false;
  nextChangeAt = performance.now() + rand(...BEHAVIOUR.changeEvery) * 1000;
  emit("move", { name, how });
}

// The visitor picked a move in the menu.
export function pickByHand(name) {
  brain.manualUntil = hearing.listening ? performance.now() + BEHAVIOUR.manualSeconds * 1000 : Infinity;
  setMove(name, "manual");
}
export function comboByHand() {
  const g = genre.current || ["pop", "electronic", "hiphop", "latin", "funk", "rock"][Math.floor(Math.random() * 6)];
  pickByHand(newCombo(g, rand(1, 3), brain.move));
}
const handsOff = () => performance.now() > brain.manualUntil;

// Choose the next move for a genre, preferring the song's energy and moves not seen lately.
export function chooseMove(g, want = brain.energy) {
  if (Math.random() < BEHAVIOUR.comboChance) return newCombo(g, want, brain.move);
  const own = GENRES[g].moves.filter(exists);
  if (Math.random() < BEHAVIOUR.wildcardChance) {
    const wild = menuNames().filter((m) => !own.includes(m) && !recent.includes(m) && m !== BEHAVIOUR.startleMove && energyOf(m) > 0);
    if (wild.length) return remember(wild[Math.floor(Math.random() * wild.length)]);
  }
  let pool = own.filter((m) => m !== brain.move && !recent.includes(m));
  if (!pool.length) pool = own.filter((m) => m !== brain.move);
  if (!pool.length) return own[0] || "idle";
  const w = pool.map((m) => Math.pow(1 / (1 + Math.abs(energyOf(m) - want) * 1.6), 2));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return remember(pool[i]); }
  return remember(pool[pool.length - 1]);
}
function remember(m) { recent.push(m); if (recent.length > 5) recent.shift(); return m; }

// Called by the beat clock at the start of each phrase (every 4 or 8 beats).
export function onPhrase() {
  if (brain.wantsChange && grooving()) setMove(chooseMove(genre.current));
}
export const grooving = () => hearing.listening && brain.state === "music" && !!genre.current && handsOff();

/* ---------------- every frame ---------------- */

function startMusic(now) {
  setState("music");
  brain.musicSeconds = 0; quietFor = 0;
  resetGenre();
  if (handsOff()) setMove(BEHAVIOUR.listeningMove);
}
function setState(s) { brain.state = s; emit("state", { state: s }); }

export function updateBrain(dt, now) {
  const H = hearing;
  if (!H.listening) return;
  const spiked = H.level - H.levelSlow > sens.startle && H.level > sens.music;

  if (brain.state === "idle") {
    if (spiked) {
      setState("startled"); startleLeft = 1.5; loudFor = 0;
      if (handsOff()) setMove(BEHAVIOUR.startleMove);
    } else if (H.levelAvg > sens.music && !ai.talking) {
      loudFor += dt;
      if (loudFor > 1.2) startMusic(now);
    } else loudFor = 0;

  } else if (brain.state === "startled") {
    startleLeft -= dt;
    if (H.levelAvg > sens.music) loudFor += dt;
    if (startleLeft <= 0) {
      if (loudFor > 1.0) startMusic(now);
      else { setState("idle"); loudFor = 0; if (handsOff()) setMove("idle"); }
    }

  } else if (brain.state === "music") {
    brain.musicSeconds += dt;
    if (H.levelAvg < sens.quiet || ai.talking) quietFor += dt; else quietFor = 0;   // silence or talking → rest
    if (quietFor > 2.5) {
      setState("idle"); loudFor = 0;
      resetGenre(); forgetSong();
      if (handsOff()) setMove("idle");
      emit("genre", null);
    } else if (genre.current && handsOff()) {
      // louder than usual = more energy; breakdowns = calmer
      const rel = H.levelAvg - H.levelLong;
      let want = clamp(2 + rel * 14 + (H.rhythm - 0.5), 0.5, 3);
      if (ai.mood != null) want = 0.45 * want + 0.55 * ai.mood;       // AI mood: happy/exciting vs sad/tender
      brain.energy += (want - brain.energy) * (1 - Math.exp(-dt / 1.5));
      if (rel < -0.035) lowSince = now;
      if (rel > 0.05 && now - lowSince < 6000 && now - lastDrop > 8000) {   // the beat drops
        lastDrop = now; brain.accent = 1; setMove(chooseMove(genre.current, 3));
      } else if (now > nextChangeAt && !brain.wantsChange) { brain.wantsChange = true; changeAskedAt = now; }
      if (brain.wantsChange && now - changeAskedAt > 7000) setMove(chooseMove(genre.current));  // no clear phrase
    }
  }
  if (brain.manualUntil !== 0 && now > brain.manualUntil) brain.manualUntil = 0;
  brain.accent = Math.max(0, brain.accent - dt * 1.6);
}

/* ---------------- twice a second ---------------- */

export function slowUpdate(now) {
  if (!hearing.listening) return;
  updateTempo(now);
  if (now - lastAi > 950) { lastAi = now; ai.listen(); }
  if (brain.state !== "music") return;
  if (updateGenre(now, hearing, brain.musicSeconds, BEHAVIOUR.analysisSeconds)) {
    brain.accent = 1;                                       // perk up when the genre is found / changes
    if (handsOff()) setMove(chooseMove(genre.current));
    window.dispatchEvent(new CustomEvent("milo-genre", { detail: { genre: genre.current, label: GENRES[genre.current].label, bpm: Math.round(hearing.bpm), probabilities: { ...genre.probs } } }));
  }
  emit("genre", genre.current ? { key: genre.current, ranked: genre.ranked } : brain.musicSeconds > BEHAVIOUR.analysisSeconds + 6 ? { unclear: true } : null);
}

// Audio started or stopped: start fresh.
export function resetBrain() {
  brain.manualUntil = 0; brain.musicSeconds = 0; brain.accent = 0; brain.energy = 2;
  loudFor = quietFor = 0;
  resetGenre();
  setState("idle");
  setMove("idle");
}
