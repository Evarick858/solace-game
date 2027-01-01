// The Dragon Nest: the mountain, the chain of rooms carved into it, and the rites of the Ash Dragon's lair.
// The way in, in order: skull gate and forecourt (claw) > the Vein, a sunk river of lava with stones > the brood chamber (hall, egg 1) > the Heart (repeat its beat)
// > the bone gallery, strafed by the mother (egg 2) > the den of the Broodstone (egg 3) > the throat > the crater. The flue is the short way back after a fall.
import * as THREE from 'three';
import { B, PropType, World, clamp, hash } from './world';
import { local } from './structures';
import { gate } from './lairs';
import type { Structure } from './api';
import type { Pad, Site, Stamp } from './structures';
import type { LairPlan, Rites } from './rites';

/* ================= the plan of the rooms ================= */
export const NEST_R = 62;
type Cell = [number, number];
/** middle of the crater, of the Heart, of the den, and of the brood chamber */
const CR = { v: -34, r: 19.3 }, HEART = { u: -32, v: -4, r: 12 }, DEN = { u: 38, v: -2, r: 11 }, HALL = { u: -27, v: 23, r: 11.5 };
const circ = (u: number, v: number, a: number, b: number, r: number) => Math.hypot(u - a, v - b) - r;
const rect = (u: number, v: number, u0: number, v0: number, u1: number, v1: number) => Math.max(u0 - u, u - u1, v0 - v, v - v1);
const seg = (u: number, v: number, a: number, b: number, c: number, d: number, r: number) => { const x = c - a, y = d - b, t = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1); return Math.hypot(u - a - x * t, v - b - y * t) - r; };
const THROAT: Cell[] = [[36, -11], [37, -22], [30, -31], [22, -34], [17, -34]];
/** Signed distance to the nearest room, passage or door: <= 0 is floor, everything else is mountain. */
export function hollow(u: number, v: number): number {
  let d = Math.min(circ(u, v, 0, CR.v, CR.r), rect(u, v, -6, 41, 6, 53), rect(u, v, -3, 54, 3, 70), rect(u, v, -1, 37, 1, 41), rect(u, v, -12, 17, 12, 37), rect(u, v, -16, 18, -12, 20),
    ((Math.abs(u - HALL.u) / HALL.r) ** 4 + (Math.abs(v - HALL.v) / HALL.r) ** 4) ** 0.25 * HALL.r - HALL.r, circ(u, v, -27, 37, 3.6), rect(u, v, -28, 5, -26, 12), circ(u, v, HEART.u, HEART.v, HEART.r), rect(u, v, -21, -3, -15, -1),
    rect(u, v, -15, -9, 23, 7), rect(u, v, 1, 8, 7, 13), rect(u, v, 23, -3, 28, -1), circ(u, v, DEN.u, DEN.v, DEN.r), circ(u, v, 51, -2, 3.4),
    rect(u, v, 7, 43, 24, 45), rect(u, v, 21, 23, 24, 45), rect(u, v, 21, 23, 39, 26), rect(u, v, 36, 7, 39, 26));
  for (let i = 1; i < THROAT.length; i++) d = Math.min(d, seg(u, v, ...THROAT[i - 1], ...THROAT[i], 3.2)); return d;
}
/** The stones in the lava river: middle and beat; each is 3 x 3. */
const STONES: [number, number, number][] = [[-7, 30, 0], [1, 30, 1], [8, 30, 2], [-5, 25, 2], [3, 25, 0], [10, 25, 1]];
const RIVER = { v0: 22, v1: 33 };
/** Floor height inside a room: 0, or below it where the lava runs. */
function level(u: number, v: number): number {
  if (Math.abs(u) <= 12 && v >= RIVER.v0 && v <= RIVER.v1) { if (STONES.some(([a, b]) => Math.abs(u - a) <= 1 && Math.abs(v - b) <= 1)) return 0; return u >= 10 && v === RIVER.v1 || u === -12 && v >= 32 ? -1 : -2; } // two deep, with steps up to the near bank only: whoever falls starts again
  const q = Math.hypot(u - HEART.u, v - HEART.v); if (q > 2.9 && q <= 5.2) return -1; // the ring of fire around the heart
  return 0;
}

