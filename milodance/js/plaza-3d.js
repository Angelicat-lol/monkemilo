/* =====================================================================
   THE MII PLAZA IN 3D
   One see-through 3D layer over the plaza (lobby.html) that draws every
   character: Milo himself, and a 3D Mii body for each Mii. The Mii bodies
   are built in code on a copy of Milo's skeleton, so every Milo move,
   combo and animation clip (including ones you drop into animations/)
   plays on them exactly as it does on Milo, arms and legs included.
   Each Mii's own head is the Mii picture, placed on the 3D body by the
   plaza script (so blinking and smiling still work).

   The bodies are the real Wii Mii bodies (milodance/miibody/, male and
   female). Each one is moved by an invisible copy of Milo's skeleton, so
   it copies his every move. If those files can't load, a simpler Mii-style
   body built in code is used instead.

   The plaza script (plaza/avatar-lobby.js) loads this file. The look of
   the Mii bodies can be changed in MII_LOOK below.
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FILES } from "../settings.js";
import { setupRig, updateRig } from "./rig.js";
import { MOVES, REST_POSE, POSE_KEYS, TAU } from "./moves.js";
import { mirrorPose, makeCombo } from "./combos.js";
import { loadAnimations, attachClips, clipOf, speedOf } from "./dances.js";
import { webglAvailable } from "./softrender.js";

// ---------------------------------------------------------------------
// EDITABLE: how the 3D Mii bodies look
// ---------------------------------------------------------------------
export const MII_LOOK = {
  pixelsPerUnit: 66,        // overall size: a character is 2 units tall, so 66 → about 132px at the front of the plaza
  tilt: 0.14,               // lean everyone back a little, as if the camera looks down on the plaza
  pants: "#4a4f5e",         // Wii Mii trousers
  shoes: "#5a4a40",
  // the 6 Wii skin tones, in the order Mii data stores them (used for hands and neck)
  skin: ["#ffd8ba", "#ffc290", "#de9a64", "#ffb4a0", "#ad6a3c", "#6b3e24"],
  // the Wii Mii bodies (paths from the site root's point of view, like settings.js)
  bodyFiles: { male: "milodance/miibody/maleBody.fbx", female: "milodance/miibody/femaleBody.fbx" },
  bodyScale: 0.9,           // Wii body size next to Milo (the Wii body is 1.2 tall to the top of the neck)
  hands: "skin",            // hand colour: "skin" (the Mii's skin tone), "shirt", or a colour like "#ffffff"
  // where the Mii head picture sits: its centre this far above the body's neck joint
  // (Wii body units; for the simpler built-in body it's Milo's skeleton units)
  headAboveNeck: 0.36,
  headAboveNeckSimple: 0.27,
};

const SKIP = ["idle", "walk", "run"];                    // not picked as "dances"
const COMBO_GENRES = ["pop", "electronic", "hiphop", "latin", "funk", "rock", "rnb"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const MILO_HEIGHT = 1.70;                                 // Milo's height in his own file's units

export async function createStage(host) {
  if (!webglAvailable()) throw new Error("3D graphics are turned off in this browser");

  /* ---------------- the see-through 3D layer ---------------- */
  const canvas = document.createElement("canvas");
  canvas.className = "al-stage3d";
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const actors = host.querySelector(".al-actors");         // just under the Miis' name tags and bubbles
  (actors ? actors.parentNode : host).insertBefore(canvas, actors);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d3da, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.35, 0.8, 1);
  scene.add(sun);
  // Camera in screen pixels: x right, y up (the plaza's y goes down, so it's flipped), z toward you.
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 20000);
  camera.position.z = 10000;
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.right = w; camera.bottom = -h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  /* ---------------- Milo, and a copy of his skeleton for the Miis ---------------- */
  const gltf = await new GLTFLoader().loadAsync(new URL(FILES.model, document.baseURI).href);
  gltf.scene.updateMatrixWorld(true);
  const template = captureSkeleton(gltf.scene);          // before Milo starts moving
  const miloRig = setupRig(gltf);
  await loadAnimations(miloRig);                           // also keeps the clips for the Miis
  let bodies = null;                                        // the Wii Mii bodies, if they load
  try {
    const [male, female] = await Promise.all(["male", "female"].map((k) => loadWiiBody(new URL(MII_LOOK.bodyFiles[k], document.baseURI).href)));
    bodies = { male, female };
  } catch (e) {
    console.warn("[mii-plaza] Wii Mii bodies not loaded, using the simpler body:", e.message || e);
  }

  const shadowGeo = new THREE.CircleGeometry(0.42, 24);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x28465a, transparent: true, opacity: 0.2, depthWrite: false });

  const characters = new Set();

  class Character {
    constructor(rig, { isMilo = false } = {}) {
      this.rig = rig; this.isMilo = isMilo;
      this.root = new THREE.Group();
      this.inner = new THREE.Group();
      this.inner.rotation.x = MII_LOOK.tilt;
      this.inner.add(rig.dancer);
      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.scale.set(1, 0.28, 1); sh.position.set(0, 0.02, -0.6); sh.renderOrder = -1;
      this.shadow = sh;
      this.root.add(sh, this.inner);
      scene.add(this.root);
      this.pose = { ...REST_POSE };
      this.yaw = 0; this.spinRate = 0; this.facing = 0; this.acc = 0; this.accKind = "hop";
      this.lift = 0;
      this.play("idle");
      characters.add(this);
    }
    // d: a move name, or { name, fn, mirror, bpm }
    play(d) {
      if (typeof d === "string") d = { name: d };
      const name = d.name || "dance";
      const fn = d.fn || MOVES[name] || MOVES.idle;
      this.cur = { name, fn, mirror: !!d.mirror, bpm: d.bpm || 110, clip: d.fn ? null : clipOf[name] || null, dancing: !SKIP.includes(name) };
      return this.cur;
    }
    // a quick hop ("hop") or a happy wiggle ("wiggle")
    accent(kind = "hop") { this.acc = 1; this.accKind = kind; }
    // Where on the plaza: px, py = the feet on screen, sc = size for distance, facing = radians (0 = toward you)
    place(px, py, sc, facing) {
      this.root.position.set(px, -py, py * 4);
      this.root.scale.setScalar(sc * MII_LOOK.pixelsPerUnit);
      this.facing = facing;
    }
    setVisible(v) { this.root.visible = v; }
    update(dt) {
      const t = performance.now() / 1000, cur = this.cur;
      const beats = (t * cur.bpm) / 60, f = beats % 1, ph = beats * TAU;
      const kick = cur.dancing ? Math.exp(-f * 6) : 0;
      let move = cur.fn({ ph, t, kick, en: 1, bpm: cur.bpm });
      if (cur.mirror) move = mirrorPose(move);
      const want = { ...REST_POSE, ...move };
      if (cur.dancing) {                                   // a little groove on the beat
        const on = Math.max(0, Math.sin(ph));
        want.hy -= 0.15 * on; want.kR += 0.18 * on; want.kL += 0.18 * on; want.hdx += 0.1 * on;
      }
      if (this.acc > 0) {                                  // hops and wiggles
        const a = Math.sin(Math.min(1, (1 - this.acc) * 1.6) * Math.PI);
        if (this.accKind === "hop") { want.hy += a * 1.2; want.aRu += a * 1.5; want.aLu += a * 1.5; }
        else { want.hrz += a * 0.25 * Math.sin((1 - this.acc) * 18); want.hdz += a * 0.3 * Math.sin((1 - this.acc) * 18); }
        this.acc = Math.max(0, this.acc - dt * 1.8);
      }
      const k = 1 - Math.exp(-dt * 10);
      for (const key of POSE_KEYS) this.pose[key] += (want[key] - this.pose[key]) * k;
      this.spinRate += (this.pose.spin - this.spinRate) * (1 - Math.exp(-dt * 6));
      this.yaw += this.spinRate * dt;
      if (Math.abs(want.spin) < 0.01 && Math.abs(this.spinRate) < 0.4) this.yaw += (Math.round(this.yaw / TAU) * TAU - this.yaw) * (1 - Math.exp(-dt * 3));
      this.rig.dancer.rotation.y = this.facing + this.yaw;
      const speed = cur.clip ? (speedOf[cur.clip] || 1) * (cur.dancing ? clamp(cur.bpm / 115, 0.8, 1.25) : 1.1) : 1;
      updateRig(this.rig, this.pose, dt, cur.clip, speed, kick);
      if (this.afterPose) this.afterPose();
      this.lift = Math.max(0, this.pose.hy) * this.rig.unit * this.rig.dancer.scale.y;
      this.shadow.scale.set(1 / (1 + this.lift * 1.5), 0.28 / (1 + this.lift * 1.5), 1);
    }
    // Which way the character is turned, as one of the Mii pictures' 8 angles (0 front, 2 right, 4 back, 6 left).
    frame() { const y = this.rig.dancer.rotation.y; return ((Math.round(y / (Math.PI / 4)) % 8) + 8) % 8; }
    remove() { scene.remove(this.root); characters.delete(this); }
  }

  /* ---------------- a 3D Mii ---------------- */
  class Mii extends Character {
    constructor(info) {
      const rig = buildMiiRig(template, info);
      super(rig);
      this.neck = rig.neckBone;
      this.headUp = MII_LOOK.headAboveNeckSimple;
      const body = bodies && bodies[info.female ? "female" : "male"];
      if (body) {                       // the real Wii body, driven by the (now invisible) built-in one
        this.wii = attachWiiBody(body, rig, info);
        this.neck = this.wii.head;
        this.headUp = MII_LOOK.headAboveNeck;
        this.afterPose = () => this.wii.follow();
      }
    }
    // Where the head picture goes, in the plaza's sprite box (80 x 136, feet at the bottom middle),
    // before the box is scaled for distance. Also the head's tilt in degrees.
    head() {
      const r = this.root;
      r.updateMatrixWorld(true);
      const c = this.neck.localToWorld(_v.set(0, 0, 0)).clone();
      const up = this.neck.localToWorld(_v.set(0, this.headUp, 0)).clone();
      const sc = r.scale.x / MII_LOOK.pixelsPerUnit;         // distance scale of the box
      const x = (up.x - r.position.x) / sc, y = (up.y - r.position.y) / sc;
      const tilt = Math.atan2(up.x - c.x, up.y - c.y) * 180 / Math.PI;
      return { x, y, tilt, frame: this.frame() };
    }
  }

  return {
    canvas,
    addMilo() { return new Character(miloRig, { isMilo: true }); },
    addMii(info) { return new Mii(info); },
    randomDance,
    has: (n) => !!MOVES[n],
    render(dt) {
      for (const c of characters) if (c.root.visible) c.update(dt);
      renderer.render(scene, camera);
    },
  };
}
const _v = new THREE.Vector3();

