/* =====================================================================
   MILO IN THE MII PLAZA
   A small 3D Milo for the plaza page (lobby.html). He uses the same
   skeleton, moves, combos and animation clips as the Dance Milo Dance
   page, drawn into his own little see-through canvas that the plaza
   moves around like a Mii.
   The plaza script (plaza/avatar-lobby.js) loads this file; you
   shouldn't need to edit it.
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FILES } from "../settings.js";
import { setupRig, updateRig } from "./rig.js";
import { MOVES, REST_POSE, POSE_KEYS, TAU } from "./moves.js";
import { mirrorPose, makeCombo } from "./combos.js";
import { loadAnimations, clipOf, speedOf } from "./dances.js";
import { webglAvailable } from "./softrender.js";

const SKIP = ["idle", "walk", "run"];              // never picked as a "dance"
const COMBO_GENRES = ["pop", "electronic", "hiphop", "latin", "funk", "rock", "rnb"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function createPlazaMilo({ width = 150, height = 196 } = {}) {
  if (!webglAvailable()) throw new Error("WebGL is turned off in this browser");
  const canvas = document.createElement("canvas");
  canvas.className = "al-milo-canvas";
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 4, 3); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 1.0); fill.position.set(-3, 1.5, -2); scene.add(fill);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
  camera.position.set(0, 1.5, 6.2);
  camera.lookAt(0, 1.45, 0);

  const gltf = await new GLTFLoader().loadAsync(new URL(FILES.model, document.baseURI).href);
  const rig = setupRig(gltf);
  await loadAnimations(rig);
  scene.add(rig.dancer);

  const pose = { ...REST_POSE };
  let cur = null, yaw = 0, spinRate = 0;

  // d: a move name, or { name, fn, mirror, bpm } (the plaza passes these for dance parties)
  function play(d) {
    if (typeof d === "string") d = { name: d };
    const name = d.name || "dance";
    const fn = d.fn || MOVES[name] || MOVES.idle;
    cur = { name, fn, mirror: !!d.mirror, bpm: d.bpm || 110, clip: d.fn ? null : clipOf[name] || null, dancing: !SKIP.includes(name) };
    return cur;
  }
  play("idle");

  // A random dance from everything Milo knows: moves, animation clips, and new combos.
  function randomDance(bpm = 96 + Math.random() * 32) {
    if (Math.random() < 0.3) {
      const c = makeCombo(pick(COMBO_GENRES), 1 + Math.random() * 2);
      return { name: c.name, fn: c.fn, bpm };
    }
    const names = Object.keys(MOVES).filter((n) => !SKIP.includes(n) && (MOVES[n].length || clipOf[n]));
    return { name: pick(names), bpm, mirror: Math.random() < 0.5 };
  }

  // facing: radians (0 = toward you). Call every frame.
  function update(dt, facing = 0) {
    const t = performance.now() / 1000;
    const beats = (t * cur.bpm) / 60, f = beats % 1;
    const ph = beats * TAU, kick = cur.dancing ? Math.exp(-f * 6) : 0;
    let move = cur.fn({ ph, t, kick, en: 1, bpm: cur.bpm });
    if (cur.mirror) move = mirrorPose(move);
    const want = { ...REST_POSE, ...move };
    if (cur.dancing) {                                       // a little groove on the beat
      const on = Math.max(0, Math.sin(ph));
      want.hy -= 0.15 * on; want.kR += 0.18 * on; want.kL += 0.18 * on; want.hdx += 0.1 * on;
    }
    const k = 1 - Math.exp(-dt * 10);
    for (const key of POSE_KEYS) pose[key] += (want[key] - pose[key]) * k;
    spinRate += (pose.spin - spinRate) * (1 - Math.exp(-dt * 6));
    yaw += spinRate * dt;
    if (Math.abs(want.spin) < 0.01 && Math.abs(spinRate) < 0.4) yaw += (Math.round(yaw / TAU) * TAU - yaw) * (1 - Math.exp(-dt * 3));
    rig.dancer.rotation.y = facing + yaw;

    const speed = cur.clip ? (speedOf[cur.clip] || 1) * (cur.dancing ? clamp(cur.bpm / 115, 0.8, 1.25) : 1.1) : 1;
    updateRig(rig, pose, dt, cur.clip, speed, kick);
    renderer.render(scene, camera);
  }

  return { canvas, play, randomDance, update, has: (n) => !!MOVES[n], get current() { return cur; } };
}
