// What stands in Yesterday: the land on the evening before the beacons went out. Planning uses only the seed, like structures.ts.
// The land is cut into cells of 62 x 62. One in six holds a burning beacon, most others one scene that somebody has just walked out of.
// Everything in here runs inside functions: world.ts, structures.ts and this file import each other.
import type { Biome, PropType, World } from './world';
import type { Structure } from './api';
import type { Pad, Site, Stamp } from './structures';
import { gable, type Build } from './hamlet';
import { ring, sweep, walls } from './structures';
import { B, EVE, EVE_R, SEA, clamp, fromEve, hash } from './world';

type Num = number;
const SIDE = 62, /** open ground kept along every border */ GAP = 9, DU = [0, 1, 0, -1], DV = [1, 0, -1, 0];
/** What the life module may find in Structure.spots, besides letter, keepsake, swing, kettle and chair. rot = which way it faces, in quarter turns of the world. */
export type EveSpot = Structure['spots'][number] & { rot?: number };
interface EveSite extends Site { /** key of SCENES, or 'beacon' */ scene: string; k: number; /** height of the fire above s.y */ flame: number }

/* ---------- small things most scenes need ---------- */
const mark = (p: Stamp, type: string, u: Num, h: Num, v: Num, rot = 0) => { p.spot(type, u, h, v); (p.spots[p.spots.length - 1] as EveSpot).rot = (rot + p.rot) & 3; };
const dice = (p: Stamp, n: Num) => hash(p.site.x, p.site.z, p.w.seed + n);
/** about half of the scenes have a letter, one in three a keepsake. Every scene says where they would lie. */
const letter = (p: Stamp, u: Num, h: Num, v: Num) => { if (dice(p, 911) < 0.56) mark(p, 'letter', u, h, v); };
const keepsake = (p: Stamp, u: Num, h: Num, v: Num, rot = 0) => { if (dice(p, 912) < 0.36) mark(p, 'keepsake', u, h, v, rot); };
const put = (p: Stamp, l: [PropType, Num, Num, Num, Num?][]) => { for (const [t, u, h, v, r] of l) p.p(t, u, h, v, r ?? 0); };
const lamp = (p: Stamp, u: Num, v: Num, rot = 0, h = 0) => { p.p('lamppost', u, h, v, rot); mark(p, 'lamp', u, h + 2.1, v, rot); };
/** posts strung with lanterns, each to the next one */
function strings(p: Stamp, l: [Num, Num][], round = false, h = 0) { l.forEach(([u, v], i) => { const n = l[i + 1] ?? (round ? l[0] : null); p.p('stringpost', u, h, v, 0, n ? [[p.X(n[0], n[1]) - p.X(u, v), 0, p.Z(n[0], n[1]) - p.Z(u, v)]] : undefined); if (!(i & 1)) mark(p, 'lamp', u, h + 2.2, v); }); }
/** a lamp of stone, for corners that should shine from afar */
const stone = (p: Stamp, u: Num, v: Num, h = 0) => { p.b(u, h, v, B.stone_brick); p.b(u, h + 1, v, B.amber_lamp); p.b(u, h + 2, v, B.slate); mark(p, 'lamp', u, h + 1.6, v); };
/** A round table, laid. Chairs on the sides named in who: 0 front, 1 right, 2 back, 3 left. */
function laid(p: Stamp, u: Num, v: Num, who: Num[], h = 0) { p.p('roundtable', u, h, v); for (const s of who) p.p('chair', u + DU[s], h, v + DV[s], (s + 2) & 3); mark(p, 'places', u, h + 0.67, v); }
const cold = (b: Biome) => b === 'snow' || b === 'crystal', dry = (b: Biome) => b === 'desert' || b === 'ash' || b === 'savanna';
const way = (p: Stamp) => (cold(p.site.s.biome) || p.site.s.biome === 'desert' ? B.paver : B.path);
const pave = (p: Stamp, u: Num, v: Num) => p.b(u, -1, v, p.wear(u, 3, v) < 0.22 ? B.stone_brick : way(p));
/** a round floor; edges a little frayed */
function floor(p: Stamp, r: Num, id: Num | ((u: Num, v: Num) => Num), u0 = 0, v0 = 0) { const n = Math.ceil(r); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) if (Math.hypot(u, v) + p.wear(u, 1, v) * 0.7 < r) p.b(u0 + u, -1, v0 + v, typeof id === 'number' ? id : id(u, v)); }
const TREES: Record<Biome, PropType[]> = { meadow: ['oak', 'birch', 'willow'], forest: ['oak', 'pine', 'autumn'], desert: ['palm', 'palm', 'cactus'], snow: ['snowpine', 'snowpine', 'birch'], blossom: ['blossom', 'willow', 'blossom'], jungle: ['palm', 'mangotree', 'bamboo'], marsh: ['willow', 'candletree', 'willow'], savanna: ['thorntree', 'thorntree', 'honeytree'], glowwood: ['tallcap', 'podtree', 'squatcap'], crystal: ['glasswillow', 'crystaltree', 'snowpine'], ash: ['chartree', 'autumn', 'chartree'], grave: ['oak', 'birch', 'willow'] };
const tree = (p: Stamp, u: Num, v: Num, n = 0) => p.p(TREES[p.site.s.biome][(n + p.site.x + p.site.z & 0xffff) % 3], u, 0, v);
/** the houses were painted that spring */
function looks(b: Biome): Build[] {
  const q = (wall: Num, base: Num, roof: Num): Build => ({ wall, base, roof, frame: B.timber });
  return b === 'desert' || b === 'savanna' ? [q(B.plaster_cream, B.stone_brick, B.roof_amber), q(B.plaster_rose, B.stone_brick, B.roof_teal), q(B.plaster_cream, B.stone_brick, B.thatch)]
    : cold(b) ? [q(B.plaster_sky, B.slate, B.roof_plum), q(B.plaster_cream, B.slate, B.roof_red), q(B.plank, B.slate, B.roof_blue)]
      : [q(B.plaster_cream, B.stone_brick, B.roof_red), q(B.plaster_sage, B.stone_brick, B.thatch), q(B.plaster_rose, B.stone_brick, B.roof_plum), q(B.plaster_cream, B.stone_brick, B.roof_teal)];
}
/** Runs f with every pane of glass turned into a lit window. */
function glowing(p: Stamp, f: () => void) { const q = p as unknown as { b?: Stamp['b'] }, b = p.b; q.b = function (u, h, v, id) { b.call(p, u, h, v, id === B.glass ? B.amber_lamp : id); }; try { f(); } finally { delete q.b; } }
/** Cloth on four posts, lower in front. */
function cloth(p: Stamp, w: Num, d: Num, a: Num, b: Num, h = 3) {
  for (let v = -d; v <= d; v++) for (let u = -w; u <= w; u++) p.b(u, v > 0 ? h : h + 1, v, u & 1 ? b : a);
  for (const s of [-1, 1]) { p.fill(s * w, 0, d, s * w, h - 1, d, B.timber); p.fill(s * w, 0, -d, s * w, h, -d, B.timber); }
}
/** a path that walks off towards the front and gives up after a while */
function trail(p: Stamp, v0: Num, v1: Num) { for (let v = v0; v <= v1; v++) { const c = Math.round(Math.sin(v * 0.5 + p.site.x) * 0.7 * Math.min(1, (v - v0) / 3)); for (const q of [0, 1]) if (p.wear(q, 2, v) < 1.25 - (v - v0) / (v1 - v0 + 1) * 0.7) pave(p, c + q - (q && p.wear(0, 7, v) < 0.5 ? 2 : 0), v); } }