// A random dance from everything Milo knows: moves, animation clips, and new combos.
function randomDance(bpm = 96 + Math.random() * 32) {
  if (Math.random() < 0.3) {
    const c = makeCombo(pick(COMBO_GENRES), 1 + Math.random() * 2);
    return { name: c.name, fn: c.fn, bpm };
  }
  const names = Object.keys(MOVES).filter((n) => !SKIP.includes(n) && (MOVES[n].length || clipOf[n]));
  return { name: pick(names), bpm, mirror: Math.random() < 0.5 };
}

/* =====================================================================
   Building a Mii body on Milo's skeleton
   ===================================================================== */

// Remember Milo's skeleton as it is in the file (his resting T-pose).
function captureSkeleton(root) {
  let mesh = null;
  root.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
  const skel = mesh.skeleton;
  const top = skel.bones.find((b) => !b.parent || !b.parent.isBone);
  const joints = {};
  const bindInv = new THREE.Matrix4().copy(mesh.bindMatrix).invert();
  skel.bones.forEach((b, i) => {
    joints[b.name] = new THREE.Vector3().setFromMatrixPosition(skel.boneInverses[i].clone().invert()).applyMatrix4(bindInv);
  });
  return { top: top.clone(true), names: skel.bones.map((b) => b.name), inverses: skel.boneInverses.map((m) => m.clone()), joints };
}

