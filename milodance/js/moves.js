/* =====================================================================
   MILO DANCE — CODE-MADE DANCE MOVES
   Each move is a function that gets the current beat and returns a pose.
   To add a move: copy one below, give it a new name, change the numbers,
   then add its name to a genre's "moves" list in settings.js.

   c (what each move receives)
     c.ph    beat phase: goes 0 → 2π once per beat (use Math.sin(c.ph) etc.)
     c.t     time in seconds          c.bpm   current tempo
     c.en    loudness 0.75 … 1.3       c.kick  1 right on a kick drum, fading to 0

   POSE KEYS (all optional; anything left out stays at rest)
     hx hy hz        move the hips sideways / up / forward
     hrx hry hrz     tilt / turn / lean the hips          spin   keep turning (radians per second)
     srx sry srz     bend / twist / lean the upper body
     hdx hdy hdz     nod / turn / tilt the head
     aRu aLu         right / left arm up (+) or down (−)   aRf aLf  arm forward
     eR eL           elbow bend
     lRx lLx         leg swing (− = forward)               lRz lLz  leg out to the side
     kR kL           knee bend                             tlX tlY  tail
   (R and L are Milo's right and left as you look at the screen.)
   ===================================================================== */

export const TAU = Math.PI * 2;
const S = Math.sin, C = Math.cos, ab = Math.abs, mx = Math.max;
const saw = (p) => { const f = (p / TAU) % 1; return f < 0 ? f + 1 : f; };   // 0..1 ramp each beat
const qstep = (ph, n) => Math.floor(ph / (TAU / n)) * (TAU / n);           // snap to 1/n beats (robotic)
const sgn = (x) => (x >= 0 ? 1 : -1);

// Milo standing relaxed. Every move is measured from this.
export const REST_POSE = {
  hx: 0, hy: 0, hz: 0, hrx: 0, hry: 0, hrz: 0,
  srx: 0, sry: 0, srz: 0, hdx: 0, hdy: 0, hdz: 0,
  aRu: -1.0, aRf: 0, eR: 0.25, aLu: -1.0, aLf: 0, eL: 0.25,
  lRx: 0, lRz: 0.04, kR: 0, lLx: 0, lLz: -0.04, kL: 0,
  tlY: 0, tlX: 0, spin: 0,
};
export const POSE_KEYS = Object.keys(REST_POSE);