/* ---------- the scenes: all look along +v ---------- */
interface Scene { r: Num; names: string[]; /** stands in ankle-deep water */ wet?: boolean; f(p: Stamp, k: Num): void }

/** Four chairs pulled back from a laid table. The door is open. */
function home(p: Stamp, k: Num) {
  const L = looks(p.site.s.biome), st = L[k % L.length], deep = k % 2 ? 4 : 3, side = k & 2 ? 1 : -1; glowing(p, () => gable(p, 3, deep, 3, st));
  p.fill(-2, 0, -deep + 1, 2, 2, deep - 1, B.air); p.b(0, 0, deep, B.air); p.b(0, 1, deep, B.air); p.fill(side * 2, 0, -deep - 1, side * 2, 6, -deep - 1, B.stone_brick); p.b(side * 2, 7, -deep - 1, B.slate); mark(p, 'smoke', side * 2, 8, -deep - 1);
  laid(p, 0, -1, [0, 1, 2, 3]); put(p, [['stove_lit', side * 2, 0, -deep + 1], ['shelf', -side * 2, 0, -deep + 1], ['lantern', -side * 2, 0, deep - 1], ['flowerpot', side * 2, 0, deep - 1]]); mark(p, 'pot', side * 2, 0.87, -deep + 1); letter(p, 0.26, 0.69, -0.74);
  for (const s of [-1, 1]) { p.p('flowerbox', s * 2, 0, deep + 1); stone(p, s * 3, deep + 4); } p.p('letterbox', side * 2, 0, deep + 5, 0); trail(p, deep + 1, 9); keepsake(p, -side * 2, 0, deep + 2);
  tree(p, -side * 6, -2, k); if (k % 3) { p.p('woodpile', side * 4, 0, 0, 1); p.p('barrel', side * 4, 0, 1); mark(p, 'chair', side * 5, 0, 4, 0); } else { p.p('laundry', side * 6, 0, 1, 1); mark(p, 'chair', -side * 5, 0, 3, 0); }
}
/** The whole street was going to eat outside. */
function supper(p: Stamp, k: Num) {
  const n = k % 2 ? 2 : 3; floor(p, 7.2, (u, v) => (p.wear(u, 2, v) < 0.3 ? B.paver : way(p)));
  if (k % 4 < 2) { for (let v = -n; v <= n; v++) { p.p('picnic', 0, 0, v, 1); mark(p, 'places', 0, 0.69, v, 1); } for (const s of [-1, 1]) p.p('chair', 0, 0, s * (n + 1), s > 0 ? 2 : 0); } // benches on both sides, and a good chair at each end
  else { for (let v = -n; v <= n; v++) { const bare = v === 0 || v & 1; p.b(0, 0, v, bare ? B.plank : B.wool); if (bare) p.p(v ? 'flowerpot' : 'lantern', 0, 1, v); else mark(p, 'places', 0, 1, v); for (const s of [-1, 1]) p.p('chair', s, 0, v, s > 0 ? 3 : 1); } for (const s of [-1, 1]) p.p('chair', 0, 0, s * (n + 1), s > 0 ? 2 : 0); }
  strings(p, [[-4, -5], [0, -6], [4, -5], [5, 0], [4, 5], [-4, 5], [-5, 0]], true); put(p, [['oven', 6, 0, -3, 3], ['barrel', 6, 0, 3], ['barrel', 6, 0, 4], ['potrack', -6, 0, -3, 1], ['crate', 5, 0, -4]]); mark(p, 'oven', 6, 0.7, -3, 3); mark(p, 'kettle', -6, 0, 3); p.p('campfire', -6, 0, 3);
  letter(p, k % 4 < 2 ? 0.2 : 0.1, k % 4 < 2 ? 0.7 : 1.02, k % 4 < 2 ? 0.45 : -2); keepsake(p, -3, 0, 4); tree(p, 2, -8, k); if (k & 1) tree(p, -7, -5, k + 1);
}
/** Everything is for sale. Nobody is selling it. */
function market(p: Stamp, k: Num) {
  const two = k % 3 !== 1, C = [[B.roof_red, B.wool], [B.roof_teal, B.wool], [B.roof_amber, B.roof_plum], [B.roof_blue, B.wool]]; floor(p, 6.2, way(p));
  const stand = (c: Num[], n: Num, note = false) => { cloth(p, 2, 2, c[0], c[1]); for (let u = -1; u <= 1; u++) { p.b(u, 0, 1, B.plank); } put(p, n & 1 ? [['crate', -1, 1, 1], ['flowerpot', 1, 1, 1]] : [['flowerpot', -1, 1, 1], ['crate', 1, 1, 1]]); if (!note) p.p(n & 1 ? 'ripe_pumpkin' : 'ripe_moonmelon', 0, 1, 1); else letter(p, 0, 1.02, 1); put(p, [['barrel', -1, 0, -2], ['lantern', 0, 0, -2], ['crate', 1, 0, -2]]); };
  if (two) { p.at(-4, 0, 1, () => stand(C[k & 3], k, true)); p.at(4, 0, 3, () => stand(C[k + 1 & 3], k + 1)); p.p('handcart', 0, 0, -4, 0); lamp(p, -1, 4); lamp(p, 1, -6, 2); put(p, [['bench', 0, 0, 5, 2], ['haystack', -5, 0, 5]]); keepsake(p, 2, 0, -4); tree(p, 6, 5, k); }
  else { p.at(0, -2, 0, () => stand(C[k & 3], k, true)); strings(p, [[-4, 2], [0, 4], [4, 2]]); put(p, [['handcart', -5, 0, -2, 1], ['flowerpot', 3, 0, -1], ['flowerpot', -3, 0, -1], ['topiary', 5, 0, -3], ['stool', 2, 0, 2]]); keepsake(p, -3, 0, 1); tree(p, -5, -5, k); }
}
/** It still moves. */
function swing(p: Stamp, k: Num) {
  const old = k % 3 > 0 && !dry(p.site.s.biome), c = old ? 1 : 0;
  if (old) { // a big old tree with one long branch
    p.fill(-2, 0, -1, -2, 6, -1, B.log); for (const [u, v] of [[-3, -1], [-2, -2], [-1, -1], [-2, 0]]) p.b(u, 0, v, B.log); p.fill(-1, 4, -1, 2, 4, -1, B.log); p.b(-3, 5, -1, B.log);
    for (const [a, h, b, r, t] of [[-2, 7, -1, 3.6, 2.2], [1, 6.4, -2, 2.4, 1.5], [-4, 6.2, 0, 2.4, 1.6], [-2, 9, -1, 2.2, 1.4]]) for (let y = Math.ceil(h - t); y <= h + t; y++) for (let v = Math.ceil(b - r); v <= b + r; v++) for (let u = Math.ceil(a - r); u <= a + r; u++) if (((u - a) ** 2 + (v - b) ** 2) / r ** 2 + ((y - h) / t) ** 2 < 0.8 + p.wear(u, y, v) * 0.3 && !(y === 4 && v === -1)) p.b(u, y, v, B.leaves);
    p.p('niche', -2, 2, 0); mark(p, 'swing', 1, 4, -1);
  } else { p.fill(-2, 4, -1, 2, 4, -1, B.timber); for (const s of [-1, 1]) { p.fill(s * 2, 0, -1, s * 2, 3, -1, B.timber); p.b(s * 2, 5, -1, B.amber_lamp); p.p('flowerbox', s * 3, 0, -1, 1); } mark(p, 'swing', 0, 4, -1); tree(p, -5, -3, k); tree(p, 5, -4, k + 1); }
  for (let v = -3; v <= 1; v++) if (p.wear(c, 4, v) < 0.85) p.b(c, -1, v, B.path); // worn by feet
  lamp(p, 4, 2); lamp(p, -4, 3, 2); put(p, [['bench', 0, 0, 5, 2], ['flowerpot', 1, 0, 5], ['picnic', -4, 0, -5]]); trail(p, 6, 8); letter(p, -0.25, 0.46, 5); keepsake(p, 4, 0, 3);
}
/** The good map, held down with a teapot. */
function mapmaker(p: Stamp, k: Num) {
  for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const e = Math.max(Math.abs(u), Math.abs(v)) === 3; if (e && Math.abs(u) === Math.abs(v)) continue; p.b(u, 0, v, e ? B.timber : B.plank); if (e && v < 3 && (u + v) & 1 && !(k & 1 && Math.abs(u) === 3 && (v === -2 || v === 1))) p.p('fence', u, 1, v, Math.abs(u) === 3 ? 1 : 0); } p.fill(-1, 0, 3, 1, 0, 3, B.plank); p.fill(-1, -1, 4, 1, -1, 5, way(p)); // a low deck: one step up
  put(p, [['roundtable', -1, 1, 0], ['chair', -1, 1, 1, 2], ['easel', 2, 1, 0, 3], ['shelf', 2, 1, -2], ['lantern', -2, 1, -2], ['lantern', 2, 1, 2]]); mark(p, 'book', -1, 1.68, 0); mark(p, 'telescope', 0, 1, -2, k); letter(p, -0.72, 1.69, 0.25);
  if (k % 2) { for (const s of [-1, 1]) { p.fill(s * 3, 1, -2, s * 3, 3, -2, B.timber); p.fill(s * 3, 1, 1, s * 3, 3, 1, B.timber); } for (let u = -3; u <= 3; u++) for (let v = -2; v <= 1; v++) if (Math.abs(u) > 1 || v < -1 || v > 0) p.b(u, 4, v, u & 1 ? B.roof_blue : B.wool); } // an awning with a hole for the sky
  else strings(p, [[-4, -4], [4, -4], [4, 4], [-4, 4]], true); lamp(p, -2, 6); trail(p, 6, 7); keepsake(p, 2, 1, 1, 3); tree(p, 5, -5, k); if (k % 3 === 0) { p.p('handcart', -5, 0, 1, 1); p.p('crate', -5, 0, 3); }
}
/** Dry since noon. */
function washing(p: Stamp, k: Num) {
  const s = k & 1 ? 1 : -1; for (const v of k % 3 ? [-3, -1] : [-4, -2, 0]) for (const u of [-1, 1]) p.p('laundry', u - s, 0, v, 0);
  mark(p, 'chair', s * 3, 0, 2, 0); mark(p, 'book', s * 2, 0.52, 2); put(p, [['stool', s * 2, 0, 2], ['crate', -s * 4, 0, -1], ['barrel', s * 4, 0, -3], ['flowerpot', s * 4, 0, 1], ['rug', 0, 0, 4], ['birdhouse', -s * 5, 0, 3]]); lamp(p, s * 4, 3); lamp(p, -s * 4, -4, 2); letter(p, 0.2, 0.06, 4); keepsake(p, -s * 2, 0, 3);
  tree(p, s * 5, -5, k); tree(p, -s * 6, 0, k + 1); if (k % 3 === 2) { p.p('beehive', 0, 0, -6); } for (let u = -5; u <= 5; u++) if (Math.abs(u) > 1) p.p('fence', u, 0, 6); p.p('rosearch', 0, 0, 6);
}
/** The last loaves are never collected. */
function bakery(p: Stamp, k: Num) {
  const L = looks(p.site.s.biome), st = L[k % L.length]; for (let v = -3; v <= 2; v++) for (let u = -4; u <= 4; u++) p.b(u, -1, v, (u + v) & 1 ? B.paver : B.stone_brick);
  for (let u = -5; u <= 5; u++) { for (let v = -4; v <= 3; v++) { const h = v < -2 ? 5 : v < 0 ? 5 : v < 2 ? 4 : 3; p.b(u, h, v, Math.abs(u) === 5 ? B.timber : st.roof); if (v === 0 || v === 2) p.b(u, h, v, st.roof); } } // a deep lean-to, high at the back
  p.fill(-4, 0, -3, 4, 4, -3, (u, h) => (Math.abs(u) === 4 ? B.timber : h === 2 && Math.abs(u) === 2 ? B.amber_lamp : h < 1 ? st.base : st.wall)); for (const s of [-1, 1]) { p.fill(s * 4, 0, 2, s * 4, 3, 2, B.timber); p.fill(s * 4, 3, -2, s * 4, 4, 1, B.timber); p.fill(s * 4, 0, -2, s * 4, 1, -1, st.base); }
  const ov = k % 2 ? [-1, 1] : [0]; for (const u of ov) { p.p('oven', u, 0, -2); mark(p, 'oven', u, 0.7, -2); } p.fill(0, 5, -4, 0, 7, -4, B.stone_brick); mark(p, 'smoke', 0, 8, -4);
  for (const u of [-3, -2, 2, 3]) p.b(u, 0, 1, B.plank); put(p, [['lantern', 3, 1, 1], ['potrack', k % 2 ? 3 : 2, 0, -2], ['shelf', -3, 0, -2], ['barrel', 3, 0, 0], ['stool', -1, 0, 4], ['handcart', 4, 0, 5, 1], ['woodpile', -5, 0, 0, 1]]); mark(p, 'bread', -2, 1, 1); mark(p, 'bread', -3, 1, 1); mark(p, 'bread', 2, 1, 1);
  lamp(p, -4, 5); if (k % 3) strings(p, [[1, 6], [5, 3]]); letter(p, 2.3, 1.02, 1.25); keepsake(p, -2, 0, 4); tree(p, -6, -5, k);
}
/** Act two was going to have a dragon in it. */
function stage(p: Stamp, k: Num) {
  const c = [B.roof_plum, B.roof_red, B.roof_teal][k % 3]; p.fill(-5, 0, -7, 5, 0, -3, (u, _h, v) => (v === -3 || Math.abs(u) === 5 ? B.timber : B.plank)); p.fill(-1, 0, -2, 1, 0, -2, B.plank); // one step up at the front
  for (const s of [-1, 1]) { p.fill(s * 5, 1, -7, s * 5, 5, -7, B.timber); p.fill(s * 5, 1, -3, s * 5, 5, -3, B.timber); p.fill(s * 4, 1, -4, s * 4, 4, -4, c); p.b(s * 3, 4, -4, c); p.b(s * 5, 6, -3, B.amber_lamp); } p.fill(-5, 5, -3, 5, 5, -3, (u) => (u & 1 ? c : B.wool)); p.fill(-5, 5, -7, 5, 5, -7, B.timber);
  p.fill(-4, 1, -7, 4, 4, -7, (u, h) => (k % 2 ? (h < 2 ? B.plaster_sage : (u + 1) ** 2 + (h - 3) ** 2 < 2 ? B.gold : B.plaster_sky) : h < 2 + Math.abs((u * 5) % 3) ? B.hedge : B.plaster_rose)); // a painted sky, or a painted wood
  for (const u of [-3, -1, 1, 3]) p.p('lantern', u, 1, -3); put(p, [['stool', 2, 1, -5], ['windchime', -3, 1, -6]]); mark(p, 'mask', 2, 1.53, -5); letter(p, 0.1, 1.02, -5); keepsake(p, -2, 1, -5);
  for (const v of k % 2 ? [1, 3, 5] : [1, 3]) for (const u of [-3, -2, 2, 3]) p.p('bench', u, 0, v, 2); for (let v = -1; v <= 7; v++) for (const u of [0, v & 1 ? 1 : -1]) pave(p, u, v); lamp(p, -5, 2); lamp(p, 5, 2, 2); if (k % 2 === 0) put(p, [['haystack', -3, 0, 5], ['haystack', 3, 0, 6]]); p.p('barrel', 7, 0, -4);
}
/** Ripe, every row of it. */
function garden(p: Stamp, k: Num) {
  const b = p.site.s.biome, ripe: PropType[] = cold(b) ? ['ripe_frostkale', 'ripe_frostberry', 'ripe_frostkale'] : [['ripe_pumpkin', 'ripe_sunroot', 'ripe_emberpepper'], ['wheat', 'ripe_moonmelon', 'ripe_puffwheat'], ['ripe_emberpepper', 'ripe_pumpkin', 'ripe_moonmelon']][k % 3] as PropType[];
  for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) { const e = Math.max(Math.abs(u), Math.abs(v)) === 6; if (e) { if (!(Math.abs(u) < 2 && v === 6)) p.b(u, 0, v, B.hedge); else p.b(u, -1, v, B.path); continue; } const row = u % 2 === 0; p.b(u, -1, v, row || Math.abs(v) === 5 ? B.path : B.farmland); if (!row && Math.abs(v) < 5 && v) p.p(ripe[(Math.abs(u) >> 1) + (v > 0 ? 1 : 0) >> (k & 1) & 1 ? (Math.abs(u) + (v > 0 ? 1 : 0)) % 3 : (u + 7 >> 1) % 3], u, 0, v); }
  for (const u of [-3, 3]) p.p('lantern', u, 0, 0); for (const [u, v] of [[-4, -5], [4, 5], [4, -5], [-4, 5]]) lamp(p, u, v, u > 0 ? 2 : 0);
  if (k % 2) { p.p('scarecrow', 0, 0, -1); mark(p, 'kettle', 0, 0, -5); p.p('campfire', 0, 0, -5); } else { p.p('well', 0, 0, -1); mark(p, 'chair', 0, 0, -5, 0); } p.p('rosearch', 0, 0, 7); p.p('handcart', 3, 0, 8, 1); p.p('haystack', -4, 0, 8); trail(p, 8, 9); letter(p, 2.1, 0.02, 5); keepsake(p, -2, 0, 5); p.p('beehive', 8, 0, -1); p.p('birdhouse', -8, 0, 2);
}
/** One bowl for the keeper, one that nobody ever saw anybody eat from. */
function hut(p: Stamp, k: Num) {
  const st = [{ wall: B.plaster_cream, base: B.stone_brick, roof: B.thatch, band: B.roof_red }, { wall: B.plaster_sky, base: B.slate, roof: B.roof_blue, band: B.roof_teal }, { wall: B.plaster_cream, base: B.stone_brick, roof: B.roof_teal, band: B.wool, swirl: true }][k % 3];
  glowing(p, () => walls(p, ring, 3.4, st, 4, 3, 0, [[3, 0], [-3, 0], [2, 2], [-2, 2]])); sweep(p, ring, 4.45, 3, st, 5); p.p('finial', 0, 9, 0); p.fill(2, 0, -4, 2, 8, -4, B.stone_brick); mark(p, 'smoke', 2, 9, -4);
  put(p, [['roundtable', -1, 0, 0], ['stool', -1, 0, -1], ['stool', -1, 0, 1], ['stove_lit', 1, 0, -2], ['lantern', -2, 0, 0], ['shelf', 0, 0, -2], ['rug', 1, 0, 0]]); mark(p, 'bowls', -1, 0.67, 0); mark(p, 'pot', 1, 0.87, -2); letter(p, 1.1, 0.06, 0.1);
  put(p, [['woodpile', 4, 0, 2, 1], ['woodpile', 4, 0, 1, 1], ['bench', -3, 0, 5, 0], ['flowerpot', 2, 0, 4]]); mark(p, 'broom', 1, 0, 4); mark(p, 'kettle', 4, 0, 5); p.p('campfire', 4, 0, 5); stone(p, -2, 7); stone(p, 2, 7); trail(p, 4, 8); keepsake(p, -4, 0, 5); tree(p, k & 1 ? 6 : -6, -3, k);
}
/** Somebody was called in to wash their hands. */
function toys(p: Stamp, k: Num) {
  const b = p.site.s.biome, kind = cold(b) ? 0 : dry(b) || k % 2 ? 1 : 2;
  if (kind === 0) { floor(p, 5.4, B.snow); mark(p, 'snowman', 0, 0, 0, k); put(p, [['crate', 3, 0, 0], ['lantern', -2, 0, 2], ['bench', -4, 0, -1, 1]]); p.fill(2, 0, -4, 4, 0, -4, B.snow); p.b(4, 0, -3, B.snow); p.b(4, 1, -4, B.snow); } // behind it, a wall against snowballs
  else if (kind === 1) { // the castle has three towers and plans for a fourth
    floor(p, 6, B.sand); for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const e = Math.max(Math.abs(u), Math.abs(v)) === 2; if (e && !(u === 0 && v === 2) && !(u === 2 && v > 0)) p.b(u, 0, v, B.sand); } for (const [u, v, h] of [[-2, -2, 3], [2, -2, 2], [-2, 2, 2]]) { p.fill(u, 0, v, u, h - 1, v, B.sand); } p.p('banner', -2, 3, -2); p.fill(-1, 0, -1, 0, 0, 0, B.sand); p.b(-1, 1, -1, B.sand); p.p('lantern', 0, 1, 0); put(p, [['barrel', 4, 0, 1], ['lantern', 3, 0, 3], ['stool', -4, 0, 2]]); mark(p, 'spade', 3, 0, 2); p.b(3, 0, 1, B.sand); }
  else { // a den: two benches, every blanket in the house, and a lamp inside
    for (let v = -2; v <= 1; v++) for (let u = -2; u <= 2; u++) { const q = Math.abs(u); p.b(u, -1, v, q < 2 ? B.wool : B.path); if (q === 2) p.b(u, 0, v, v & 1 ? B.roof_teal : B.wool); p.b(u, q === 2 ? 1 : 2, v, (u + v) & 1 ? B.roof_amber : B.wool); } p.fill(-1, 0, -2, 1, 1, -2, B.roof_plum); put(p, [['lantern', -1, 0, -1], ['rug', 0, 0, 0], ['stool', 1, 0, -1], ['banner', 3, 0, 2], ['crate', -3, 0, 2]]); mark(p, 'book', 1, 0.52, -1); }
  lamp(p, 5, -1, 2); lamp(p, -4, 4); mark(p, 'kite', -3, 0, 4); letter(p, 1, 0.02, 3); keepsake(p, -3, 0, 3); tree(p, -5, -4, k); tree(p, 5, 4, k + 1);
}
/** It starts nowhere, it ends nowhere, and somebody swept it today. */
function lane(p: Stamp, k: Num) {
  const a = 0.16 + (k % 3) * 0.05, w = 2 + (k % 2), at = (v: Num) => Math.round(Math.sin(v * a + k) * w);
  for (let v = -11; v <= 11; v++) for (let q = -1; q <= 1; q++) if (Math.abs(v) < 10 || p.wear(q, 6, v) < 0.5) p.b(at(v) + q, -1, v, p.wear(q, 2, v) < 0.3 ? B.stone_brick : B.paver);
  for (let v = -10; v <= 10; v += 4) for (const s of [-1, 1]) if (k % 4 !== 1 || (v & 7) === (s > 0 ? 2 : 6) || v === 10) lamp(p, at(v) + s * 3, v, s > 0 ? 2 : 0);
  if (k % 2) { p.p('gate_open', at(0), 0, 0); for (const s of [-1, 1]) { p.b(at(0) + s, 0, 0, B.stone_brick); p.b(at(0) + s, 1, 0, B.amber_lamp); } } else p.p('rosearch', at(0), 0, 0); // a gate with no wall
  p.p('bench', at(-4) - 3, 0, -4, 1); p.p('bench', at(4) + 3, 0, 4, 3); for (const v of [-8, -2, 4, 8]) p.p(k % 3 ? 'flowerbox' : 'topiary', at(v) + (v > 0 ? -3 : 3), 0, v + 1, 1); mark(p, 'broom', at(6) + 2, 0, 6); letter(p, at(4) + 3.1, 0.46, 4); keepsake(p, at(-8) + 2, 0, -8, 3);
}
/** Tomorrow, eleven o'clock. */
function wedding(p: Stamp, k: Num) {
  const c = [B.wool, B.plaster_rose][k % 2]; for (let v = -4; v <= 8; v++) for (let u = -1; u <= 1; u++) p.b(u, -1, v, u ? way(p) : c); floor(p, 2.6, B.marble, 0, -5); p.p('rosearch', 0, 0, -5); for (const s of [-1, 1]) { stone(p, s * 2, -5); p.p('topiary', s * 3, 0, -6); p.p('flowerbox', s * 2, 0, -3); }
  for (const v of k % 3 ? [-1, 1, 3] : [0, 2, 4]) for (const s of [-1, 1]) for (const u of [2, 3]) p.p('bench', s * u, 0, v, 2); strings(p, [[-5, -4], [-5, 1], [-5, 6]]); strings(p, [[5, -4], [5, 1], [5, 6]]); tree(p, -6, -6, k); tree(p, 6, -6, k); p.p('flowerpot', -2, 0, 7); p.p('flowerpot', 2, 0, 7);
  p.p('roundtable', 4, 0, 8); mark(p, 'cake', 4, 0.67, 8); letter(p, -2.8, 0.46, k % 3 ? 1 : 2); keepsake(p, 2, 0, 8);
}