const MAT_SHIRT = 0, MAT_PANTS = 1, MAT_SKIN = 2, MAT_SHOES = 3;

// info: { color (favorite colour), skin (0-5), heightScale (~0.85-1.15), build (~0.8-1.3) }
function buildMiiRig(T, info) {
  const top = T.top.clone(true);
  const byName = {};
  top.traverse((o) => { if (o.isBone) byName[o.name] = o; });
  const bones = T.names.map((n) => byName[n]);
  const idx = Object.fromEntries(T.names.map((n, i) => [n, i]));
  const J = (n) => T.joints["mixamorig" + n].clone();
  const B = (n) => idx["mixamorig" + n];
  const w = clamp(info.build || 1, 0.75, 1.35);

  const parts = [];
  // add a part rigidly attached to one bone, or blended by height between several (torso)
  const add = (geo, mat, bone) => {
    const n = geo.attributes.position.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (typeof bone === "function") { const [a, b, t] = bone(geo.attributes.position.getY(i)); si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = 1 - t; sw[i * 4 + 1] = t; }
      else { si[i * 4] = bone; sw[i * 4] = 1; }
    }
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    parts.push({ geo, mat });
  };
  const segment = (a, b, r1, r2, mat, bone, seg = 12) => {        // a tube from point a to point b
    const d = b.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(r2, r1, len, seg, 1, false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    add(g, mat, bone);
  };
  const ball = (p, r, mat, bone, sx = 1, sy = 1, sz = 1) => {
    const g = new THREE.SphereGeometry(r, 16, 12);
    g.scale(sx, sy, sz); g.translate(p.x, p.y, p.z);
    add(g, mat, bone);
  };

  // --- torso: a rounded shirt, wider at the bottom (Mii style), bending with the spine ---
  const hips = J("Hips"), neck = J("Neck");
  const cx = (hips.x + neck.x) / 2, cz = (hips.z + neck.z) / 2;
  const y0 = hips.y - 0.07, y1 = neck.y + 0.01, H = y1 - y0;
  const prof = [[0.0, 0.0], [0.155, 0.0], [0.175, 0.12], [0.17, 0.45], [0.15, 0.75], [0.11, 0.93], [0.06, 1.0], [0.0, 1.0]]
    .map(([r, t]) => new THREE.Vector2(r * w, y0 + t * H));
  const torso = new THREE.LatheGeometry(prof, 20);
  torso.scale(1, 1, 0.78); torso.translate(cx, 0, cz);
  const spineYs = ["Hips", "Spine", "Spine1", "Spine2"].map((n) => [B(n), J(n).y]);
  add(torso, MAT_SHIRT, (y) => {
    if (y <= spineYs[0][1]) return [spineYs[0][0], spineYs[0][0], 0];
    for (let i = 0; i < spineYs.length - 1; i++) {
      const [a, ya] = spineYs[i], [b, yb] = spineYs[i + 1];
      if (y <= yb) return [a, b, (y - ya) / (yb - ya)];
    }
    return [spineYs[3][0], spineYs[3][0], 0];
  });
  // trousers over the hips
  const pel = new THREE.SphereGeometry(0.165 * w, 18, 10, 0, TAU, Math.PI * 0.45, Math.PI * 0.55);
  pel.scale(1, 0.8, 0.8); pel.translate(cx, y0 + 0.08, cz);
  add(pel, MAT_PANTS, B("Hips"));
  // neck
  segment(neck, J("Head"), 0.045, 0.04, MAT_SKIN, B("Neck"), 10);

  // --- arms (sleeves in the favorite colour, round hands) ---
  for (const s of ["Left", "Right"]) {
    const sh = J(s + "Arm"), el = J(s + "ForeArm"), ha = J(s + "Hand");
    ball(sh, 0.058 * w, MAT_SHIRT, B(s + "Arm"));
    segment(sh, el, 0.055 * w, 0.05 * w, MAT_SHIRT, B(s + "Arm"));
    ball(el, 0.05 * w, MAT_SHIRT, B(s + "ForeArm"));
    segment(el, ha, 0.05 * w, 0.045 * w, MAT_SHIRT, B(s + "ForeArm"));
    const dir = ha.clone().sub(el).normalize();
    ball(ha.clone().addScaledVector(dir, 0.045), 0.062, MAT_SKIN, B(s + "Hand"));
  }
  // --- legs (trousers and shoes) ---
  for (const s of ["Left", "Right"]) {
    const hp = J(s + "UpLeg"), kn = J(s + "Leg"), ft = J(s + "Foot"), toe = J(s + "ToeBase");
    segment(hp, kn, 0.075 * w, 0.065 * w, MAT_PANTS, B(s + "UpLeg"));
    ball(kn, 0.065 * w, MAT_PANTS, B(s + "Leg"));
    segment(kn, ft, 0.065 * w, 0.058 * w, MAT_PANTS, B(s + "Leg"));
    const mid = ft.clone().lerp(toe, 0.55); mid.y = 0.045; mid.z += 0.03;
    ball(mid, 0.075, MAT_SHOES, B(s + "Foot"), 0.95, 0.62, 1.45);
  }

  const geo = mergeGeometries(parts.map((p) => p.geo), true);
  geo.groups.forEach((g, i) => (g.materialIndex = parts[i].mat));
  const mats = [
    new THREE.MeshLambertMaterial({ color: info.color || "#3caade" }),
    new THREE.MeshLambertMaterial({ color: MII_LOOK.pants }),
    new THREE.MeshLambertMaterial({ color: MII_LOOK.skin[info.skin | 0] || MII_LOOK.skin[0] }),
    new THREE.MeshLambertMaterial({ color: MII_LOOK.shoes }),
  ];
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  const armature = new THREE.Group();
  armature.add(top);
  group.add(armature, mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones, T.inverses.map((m) => m.clone())), new THREE.Matrix4());

  const rig = setupRig({ scene: group, animations: [] });
  // same size and movement scale as Milo (setupRig would stretch the headless body to full height)
  rig.dancer.scale.setScalar((2 / MILO_HEIGHT) * clamp(info.heightScale || 1, 0.8, 1.2));
  rig.unit = MILO_HEIGHT / 10.57;
  const h = rig.dancer.children[0];
  h.position.set(-cx, 0, -cz);
  attachClips(rig);
  rig.neckBone = byName.mixamorigNeck;
  rig.mesh = mesh; rig.group = group;
  rig.boneByName = byName;
  rig.bindArm = {};                 // each bone's resting rotation and position in the skeleton's own space
  T.names.forEach((n, i) => {
    const m = T.inverses[i].clone().invert(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    m.decompose(p, q, new THREE.Vector3());
    rig.bindArm[n] = { q, p };
  });
  return rig;
}

