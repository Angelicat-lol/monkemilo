/* =====================================================================
   MILO'S SKELETON
   Finds Milo's bones (Meshy / Mixamo names), poses them from the
   code-made moves, plays animation clips, and loads drop-in animation
   files (adapting them to Milo's bones).
   You shouldn't need to edit this file.
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const SRC_HEIGHT = 10.57; // the code-made moves were tuned for a model this tall

// "mixamorig:LeftArm", "mixamorigLeftArm", "mixamorig1:LeftArm", "LeftArm" → "leftarm"
const boneKey = (name) => String(name || "").replace(/^.*?mixamorig\d*[:_]?/i, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

export function setupRig(gltf) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const skinned = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    skinned.push(o);
    o.frustumCulled = false;
    const m = o.material;
    if (m && m.name === "mt_body") { o.material = m.clone(); o.material.transparent = false; o.material.depthWrite = true; o.material.opacity = 1; }
  });
  if (!skinned.length) throw new Error("Model has no skeleton");
  const skel = skinned[0].skeleton;

  // bind-pose world matrices → each bone's rest position/rotation
  const bindW = new Map();
  skel.bones.forEach((b, i) => bindW.set(b, skel.boneInverses[i].clone().invert()));
  const worldOf = (o) => bindW.get(o) || (o ? o.matrixWorld.clone() : new THREE.Matrix4());
  const byKey = {};
  skel.bones.forEach((b) => (byKey[boneKey(b.name)] = b));

  // which arm is on the right of the screen (+X)?
  const xOf = (b) => new THREE.Vector3().setFromMatrixPosition(worldOf(b)).x;
  const R = byKey.leftarm && byKey.rightarm && xOf(byKey.leftarm) > xOf(byKey.rightarm) ? "left" : "right";
  const L = R === "left" ? "right" : "left";
  const hips = byKey.hips;
  const tail = hips && hips.children.find((c) => c.isBone && !/spine|upleg/i.test(boneKey(c.name)));
  const MAP = {
    hips, spine: byKey.spine, head: byKey.neck || byKey.head, tail,
    shR: byKey[R + "arm"], elR: byKey[R + "forearm"], haR: byKey[R + "hand"],
    shL: byKey[L + "arm"], elL: byKey[L + "forearm"], haL: byKey[L + "hand"],
    hipR: byKey[R + "upleg"], kneeR: byKey[R + "leg"], hipL: byKey[L + "upleg"], kneeL: byKey[L + "leg"],
  };
  const keyOf = new Map();
  for (const [k, b] of Object.entries(MAP)) if (b) keyOf.set(b, k);

  const list = skel.bones.map((b) => {
    const W = worldOf(b), P = worldOf(b.parent);
    const local = P.clone().invert().multiply(W);
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    local.decompose(pos, q, s);
    const q0b = new THREE.Quaternion(), q0p = new THREE.Quaternion();
    W.decompose(new THREE.Vector3(), q0b, new THREE.Vector3());
    P.decompose(new THREE.Vector3(), q0p, new THREE.Vector3());
    return { bone: b, key: keyOf.get(b) || null, restPos: pos, restQuat: q, restScale: s, q0b, q0pInv: q0p.invert(), restW: W.clone(), parentW: P.clone(),
      procQ: new THREE.Quaternion(), procP: new THREE.Vector3() };
  });
  const restByKey = new Map(list.map((e) => [boneKey(e.bone.name), e]));

  // stand Milo on the floor, 2 units tall
  const box = new THREE.Box3();
  skinned.forEach((m) => { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); });
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  holder.position.set(-center.x, -box.min.y, -center.z);
  holder.add(root);
  const dancer = new THREE.Group();
  dancer.scale.setScalar(2 / size.y);
  dancer.add(holder);

  const mixer = new THREE.AnimationMixer(root);
  const rig = { dancer, list, restByKey, unit: size.y / SRC_HEIGHT, mixer, actions: {}, clipW: 0, activeClip: null, builtInClips: gltf.animations || [] };
  return rig;
}

// Make a clip playable as an action (looping).
export function addClip(rig, name, clip, { inPlace = true } = {}) {
  if (inPlace) keepInPlace(clip);
  const a = rig.mixer.clipAction(clip);
  a.setLoop(THREE.LoopRepeat, Infinity);
  rig.actions[name] = a;
}

/* ---------------- loading drop-in animation files ---------------- */

