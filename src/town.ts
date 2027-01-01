// 5.6: villages with yards of their own, and Highmere as what it always was at heart: a small walled town around one square. Worlds from before keep hamlet.ts and citadel.ts.
import { B, PropType } from './world';
import { cottage, gable, palette, type Build } from './hamlet';
import { ring, sweep } from './structures';
import type { House, Stamp } from './structures';

const DU = [0, 1, 0, -1], DV = [1, 0, -1, 0];
type Spot = [number, number, number];
const TALL = 6;
/** What makes a house somebody's: a porch, a lean-to or an upper floor, and two or three things left outside. Same frame as cottage(): the door looks along +v. */
function home(p: Stamp, kind: House, st: Build, k: number) {
  const f = kind === 'forge', hd = f ? 4 : 3, two = !f && k % 3 === 1; cottage(p, kind, st, k, two ? TALL : 3);
  if (two) { // upper floor: plaster over stone, a beam between them, a window in every wall
    p.fill(-2, 3, -hd + 1, 2, 3, hd - 1, B.plank); for (let v = -hd; v <= hd; v++) for (let u = -3; u <= 3; u++) { const eu = Math.abs(u) === 3, ev = Math.abs(v) === hd; if (!eu && !ev) continue; const post = eu && ev; p.b(u, 3, v, st.frame); if (!post) { if (p.wear(u, 2, v) < 2 && !(v === hd && Math.abs(u) <= 1) && Math.abs(u) !== 2 && !(eu && Math.abs(v) === 2)) p.b(u, 2, v, B.stone_brick); p.b(u, 4, v, (ev ? Math.abs(u) === 1 : Math.abs(v) === 1) ? B.glass : st.wall); } }
    for (const s of [-1, 1]) p.b(s * 2, 3, hd + 1, st.frame);
  } else if (!f) { // a roofed step before the door
    for (const s of [-1, 1]) p.fill(s * 2, 0, hd + 2, s * 2, 1, hd + 2, st.frame); for (let u = -2; u <= 2; u++) { p.b(u, 2, hd + 2, st.roof); if (Math.abs(u) < 2) p.b(u, 3, hd + 1, st.roof); } p.fill(-1, -1, hd + 1, 1, -1, hd + 2, B.plank);
  }
  const s = k & 1 ? 1 : -1; if (!f && k % 3 !== 1) { for (const v of [-2, 1]) p.fill(s * 6, 0, v, s * 6, 1, v, st.frame); p.fill(Math.min(s * 5, s * 6), 2, -3, Math.max(s * 5, s * 6), 2, 2, st.roof); p.p('woodpile', s * 5, 0, -1, 1); p.p('barrel', s * 5, 0, 1); }
  for (const u of [-2, 2]) if (!f) p.p('flowerbox', two ? u : u * 1, 0, two ? hd + 1 : hd + 1); p.p('letterbox', -s * 3, 0, hd + 3);
}
/** A yard: a low fence with a rose arch where the path comes in. */
function yard(p: Stamp, w: number, v0: number, v1: number) { for (let u = -w; u <= w; u++) if (u) p.p('fence', u, 0, v1, 0); for (let v = v0; v < v1; v++) for (const s of [-1, 1]) p.p('fence', s * w, 0, v, 1); p.p('rosearch', 0, 0, v1); }
function stall(p: Stamp, cloth: number, k: number) {
  for (let c = -2; c <= 2; c++) for (let a = -2; a <= 2; a++) p.b(a, c > 0 ? 3 : 4, c, a & 1 ? B.wool : cloth);
  for (const a of [-2, 2]) { p.fill(a, 0, 2, a, 2, 2, B.timber); p.fill(a, 0, -2, a, 3, -2, B.timber); } for (let a = -1; a <= 1; a++) p.b(a, 0, 1, B.plank); p.p((['crate', 'flowerpot', 'barrel', 'crate'] as PropType[])[k & 3], -1, 1, 1); p.p((['flowerpot', 'crate', 'crate', 'lantern'] as PropType[])[k & 3], 1, 1, 1); p.p('barrel', -1, 0, -2); p.p('crate', 1, 0, -2);
}
const treesOf = (b: string): PropType[] => b === 'desert' ? ['palm', 'cactus', 'palm'] : b === 'snow' ? ['snowpine', 'snowpine', 'birch'] : b === 'blossom' ? ['blossom', 'willow', 'birch'] : ['oak', 'birch', 'willow', 'oak'];
class Ground {
  road = new Set<string>(); busy: Spot[] = [];
  constructor(private p: Stamp) {}
  pave(u: number, v: number, stone = 0.16) { const p = this.p, n = p.wear(u, 2, v); this.road.add(u + ',' + v); p.b(u, -1, v, n < stone ? B.paver : n > 0.95 ? B.stone_brick : B.path); }
  /** walk on from a door until the path meets another one */
  lane(u: number, v: number, f: number, most = 26) { const u0 = u, v0 = v, way: [number, number][] = []; for (let k = 0; k < most; k++) { if (this.road.has(u + ',' + v)) { for (const [a, b] of way) this.pave(a, b, 0.3); return true; } way.push([u, v]); u += DU[f]; v += DV[f]; } for (const [a, b] of way.slice(0, 5)) this.pave(a, b); void u0; void v0; return false; }
  free(u: number, v: number, r: number) { if (this.busy.some(s => Math.hypot(s[0] - u, s[1] - v) < s[2] + r)) return false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.road.has(u + i + ',' + (v + j))) return false; return true; }
  plant(kinds: PropType[], n: number, r0: number, r1: number, inside: (u: number, v: number) => boolean = () => true) { const p = this.p; for (let q = 0, k = 0; q < 160 && k < n; q++) { const a = p.rnd() * 6.283, d = r0 + p.rnd() * (r1 - r0), u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d); if (!inside(u, v) || !this.free(u, v, 2)) continue; this.busy.push([u, v, 3]); p.p(kinds[k++ % kinds.length], u, 0, v); } }
}

