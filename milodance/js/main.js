/* =====================================================================
   MILO DANCE — START HERE
   Loads Milo and his animations, then runs everything every frame.

   Where things live:
     settings.js     genres, which moves each genre uses, sensitivity, file paths
     animations.js   animation files Milo can dance (drop files in animations/)
     js/moves.js     the code-made dance moves
     js/combos.js    the leg + arm pieces that get mixed into random combos
     js/genre.js     genre detection (AI model + backup)
     js/audio.js     listening (mic / shared tab), loudness, beat, tempo
     js/brain.js     when Milo rests, startles, dances, and which move is next
     js/dancer.js    beat clock and posing
     js/rig.js       Milo's skeleton and loading animation files
     js/scene.js     the 3D stage
     js/ui.js        buttons, menus and sounds
   ===================================================================== */
import { GENRES, GROOVES, FILES } from "../settings.js";
import { setupRig } from "./rig.js";
import { loadAnimations, loaded, failed, menuNames } from "./dances.js";
import { hearing, updateAudio } from "./audio.js";
import { ai, genre, backupGuess } from "./genre.js";
import { brain, updateBrain, slowUpdate, setMove, pickByHand, comboByHand } from "./brain.js";
import { beat, updateDancer } from "./dancer.js";
import { createStage, STAGE } from "./scene.js";
import { buildMoveMenu, updateUI, toast } from "./ui.js";

const stage = createStage(document.getElementById("milo-canvas-wrap"), document.getElementById("milo-canvas"));
let rig = null;

async function loadMilo() {
  try {
    rig = setupRig(await stage.loadModel(FILES.model));
  } catch (e) {
    console.error(e);
    toast("Couldn't load Milo.");
    return;
  }
  await loadAnimations(rig);
  stage.scene.add(rig.dancer);
  buildMoveMenu();
  setMove("idle");
  window.__miloReady = true;
}

let last = performance.now(), lastSlow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (hearing.listening) {
    updateAudio(dt, now);
    updateBrain(dt, now);
    if (now - lastSlow > 500) { lastSlow = now; slowUpdate(now); }
  }
  updateUI();

  const lift = rig ? updateDancer(rig, dt, now) : 0;
  const inMusic = hearing.listening && brain.state === "music";
  stage.update(dt, {
    color: inMusic ? (genre.current ? GENRES[genre.current].color : STAGE.waitingColor) : null,
    tint: genre.current ? (GROOVES[genre.current] || { tint: 0 }).tint : 0.18 / STAGE.tintStrength,
    kick: hearing.kick, lift,
  });
}

loadMilo();
requestAnimationFrame(frame);

// For testing from the browser console, e.g.  milo.setMove("floss")
window.milo = {
  setMove: pickByHand,
  newCombo: comboByHand,
  get moves() { return menuNames(); },
  genres: Object.keys(GENRES),
  get animations() { return { loaded: [...loaded], failed: [...failed] }; },
  get state() {
    return { state: brain.state, currentMove: brain.move, currentGenre: genre.current, bpm: hearing.bpm, danceBpm: beat.bpm,
      rhythm: hearing.rhythm, level: hearing.levelAvg, energy: brain.energy, feat: { ...hearing.feat },
      probs: genre.probs && { ...genre.probs }, listening: hearing.listening };
  },
  get ml() { return { state: ai.state, music: ai.music, speech: ai.speech, mood: ai.mood, strength: ai.strength, genre: ai.genre, top: ai.top }; },
  _classify: backupGuess,
  _override: null,
};