// Load a .glb/.gltf/.fbx and turn its first (or named) animation into a clip for Milo.
export async function loadAnimationFile(rig, url, clipName) {
  const ext = url.split("?")[0].split(".").pop().toLowerCase();
  let animations, sceneRoot;
  if (ext === "fbx") {
    const obj = await new FBXLoader().loadAsync(url);
    animations = obj.animations; sceneRoot = obj;
  } else {
    const g = await new GLTFLoader().loadAsync(url);
    animations = g.animations; sceneRoot = g.scene;
  }
  if (!animations || !animations.length) throw new Error("no animation inside " + url);
  const src = (clipName && animations.find((c) => c.name === clipName)) || animations[0];
  return retarget(rig, src, sceneRoot);
}

// Adapt a clip made for another humanoid skeleton (Mixamo, Meshy, ...) to Milo's bones.
// Bones are matched by name. The motion is copied in WORLD space: each source bone's
// turn away from its rest pose is applied to Milo's matching bone, after lining up
// the two rest poses (T-pose vs A-pose, bones pointing different ways, cm vs m).
// This keeps legs and arms pointing the same way as in the original animation, even
// though Mixamo's and Meshy's bones have different local axes.
const FPS = 30;
function retarget(rig, clip, srcRoot) {
  srcRoot.updateMatrixWorld(true);

  // --- the source skeleton and its rest pose (bind pose if it has a skin) ---
  const src = new Map();                                   // key -> bone
  srcRoot.traverse((o) => { if (o.isBone || o.type === "Bone" || /mixamorig/i.test(o.name)) { const k = boneKey(o.name); if (!src.has(k)) src.set(k, o); } });
  const srcRestW = new Map();                              // bone -> world matrix at rest
  src.forEach((b) => srcRestW.set(b, b.matrixWorld.clone()));
  srcRoot.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.bones.forEach((b, i) => { if (srcRestW.has(b)) srcRestW.set(b, o.skeleton.boneInverses[i].clone().invert()); });
  });

  // --- Milo's bones that have a match, parents first ---
  const depth = (b) => { let d = 0; for (let p = b.parent; p; p = p.parent) d++; return d; };
  const all = rig.list.slice().sort((a, b) => depth(a.bone) - depth(b.bone));
  const matched = all.filter((e) => src.has(boneKey(e.bone.name)));
  if (!matched.length) throw new Error("none of the animation's bones match Milo's");
  const entryOf = new Map(all.map((e) => [e.bone, e]));

  const posOf = (m) => new THREE.Vector3().setFromMatrixPosition(m);
  const rotOf = (m) => { const q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
  const tRest = (k) => { const e = rig.restByKey.get(k); return e ? posOf(e.restW) : null; };
  const sRest = (k) => (src.has(k) ? posOf(srcRestW.get(src.get(k))) : null);

  // --- turn the source's world so it faces the same way as Milo (up and left-right) ---
  const frame = (get) => {
    const hips = get("hips"), top = get("head") || get("neck") || get("spine2") || get("spine1") || get("spine");
    const l = get("leftupleg") || get("leftarm"), r = get("rightupleg") || get("rightarm");
    if (!hips || !top || !l || !r) return null;
    const up = top.clone().sub(hips).normalize();
    const side = l.clone().sub(r); side.addScaledVector(up, -side.dot(up)).normalize();
    const fwd = new THREE.Vector3().crossVectors(side, up).normalize();
    return new THREE.Matrix4().makeBasis(side, up, fwd);
  };
  const fS = frame(sRest), fT = frame(tRest);
  const G = new THREE.Quaternion();                        // source world -> Milo world
  if (fS && fT) G.setFromRotationMatrix(fT.clone().multiply(fS.clone().transpose()));
  const Gm = new THREE.Matrix4().makeRotationFromQuaternion(G);

  // --- per bone: line up the rest poses (where each bone points) ---
  const CHILD = { hips: ["spine"], spine: ["spine1", "spine2", "neck"], spine1: ["spine2", "neck"], spine2: ["neck", "head"], neck: ["head"],
    leftshoulder: ["leftarm"], leftarm: ["leftforearm"], leftforearm: ["lefthand"], leftupleg: ["leftleg"], leftleg: ["leftfoot"], leftfoot: ["lefttoebase"],
    rightshoulder: ["rightarm"], rightarm: ["rightforearm"], rightforearm: ["righthand"], rightupleg: ["rightleg"], rightleg: ["rightfoot"], rightfoot: ["righttoebase"] };
  const info = matched.map((e) => {
    const k = boneKey(e.bone.name), sb = src.get(k);
    const qS0 = G.clone().multiply(rotOf(srcRestW.get(sb)));    // source rest, in Milo's world
    const qT0 = rotOf(e.restW);
    let align = new THREE.Quaternion();
    for (const c of CHILD[k] || []) {
      const ts = tRest(c), ss = sRest(c);
      if (!ts || !ss) continue;
      const dT = ts.sub(posOf(e.restW)).normalize();
      const dS = ss.sub(posOf(srcRestW.get(sb))).applyQuaternion(G).normalize();
      if (dT.lengthSq() > 0.5 && dS.lengthSq() > 0.5) align.setFromUnitVectors(dT, dS);
      break;
    }
    // Milo's rest turned to point like the source's rest, expressed relative to the source's rest
    const off = qS0.clone().invert().multiply(align).multiply(qT0);
    return { e, k, sb, off, times: [], q: [], p: [] };
  });

  // hips height, to scale the hip movement to Milo's size
  const hipT = tRest("hips"), hipS = sRest("hips");
  const sRestG = (k) => { const p = sRest(k); return p && p.applyQuaternion(G); };
  const footY = (get) => { const y = Math.min(...["leftfoot", "rightfoot", "lefttoebase", "righttoebase"].map(get).filter(Boolean).map((p) => p.y)); return isFinite(y) ? y : 0; };
  const hT = hipT ? hipT.y - footY(tRest) : 1;
  const hS = hipS ? sRestG("hips").y - footY(sRestG) : 1;
  const hipScale = Math.abs(hS) > 1e-6 ? hT / hS : 1;
  const hipSrcRest = hipS ? hipS.clone() : new THREE.Vector3();

  // --- play the source animation and copy each frame onto Milo ---
  const mixer = new THREE.AnimationMixer(srcRoot);
  mixer.clipAction(clip).play();
  const n = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const worldNow = new Map();                              // Milo bone -> world matrix this frame
  const m4 = new THREE.Matrix4(), qW = new THREE.Quaternion(), qP = new THREE.Quaternion(), v = new THREE.Vector3();
  const infoOf = new Map(info.map((i) => [i.e, i]));
  for (let f = 0; f < n; f++) {
    const t = Math.min(clip.duration, f / FPS);
    mixer.setTime(t);
    srcRoot.updateMatrixWorld(true);
    worldNow.clear();
    for (const e of all) {
      const parentW = (e.bone.parent && worldNow.get(e.bone.parent)) || e.parentW;
      const i = infoOf.get(e);
      if (!i) {                                            // no match: stays in its rest pose under its parent
        worldNow.set(e.bone, parentW.clone().multiply(m4.compose(e.restPos, e.restQuat, e.restScale)));
        continue;
      }
      // world rotation = (source now, in Milo's world) · offset
      qW.copy(G).multiply(rotOf(i.sb.matrixWorld)).multiply(i.off);
      qP.copy(rotOf(parentW)).invert();
      const local = qP.clone().multiply(qW).normalize();
      let pos = e.restPos;
      if (i.k === "hips") {                                // hip movement, in Milo's size and direction
        v.setFromMatrixPosition(i.sb.matrixWorld).sub(hipSrcRest).applyQuaternion(G).multiplyScalar(hipScale);
        const wp = posOf(e.restW).add(v);
        pos = wp.applyMatrix4(parentW.clone().invert());
        i.p.push(pos.x, pos.y, pos.z);
      }
      // keep quaternions continuous (no flips between frames)
      const L = i.q.length;
      if (L && local.x * i.q[L - 4] + local.y * i.q[L - 3] + local.z * i.q[L - 2] + local.w * i.q[L - 1] < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      i.q.push(local.x, local.y, local.z, local.w);
      i.times.push(t);
      worldNow.set(e.bone, new THREE.Matrix4().compose(pos, local, e.restScale).premultiply(parentW));
    }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(srcRoot);

  const tracks = [];
  for (const i of info) {
    tracks.push(new THREE.QuaternionKeyframeTrack(i.e.bone.name + ".quaternion", i.times, i.q));
    if (i.p.length) tracks.push(new THREE.VectorKeyframeTrack(i.e.bone.name + ".position", i.times, i.p));
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Stop a clip from travelling across the floor: removes the steady drift of the
// hips from start to end (keeps the sway and bounce).
function keepInPlace(clip) {
  for (const t of clip.tracks) {
    if (!/hips\.position$/i.test(t.name)) continue;
    const v = t.values, n = v.length / 3, T = t.times;
    if (n < 2) continue;
    const t0 = T[0], span = T[n - 1] - t0 || 1;
    const dx = v[(n - 1) * 3] - v[0], dz = v[(n - 1) * 3 + 2] - v[2];
    for (let i = 0; i < n; i++) { const f = (T[i] - t0) / span; v[i * 3] -= dx * f; v[i * 3 + 2] -= dz * f; }
  }
}

/* ---------------- posing every frame ---------------- */

const _eu = new THREE.Euler(), _qL = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _pt = new THREE.Vector3();
const eulerQ = (x, y, z, order = "XYZ") => { _eu.set(x, y, z, order); return _qL.setFromEuler(_eu); };

// code-made pose → rotation of each bone
function poseRotation(key, p) {
  switch (key) {
    case "hips": return eulerQ(p.hrx, p.hry, p.hrz);
    case "spine": return eulerQ(p.srx, p.sry, p.srz);
    case "head": return eulerQ(p.hdx, p.hdy, p.hdz);
    case "tail": return eulerQ(p.tlX, p.tlY, 0);
    case "shR": return eulerQ(0, -p.aRf, p.aRu, "YZX");
    case "elR": return eulerQ(0, -p.eR, 0);
    case "haR": return eulerQ(0, 0.75 * p.eR, -0.85 * p.aRu);
    case "shL": return eulerQ(0, p.aLf, -p.aLu, "YZX");
    case "elL": return eulerQ(0, p.eL, 0);
    case "haL": return eulerQ(0, -0.75 * p.eL, 0.85 * p.aLu);
    case "hipR": return eulerQ(p.lRx, 0, p.lRz);
    case "kneeR": return eulerQ(p.kR, 0, 0);
    case "hipL": return eulerQ(p.lLx, 0, p.lLz);
    case "kneeL": return eulerQ(p.kL, 0, 0);
  }
  return null;
}

// Pose Milo: the code-made pose `p`, blended with clip `clipName` (or null) at `speed`.
export function updateRig(rig, p, dt, clipName, speed, kick) {
  // 1) clip layer
  const want = clipName && rig.actions[clipName] ? clipName : null;
  if (want && want !== rig.activeClip) {
    const next = rig.actions[want];
    next.reset().play();
    if (rig.activeClip && rig.clipW > 0.05) rig.actions[rig.activeClip].crossFadeTo(next, 0.4, false);
    else { Object.values(rig.actions).forEach((a) => { if (a !== next) a.stop(); }); next.setEffectiveWeight(1); }
    rig.activeClip = want;
  }
  rig.clipW += ((want ? 1 : 0) - rig.clipW) * (1 - Math.exp(-dt * 6));
  if (!want && rig.clipW < 0.002 && rig.activeClip) { rig.actions[rig.activeClip].stop(); rig.activeClip = null; rig.clipW = 0; }
  if (rig.activeClip) { rig.actions[rig.activeClip].timeScale = speed; rig.mixer.update(dt); }

  // 2) code-made layer, mixed with the clip by its weight
  const u = rig.unit;
  for (const e of rig.list) {
    const L = e.key ? poseRotation(e.key, p) : null;
    if (L) e.procQ.copy(e.q0pInv).multiply(L).multiply(e.q0b); else e.procQ.copy(e.restQuat);
    e.procP.copy(e.restPos);
    if (e.key === "hips") e.procP.add(_pt.set(p.hx * u, p.hy * u, p.hz * u));

    const b = e.bone, w = rig.clipW;
    if (w > 0.001) { b.quaternion.slerpQuaternions(e.procQ, _qt.copy(b.quaternion), w); b.position.lerpVectors(e.procP, _pt.copy(b.position), w); }
    else { b.quaternion.copy(e.procQ); b.position.copy(e.procP); b.scale.copy(e.restScale); }
    if (e.key === "spine") b.scale.set(e.restScale.x * (1 + 0.03 * kick), e.restScale.y * (1 - 0.04 * kick), e.restScale.z * (1 + 0.03 * kick));
  }
}
