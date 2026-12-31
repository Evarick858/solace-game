// Where You Were Not: what is left where a light should be. A chain of floating rooms in a corner of the world nobody can walk to, between the last beacon and the Dark.
// The building and its rites (ABYSS). structures.ts stands it at PIT, world.ts keeps everything around it empty, descent.ts takes the hero down and up again and moves what moves.
import { B, PropType } from './world';
import { house } from './structures';
import type { Stamp, Style } from './structures';
import type { Structure } from './api';
import type { LairPlan } from './rites';

/** floor level of the first room; everything below FALL is a long way down */
export const PIT_Y = 15; export const FALL = 7.2, KEEPER_HP = 560;
export type V3 = [number, number, number];
/** The rooms in order: middle, floor above PIT_Y, where one comes in, and what must be done before it lets anybody stand in it. */
export const ROOMS: { at: V3; door: V3; need: string[] }[] = [
  { at: [0, 0, 68], door: [0, 0, 98], need: [] }, { at: [0, 0, 51], door: [0, 0, 50], need: ['face1', 'face2', 'face3'] }, { at: [0, 0, 19], door: [0, 0, 20], need: ['face1', 'face2', 'face3'] }, { at: [33, 2, 6], door: [23, 2, 6], need: ['ember1', 'ember2', 'ember3'] },
  { at: [33, 2, -26], door: [33, 2, -11], need: ['memory'] }, { at: [0, 4, -26], door: [14, 4, -26], need: ['night'] }, { at: [0, 4, -41], door: [0, 4, -41], need: ['keeper'] }, { at: [0, 12, -87], door: [0, 12, -71], need: ['lamp'] },
];
export const zone = (u: number, v: number) => (v > 51.6 ? 0 : v > 22.6 ? 1 : v < -68.6 ? 7 : u > 19.5 && v < -7.4 ? 4 : v < -39.4 ? 6 : u > 16.6 && v > -7.4 ? 3 : v < -11 ? 5 : 2);
/** false villagers: u, v, and whether one can listen to it */
export const FACES: [number, number, number][] = [[-9, 73, 1], [9, 66, 2], [-6, 58, 3], [5, 76, 0], [-12, 65, 0], [2, 60, 0]];
export const EMBERS: [number, number][] = [[-10, 9], [-3, -4], [8, 14]]; export const HEART: [number, number] = [0, 6];
/** where she remembers what: u, v of the thing to touch, u, v and way of the pale keeper beside it */
export const SCENES: [number, number, number, number, number][] = [[39, -1, 41.5, -2.5, -2.4], [27, 13, 26, 16, 2.4], [26, -2, 24, -2.4, -1.6], [42, 14, 44.2, 14.5, 1.57]];
const NICHES: [number, number][] = [[-1, 43], [1, 38], [-1, 32]];
export const READS: { at: V3; who: string; text: string }[] = [
  { at: [-3, 0, 95], who: 'Scratched in the stone', text: '"This is what is left where a light should be. I kept it exactly as you did not leave it."' },
  { at: [22, 2, 9], who: 'Scratched in the marble', text: '"First the burning, and the laughing. Then the stairs, and the song. Then the small words. Then the small words again. Then the rail."' },
  { at: [3, 4, -42], who: 'Scratched in the stair', text: '"Two hundred steps. You used to count them out loud. It always got to nine and started again. It did not know about ten."' },
];