/* ---------- over the water: low jetties, one step above the mirror ---------- */
const deck = (p: Stamp, u0: Num, v0: Num, u1: Num, v1: Num) => { for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { p.b(u, -1, v, (u === u0 || u === u1) && u1 - u0 > 2 || (v === v0 || v === v1) && v1 - v0 > 2 ? B.timber : B.plank); p.b(u, 0, v, B.air); p.dry(u, v, 0); } };
/** a post that goes down to the bed and carries a light */
const pile = (p: Stamp, u: Num, v: Num) => { p.b(u, -1, v, B.timber); p.b(u, 0, v, B.timber); p.b(u, 1, v, B.amber_lamp); p.dry(u, v, 0); mark(p, 'lamp', u, 1.6, v); };
/** Cast off. In a minute. */
function jetty(p: Stamp, k: Num) {
  const s = k & 1 ? 1 : -1; deck(p, -1, -4, 1, 9); deck(p, -3, -7, 3, -4); pile(p, -4, -8); pile(p, 4, -8); pile(p, -s * 2, 1); pile(p, s * 2, 8); mark(p, 'boat', s * 3, -0.22, 1, k & 2 ? 0 : 2); if (k % 3 === 0) mark(p, 'boat', -s * 3, -0.22, 5, 1);
  put(p, [['barrel', -2, 0, -7], ['crate', -1, 0, -7], ['lantern', 3, 0, -5], ['bench', 0, 0, -7]]); mark(p, 'rod', 2, 0, -7, 2); letter(p, -1, 0.66, -6.8); keepsake(p, -3, 0, -5); lamp(p, -1, 9); lamp(p, 1, 4, 2); for (const [u, v] of [[5, -3], [-5, 3], [-6, -2]]) p.p('lily', u, -0.22, v);
}
/** Two cups. One is still turning. */
function teahouse(p: Stamp, k: Num) {
  const c = [B.roof_teal, B.roof_plum, B.roof_red][k % 3]; deck(p, -3, -3, 3, 3); deck(p, -1, 4, 1, 9); for (const a of [-3, 3]) for (const b of [-3, 3]) { p.fill(a, 0, b, a, 2, b, B.timber); } for (let q = 0; q < 4; q++) for (let v = -4 + q; v <= 4 - q; v++) for (let u = -4 + q; u <= 4 - q; u++) if (Math.max(Math.abs(u), Math.abs(v)) === 4 - q || q === 3) p.b(u, 3 + q, v, q === 1 ? B.wool : c); p.p('finial', 0, 7, 0);
  laid(p, 0, 0, k % 2 ? [1, 3] : [0, 2]); put(p, [['lantern', -2, 0, -2], ['lantern', 2, 0, -2], ['flowerpot', -2, 0, 2], ['windchime', 2, 0, 2]]); for (const s of [-1, 1]) for (let v = -2; v <= 2; v++) p.p('fence', s * 3, 0, v, 1); for (let u = -2; u <= 2; u++) p.p('fence', u, 0, -3); pile(p, -2, 9); pile(p, 2, 9); mark(p, 'float', -6, -0.2, -2); mark(p, 'float', 6, -0.2, 2); mark(p, 'float', 4, -0.2, 7); letter(p, 0.2, 0.69, 0.2); keepsake(p, -1, 0, 7);
}
/** Lamps, two by two, out to the middle and no further. */
function boardwalk(p: Stamp, k: Num) {
  const at = (v: Num) => Math.round(Math.sin(v * 0.28 + k) * 2); let was = at(-10); for (let v = -10; v <= 10; v++) { const c = at(v); deck(p, Math.min(c, was) - 1, v, Math.max(c, was) + 1, v); was = c; } for (let v = -10; v <= 10; v += 5) for (const s of [-1, 1]) pile(p, at(v) + s * (Math.abs(at(v) - at(v - 1)) + 2), v);
  const c = at(-10); deck(p, c - 2, -12, c + 2, -11); p.p('bench', c, 0, -12); p.p('flowerpot', c - 1, 0, -12); p.p('lantern', c + 1, 0, -12); for (const [u, v] of [[5, -6], [-5, 1], [6, 5], [-6, -4], [-5, 8]]) mark(p, 'float', u, -0.2, v); letter(p, c + 0.2, 0.46, -12); keepsake(p, c + 2, 0, -11); if (k % 2) mark(p, 'boat', at(3) + 4, -0.22, 3);
}
/** The float went under an hour ago. */
function angler(p: Stamp, k: Num) {
  deck(p, -2, -2, 2, 2); deck(p, 0, 3, 1, 7); for (const s of [-1, 1]) pile(p, s * 3, -2); mark(p, 'chair', 0, 0, -1, 2); mark(p, 'rod', 1, 0, -2, 2); put(p, [['barrel', -2, 0, -1], ['stool', 1, 0, 0], ['crate', -2, 0, 1], ['lantern', 2, 0, 1]]); mark(p, 'kettle', -1, 0, 2); p.p('campfire', -1, 0, 2); if (k % 2) cloth(p, 2, 2, B.roof_amber, B.wool, 3); letter(p, 1, 0.54, 0); keepsake(p, 0, 0, 5); mark(p, 'float', -5, -0.2, -3); pile(p, 2, 7); if (k % 3) mark(p, 'boat', 5, -0.22, 3, 1);
}

