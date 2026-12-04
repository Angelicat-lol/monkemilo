/* Dance combo generator: a lower-body pattern + an upper-body pattern (+ head
   style, optionally mirrored) → a new dance. 22 leg × 24 arm patterns × 5 head
   styles × mirror ≈ 5,000 combinations, so Milo rarely repeats himself.
   Each pattern: e = energy 0..3, v = vibes it suits, f(c) = partial pose.
   Pose keys are the same as the full-body moves in app.js. */

const S = Math.sin, C = Math.cos, ab = Math.abs, mx = Math.max, TAU = Math.PI * 2;
const on = (ph) => mx(0, S(ph));                  // 0..1 pulse on each beat
const tri = (ph) => { const f = ((ph / TAU) % 1 + 1) % 1; return f < 0.5 ? f * 4 - 1 : 3 - f * 4; }; // -1..1 triangle

export const LEGS = {
  "step touch": { e: 1.5, v: ["party", "smooth", "chill", "country", "latin"], f: (c) => { const s = S(c.ph * 0.5), b = ab(S(c.ph)); return { hx: s * 0.4, lRz: 0.08 + mx(0, s) * 0.25, lLz: -0.08 - mx(0, -s) * 0.25, kR: 0.15 + b * 0.2, kL: 0.15 + b * 0.2, hy: -0.1 + b * 0.06 }; } },
  "knee bounce": { e: 1.5, v: ["street", "smooth", "party", "chill"], f: (c) => { const d = on(c.ph); return { hy: -0.2 - d * 0.3, kR: 0.3 + d * 0.45, kL: 0.3 + d * 0.45, lRz: 0.1, lLz: -0.1 }; } },
  "kick ball change": { e: 2.5, v: ["party", "classy", "rock"], f: (c) => { const k = mx(0, S(c.ph * 0.5)); return { lRx: -k * 0.9, kR: k * 0.3, kL: 0.2 + (1 - k) * 0.2, hy: k * 0.15, hz: -k * 0.1 }; } },
  march: { e: 2, v: ["rock", "party", "world", "country"], f: (c) => { const s = S(c.ph); return { lRx: -mx(0, s) * 0.8, kR: mx(0, s) * 1.2, lLx: -mx(0, -s) * 0.8, kL: mx(0, -s) * 1.2, hy: ab(s) * 0.08 }; } },
  "jumping jack": { e: 3, v: ["party", "club", "rock"], f: (c) => { const j = on(c.ph); return { hy: j * 0.9, lRz: 0.05 + j * 0.4, lLz: -0.05 - j * 0.4, kR: (1 - j) * 0.3, kL: (1 - j) * 0.3 }; } },
  lunge: { e: 2, v: ["street", "club", "world"], f: (c) => { const s = S(c.ph * 0.5); return { hx: s * 0.45, hy: -0.35 - ab(s) * 0.2, kR: 0.2 + mx(0, s) * 0.8, kL: 0.2 + mx(0, -s) * 0.8, lRz: 0.25, lLz: -0.25 }; } },
  "heel toe": { e: 2, v: ["country", "classy", "party", "latin"], f: (c) => { const s = S(c.ph); return { lRx: -mx(0, s) * 0.45, lLx: -mx(0, -s) * 0.45, kR: 0.15 + mx(0, -s) * 0.3, kL: 0.15 + mx(0, s) * 0.3, hy: -0.05 + ab(s) * 0.06 }; } },
  grapevine: { e: 2, v: ["party", "country", "smooth"], f: (c) => { const t = tri(c.ph * 0.25), s = S(c.ph); return { hx: t * 0.6, lRz: s * 0.2, lLz: s * 0.2, lRx: -s * 0.2, lLx: s * 0.2, kR: 0.2, kL: 0.2, hy: -0.1 + ab(s) * 0.06 }; } },
  "shuffle steps": { e: 3, v: ["club", "street"], f: (c) => { const p = c.ph * 2, s = S(c.ph); return { hx: s * 0.6, lRx: S(p) * 0.6, lLx: -S(p) * 0.6, kR: 0.4 + mx(0, S(p)) * 0.6, kL: 0.4 + mx(0, -S(p)) * 0.6, hy: -0.2 + ab(S(p)) * 0.1 }; } },
  sway: { e: 1, v: ["chill", "smooth", "classy", "world"], f: (c) => { const s = S(c.ph * 0.5); return { hx: s * 0.3, hrz: s * 0.07, kR: 0.1 + mx(0, -s) * 0.2, kL: 0.1 + mx(0, s) * 0.2 }; } },
  "twist legs": { e: 2, v: ["rock", "classy", "party", "latin"], f: (c) => { const s = S(c.ph); return { hry: s * 0.5, kR: 0.55, kL: 0.55, hy: -0.35 + ab(s) * 0.1 }; } },
  hop: { e: 3, v: ["party", "rock", "world", "club"], f: (c) => { const s = S(c.ph); return { hy: on(c.ph) * 0.6, lRx: -mx(0, S(c.ph * 0.5)) * 0.7, kR: mx(0, S(c.ph * 0.5)) * 1.1, lLx: -mx(0, -S(c.ph * 0.5)) * 0.7, kL: mx(0, -S(c.ph * 0.5)) * 1.1 }; } },
  "cross step": { e: 2, v: ["smooth", "street", "latin", "classy"], f: (c) => { const s = S(c.ph * 0.5); return { hx: s * 0.3, lRz: -0.15 * mx(0, s), lLz: 0.15 * mx(0, -s), kR: 0.25, kL: 0.25, hry: s * 0.15 }; } },
  "squat pulse": { e: 2.5, v: ["street", "club"], f: (c) => { const d = on(c.ph); return { hy: -0.75 + d * 0.25, kR: 1.1 - d * 0.3, kL: 1.1 - d * 0.3, lRz: 0.35, lLz: -0.35, lRx: -0.3, lLx: -0.3, srx: 0.2 }; } },
  "pivot turn": { e: 2, v: ["party", "smooth", "latin", "club"], f: (c) => ({ spin: 1.4, kR: 0.25 + ab(S(c.ph)) * 0.2, kL: 0.25, hy: ab(S(c.ph)) * 0.08 }) },
  stomp: { e: 2.5, v: ["rock", "world", "country"], f: (c) => { const s = S(c.ph), up = mx(0, S(c.ph + 0.8)); return { lRx: -up * 0.5 * (s > 0 ? 1 : 0), kR: up * 0.9 * (s > 0 ? 1 : 0), lLx: -up * 0.5 * (s <= 0 ? 1 : 0), kL: up * 0.9 * (s <= 0 ? 1 : 0), hy: -0.15 - on(c.ph) * 0.15 }; } },
  "body roll": { e: 1.5, v: ["smooth", "street", "chill"], f: (c) => ({ hz: S(c.ph) * 0.25, srx: -S(c.ph - 0.8) * 0.18, kR: 0.25 + mx(0, S(c.ph)) * 0.2, kL: 0.25 + mx(0, S(c.ph)) * 0.2, hy: -0.15 }) },
  skate: { e: 2.5, v: ["club", "street", "party"], f: (c) => { const s = S(c.ph * 0.5); return { hx: s * 0.55, lRx: mx(0, -s) * 0.7, lLx: mx(0, s) * 0.7, kR: 0.3 + mx(0, s) * 0.3, kL: 0.3 + mx(0, -s) * 0.3, srx: 0.15, hrz: s * 0.08 }; } },
  "tap tap": { e: 1.5, v: ["chill", "classy", "country"], f: (c) => { const t = mx(0, S(c.ph * 2)); return { lRx: -t * 0.25, kR: 0.1 + t * 0.2, kL: 0.15 }; } },
  "salsa basic": { e: 2, v: ["latin", "world"], f: (c) => { const s = S(c.ph * 0.5); return { hz: s * 0.2, lRx: -mx(0, s) * 0.4, lLx: mx(0, -s) * 0.4, kR: 0.3 + mx(0, s) * 0.3, kL: 0.3 + mx(0, -s) * 0.3, hry: S(c.ph) * 0.2, hrz: S(c.ph) * 0.06 }; } },
  "skank step": { e: 2, v: ["reggae", "world", "chill"], f: (c) => { const off = mx(0, -C(c.ph)); return { hy: -0.15 - off * 0.2, kR: 0.3 + off * 0.35, kL: 0.3 + off * 0.35, lRx: -off * 0.3 * (S(c.ph * 0.5) > 0 ? 1 : 0), lLx: -off * 0.3 * (S(c.ph * 0.5) <= 0 ? 1 : 0), srx: 0.12 }; } },
  "side shuffle": { e: 2.5, v: ["club", "party", "country"], f: (c) => { const t = tri(c.ph * 0.25), b = ab(S(c.ph * 2)); return { hx: t * 0.7, lRz: 0.1 + b * 0.2, lLz: -0.1 - b * 0.2, kR: 0.3, kL: 0.3, hy: -0.15 + b * 0.08 }; } },
};