export function hamlet2(p: Stamp) {
  const b = p.site.s.biome, dry = b === 'desert' || b === 'snow', looks = palette(b), m = p.rnd() < 0.5 ? 1 : -1, G = new Ground(p), K = Math.abs(p.site.x);
  const bow = (v: number) => Math.round(Math.sin(v * 0.085 + p.site.x) * 2.4); for (let v = -14; v <= 37; v++) for (let q = -1; q <= 1; q++) if (Math.abs(q) < 1 || p.wear(q, 5, v) < 0.86) G.pave(bow(v) + q, v);
  for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const d = Math.hypot(u, v) + p.wear(u, 1, v) * 1.2; if (d > 4.4 && d < 7.6) G.pave(u, v, 0.34); else if (d <= 4.4) { p.b(u, -1, v, d < 2.2 ? B.paver : dry ? B.path : B.grass); G.road.add(u + ',' + v); } }
  // the green: a well, grass around it, two benches and the board
  p.p('well', 0, 0, 0); for (const [t, u, v, r] of [['bench', -3, 2, 1], ['bench', 3, -2, 3], ['lamppost', -5, -5, 0], ['lamppost', 5, 5, 0], ['topiary', 3, 3, 0], ['topiary', -3, -3, 0], ['sign', 4, 7, 0]] as [PropType, number, number, number][]) p.p(t, u, 0, v, r); p.spot('sign', 4, 0, 7);
  const plots: [House, number, number, number, number][] = [['hall', 0, -24, 0, 9], ['kitchen', 19 * m, -9, m > 0 ? 3 : 1, 8], ['forge', -20 * m, 11, m > 0 ? 1 : 3, 7], ['home', -19 * m, -12, m > 0 ? 1 : 3, 8], ['home', 18 * m, 27, m > 0 ? 3 : 1, 8], ['home', -17 * m, 30, m > 0 ? 1 : 3, 8]];
  plots.forEach(([kind, u, v, f, r], i) => {
    G.busy.push([u, v, r]); const hall = kind === 'hall', st = looks[(i + K) % looks.length], o = hall ? 7 : kind === 'forge' ? 5 : 4; if (hall) for (let q = -17; q <= -7; q++) for (let x = -1; x <= 1; x++) G.pave(x, q, 0.34); else G.lane(u + DU[f] * o, v + DV[f] * o, f);
    p.at(u, v, f, () => { if (hall) { cottage(p, kind, st, i); for (const s of [-1, 1]) { p.p('flowerbox', s * 3, 0, 7); p.p('topiary', s * 5, 0, 8); } } else home(p, kind, st, i + K); if (i === 3 || i === 4) yard(p, 6, 4, 9); for (let q = o; q < o + 3; q++) p.clear(0, q); p.clear(1, o + 1); });
  });
  { const u = 12 * m, v = 11, f = m > 0 ? 3 : 1; G.busy.push([u, v, 5]); G.lane(u + DU[f] * 3, v, f); p.at(u, v, f, () => { stall(p, looks[2].roof, K); p.spot('npc', 0, 0, -1); p.spot('stall', 0, 0, 3); }); p.p('handcart', u - m, 0, v - 5, f); }
  { const u = 29 * m, v = 9; G.busy.push([u, v, 9]); // the field and the one who watches it
    for (let c = -6; c <= 6; c++) for (let a = -5; a <= 5; a++) { const x = u + a, z = v + c, e = Math.abs(a) === 5 || Math.abs(c) === 6, gate = c === 6 && Math.abs(a) < 2; if (gate) { p.b(x, -1, z, B.path); continue; } if (e) { p.p('fence', x, 0, z, Math.abs(a) === 5 ? 1 : 0); continue; } const row = c % 3 === 0; p.b(x, -1, z, row ? B.path : B.farmland); if (!row && (!dry || p.wear(x, 0, z) < 0.5) && !(Math.abs(a) < 1 && c === -2)) p.p('wheat', x, 0, z); }
    p.p('scarecrow', u, 0, v - 2); p.p('haystack', u - 7 * m, 0, v + 6); p.spot('npc', u, 0, v + 8); }
  { const u = -30 * m, v = -2; G.busy.push([u, v, 6]); p.p('laundry', u, 0, v, 0); p.p('laundry', u, 0, v + 3, 0); p.p('beehive', u + 4, 0, v - 2); p.spot('npc', u, 0, v + 1); }
  { const u = 12 * m, v = -24; if (G.free(u, v, 3)) { G.busy.push([u, v, 4]); p.p('picnic', u, 0, v, 1); p.p('birdhouse', u + 3 * m, 0, v + 2); } }
  G.plant(treesOf(b), 13, 13, 37);
}

