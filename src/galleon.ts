// The Drowned Galleon: the ground, the building and the rites of the Salt Widow's lair.
// A dead leviathan lies curled around a wreck. In through its jaws, down its throat, out between its ribs into a harbour of lost ships,
// through the galleon from bow to stern, past her own guns, and only then down to the shore where the captain waits.
import { B, PropType, SEA, World, clamp, hash } from './world';
import { local } from './structures';
import type { Pad, Site, Stamp } from './structures';
import type { Rites, LairPlan, Use } from './rites';
import type { Structure } from './api';

export const BAY_R = 50, /** the ship's keel lies along this line */ SHIP_V = 2;
/** the middle of the captain's shore, and the inside of the leviathan's coil */ const SHORE = -26, COIL = 46;
const back = (u: number, v: number) => Math.hypot(u, v - SHORE);
/** Where the wall around the shore begins; behind the captain there is more sea. */
const reef = (v: number) => 17 + 2.7 * clamp((SHORE - 3 - v) / 6, 0, 1);
/** How far the ground lies below the floor: the harbour at the bow, and the sea the captain looks at. */
function bed(u: number, v: number): number {
  const harbour = 11.4 - Math.hypot(u + 35, (v - 3) * 0.85) + Math.sin(u * 0.9 + v * 0.5) * 0.7, q = back(u, v), sea = v < SHORE - 2 && q < reef(v) + 1 ? (q - 14.9) * 1.4 : 0, d = Math.max(harbour, sea); return d > 0 ? -Math.min(4, Math.ceil(d)) : 0;
}

/* ================= the ground ================= */
export function bayPad(w: World, s: Site): Pad {
  const y = s.y, R = BAY_R;
  return {
    r: R, blend: 12,
    h: (dx, dz, nat, d) => { const [u, v] = local(s, dx, dz); if (d > 0) { const e = Math.ceil(d), low = v > 0 ? Math.floor(4 * clamp((17 - Math.abs(u)) / 6, 0, 1)) : 0; return clamp(nat, y - Math.max(0, e - low), y + Math.max(0, e - low)); } /* level ground under the jaws */ return Math.max(SEA - 3, y + bed(u, v)); },
    top: (dx, dz, h) => {
      const d = Math.hypot(dx, dz), x = s.x + dx, z = s.z + dz, e = w.noise(x * 0.1, z * 0.1, 849) + hash(x, z, 849) * 0.12; if (d > R + 1 + w.noise(x * 0.12, z * 0.12, 843) * 6) return 0;
      if (h < y) return e > 0.1 ? B.mud : B.ash_sand; return e > 0.24 ? B.sand : e < -0.3 ? B.mud : hash(x, z, 850) < 0.03 ? B.gloom_stone : B.ash_sand;
    },
  };
}

/* ================= the building ================= */
type Mat = (u: number, h: number, v: number) => number;
/** Half the width of the hull. */
const beam = (u: number) => Math.round(u < -12 ? 9 * Math.sqrt(Math.max(0, 1 - ((-12 - u) / 17) ** 2)) : u > 22 ? 9 - (u - 22) * 0.12 : 9);
/** The ship's guns: where they stand, which way they fire (along u), how far, and on which beat. */
const GUNS: [number, number, number, number, number][] = [[25, 16, -1, 14, 0], [25, 20, -1, 14, 2], [25, 24, -1, 14, 1], [25, 28, -1, 14, 0], [41, 18, -1, 11, 1], [43, 13, -1, 13, 0], [44, 8, -1, 13, 2], [44, 3, -1, 13, 1], [44, -2, -1, 13, 0]];
/** Pockets between the ribs, where the breath does not reach: v and side. */
const POCKETS: [number, number][] = [[36, 1], [36, -1], [29, 1], [29, -1], [22, 1], [22, -1]];