/* the order matters: neighbours are always five or seven steps apart in this list */
const LANDS: [string, Scene][] = [
  ['home', { r: 10, f: home, names: ['Number Nine, Lamp Lane', 'Number Four, Kettle Row', 'The House with the Door Open', 'Two Steps Down Cottage', 'Somebody\'s Home'] }], ['lane', { r: 12, f: lane, names: ['The Road from Here to Here', 'The Swept Path', 'Almost Lane', 'The Short Way Round'] }],
  ['supper', { r: 9, f: supper, names: ['The Long Supper', 'A Table for Everybody', 'The Whole Street\'s Table', 'Supper, Nearly'] }], ['toys', { r: 7, f: toys, names: ['Back in a Minute', 'Called in for Supper', 'The Unfinished Fort', 'Nearly Done'] }],
  ['market', { r: 8, f: market, names: ['The Honest Stall', 'Take One, Leave a Coin', 'Evening Market', 'Back Shortly'] }], ['hut', { r: 8, f: hut, names: ['The Keeper\'s Hut', 'Two Bowls', 'Broom and Kettle', 'The Keeper\'s Night Off'] }],
  ['garden', { r: 9, f: garden, names: ['The Lamp Garden', 'Tomorrow\'s Harvest', 'Nine Rows, All Ripe', 'The Evening Beds'] }], ['stage', { r: 9, f: stage, names: ['The Little Stage', 'Act Two', 'The Tuesday Players', 'Five Minutes, Please'] }],
  ['swing', { r: 8, f: swing, names: ['The Swing', 'Higher, Please', 'The Swinging Tree', 'Whose Turn Is It'] }], ['mapmaker', { r: 8, f: mapmaker, names: ['The Mapmaker\'s Table', 'Everywhere So Far', 'The Good Map', 'A View with a Teapot'] }],
  ['washing', { r: 8, f: washing, names: ['Dry since Noon', 'The Chair by the Washing', 'Chapter Nineteen', 'Clean Sheets'] }], ['bakery', { r: 8, f: bakery, names: ['The Late Oven', 'Bread for the Morning', 'Still Warm', 'Crumb and Daughter'] }], ['wedding', { r: 9, f: wedding, names: ['Tomorrow at Eleven', 'The Rose Aisle', 'Everybody Is Invited'] }],
];
const WATERS: [string, Scene][] = [
  ['jetty', { r: 10, wet: true, f: jetty, names: ['The Patient Boat', 'Cast Off', 'The End of the Jetty'] }], ['teahouse', { r: 10, wet: true, f: teahouse, names: ['The Table by the Water', 'Tea for Two', 'The Floating Cup'] }],
  ['boardwalk', { r: 12, wet: true, f: boardwalk, names: ['Halfway Across', 'The Lamps on the Mirror', 'Out and Back'] }], ['angler', { r: 8, wet: true, f: angler, names: ['One More Cast', 'The Quiet Hook', 'Gone Fishing'] }],
];