/* ================= the building ================= */
export function abyss(p: Stamp) {
  const N = (u: number, v: number, s = 0) => p.w.noise(u * 0.21 + 0.13 + s, v * 0.21 + 0.37, 871), up = (h: number, f: () => void) => { const y = p.y; p.y += h; f(); p.y = y; };
  const br = (u: number, h: number, v: number) => { const q = p.wear(u, h, v); return q < 0.16 ? B.obsidian : q < 0.34 ? B.basalt : q < 0.42 ? B.slate : B.gloom_stone; };
  /** something that floats: depth(u, v) = how far inside the rim, 0 or less = nothing there */
  const isle = (cu: number, cv: number, h: number, reach: number, depth: (u: number, v: number) => number, top: (u: number, v: number, d: number) => number, keel = 1) => {
    for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
      const d = depth(u, v), U = cu + u, V = cv + v; if (d <= 0) continue; const t = 1 + Math.floor((Math.min(d * 0.95, 8) + p.wear(U, 7, V) * 2.6) * keel);
      p.fill(U, h - 1 - t, V, U, h - 2, V, (a, y, b) => (y === h - 1 - t && p.wear(a, 3, b) < 0.07 ? B.crystal_block : br(a, y, b))); p.b(U, h - 1, V, top(u, v, d));
    }
  };
  const disc = (R: number, cu: number, cv: number, rough = 2) => (u: number, v: number) => R - Math.hypot(u, v) + Math.min(0, N(cu + u, cv + v)) * rough;
  const slab = (hu: number, hv = hu) => (u: number, v: number) => Math.min(hu - Math.abs(u), hv - Math.abs(v)) + 1;
  /** a way over nothing, straight along u or v, with bitten edges */
  const span = (u0: number, v0: number, u1: number, v1: number, h0: number, h1: number, w = 2) => {
    const n = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)), du = Math.sign(u1 - u0), dv = Math.sign(v1 - v0);
    for (let k = 0; k <= n; k++) { const h = Math.round(h0 + (h1 - h0) * (n ? k / n : 0)); for (let s = -w; s <= w; s++) { const U = u0 + du * k + (dv ? s : 0), V = v0 + dv * k + (du ? s : 0), e = Math.abs(s) === w; if (e && p.wear(U, 1, V) < 0.4) continue; p.b(U, h - 1, V, s ? br(U, h, V) : p.wear(U, 2, V) < 0.5 ? B.slate : B.basalt); p.b(U, h - 2, V, br(U, h - 2, V)); if (p.wear(U, 5, V) < 0.2) p.fill(U, h - 3 - p.int(0, 3), V, U, h - 3, V, br); } }
  };
  /** A doorway with a shut veil in it, and wings of wall on both sides. along = the axis the wall runs along. */
  const portal = (name: string, along: 'u' | 'v', u: number, v: number, h: number, wing = 7) => {
    const put = (a: number, h0: number, h1: number, id: number | ((u: number, h: number, v: number) => number), o = 0) => (along === 'u' ? p.fill(u + a, h0, v + o, u + a, h1, v + o, id) : p.fill(u + o, h0, v + a, u + o, h1, v + a, id));
    for (let a = -1; a <= 1; a++) { put(a, h - 3, h - 1, br); for (let k = 0; k < 5; k++) { put(a, h + k, h + k, (a + k) & 1 ? B.obsidian : B.crystal_block); if (along === 'u') p.spot('gate:' + name, u + a, h + k, v); else p.spot('gate:' + name, u, h + k, v + a); } }
    for (const s of [-1, 1]) { for (const a of [2, 3]) { put(s * a, h - 4, h + 7, br); put(s * a, h - 2, h + 5, br, 1); put(s * a, h - 2, h + 5, br, -1); } put(s * 3, h + 8, h + 9, B.old_bone); put(s * 2, h + 3, h + 3, B.crystal_block, 1); put(s * 2, h + 3, h + 3, B.crystal_block, -1); for (let a = 4; a <= wing; a++) put(s * a, h - 3, h + 7 - Math.floor((a - 3) * 0.6 + p.wear(s * a, h, u + v) * 1.4), br); }
    for (let a = -3; a <= 3; a++) put(a, h + 5, h + 7 + (Math.abs(a) < 2 ? 1 : 0), br); put(0, h + 6, h + 7, B.crystal_block, 0);
  };
  const lamp = (...l: V3[]) => { for (const [u, h, v] of l) p.p('crystal_lamp', u, h, v); };
  /** build it upside down, hanging from height T */
  const flip = (T: number, f: () => void) => { const b = p.b, q = p.p; p.b = (u, h, v, id) => b.call(p, u, T - h, v, id); p.p = () => {}; try { f(); } finally { p.b = b; p.p = q; } };
  const spots = <T,>(f: () => T) => { const l = p.spots; p.spots = []; f(); p.spots = l; }; // borrowed buildings leave no marks of their own

  /* --- far away: pieces of the world that fell in earlier --- */
  for (let k = 0; k < 34; k++) { const v = 104 - k * 6.6 + p.rnd() * 4, s = k & 1 ? 1 : -1, u = Math.round((v > -40 && v < 20 && s > 0 ? 54 : v < -66 ? 26 : 23) * s + s * p.rnd() * 16), r = 1.6 + p.rnd() * 3.4, h = p.int(-7, 12); isle(u, Math.round(v), h, 6, disc(r, u, v, 3), () => (p.rnd() < 0.3 ? B.slate : B.basalt), 1.2); if (r > 2.6) p.p((['deadtree', 'lantern', 'crystal', 'skull_post', 'crystal_lamp', 'chartree'] as PropType[])[k % 6], u, h, Math.round(v)); }
  const st = (roof: number, band: number): Style => ({ wall: B.gloom_stone, base: B.obsidian, roof, band }), night = st(B.roof_plum, B.obsidian), slate = st(B.slate, B.gloom_stone);
  spots(() => { flip(17, () => p.at(-27, 78, 1, () => { house(p, 'home', night, 1); p.fill(-3, -3, -3, 3, -2, 3, br); })); flip(22, () => p.at(24, 56, 3, () => { house(p, 'kitchen', slate, 2); p.fill(-2, -4, -2, 2, -2, 2, br); })); });
  for (const [u, v, T, L] of [[-27, -52, 30, 24], [26, -58, 32, 20], [-34, 4, 26, 18]]) for (let k = 0; k < L; k++) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const q = Math.hypot(a, b), R = 4.2 - k * 0.09; if (q > R || q < R - 1.4 && k < L - 3 || p.wear(a + k, k, b) < 0.06 + (k > L - 6 ? 0.3 : 0)) continue; p.b(u + a, T - k, v + b, (k % 7 === 3 && (a === 0 || b === 0)) ? B.crystal_block : k % 7 === 0 ? B.slate : br(u + a, k, v + b)); } // towers that hang head down

  /* --- the landing: the last beacon, seen from underneath --- */
  isle(0, 98, 0, 9, disc(8.4, 0, 98), (u, v) => { const q = Math.hypot(u, v); return q < 1.5 ? B.crystal_block : q > 3.4 && q < 4.6 ? B.prism_rock : q > 6 && q < 7 ? B.slate : B.basalt; });
  for (const [a, b] of [[5, 4], [-5, 4], [5, -3], [-5, -3]]) { const t = p.int(2, 6); p.fill(a, 0, 98 + b, a, t, 98 + b, br); p.b(a, t + 1, 98 + b, B.marble); if (t > 4) p.b(a - Math.sign(a), t + 1, 98 + b, B.marble); }
  p.spot('door', 0, 0, 98); p.p('sign', -3, 0, 95); p.spot('sign', -3, 0, 95); p.p('lantern', 4, 0, 96); lamp([-3, 0, 102], [3, 0, 102]); p.spot('whisper:30', 0, 0, 90); span(0, 91, 0, 83, 0, 0);

  /* --- one: the village you nearly remember --- */
  isle(0, 68, 0, 18, disc(17.4, 0, 68), (u, v, d) => { const q = Math.hypot(u, v), a = Math.atan2(v, u) / 6.283 + 1, arm = (a * 5 - q * 0.16) % 1; return q < 5.6 ? (q > 4.8 ? B.gloom_stone : arm < 0.26 ? B.prism_rock : B.slate) : Math.abs(u) <= 1 ? B.slate : d < 1.6 ? B.gloom_stone : p.wear(u, 1, v) < 0.55 ? B.myco_turf : B.basalt; });
  p.fill(-1, 0, 67, 1, 1, 69, (u, _h, v) => (u === 0 && v === 68 ? B.crystal_block : B.gloom_stone)); for (const s of [-1, 1]) p.fill(s, 2, 68, s, 4, 68, B.log); p.fill(-1, 4, 68, 1, 4, 68, B.log); // a well full of light
  spots(() => { p.at(-11, 79, 1, () => house(p, 'home', night, 0)); up(-1, () => p.at(12, 75, 3, () => house(p, 'home', slate, 1))); p.at(12, 60, 3, () => house(p, 'forge', night, 2)); up(-2, () => p.at(-11, 60, 1, () => house(p, 'kitchen', slate, 3))); });
  for (let v = 52; v <= 84; v++) for (const s of [-1, 1]) for (let u = 14; u <= 18; u++) if (Math.hypot(u, v - 68) > 16.6) for (let h = -1; h < 9; h++) if (p.wear(u, h, v) < 0.5) p.b(s * u, h, v, B.air); // the outer sides have already been forgotten
  p.fill(6, 0, 70, 6, 3, 70, B.timber); p.fill(6, 0, 72, 6, 3, 72, B.timber); p.fill(6, 3, 71, 6, 3, 71, B.timber); // a door frame with no house
  for (const [u, v] of [[-4, 74], [4, 63], [-8, 67], [8, 71]]) { p.p('lamppost', u, 0, v); } p.p('windchime', 4, 0, 73); p.p('stringpost', -5, 0, 63); p.p('roundtable', 6, 0, 78); p.p('stool', 7, 0, 78); p.p('stool', 5, 0, 79); p.p('chest', -8, 0, 63); p.spot('chest', -8, 0, 63);
  for (const [u, v, n] of FACES) { p.clear(u, v); if (n) { p.b(u, -1, v, B.crystal_block); p.spot('lever:face' + n, u, 0, v); } } p.spot('whisper:31', 0, 0, 78); portal('home', 'u', 0, 52, 0, 9);

  /* --- two: the drowned stair. Stand in the niches when the tide comes --- */
  const wet = (v: number) => (v >= 50 || v <= 24 ? 0 : v >= 45 ? v - 50 : v <= 29 ? 24 - v : -7);
  for (let v = 22; v <= 51; v++) for (let u = -5; u <= 5; u++) {
    const h = wet(v), side = Math.abs(u) === 5, rib = v % 5 === 1; if (side) { p.fill(u, -10, v, u, 2 + (rib ? 1 : 0), v, (a, y, b) => (rib && y > -2 ? B.old_bone : p.wear(a, y, b) < 0.25 ? B.mossy_brick : br(a, y, b))); continue; }
    p.fill(u, -10, v, u, h - 1, v, (a, y, b) => (h === -7 && y === -8 && p.wear(a, 1, b) < 0.1 ? B.crystal_block : br(a, y, b))); if (h > -4) p.b(u, h - 1, v, Math.abs(u) < 2 ? B.slate : B.basalt); if (h <= -4) p.dry(u, v, -6);
  }
  for (let v = 26; v <= 51; v += 5) for (let k = 0; k <= 16; k++) { const t = k / 16 * 3.1416, u = Math.round(Math.cos(t) * 5.4), h = 3 + Math.round(Math.sin(t) * 5); if (p.wear(u, 4, v) < 0.14 && k > 3 && k < 13) continue; p.b(u, h, v, B.old_bone); } // ribs of something that swam here
  for (const [u0, u1, v0, v1] of [[-4, -1, 42, 45], [0, 4, 36, 40], [-4, -1, 30, 34]]) p.fill(u0, -4, v0, u1, -4, v1, (u, _h, v) => (p.wear(u, 2, v) < 0.2 ? B.log : B.plank));
  for (const [u, v] of [[-1, 41], [0, 41], [0, 35], [-1, 35], [-2, 29], [-3, 29]]) p.fill(u, -10, v, u, -5, v, br); // stones just under the water
  for (const [s, v] of NICHES) { p.fill(s * 5, -10, v - 2, s * 9, 2, v + 2, br); p.fill(s * 5, -3, v - 1, s * 7, 3, v + 1, B.air); p.fill(s * 5, -4, v - 1, s * 7, -4, v + 1, B.marble); lamp([s * 7, -3, v]); }
  for (const [u, v, h] of [[3, 44, -7], [-2, 38, -7], [2, 32, -7]]) lamp([u, h, v]); p.fill(3, -7, 33, 3, 4, 33, B.log); p.fill(1, 2, 33, 5, 2, 33, B.log); p.fill(-3, -7, 38, -3, 1, 38, B.log); lamp([-3, 0, 51], [3, 0, 23]); p.spot('whisper:32', 0, 0, 49);

  /* --- three: the burnt nest. A blade of dark goes round and round --- */
  isle(0, 6, 0, 17, disc(16.6, 0, 6, 1), (u, v, d) => { const q = Math.hypot(u, v), e = p.wear(u, 0, v), n = N(u * 2, v * 2, 9); return d < 1.4 ? B.gloom_stone : Math.abs(q - 13.4) < 0.5 ? B.obsidian : Math.abs(n) < 0.03 ? B.ember_vein : e < 0.05 ? B.obsidian : e < 0.5 ? B.ash_sand : B.basalt; });
  for (let k = 0; k < 22; k++) { const a = (k + 0.5) / 22 * 6.283, c = Math.cos(a), s = Math.sin(a); if (s > 0.93 || c > 0.93) continue; const T = 4 + (k * 7) % 6; for (let h = -2; h < T; h++) { const q = 16 - (h / 5) ** 1.8, u = Math.round(c * q), v = 6 + Math.round(s * q); p.b(u, h, v, h > T - 3 ? B.old_bone : br(u, h, v)); if (h < T - 4) p.b(u + Math.sign(c), h, v, br(u, h, v)); } }
  p.fill(-1, 0, 5, 1, 1, 7, (u, h, v) => ((u + h + v) & 1 ? B.obsidian : B.ember_vein)); p.fill(0, 2, 6, 0, 5, 6, (_u, h) => (h > 4 ? B.crystal_block : B.obsidian)); // the heart, and all it was ever wrapped around
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) p.fill(s * (2 + (k >> 1)), k, 6, s * (2 + (k >> 1)), k + 1, 6, B.old_bone);
  EMBERS.forEach(([u, v], i) => { p.fill(u - 1, 0, v - 1, u + 1, 0, v + 1, (a, _h, b) => (a === u && b === v ? B.ember_vein : (a + b - u - v) & 1 ? B.log : -1)); p.b(u, 1, v, B.lava); p.spot('crumble:coal' + (i + 1), u, 1, v); p.spot('lever:ember' + (i + 1), u, 0, v); const q = Math.hypot(u, v - 6), a = Math.round(u - (u / q) * 3), b = Math.round(v - ((v - 6) / q) * 3); p.fill(a, 0, b, a + 1, 0, b + 1, B.marble); });
  for (const [u, v] of [[6, 5], [-6, 2], [0, 13], [6, -3]]) p.fill(u, 0, v, u + 1, 0, v + 1, B.marble); for (const [u, v] of [[-12, 2], [11, -2], [-6, 17], [5, 18]]) p.p('chartree', u, 0, v); p.p('chest', 6, 0, -6); p.spot('chest', 6, 0, -6); p.p('torch', -3, 0, 20); p.p('torch', 3, 0, 20); lamp([13, 0, 9], [13, 0, 3]); p.spot('whisper:33', 0, 0, 20);
  portal('ash', 'v', 17, 6, 0, 11); span(18, 6, 21, 6, 0, 2, 1);

  /* --- four: what she kept. White stone, four small lights, in the order they happened --- */
  isle(33, 6, 2, 13, slab(12), (u, v, d) => (d < 1.5 ? B.slate : (u + v) & 1 ? B.prism_rock : p.wear(u, 3, v) < 0.12 ? B.slate : B.stone_brick));
  for (let k = -12; k <= 12; k++) for (const [u, v] of [[k, 12], [k, -12], [-12, k], [12, k]]) { if (v === -12 && Math.abs(u) < 4 || u === -12 && Math.abs(v) < 3 || u === 12 && v > 5 && v < 11 || p.wear(u, 5, v) < 0.12) continue; p.b(33 + u, 2, 6 + v, B.marble); if (k % 4 === 0) p.fill(33 + u, 3, 6 + v, 33 + u, 3 + (k % 8 === 0 ? 2 : 0), 6 + v, B.marble); }
  { const h = 2; // porridge, slightly on fire
    p.p('campfire', 41, h, 0); p.p('roundtable', 43, h, -1); p.p('stool', 43, h, -3); p.p('potrack', 40, h, -4); p.p('crate', 43, h, 1);
    p.fill(24, h, 16, 24, h, 16, B.slate); [[24, 15], [24, 14], [25, 14], [26, 14]].forEach(([u, v]) => { if (v > 14) p.b(u, h, v, B.slate); }); for (let k = 0; k < 9; k++) { const a = 2.6 + k * 0.55, u = 26 + Math.round(Math.cos(a) * 2.2), v = 15 + Math.round(Math.sin(a) * 2.2); if (k > 0 && u < 28) p.fill(u, h + Math.max(0, k - 2), v, u, h + k, v, k & 1 ? B.marble : B.slate); } p.p('windchime', 29, h, 16); // the stairs, a small piece of them
    p.p('bed', 23, h, -3, 1); p.p('rug', 25, h, -4); p.p('lantern', 23, h, -5); p.p('shelf', 26, h, -5); // good night
    for (const v of [10, 11, 18]) p.p('fence', 45, h, v); p.fill(44, h, 17, 45, h + 2, 17, B.marble); p.p('banner', 43, h, 17); } // the rail, and the place where there is none
  SCENES.forEach(([u, v], i) => { p.clear(u, v); p.b(u, 1, v, B.crystal_block); for (const n of [[1], [2], [3, 4], [5]][i]) p.spot('order:memory:' + n, u, 2, v); }); p.p('sign', 22, 2, 9); lamp([33, 2, 6], [23, 2, 3]); p.spot('whisper:34', 25, 2, 6);
  portal('memory', 'u', 33, -7, 2, 9); span(33, -8, 33, -13, 2, 2);

  /* --- five: the longest night. A dead beacon, and everything that ever came for one --- */
  isle(33, -26, 2, 14, slab(13), (u, v, d) => { const q = Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72); return d < 2 ? B.gloom_stone : q < 4 && q > 2.6 ? B.slate : q > 8 && q < 9.2 ? B.obsidian : p.wear(u, 2, v) < 0.6 ? B.basalt : B.gloom_stone; });
  for (let k = -13; k <= 13; k++) for (const [u, v] of [[k, 13], [k, -13], [-13, k], [13, k]]) { if (v === 13 && Math.abs(u) < 3 || u === -13 && Math.abs(v) < 3) continue; const t = 1 + Math.floor(p.wear(u, 6, v) * 3.6); p.fill(33 + u, 2, -26 + v, 33 + u, 1 + t, -26 + v, br); }
  p.fill(32, 2, -27, 34, 2, -25, br); p.b(33, 3, -26, B.crystal_block); for (const [a, b] of [[9, 9], [-9, 9], [9, -9], [-9, -9]]) { p.fill(33 + a, 2, -26 + b, 33 + a, 6, -26 + b, br); p.fill(33 + a - Math.sign(a), 7, -26 + b - Math.sign(b), 33 + a - Math.sign(a), 8, -26 + b - Math.sign(b), B.marble); lamp([33 + a - Math.sign(a) * 2, 2, -26 + b]); p.spot('in:night:' + (a > 0 ? 1 : 2) + (b > 0 ? 1 : 2), 33 + a - Math.sign(a) * 3, 2, -26 + b - Math.sign(b) * 3); }
  p.spot('hall:night:12:12', 33, 2, -26); p.spot('whisper:35', 33, 2, -11); portal('night', 'v', 19, -26, 2, 12); span(18, -26, 12, -26, 2, 4);

  /* --- six: a court of dark glass, and somebody who got here first --- */
  isle(0, -26, 4, 14, disc(13.4, 0, -26, 0.6), (u, v, d) => { const q = Math.hypot(u, v); return d < 1.4 ? B.gloom_stone : q < 1.5 ? B.crystal_block : Math.abs(q - 7) < 0.5 ? B.prism_rock : (Math.floor(Math.atan2(v, u) * 2.55 + 20) & 1) ? B.basalt : B.slate; });
  for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * 6.283, u = Math.round(Math.cos(a) * 12), v = -26 + Math.round(Math.sin(a) * 12); if (u > 9 && Math.abs(v + 26) < 5 || v < -34 && Math.abs(u) < 5) continue; const T = 5 + (k % 3) * 2; p.fill(u, 3, v, u, 4 + T, v, (_u, h) => (h === 4 + T || h === 3 ? B.old_bone : (h + v) % 3 === 0 ? B.crystal_block : B.ice)); const w = Math.abs(Math.cos(a)) > 0.7; for (const s of [-1, 1]) p.fill(u + (w ? 0 : s), 3, v + (w ? s : 0), u + (w ? 0 : s), 3 + T, v + (w ? s : 0), br); }
  p.spot('champ:keeper', 0, 4, -26); lamp([-9, 4, -20], [-9, 4, -32], [8, 4, -18], [8, 4, -34]); p.p('chest', -10, 4, -26, 1); p.spot('chest', -10, 4, -26); p.spot('whisper:36', 11, 4, -26); portal('self', 'u', 0, -39, 4, 9);

  /* --- seven: the last stair --- */
  for (let v = -40; v >= -67; v--) { const h = 4 + Math.min(8, Math.max(0, Math.ceil((-41 - v) / 2.7))), hole = v === -50 || v === -57; for (let u = -3; u <= 3; u++) { const e = Math.abs(u) === 3; if (hole && u !== (v === -50 ? 2 : -2) && Math.abs(u) < 4 || e && p.wear(u, 1, v) < 0.45) continue; p.fill(u, h - 3 - Math.floor(p.wear(u, 8, v) * 3), v, u, h - 2, v, br); p.b(u, h - 1, v, e ? B.gloom_stone : (v & 1) ? B.prism_rock : B.slate); } if (v % 6 === 0 && v > -64) for (const s of [-1, 1]) { p.fill(s * 4, h - 5, v, s * 4, h + 3, v, br); p.b(s * 4, h + 4, v, B.marble); if (v % 12 === 0) lamp([s * 4, h + 5, v]); } }
  p.p('sign', 3, 4, -42); p.spot('whisper:37', 0, 7, -49); p.spot('lever:lamp', 0, 12, -66); p.b(0, 11, -66, B.crystal_block); lamp([-2, 12, -64], [2, 12, -64]); p.spot('whisper:38', 0, 12, -64); portal('dark', 'u', 0, -68, 12, 12);

  /* --- the top: a dead copy of the tall tower, and the gap that lives in it --- */
  isle(0, -87, 12, 19, disc(18.6, 0, -87, 0.5), (u, v, d) => { const q = Math.hypot(u, v), a = Math.atan2(v, u) / 6.283 + 1; return d < 1.6 ? B.gloom_stone : q < 1.6 ? B.crystal_block : Math.abs(q - 13.6) < 0.55 ? B.prism_rock : Math.abs(q - 5) < 0.5 ? B.slate : q < 13 && (a * 8 + q * 0.09) % 1 < 0.12 ? B.obsidian : p.wear(u, 1, v) < 0.5 ? B.basalt : B.gloom_stone; });
  for (const s of [-1, 1]) for (const [u, v, t] of [[16, -80, 5], [17, -88, 8], [15, -96, 11]]) { p.fill(s * u, 12, v, s * u, 12 + t, v, br); p.fill(s * (u - 1), 12 + t, v, s * (u - 1), 14 + t, v, B.old_bone); p.b(s * (u - 2), 14 + t, v, B.old_bone); } lamp([-12, 12, -76], [12, 12, -76], [-14, 12, -92], [14, 12, -92]);
  for (let h = -6; h <= 19; h++) for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { // the tower
    const q = Math.hypot(u, v), R = h < 0 ? 7.4 + h * 0.5 : h > 16 ? 8.4 : h > 14 ? 7.4 : 7.4 - h * 0.12; if (q > R || q < R - 1.7 && h !== 15 && h !== 14 && h > -1) continue; if (h > 16 && (q < R - 1 || p.wear(u, 4, v) < 0.45 || (u + v) & 1)) continue; if (h > 9 && u > 2 && p.wear(u, h, v) < 0.16 + (h - 9) * 0.06) continue;
    const door = h < 5 && h >= 0 && v > 4 && Math.abs(u) <= 1, win = h % 5 === 3 && (Math.abs(u) < 1 || Math.abs(v) < 1) && h > 4 && h < 14; p.b(u, 12 + h, -112 + v, door ? B.air : win ? B.crystal_block : h % 5 === 0 ? B.slate : h > 14 ? B.marble : br(u, h, v));
  }
  for (let k = 0; k < 46; k++) { const a = 1.57 + k * 0.16, u = Math.round(Math.cos(a) * 8), v = -112 + Math.round(Math.sin(a) * 8); if (k % 9 === 7) continue; p.b(u, 12 + Math.floor(k * 0.3), v, k & 1 ? B.marble : B.slate); } // two hundred stairs, or what is left of them
  p.fill(-2, 28, -114, 2, 28, -110, B.marble); p.fill(-1, 29, -113, 1, 29, -111, B.gloom_stone); p.fill(0, 30, -112, 0, 31, -112, B.obsidian); p.spot('boss', 0, 12, -87);
}