export function galleon(p: Stamp) {
  const rock: Mat = (u, h, v) => { const q = p.wear(u, h, v), n = p.w.noise(u * 0.17 + h * 0.31, v * 0.17 - h * 0.13, 851); return q < 0.04 ? B.old_bone : h < 2 && q < 0.4 ? B.mossy_brick : n > 0.16 ? B.gloom_stone : n < -0.2 ? B.slate : B.basalt; };
  const weed = (u: number, h: number, v: number) => p.w.noise(u * 0.15 + h * 0.1, v * 0.15 - h * 0.08, 855); // where the sea has painted things green
  /** long planks, black tar, and a green line where the water used to stand */
  const hull: Mat = (u, h, v) => { const q = p.wear(u, h, v), n = weed(u, h, v), run = hash(Math.floor((u + v + h * 3) / 6), h + 60, 857), low = 2.2 + n * 7; return h < low ? (q < 0.22 ? B.mossy_brick : n > 0.18 || q > 0.86 ? B.roof_teal : B.dark_brick) : (h + 41) % 4 === 0 ? B.dark_brick : run < 0.34 ? B.gloom_stone : q < 0.03 ? B.mossy_brick : B.log; };
  const deck = (u: number, v: number) => { const q = p.wear(u, 1, v), n = weed(u, 3, v); return n > 0.2 ? (q < 0.25 ? B.mossy_brick : B.mud) : n > 0.13 || q < 0.07 ? B.mud : q < 0.1 ? B.gloom_stone : B.plank; };
  const bone: Mat = (u, h, v) => (p.wear(u, h, v) < 0.09 ? B.mossy_brick : B.old_bone);
  /** thick walls are hollow one step up, unseen, so that a wall the camera opens shows its footing and not the caves below */
  const thick = (inside: boolean, m: Mat): Mat => (inside ? (u, h, v) => (h === 1 ? B.air : m(u, h, v)) : m);
  /** a wall from one place to another, as crooked as the wreck it came from; its foot stands on the sea bed */
  const seg = (u0: number, v0: number, u1: number, v1: number, top: number, th: number, m: Mat = hull) => {
    const L = (u1 - u0) ** 2 + (v1 - v0) ** 2; for (let v = Math.floor(Math.min(v0, v1) - th); v <= Math.max(v0, v1) + th; v++) for (let u = Math.floor(Math.min(u0, u1) - th); u <= Math.max(u0, u1) + th; u++) { const t = clamp(((u - u0) * (u1 - u0) + (v - v0) * (v1 - v0)) / L, 0, 1); const e = Math.hypot(u - u0 - t * (u1 - u0), v - v0 - t * (v1 - v0)); if (e > th) continue; p.fill(u, -5, v, u, top + Math.floor(p.wear(u, 41, v) * 3) - 1, v, thick(e < th - 1.45, m)); }
  };
  const lamps = (...l: [number, number][]) => { for (const [u, v] of l) p.p('crystal_lamp', u, 0, v); }, bones = (...l: [number, number][]) => { for (const [u, v] of l) p.p('bones', u, 0, v, p.int(0, 3)); };
  const props = (l: [PropType, number, number][]) => { for (const [t, u, v] of l) p.p(t, u, 0, v, p.int(0, 3)); };
  /** a tusk or rib that leans over from u,v towards du,dv */
  const tusk = (u: number, v: number, du: number, dv: number, T: number, lean: number, fat = 5) => { for (let h = -4; h <= T; h++) { const k = Math.max(0, h / T) ** 2.2 * lean, a = Math.round(u + du * k), b = Math.round(v + dv * k); p.b(a, h, b, bone(a, h, b)); if (h < fat) { p.b(a - Math.sign(du), h, b - Math.sign(dv), bone(a, h, b)); } } };

  /* --- the coil: the leviathan's own back is the wall around everything --- */
  for (let v = -51; v <= 51; v++) for (let u = -51; u <= 51; u++) {
    const q = Math.hypot(u, v); if (q < COIL || q > 50.2) continue; const a = Math.atan2(v, u), knob = Math.cos(a * 34), T = Math.round(11 + p.w.noise(u * 0.09, v * 0.09, 852) * 4 + (knob > 0.2 && q > 47 && q < 49.4 ? 3 : 0) - (q > 49.3 ? 1 : 0));
    p.fill(u, -5, v, u, T, v, thick(q > 47.1 && q < 48.9 && !(v > 0 && Math.abs(u) < 6), (x, h, z) => (h > T - 3 && knob > 0.2 && q > 47 ? bone(x, h, z) : rock(x, h, z))));
  }
  for (let k = 0; k < 34; k++) { const a = (k + 0.5) / 34 * 6.283, c = Math.cos(a), d = Math.sin(a); if (d > 0.93) continue; for (let h = -4; h <= 19; h++) { const q = h < 8 ? 45.4 : 45.4 + Math.sin((h - 8) / 11 * 3.14) * 1.5 - Math.max(0, h - 14) * 0.7, u = Math.round(c * q), v = Math.round(d * q); if (h > 16 && k % 3) continue; p.b(u, h, v, bone(u, h, v)); if (h < 13) p.b(Math.round(c * (q + 1)), h, Math.round(d * (q + 1)), bone(u, h, v)); } }

  /* --- the skull, and the road in between its teeth --- */
  for (let v = 40; v <= 55; v++) for (let u = -13; u <= 13; u++) { // sheer sides and a high brow: nobody climbs in over her nose
    const a = Math.abs(u), w = v < 47 ? 13 : 8.4 - (v - 47) * 0.22, T = v < 47 ? Math.round(18.5 - (a / 13) ** 2 * 5.5 - Math.max(0, 43 - v)) : Math.round(14.6 - (v - 47) * 0.12 - (a / w) ** 4 * 1.6), lo = v < 50 && a > 3 ? -3 : 5; if (a > w || v < 42 && a > 11) continue;
    for (let h = lo; h <= T; h++) { const e = ((a - 5.6) / 2.6) ** 2 + ((h - 10 - (a - 5) * 0.25) / 2.3) ** 2, socket = e <= 1 && v >= 45, nose = v > 53 && h > 8 && h < 11 && a > 0 && a < 4; if (socket || nose) { if (v === 45 || v === 54) p.b(u, h, v, B.gloom_stone); continue; } p.b(u, h, v, h === 1 && a > 5 && a < w - 1.5 && v > 42 && v < 47 ? B.air : bone(u, h, v)); }
  }
  for (const s of [-1, 1]) { p.fill(s * 5, 7, 47, s * 6, 7, 48, B.old_bone); p.p('crystal_lamp', s * 5, 8, 47); p.p('crystal_lamp', s * 6, 8, 47); } // something is still burning in there
  p.fill(-3, 0, 40, 3, 4, 50, B.air); p.fill(-3, -1, 40, 3, -1, 50, (u, _h, v) => (p.wear(u, 0, v) < 0.4 ? B.mud : B.old_bone));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const v = k > 3 ? 55 : 49 + k * 2, u = s * (k > 3 ? 3 : 6), t = k % 2 ? 2 : 1; p.fill(u, t, v, u, 5, v, B.old_bone); } // upper teeth
    for (let k = 0; k <= 11; k++) { const v = 51 + k, u = Math.round(s * (12.4 - (k / 11) ** 2 * 5)), y = p.land(u, v); p.fill(u, y - 2, v, u, y + (k < 8 ? 0 : 1), v, bone); if (k % 3 === 1) tooth(p, u, y, v, 5 + (k & 1)); } // lower jaw, sunk in the sand
    for (let k = 0; k < 12; k++) { const u = s * (8 + Math.round((k / 11) ** 1.5 * 8)), h = 16 + Math.round(Math.sin(k / 11 * 2) * 5); p.fill(u, h - 1, 45 - (k >> 1), u, h, 45 - (k >> 1), bone); } // horns, swept back
  }
  p.p('sign', 7, p.land(7, 59), 59); p.spot('sign', 7, p.land(7, 59), 59); p.p('skull_post', -7, p.land(-7, 59), 59);

  /* --- the throat: closed, open to the sky, with pockets between the ribs --- */
  const flesh: Mat = (u, h, v) => { const n = p.w.noise(v * 0.16 + u * 0.05, h * 0.45 + u * 0.1, 853), q = p.wear(u, h, v); return n > 0.3 ? B.blood_cloth : n > 0.17 ? B.roof_teal : h < 2 && q < 0.3 || q < 0.03 ? B.mossy_brick : n < -0.06 ? B.gloom_stone : B.roof_plum; };
  p.fill(-11, -3, 12, 11, 8, 42, (u, h, v) => (Math.abs(u) <= 5 && v >= 16 && v <= 41 ? h > -1 ? B.air : h === -1 ? (p.w.noise(u * 0.3, v * 0.14, 854) > 0.24 ? B.roof_teal : Math.abs(u + Math.sin(v * 0.5) * 1.5) < 1.2 ? B.mud : p.w.noise(u * 0.3, v * 0.14, 854) < -0.12 ? B.gloom_stone : B.roof_plum) : -1 : h === 8 && (u * 3 + v) % 4 ? -1 : h === 1 && (Math.abs(u) > 6 && Math.abs(u) < 11 || v > 12 && v < 15) ? B.air : flesh(u, h, v)));
  p.fill(-3, 0, 42, 3, 8, 42, (_u, h) => (h < 5 ? B.air : B.old_bone));
  for (const [v, s] of POCKETS) for (let k = -1; k <= 1; k++) { p.fill(s > 0 ? 6 : -8, 0, v + k, s > 0 ? 8 : -6, 8, v + k, B.air); p.fill(s > 0 ? 6 : -8, -1, v + k, s > 0 ? 8 : -6, -1, v + k, B.old_bone); }
  for (const [v, s] of POCKETS) { p.fill(s * 9, 0, v - 2, s * 9, 7, v + 2, flesh); for (const k of [-2, 2]) for (let a = 6; a <= 8; a++) p.fill(s * a, 0, v + k, s * a, 7, v + k, flesh); }
  for (const v of [39, 32, 25, 18]) for (const s of [-1, 1]) for (let h = 0; h <= 13; h++) { const u = s * Math.round(5 + Math.sin(Math.min(1, h / 9) * 3.14) * 1.6 - Math.max(0, h - 9) * 0.7); p.b(u, h, v, bone(u, h, v)); p.b(u + s, h, v, bone(u, h, v)); if (h < 9) p.b(u + s, h, v + 1, bone(u, h, v)); }
  p.fill(-11, 0, 18, -6, 7, 22, flesh); p.fill(-11, 0, 19, -6, 8, 21, B.air); p.fill(-11, -1, 19, -6, -1, 21, B.mud); for (const v of [18, 22]) p.fill(-11, 0, v, -10, 9, v, bone); // out, between two ribs
  lamps([-4, 40], [8, 36], [-8, 29], [8, 22], [-4, 16]); bones([7, 35], [-7, 30], [4, 17], [3, 40]); p.p('skull_post', -8, 0, 36);
  p.spot('door', 0, 0, 41); p.spot('whisper:10', 0, 0, 38); p.spot('whisper:11', 0, 0, 21);

  /* --- the harbour of lost ships: two wrecks, two bells, black water and a few old boards between --- */
  /** a wreck: ribs, a torn side, a bell on a frame; the way in is at +v */
  const wreck = (u: number, v: number, rot: number, L: number, W: number, T: number, n: number) => p.at(u, v, rot, () => {
    for (let a = -L; a <= L; a++) { const w = Math.round(W * Math.sqrt(Math.max(0, 1 - (a / (L + 0.6)) ** 2))); for (let b = -w; b <= w; b++) { const e = Math.abs(b) >= w - 1 || Math.abs(a) >= L - 1; p.b(a, -1, b, deck(a, b)); if (e && !(b > 0 && a >= -1 && a <= 1)) p.fill(a, -4, b, a, Math.round(T + Math.abs(a) * 0.45 + p.wear(a, 7, b) * 1.6 - (b > 0 ? 1 : 0)), b, hull); } if (a % 3 === 0 && Math.abs(a) < L) for (const s of [-1, 1]) p.fill(a, T, s * (w + 1), a, T + 3 + (Math.abs(a) >> 1), s * (w + 1), B.old_bone); }
    p.fill(L - 3, 0, 0, L - 3, T + 9, 0, B.log); p.fill(L - 3, T + 6, -4, L - 3, T + 6, 4, B.log); for (let b = -4; b <= 4; b++) for (let h = T + 1; h < T + 6; h++) if (p.w.noise(b * 0.5 + u, h * 0.5, 860) < 0.12) p.b(L - 3, h, b, h % 3 ? B.gloom_stone : B.blood_cloth);
    bell(p, n, 0, -1); p.p('chest', -L + 3, 0, 0, 1); p.spot('chest', -L + 3, 0, 0); p.p('crystal_lamp', 3, 0, -1); p.p('bones', -3, 0, 1); p.p('barrel', L - 4, 0, 1);
  });
  seg(-12, 31, -21, 25, 7, 1.3); seg(-22, 17, -22, 23, 5, 1.2); // broken sides of other ships make a lane of it
  wreck(-27, 32, 2, 10, 5, 6, 1); wreck(-29, -26, 0, 9, 5, 6, 2); seg(-39, 18, -33, 24, 6, 1.2); seg(-40, -14, -30, -17, 7, 1.3); seg(-20, -14, -23, -19, 6, 1.2);
  for (const [u, v, du, dv, T] of [[-17, 38, 1, 0, 14], [-15, 26, -1, 0, 9], [-42, 14, 1, 0, 13], [-41, -10, 1, 0, 13], [-24, -13, 0, -1, 10], [-37, -26, 1, 0, 11], [-30, 9, 0, -1, 12], [-39, 1, 1, 0, 15], [-33, -5, 0, 1, 9]]) tusk(u, v, du, dv, T, 3);
  // an anchor as tall as a house
  p.fill(-14, -1, 34, -14, 10, 34, B.rust_iron); p.fill(-17, 9, 34, -11, 9, 34, B.rust_iron); for (let k = -4; k <= 4; k++) p.fill(-14 + k, Math.round(k * k * 0.25), 34, -14 + k, Math.round(k * k * 0.25) + 1, 34, B.rust_iron);
  // boards around the bow; two of them are missing, so jump or get wet
  const board = (u: number, v: number, w = 1) => { for (let a = 0; a <= w; a++) { if (p.wear(u + a, 3, v) < 0.05) continue; p.b(u + a, -1, v, B.plank); } if ((u * 3 + v) % 5 === 0) p.fill(u, -5, v, u, -2, v, B.log); };
  for (let v = -10; v <= 15; v++) { if (v === 8 || v === 9) continue; board(-32, v, 2); } p.fill(-29, -1, 1, -27, -1, 3, B.plank); for (const v of [-10, -3, 6, 13]) p.fill(-33, -5, v, -33, 2, v, B.log); p.fill(-29, -5, 4, -29, 2, 4, B.log);
  lamps([-13, 22], [-18, 20], [-33, 14], [-29, 0], [-31, -11], [-22, -12], [-36, -33], [-38, 27], [-20, 37]);
  props([['skull_post', -16, 23], ['skull_post', -25, 20], ['bones', -14, 18], ['bones', -40, 24], ['crate', -19, 28], ['barrel', -20, 28], ['deadtree', -41, 20], ['deadtree', -26, -36], ['bones', -21, -28], ['skull_post', -36, -20], ['skull_post', -22, -33], ['crate', -39, -22], ['deadtree', -39, -17], ['bones', -25, -14], ['rock', -17, 14], ['rock', -36, 38]]);
  for (let k = 0; k < 26; k++) { const u = -p.int(14, 43), v = p.int(-38, 40); if (Math.hypot(u, v) > 43 || bed(u, v) || beam(u) + 2 > Math.abs(v - SHIP_V) || back(u, v) < 23 || Math.hypot(u + 27, v - 32) < 12 || Math.hypot(u + 29, v + 26) < 11 || v > 16 && v < 24 && u > -20) continue; p.p((['skull_post', 'bones', 'rock', 'drygrass'] as PropType[])[k % 4], u, 0, v, p.int(0, 3)); }
  p.spot('guard:skeleton,bat', -17, 0, 20); p.spot('guard:skeleton,skeleton', -33, 0, 19); p.spot('guard:spider,skeleton', -31, 0, -13); p.spot('whisper:13', -15, 0, 21); p.spot('whisper:14', -31, 0, 4); p.spot('enemy', -36, 0, 22); p.spot('enemy', -27, 0, -12);

  /* --- the galleon, split open at the bow --- */
  const V = SHIP_V; for (let u = -28; u <= 31; u++) {
    const w = beam(u), T = u < -12 ? 9 + Math.round((-12 - u) * 0.4) : u > 12 ? 13 : 9;
    for (let k = -w; k <= w; k++) {
      const v = V + k, side = Math.abs(k) >= 8 || u < -14 && Math.abs(k) >= 2 || u >= 29, prow = u < -14 && Math.abs(k) >= 2;
      if (side) p.fill(u, -5, v, u, T - (Math.abs(k) < w && !prow ? 1 : 0) - (p.wear(u, 43, v) < 0.25 ? 1 : 0), v, thick(prow && Math.abs(k) > 2 && Math.abs(k) < w && u > -28 && u < -15, hull)); else { p.fill(u, -5, v, u, -2, v, B.log); p.b(u, -1, v, deck(u, v)); p.fill(u, 0, v, u, 14, v, B.air); }
    }
    if (u > -14 && u < 29 && u % 5 === 0) for (const s of [-1, 1]) { p.fill(u, 0, V + s * 7, u, T + 4, V + s * 7, B.old_bone); p.fill(u, T + 3, V + s * 6, u, T + 5, V + s * 6, B.old_bone); } // her ribs
  }
  for (const s of [-1, 1]) { for (const [u, h] of [[-24, 9], [-23, 9], [-24, 10], [-23, 10]]) { const v = V + s * beam(u); p.fill(u, h, v, u, h, v + s, B.amber_lamp); } for (let k = 0; k < 9; k++) p.fill(-29 - k, 10 + (k >> 1), V + s * (2 + (k >> 2)), -28 - k, 11 + (k >> 1), V + s * (2 + (k >> 2)), B.log); } // eyes, and a bowsprit torn in two
  seal(p, 'hold', -17, V - 1, -17, V + 1, 0, 6); p.fill(-17, 7, V - 1, -17, 9, V + 1, hull); p.fill(-24, 0, V - 1, -18, 0, V + 1, B.air);
  // masts and rags stand in her south side, high over the captain's shore
  for (const [u, T] of [[-9, 17], [3, 21], [17, 19]]) { p.fill(u, 0, -8, u + 1, T, -8, B.log); for (const [h, w] of [[T - 2, 6], [T - 9, 8]]) if (h > 9) { p.fill(u - w, h, -8, u + w, h, -8, B.log); for (let k = -w + 1; k < w; k++) for (let y = h - 7; y < h; y++) if (y > 8 && p.w.noise(k * 0.4 + u, y * 0.4, 860) < 0.14 && h - y < 3 + 6 * p.wear(k, u, 0)) p.b(u + k, y, -9, y % 4 ? B.gloom_stone : B.blood_cloth); } }
  // the hold
  p.fill(12, 0, V - 8, 13, 9, V + 8, hull); seal(p, 'cabin', 12, V - 1, 12, V + 1, 0, 4); p.fill(13, 0, V - 1, 13, 4, V + 1, B.air); p.fill(-2, 0, V, -2, 12, V, B.log); p.b(-2, 13, V, B.old_bone);
  for (const [u, k, h] of [[-10, -7, 2], [-9, -7, 1], [-10, -6, 1], [8, 6, 2], [9, 7, 3], [8, 7, 1], [9, 6, 1], [3, -7, 1], [-5, 7, 1]]) p.fill(u, 0, V + k, u, h - 1, V + k, h > 1 ? B.log : B.plank);
  lamps([-13, -5], [-13, 9], [10, -5], [10, 5], [-2, 4]); props([['barrel', -11, 8], ['barrel', -10, 8], ['crate', 4, -5], ['barrel', 2, 9], ['crate', -6, -5], ['bones', 6, 1], ['bones', -7, 5]]);
  p.spot('hall:hold:13.5:7.5', -1, 0, V); for (const [i, u, k] of [[1, -8, -4], [2, 5, 4], [3, 5, -4], [4, -8, 4]]) p.spot('in:hold:' + i, u, 0, V + k); p.spot('whisper:12', -10, 0, V);
  // the cabin: four things she kept
  for (let k = -7; k <= 7; k++) for (let h = 1; h <= 10; h++) if (h % 5 && (k + 7) % 5 && (k + 7) % 5 !== 4) p.fill(29, h, V + k, 31, h, V + k, (u) => (u === 29 ? B.stained_glass : u === 30 ? B.crystal_block : B.air)); // the great stern window
  for (let u = 15; u <= 27; u++) for (let k = -6; k <= 6; k++) if (Math.abs(u - 21) < 5 && Math.abs(k) < 4) p.b(u, -1, V + k, Math.abs(u - 21) === 4 || Math.abs(k) === 3 ? B.gold : (u + k) & 1 ? B.blood_cloth : B.roof_plum);
  p.fill(17, 0, -5, 17, 5, -5, B.rust_iron); p.fill(15, 5, -5, 19, 5, -5, B.rust_iron); for (const [k, h] of [[-3, 2], [-2, 1], [-1, 0], [1, 0], [2, 1], [3, 2]]) p.fill(17 + k, h, -5, 17 + k, h + (Math.abs(k) > 2 ? 1 : 0), -5, B.rust_iron); // 1 the anchor
  for (let h = 0; h <= 6; h++) for (let k = -3; k <= 3; k++) { const q = Math.hypot(k, h - 3); if (q < 3.5 && (q > 2.2 || !k || h === 3 || q < 0.8)) p.b(17 + k, h, 9, q < 0.8 ? B.gold : B.log); } // 2 the wheel
  p.p('bed', 26, 0, -5, 0); p.fill(28, 0, -5, 28, 3, -4, B.log); p.fill(25, 0, -5, 25, 1, -5, B.log); // 3 the bed
  p.p('chair', 27, 0, 7, 1); p.p('flowerpot', 28, 0, 9); // 4 a chair at the window
  for (const [n, u, v] of [[1, 17, -3], [2, 17, 7], [3, 26, -3], [4, 27, 5]]) { p.b(u, -1, v, B.gold); p.spot('order:log:' + n, u, 0, v); }
  p.p('roundtable', 21, 0, V); p.p('crystal_lamp', 21, 0, V - 5); p.p('crystal_lamp', 15, 0, V + 3); p.p('crystal_lamp', 28, 0, V - 1); p.p('shelf', 14, 0, 7, 1); p.p('shelf', 14, 0, -3, 1); p.p('chest', 14, 0, -5, 1); p.spot('chest', 14, 0, -5); p.p('bones', 24, 0, 8); p.spot('whisper:15', 18, 0, V);
  seal(p, 'guns', 22, V + 8, 24, V + 8, 0, 4); p.fill(22, 0, V + 9, 24, 4, V + 9, B.air);

  /* --- the broadside: the guns still have their orders --- */
  seg(28, 13, 28, 30, 8, 2.2); seg(12, 12, 20, 13, 7, 1.2); p.fill(22, 0, 11, 24, 5, 14, B.air); p.fill(22, -1, 11, 24, -1, 14, B.plank);
  for (const [u, v, s, , b] of GUNS) { p.fill(u, 0, v, u + 2, 0, v, B.log); p.fill(u, 1, v, u + 3, 1, v, B.rust_iron); p.b(u + 2, 2, v, B.rust_iron); p.b(u - s, 0, v - 1, B.log); p.spot('gun:' + b, u, 0, v); } // carriages and barrels
  for (const [u, v, du, dv, T] of [[13, 36, 1, 0, 14], [31, 27, 0, 1, 12], [20, 40, 0, -1, 15], [33, -4, 1, 0, 11], [36, 25, -1, 0, 13], [12, 14, 1, 0, 8]]) tusk(u, v, du, dv, T, 3);
  p.fill(20, 0, 37, 20, 17, 37, B.log); p.fill(15, 12, 38, 25, 12, 38, B.log); for (let k = -4; k <= 4; k++) for (let h = 6; h < 12; h++) if (p.w.noise(k * 0.4, h * 0.4, 861) < 0.1) p.b(20 + k, h, 39, B.gloom_stone);
  for (const [u, v] of [[14, 18], [19, 22], [15, 26], [21, 30], [34, 15], [39, 10], [34, 5], [40, 0]]) { p.fill(u, 0, v, u + 1, 0, v, B.log); p.b(u, 1, v, B.log); }
  lamps([13, 22], [24, 33], [36, 27], [32, 10], [42, 5], [34, -5], [18, 34]); props([['bones', 17, 24], ['bones', 37, 16], ['barrel', 22, 35], ['barrel', 23, 36], ['crate', 13, 31], ['skull_post', 26, 34], ['bones', 41, -4], ['rock', 33, 21], ['barrel', 32, 0], ['crate', 32, 1]]);
  p.p('chest', 13, 0, 33, 1); p.spot('chest', 13, 0, 33); p.spot('guard:bandit,skeleton', 19, 0, 34); p.spot('guard:seer,skeleton', 38, 0, 21); p.spot('whisper:16', 22, 0, 13); p.spot('whisper:17', 38, 0, -4);

  /* --- the shore's own wall: hulls stood on end, shoulder to shoulder --- */
  for (let v = -50; v <= -6; v++) for (let u = -23; u <= 23; u++) { const q = back(u, v), e = reef(v); if ((q < e || q > e + 3.3) && !(Math.abs(u) <= 8 && v > -10)) continue; if (Math.hypot(u, v) > COIL) continue; const n = Math.round(Math.atan2(u, v - SHORE) * 5), T = 9 + (Math.abs(n * 7) % 4) + (q > e + 1.4 ? 1 : 0); p.fill(u, -5, v, u, T, v, thick(q > e + 1.1 && q < e + 2.2 && !(u > 0 && Math.abs(v - SHORE) < 4), (a, h, b) => (q < e + 1 && Math.cos(Math.atan2(u, v - SHORE) * 20) > 0.9 ? bone(a, h, b) : hull(a, h, b)))); }
  /* --- the quarterdeck: where the mate keeps the log, and the last bell --- */
  seg(30, -8, 47, -8, 9, 1.5); p.fill(37, 0, -10, 39, 12, -6, B.air); for (const u of [36, 40]) p.fill(u, 0, -8, u, 7, -7, B.old_bone); p.b(36, 8, -8, B.crystal_block); p.b(40, 8, -8, B.crystal_block);
  for (let v = -33; v <= -10; v++) for (let u = 12; u <= 45; u++) if (back(u, v) > reef(v) + 3.3 && Math.hypot(u, v) < 45 && p.w.noise(u * 0.15, v * 0.15, 862) < 0.22) p.b(u, -1, v, u % 7 === 0 ? B.log : deck(u, v));
  for (let k = 0; k < 11; k++) { const u = 42 - k, h = Math.round(k * 0.9); p.fill(u, h, -21, u, h + 1, -21, B.log); if (k > 3) p.fill(u, 0, -21, u, 0, -21, B.air); } // a mast that came down
  for (let h = 0; h <= 6; h++) for (let k = -3; k <= 3; k++) { const q = Math.hypot(k, h - 3); if (q < 3.5 && (q > 2.2 || !k || h === 3)) p.b(23 + k, h, -9, B.log); }
  seg(19, -34, 33, -34, 8, 1.3); seal(p, 'rope', 24, -34, 26, -34, 0, 4); p.fill(24, 0, -33, 26, 4, -33, B.air); p.fill(24, 0, -35, 26, 4, -35, B.air); bell(p, 3, 20, -39); lamps([22, -38], [22, -29], [27, -12], [35, -13], [36, -24], [29, -31]);
  for (const [u, v, du, dv, T] of [[33, -30, -1, 0, 13], [15, -12, 1, 0, 9], [41, -13, -1, 0, 12], [31, -12, 0, -1, 9]]) tusk(u, v, du, dv, T, 3);
  props([['barrel', 20, -13], ['barrel', 21, -13], ['crate', 19, -12], ['bones', 34, -18], ['bones', 25, -28], ['table', 37, -20], ['skull_post', 38, -18], ['skull_post', 23, -32], ['skull_post', 27, -32], ['bones', 24, -37]]); p.p('chest', 16, 0, -10, 1); p.spot('chest', 16, 0, -10);
  p.spot('champ:mate', 29, 0, -21); p.spot('whisper:18', 24, 0, -36);
  /* --- the captain's shore: flat sand, black water, a table laid for two --- */
  seal(p, 'shore', 18, SHORE - 1, 18, SHORE + 1, 0, 5); p.fill(19, 0, SHORE - 1, 21, 5, SHORE + 1, B.air); p.fill(16, 0, SHORE - 1, 17, 5, SHORE + 1, B.air); p.fill(16, -1, SHORE - 1, 21, -1, SHORE + 1, B.plank);
  for (const v of [SHORE - 2, SHORE + 2]) { p.fill(21, 0, v, 21, 9, v, B.old_bone); p.fill(16, 0, v, 16, 8, v, B.old_bone); } p.fill(16, 8, SHORE - 2, 16, 8, SHORE + 2, B.old_bone);
  for (let v = -11; v >= -42; v--) for (let u = -16; u <= 16; u++) { const q = back(u, v); if (q > 14.8) continue; if (Math.abs(q - 9.5) < 0.6 && p.wear(u, 4, v) < 0.6) p.b(u, -1, v, B.old_bone); else if (q < 2.2) p.b(u, -1, v, q < 1 ? B.crystal_block : B.gloom_stone); }
  for (const a of [-0.1, 0.45, 1, 1.35, 1.79, 2.14, 2.69, 3.24]) p.p('crystal_lamp', Math.round(Math.cos(a) * 15.7), 0, SHORE + Math.round(Math.sin(a) * 15.7));
  p.p('roundtable', 0, 0, -10); p.p('chair', -1, 0, -10, 1); p.p('chair', 1, 0, -10, 3); p.p('flowerpot', 2, 0, -10);
  for (const [u, v, T] of [[-9, -42, 13], [2, -44, 17], [11, -40, 11]]) { p.fill(u, -5, v, u, T, v, B.log); p.fill(u - 2, T - 3, v, u + 2, T - 3, v, B.log); }
  p.spot('boss', 0, 0, SHORE);
}
const tooth = (p: Stamp, u: number, h: number, v: number, t: number) => p.fill(u, h, v, u, h + t - 1, v, B.old_bone);
/** Iron and bone and one cold light, until what holds it shut is done. */
function seal(p: Stamp, name: string, u0: number, v0: number, u1: number, v1: number, h0: number, h1: number) {
  p.fill(u0, h0, v0, u1, h1, v1, (u, h, v) => (h === 2 && u === (u0 + u1) >> 1 && v === (v0 + v1) >> 1 ? B.crystal_block : (u + v + h) & 1 ? B.rust_iron : B.old_bone));
  for (let h = h0; h <= h1; h++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) p.spot('gate:' + name, u, h, v);
}
/** Two posts, a beam and a bell with weed on it. */
function bell(p: Stamp, n: number, u: number, v: number) { for (const s of [-1, 1]) p.fill(u + s, 0, v, u + s, 4, v, B.log); p.fill(u - 1, 4, v, u + 1, 4, v, B.log); p.fill(u, 2, v, u, 3, v, B.gold); p.b(u, -1, v, B.crystal_block); p.spot('lever:bell' + n, u, 0, v + 1); }