/* ---------- the beacons, as they were ---------- */
const TOWER = ['Ember', 'Wren', 'Maple', 'Thistle', 'Gull', 'Foxglove', 'Marrow', 'Clover', 'Bramble', 'Honey', 'Raven', 'Cinder', 'Larkspur', 'Tallow', 'Bellwether', 'Candlemas'];
/** the same steps as the broken ones at home, with everything still on top */
function beacon(p: Stamp, k: Num) {
  const oct = (u: Num, v: Num) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72), tall = k % 2 === 1;
  for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const o = oct(u, v), stair = Math.min(Math.abs(u), Math.abs(v)) <= 1; if (o <= 7 && o > 6) p.b(u, -1, v, stair ? B.marble : B.paver); for (let h = 0; h < 3; h++) if (o <= 6 - h * 1.5) p.b(u, h, v, stair ? (h & 1 ? B.slate : B.marble) : h === 2 ? B.paver : B.stone_brick); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { p.fill(a * 4, 0, b * 4, a * 4, 2, b * 4, B.stone_brick); p.fill(a * 5, 2, b * 5, a * 5, 4, b * 5, B.marble); p.b(a * 5, 5, b * 5, B.amber_lamp); p.b(a * 5, 6, b * 5, B.slate); } // four horns, and not one of them broken
  if (tall) { // a keeper's tower: a round room below, the lamp room on top
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const q = Math.hypot(u, v); if (q <= 2.5) for (let h = 3; h < 10; h++) { const wall = q > 1.5, door = u === 0 && v > 0; p.b(u, h, v, !wall ? (h === 9 ? B.timber : B.air) : door && h < 5 ? B.air : h === 3 || h === 9 ? B.stone_brick : (!u || !v) && h === 7 ? B.amber_lamp : B.plaster_cream); } if (q <= 3.3) p.b(u, 10, v, q > 2.5 ? B.timber : B.plank); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.fill(a * 2, 11, b * 2, a * 2, 13, b * 2, B.marble); p.fill(-1, 11, -1, 1, 11, 1, B.slate); p.fill(0, 12, 0, 0, 13, 0, B.amber_lamp); for (const s of [-1, 1]) { p.b(s, 12, 0, B.amber_lamp); p.b(0, 12, s, B.amber_lamp); } for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const q = Math.max(Math.abs(u), Math.abs(v)); if (q === 3 && Math.abs(u) + Math.abs(v) < 6) p.b(u, 14, v, B.roof_teal); if (q === 2) p.b(u, 15, v, B.roof_teal); } for (const s of [-1, 1]) { p.b(s, 15, 0, B.gold); p.b(0, 15, s, B.gold); }
    p.p('lantern', -1, 3, 0); p.p('stool', 1, 3, 0); letter(p, 1, 3.54, 0);
  } else { // an open crown of stone around the fire
    for (const a of [-1, 1]) for (const b of [-1, 1]) { p.fill(a * 2, 3, b * 2, a * 2, 7, b * 2, (_u, h) => (h === 3 ? B.slate : B.marble)); p.b(a * 2, 9, b * 2, B.gold); } for (let q = -2; q <= 2; q++) for (const s of [-2, 2]) { p.b(q, 8, s, Math.abs(q) === 2 ? B.slate : B.marble); p.b(s, 8, q, Math.abs(q) === 2 ? B.slate : B.marble); }
    p.b(0, 3, 0, B.slate); p.b(0, 4, 0, B.gold); p.b(0, 5, 0, B.amber_lamp); p.b(0, 6, 0, B.amber_lamp); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.b(u, 4, v, B.slate); p.p('bench', 5, 0, 7, 0); letter(p, 5.1, 0.46, 7);
  }
  put(p, [['woodpile', -4, 0, 7], ['woodpile', -5, 0, 7]]); mark(p, 'broom', 3, 0, 7); keepsake(p, -2, 0, 8);
}