/** Volcano: terraces three blocks high, so nobody walks up the outside, a jagged rim, and the rooms cut straight down into it. */
export function nestPad(w: World, s: Site): Pad {
  const R = NEST_R, y = s.y;
  const h = (dx: number, dz: number, nat: number, d: number) => {
    if (d > 0) { const e = Math.ceil(d); return clamp(nat, y - e, y + e); }
    const [u, v] = local(s, dx, dz), sd = hollow(u, v); if (sd <= 0) return y + level(u, v);
    const n = w.noise((s.x + dx) * 0.11, (s.z + dz) * 0.11, 840), q = Math.hypot(u, v), da = Math.hypot(u, v - CR.v) - CR.r, jag = hash(s.x + dx, s.z + dz, w.seed + 840);
    const out = Math.min(3, Math.max(0, Math.floor((R - q + n * 3) / 3.6))), near = Math.max(0, Math.floor((sd - 1.5 + n * 3) / 2.2));
    let k = Math.min(out, 1 + near); if (da < 5 && out > 1) k = da > 1.6 && jag > 0.45 ? 4 : 3; return y + 5 + k * 3; // 5 8 11 14 17: always a wall apart, never a stair
  };
  const top = (dx: number, dz: number, g: number) => {
    const [u, v] = local(s, dx, dz), q = Math.hypot(u, v), n = w.noise((s.x + dx) * 0.09, (s.z + dz) * 0.09, 841), e = hash(s.x + dx, s.z + dz, 842), lv = g - y;
    if (q > R) return q > R + 3 + (v > 0 && Math.abs(u) < 10 ? 9 : 0) + n * 8 + e * 3 ? 0 : e < 0.3 ? B.ash_sand : B.basalt;
    if (lv < 0) return lv === -1 && v > 20 ? B.basalt : lv === -2 && Math.abs(n) < 0.07 ? B.obsidian : B.lava; // here and there a crust that carries
    if (lv > 0) return Math.abs(n) < 0.035 && q > 30 ? B.lava : e < 0.12 ? B.obsidian : B.basalt; // streams down the outside
    const c = Math.hypot(u, v - CR.v); if (c < CR.r + 0.5) return c > 17.9 && u < 15 ? B.lava : Math.abs(n) < 0.014 && c > 8 ? B.ember_vein : e < 0.06 ? B.obsidian : e < 0.2 ? B.ash_sand : B.basalt; // moat of fire under the crater wall
    if (Math.hypot(u - DEN.u, v - DEN.v) > 9.7 && Math.hypot(u - DEN.u, v - DEN.v) < 11 && Math.abs(u - DEN.u) > 3 && Math.abs(v + 2) > 3) return B.lava;
    if (v >= 17 && v <= 37 && Math.abs(u) <= 12) return e < 0.1 ? B.ember_vein : e < 0.2 ? B.obsidian : e < 0.62 ? B.gloom_floor : B.basalt;
    if (u <= -15 && v >= 11) return (Math.round(Math.hypot(u - HALL.u, v - HALL.v)) % 4 === 0 && e < 0.7) ? B.ember_vein : e < 0.5 ? B.ash_sand : B.gloom_floor; // the brood chamber: rings, like a thing that turned in its sleep
    if (u <= -19) return Math.abs(n) < 0.022 ? B.ember_vein : e < 0.12 ? B.obsidian : (Math.round(Math.hypot(u - HEART.u, v - HEART.v)) & 1) ? B.gloom_stone : B.gloom_floor;
    if (u >= -15 && u <= 23 && v >= -9 && v <= 13) return e < 0.13 ? B.old_bone : e < 0.72 ? B.ash_sand : B.basalt; // the gallery: bone meal
    return Math.abs(n) < 0.02 ? B.ember_vein : e < 0.04 ? B.obsidian : e < 0.34 ? B.ash_sand : B.basalt;
  };
  return { r: R, blend: 9, h, top };
}

/* ================= the building ================= */
/** The mother of all dragons, long dead: her skull in the back wall of the crater. */
function skull(p: Stamp) {
  for (let h = 0; h <= 19; h++) for (let u = -11; u <= 11; u++) {
    const a = Math.abs(u), brow = (u / 10.4) ** 2 + ((h - 12) / 6.6) ** 2 <= 1, snout = a <= 5.6 - (h < 3 ? 1 : 0) && h <= 9; if (!brow && !snout) continue;
    const eye = ((a - 5.4) / 2.3) ** 2 + ((h - 11.8 - a * 0.14) / 1.5) ** 2 <= 1, nose = h === 7 && (a === 2 || a === 3), maw = h >= 1 && h <= 4 && a <= 4, tooth = maw && ((h === 4 || h === 1) && a & 1);
    const z = -19 + (snout ? (h <= 9 ? 4 : 0) : 0) + (h === 14 && brow ? 1 : 0); p.fill(u, h, z + 1, u, h, -14, B.air); p.fill(u, h, -23, u, h, z, (_u, _h, v) => (v < z - 1 ? B.basalt : B.old_bone)); if (eye || nose || (maw && !tooth)) p.b(u, h, z, eye ? B.lava : maw && h === 1 ? B.ember_vein : B.gloom_stone);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 13; k++) { const u = s * (8 + Math.floor(k * 0.8)), h = 15 + Math.floor(k * 0.6); p.b(u, h, -19 - (k >> 2), k > 10 ? B.gold : B.old_bone); p.b(u, h - 1, -19 - (k >> 2), B.old_bone); }
}
/** One ember egg on its bed: spots for the lever and for everything that falls apart with it. */
function egg(p: Stamp, n: number, u: number, v: number) {
  p.fill(u - 1, 0, v - 1, u + 1, 0, v + 1, (a, _h, b) => (a === u && b === v ? B.ember_vein : (a + b) & 1 ? B.log : B.thatch)); p.fill(u, 1, v, u, 3, v, B.ember_vein); p.b(u, 4, v, B.obsidian);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.fill(u + a, 1, v + b, u + a, 2, v + b, B.obsidian); for (let h = 1; h <= 2; h++) p.spot('crumble:shell' + n, u + a, h, v + b); }
  for (let h = 0; h <= 4; h++) p.spot('crumble:shell' + n, u, h, v); p.spot('lever:egg' + n, u, 0, v);
}
/** The order of the heartbeat: a different one in every world. */
const beatOrder = (seed: number, x: number, z: number) => [1, 2, 3, 4, 5].map(n => [hash(x + n * 13, z - n * 7, seed + 843), n]).sort((a, b) => a[0] - b[0]).map(q => q[1]);

