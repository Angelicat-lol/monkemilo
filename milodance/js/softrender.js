import * as THREE from "three";

/* Fallback renderer for browsers where WebGL is unavailable (graphics
   acceleration off, blocked GPU, sandboxed previews). It draws the same
   three.js scene on a plain 2D canvas: CPU skinning, painter's-algorithm
   sorting, flat-shaded triangles coloured from the model's texture, and
   texture-mapped triangles for small transparent parts (the eyes). */

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const toLin = (c) => Math.pow(c / 255, 2.2);
const toSrgb = (c) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, c)), 1 / 2.2));

function imageData(img) {
  if (!img || !img.width) return null;
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  return { canvas: c, data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}

export class SoftRenderer {
  constructor(canvas) {
    this.domElement = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = 1; this.H = 1;
    this.cache = new Map();
    this.isSoft = true;
  }
  setPixelRatio(r) { this.dpr = Math.min(r || 1, 2); }
  setSize(w, h) {
    this.W = Math.max(1, Math.round(w * this.dpr)); this.H = Math.max(1, Math.round(h * this.dpr));
    this.domElement.width = this.W; this.domElement.height = this.H;
  }

  prep(mesh) {
    let c = this.cache.get(mesh);
    if (c) return c;
    const geo = mesh.geometry, mat = mesh.material;
    const index = geo.index ? geo.index.array : null;
    const nV = geo.attributes.position.count;
    const nT = index ? index.length / 3 : nV / 3;
    const tri = (t, k) => (index ? index[t * 3 + k] : t * 3 + k);
    const uv = geo.attributes.uv, col = mat.vertexColors ? geo.attributes.color : null;
    const tex = mat.map ? imageData(mat.map.image) : null;
    const base = mat.color || new THREE.Color(1, 1, 1);
    const textured = !!(tex && mat.transparent);          // small alpha-textured parts: real texture mapping
    const colors = new Float32Array(nT * 3);
    for (let t = 0; t < nT; t++) {
      let r = base.r, g = base.g, b = base.b;               // linear
      if (tex && uv) {
        let u = 0, v = 0;
        for (let k = 0; k < 3; k++) { u += uv.getX(tri(t, k)); v += uv.getY(tri(t, k)); }
        u = ((u / 3) % 1 + 1) % 1; v = ((v / 3) % 1 + 1) % 1;
        const px = Math.min(tex.w - 1, Math.floor(u * tex.w)), py = Math.min(tex.h - 1, Math.floor(v * tex.h));
        const o = (py * tex.w + px) * 4;
        r *= toLin(tex.data[o]); g *= toLin(tex.data[o + 1]); b *= toLin(tex.data[o + 2]);
      }
      if (col) {
        let cr = 0, cg = 0, cb = 0;
        for (let k = 0; k < 3; k++) { const i = tri(t, k); cr += col.getX(i); cg += col.getY(i); cb += col.getZ(i); }
        r *= cr / 3; g *= cg / 3; b *= cb / 3;
      }
      colors[t * 3] = r; colors[t * 3 + 1] = g; colors[t * 3 + 2] = b;
    }
    c = { nV, nT, tri, colors, textured, tex, uv, world: new Float32Array(nV * 3), scr: new Float32Array(nV * 3) };
    this.cache.set(mesh, c);
    return c;
  }

  render(scene, camera) {
    const ctx = this.ctx, W = this.W, H = this.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    const bg = scene.background;
    if (bg && bg.image) ctx.drawImage(bg.image, 0, 0, W, H);
    else { ctx.fillStyle = "#e0e0e0"; ctx.fillRect(0, 0, W, H); }

    scene.updateMatrixWorld();
    camera.updateMatrixWorld();

    // lights
    let amb = 0;
    const dirs = [];
    scene.traverse((o) => {
      if (o.isAmbientLight) amb += o.intensity;
      else if (o.isDirectionalLight) dirs.push({ d: o.position.clone().sub(o.target.position).normalize(), i: o.intensity });
    });

    const tris = [];
    const viewM = camera.matrixWorldInverse;
    const blobs = [];
    scene.traverse((o) => { if (o.isMesh && o.visible && o.userData.blob) blobs.push(o); });
    blobs.sort((a, b) => a.renderOrder - b.renderOrder).forEach((o) => this.drawBlob(o, camera));
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (o.userData.blob) return;
      const c = this.prep(o);
      // world + screen positions
      for (let i = 0; i < c.nV; i++) {
        o.getVertexPosition(i, _v);         // includes CPU skinning for SkinnedMesh
        _v.applyMatrix4(o.matrixWorld);
        c.world[i * 3] = _v.x; c.world[i * 3 + 1] = _v.y; c.world[i * 3 + 2] = _v.z;
        const vz = _v.clone().applyMatrix4(viewM).z;
        _v.project(camera);
        c.scr[i * 3] = (_v.x + 1) * 0.5 * W; c.scr[i * 3 + 1] = (1 - _v.y) * 0.5 * H; c.scr[i * 3 + 2] = vz;
      }
      const op = o.material.opacity !== undefined ? o.material.opacity : 1;
      for (let t = 0; t < c.nT; t++) {
        const a = c.tri(t, 0), b = c.tri(t, 1), d = c.tri(t, 2);
        const z = (c.scr[a * 3 + 2] + c.scr[b * 3 + 2] + c.scr[d * 3 + 2]) / 3;
        if (z > -camera.near) continue; // behind the camera
        tris.push({ c, t, a, b, d, z, op });
      }
    });
    tris.sort((p, q) => p.z - q.z); // far (more negative) first

    const camPos = camera.position;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1, this.dpr * 0.75);
    for (const T of tris) {
      const { c, a, b, d } = T, s = c.scr, w = c.world;
      const ax = s[a * 3], ay = s[a * 3 + 1], bx = s[b * 3], by = s[b * 3 + 1], dx = s[d * 3], dy = s[d * 3 + 1];
      if (c.textured) { this.drawTexturedTri(c, T, ax, ay, bx, by, dx, dy); continue; }

      // face normal (flip to face the camera: the model's materials are double-sided)
      _e1.set(w[b * 3] - w[a * 3], w[b * 3 + 1] - w[a * 3 + 1], w[b * 3 + 2] - w[a * 3 + 2]);
      _e2.set(w[d * 3] - w[a * 3], w[d * 3 + 1] - w[a * 3 + 1], w[d * 3 + 2] - w[a * 3 + 2]);
      _n.crossVectors(_e1, _e2);
      if (_n.lengthSq() < 1e-20) continue;
      _n.normalize();
      _v.set(camPos.x - w[a * 3], camPos.y - w[a * 3 + 1], camPos.z - w[a * 3 + 2]);
      if (_n.dot(_v) < 0) _n.negate();

      let light = amb * 0.24;
      for (const L of dirs) light += Math.max(0, _n.dot(L.d)) * L.i * 0.24;
      const k = T.t * 3;
      const fill = `rgb(${toSrgb(c.colors[k] * light)},${toSrgb(c.colors[k + 1] * light)},${toSrgb(c.colors[k + 2] * light)})`;
      ctx.globalAlpha = T.op;
      ctx.fillStyle = fill; ctx.strokeStyle = fill;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(dx, dy); ctx.closePath();
      ctx.fill(); ctx.stroke(); // stroke hides hairline cracks between triangles
    }
    ctx.globalAlpha = 1;
  }

  // affine texture-mapped triangle (used for the alpha-textured eye decals)
  drawTexturedTri(c, T, x0, y0, x1, y1, x2, y2) {
    const tex = c.tex, uv = c.uv;
    if (!tex || !uv) return;
    const ctx = this.ctx;
    const u0 = uv.getX(T.a) * tex.w, v0 = uv.getY(T.a) * tex.h;
    const u1 = uv.getX(T.b) * tex.w, v1 = uv.getY(T.b) * tex.h;
    const u2 = uv.getX(T.d) * tex.w, v2 = uv.getY(T.d) * tex.h;
    const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(det) < 1e-9) return;
    const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det;
    const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / det;
    const cc = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / det;
    const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / det;
    const e = x0 - a * u0 - cc * v0, f = y0 - b * u0 - d * v0;
    ctx.save();
    ctx.globalAlpha = T.op;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.clip();
    ctx.setTransform(a, b, cc, d, e, f);
    ctx.drawImage(tex.canvas, 0, 0);
    ctx.restore();
  }

  // soft floor shadow: draw the blob plane as a projected radial-gradient ellipse
  drawBlob(mesh, camera) {
    const ctx = this.ctx, W = this.W, H = this.H;
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const sz = geo.boundingBox.getSize(new THREE.Vector3());
    const proj = (x, z) => { _v.set(x, 0, z).applyMatrix4(mesh.matrixWorld).project(camera); return [(_v.x + 1) * 0.5 * W, (1 - _v.y) * 0.5 * H]; };
    // plane is rotated onto the floor: local x → world x, local y → world -z
    mesh.updateMatrixWorld();
    const c = (() => { _v.set(0, 0, 0).applyMatrix4(mesh.matrixWorld).project(camera); return [(_v.x + 1) * 0.5 * W, (1 - _v.y) * 0.5 * H]; })();
    const px = (() => { _v.set(sz.x / 2, 0, 0).applyMatrix4(mesh.matrixWorld).project(camera); return [(_v.x + 1) * 0.5 * W, (1 - _v.y) * 0.5 * H]; })();
    const pz = (() => { _v.set(0, sz.y / 2, 0).applyMatrix4(mesh.matrixWorld).project(camera); return [(_v.x + 1) * 0.5 * W, (1 - _v.y) * 0.5 * H]; })();
    const rx = Math.hypot(px[0] - c[0], px[1] - c[1]), ry = Math.max(1, Math.hypot(pz[0] - c[0], pz[1] - c[1]));
    ctx.save();
    ctx.globalAlpha = mesh.material.opacity;
    ctx.translate(c[0], c[1]); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.03, 0, 0, rx);
    if (mesh.userData.glow) {
      const col = mesh.material.color, rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
      g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.45, `rgba(${rgb},0.55)`); g.addColorStop(1, `rgba(${rgb},0)`);
    } else { g.addColorStop(0, "rgba(0,0,0,0.45)"); g.addColorStop(1, "rgba(0,0,0,0)"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) { return false; }
}
