/* =====================================================================
   MILO DANCE — SETTINGS
   Everything you're likely to want to change is in this file.
   (Drop-in animation files are listed in animations.js.)
   ===================================================================== */

// ---------------------------------------------------------------------
// GENRES
//   label:  the name shown on the page
//   color:  stage tint and glow while this genre plays
//   moves:  dances Milo picks from for this genre. Use names from
//           js/moves.js or from animations.js. (Milo also mixes in
//           random leg + arm combos, see COMBO_CHANCE below.)
// ---------------------------------------------------------------------
export const GENRES = {
  electronic: { label: "Electronic / EDM", color: "#00A2E8", moves: ["fast shuffle", "running man", "robot", "floss", "footwork", "breakdance", "bounce"] },
  hiphop:     { label: "Hip-Hop / Rap",    color: "#8e5bd9", moves: ["bounce", "swag", "running man", "moonwalk", "breakdance", "floss", "aye"] },
  pop:        { label: "Pop",              color: "#ef5da8", moves: ["disco", "floss", "aye", "clap", "jazz", "sprinkler", "wave"] },
  rock:       { label: "Rock",             color: "#e8743b", moves: ["air guitar", "headbang", "pogo", "twist", "chicken", "fast"] },
  metal:      { label: "Metal",            color: "#d33d3d", moves: ["headbang", "pogo", "air guitar", "fast", "footwork"] },
  classical:  { label: "Classical",        color: "#9a7b4f", moves: ["ballet", "around", "wave"] },
  jazz:       { label: "Jazz",             color: "#2fa68a", moves: ["charleston", "jazz", "twist", "moonwalk", "singing", "clap"] },
  latin:      { label: "Latin",            color: "#f0a020", moves: ["salsa", "twist", "clap", "chicken", "disco"] },
  rnb:        { label: "R&B / Soul",       color: "#c0568a", moves: ["singing", "bounce", "swag", "moonwalk", "clap"] },
  folk:       { label: "Folk / Acoustic",  color: "#7a9a3c", moves: ["two step", "clap", "wave", "chicken"] },
  funk:       { label: "Funk / Disco",     color: "#c79a00", moves: ["disco", "jazz", "clap", "bounce", "moonwalk"] },
  reggae:     { label: "Reggae",           color: "#2e9e44", moves: ["swag", "wave", "two step", "bounce"] },
  country:    { label: "Country",          color: "#b5651d", moves: ["two step", "clap", "chicken"] },
  blues:      { label: "Blues",            color: "#3f6fd1", moves: ["swag", "singing", "moonwalk"] },
  world:      { label: "World / Afrobeat", color: "#14a3a3", moves: ["salsa", "clap", "twist", "aye"] },
  ambient:    { label: "Ambient / Chill",  color: "#5aa9c8", moves: ["wave", "singing", "around"] },
};

