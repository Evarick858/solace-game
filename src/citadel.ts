// Highmere as it stands in worlds of 5.0: grey stone, slate roofs, one long street and a keep that was built to be defended. Older worlds keep kingdom.ts.
import { B, PropType } from './world';
import { cottage, palette } from './hamlet';
import { ring, sweep } from './structures';
import type { House, Stamp } from './structures';

export const CITADEL_R = 58;
const oct = (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72);
const WALL = 50;

export function citadel(p: Stamp) {
  const hot = p.site.s.biome === 'desert';
  const stone = (u: number, h: number, v: number) => { const q = p.wear(u, h, v); return h <= 1 ? (q < 0.3 ? B.slate : B.stone_brick) : q < 0.07 ? B.mossy_brick : q < 0.16 ? B.slate : B.stone_brick; };
  /** round tower; cone = a slate roof, otherwise an open top with battlements */
  const tower = (a: number, b: number, r: number, top: number, cone = false) => p.at(a, b, 0, () => {
    const n = Math.ceil(r); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) { const q = Math.hypot(u, v); if (q > r) continue; const e = q > r - 1.1; p.fill(u, -2, v, u, top, v, stone); if (e && (!u || !v)) for (const k of [Math.floor(top * 0.5), top - 2]) if (k > 2) { p.b(u, k, v, B.dark_brick); p.b(u, k + 1, v, B.dark_brick); } }
    for (let v = -n - 1; v <= n + 1; v++) for (let u = -n - 1; u <= n + 1; u++) { const q = Math.hypot(u, v); if (q > r + 1 || q <= r - 1.1) continue; if (q > r) p.b(u, top, v, B.stone_brick); p.b(u, top + 1, v, B.stone_brick); if (!cone && q > r - 0.2 && (u + v) & 1) p.b(u, top + 2, v, B.slate); }
    if (cone) { const up = (t: number) => Math.round(t * 1.45); sweep(p, ring, r + 1.05, top + 2, { wall: 0, base: 0, roof: B.slate, band: B.slate }, n + 2, up); }
  });

  /* --- ground: grass, the street, a walk along the wall and the square --- */
  for (let v = -WALL; v <= WALL; v++) for (let u = -WALL; u <= WALL; u++) {
    const o = oct(u, v); if (o > WALL) continue; const n = p.wear(u, 0, v), sq = Math.max(Math.abs(u), Math.abs(v - 16)), street = Math.abs(u) <= 2 && v > -12, walk = o > 44.6 && o <= 47, cross = Math.abs(v - 16) <= 1 && o <= 46;
    p.b(u, -1, v, street ? (Math.abs(u) === 2 || n < 0.12 ? B.stone_brick : B.paver) : sq <= 10 ? (sq === 10 || n < 0.16 ? B.stone_brick : B.paver) : walk || cross ? (n < 0.8 ? B.path : B.paver) : hot ? B.sand : B.grass);
    for (let h = 0; h < 4; h++) p.b(u, h, v, B.air);
  }

  /* --- the curtain wall --- */
  for (let v = -WALL - 1; v <= WALL + 1; v++) for (let u = -WALL - 1; u <= WALL + 1; u++) {
    const o = oct(u, v); if (o <= 47.2 || o > WALL + 0.4 || (Math.abs(u) <= 3 && v > 0)) continue; const out = o > 49.2;
    p.fill(u, -3, v, u, 8, v, stone); if (out) { p.b(u, 9, v, B.stone_brick); if ((u + v) & 1) p.b(u, 10, v, B.slate); }
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { tower(a * 49, b * 20, 3.6, 12); tower(a * 20, b * 49, 3.6, 12); }
  p.fill(-7, 0, 46, 7, 11, 51, (u, h, v) => (Math.abs(u) <= 2 && h < 7 && !(Math.abs(u) === 2 && h === 6) ? B.air : stone(u, h, v))); for (let u = -7; u <= 7; u++) if (u & 1) { p.b(u, 12, 51, B.slate); p.b(u, 12, 46, B.slate); }
  for (let u = -1; u <= 1; u++) p.b(u, 6, 49, B.rust_iron); for (const s of [-1, 1]) { p.b(s, 5, 49, B.rust_iron); tower(s * 9, 49, 3.6, 15, true); p.fill(s * 4, 6, 52, s * 4, 9, 52, B.blood_cloth); p.p('lamppost', s * 4, 0, 55); p.spot('post', s * 3, 0, 54); }
  p.fill(-2, -1, 47, 2, -1, 57, u => (Math.abs(u) === 2 ? B.stone_brick : B.paver)); p.p('sign', 5, 0, 56); p.spot('sign', 5, 0, 56);

  /* --- houses: eight, each with its own yard --- */
  const looks = palette(p.site.s.biome).filter(q => q.roof !== B.thatch), rows: [number, number, number, House][] = [[-13, 36, 1, 'home'], [13, 36, 3, 'kitchen'], [-33, 29, 1, 'home'], [33, 29, 3, 'home'], [-22, 10, 1, 'forge'], [22, 10, 3, 'home'], [-38, 9, 1, 'home'], [38, 9, 3, 'kitchen']];
  rows.forEach(([u, v, f, kind], i) => p.at(u, v, f, () => { cottage(p, kind, looks[i % looks.length], i); const o = kind === 'forge' ? 5 : 4; for (let q = o; q < o + 4; q++) { p.clear(0, q); p.b(0, -1, q, B.path); } }));

  /* --- the square: four plain stalls and the keeper of the light in stone --- */
  for (const [u, v, f, c] of [[-7, 22, 1, 0], [7, 22, 3, 1], [-7, 10, 1, 2], [7, 10, 3, 3]] as [number, number, number, number][]) p.at(u, v, f, () => {
    p.fill(-2, 0, 1, 2, 0, 1, B.timber); for (const a of [-2, 2]) for (const b of [-1, 1]) p.fill(a, b > 0 ? 1 : 0, b, a, 2, b, B.timber); p.fill(-2, 3, -1, 2, 3, 2, c & 1 ? B.blood_cloth : B.wool);
    p.p((['crate', 'barrel', 'crate', 'barrel'] as PropType[])[c], -1, 1, 1); p.p('crate', 1, 1, 1); p.p('barrel', -1, 0, -1); if (c < 3) p.spot('npc', 0, 0, 3); else p.spot('royal:keeper', 0, 0, 0); p.spot('stall', 0, 0, 3);
  });
  p.fill(-2, 0, 14, 2, 0, 18, B.stone_brick); p.fill(-1, 1, 15, 1, 2, 17, B.slate); for (const s of [-1, 1]) p.fill(s, 3, 16, s, 4, 16, B.stone_brick); p.fill(-1, 5, 16, 1, 7, 16, B.stone_brick); p.b(0, 8, 16, B.stone_brick); p.b(0, 9, 16, B.slate); p.fill(-1, 4, 15, 1, 7, 15, B.slate); p.fill(2, 3, 16, 2, 9, 16, B.stone_brick); p.b(2, 10, 16, B.amber_lamp);
  for (const v of [43, 31, 2, -6]) for (const s of [-1, 1]) p.p('lamppost', s * 4, 0, v); for (const [u, v, r] of [[-9, 16, 1], [9, 16, 3], [-4, 25, 1], [4, 25, 3]]) p.p('bench', u, 0, v, r);
  for (const s of [-1, 1]) { p.spot('beat', s * 4, 0, 40); p.spot('beat', s * 12, 0, 16); p.spot('beat', s * 42, 0, 16); p.spot('beat', s * 26, 0, -8); }

  keep(p, stone, tower);

  /* --- the yard where the guard trains, and a walled garden --- */
  for (let v = -30; v <= -12; v++) for (let u = 28; u <= 41; u++) { if (oct(u, v) > 43) continue; const e = u === 28 || v === -30 || v === -12 || oct(u + 1, v) > 43 || oct(u, v - 1) > 43, open = u === 28 && Math.abs(v + 21) <= 1; p.b(-u, -1, v, B.path); if (e && !open) { p.p('fence', -u, 0, v, v === -30 || v === -12 ? 0 : 1); p.fill(u, 0, v, u, 1, v, B.hedge); } else if (Math.abs(v + 21) <= 1 || u === 34) p.b(u, -1, v, B.path); }
  for (const v of [-15, -19, -24]) p.p('haystack', -38, 0, v); p.p('barrel', -30, 0, -14); p.p('crate', -31, 0, -14); for (const v of [-17, -25]) { p.fill(-33, 0, v, -33, 1, v, B.log); p.b(-33, 2, v, B.thatch); } p.spot('royal:captain', -31, 0, -20); p.spot('npc', -35, 0, -22);
  for (const [t, u, v] of [['oak', 31, -16], ['birch', 38, -16], ['oak', 31, -26], ['willow', 37, -25], ['bench', 34, -28], ['statue', 39, -21], ['flowerpot', 32, -19], ['flowerpot', 32, -23]] as [PropType, number, number][]) p.p(hot && (t === 'oak' || t === 'birch' || t === 'willow') ? 'palm' : t, u, 0, v); p.spot('npc', 33, 0, -21);
  for (const [u, v] of [[-24, 38], [24, 38], [-26, 21], [26, 21], [-13, 1], [13, 1], [-31, -2], [31, -2], [-42, -2], [42, -2]]) if (oct(u, v) < 44) p.p(hot ? 'palm' : (['birch', 'oak'] as PropType[])[Math.abs(u + v) % 2], u, 0, v);
}

