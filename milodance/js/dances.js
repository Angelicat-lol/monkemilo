/* =====================================================================
   THE DANCE LIBRARY
   Puts every dance in one list: the code-made moves (moves.js), the
   random combos (combos.js) and the animation clips (animations.js).
   You shouldn't need to edit this file — edit those three instead.
   ===================================================================== */
import { MOVES } from "./moves.js";
import { makeCombo } from "./combos.js";
import { ANIMATIONS } from "../animations.js";
import { GENRES, MOVE_ENERGY, FILES } from "../settings.js";
import { addClip, loadAnimationFile } from "./rig.js";

const combos = [];          // names of the combos made so far
export const clipOf = {};   // dance name → animation clip it plays (if any)
export const speedOf = {};  // dance name → clip playback speed
export const loaded = [];   // names of animations that loaded
export const failed = [];   // { name, reason } for animations that didn't
const library = [];         // loaded clips, kept so other characters (the plaza's Miis) can use them too

export const energyOf = (name) => MOVE_ENERGY[name] ?? 2;
export const exists = (name) => !!MOVES[name];
// The dances shown in the gear menu (combos aren't listed; there's a "New combo" button).
export const menuNames = () => Object.keys(MOVES).filter((m) => !combos.includes(m));

// Load everything in animations.js. Missing or broken files are skipped (see the console).
export async function loadAnimations(rig) {
  for (const a of ANIMATIONS) {
    if (!a || !a.name) continue;
    try {
      let clip;
      if (a.clip) {
        const found = rig.builtInClips.find((c) => c.name === a.clip);
        if (!found) throw new Error(`milo.glb has no animation called "${a.clip}"`);
        clip = found.clone();
      } else if (a.file) {
        clip = await loadAnimationFile(rig, FILES.animationsFolder + a.file.split("/").map(encodeURIComponent).join("/"), a.take);
      } else throw new Error("needs a file or a clip");
      library.push({ name: a.name, clip: clip.clone(), inPlace: a.inPlace !== false });
      addClip(rig, a.name, clip, { inPlace: a.inPlace !== false });
      register(a);
      loaded.push(a.name);
    } catch (e) {
      failed.push({ name: a.name, reason: e.message || String(e) });
      console.warn(`Milo: skipped animation "${a.name}": ${e.message || e}`);
    }
  }
}

// Give another character with Milo's bone names (the plaza's 3D Miis) every loaded animation.
export function attachClips(rig) {
  for (const l of library) addClip(rig, l.name, l.clip.clone(), { inPlace: l.inPlace });
}

function register(a) {
  if (!MOVES[a.name]) MOVES[a.name] = () => ({});          // the clip does the dancing
  clipOf[a.name] = a.name;
  speedOf[a.name] = a.speed || 1;
  MOVE_ENERGY[a.name] = a.energy ?? 2;
  const list = a.genres === "all" ? Object.keys(GENRES) : Array.isArray(a.genres) ? a.genres : [];
  for (const g of list) {
    if (!GENRES[g]) { console.warn(`Milo: animation "${a.name}" lists unknown genre "${g}"`); continue; }
    if (!GENRES[g].moves.includes(a.name)) GENRES[g].moves.push(a.name);
  }
}

// A freshly mixed leg + arm + head combo. Old combos are cleaned up.
export function newCombo(genre, energy, keep) {
  const c = makeCombo(genre, energy);
  MOVES[c.name] = c.fn;
  MOVE_ENERGY[c.name] = c.energy;
  combos.push(c.name);
  while (combos.length > 40) { const old = combos.shift(); if (old !== keep && !combos.includes(old)) { delete MOVES[old]; delete MOVE_ENERGY[old]; } }
  return c.name;
}