/* =====================================================================
   The real Wii Mii body
   ===================================================================== */

// Load a Wii body file and tidy it up: one clean skeleton (bones turned
// straight, at their resting spots), shirt / trousers / hands as three parts.
async function loadWiiBody(url) {
  const o = await new FBXLoader().loadAsync(url);
  o.updateMatrixWorld(true);
  const meshes = [];
  o.traverse((n) => { if (n.isSkinnedMesh) meshes.push(n); });
  const matName = (m) => [].concat(m.material)[0].name;
  const outer = meshes.find((m) => matName(m) === "outer"), pants = meshes.find((m) => matName(m) === "pants");
  if (!outer || !pants) throw new Error("unexpected body file");

  // skeleton: names, parents and resting positions
  const sk = outer.skeleton, names = sk.bones.map((b) => b.name), bindPos = {}, parent = {};
  sk.bones.forEach((b, i) => {
    bindPos[b.name] = new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert());
    let p = b.parent;
    while (p && p.name === b.name) p = p.parent;            // the file repeats each bone a few times
    parent[b.name] = p && names.includes(p.name) ? p.name : null;
  });

  const part = (mesh) => {
    const g = new THREE.BufferGeometry();
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    g.setAttribute("position", src.attributes.position.clone());
    g.setAttribute("normal", src.attributes.normal.clone());
    // skin bone numbers → the clean skeleton's numbers
    const si = src.attributes.skinIndex, out = new Uint16Array(si.count * 4);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = names.indexOf(mesh.skeleton.bones[si.getComponent(i, k)].name);
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(out, 4));
    g.setAttribute("skinWeight", src.attributes.skinWeight.clone());
    g.applyMatrix4(mesh.matrixWorld);                        // file units → metres, Y up
    return g;
  };
  // split the hands off the shirt so they can have their own colour
  const splitHands = (g) => {
    const P = g.attributes.position, hand = [], shirt = [];
    for (let t = 0; t < P.count; t += 3) {
      const cx = Math.abs((P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3);
      (cx > 0.585 ? hand : shirt).push(t);
    }
    const pick = (tris) => {
      const ng = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(g.attributes)) {
        const arr = new a.array.constructor(tris.length * 3 * a.itemSize);
        tris.forEach((t, j) => { for (let v = 0; v < 3; v++) for (let c = 0; c < a.itemSize; c++) arr[(j * 3 + v) * a.itemSize + c] = a.array[(t + v) * a.itemSize + c]; });
        ng.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
      }
      return ng;
    };
    return [pick(shirt), pick(hand)];
  };
  const [shirt, hands] = splitHands(part(outer));
  const geometry = mergeGeometries([shirt, part(pants), hands], true);   // groups: 0 shirt, 1 trousers, 2 hands
  return { geometry, names, parent, bindPos };
}