function keep(p: Stamp, stone: (u: number, h: number, v: number) => number, tower: (a: number, b: number, r: number, top: number, cone?: boolean) => void) {
  for (let v = -45; v <= -11; v++) for (let u = -24; u <= 24; u++) { if (oct(u, v) > 46) continue; const edge = Math.abs(u) === 24 || v === -11; if (v === -11 && Math.abs(u) > 23) continue; p.b(u, 0, v, edge ? B.slate : p.wear(u, 0, v) < 0.14 ? B.slate : Math.abs(u) <= 2 ? B.paver : B.stone_brick); }
  for (const s of [-1, 1]) { p.p('lamppost', s * 4, 1, -12); p.p('lamppost', s * 12, 1, -12); p.spot('post', s * 3, 1, -13); }
  // the great hall: 19 wide, 24 deep, buttresses between tall windows, one steep slate roof
  const U = 9, F = -16, K = -40, T = 9;
  p.fill(-U, 1, K, U, T, F, (u, h, v) => (Math.abs(u) === U || v === K || v === F ? stone(u, h, v) : B.air)); p.fill(-U + 1, 0, K + 1, U - 1, 0, F - 1, (u, _h, v) => (Math.abs(u) <= 1 ? B.blood_cloth : p.wear(u, 0, v) < 0.3 ? B.slate : B.stone_brick));
  for (let v = K - 1; v <= F + 1; v++) for (let u = -U - 1; u <= U + 1; u++) { const k = U + 1 - Math.abs(u), y = T + k, end = v === K || v === F; if (end && Math.abs(u) < U) p.fill(u, T + 1, v, u, y - 1, v, stone); p.b(u, y, v, u === 0 ? B.stone_brick : B.slate); if (k > 0 && u !== 0) p.b(u, y - 1, v, B.slate); }
  for (const v of [-18, -23, -28, -33, -38]) for (const s of [-1, 1]) { p.fill(s * (U + 1), 1, v, s * (U + 1), 8, v, B.stone_brick); p.b(s * (U + 1), 9, v, B.slate); }
  for (const v of [-20, -21, -30, -31, -35, -36]) for (const s of [-1, 1]) p.fill(s * U, 4, v, s * U, 7, v, B.glass);
  p.fill(-1, 1, F, 1, 5, F, B.air); for (const s of [-1, 1]) { p.fill(s * 2, 1, F + 1, s * 2, 6, F + 1, B.stone_brick); p.fill(s * 5, 5, F + 1, s * 5, 9, F + 1, B.blood_cloth); } p.fill(-2, 6, F, 2, 6, F + 1, B.slate); for (let h = 8; h <= 13; h++) p.fill(h > 12 ? 0 : -1, h, F, h > 12 ? 0 : 1, h, F, B.glass);
  for (const v of [-20, -25, -30, -35]) for (const s of [-1, 1]) { p.fill(s * 5, 1, v, s * 5, T, v, (_u, h) => (h === 1 || h === T ? B.slate : B.stone_brick)); p.p('lantern', s * 4, 1, v); }
  for (const v of [-20, -25, -30, -35]) p.fill(-8, T, v, 8, T, v, B.timber);
  p.fill(-4, 1, K + 1, 4, 1, K + 5, B.slate); p.fill(-2, 2, K + 1, 2, 2, K + 2, B.stone_brick); p.fill(-1, 3, K + 1, 1, 3, K + 1, B.timber); p.fill(-1, 4, K + 1, 1, 7, K + 1, (u, h) => (u || h > 6 ? B.timber : B.blood_cloth)); p.b(0, 8, K + 1, B.gold); p.b(0, 3, K + 1, B.blood_cloth);
  for (const s of [-1, 1]) { p.fill(s * 5, 3, K + 1, s * 5, 8, K + 1, B.blood_cloth); p.p('lantern', s * 3, 2, K + 2); }
  p.spot('royal:king', 0, 2, K + 3); p.spot('post', -4, 1, K + 7); p.spot('post', 4, 1, K + 7); p.spot('npc', 3, 1, -19); p.spot('throne', 0, 1, -28);
  // armoury and library: low wings with flat roofs and battlements
  for (const s of [-1, 1]) {
    const a = s > 0 ? 11 : -18, b = s > 0 ? 18 : -11; p.fill(a, 1, -35, b, 6, -20, (u, h, v) => (u === a || u === b || v === -35 || v === -20 ? stone(u, h, v) : B.air)); p.fill(a + 1, 0, -34, b - 1, 0, -21, B.plank);
    p.fill(a, 7, -35, b, 7, -20, B.stone_brick); for (let v = -35; v <= -20; v++) if (v & 1) p.b(s > 0 ? b : a, 8, v, B.slate); for (let u = a; u <= b; u++) if (u & 1) { p.b(u, 8, -20, B.slate); p.b(u, 8, -35, B.slate); }
    p.fill(s * 10, 1, -35, s * 10, 7, -20, stone); p.fill(Math.min(s * 9, s * 11), 1, -27, Math.max(s * 9, s * 11), 3, -26, B.air); p.fill(s * 10, 0, -27, s * 10, 0, -26, B.stone_brick); for (const v of [-23, -31]) p.fill(s * 18, 3, v, s * 18, 4, v, B.glass); for (const u of [13, 16]) p.fill(s * u, 3, -20, s * u, 4, -20, B.glass);
  }
  for (const [t, u, v, r] of [['forge', -15, -34, 0], ['table', -13, -34, 0], ['altar', -15, -28, 0], ['chest', -17, -25, 1], ['barrel', -17, -33, 0], ['crate', -17, -32, 0], ['lantern', -12, -33, 0], ['lantern', -17, -21, 0], ['shelf', -13, -21, 2], ['bed', 17, -33, 3], ['shelf', 13, -34, 0], ['shelf', 15, -34, 0], ['shelf', 13, -21, 2], ['shelf', 15, -21, 2], ['roundtable', 14, -29, 0], ['stool', 15, -29, 3], ['stool', 14, -28, 2], ['lantern', 17, -21, 0], ['lantern', 12, -33, 0]] as [PropType, number, number, number][]) p.p(t, u, 1, v, r);
  p.spot('chest', -17, 1, -25); p.spot('home', 16, 1, -31); p.spot('door', 8, 1, -27);
  for (const s of [-1, 1]) { tower(s * 20, -17, 3.6, 13); tower(s * 18, -39, 3.6, 17, true); tower(s * 10, F, 2.4, 15, true); }
  tower(0, -43, 4.4, 18, true);
}