export const ARMS = {
  "fist pump": { e: 3, v: ["club", "rock", "party"], f: (c) => { const d = on(c.ph); return { aRu: 0.7 + d * 0.8, eR: 1.3 - d * 1.1, aRf: 0.2, aLu: -0.7, eL: 1.7, aLf: -0.3 }; } },
  "raise the roof": { e: 2.5, v: ["street", "party", "club"], f: (c) => { const d = on(c.ph); return { aRu: 0.9 + d * 0.4, aLu: 0.9 + d * 0.4, eR: 1.5 - d * 0.9, eL: 1.5 - d * 0.9, aRf: 0.15, aLf: 0.15 }; } },
  "wave overhead": { e: 1.5, v: ["party", "chill", "smooth", "world"], f: (c) => { const s = S(c.ph * 0.5); return { aRu: 1.35 + s * 0.15, aLu: 1.35 - s * 0.15, eR: 0.25, eL: 0.25, aRf: s * 0.25, aLf: -s * 0.25, srz: s * 0.08 }; } },
  "clap front": { e: 1.5, v: ["country", "party", "world", "latin"], f: (c) => { const h = mx(0, C(c.ph)); return { aRu: -0.25, aLu: -0.25, aRf: 1.1, aLf: 1.1, eR: 0.45 + h * 0.55, eL: 0.45 + h * 0.55 }; } },
  swim: { e: 2, v: ["party", "chill"], f: (c) => { const s = S(c.ph), k = C(c.ph); return { aRf: s * 1.0, aLf: -s * 1.0, aRu: -0.2 + k * 0.6, aLu: -0.2 - k * 0.6, eR: 0.3, eL: 0.3 }; } },
  "arm roll": { e: 2, v: ["party", "classy", "funk"], f: (c) => { const s = S(c.ph * 2), k = C(c.ph * 2); return { aRf: 0.9 + s * 0.25, aLf: 0.9 - s * 0.25, aRu: -0.3 + k * 0.25, aLu: -0.3 - k * 0.25, eR: 1.7, eL: 1.7 }; } },
  punch: { e: 3, v: ["rock", "club", "street"], f: (c) => { const r = mx(0, S(c.ph)), l = mx(0, -S(c.ph)); return { aRf: 0.3 + r * 0.9, eR: 1.9 - r * 1.7, aLf: 0.3 + l * 0.9, eL: 1.9 - l * 1.7, aRu: -0.2, aLu: -0.2 }; } },
  "point sky": { e: 2, v: ["party", "funk", "classy"], f: (c) => { const up = S(c.ph * 0.5) > 0; return { aRu: up ? 1.35 : -0.75, aRf: up ? 0.1 : 0.9, eR: 0.08, aLu: -0.55, aLf: -0.35, eL: 1.7, hdx: up ? -0.15 : 0.1 }; } },
  "hands on hips": { e: 1, v: ["classy", "country", "chill", "latin"], f: () => ({ aRu: -0.6, aLu: -0.6, eR: 1.8, eL: 1.8, aRf: -0.4, aLf: -0.4 }) },
  rainbow: { e: 1.5, v: ["chill", "smooth", "world"], f: (c) => { const s = S(c.ph * 0.25); return { aRu: 1.0 + s * 0.6, aLu: 1.0 - s * 0.6, eR: 0.3, eL: 0.3, srz: s * 0.12 }; } },
  "wing flap": { e: 2, v: ["party", "country", "world"], f: (c) => { const s = S(c.ph * 2); return { aRu: -0.2 + s * 0.5, aLu: -0.2 + s * 0.5, eR: 1.8, eL: 1.8, aRf: 0.15, aLf: 0.15 }; } },
  "shoulder shimmy": { e: 2, v: ["latin", "funk", "party", "world"], f: (c) => ({ srz: S(c.ph * 4) * 0.12, sry: S(c.ph * 4) * 0.08, aRu: -0.45, aLu: -0.45, eR: 0.7, eL: 0.7, aRf: 0.3, aLf: 0.3 }) },
  lasso: { e: 2.5, v: ["country", "party"], f: (c) => ({ aRu: 1.35, aRf: S(c.ph) * 0.5, eR: 0.5 + C(c.ph) * 0.3, aLu: -0.6, eL: 1.8, aLf: -0.4 }) },
  "arm swing": { e: 1.5, v: ["chill", "smooth", "rock", "country"], f: (c) => { const s = S(c.ph); return { aRf: -s * 0.6, aLf: s * 0.6, aRu: -0.95, aLu: -0.95, eR: 0.35, eL: 0.35 }; } },
  "finger snaps": { e: 1, v: ["classy", "smooth", "chill"], f: (c) => { const t = mx(0, -C(c.ph)); return { aRu: -0.4, aLu: -0.4, eR: 1.9 + t * 0.2, eL: 1.9 + t * 0.2, aRf: 0.35, aLf: 0.35 }; } },
  airplane: { e: 2, v: ["party", "world", "chill"], f: (c) => { const s = S(c.ph * 0.5); return { aRu: s * 0.45, aLu: -s * 0.45, eR: 0.05, eL: 0.05, srz: s * 0.1 }; } },
  "cabbage patch": { e: 2, v: ["street", "funk", "party"], f: (c) => ({ eR: 2.0, eL: 2.0, aRf: 0.6 + S(c.ph) * 0.3, aLf: 0.6 + S(c.ph) * 0.3, aRu: -0.3 + C(c.ph) * 0.3, aLu: -0.3 + C(c.ph) * 0.3, sry: S(c.ph) * 0.12 }) },
  conductor: { e: 1, v: ["classy", "chill"], f: (c) => ({ aRu: 0.3 + S(c.ph) * 0.4, eR: 0.8 + C(c.ph) * 0.3, aRf: 0.4, aLu: -0.9, eL: 0.4 }) },
  "jazz hands": { e: 2, v: ["classy", "party", "funk"], f: (c) => ({ aRu: 0.6, aLu: 0.6, eR: 0.45 + S(c.ph * 6) * 0.12, eL: 0.45 - S(c.ph * 6) * 0.12, aRf: 0.3, aLf: 0.3 }) },
  "heart hands": { e: 1, v: ["chill", "smooth"], f: (c) => ({ aRu: 1.25, aLu: 1.25, aRf: 0.45, aLf: 0.45, eR: 1.3, eL: 1.3, hdz: S(c.ph * 0.5) * 0.1 }) },
  "air drums": { e: 2.5, v: ["rock", "funk"], f: (c) => { const r = mx(0, S(c.ph * 2)), l = mx(0, -S(c.ph * 2)); return { aRu: -0.4 + r * 0.5, aLu: -0.4 + l * 0.5, eR: 1.2, eL: 1.2, aRf: 0.6, aLf: 0.6 }; } },
  "propeller": { e: 2.5, v: ["club", "party"], f: (c) => ({ aRu: S(c.ph) * 1.2, aLu: -S(c.ph) * 1.2, eR: 0.1, eL: 0.1, aRf: C(c.ph) * 0.4, aLf: -C(c.ph) * 0.4 }) },
  "hip hands sway": { e: 1, v: ["reggae", "chill", "smooth", "latin"], f: (c) => ({ aRu: -0.7, aLu: -0.7, eR: 1.4, eL: 1.4, aRf: S(c.ph * 0.5) * 0.25, aLf: -S(c.ph * 0.5) * 0.25 }) },
  "pump it": { e: 3, v: ["club", "party"], f: (c) => { const d = on(c.ph); return { aRu: 0.6 + d * 0.9, aLu: 0.6 + d * 0.9, eR: 0.9 - d * 0.7, eL: 0.9 - d * 0.7, aRf: 0.3, aLf: 0.3 }; } },
};