export function nest(p: Stamp) {
  const ob = (u: number, h: number, v: number) => (p.wear(u, h, v) < 0.08 ? B.ember_vein : B.obsidian), bone = (u: number, h: number, v: number) => p.b(u, h, v, p.wear(u, h, v) < 0.08 ? B.gloom_stone : B.old_bone);
  const torch = (...l: Cell[]) => { for (const [u, v] of l) p.p('torch', u, 0, v); }, put = (t: PropType, ...l: Cell[]) => { for (const [u, v] of l) p.p(t, u, 0, v, p.int(0, 3)); };
  /** a claw or rib: from the foot at (u, v) up to height T, leaning by (du, dv) at the tip */
  const claw = (u: number, v: number, h0: number, T: number, du: number, dv: number, id: (u: number, h: number, v: number) => void, k = 2) => { for (let h = 0; h <= T; h++) { const t = (h / T) ** k, a = Math.round(u + du * t), b = Math.round(v + dv * t); id(a, h0 + h, b); if (h < T * 0.6) { const x = Math.abs(du) > Math.abs(dv) ? a - Math.sign(du) : a, z = Math.abs(du) > Math.abs(dv) ? b : b - Math.sign(dv); id(x, h0 + h, z); } } };

  /* --- the inner walls: strata of glass and fire, falls of lava, and teeth along every edge --- */
  for (let v = -58; v <= 53; v++) for (let u = -52; u <= 56; u++) {
    const sd = hollow(u, v); if (sd <= 0 || sd > 1.05 || v > 53) continue; const x = p.X(u, v), z = p.Z(u, v), n = p.w.noise(x * 0.16, z * 0.16, 850), e = p.wear(u, 0, v);
    for (let h = 0; h <= 7; h++) { const m = p.w.noise((x + z) * 0.12 + 7, h * 0.35 + (x - z) * 0.05, 851); if (h === 0 && e < 0.3) p.b(u, h, v, B.obsidian); else if (Math.abs(m) < 0.045) p.b(u, h, v, B.ember_vein); else if (m > 0.44) p.b(u, h, v, B.obsidian); else if (m < -0.34) p.b(u, h, v, B.gloom_stone); }
    if (n > 0.42 && e < 0.7 && level(u, v) === 0) p.fill(u, 0, v, u, 6, v, B.lava);
  }
  // the mountain is solid under the rooms: old caves would show through its cut walls, and could be a way in
  for (let v = -62; v <= 62; v++) for (let u = -62; u <= 62; u++) { if (u * u + v * v > 3844) continue; const x = p.X(u, v), z = p.Z(u, v), c = p.w.cave(x, z, p.w.landHeight(x, z)); if (c) p.fill(u, (c & 255) - p.y, v, u, (c >> 8) - 1 - p.y, v, B.basalt); }
  // the pit of the river is lined, so no old cave can open into it
  p.fill(-14, -4, 20, 14, -2, 21, ob); p.fill(-14, -4, 34, 14, -2, 35, ob); for (const s of [-1, 1]) p.fill(s * 13, -4, 21, s * 13, -1, 34, ob);

  /* --- the gate: a dragon's skull with its mouth open, and you walk in between the teeth --- */
  for (let v = 53; v <= 68; v++) for (let u = -12; u <= 12; u++) for (let h = 5; h <= 21; h++) {
    const a = Math.abs(u), t = Math.max(0, (v - 57) / 11), W = 7.4 - 3 * t ** 1.3, T = 11 - 4 * t; // t: from the cheeks to the nose
    const head = v <= 61 && (u / 11.6) ** 2 + ((h - 12.5) / 7.6) ** 2 + ((v - 55.5) / 5.6) ** 2 <= 1, nose = v >= 57 && a <= W && h <= T && !(a > W - 1.2 && h > T - 1.2), brow = v >= 59 && v <= 62 && a >= 3 && a <= 10 && Math.abs(h - 16 + (a - 3) * 0.2) < 1.1 && v - 59 < 4 - a * 0.15, cheek = v >= 58 && v <= 62 && a >= 8 && a <= 10 && h >= 7 && h <= 9; if (!head && !nose && !brow && !cheek) continue;
    if (a <= 4 && h > 6 && h < 9 && v > 54 && v < 65) continue; // hollow, or it would weigh on the light
    const eye = ((a - 6.8) / 2.5) ** 2 + ((h - 12.9 - a * 0.1) / 1.9) ** 2 <= 1 && v >= 58 && !brow, nos = nose && v >= 67 && a >= 1.5 && a <= 3 && h === Math.floor(T); if (eye && v >= 59) { p.b(u, h, v, B.air); continue; }
    p.b(u, h, v, eye ? B.lava : nos ? B.ember_vein : p.wear(u, h, v) < 0.05 ? B.gloom_stone : B.old_bone);
  }
  for (const u of [-4, -2, 2, 4]) p.fill(u, Math.abs(u) > 3 ? 2 : 3, 68, u, 5, 68, B.old_bone); // the front teeth hang over whoever comes in
  for (const s of [-1, 1]) {
    for (let v = 56; v <= 66; v += 2) { const T = v % 4 ? 2 : 1; p.fill(s * 4, 4 - T, v, s * 4, 5, v, B.old_bone); p.fill(s * 5, -1, v + 1, s * 5, v % 4 ? 1 : 2, v + 1, B.old_bone); } // upper and lower teeth
    p.fill(s > 0 ? 5 : -6, -2, 56, s > 0 ? 6 : -5, 0, 65, (u, h, v) => (p.wear(u, h, v) < 0.9 ? B.old_bone : B.gloom_stone));
    for (let k = 0; k < 15; k++) { const u = s * (8 + Math.floor(k * 0.75)), h = 17 + Math.floor(k * 0.55 + (k / 9) ** 2), v = 56 - Math.floor(k * 0.6); p.b(u, h, v, k > 12 ? B.gold : B.old_bone); if (k < 11) { p.b(u, h - 1, v, B.old_bone); p.b(u, h, v - 1, B.old_bone); } }
  }
  p.p('sign', 7, p.land(7, 69), 69); p.spot('sign', 7, p.land(7, 69), 69); for (const s of [-1, 1]) p.p('skull_post', s * 5, p.land(s * 5, 71), 71);

  /* --- 1. the forecourt: claws, and a gate of teeth held by one loose tooth --- */
  p.spot('door', 0, 0, 51); torch([-5, 52], [5, 52], [-3, 41], [3, 41]); for (const v of [52, 48, 44]) for (const s of [-1, 1]) claw(s * 7, v, 0, 11, -s * 5, 0, (u, h, w) => p.b(u, h, w, h > 8 ? B.old_bone : ob(u, h, w)), 2.2);
  gate(p, 'maw', -1, 39, 1, 39, 0, 7); for (const s of [-1, 1]) claw(s * 2, 40, 6, 6, -s * 2, 2, bone);
  p.fill(-5, -1, 45, -3, -1, 47, B.gloom_stone); p.fill(-4, 0, 46, -4, 3, 46, B.old_bone); p.b(-4, 4, 46, B.ember_vein); p.b(-5, 0, 46, B.old_bone); p.b(-4, 0, 45, B.old_bone); p.spot('lever:claw', -4, 0, 46);
  put('bones', [4, 48], [-3, 50], [2, 42]); put('ashbones', [5, 46]); p.spot('whisper:20', 0, 0, 49);

  /* --- 2. the Vein: a river two deep, stones that burn in turn --- */
  for (const [a, b, k] of STONES) { p.fill(a - 1, -4, b - 1, a + 1, -1, b + 1, (u, h, v) => (h < -1 ? B.obsidian : u === a && v === b ? B.ember_vein : (u + v + a + b) & 1 ? B.old_bone : B.gloom_stone)); p.spot('vent:' + k, a, 0, b); }
  for (const s of [-1, 1]) { p.fill(s * 13, -3, 26, s * 13, 9, 29, B.lava); p.fill(s * 13, 10, 25, s * 13, 10, 30, ob); for (const v of [25, 30]) claw(s * 13, v, -2, 13, -s * 4, 0, (u, h, w) => p.b(u, h, w, h > 8 ? B.old_bone : ob(u, h, w)), 3); } // where it comes out, and where it goes in
  torch([-11, 35], [6, 34], [-4, 34], [12, 21], [-10, 21], [0, 21], [7, 20], [3, 37]); put('cinderrock', [11, 20], [-9, 36]); put('bones', [6, 19], [-2, 36], [9, 35]); put('skull_post', [3, 36]); p.spot('guard:wisp,wisp', 5, 0, 19); p.spot('whisper:21', 0, 0, 35);

  /* --- 3. the brood chamber: everything here hatched, except one --- */
  const shell = (u: number, v: number, r: number, t: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = Math.hypot(a, b); if (q > r + 0.4) continue; if (q > r - 0.7) p.fill(u + a, 0, v + b, u + a, Math.floor(t * (0.35 + 0.65 * p.wear(u + a, 3, v + b))), v + b, B.old_bone); else p.b(u + a, -1, v + b, B.ember_vein); } };
  shell(-34, 30, 2, 4); shell(-35, 16, 2, 3); shell(-19, 30, 2, 3); shell(-20, 15, 1, 2); shell(-37, 23, 1, 2); p.spot(`hall:brood:${HALL.r}:${HALL.r}`, HALL.u, 0, HALL.v); for (const [i, u, v] of [[1, -34, 26], [2, -21, 27], [3, -31, 16], [4, -22, 18]]) p.spot('in:brood:' + i, u, 0, v);
  torch([-31, 33], [-23, 33], [-37, 27], [-37, 19], [-17, 26], [-30, 13], [-23, 13]); put('bones', [-29, 29], [-24, 21], [-31, 20], [-18, 22]); p.spot('whisper:22', -18, 0, 19);
  gate(p, 'nursery', -30, 35, -24, 35, 0, 7); egg(p, 1, -27, 37); p.p('crystal', -30, 0, 38); p.p('crystal', -24, 0, 38); for (const s of [-1, 1]) claw(-27 + s * 5, 34, 5, 8, -s * 4, 0, bone);
  gate(p, 'hatch', -28, 10, -26, 10, 0, 7); p.p('chest', -36, 0, 21, 1); p.spot('chest', -36, 0, 21);

  /* --- 4. the Heart: it beats, the beat runs through five stones, and one has to answer --- */
  for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const q = Math.hypot(u, v); if (q > 2.9) continue; const T = Math.round(5.5 - q * 1.3 + p.wear(u, 7, v)); p.fill(HEART.u + u, 0, HEART.v + v, HEART.u + u, T, HEART.v + v, (a, h, b) => (p.wear(a, h, b) < 0.45 ? B.ember_vein : p.wear(a, h + 9, b) < 0.3 ? B.lava : B.obsidian)); }
  for (const a of [0.8, 2.4, 3.9, 5.5]) for (let k = 0; k < 8; k++) { const q = 2 + k * 0.6; p.b(Math.round(HEART.u + Math.cos(a) * q), 5 + Math.round(k * 0.6), Math.round(HEART.v + Math.sin(a) * q), k > 5 ? B.obsidian : B.ember_vein); } // torn arteries
  const ord = beatOrder(p.w.seed, p.site.x, p.site.z); [108, 163, 215, 270, 325].forEach((deg, i) => { const c = Math.cos(deg / 57.296), s = Math.sin(deg / 57.296), u = Math.round(HEART.u + c * 10.4), v = Math.round(HEART.v + s * 10.4), T = 4 + (i % 2) * 2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) p.fill(u + a, 0, v + b, u + a, a || b ? T - 2 : T, v + b, B.obsidian); p.b(u, T + 1, v, B.ember_vein); const U = Math.round(HEART.u + c * 7.7), V = Math.round(HEART.v + s * 7.7); p.b(U, -1, V, B.gold); p.spot('order:embers:' + ord[i], U, 0, V); });
  torch([-26, 5], [-22, 1], [-22, -7], [-40, 3], [-37, -13]); put('bones', [-24, -9], [-35, 6]); p.spot('whisper:23', -28, 0, 4); gate(p, 'wing', -18, -3, -18, -1, 0, 7);

  /* --- 5. the bone gallery: a hall with no roof, and the reason why --- */
  for (let u = -12; u <= 22; u += 5) for (const s of [-1, 1]) if (!(s > 0 && u > 0 && u < 8)) claw(u, s > 0 ? 8 : -10, 0, 13, 0, -s * 5, bone, 2.4); // ribs
  for (let u = -14; u <= 22; u += 3) if (p.wear(u, 8, 0) < 0.75) { const v = Math.round(Math.sin(u * 0.35) * 2) - 1; p.fill(u, 0, v, u + 1, 0, v, B.old_bone); if (p.wear(u, 9, 0) < 0.5) p.b(u, 1, v, B.old_bone); if (p.wear(u, 7, 0) < 0.5) p.b(u, 0, v + 1, B.old_bone); } // her mother's spine
  egg(p, 2, 4, 11); p.p('chest', 1, 0, 12); p.spot('chest', 1, 0, 12); p.p('crystal', 7, 0, 12); torch([1, 8], [7, 8], [-14, 6], [-14, -8], [-5, -8], [13, 6], [22, 6], [22, -8], [12, -8]); put('ashbones', [-9, 5], [17, -6]); put('bones', [-3, 5], [10, 4], [16, 4], [-10, -6], [6, -7]); p.spot('whisper:24', -12, 0, -2); gate(p, 'rib', 25, -3, 25, -1, 0, 7);

  /* --- 6. the den: the Broodstone lies on the last egg --- */
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + 0.26, c = Math.cos(a), s = Math.sin(a), u = DEN.u + c * 11.6, v = DEN.v + s * 11.6; if (Math.abs(v + 2) < 4 || Math.abs(u - 37) < 5) continue; claw(u, v, 0, 12, -c * 4, -s * 4, (x, h, z) => p.b(x, h, z, h > 9 ? B.old_bone : ob(x, h, z)), 2.4); }
  for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const q = Math.hypot(u, v); if (q > 3.6 && q < 5.2) p.b(DEN.u + u, -1, DEN.v + v, (u + v) & 1 ? B.log : B.thatch); else if (q <= 3.6) p.b(DEN.u + u, -1, DEN.v + v, p.wear(u, 5, v) < 0.3 ? B.ember_vein : B.ash_sand); }
  p.spot('champ:stone', DEN.u + 1, 0, DEN.v); gate(p, 'cradle', 49, -4, 49, 0, 0, 7); egg(p, 3, 51, -2); p.p('crystal', 53, 0, -3); torch([35, 6], [41, 6], [31, 4], [31, -9], [45, 4], [45, -8], [41, -10]); put('bones', [34, 3], [42, -7], [33, -7]); p.spot('whisper:25', 29, 0, -2);

  /* --- 7. the throat --- */
  for (const [u, v, du, dv] of [[32, -16, 4, 0], [41, -17, -4, 0], [33, -23, 3, 1], [40, -25, -3, 2], [26, -29, 1, -4], [33, -34, -3, 3], [23, -30, 0, -4], [24, -38, 0, 4]]) claw(u, v, 0, 10, du, dv, bone, 2.2);
  torch([34, -14], [39, -20], [33, -26], [28, -34], [23, -32], [23, -36]); put('bones', [36, -20], [29, -30]); gate(p, 'crater', 21, -37, 21, -31, 0, 7); p.spot('whisper:26', 34, 0, -26);

  /* --- the flue: opens once the den has been seen, and makes a fall short --- */
  gate(p, 'flue', 8, 43, 8, 45, 0, 7); torch([14, 45], [22, 38], [22, 30], [30, 25], [38, 20], [37, 12]); put('bones', [17, 44], [23, 27], [37, 16]); p.p('chest', 24, 0, 45, 2); p.spot('chest', 24, 0, 45); put('cinderrock', [21, 23], [39, 26]);

  /* --- the crater --- */
  p.at(0, CR.v, 0, () => {
    for (let k = 0; k < 18; k++) { const a = (k + 0.5) / 18 * 6.283, big = k % 3 === 0; if (Math.sin(a) < -0.75 || Math.cos(a) > 0.94) continue; for (let h = 0; h < (big ? 11 : 7); h++) { const q = 21.5 - (h / 5.4) ** 1.6, u = Math.round(Math.cos(a) * q), v = Math.round(Math.sin(a) * q); p.b(u, 13 + h, v, h > (big ? 7 : 4) ? B.old_bone : ob(u, h, v)); if (h < 5) { p.b(u + 1, 13 + h, v, ob(u + 1, h, v)); p.b(u, 13 + h, v + 1, ob(u, h, v + 1)); } } } // fingers around the rim, leaning in
    p.at(0, -3, 0, () => skull(p)); // set back into the wall, off the floor
    // the hoard: a ring of charred trunks around more gold than is polite
    for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) { const q = Math.hypot(u, v), V = v - 9; if (q > 6.3) continue; if (q > 4.7) { if (!(v > 2 && Math.abs(u) <= 1)) p.b(u, -1, V, p.wear(u, 1, v) < 0.6 ? B.log : B.thatch); } else p.b(u, -1, V, p.wear(u, 0, v) < 0.6 ? B.gold : B.thatch); }
    for (const s of [-1, 1]) { p.p('chest', s * 7, 0, -16); p.spot('chest', s * 7, 0, -16); p.b(s * 7, -1, -16, B.gold); p.b(s * 6, -1, -16, B.gold); }
    put('bones', [11, 5], [-10, 8], [9, -8], [-12, -7], [4, 14]); torch([15, 4], [15, -4], [-12, 11], [-15, -5], [6, 16], [-8, -14], [8, -14]);
    p.spot('boss', 0, 0, 0); for (const [u, v] of [[10, 0], [-10, 0], [7, 11], [-7, 11]]) p.spot('enemy', u, 0, v); p.spot('whisper:27', 13, 0, 0);
  });
  // burnt things on the slopes
  for (let k = 0; k < 70; k++) { const a = p.rnd() * 6.283, d = 40 + p.rnd() * 26, u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d); if (v > 40 && Math.abs(u) < 12 || hollow(u, v) < 2.5) continue; p.p((['chartree', 'bones', 'deadtree', 'cinderrock', 'crystal', 'ashbones', 'chartree'] as PropType[])[k % 7], u, p.land(u, v), v); }
}