/* ---------- planning ---------- */
const level = (r: Num, y: Num, ash: boolean, wide = 0): Pad => ({ r: r + wide, blend: GAP - 1 - wide, top: ash ? (x, z) => (x * x + z * z <= (r + 2) ** 2 ? B.ash_sand : 0) : undefined, /* no rivers of fire between the chairs */ h: (_x, _z, nat, d) => { const e = Math.ceil(d); return d <= 0 ? y : clamp(nat, y - e, y + e); } });
/** the bed of the mirror stays as it is; a bank that sticks out of it is shaved off */
const pool = (r: Num): Pad => ({ r, blend: 3, h: (_x, _z, nat, d) => Math.min(nat, SEA + Math.max(0, Math.ceil(d))) });

export class Evening {
  private cells = new Map<number, EveSite | null>();
  constructor(private w: World) {}

  /** What stands in cell i, j (cell 0,0 begins at EVE). Cheap after the first time; nothing is built by asking. */
  cell(i: Num, j: Num): EveSite | null { const k = (j + 512) * 1024 + i + 512; let s = this.cells.get(k); if (s === undefined) { s = this.plan(i, j); const R = s ? s.pad.r + s.pad.blend + 3 : 0; if (s && s.scene !== 'beacon' && this.w.doors(...fromEve(s.x - R, s.z - R), ...fromEve(s.x + R, s.z + R)).length) s = null; this.cells.set(k, s); } return s; } // the doors stand alone
  /** the cell a spot lies in */
  cellOf(x: Num, z: Num): [Num, Num] { return [Math.floor((x - EVE.x) / SIDE), Math.floor((z - EVE.z) / SIDE)]; }
  private siteOf(s: Structure): EveSite | null { const q = this.cell(...this.cellOf(s.x, s.z)); return q?.s === s ? q : null; }
  /** quarter turns */ rotOf(s: Structure): Num { return this.siteOf(s)?.rot ?? 0; }
  /** which scene: 'home', 'supper', 'hut'... or 'beacon' */ sceneOf(s: Structure): string { return this.siteOf(s)?.scene ?? ''; }
  /** height of a beacon's fire above s.y */ flameOf(s: Structure): Num { return this.siteOf(s)?.flame ?? 3; }