const WALL = 50, oct = (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72);
export function walledTown(p: Stamp) {
  const b = p.site.s.biome, hot = b === 'desert', dry = hot || b === 'snow', lawn = hot ? B.sand : b === 'snow' ? B.snow : B.grass, G = new Ground(p), Q = 12, trees = treesOf(b);
  const stone = (u: number, h: number, v: number) => { const q = p.wear(u, h, v); return q < 0.1 ? B.mossy_brick : q < 0.17 ? B.slate : B.stone_brick; }, clay = hot ? B.roof_amber : B.roof_red;
  const looks: Build[] = [{ wall: B.plaster_cream, base: B.stone_brick, roof: clay, frame: B.timber }, { wall: B.plaster_cream, base: B.slate, roof: B.slate, frame: B.timber }, { wall: B.stone_brick, base: B.slate, roof: B.thatch, frame: B.timber }, { wall: B.plaster_cream, base: B.stone_brick, roof: B.thatch, frame: B.timber }];
  for (let v = -WALL; v <= WALL; v++) for (let u = -WALL; u <= WALL; u++) if (oct(u, v) <= WALL) { p.b(u, -1, v, lawn); for (let h = 0; h < 4; h++) p.b(u, h, v, B.air); }
  /* streets: up from the gate to the square, on to the hall, and a lane that goes around */
  const bow = (v: number) => Math.round(Math.sin((v - 22) * 0.2) * 1.6 * Math.min(1, Math.max(0, (46 - v) / 8)));
  for (let v = Q; v <= 46; v++) for (let q = -2; q <= 2; q++) G.pave(bow(v) + q, v, 0.42); for (let v = -13; v < Q; v++) for (let q = -2; q <= 2; q++) G.pave(q, v, 0.42);
  for (let v = -12; v <= 12; v++) for (let u = -12; u <= 12; u++) { const d = oct(u, v); if (d <= 11) { G.pave(u, v + Q, 0.5); if (d > 10) p.b(u, -1, v + Q, B.stone_brick); } }
  for (let u = -41; u <= 41; u++) for (const q of [0, 1]) { const v = Q + q + Math.round(Math.sin(u * 0.13) * 1.3); if (Math.abs(u) > 10) G.pave(u, v, 0.3); } for (const s of [-1, 1]) for (let v = -24; v <= 13; v++) for (const q of [0, 1]) G.pave(s * (40 + q) + Math.round(Math.sin(v * 0.17) * 1.2), v, 0.2);
  for (let u = -40; u <= 40; u++) if (Math.abs(u) > 1) for (const q of [0, 1]) if (Math.abs(u) > 13 || q) G.pave(u, -9 - q, 0.2);
  /* the wall: no taller than it must be, with a walk on top */
  for (let v = -WALL - 1; v <= WALL + 1; v++) for (let u = -WALL - 1; u <= WALL + 1; u++) { const o = oct(u, v); if (o <= 48.2 || o > WALL + 0.4 || (Math.abs(u) <= 3 && v > 0)) continue; p.fill(u, -3, v, u, 4, v, stone); if (o > 49.4) p.b(u, 5, v, (u + v) % 3 ? B.stone_brick : B.timber); }
  const turret = (a: number, c: number, r: number, top: number) => p.at(a, c, 0, () => { const n = Math.ceil(r); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) { const q = Math.hypot(u, v); if (q <= r) p.fill(u, -2, v, u, top, v, (x, h, z) => (h > top - 3 && q > r - 1.1 ? (h === top - 1 && (!x || !z) ? B.glass : x && z && h < top ? B.plaster_cream : B.timber) : stone(x, h, z))); } sweep(p, ring, r + 1.05, top + 1, { wall: 0, base: 0, roof: clay, band: clay }, n + 2, t => Math.round(t * 1.3)); });
  for (const a of [-1, 1]) for (const c of [-1, 1]) { turret(a * 49, c * 20, 3.2, 8); turret(a * 20, c * 49, 3.2, 8); }
  /* the gatehouse: an arch of stone with a warm room over it */
  p.fill(-6, 0, 46, 6, 5, 51, (u, h, v) => (Math.abs(u) <= 2 && h < (Math.abs(u) === 2 ? 4 : 5) ? B.air : stone(u, h, v))); p.fill(-6, 6, 46, 6, 9, 51, (u, h, v) => { const eu = Math.abs(u) === 6, ev = v === 46 || v === 51; if (!eu && !ev) return B.air; return h === 6 || h === 9 || (eu && ev) || (ev && u % 3 === 0) ? B.timber : h === 7 && ev ? B.glass : B.plaster_cream; });
  for (let u = -7; u <= 7; u++) for (let k = 0; k <= 4; k++) for (const v of [45 + k, 52 - k]) { p.b(u, 9 + k, v, clay); if (Math.abs(u) <= 6 && k) p.fill(u, 9, Math.min(v, 48), u, 8 + k, Math.max(v, 49), (x) => (Math.abs(x) === 6 ? B.plaster_cream : B.air)); } p.fill(-7, 13, 48, 7, 13, 49, B.timber);
  for (let v = 46; v <= 58; v++) for (let u = -2; u <= 2; u++) G.pave(u, v, 0.42); for (const s of [-1, 1]) { p.p('lamppost', s * 4, 0, 54); p.p('topiary', s * 4, 0, 56); p.p('banner', s * 3, 0, 52); p.spot('post', s * 3, 0, 54); p.p('lamppost', s * 5, 0, 43); } p.p('sign', 5, 0, 57); p.spot('sign', 5, 0, 57);
  /* the square: water in the middle, four stalls at its corners, benches in the sun */
  p.p('fountain', 0, 0, Q); for (const [u, v, r] of [[-4, Q, 1], [4, Q, 3]] as Spot[]) p.p('bench', u, 0, v, r); for (const [u, v] of [[-4, Q - 4], [4, Q + 4], [4, Q - 4], [-4, Q + 4]]) p.p('planter', u, 0, v);
  ([[-8, Q + 7, 1, clay], [8, Q + 7, 3, B.slate], [-8, Q - 7, 1, B.slate], [8, Q - 7, 3, clay]] as [number, number, number, number][]).forEach(([u, v, f, c], i) => p.at(u, v, f, () => { stall(p, c, i); p.spot(i < 3 ? 'npc' : 'royal:keeper', 0, 0, -1); p.spot('stall', 0, 0, 3); })); p.p('handcart', -3, 0, Q + 9, 1);
  /* homes: nine, none within a stone's throw of the next */
  const rows: [House, number, number, number][] = [['home', -15, 38, 1], ['kitchen', 16, 36, 3], ['home', -34, 27, 2], ['home', 34, 26, 2], ['home', -18, 24, 1], ['forge', 26, 4, 0], ['home', -28, 2, 0], ['home', -27, -19, 0], ['kitchen', 21, -40, 0]];
  rows.forEach(([kind, u, v, f], i) => { G.busy.push([u, v, 7.5]); const o = kind === 'forge' ? 5 : 4; G.lane(u + DU[f] * o, v + DV[f] * o, f, 34); p.at(u, v, f, () => { home(p, kind, looks[i % looks.length], i * 2 + 1); if (i === 2 || i === 3) yard(p, 6, 4, 8); for (let q = o; q < o + 3; q++) p.clear(0, q); p.clear(1, o + 1); }); });
  townHall(p, looks[1]); G.busy.push([0, -27, 17]);
  /* where the guard trains */
  { const u = -36, v = -33; for (let c = -5; c <= 5; c++) for (let a = -5; a <= 5; a++) if (oct(u + a, v + c) < 47) p.b(u + a, -1, v + c, B.path); G.busy.push([u, v, 8]); } for (const [u, v] of [[-38, -30], [-34, -31], [-31, -34]]) p.p('scarecrow', u, 0, v, 1); p.p('haystack', -37, 0, -34); p.p('barrel', -30, 0, -30); p.spot('royal:captain', -34, 0, -28); p.spot('npc', -32, 0, -31);
  /* an orchard with a table in it, and the allotments */
  { for (const [u, v] of [[28, -18], [34, -18], [28, -25], [35, -26]]) { p.p(dry ? trees[0] : 'oak', u, 0, v); G.busy.push([u, v, 3]); } p.p('picnic', 31, 0, -22, 1); p.p('birdhouse', 36, 0, -21); p.p('beehive', 25, 0, -22); G.busy.push([31, -22, 4]); p.spot('npc', 30, 0, -20); }
  for (let c = -3; c <= 3; c++) for (let a = -4; a <= 4; a++) { const u = 36 + a - 1, v = 39 - 43 + c; if (Math.abs(a) === 4 || Math.abs(c) === 3) { if (a) p.p('fence', u, 0, v, Math.abs(a) === 4 ? 1 : 0); } else { p.b(u, -1, v, a ? B.farmland : B.path); if (a && !hot) p.p('wheat', u, 0, v); } } G.busy.push([35, -4, 6]);
  p.p('laundry', -21, 0, 31, 0); p.p('laundry', -36, 0, 5, 1); G.busy.push([-21, 31, 3], [-36, 5, 3]);
  for (const [u, v] of [[-5, 33], [5, 28], [-4, 0], [4, -6], [-20, 15], [20, 10], [-39, -8], [38, -12]]) p.p('lamppost', u, 0, v); for (const s of [-1, 1]) { p.spot('beat', s * 4, 0, 40); p.spot('beat', s * 12, 0, Q + 1); p.spot('beat', s * 39, 0, Q + 1); p.spot('beat', s * 30, 0, -9); }
  G.plant(trees, 16, 16, 45, (u, v) => oct(u, v) < 45);
}
/** One long room under a big roof, a bell tower at its shoulder. The mayor works at the end of the table. */
function townHall(p: Stamp, st: Build) {
  p.at(0, -27, 0, () => {
    const W = 7, D = 11, T = 6; gable(p, W, D, T, st, true, true);
    for (let v = -D; v <= D; v++) for (const s of [-1, 1]) if (v % 4 === 2 || v % 4 === -2) { p.fill(s * (W + 1), 0, v, s * (W + 1), 3, v, B.stone_brick); } else if (Math.abs(v) < D) p.fill(s * W, 2, v, s * W, 3, v, B.glass);
    for (let u = -5; u <= 5; u++) if (Math.abs(u) > 2 && Math.abs(u) !== 6) p.fill(u, 2, D, u, 3, D, Math.abs(u) === 4 ? B.timber : B.glass); for (let h = T + 1; h <= T + 4; h++) for (let u = -1; u <= 1; u++) p.b(u, h, D, h === T + 4 && u ? st.wall : B.glass);
    p.fill(-4, -1, D + 1, 4, -1, D + 3, B.paver); for (const s of [-1, 1]) { p.fill(s * 3, 0, D + 3, s * 3, 3, D + 3, B.timber); p.p('topiary', s * 5, 0, D + 2); p.p('lamppost', s * 6, 0, D + 3); p.spot('post', s * 2, 0, D + 4); } for (let u = -4; u <= 4; u++) { p.b(u, 4, D + 3, st.roof); p.b(u, 5, D + 2, st.roof); p.b(u, 5, D + 1, st.roof); }
    for (let v = -D + 2; v < D; v++) for (let u = -1; u <= 1; u++) p.b(u, -1, v, v % 6 ? B.blood_cloth : B.plank); for (const v of [-6, 0, 6]) { p.fill(-W + 1, T - 1, v, W - 1, T - 1, v, B.timber); for (const s of [-1, 1]) p.p('lantern', s * 6, 0, v); }
    for (const v of [5, 2, -2]) for (const s of [-1, 1]) { p.p('roundtable', s * 4, 0, v); p.p('chair', s * 4, 0, v + 1, 2); p.p('chair', s * 4, 0, v - 1, 0); } for (const u of [-5, -3, 3, 5]) p.p('shelf', u, 0, -D + 1); p.fill(-1, 0, -D + 1, 1, 3, -D + 1, B.stone_brick); p.b(0, 0, -D + 1, B.ember_vein); p.p('table', -3, 0, -D + 4, 0); p.p('rug', 0, 0, -D + 3); p.p('bed', 6, 0, -D + 2); p.p('chest', -6, 0, -D + 2, 1); p.p('flowerpot', 6, 0, D - 1); p.p('flowerpot', -6, 0, D - 1);
    p.spot('royal:king', 0, 0, -D + 4); p.spot('throne', 2, 0, -D + 3); p.spot('chest', -6, 0, -D + 2); p.spot('home', 5, 0, -D + 3); p.spot('door', 0, 0, D); p.spot('npc', 2, 0, 4); p.spot('post', -3, 0, -D + 6); p.spot('post', 3, 0, -D + 6);
    p.at(-11, 6, 0, () => { // the bell tower
      p.fill(-3, -2, -3, 3, 15, 3, (u, h, v) => { const eu = Math.abs(u) === 3, ev = Math.abs(v) === 3; if (!eu && !ev) return h < 0 ? B.stone_brick : B.air; const c = eu && ev; if (h > 11 && h < 15) return c ? B.timber : B.air; if (h === 11 || h === 15) return B.timber; return c ? B.slate : h < 6 ? (p.wear(u, h, v) < 0.12 ? B.mossy_brick : B.stone_brick) : (u === 0 || v === 0) && (h === 8 || h === 9) ? B.glass : st.wall; });
      p.fill(-2, 11, -2, 2, 11, 2, B.plank); p.fill(-1, 13, -1, 1, 13, 1, B.gold); p.b(0, 14, 0, B.gold); p.fill(0, 15, -2, 0, 15, 2, B.timber); for (let k = 0; k <= 4; k++) for (const h of [0, 1]) p.fill(-4 + k, 16 + k * 2 + h, -4 + k, 4 - k, 16 + k * 2 + h, 4 - k, k === 4 ? B.timber : st.roof); });
  });
}