/* ================= the machinery ================= */
/** What the lair remembers between frames; nothing here needs saving. */
interface Mem { s: Structure; rot: number; t: number; step: number; wait: number; /** flight: 0..1 along the way, < 0 = none */ k: number; dir: number; lane: number; from: number; to: number; alt: number; burn: boolean; hit: boolean; rock: number; puff: number }
let mem: Mem | null = null, wyrm: { root: THREE.Group; wings: THREE.Group[]; tail: THREE.Object3D[] } | null = null;
const TAU = Math.PI * 2, FLY = 1.9, WARN = 1.25;
/** Her shape in the sky, built from boxes once and then only moved. Nose towards +z. */
function dragon(g: Rites['g']) {
  if (!wyrm) {
    const mats = new Map<string, THREE.Material>(), mat = (c: string) => { let m = mats.get(c); if (!m) mats.set(c, m = c[0] === '*' ? new THREE.MeshBasicMaterial({ color: c.slice(1) }) : new THREE.MeshLambertMaterial({ color: c })); return m; };
    const box = (o: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, c: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; o.add(m); return m; };
    const root = new THREE.Group(), wings: THREE.Group[] = [], tail: THREE.Object3D[] = [];
    box(root, 0, 0, 0, 1.7, 1.3, 3.4, '#38161e'); box(root, 0, 0.75, -0.2, 0.3, 0.5, 2.6, '#2a1a24'); box(root, 0, -0.62, 0.2, 1.1, 0.2, 2.8, '*#ff7a2a'); box(root, 0, 0.35, 2.2, 0.95, 0.9, 1.4, '#451a22'); box(root, 0, 0.55, 3.3, 0.8, 0.8, 1.1, '#38161e'); box(root, 0, 0.7, 4.4, 1.15, 0.85, 1.3, '#54202a'); box(root, 0, 0.5, 5.4, 0.8, 0.45, 1.1, '#451a22'); box(root, 0, 0.18, 5.2, 0.6, 0.16, 1.2, '*#ffb03c'); for (const s of [-1, 1]) { box(root, s * 0.5, 0.95, 4.9, 0.2, 0.22, 0.3, '*#ffe04a'); box(root, s * 0.42, 1.35, 3.6, 0.2, 0.22, 1.1, '#e8d2a8'); }
    for (let i = 0; i < 6; i++) tail.push(box(root, 0, 0, -2.2 - i * 1.0, 1.1 - i * 0.16, 0.9 - i * 0.13, 1.1, i % 2 ? '#38161e' : '#451a22'));
    for (const s of [-1, 1]) { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.8, 0.4, 0.6); box(a, s * 1.7, 0, 0, 3.4, 0.22, 0.3, '#2a1a24'); box(a, s * 1.7, -0.04, -1.2, 3.2, 0.08, 2.3, '#5c1c22'); b.position.x = s * 3.4; box(b, s * 1.7, 0, 0, 3.4, 0.18, 0.24, '#2a1a24'); box(b, s * 0.9, -0.04, -1.0, 1.8, 0.08, 1.9, '#4c161c'); box(b, s * 2.3, -0.04, -0.6, 1.1, 0.08, 1.2, '#4c161c'); box(b, s * 1.75, -0.02, -1.3, 0.1, 0.12, 2.4, '#2a1a24'); a.add(b); root.add(a); wings.push(a, b); }
    root.scale.setScalar(1.35); root.visible = false; wyrm = { root, wings, tail };
  }
  if (wyrm.root.parent !== g.scene) g.scene.add(wyrm.root); return wyrm;
}
/** Everything that moves by itself in here. */
function tick(r: Rites, s: Structure, dt: number) {
  const g = r.g, p = g.hero.pos; if (mem?.s !== s) mem = { s, rot: g.world.plan.rotOf(s), t: 0, step: -1, wait: 3, k: -1, dir: 1, lane: 0, from: 0, to: 0, alt: 9, burn: false, hit: false, rock: 1, puff: 0 };
  const m = mem, C = [1, 0, -1, 0][m.rot], S = [0, 1, 0, -1][m.rot], dx = p.x - s.x, dz = p.z - s.z, u = dx * C - dz * S, v = dx * S + dz * C, X = (a: number, b: number) => s.x + a * C + b * S, Z = (a: number, b: number) => s.z - a * S + b * C;
  // the roof is not a door: whoever comes in over the rim is breathed out again, at the front
  if (p.y > s.y + 4.5 && Math.hypot(u, v) < NEST_R - 7 && g.hp > 0 && !g.enemies.boss) {
    const d = s.spots.find(q => q.type === 'door'); if (d) { g.bits.burst(p.x, p.y + 0.5, p.z, ['#ff9a3c', '#ffd45e', '#3a3038'], 26, 6); p.set(d.x, d.y, d.z); g.hero.vy = 0; g.hero.push.set(0, 0, 0); g.hero.inv = Math.max(g.hero.inv, 1); g.flash(0.6); g.shake(0.7); g.sfx('fx:dragon_hurt', 0.8); g.sfx('fire'); g.say('Lumi: It sneezed. We were in the nose. Front door, please.', 5); } return;
  }
  if (!r.has(s, 'crossed') && Math.hypot(u - DEN.u, v - DEN.v) < 9.5) { r.set(s, 'crossed'); g.ui.toast('Far behind you, a flue falls open'); }
  // the heart plays its five stones, over and over, until somebody answers
  if (!r.has(s, 'embers') && Math.hypot(u - HEART.u, v - HEART.v) < 13 && !g.enemies.boss) {
    m.t += dt; const T = 0.85, n = Math.floor(m.t / T); if (n !== m.step) {
      m.step = n; if (n > 8) { m.t = 0; m.step = -1; } const hx = X(HEART.u, HEART.v), hz = Z(HEART.u, HEART.v);
      if (n === 0) { g.sfx('boss_slam', 0.35, hx, hz); g.shake(0.1); r.E.fx.ring(hx, s.y + 0.3, hz, 2, 6, 1.1, 0.6, ['#ffffff', '#ff8a3c', '#a02018']); }
      const q = n > 0 && n < 6 ? s.spots.find(o => o.type === 'order:embers:' + n) : null;
      if (q) { g.sfx('soul', 0.35 + n * 0.08, q.x, q.z); r.E.fx.mark('circle', q.x, q.y, q.z, 0, 1.5, 0, 0.6, '#ffd45e'); r.E.fx.ring(q.x, q.y + 0.2, q.z, 0.3, 2.2, 0.9, 0.55, ['#ffffff', '#ffd45e', '#ff6a2a']); const ex = q.x - hx, ez = q.z - hz; for (let i = 0; i < 12; i++) g.bits.spark(hx + ex * i / 12, s.y + 3.4 - i * 0.2, hz + ez * i / 12, ex * 0.15, 0, ez * 0.15, i & 1 ? '#ffd45e' : '#ff7a2a', 0.45, 0.16); for (let i = 0; i < 10; i++) g.bits.spark(q.x, q.y + 0.2, q.z, Math.cos(i) * 0.4, 5 + i * 0.3, Math.sin(i) * 0.4, '#ffe9a0', 0.6, 0.14); }
    }
  } else { m.t = 0; m.step = -1; }
  /* the mother: once as an omen over the forecourt, then again and again along the gallery */
  const W = dragon(g), here = u > -15.6 && u < 23.9 && v > -9.8 && v < 13.9, open = here && v < 7.9 && !g.enemies.boss && g.hp > 0;
  const send = (from: number, to: number, lane: number, burn: boolean) => { m.k = 0; m.dir = Math.sign(to - from); m.from = from; m.to = to; m.lane = lane; m.burn = burn; m.hit = false; g.sfx('fx:dragon_roar', burn ? 0.4 : 0.7); g.shake(burn ? 0.2 : 0.6); };
  if (m.k < 0) {
    if (!r.has(s, 'omen') && Math.abs(u) < 6 && v < 50 && v > 41) { r.set(s, 'omen'); r.snuff = 1; send(-34, 34, 46, false); }
    else if (open && !r.has(s, 'crossed')) { m.wait -= dt; if (m.wait <= 0) { m.wait = 3.4; const d = Math.random() < 0.5 ? 1 : -1, lane = clamp(v + (Math.random() - 0.5) * 2, -7, 5); send(d > 0 ? -16 : 24, d > 0 ? 24 : -16, lane, true); r.E.fx.mark('line', X(m.from, lane), s.y, Z(m.from, lane), Math.atan2(C * d, -S * d), 40, 5.4, WARN, '#ff7a2a'); } }
    if (m.k < 0) W.root.visible = false;
  }
  if (m.k >= 0) {
    m.k += dt; const lead = m.burn ? WARN : 0.7, q = (m.k - lead) / (m.burn ? 1.35 : FLY), a = m.from + (m.to - m.from) * q; // q 0..1 while she is over the room, a little more on both sides
    const away = Math.max(0, -q, q - 1), alt = (m.burn ? 6.8 : 8.5) + away * 9; W.root.visible = q > -0.9 && q < 1.9; W.root.position.set(X(a, m.lane), s.y + alt, Z(a, m.lane)); W.root.rotation.set(-away * 0.35 * Math.sign(q - 0.5), Math.atan2(C * m.dir, -S * m.dir), Math.sin(g.t * 2) * 0.08);
    const f = Math.sin(g.t * 9) * (q > 0 && q < 1 ? 0.3 : 0.65); W.wings[0].rotation.z = -f; W.wings[2].rotation.z = f; W.wings[1].rotation.z = -f * 0.8; W.wings[3].rotation.z = f * 0.8; W.tail.forEach((o, i) => { o.position.x = Math.sin(g.t * 4 - i * 0.6) * i * 0.14; });
    if (m.burn && q > 0 && q < 1.08) {
      const x = X(a + m.dir * 6, m.lane), z = Z(a + m.dir * 6, m.lane), front = a + m.dir * 3;
      for (let i = 0; i < 5; i++) { const w = (Math.random() - 0.5) * 5, t = 0.22 + Math.random() * 0.14, b = front - m.dir * Math.random() * 3; g.bits.spark(x, s.y + alt, z, (X(b, m.lane + w) - x) / t, -alt / t, (Z(b, m.lane + w) - z) / t, ['#fff0b0', '#ff9a3c', '#e2483d'][i % 3], t, 0.34); }
      if ((m.puff -= dt) <= 0) { m.puff = 0.07; const w = (Math.random() - 0.5) * 4.4, X1 = X(front, m.lane + w), Z1 = Z(front, m.lane + w); g.bits.burst(X1, s.y + 0.3, Z1, ['#ff9a3c', '#ffd45e', '#c8321e'], 7, 4); for (let i = 0; i < 4; i++) g.bits.spark(X1, s.y + 0.1, Z1, Math.random() - 0.5, 2.5, Math.random() - 0.5, '#ff7a2a', 0.8, 0.26, -1); g.sfx('fire', 0.35, X1, Z1); }
      if (!m.hit && Math.abs(u - front) < 1.9 && Math.abs(v - m.lane) < 2.8) m.hit = r.E.hitHero(3, X(front - m.dir, m.lane), Z(front - m.dir, m.lane), 8, s.y);
    }
    if (q > 1.9) m.k = -1;
  }
  if (open && !r.has(s, 'crossed') && (m.rock -= dt) <= 0) { // and what the beat of her wings shakes loose
    m.rock = 1.5; const a = Math.random() * TAU, d = Math.random() * 3.2, U = clamp(u + Math.cos(a) * d, -14, 22), V = clamp(v + Math.sin(a) * d, -8, 6), x = X(U, V), z = Z(U, V); r.E.fx.mark('circle', x, s.y, z, 0, 1.35, 0, 1, '#ff5a2a'); r.E.fx.shoot('ball', x, s.y + 12, z, 0, -12, 0, 1, 0, false);
    r.E.after(1, () => { g.bits.burst(x, s.y + 0.4, z, ['#3a3038', '#8a5f43', '#ff8a3c'], 16, 5); r.E.fx.ring(x, s.y + 0.15, z, 0.2, 1.9, 0.9, 0.3, ['#ffffff', '#ff9a3c', '#c8321e']); g.sfx('boss_slam', 0.3, x, z); r.E.circle(x, z, 1.35, 2, 7, s.y); });
  }
}

