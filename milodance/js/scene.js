/* =====================================================================
   THE STAGE
   The 3D view: camera, lights, the backdrop that tints to the genre's
   colour, the floor glow that pulses with the kick drum, and Milo's
   shadow. Falls back to a simple 2D renderer when WebGL is turned off.
   ===================================================================== */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { SoftRenderer, webglAvailable } from "./softrender.js";

// EDITABLE: the look of the stage
export const STAGE = {
  backdropTop: "#ffffff",       // the original Wii grey-white gradient…
  backdropBottom: "#d2d9d2",
  tintStrength: 2.2,            // …tinted toward the genre colour (× each genre's "tint" in settings.js)
  waitingColor: "#00A2E8",      // tint while the genre is still being worked out
  cameraFov: 32, cameraFovPortrait: 40,
};

export function createStage(wrap, canvas) {
  let renderer = null;
  if (webglAvailable()) { try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { renderer = null; } }
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  } else {
    const fresh = canvas.cloneNode(false);   // a canvas that failed WebGL can't switch to 2D
    canvas.replaceWith(fresh); canvas = fresh;
    renderer = new SoftRenderer(canvas);
  }
  window.__miloRenderer = renderer.isSoft ? "canvas2d" : "webgl";

  const scene = new THREE.Scene();

  // backdrop gradient (a tiny canvas texture, repainted when the tint changes)
  const bd = { canvas: document.createElement("canvas"), amt: 0, drawn: -1, color: new THREE.Color(STAGE.waitingColor) };
  bd.canvas.width = 2; bd.canvas.height = 256;
  bd.tex = new THREE.CanvasTexture(bd.canvas); bd.tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = bd.tex;
  const cTop = new THREE.Color(), cBot = new THREE.Color(), cTmp = new THREE.Color();
  const paint = () => {
    const c = bd.canvas.getContext("2d"), gr = c.createLinearGradient(0, 0, 0, 256);
    cTop.set(STAGE.backdropTop).lerp(bd.color, bd.amt * 0.55);
    cBot.set(STAGE.backdropBottom).lerp(bd.color, bd.amt);
    gr.addColorStop(0, "#" + cTop.getHexString()); gr.addColorStop(1, "#" + cBot.getHexString());
    c.fillStyle = gr; c.fillRect(0, 0, 2, 256);
    bd.tex.needsUpdate = true; bd.drawn = bd.amt;
  };
  paint();

  const camera = new THREE.PerspectiveCamera(STAGE.cameraFov, 1, 0.1, 100);
  camera.position.set(0, 1.2, 5.2);
  const controls = new OrbitControls(camera, canvas);        // drag to look around Milo
  controls.target.set(0, 1.0, 0);
  controls.enablePan = false; controls.enableZoom = false;   // never steal the page scroll
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.7; controls.maxPolarAngle = 1.65;
  canvas.style.touchAction = "pan-y";

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 4, 3); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 1.0); fill.position.set(-3, 1.5, -2); scene.add(fill);

  const blob = (size, stops, extra = {}) => {
    const g = document.createElement("canvas"); g.width = g.height = 128;
    const c = g.getContext("2d"), rg = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    stops.forEach(([o, col]) => rg.addColorStop(o, col));
    c.fillStyle = rg; c.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false, ...extra }));
    m.rotation.x = -Math.PI / 2; m.userData.blob = true;
    scene.add(m);
    return m;
  };
  const shadow = blob(1.6, [[0, "rgba(0,0,0,0.45)"], [1, "rgba(0,0,0,0)"]]);
  shadow.position.y = 0.002; shadow.renderOrder = 2;
  const glow = blob(2.6, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]], { color: 0x00a2e8, opacity: 0 });
  glow.position.y = 0.001; glow.renderOrder = 1; glow.visible = false; glow.userData.glow = true;

  const resize = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? STAGE.cameraFovPortrait : STAGE.cameraFov;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(wrap);
  resize();

  return {
    scene,
    loadModel: (url) => new GLTFLoader().loadAsync(url),

    // color: genre colour (or null = no music), tint: 0..1, kick: 0..1, lift: how high Milo is off the floor
    update(dt, { color, tint, kick, lift }) {
      if (color) bd.color.lerp(cTmp.set(color), 1 - Math.exp(-dt * 2));
      const target = color ? tint * STAGE.tintStrength : 0;
      bd.amt += (target - bd.amt) * (1 - Math.exp(-dt * 1.5));
      if (Math.abs(bd.amt - bd.drawn) > 0.002) paint();
      glow.material.color.copy(bd.color);
      const op = bd.amt * (1.6 + 2.6 * kick);
      glow.material.opacity = Math.min(0.75, op);
      glow.visible = op > 0.01;
      glow.scale.setScalar(0.9 + 0.15 * kick);
      shadow.scale.setScalar(1 / (1 + lift * 1.2));
      shadow.material.opacity = 1 / (1 + lift * 1.5);
      controls.update();
      renderer.render(scene, camera);
    },
  };
}