// ---------------------------------------------------------------------
// GROOVES: how each genre "feels", layered on top of whatever move plays.
//   rate:   beat speed (0.5 = half-time)        amp:   size of the moves
//   swing:  0 straight … 0.33 swung (jazz)     bounce: knee bounce on the beat
//   nod:    head nod on the beat                sway:  hip sway
//   tint:   how strongly the stage takes on the genre colour
// ---------------------------------------------------------------------
export const GROOVES = {
  electronic: { rate: 1,   amp: 1.1,  swing: 0,    bounce: 0.22, nod: 0.08, sway: 0,    tint: 0.16 },
  hiphop:     { rate: 1,   amp: 1.0,  swing: 0.12, bounce: 0.18, nod: 0.22, sway: 0.04, tint: 0.16 },
  pop:        { rate: 1,   amp: 1.05, swing: 0,    bounce: 0.14, nod: 0.06, sway: 0.05, tint: 0.14 },
  rock:       { rate: 1,   amp: 1.15, swing: 0,    bounce: 0.10, nod: 0.24, sway: 0,    tint: 0.14 },
  metal:      { rate: 1,   amp: 1.25, swing: 0,    bounce: 0.06, nod: 0.34, sway: 0,    tint: 0.18 },
  classical:  { rate: 0.5, amp: 0.8,  swing: 0,    bounce: 0,    nod: 0,    sway: 0.06, tint: 0.10 },
  jazz:       { rate: 1,   amp: 1.0,  swing: 0.33, bounce: 0.08, nod: 0.10, sway: 0.05, tint: 0.12 },
  latin:      { rate: 1,   amp: 1.05, swing: 0.05, bounce: 0.08, nod: 0.04, sway: 0.16, tint: 0.16 },
  rnb:        { rate: 1,   amp: 0.9,  swing: 0.15, bounce: 0.12, nod: 0.14, sway: 0.08, tint: 0.12 },
  folk:       { rate: 1,   amp: 0.95, swing: 0.05, bounce: 0.12, nod: 0.06, sway: 0.04, tint: 0.10 },
  funk:       { rate: 1,   amp: 1.05, swing: 0.1,  bounce: 0.16, nod: 0.16, sway: 0.06, tint: 0.16 },
  reggae:     { rate: 1,   amp: 0.9,  swing: 0.1,  bounce: 0.10, nod: 0.12, sway: 0.10, tint: 0.14 },
  country:    { rate: 1,   amp: 1.0,  swing: 0.1,  bounce: 0.14, nod: 0.06, sway: 0.03, tint: 0.12 },
  blues:      { rate: 1,   amp: 0.85, swing: 0.3,  bounce: 0.06, nod: 0.12, sway: 0.08, tint: 0.12 },
  world:      { rate: 1,   amp: 1.05, swing: 0.05, bounce: 0.14, nod: 0.08, sway: 0.12, tint: 0.14 },
  ambient:    { rate: 0.5, amp: 0.7,  swing: 0,    bounce: 0,    nod: 0.03, sway: 0.08, tint: 0.10 },
};

// ---------------------------------------------------------------------
// MOVE ENERGY: 0 calm … 3 wild. Loud, busy parts of a song pick
// high-energy moves; breakdowns pick calm ones. Moves not listed count as 2.
// (Drop-in animations set their own energy in animations.js.)
// ---------------------------------------------------------------------
export const MOVE_ENERGY = {
  idle: 0, wave: 1, around: 1, singing: 1, ballet: 1, clap: 1.5, swag: 1.5, "two step": 1.5,
  moonwalk: 2, salsa: 2, jazz: 2, chicken: 2, robot: 2, disco: 2, twist: 2, bounce: 2, sprinkler: 2,
  floss: 2.5, charleston: 2.5, "air guitar": 2.5,
  aye: 3, fast: 3, "fast shuffle": 3, footwork: 3, breakdance: 3, headbang: 3, "running man": 3, pogo: 3,
};

// ---------------------------------------------------------------------
// HOW MILO BEHAVES
// ---------------------------------------------------------------------
export const BEHAVIOUR = {
  startleMove: "run",        // played on a sudden loud bang
  listeningMove: "wave",     // played while the first seconds of a song are analysed
  analysisSeconds: 4,        // music needed before a genre is shown
  changeEvery: [5, 9],       // seconds between dance changes (random in this range)
  comboChance: 0.55,         // chance a change is a freshly mixed leg+arm combo
  wildcardChance: 0.3,       // chance a named move comes from another genre's list
  manualSeconds: 15,         // how long a move picked in the menu stays before auto-dancing resumes
};

// Default sensitivity (also adjustable in the gear menu). 0–1 loudness.
export const SENSITIVITY = { quiet: 0.2, music: 0.3, startle: 0.25 };

// ---------------------------------------------------------------------
// FILES (relative to milodance.html)
// ---------------------------------------------------------------------
export const FILES = {
  model: "milodance/milo.glb",               // Milo, rigged, with his built-in animations
  animationsFolder: "milodance/animations/", // where drop-in animation files live
  // The AI genre model. "milo-assets" next to the page is tried first, then Google's servers.
  aiWasm: ["milo-assets/wasm", "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@0.10.20/wasm"],
  aiModel: ["milo-assets/yamnet.tflite", "https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite"],
};