export const NEST: LairPlan = {
  boss: 'dragon', radius: NEST_R, tone: 'fire', dread: 0.6, arena: 17.5, need: ['claw', 'brood', 'egg1', 'embers', 'egg2', 'stone', 'egg3'],
  gates: { maw: ['claw'], nursery: ['brood'], hatch: ['brood', 'egg1'], wing: ['embers'], rib: ['egg2'], cradle: ['stone'], flue: ['crossed'], crater: ['egg1', 'egg2', 'stone', 'egg3'] },
  orders: { embers: { n: 5, label: 'Answer the beat', step: 'beats answered', wrong: 'Lumi: It skipped. It did NOT like that. Watch it once through, then copy it.', right: 'Lumi: It thinks you are one of its own. Please do not think about that too long.', wake: ['wisp', 'scorpion'] } },
  halls: { brood: { title: 'The Brood Chamber', sub: 'They hatched early. They hatched hungry.', waves: [['scorpion', 'scorpion', 'bat'], ['wisp', 'wisp', 'scorpion'], ['orc', 'scorpion', 'bat']], done: 'The chamber cools', elite: 'molten', loot: [['core_ember', 1]] } },
  champs: { stone: { id: 'golem', elite: 'molten', name: 'The Broodstone', hp: 440, call: 'That was not a rock. It was sitting.', fall: 'The Broodstone cracks', after: 'Behind it, the last egg.', escort: ['wisp'], loot: ['dragon_scale', 2] } },
  levers: {
    claw: { label: 'Pull the loose tooth', wake: ['scorpion'], toast: 'Something swallows', reach: 2.6 },
    egg1: { label: 'Break the ember egg', wake: ['wisp'], toast: 'One heartbeat less', reach: 2.9, crumble: 'shell1' }, egg2: { label: 'Break the ember egg', wake: [], toast: 'Two heartbeats less', say: 'Lumi: She felt that one. RUN.', reach: 2.9, crumble: 'shell2' }, egg3: { label: 'Break the last ember egg', wake: ['wisp', 'scorpion'], toast: 'No heartbeats left. Except hers.', reach: 2.9, crumble: 'shell3' },
  },
  whispers: {
    20: 'Warm air comes out of the skull. Then it goes back in.', 21: 'The stones breathe one after another. Everything in here takes turns, except the fire.', 22: 'So many shells. All of them broken from the inside. All but one.', 23: 'It has been beating alone for a very long time. It only wants an answer.',
    24: 'The bones all lie with their heads under their arms. They heard her coming, too.', 25: 'In the middle of the nest lies a boulder. The boulder has tucked something in.', 26: 'The walls are smooth here. Something large goes up and down, often.', 27: 'Everything here is burnt except the bones. The bones were kept.',
  },
  lumi: 'Three eggs, three heartbeats, and a lot of mountain in between. She will not come down while they sleep. ...I am sorry, eggs.', ready: ['Silence', 'The throat is open. Then, very slowly, a shadow over the sun.'],
  tick,
};