export const MOVES = {
  idle: (c) => ({
    hy: S(c.t * 1.8) * 0.05, srx: S(c.t * 1.8) * 0.02, hdy: S(c.t * 0.6) * 0.35, hdx: S(c.t * 0.45) * 0.06,
    tlY: S(c.t * 4) * 0.5, eR: 0.25 + S(c.t * 1.8) * 0.05, eL: 0.25 + S(c.t * 1.8) * 0.05,
  }),
  run: (c) => { // startled scramble
    const p = c.t * 15;
    return {
      hy: ab(S(p)) * 0.55, hrz: S(p) * 0.09, srx: 0.28, hdx: 0.25, hdz: S(p * 0.5) * 0.1,
      lRx: -S(p) * 1.0, lLx: S(p) * 1.0, kR: mx(0, S(p)) * 1.3, kL: mx(0, -S(p)) * 1.3,
      aRu: -0.55, aLu: -0.55, aRf: -S(p) * 0.9, aLf: -S(p) * 0.9, eR: 1.2, eL: 1.2, tlY: S(p) * 0.9,
    };
  },
  breakdance: (c) => {
    const d = mx(0, S(c.ph));
    return {
      spin: (c.bpm / 60) * Math.PI * 0.55 * c.en, hy: -0.9 + ab(S(c.ph)) * 0.55, srx: 0.18, hdx: 0.15,
      kR: 1.2, kL: 1.2, lRx: -0.7 - d * 0.5, lLx: -0.7 + d * 0.3, lRz: 0.45, lLz: -0.45,
      aRu: 0.2 + S(c.ph) * 0.3, aLu: 0.2 - S(c.ph) * 0.3, eR: 0.5, eL: 0.5, tlY: S(c.ph * 2) * 0.6,
    };
  },
  salsa: (c) => {
    const s = S(c.ph), s2 = S(c.ph * 0.5);
    return {
      hx: s2 * 0.45, hy: -0.15 + ab(s) * 0.12, hry: s * 0.38, hrz: s2 * 0.12, sry: -s * 0.2, hdz: -s2 * 0.1,
      lRx: -mx(0, s) * 0.5, lLx: -mx(0, -s) * 0.5, kR: 0.35 + mx(0, s) * 0.4, kL: 0.35 + mx(0, -s) * 0.4,
      aRu: 0.15, aLu: 0.15, aRf: 0.5 + s * 0.3, aLf: 0.5 - s * 0.3, eR: 1.5, eL: 1.5, tlY: s * 0.5,
    };
  },
  around: (c) => ({
    spin: 1.6 * (c.bpm / 90) * c.en, hy: ab(S(c.ph)) * 0.15, srz: S(c.ph * 0.5) * 0.06,
    aRu: 0.1, aLu: 0.1, eR: 0.4, eL: 0.4, kR: 0.15, kL: 0.15, tlY: S(c.ph) * 0.6,
  }),
  aye: (c) => {
    const j = mx(0, S(c.ph));
    return {
      hy: j * 1.3 * c.en, kR: j * 0.9 + 0.15, kL: j * 0.9 + 0.15, lRx: -j * 0.5, lLx: -j * 0.5,
      aRu: -0.2 + j * 1.9, aLu: -0.2 + j * 1.9, eR: 0.3, eL: 0.3, hdx: -0.2 * j, srx: -0.08 * j, tlY: j * 0.8,
    };
  },
  ballet: (c) => {
    const s = S(c.ph * 0.25), lift = mx(0, S(c.ph * 0.25 + 0.4));
    return {
      spin: 1.7 * c.en * (0.4 + 0.6 * ab(s)), hy: 0.25 + 0.3 * lift, srx: -0.06, hdx: -0.12, hdz: s * 0.12,
      aRu: 1.15, aLu: 1.15, eR: 0.9, eL: 0.9, aRf: 0.2, aLf: 0.2,
      lLx: lift * 0.8, kL: lift * 0.4, lRz: 0.04, lLz: -0.04 - lift * 0.1, tlX: 0.2,
    };
  },
  chicken: (c) => {
    const b = S(c.ph * 2), f = mx(0, S(c.ph * 2 + 0.5));
    return {
      hy: -0.25 + ab(b) * 0.25, hdx: 0.25 + C(c.ph * 2) * 0.3, srx: 0.18,
      aRu: -0.15 + b * 0.55, aLu: -0.15 - b * 0.55, eR: 1.7, eL: 1.7, aRf: 0.2, aLf: 0.2,
      kR: 0.7 + f * 0.3, kL: 0.7 + (1 - f) * 0.3, lRx: -b * 0.25, lLx: b * 0.25, tlY: b * 0.8,
    };
  },
  fast: (c) => {
    const p = c.ph * 2, s = S(p);
    return {
      hy: ab(s) * 0.4, srx: 0.1, hdx: 0.1 * s,
      aRu: -0.4, aLu: -0.4, aRf: s * 0.9, aLf: -s * 0.9, eR: 1.3, eL: 1.3,
      lRx: -s * 0.6, lLx: s * 0.6, kR: mx(0, s) * 0.8, kL: mx(0, -s) * 0.8, tlY: s * 0.8,
    };
  },
  "fast shuffle": (c) => {
    const s = S(c.ph), p = c.ph * 2;
    return {
      hx: s * 0.9, hrz: -s * 0.1, hy: -0.2 + ab(S(p)) * 0.12, srx: 0.12, srz: s * 0.08,
      lRx: S(p) * 0.6, lLx: -S(p) * 0.6, kR: 0.4 + mx(0, S(p)) * 0.6, kL: 0.4 + mx(0, -S(p)) * 0.6,
      lRz: 0.12 + s * 0.2, lLz: -0.12 + s * 0.2,
      aRu: -0.65 + S(p) * 0.35, aLu: -0.65 - S(p) * 0.35, eR: 0.9, eL: 0.9, tlY: s * 0.6,
    };
  },
  footwork: (c) => {
    const p = c.ph * 4, a = S(p), r = mx(0, a), l = mx(0, -a);
    return {
      hy: -0.2 + ab(a) * 0.08, srx: 0.2, hdx: 0.12, hrz: a * 0.04,
      lRx: -r * 0.9, lLx: -l * 0.9, kR: 0.3 + r * 0.9, kL: 0.3 + l * 0.9,
      aRu: -0.7, aLu: -0.7, aRf: 0.5 + S(c.ph) * 0.3, aLf: 0.5 - S(c.ph) * 0.3, eR: 1.3, eL: 1.3, tlY: a * 0.5,
    };
  },
  jazz: (c) => {
    const s = S(c.ph * 0.5), k = mx(0, S(c.ph * 0.5 + 1.2));
    return {
      hx: s * 0.2, hy: ab(S(c.ph)) * 0.18, hrz: s * 0.1, hdz: -s * 0.2, hdy: s * 0.3,
      lRz: 0.1 + k * 0.8, lRx: -0.1 * k, lLz: -0.1, kL: 0.25,
      aRu: 0.75 + S(c.ph) * 0.25, aLu: 0.45 - S(c.ph) * 0.25, eR: 0.35, eL: 0.35, aRf: 0.2, tlY: s * 0.8,
    };
  },
  moonwalk: (c) => {
    const f = saw(c.ph * 0.5), s = f < 0.5 ? f * 2 : 2 - f * 2; // triangle 0..1
    const A = S(c.ph * 0.5 * 2); // alternates legs
    return {
      hz: -0.25 + s * 0.5, hy: -0.15 + ab(A) * 0.06, hrz: A * 0.05, hdz: 0.12, hdy: -0.2,
      lRx: A * 0.5, lLx: -A * 0.5, kR: 0.2 + mx(0, A) * 0.5, kL: 0.2 + mx(0, -A) * 0.5,
      aRu: 0.55, aRf: 0.3, eR: 0.15, aLu: -0.8, aLf: -0.2, eL: 0.5, srx: -0.06,
    };
  },
  singing: (c) => {
    const s = S(c.ph * 0.5);
    return {
      hrz: s * 0.06, hy: ab(S(c.ph)) * 0.06, srx: -0.05, hdx: -0.35 - ab(S(c.ph * 0.5)) * 0.1, hdz: s * 0.1,
      aRu: 0.3, aRf: 0.7, eR: 2.3, aLu: -0.2 + s * 0.35, aLf: 0.1, eL: 0.3 + mx(0, s) * 0.2,
      kR: 0.1, kL: 0.1, tlY: s * 0.5,
    };
  },
  swag: (c) => {
    const s = S(c.ph), s2 = S(c.ph * 0.5);
    return {
      hy: -0.35 + s * 0.2, hrz: s2 * 0.1, srz: -s2 * 0.18, srx: 0.08, hdx: 0.25 + S(c.ph * 2) * 0.12, hdz: s2 * 0.15,
      kR: 0.55, kL: 0.55, lRz: 0.22, lLz: -0.22, lRx: -0.1, lLx: -0.1,
      aRu: -0.55 + s2 * 0.35, aLu: -0.55 - s2 * 0.35, aRf: S(c.ph + 0.5) * 0.3, aLf: -S(c.ph + 0.5) * 0.3, eR: 0.9, eL: 0.9, tlY: s2 * 0.5,
    };
  },
  wave: (c) => {
    const s = S(c.ph), s2 = S(c.ph * 0.5);
    return {
      hrz: s2 * 0.08, hy: ab(s) * 0.08, hdz: -s2 * 0.18, hdy: s2 * 0.2,
      aRu: 0.75 + s * 0.65, aLu: 0.75 - s * 0.65, eR: 0.5 + S(c.ph * 2) * 0.45, eL: 0.5 - S(c.ph * 2) * 0.45, aRf: 0.1, aLf: 0.1,
      kR: 0.1, kL: 0.1, tlY: s * 0.7,
    };
  },
  headbang: (c) => {
    const n = S(c.ph);
    return {
      hy: -0.25 + ab(n) * 0.12, hdx: 0.35 + n * 0.55, srx: 0.18 + n * 0.14, hdz: 0,
      kR: 0.5, kL: 0.5, lRz: 0.35, lLz: -0.35, lRx: -0.1, lLx: 0.1,
      aRu: 0.95 + S(c.ph + 0.8) * 0.2, aRf: 0.3, eR: 1.6, aLu: -0.6 + n * 0.25, eL: 0.8, aLf: 0.2, tlY: n * 0.9,
    };
  },
};

