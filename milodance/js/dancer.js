/* =====================================================================
   DANCING
   Keeps a beat clock locked to the music, asks the current move for a
   pose, adds the genre's groove (bounce, head nod, sway, swing) and
   poses Milo. You shouldn't need to edit this file.
   ===================================================================== */
import { GROOVES } from "../settings.js";
import { MOVES, REST_POSE, POSE_KEYS, TAU } from "./moves.js";
import { mirrorPose } from "./combos.js";
import { clipOf, speedOf } from "./dances.js";
import { hearing } from "./audio.js";
import { genre } from "./genre.js";
import { brain, grooving, onPhrase } from "./brain.js";
import { updateRig } from "./rig.js";

const NO_GROOVE = { rate: 1, amp: 1, swing: 0, bounce: 0, nod: 0, sway: 0, tint: 0 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const beat = { beats: 0, bpm: 100 };
let lastPhrase = -1, yaw = 0, spinRate = 0;
const pose = { ...REST_POSE };

export function updateDancer(rig, dt, now) {
  const inMusic = hearing.listening && brain.state === "music";

  // beat clock: the song's tempo folded into a comfortable dance range, nudged onto kicks
  let target = hearing.bpm || 100;
  while (target > 150) target /= 2; while (target < 70) target *= 2;
  beat.bpm += (target - beat.bpm) * 0.02;
  const G = grooving() ? GROOVES[genre.current] || NO_GROOVE : NO_GROOVE;
  const bpmNow = inMusic ? beat.bpm : brain.move === "idle" ? 60 : 110;
  beat.beats += (dt * bpmNow * G.rate) / 60;
  const phrase = Math.floor(beat.beats / (brain.energy > 2.2 ? 4 : 8));     // busy songs change every 4 beats
  if (phrase !== lastPhrase) { lastPhrase = phrase; onPhrase(); }
  if (hearing.kickHit && inMusic && hearing.rhythm > 0.25 && G.rate === 1) {
    const err = ((beat.beats + 0.5) % 1) - 0.5; beat.beats -= err * 0.18;
  }

  // swing: delay every off-beat 8th note
  const b8 = beat.beats * 2, base8 = Math.floor(b8), sw = 0.5 + G.swing / 2;
  let f8 = b8 - base8;
  f8 = f8 < sw ? (f8 / sw) * 0.5 : 0.5 + ((f8 - sw) / (1 - sw)) * 0.5;
  const ph = ((base8 + f8) / 2) * TAU;

  // the move's pose, scaled by the genre's "amp"
  const en = 0.75 + 0.55 * (inMusic ? hearing.levelAvg : 0.4);
  const fn = MOVES[brain.move] || MOVES.idle;
  let move = fn({ ph, t: now / 1000, kick: hearing.kick, en, bpm: bpmNow * G.rate });
  if (brain.mirror) move = mirrorPose(move);
  const want = { ...REST_POSE };
  for (const k in move) want[k] = k === "spin" ? move[k] : REST_POSE[k] + (move[k] - REST_POSE[k]) * G.amp;

  // groove layer on top
  const onBeat = Math.max(0, Math.sin(ph));
  want.hy -= G.bounce * onBeat; want.kR += G.bounce * onBeat * 1.2; want.kL += G.bounce * onBeat * 1.2;
  want.hdx += G.nod * onBeat;
  want.hry += G.sway * Math.sin(ph * 0.5); want.hrz += G.sway * 0.4 * Math.sin(ph * 0.5);
  // accent: a happy hop with arms up
  if (brain.accent > 0) {
    const a = Math.sin(Math.min(1, (1 - brain.accent) * 1.6) * Math.PI);
    want.hy += a * 1.1; want.aRu += a * 1.6; want.aLu += a * 1.6; want.hdx -= a * 0.2;
  }
  Object.assign(want, window.milo && window.milo._override);
  const k = 1 - Math.exp(-dt * 10);
  for (const key of POSE_KEYS) pose[key] += (want[key] - pose[key]) * k;

  // spinning is added up separately so Milo never "unwinds"
  spinRate += (pose.spin - spinRate) * (1 - Math.exp(-dt * 6));
  yaw += spinRate * dt;
  if (Math.abs(want.spin) < 0.01 && Math.abs(spinRate) < 0.4) yaw += (Math.round(yaw / TAU) * TAU - yaw) * (1 - Math.exp(-dt * 3));
  rig.dancer.rotation.y = yaw;

  // animation clips play at their speed, following the tempo a little while music plays
  const clip = clipOf[brain.move] || null;
  const speed = (clip ? speedOf[clip] : 1) * (inMusic ? clamp(beat.bpm / 115, 0.8, 1.25) : 1);
  updateRig(rig, pose, dt, clip, speed, inMusic ? hearing.kick : 0);

  return Math.max(0, pose.hy) * rig.unit * rig.dancer.scale.y;   // how high Milo is (for the shadow)
}