export const HEADS = {
  nod: (c) => ({ hdx: 0.08 + on(c.ph) * 0.18 }),
  tilt: (c) => ({ hdz: S(c.ph * 0.5) * 0.18 }),
  "look around": (c) => ({ hdy: S(c.ph * 0.25) * 0.4, hdx: 0.03 }),
  bob: (c) => ({ hdx: C(c.ph * 2) * 0.15 }),
  proud: () => ({ hdx: -0.15 }),
};

// genre → vibes it likes (first = strongest)
export const GENRE_VIBES = {
  electronic: ["club", "party"], hiphop: ["street", "party"], pop: ["party", "smooth"], rock: ["rock", "party"],
  metal: ["rock"], classical: ["classy", "chill"], jazz: ["classy", "smooth", "funk"], latin: ["latin", "party"],
  rnb: ["smooth", "street"], folk: ["country", "chill"], ambient: ["chill"], funk: ["funk", "party", "street"],
  reggae: ["reggae", "chill", "smooth"], country: ["country", "party"], blues: ["smooth", "classy", "chill"],
  world: ["world", "party", "latin"],
};

const MIRROR_SWAP = [["aRu", "aLu"], ["aRf", "aLf"], ["eR", "eL"], ["lRx", "lLx"], ["kR", "kL"]];
const MIRROR_NEG = ["hx", "hrz", "hry", "sry", "srz", "hdy", "hdz", "tlY", "spin"];
export function mirrorPose(p) {
  const o = { ...p };
  for (const [a, b] of MIRROR_SWAP) { const A = p[a], B = p[b]; delete o[a]; delete o[b]; if (B !== undefined) o[a] = B; if (A !== undefined) o[b] = A; }
  const lRz = p.lRz, lLz = p.lLz; delete o.lRz; delete o.lLz;
  if (lLz !== undefined) o.lRz = -lLz; if (lRz !== undefined) o.lLz = -lRz;
  for (const k of MIRROR_NEG) if (o[k] !== undefined) o[k] = -o[k];
  return o;
}