// ---- more dances ----
Object.assign(MOVES, {
  robot: (c) => {
    const q = qstep(c.ph, 2), a = sgn(S(q * 0.5)), b = sgn(C(q * 0.25));
    return {
      hdy: 0.45 * a, hry: 0.22 * b, hy: -0.12 - 0.08 * ab(S(q)), srx: 0.04,
      aRu: a > 0 ? 0 : -1.25, eR: a > 0 ? 1.57 : 0.1, aRf: a > 0 ? 0.2 : 0,
      aLu: a > 0 ? -1.25 : 0, eL: a > 0 ? 0.1 : 1.57, aLf: a > 0 ? 0 : 0.2, kR: 0.2, kL: 0.2, tlY: 0.4 * a,
    };
  },
  disco: (c) => {
    const s = S(c.ph * 0.5), up = s > 0;
    return {
      aRu: up ? 1.35 : -0.75, aRf: up ? 0.1 : 0.9, eR: 0.08, aLu: -0.55, aLf: -0.35, eL: 1.7,
      hrz: 0.1 * s, hx: 0.25 * s, hdz: up ? -0.15 : 0.1, hdx: up ? -0.15 : 0.1,
      kR: up ? 0.05 : 0.45, kL: up ? 0.45 : 0.05, lRz: 0.12, lLz: -0.12, tlY: s * 0.6,
    };
  },
  twist: (c) => {
    const s = S(c.ph);
    return {
      hry: s * 0.55, sry: -s * 0.35, hy: -0.4 + ab(s) * 0.12, kR: 0.65, kL: 0.65, lRz: 0.15, lLz: -0.15,
      aRu: -0.35, aLu: -0.35, eR: 1.4, eL: 1.4, aRf: s * 0.5, aLf: -s * 0.5, hdy: -s * 0.15, tlY: s * 0.9,
    };
  },
  "air guitar": (c) => {
    const strum = S(c.ph * 4), n = S(c.ph);
    return {
      aLu: 0.1, aLf: 0.75, eL: 0.35, aRu: -0.45, aRf: 0.6, eR: 1.3 + strum * 0.35,
      srx: -0.12, hdx: 0.2 + n * 0.25, hdz: 0.1, lRz: 0.25, lLz: -0.25, kR: 0.35, kL: 0.35,
      hy: -0.2 + ab(n) * 0.1, tlY: n * 0.7,
    };
  },
  charleston: (c) => {
    const s = S(c.ph);
    return {
      lRx: s * 0.75, kR: mx(0, -s) * 0.9, lLx: -0.1, kL: 0.25 + ab(s) * 0.15, hy: ab(s) * 0.18,
      aRf: -s * 0.85, aLf: s * 0.85, aRu: -0.7, aLu: -0.7, eR: 0.3, eL: 0.3, srx: s * 0.08, hdz: s * 0.12, tlY: s * 0.8,
    };
  },
  "two step": (c) => {
    const s = S(c.ph * 0.5), b = ab(S(c.ph));
    return {
      hx: s * 0.45, hrz: -s * 0.05, lRz: 0.1 + mx(0, s) * 0.3, lLz: -0.1 - mx(0, -s) * 0.3,
      kR: 0.2 + b * 0.2, kL: 0.2 + b * 0.2, hy: -0.15 + b * 0.08,
      aRu: -1.15, aLu: -1.15, eR: 0.95, eL: 0.95, aRf: -0.25, aLf: -0.25, hdx: 0.1 * b, tlY: s * 0.5,
    };
  },
  floss: (c) => {
    const s = S(c.ph), k = C(c.ph);
    return {
      hx: -0.35 * s, hrz: 0.12 * s, hy: ab(s) * 0.06,
      aRu: -1.1 + 0.3 * s, aRf: 0.85 * k, aLu: -1.1 - 0.3 * s, aLf: -0.85 * k, eR: 0.1, eL: 0.1,
      kR: 0.15, kL: 0.15, hdy: 0.15 * s, tlY: s * 0.9,
    };
  },
  "running man": (c) => {
    const s = S(c.ph), r = mx(0, s), l = mx(0, -s);
    return {
      lRx: -r * 1.1 + l * 0.35, kR: r * 1.3, lLx: -l * 1.1 + r * 0.35, kL: l * 1.3,
      hy: -0.1 + ab(s) * 0.15, srx: 0.08,
      aRu: -0.45, aLu: -0.45, eR: 1.5, eL: 1.5, aRf: -s * 0.5, aLf: s * 0.5, tlY: s * 0.8,
    };
  },
  sprinkler: (c) => {
    const turn = (saw(qstep(c.ph * 0.25, 4)) * 2 - 1) * 0.6;
    return {
      hry: turn, aLu: 1.3, eL: 2.3, aLf: 0.3, aRu: 0.0, aRf: 0.6, eR: 0.05,
      kR: 0.35, kL: 0.35, hy: -0.15 + ab(S(c.ph)) * 0.08, hdy: turn * 0.3, tlY: turn,
    };
  },
  bounce: (c) => {
    const d = mx(0, S(c.ph));
    return {
      hy: -0.2 - d * 0.35, kR: 0.35 + d * 0.5, kL: 0.35 + d * 0.5, hdx: 0.1 + d * 0.25, srx: 0.08 + d * 0.06,
      srz: S(c.ph * 0.5) * 0.1, aRu: -1.0, aLu: -1.0, eR: 0.7, eL: 0.7, aRf: S(c.ph * 0.5) * 0.3, aLf: -S(c.ph * 0.5) * 0.3,
      lRz: 0.15, lLz: -0.15, tlY: S(c.ph) * 0.6,
    };
  },
  clap: (c) => {
    const s2 = S(c.ph * 0.5), hit = mx(0, C(c.ph));
    return {
      aRu: -0.25, aLu: -0.25, aRf: 1.1, aLf: 1.1, eR: 0.45 + hit * 0.55, eL: 0.45 + hit * 0.55,
      hx: s2 * 0.3, hrz: s2 * 0.06, hy: ab(S(c.ph)) * 0.08, hdz: -s2 * 0.12, kR: 0.15, kL: 0.15, tlY: s2 * 0.7,
    };
  },
  pogo: (c) => {
    const j = mx(0, S(c.ph));
    return {
      hy: j * 1.5, aRu: -1.25, aLu: -1.25, eR: 0.15, eL: 0.15, hdx: 0.2 - j * 0.3, kR: (1 - j) * 0.3, kL: (1 - j) * 0.3,
      srx: 0.05, tlY: S(c.ph * 2) * 0.6,
    };
  },
});
