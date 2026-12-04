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
    return { bone: b, key: keyOf.get(b) || null, restPos: pos, restQuat: q, restScale: s, q0b, q0pInv: q0p.invert(),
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

// Adapt a clip made for a similar (Mixamo-style) skeleton to Milo's bones:
// match bones by name, then apply each bone's motion relative to its rest pose.
function retarget(rig, clip, srcRoot) {
  const srcRest = new Map();
  srcRoot.updateMatrixWorld(true);
  srcRoot.traverse((o) => { if (o.isBone || o.type === "Bone" || /mixamorig/i.test(o.name)) srcRest.set(boneKey(o.name), o); });

  const tracks = [];
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qs = new THREE.Quaternion();
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf(".");
    const node = t.name.slice(0, dot), prop = t.name.slice(dot + 1);
    const k = boneKey(node.split("/").pop());
    const target = rig.restByKey.get(k);
    if (!target) continue;                          // bone Milo doesn't have
    const srcBone = srcRest.get(k);
    const v = t.values.slice();

    if (prop === "quaternion") {
      // Milo = MiloRest · inverse(SourceRest) · Source
      if (srcBone) {
        qb.copy(srcBone.quaternion).invert();
        for (let i = 0; i < v.length; i += 4) {
          qs.fromArray(v, i);
          qa.copy(target.restQuat).multiply(qb).multiply(qs).normalize().toArray(v, i);
        }
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(target.bone.name + ".quaternion", t.times, v));
    } else if (prop === "position" && k === "hips") {
      // scale the hip movement to Milo's size
      const srcLen = srcBone ? srcBone.position.length() : 0, dstLen = target.restPos.length();
      const s = srcLen > 1e-6 ? dstLen / srcLen : 1;
      for (let i = 0; i < v.length; i++) v[i] *= s;
      tracks.push(new THREE.VectorKeyframeTrack(target.bone.name + ".position", t.times, v));
    }
    // other positions and scales are skipped: they'd stretch Milo's proportions
  }
  if (!tracks.length) throw new Error("none of the animation's bones match Milo's");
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