/** what the rooms do every frame: set by descent.ts */ export const moving: { tick: ((s: Structure, dt: number) => void) | null } = { tick: null };
export const ABYSS: LairPlan = {
  boss: 'dark', radius: 140, tone: 'void', dread: 0.92, arena: 14, need: ['face1', 'face2', 'face3', 'ember1', 'ember2', 'ember3', 'memory', 'night', 'keeper', 'lamp'],
  gates: { home: ['face1', 'face2', 'face3'], ash: ['ember1', 'ember2', 'ember3'], memory: ['memory'], night: ['night'], self: ['keeper'], dark: ['face1', 'face2', 'face3', 'ember1', 'ember2', 'ember3', 'memory', 'night', 'keeper', 'lamp'] },
  champs: { keeper: { id: 'bandit', elite: 'swift', name: 'The Keeper Who Stayed', hp: KEEPER_HP, call: 'It has your coat. It has your hands. It never fell.', fall: 'It lies down, the way you do', after: 'A stair, going up.', escort: [], loot: ['core_soul', 1] } },
  levers: {
    face1: { label: 'Listen to it', wake: ['shade', 'shade'], reach: 2.2, say: '"Good morning, keeper," it says, in Brannoc\'s voice, to the wall. "Good morning. Good morning."', toast: 'One voice less' },
    face2: { label: 'Listen to it', wake: ['husk', 'shade'], reach: 2.2, say: '"We did not come home," it says. "Nobody lit the way." Lumi: That is not TRUE. I was THERE.', toast: 'One voice less' },
    face3: { label: 'Listen to it', wake: ['bandit', 'seer'], reach: 2.2, say: '"Which one are you?" it asks. It has your scarf on. It has it on wrong.', toast: 'One voice less' },
    ember1: { label: 'Put out the ember', wake: ['wisp'], reach: 2.6, crumble: 'coal1', say: 'Lumi: Sleep now. That one was a mill, I think.', toast: 'The blade slows, and thinks about it' }, ember2: { label: 'Put out the ember', wake: ['wisp', 'shade'], reach: 2.6, crumble: 'coal2', say: 'Lumi: That one was a harbour. It could hear bells.', toast: 'The blade slows, and thinks about it' }, ember3: { label: 'Put out the ember', wake: ['scorpion'], reach: 2.6, crumble: 'coal3', say: 'Lumi: And that one was only a kitchen. The best kind.', toast: 'The blade slows, and thinks about it' },
    lamp: { label: 'Hold Lumi up to the door', wake: [], reach: 2.4, say: 'Lumi: Higher. ...There. I am not afraid. I am a bit afraid. Go on.' },
  },
  orders: { memory: { n: 5, label: 'Remember', step: 'remembered', wrong: 'Lumi: No. No, that came later. ...They are all going dark again!', right: 'Lumi: You said it twice. You thought I was asleep. I was NOT asleep.', wake: ['shade', 'shade'] } },
  halls: { night: { title: 'The longest night', sub: 'Hold a light that is not there', waves: [['shade', 'skeleton', 'skeleton'], ['husk', 'frostling', 'shade'], ['orc', 'seer', 'skeleton']], done: 'Nobody saw. We did', elite: 'vampire', loot: [['moon_stew', 1], ['light_shard', 3]] } },
  whispers: {
    30: 'There is no wind here. Something is breathing instead.', 31: 'You know this square. You know every house. None of the doors are where you left them.', 32: 'The sea is still looking for you. It has been told to wait here.', 33: 'Something was warm here once, and something was very hungry.', 34: 'It is quiet. It is the first kind quiet since the top of the hill.', 35: 'Every night that ever was is standing in a ring, with its back to you.',
    36: 'Somebody is already here. Somebody has been keeping your post.', 37: 'Seven. Eight. Nine. One. Two.', 38: 'Behind the door it has stopped pretending to be anything.',
  },
  lumi: 'I know this place. This is what I left behind when I jumped. ...Hold on to me. And stay off the edges.', ready: ['The door is open', 'It is not a monster. It is only very, very empty.'],
  tick: (_r, s, dt) => moving.tick?.(s, dt),
};