/* ================= the rites ================= */
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];
/** what this lair is doing right now; nothing in here is worth saving */
const now = { id: '', rot: 0, breath: 3, front: 0, bit: false, shot: 0, beat: -1, under: 0, aloft: false, groan: 9 };
const wx = (s: Structure, u: number, v: number) => s.x + u * COS[now.rot] + v * SIN[now.rot], wz = (s: Structure, u: number, v: number) => s.z - u * SIN[now.rot] + v * COS[now.rot];
/** What has to be done before one may stand here. Only somebody who came over the walls ever breaks it. */
function owed(u: number, v: number): string[] {
  if (back(u, v) < 17) return ['bell3']; if (v < -35 && u > 14) return ['mate']; if (u > 12 && v > 11 || u > 31 || u > 12 && v < -7) return ['log']; if (Math.abs(v - SHIP_V) < 7.5) return u > 13 ? ['hold'] : u > -16 ? ['bell1', 'bell2'] : []; return [];
}
function tick(r: Rites, s: Structure, dt: number) {
  const g = r.g, E = r.E, h = g.hero; if (now.id !== s.id) { now.id = s.id; now.rot = g.world.plan.rotOf(s); now.breath = 3; now.front = 0; now.aloft = false; } if (E.boss || g.hp <= 0) { now.front = 0; now.aloft = false; return; }
  const dx = h.pos.x - s.x, dz = h.pos.z - s.z, u = dx * COS[now.rot] - dz * SIN[now.rot], v = dx * SIN[now.rot] + dz * COS[now.rot], y = s.y;
  // over the walls is not a way in: the wind puts you back at the door
  if (h.pos.y > y + 6.5 && Math.hypot(u, v) < 49) now.aloft = true; else if (h.grounded && h.pos.y < y + 5 && now.aloft) { now.aloft = false; if (owed(u, v).some(k => !r.has(s, k))) { const d = s.spots.find(q => q.type === 'door'); if (d) { h.pos.set(d.x, d.y, d.z); h.vy = 0; g.flash(0.4); g.sfx('splash'); g.bits.sparkle(d.x, d.y + 0.8, d.z, ['#4df0c8', '#bfeaf0'], 18, 3); g.say('Lumi: A wave came out of nowhere and put us back. I think we are meant to use the door. ...The mouth. The door-mouth.', 5); } } }
  if ((now.groan -= dt) <= 0) { now.groan = 13 + Math.random() * 12; g.sfx('fx:ship_groan', 0.5); }
  // the throat breathes out, from the deep end to the teeth
  if (Math.abs(u) < 9 && v > 15 && v < 42) {
    if (now.front > 0) {
      now.front += dt * 19; const f = now.front; for (let k = 0; k < 5; k++) { const a = (Math.random() - 0.5) * 10; g.bits.spark(wx(s, a, f), y + 0.2 + Math.random() * 1.9, wz(s, a, f), SIN[now.rot] * 7, 0.8, COS[now.rot] * 7, k & 1 ? '#4df0c8' : k ? '#d8fff2' : '#1f7f88', 0.5, 0.2); }
      if (!now.bit && f > v) { now.bit = true; if (Math.abs(u) < 5.4) E.hitHero(2, wx(s, u, v - 3), wz(s, u, v - 3), 13, y, 3.2); } if (f > 42) { now.front = 0; now.breath = 3.6; }
    } else if ((now.breath -= dt) <= 0) { now.breath = 99; E.fx.mark('line', wx(s, 0, 16), y, wz(s, 0, 16), Math.atan2(SIN[now.rot], COS[now.rot]), 25, 10.6, 1.1, '#35d8c0'); g.sfx('fx:widow_tide', 0.8); E.after(1.1, () => { now.front = 16; now.bit = false; g.sfx('fx:widow_tide_hit', 0.5); g.shake(0.25); }); }
  } else if (now.front > 0 || now.breath > 50) { now.front = 0; if (now.breath > 50) now.breath = 2.2; }
  // something lives in the harbour
  if (u < -22 && v > -14 && v < 18 && h.pos.y < SEA - 0.2) { if ((now.under += dt) > 1.7) { now.under = -1.6; const x = h.pos.x, z = h.pos.z; E.fx.mark('circle', x, SEA - 0.2, z, 0, 1.9, 0, 0.85, '#2ad0b0'); g.sfx('soul', 0.5); E.after(0.85, () => { g.sfx('splash'); g.sfx('foe:mimic_bite', 0.8); g.shake(0.25); for (let k = 0; k < 3; k++) g.bits.burst(x, SEA + 0.2 + k * 0.7, z, ['#bfeaf0', '#1f7f88', '#e8e0c8'], 9, 4 + k); E.fx.ring(x, SEA, z, 0.3, 2.6, 0.9, 0.4, ['#ffffff', '#4df0c8', '#1f7f88']); E.circle(x, z, 1.9, 2, 8); }); } } else now.under = Math.max(0, now.under);
  // the guns, three beats in turn
  now.shot += dt; const b = Math.floor(now.shot / 1.3) % 3; if (b === now.beat) return; now.beat = b; if (!(u > 10 && v > -7 && (v > 11 || u > 31))) return;
  for (const [a, c, d, L, n] of GUNS) {
    if (n !== b || Math.hypot(a - u, c - v) > 18) continue; const m = a - 0.6, x = wx(s, m, c), z = wz(s, m, c), yaw = Math.atan2(d * COS[now.rot], -d * SIN[now.rot]);
    E.fx.mark('line', x, y, z, yaw, L, 1.7, 0.95, '#35d8c0'); E.after(0.95, () => { E.fx.streak(x, y + 0.9, z, yaw, 0.1, L, 1.3, 0.28, ['#ffffff', '#4df0c8', '#1f7f88']); g.bits.burst(x, y + 1.2, z, ['#d8f4ee', '#6b7a88', '#4df0c8'], 9, 4); g.bits.burst(x + Math.sin(yaw) * L, y + 0.4, z + Math.cos(yaw) * L, ['#3b4a52', '#c9b99a'], 6, 4); g.sfx('boss_slam', 0.3, x, z); E.line(x, z, yaw, L, 1.7, 2, 9, y); });
  }
}
/** The captain's log lies open on her table. */
function use(r: Rites, s: Structure): Use {
  const g = r.g, p = g.hero.pos; if (r.has(s, 'log') || now.id !== s.id || Math.hypot(wx(s, 21, SHIP_V) - p.x, wz(s, 21, SHIP_V) - p.z) > 2.2) return null;
  return { label: 'Read the captain\'s log', go: () => { g.sfx('open', 0.5); void g.ui.talk([
    { who: 'The captain\'s log', text: 'Day 1. Weighed ANCHOR. He laughed the whole time. I have never been so happy.' },
    { who: 'The captain\'s log', text: 'Day 9. Storm. He took the WHEEL so that I could sleep.' },
    { who: 'The captain\'s log', text: 'Day 10. His side of the BED is wet. It is only sea water. It is only sea water.' },
    { who: 'The captain\'s log', text: 'Day 40. No sea left. I sit at the WINDOW and keep a light on, so he can find us.' },
    { who: 'Lumi', text: 'Four candles went out in here, one after the other. We could light them again. In her order.' }]); } };
}