  /** Everything that shapes the ground inside a rectangle of cells. A site and its slopes never leave their own cell. */
  near(x0: Num, z0: Num, x1: Num, z1: Num): Site[] {
    const out: Site[] = [], [a, c] = this.cellOf(x0, z0), [b, d] = this.cellOf(x1, z1);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const s = this.cell(i, j); if (!s) continue; const R = s.pad.r + s.pad.blend + 1, dx = Math.max(x0 - s.x, 0, s.x - x1), dz = Math.max(z0 - s.z, 0, s.z - z1); if (dx * dx + dz * dz <= R * R) out.push(s); }
    return out;
  }
  around(x: Num, z: Num, radius: Num): Structure[] {
    const R = radius + 13, out: [Num, Structure][] = [], [a, c] = this.cellOf(x - R, z - R), [b, d] = this.cellOf(x + R, z + R);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const s = this.cell(i, j)?.s; if (!s) continue; const q = Math.hypot(s.x - x, s.z - z); if (q <= radius + s.r) out.push([q, s]); }
    return out.sort((p, q) => p[0] - q[0]).map(o => o[1]);
  }

  /** lowest and highest ground, mean, and how much of it is water */
  private survey(x: Num, z: Num, r: Num): [Num, Num, Num, Num] {
    let lo = 99, hi = 0, sum = 0, wet = 0; for (let k = 0; k < 13; k++) { const q = k ? (k < 9 ? r : r * 0.5) : 0, a = k * 0.7854 + (k > 8 ? 0.39 : 0), h = this.w.genHeight(Math.round(x + Math.cos(a) * q), Math.round(z + Math.sin(a) * q)); lo = Math.min(lo, h); hi = Math.max(hi, h); sum += h; if (h < SEA) wet++; }
    return [lo, hi, sum / 13, wet / 13];
  }
  private plan(i: Num, j: Num): EveSite | null {
    const w = this.w, X = EVE.x + i * SIDE, Z = EVE.z + j * SIDE, n = Math.floor(EVE_R / SIDE) - 1; if (i < -n || j < -n || i >= n || j >= n) return null;
    let q = 0; const roll = () => hash(i * 157 + ++q, j * 83, w.seed + 900), bi = Math.floor(i / 3), bj = Math.floor(j / 2), tower = Math.floor(hash(bi, bj, w.seed + 901) * 6) === (j - bj * 2) * 3 + i - bi * 3; // one in every block of six
    if (!tower && roll() < 0.07) return null; // somebody has to live next to nothing
    const spot = (r: Num, tries: Num, cost: (m: [Num, Num, Num, Num]) => Num): [Num, Num, Num, Num] => { let b: [Num, Num, Num, Num] = [0, 0, 0, 1e9]; for (let t = 0; t < tries; t++) { const e = GAP + r, x = X + e + Math.floor(roll() * (SIDE - 2 * e)), z = Z + e + Math.floor(roll() * (SIDE - 2 * e)), m = this.survey(x, z, r + 1), c = cost(m) + t * 0.01; if (c < b[3]) b = [x, z, m[2], c]; if (c < 0.6) break; } return b; };
    const firm = (m: [Num, Num, Num, Num]) => (m[1] - m[0]) + m[3] * 9 + (m[0] < SEA ? 1 : 0);
    if (tower) { const [x, z, m] = spot(7, 12, c => firm(c) - c[2] * 0.25 + 5); return this.make('beacon', x, z, clamp(Math.round(m), SEA + 1, 24), 7, i, j); }
    // on dry land, if there is any that is level enough; else out on the water
    const turn = [Math.floor(hash(1, 1, w.seed + 902) * 13), Math.floor(hash(2, 1, w.seed + 902) * 4)], seat = (((i * 5 + j * 7 + turn[0]) % 13) + 13) % 13; let [x, z, m, c] = spot(LANDS[seat][1].r, 12, firm);
    if (c <= 4.5) { const S = LANDS[seat]; return this.make(S[0], x, z, clamp(Math.round(m), SEA + 1, 24), S[1].r, i, j); }
    const S = WATERS[(((i + j * 2 + turn[1]) % 4) + 4) % 4]; [x, z, m, c] = spot(S[1].r, 12, o => (1 - o[3]) * 8 + Math.max(0, o[1] - SEA) * 1.5); return c < 3.5 ? this.make(S[0], x, z, SEA, S[1].r, i, j) : null;
  }
  private make(scene: string, x: Num, z: Num, y: Num, r: Num, i: Num, j: Num): EveSite {
    const w = this.w, lit = scene === 'beacon', S = (LANDS.find(q => q[0] === scene) ?? WATERS.find(q => q[0] === scene))?.[1], k = Math.floor(hash(x, z, w.seed + 903) * 1000), names = S?.names ?? TOWER, name = names[k % names.length] + (lit ? ' Beacon' : '');
    const s: Structure = { id: `eve:${i},${j}`, kind: lit ? 'evebeacon' : 'evening', name, x: x + 0.5, y: lit ? y + 3 : y, z: z + 0.5, r, biome: w.land(x, z), tier: 1, spots: [] }, build = S?.f ?? beacon, v = Math.floor(hash(x, z, w.seed + 904) * 1000);
    const site: EveSite = { s, x, z, y, rot: Math.floor(hash(x, z, w.seed + 905) * 4), pad: S?.wet ? pool(r) : level(r, y, s.biome === 'ash', lit ? 2 : 0), build: p => build(p, v), done: null, scene, k: v, flame: lit ? (v % 2 ? 10 : 4) : 0 };
    Object.defineProperty(s, 'spots', { enumerable: true, get: () => w.plan.stamp(site).spots }); // the blocks are only laid when somebody comes near
    return site;
  }
}