const pickWeighted = (items, w) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// "Shuffle bags": every pattern gets used before any repeats. From the next few in the bag we
// pick the one that best suits the genre/energy, so variety and fit both win.
const bags = { legs: [], arms: [], heads: [] };
function draw(kind, table, score) {
  if (bags[kind].length < 3) bags[kind] = bags[kind].concat(shuffle(Object.keys(table).filter((n) => !bags[kind].includes(n))));
  const look = bags[kind].slice(0, 5);
  const pick = pickWeighted(look, look.map((n) => 0.4 + (score ? score(table[n]) : 1)));
  bags[kind].splice(bags[kind].indexOf(pick), 1);
  return pick;
}

// Build a fresh combo suited to a genre and energy. Returns { name, energy, fn, parts }.
export function makeCombo(genre, energy) {
  const vibes = GENRE_VIBES[genre] || ["party"];
  const score = (pat) => {
    const vibeW = pat.v.includes(vibes[0]) ? 1.6 : pat.v.some((v) => vibes.includes(v)) ? 1 : 0.15;
    return vibeW / (1 + Math.abs(pat.e - energy) * 0.9);
  };
  const leg = draw("legs", LEGS, score), arm = draw("arms", ARMS, score), head = draw("heads", HEADS);
  const L = LEGS[leg].f, Ar = ARMS[arm].f, H = HEADS[head];

  // random variations so the same pair never looks quite the same
  const r = Math.random();
  const armRate = r < 0.2 ? 2 : r < 0.35 ? 0.5 : 1;            // double-time / half-time arms
  const armShift = Math.random() < 0.25 ? Math.PI : 0;          // arms on the off-beat
  const amp = 0.85 + Math.random() * 0.35;
  const mirror = Math.random() < 0.5;
  const switchSides = Math.random() < 0.2;                      // swap sides every 4 beats
  const fn = (c) => {
    const ca = { ...c, ph: c.ph * armRate + armShift };
    const p = { ...L(c), ...Ar(ca) };
    for (const [k, v] of Object.entries(H(c))) p[k] = (p[k] || 0) + v;
    p.tlY = (p.tlY || 0) + S(c.ph) * 0.6;
    for (const k in p) if (k !== "spin") p[k] *= amp;
    const flip = switchSides ? Math.floor(c.ph / (TAU * 4)) % 2 === 1 : false;
    return mirror !== flip ? mirrorPose(p) : p;
  };
  const extra = armRate === 2 ? " (fast)" : armRate === 0.5 ? " (slow)" : switchSides ? " (switch)" : "";
  return { name: `${leg} + ${arm}${extra}`, energy: (LEGS[leg].e + ARMS[arm].e) / 2 + (armRate === 2 ? 0.4 : armRate === 0.5 ? -0.3 : 0), fn, parts: [leg, arm] };
}

export const COMBO_COUNT = Object.keys(LEGS).length * Object.keys(ARMS).length * Object.keys(HEADS).length * 2;