export const GALLEON: LairPlan = {
  boss: 'widow', radius: BAY_R, tone: 'sea', dread: 0.55, arena: 14.5, need: ['bell1', 'bell2', 'hold', 'log', 'mate', 'bell3'],
  gates: { hold: ['bell1', 'bell2'], cabin: ['hold'], guns: ['log'], rope: ['mate'], shore: ['mate', 'bell3'] },
  orders: { log: { n: 4, label: 'Light her candle', step: 'candles for him', wrong: 'Lumi: They all went out. Somebody sighed. It was not me. Shall we read her log again?', right: 'Lumi: Anchor, wheel, bed, window. She was waiting for him the whole time. ...I am holding your sleeve now.', wake: ['shade', 'skeleton'] } },
  halls: { hold: { title: 'All hands', sub: 'The crew was never told that she sank.', waves: [['skeleton', 'skeleton', 'bat'], ['bandit', 'husk'], ['seer', 'bandit', 'skeleton']], done: 'The crew is dismissed', elite: 'frozen', loot: [['core_frost', 1]] } },
  champs: { mate: { id: 'seer', elite: 'storm', name: 'The First Mate', hp: 230, call: 'Somebody is still keeping the log.', fall: 'The First Mate signs off', after: 'Behind him, the last bell comes loose.', escort: ['bandit'], loot: ['core_storm', 1] } },
  levers: {
    bell1: { label: 'Ring the drowned bell', wake: ['skeleton', 'bandit'], toast: 'A bell answers from inside the ship' }, bell2: { label: 'Ring the drowned bell', wake: ['skeleton', 'bandit'], toast: 'A bell answers from inside the ship' },
    bell3: { label: 'Ring for the captain', wake: [], toast: 'Three bells. The whole wreck holds its breath', say: 'Lumi: That was the last one. She heard it. ...I think she thought it was him.' },
  },
  tick, use,
  whispers: {
    10: 'You are walking down something\'s throat. It has noticed.', 11: 'It has been dead a hundred years. It is still breathing out.', 12: 'Wet footprints cross the hold. They stop beside yours.', 13: 'Every ship here was looking for her. Every ship here found her.',
    14: 'The water is very still. Something under it is being very still, too.', 15: 'The candles are cold. The chair by the window is warm.', 16: '"Nobody leaves the ship," say nine guns, one after the other.', 17: 'Somebody is reading out names, and ticking them off. There is a pause before yours.', 18: 'The bell rope is worn thin at the height of one small hand.',
  },
  lumi: 'It curled up around the ship and died here. So the door is... yes. The mouth. Duck between its ribs when it breathes, and listen for bells.', ready: ['Three bells', 'By the water, a gate falls. She is standing up.'],
};