// Which bone of Milo's skeleton each Wii body bone copies.
const WII_TO_MILO = {
  hip: "Hips", chest: "Spine2", head: "Head",
  arm_l1: "LeftArm", arm_l2: "LeftForeArm", wrist_l: "LeftHand",
  arm_r1: "RightArm", arm_r2: "RightForeArm", wrist_r: "RightHand",
  foot_l1: "LeftUpLeg", foot_l2: "LeftLeg", ankle_l: "LeftFoot",
  foot_r1: "RightUpLeg", foot_r2: "RightLeg", ankle_r: "RightFoot",
};

// Put a Wii body on a Mii rig. The rig's own (built-in) body is hidden and
// only used as a puppet: every frame, follow() turns each Wii bone the same
// way as the matching Milo bone has turned from its resting pose.
function attachWiiBody(B, rig, info) {
  rig.mesh.visible = false;
  const bones = {}, list = B.names.map((n) => { const b = new THREE.Bone(); b.name = n; bones[n] = b; return b; });
  let root = null;
  for (const n of B.names) {
    const p = B.parent[n];
    if (p) { bones[p].add(bones[n]); bones[n].position.copy(B.bindPos[n]).sub(B.bindPos[p]); }
    else { root = root || bones[n]; bones[n].position.copy(B.bindPos[n]); }
  }
  const skeleton = new THREE.Skeleton(list, B.names.map((n) => new THREE.Matrix4().makeTranslation(-B.bindPos[n].x, -B.bindPos[n].y, -B.bindPos[n].z)));
  const skinTone = MII_LOOK.skin[info.skin | 0] || MII_LOOK.skin[0];
  const hand = MII_LOOK.hands === "skin" ? skinTone : MII_LOOK.hands === "shirt" ? info.color : MII_LOOK.hands;
  const mats = [info.color || "#3caade", MII_LOOK.pants, hand].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const mesh = new THREE.SkinnedMesh(B.geometry, mats);
  mesh.frustumCulled = false;
  const box = new THREE.Group();                       // sits where the built-in body's skeleton is
  const s = MII_LOOK.bodyScale, w = clamp(info.build || 1, 0.8, 1.3);
  box.scale.set(s * w, s, s * w);
  box.add(root, mesh);
  rig.group.add(box);
  box.updateMatrixWorld(true);
  mesh.bind(skeleton, new THREE.Matrix4());

  // For each copied bone: Milo's resting rotation, and the small turn that lines the
  // Wii bone's direction up with Milo's (both are T-poses, so it's small).
  const map = [];
  for (const n of B.names) {
    const milo = WII_TO_MILO[n] && "mixamorig" + WII_TO_MILO[n];
    if (!milo || !rig.boneByName[milo]) { map.push({ bone: bones[n], milo: null }); continue; }
    let align = new THREE.Quaternion();
    const child = B.names.find((c) => B.parent[c] === n && WII_TO_MILO[c]);
    if (child && !/^(hip|chest)$/.test(n)) {
      const dW = B.bindPos[child].clone().sub(B.bindPos[n]).normalize();
      const mc = "mixamorig" + WII_TO_MILO[child];
      const dM = rig.bindArm[mc].p.clone().sub(rig.bindArm[milo].p).normalize();
      align = new THREE.Quaternion().setFromUnitVectors(dW, dM);
    }
    map.push({ bone: bones[n], milo: rig.boneByName[milo], restInv: rig.bindArm[milo].q.clone().invert(), align });
  }
  const hips = rig.boneByName.mixamorigHips, hipsRest = rig.bindArm.mixamorigHips.p;
  const lift = (B.bindPos.hip.y * s) / hipsRest.y;      // the Wii hips are at a different height than Milo's
  const rootRest = root.position.clone();
  const gInv = new THREE.Quaternion(), qW = new THREE.Quaternion(), want = new Map(), tmp = new THREE.Vector3();

  return {
    mesh,
    head: bones.head,
    follow() {
      rig.group.updateMatrixWorld(true);
      rig.group.getWorldQuaternion(gInv).invert();
      want.clear();
      for (const m of map) {
        const parentWant = want.get(m.bone.parent) || new THREE.Quaternion();
        let q;
        if (m.milo) {
          m.milo.getWorldQuaternion(qW);
          q = gInv.clone().multiply(qW).multiply(m.restInv).multiply(m.align);   // Milo's turn from rest, applied to the Wii bone
        } else q = parentWant.clone();
        want.set(m.bone, q);
        m.bone.quaternion.copy(parentWant.clone().invert().multiply(q));
      }
      // hips bounce / sway: Milo's hip movement, scaled to the Wii body
      hips.updateWorldMatrix(true, false);
      tmp.setFromMatrixPosition(hips.matrixWorld);
      rig.group.worldToLocal(tmp).sub(hipsRest).multiplyScalar(lift / s);
      root.position.copy(rootRest).add(tmp);
    },
  };
}
