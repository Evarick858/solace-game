// The twelve places of 4.0: where each feels at home, how the ground is shaped for it, and how it is built. structures.ts plans them.
import type { Biome, PropType } from './world';
import type { StructureKind } from './api';
import type { Pad, Site, Stamp } from './structures';
import { B, SEA, WATER_Y, World, clamp, hash } from './world';

type Kinds = 'hotspring' | 'oasis' | 'moonshrine' | 'jungletemple' | 'stilts' | 'observatory' | 'fairyring' | 'crystalspire' | 'caravan' | 'treehouse' | 'wreck' | 'giantbones';
type Num = number; type P3 = [Num, Num, Num];
export const NEW_KINDS: Kinds[] = ['hotspring', 'oasis', 'moonshrine', 'jungletemple', 'stilts', 'observatory', 'fairyring', 'crystalspire', 'caravan', 'treehouse', 'wreck', 'giantbones'];
export const PLACE_R: Partial<Record<StructureKind, Num>> = { hotspring: 10, oasis: 12, moonshrine: 9, jungletemple: 14, stilts: 13, observatory: 9, fairyring: 8, crystalspire: 10, caravan: 11, treehouse: 11, wreck: 13, giantbones: 14 };
export const PLACE_NAME: Record<Kinds, string[]> = {
  hotspring: ['Sleepy Kettle', 'The Warm Argument', 'Old Bones Bath', 'Steam and Sons', 'Toe Dip Hollow'],
  oasis: ['Seven Date Spring', 'The Honest Mirage', 'Camel\'s Secret', 'Sip and Sigh', 'The Green Coin'],
  moonshrine: ['Shrine of the Late Moon', 'The Thin Moon', 'Nightwife\'s Stair', 'Hushlight Shrine', 'The Moon\'s Left Shoe'],
  jungletemple: ['The Toad Who Ate the Sun', 'Temple of the Big Gulp', 'House of the Warm Belly', 'The Patient Toad', 'Old Swallow-All'],
  stilts: ['Dry Socks', 'Heronstead', 'Wobble Wharf', 'Upper Puddle', 'The Leaning Larder'],
  observatory: ['The Long Look', 'Squint Tower', 'Professor\'s Folly', 'Star-Counter\'s Rest', 'The Patient Eye'],
  fairyring: ['The Round Table of Nobody', 'Tiptoe Ring', 'Thimble Court', 'The Whispering Caps', 'Mind-the-Gap Ring'],
  crystalspire: ['The Singing Tooth', 'Lumi\'s Cousin', 'The Standing Lightning', 'Hum Spire', 'The Cold Candle'],
  caravan: ['The Three Wheels', 'Marigold\'s Wagons', 'The Slow Parade', 'Bargain Halt', 'Kettle on Wheels'],
  treehouse: ['Acorn Loft', 'The Upstairs Garden', 'Squirrel\'s Landlord', 'Nobody Down There', 'Windy Pillow'],
  wreck: ['The Merry Widgeon', 'The Optimistic Anne', 'Two Halves of Bess', 'The Shallow Mistake', 'The Unsinkable Pudding'],
  giantbones: ['Old Tumble', 'The Last Big Nap', 'Grandfather Ribs', 'The Whale Who Tried Land', 'Somebody\'s Good Dog'],
};
export interface PlaceUse { signs: string[]; /** Lumi, on the first visit */ hint: string; use?: { label: string; /** type in Structure.spots where F works */ spot: string; effect: string } }
export const PLACE_USE: Record<Kinds, PlaceUse> = {
  hotspring: { signs: ['"Shoes off. Swords off. Worries, bottom shelf."', '"The water is as warm as a compliment. Please do not salt it."', '"Longest soak: Old Hanne, four days. She says she is nearly done."'], hint: 'Lumi: Warm water, straight out of the ground! Get in. I will guard your boots.', use: { label: 'Soak', spot: 'soak', effect: 'heal' } },
  oasis: { signs: ['"This is not a mirage. We checked twice."', '"Drink first. Boast later."', '"The dates are free. The camel\'s opinion is also free."'], hint: 'Lumi: Water! Palms! Shade! I take back most of what I said about sand.', use: { label: 'Drink', spot: 'drink', effect: 'fruit' } },
  moonshrine: { signs: ['"Bring her something that shines. She collects."', '"One wish a day. She is only one moon."', '"Eight stones for eight faces. She is shy in the first one."'], hint: 'Lumi: This is where they said good night to the moon. Every night. By name.', use: { label: 'Make an offering', spot: 'offer', effect: 'wish' } },
  jungletemple: { signs: ['"He ate the sun once. Everybody was very upset. He gave it back."', '"Four fires warm the belly. Any order. He is not fussy."', '"Please wipe your feet before the tongue."'], hint: 'Lumi: We are going in through the MOUTH? ...Four cold fire bowls. I think he would like them lit.', use: { label: 'Open the belly', spot: 'relic', effect: 'relic' } },
  stilts: { signs: ['"Upper Puddle Trading Post. Eels: fresh. Bread: damp."', '"If you can read this, you are above water. Congratulations."', '"No running. The planks remember."'], hint: 'Lumi: They put the houses on legs! So the houses can leave if the water gets rude.', use: { label: 'Trade', spot: 'trade', effect: 'trade' } },
  observatory: { signs: ['"Stars counted so far: 4,112. Stars counted twice: probably."', '"Closed by day. The sun gets into everything."', '"Do not point it at the neighbours."'], hint: 'Lumi: A big eye for looking up! Come back at night. I want to wave at everybody.', use: { label: 'Look at the stars', spot: 'gaze', effect: 'stars' } },
  fairyring: { signs: ['"Step in politely. Step out somewhere else."', '"Lost a left shoe? So did the ring before this one."'], hint: 'Lumi: Do not step in the ring. ...I am joking. Step in! It knows other rings.', use: { label: 'Step into the ring', spot: 'ring', effect: 'travel' } },
  crystalspire: { signs: ['"It hums in G. We asked it to stop. Now it hums louder."', '"Stand inside with a light, and the light stands taller."'], hint: 'Lumi: Oh. OH. It is humming my note. May we go inside? May we LIVE inside?', use: { label: 'Let Lumi drink the light', spot: 'charge', effect: 'charge' } },
  caravan: { signs: ['"Everything is for sale except the kettle. Do not ask about the kettle."', '"We were going somewhere. Then somebody made soup."', '"Prices are fair. The weather is not our fault."'], hint: 'Lumi: Wagons! People who live nowhere and everywhere. They have the best soup and the worst maps.', use: { label: 'Trade', spot: 'trade', effect: 'trade' } },
  treehouse: { signs: ['"Mind the last step. And the ground. Mostly the ground."', '"Guests may sleep here. Snoring disturbs the squirrels."'], hint: 'Lumi: Somebody built a bed in a tree. That is the most sensible thing I have seen all week.', use: { label: 'Sleep among the leaves', spot: 'rest', effect: 'rest' } },
  wreck: { signs: ['Captain\'s log: "Day 1. Set sail. Day 1, later. Did not."', '"Finders may keep. Keepers may weep. Mind the nails."'], hint: 'Lumi: A ship in two halves. One of them is still sulking in the water. Shall we see what they left?', use: { label: 'Search the hold', spot: 'loot', effect: 'loot' } },
  giantbones: { signs: ['"He carried the first lantern across the mountains. Then he lay down. Please walk softly."', '"Not dangerous. Not any more. Not ever, really."', '"What he guarded is still under his heart."'], hint: 'Lumi: He was so big. ...He was kind, I think. The grass still leans towards him.', use: { label: 'Reach under the heart', spot: 'relic', effect: 'relic' } },
};

/* ---------- where they like to be ---------- */
const LIKES: Record<Kinds, Partial<Record<Biome, Num>>> = {
  hotspring: { snow: 5, ash: 6, crystal: 2, meadow: -3, forest: -3 }, oasis: { desert: 8, savanna: 4, ash: 1 }, moonshrine: { meadow: 3, forest: 2.5, blossom: 4, snow: 3, desert: 2, jungle: 1, marsh: 3, savanna: 2, glowwood: 4, crystal: 3, ash: 2 },
  jungletemple: { jungle: 9, forest: 3.5, marsh: 2, blossom: 1 }, stilts: { marsh: 9, meadow: 2.5, forest: 2.5, blossom: 2.5, jungle: 3, savanna: 1 }, observatory: { meadow: 2.5, forest: 2.5, blossom: 2.5, snow: 3, desert: 3, savanna: 3, jungle: 1.5, crystal: 3, ash: 2.5, glowwood: 1 },
  fairyring: { glowwood: 9, forest: 3.5, blossom: 4.5, jungle: 1.5, meadow: 0.5 }, crystalspire: { crystal: 8, snow: 4.5, glowwood: 1.5, ash: 1, meadow: -1 }, caravan: { savanna: 7, desert: 3.5, meadow: 3.5, blossom: 1 },
  treehouse: { jungle: 7, forest: 5, blossom: 1, glowwood: 1.5 }, wreck: { meadow: 1.5, forest: 1.5, blossom: 1.5, desert: 2, snow: 1.5, savanna: 2, jungle: 2, marsh: 1, ash: 2, crystal: 1, glowwood: 0.5 }, giantbones: { ash: 7, desert: 5.5, savanna: 5, snow: 2.5, crystal: 1, meadow: -1 },
};
/** How well a kind suits a spot, about -10..10; -99 = never. m = mean height, u = unevenness, wet = share under water (all within 11 cells). */
export function fits(k: StructureKind, b: Biome, m: Num, u: Num, wet: Num): Num {
  const l = LIKES[k as Kinds]?.[b]; if (!l || u > 13) return -99;
  if (k === 'wreck' || k === 'stilts') return wet < 0.2 || wet > 0.8 || m > SEA + 4 ? (k === 'stilts' && b === 'marsh' && m < SEA + 4 ? l - u * 0.4 : -99) : l - Math.abs(wet - 0.45) * 7 - u * 0.25;
  if (k === 'hotspring' || k === 'oasis') return m > SEA + 6 || m < SEA ? -99 : l - Math.abs(m - SEA - 2) * 0.8 - u * 0.35 - wet * 7;
  if (wet > 0.25) return -99; if (k === 'observatory') return m < SEA + 5 ? -99 : l + Math.min(4, m - SEA - 5) * 0.8 - 1 - u * 0.4;
  return l - u * (k === 'jungletemple' || k === 'crystalspire' || k === 'giantbones' ? 0.3 : 0.55) - wet * 14 - Math.max(0, m - SEA - 12);
}
const C = [1, 0, -1, 0], S = [0, 1, 0, -1];
/** The quarter turn whose front is easiest to walk up to; wet = turn the back to the water. */
export function drySide(w: World, x: Num, z: Num, r: Num, wet: boolean): Num {
  let best = 0, bc = 1e9; const m = w.genHeight(x, z);
  for (let k = 0; k < 4; k++) { let c = hash(x + k, z, w.seed + 873) * 2; for (let q = -6; q <= 6; q += 4) for (const d of [r - 1, r + 5]) { const f = w.genHeight(x + S[k] * d + C[k] * q, z + C[k] * d - S[k] * q), a = w.genHeight(x - S[k] * d + C[k] * q, z - C[k] * d - S[k] * q); c += wet ? Math.min(a, SEA + 2) - Math.min(f, SEA + 2) : Math.abs(f - m) + (f <= SEA ? 6 : 0); } if (c < bc) { bc = c; best = k; } }
  return best;
}

/* ---------- the ground ---------- */
/** Shaped ground inside r; outside, the land comes back slowly along a wandering line. */
export function placePad(w: World, s: Site): Pad {
  const k = s.s.kind as Kinds, r = s.s.r, y = s.y, blend = 15, loc = (dx: Num, dz: Num): [Num, Num] => [dx * C[s.rot] - dz * S[s.rot], dx * S[s.rot] + dz * C[s.rot]], n = (dx: Num, dz: Num, f: Num, q: Num) => w.noise((s.x + dx) * f, (s.z + dz) * f, q);
  const g = GROUND[k], inside = (dx: Num, dz: Num) => { const [u, v] = loc(dx, dz); return g?.h ? g.h(u, v, y, n(dx, dz, 0.21, 874), hash(s.x + dx, s.z + dz, 875)) : y; };
  return {
    r, blend, h: (dx, dz, nat, d) => { if (d <= 0) return inside(dx, dz); const q = r / Math.hypot(dx, dz), b = inside(dx * q, dz * q), e = Math.ceil(d * 0.8 + Math.max(0, n(dx, dz, 0.1, 872)) * 4); return clamp(nat, b - e, b + e); },
    top: g?.top ? (dx, dz, h) => { const [u, v] = loc(dx, dz); return g.top!(u, v, h - y, n(dx, dz, 0.17, 876), hash(s.x + dx, s.z + dz, 877), s.s.biome); } : undefined,
  };
}
interface Ground { /** n = slow noise, e = dice */ h?(u: Num, v: Num, y: Num, n: Num, e: Num): Num; top?(u: Num, v: Num, h: Num, n: Num, e: Num, b: Biome): Num }
const egg = (u: Num, v: Num, a: Num, b: Num) => Math.hypot(u / a, v / b);
const GROUND: Partial<Record<Kinds, Ground>> = {
  hotspring: {
    h: (u, v, y, n, e) => {
      const q = egg(u, v - 1.5, 5.2, 3.7) + n * 0.22; if (q < 1) return SEA - 1; if (q < 1.26) return SEA;
      if (v > -3) return y; const t = Math.min(7, (-2.5 - v) * 1.15) - Math.max(0, u > 0 ? (u - 3) * 1.8 : (-u - 4) * 0.8) - Math.max(0, Math.hypot(u, v) - 8) * 1.7; return y + Math.max(0, Math.floor(t + n * 1.2 + (e < 0.16 && t > 5 ? 1 : 0))); },
    top: (u, v, h, n, e, b) => { const q = Math.hypot(u, v); if (h < 0) return h === -1 ? (e < 0.5 ? B.marble : B.stone_brick) : B.marble; if (q > 9.5 + n * 4) return 0; if (v < -2 && h > 0) return b === 'ash' ? (e < 0.7 ? B.basalt : B.stone) : h > 4 && b === 'snow' ? B.snow : e < 0.24 ? B.slate : B.stone; return egg(u, v - 1.5, 5.2, 3.7) < 1.75 + n * 0.5 ? (e < 0.65 ? B.paver : B.stone_brick) : 0; },
  },
  oasis: {
    h: (u, v, y, n) => { const q = egg(u + 0.5, v + 1.5, 6.2, 4.4) + n * 0.34; return q < 0.5 ? SEA - 3 : q < 0.78 ? SEA - 2 : q < 1 ? SEA - 1 : q < 1.22 ? SEA : y; },
    top: (u, v, h, n, e) => { const q = egg(u + 0.5, v + 1.5, 6.2, 4.4) + n * 0.34; return h < -1 || q < 1.08 ? B.sand : q < 1.72 + n * 0.5 ? (e < 0.93 ? B.lush_turf : B.sand) : 0; },
  },
  stilts: {
    h: (u, v, y, n) => { const q = Math.hypot(u, v), bank = 6.5 + n * 2; if (v > bank) return v > bank + 2 ? y : SEA; if (q > 12.2) return SEA; return v > bank - 1.5 || q > 10.8 || n > 0.42 ? SEA - 1 : n < -0.2 ? SEA - 3 : SEA - 2; },
    top: (_u, _v, h, n, e, b) => (h < 0 ? (e < 0.3 + n * 0.4 ? B.mud : B.sand) : b === 'marsh' && e < 0.4 ? B.mud : 0),
  },
  wreck: {
    h: (u, v, y, n) => { const t = v + 1.5 + n * 2.4 + Math.sin(u * 0.33) * 0.8; return t > 2.4 ? y : t > 0.6 ? SEA : t > -1.6 ? SEA - 1 : t > -4.5 ? SEA - 2 : SEA - 3; },
    top: (u, v, h, n, e, b) => (Math.hypot(u, v) < 15 + n * 7 ? (b === 'ash' && h >= 0 ? (e < 0.8 ? B.ash_sand : B.sand) : B.sand) : 0),
  },
  crystalspire: { top: (u, v, _h, n, e) => { const q = Math.hypot(u, v) + n * 6; return q < 8.6 && e > (q - 5) * 0.2 ? (e < 0.2 ? B.marble : B.prism_rock) : 0; } },
  giantbones: { top: (u, v, _h, n, e, b) => { const q = egg(u, v, 9, 14) + n * 0.6; return q < 0.95 ? (b === 'ash' ? (e < 0.8 ? B.ash_sand : B.basalt) : e < 0.86 ? B.sand : B.path) : 0; } },
  fairyring: { top: (u, v, _h, n, e, b) => { const q = Math.hypot(u, v) + n * 4; return q < 8.4 && e > (q - 6.4) * 0.5 ? (b === 'blossom' ? B.petal_grass : B.myco_turf) : 0; } },
  jungletemple: { top: (u, v, _h, n, e) => (Math.hypot(u, v) + n * 9 < 14.5 && e < 0.7 ? B.lush_turf : 0) },
};

/* ---------- shared pieces ---------- */
const mix = (p: Stamp, a: Num, b: Num, k = 0.3) => (u: Num, h: Num, v: Num) => (p.wear(u, h, v) < k ? b : a);
/** Many props at once: type, u, h, v, turn */
const put = (p: Stamp, l: [PropType, Num, Num, Num, Num?][]) => { for (const [t, u, h, v, r] of l) p.p(t, u, h, v, r ?? 0); };
const sign = (p: Stamp, u: Num, h: Num, v: Num, r = 0) => { p.p('sign', u, h, v, r); p.spot('sign', u, h, v); };
const chest = (p: Stamp, u: Num, h: Num, v: Num, r = 0) => { p.p('chest', u, h, v, r); p.spot('chest', u, h, v); };
/** A stone lamp, three blocks tall. */
const lamp = (p: Stamp, u: Num, h: Num, v: Num, id: Num = B.slate) => { p.b(u, h, v, id); p.b(u, h + 1, v, B.amber_lamp); p.b(u, h + 2, v, id); };
/** Square roof in steps: every layer one cell smaller. */
function hip(p: Stamp, u0: Num, v0: Num, u1: Num, v1: Num, h: Num, roof: Num, band: Num, layers = 9) { for (let k = 0; k < layers && u0 + k <= u1 - k && v0 + k <= v1 - k; k++) for (let v = v0 + k; v <= v1 - k; v++) for (let u = u0 + k; u <= u1 - k; u++) if (u === u0 + k || u === u1 - k || v === v0 + k || v === v1 - k || k === layers - 1) p.b(u, h + k, v, k % 3 === 1 ? band : roof); }
/** Four walls with an open way in at the front (+v): du = where the door is. */
function box(p: Stamp, u0: Num, v0: Num, u1: Num, v1: Num, h: Num, tall: Num, wall: Num, post: Num, floor: Num, du: Num, win: Num = B.glass) {
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { p.b(u, h - 1, v, floor); const eu = u === u0 || u === u1, ev = v === v0 || v === v1; for (let k = 0; k < tall; k++) p.b(u, h + k, v, eu && ev ? post : eu || ev ? (v === v1 && u === du && k < 2 ? B.air : k === 1 && (eu ? v === (v0 + v1) >> 1 : v === v0 && u === (u0 + u1) >> 1) ? win : wall) : B.air); }
}
/** Steps, two wide, that wind once around a middle from the front to height top. */
function winding(p: Stamp, r0: Num, r1: Num, top: Num, id: Num, side: Num) {
  const R = Math.ceil(r1); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const q = Math.hypot(u, v); if (q <= r0 || q > r1) continue; let a = Math.atan2(u, v); if (a < 0) a += 6.283; const s = (a - 0.42) / 5.3; if (s < 0 || s > 1) continue; const h = Math.min(top, Math.floor(s * (top + 1))); p.b(u, h, v, id); if (h > 1) p.b(u, h - 1, v, side); for (let k = 1; k < 5; k++) p.b(u, h + k, v, B.air); }
}
/** 0 in front, growing towards +u, once around */
const turnOf = (u: Num, v: Num) => { const a = Math.atan2(u, v); return a < 0 ? a + 6.283 : a; };
/** A palm of blocks: a trunk that leans and six drooping fronds. */
function palm(p: Stamp, u: Num, v: Num, lean: [Num, Num], tall: Num) {
  let a = u, b = v; for (let h = 0; h < tall; h++) { p.b(a, h, b, B.palm_log); if (h === 2 || h === 4) { a += lean[0]; b += lean[1]; p.b(a, h, b, B.palm_log); } }
  p.b(a, tall, b, B.leaves); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.b(a + x, tall, b + z, B.leaves); p.b(a + x * 2, tall, b + z * 2, B.leaves); p.b(a + x * 3, tall - 1, b + z * 3, B.leaves); } p.b(a, tall + 1, b, B.hedge);
  p.b(a + 1, tall - 1, b, B.roof_amber); p.b(a, tall - 1, b - 1, B.roof_amber); // dates
}

/* ---------- the places ---------- */
/** A warm pool under a rocky shoulder, with two little basins higher up and a changing hut. */
function hotspring(p: Stamp) {
  const cold = p.site.s.biome === 'snow', top = SEA - 1 - p.y;
  for (const [u, h, v] of [[-4, 2, -5], [1, 4, -6]] as P3[]) { p.fill(u - 2, 0, v - 2, u + 2, h - 1, v + 2, mix(p, B.stone, B.slate, 0.25)); p.fill(u - 2, h, v - 2, u + 2, h, v + 2, (a, _h, b) => (Math.abs(a - u) === 2 || Math.abs(b - v) === 2 ? (b - v === 2 && a === u ? B.plaster_sky : B.marble) : B.plaster_sky)); p.fill(u - 1, h + 1, v - 1, u + 1, h + 4, v + 1, B.air); p.p('pool', u, h + 1, v); for (let k = h; k >= 0; k--) p.b(u, k, v + 3, B.plaster_sky); p.spot('steam', u, h + 1, v); }
  p.fill(-7, 0, -8, -7, 0, -4, B.stone); p.fill(-7, 0, -8, -2, 1, -8, B.stone); // no dead corners behind the basins
  // changing hut on the right
  box(p, 5, -4, 9, 0, 0, 3, B.bamboo_wall, B.timber, B.plank, 7); hip(p, 4, -5, 10, 1, 3, B.roof_teal, cold ? B.snow : B.wool); p.p('finial', 7, 7, -2);
  put(p, [['shelf', 6, 0, -3], ['stool', 8, 0, -1], ['rug', 7, 0, -2], ['lantern', 8, 0, -3], ['crate', 6, 0, -1], ['windchime', 5, 0, 2], ['bench', -7, 0, 0, 1], ['bench', -7, 0, 3, 1], ['flowerpot', -7, 0, 1], ['barrel', 9, 0, 2], ['lantern', 7, 0, 5]]);
  p.fill(7, -1, 1, 7, -1, 3, B.plank); for (const [u, v] of [[-5, 6], [5, 6], [-7, -2]]) lamp(p, u, 0, v);
  p.fill(-1, -1, 6, 1, -1, 9, B.paver); p.fill(-1, top, 5, 1, top, 5, B.marble); sign(p, 3, 0, 8);
  p.b(-3, top, 2, B.marble); p.b(3, top, 0, B.marble); p.p('stool', 3, top + 1, 0); // seats under the water line
  p.spot('soak', 0, top, 2); for (const [u, v] of [[-2, 1], [2, 3], [0, 0]]) p.spot('steam', u, 0, v); p.spot('npc', -4, 0, 7);
}

function oasis(p: Stamp) {
  const w = SEA - 1 - p.y;
  palm(p, -9, -4, [1, 0], 7); palm(p, -6, 6, [-1, 0], 6); palm(p, 8, -5, [1, 0], 8); palm(p, 1, -9, [0, -1], 6);
  // a sail of striped cloth on four posts
  for (const u of [3, 8]) for (const v of [5, 9]) p.fill(u, 0, v, u, 2, v, B.timber); for (let v = 4; v <= 10; v++) for (let u = 2; u <= 9; u++) { const e = u === 2 || u === 9 || v === 4 || v === 10, m = u > 3 && u < 8 && v > 5 && v < 9; p.b(u, e ? 2 : m ? 4 : 3, v, v & 1 ? B.wool : B.roof_teal); } for (let u = 3; u <= 8; u++) { p.b(u, 2, 4, B.air); p.b(u, 2, 10, B.air); }
  p.fill(3, -1, 5, 8, -1, 9, B.paver); put(p, [['rug', 5, 0, 7], ['roundtable', 6, 0, 7], ['stool', 7, 0, 7], ['stool', 6, 0, 8], ['barrel', 8, 0, 6], ['barrel', 8, 0, 8], ['lantern', 3, 0, 8], ['flowerpot', 7, 0, 5]]); chest(p, 4, 0, 6, 1);
  // stepping out over the water to drink
  p.fill(-1, -1, 3, 0, -1, 11, B.paver); p.fill(-1, w - 2, 0, 0, w - 1, 3, B.stone_brick); p.fill(-1, w, 0, 0, w, 3, B.marble); p.p('statue', -2, 0, 4); p.p('barrel', 1, 0, 4); p.spot('drink', -0.5, w + 1, 0.5);
  for (const [t, u, v] of [['lily', -4, -2], ['lily', 3, -3], ['lily', -3, 0]] as [PropType, Num, Num][]) p.p(t, u, WATER_Y - p.y, v);
  for (let k = 0; k < 26; k++) { const a = p.rnd() * 6.283, q = 1.35 + p.rnd() * 0.45, u = Math.round(Math.cos(a) * 6.4 * q - 0.5), v = Math.round(Math.sin(a) * 4.6 * q - 1.5); if (Math.hypot(u, v) > 11 || (Math.abs(u + 0.5) < 2 && v > 0) || (u > 1 && v > 3) || p.land(u, v) !== 0) continue; p.p((['tallgrass', 'flower', 'tuft', 'lanternflower', 'bush'] as PropType[])[k % 5], u, 0, v); }
  for (const [u, v] of [[-3, 10], [2, 12]]) p.p('lantern', u, p.land(u, v), v); sign(p, -3, 0, 7); p.spot('npc', 5, 0, 5); p.spot('npc', 3, 0, 7); p.spot('trade', 6, 0, 6);
}

/** Eight stones for eight faces of the moon, and the ninth face standing at the end, ten blocks tall. */
function moonshrine(p: Stamp) {
  for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const q = Math.hypot(u, v); if (q <= 3.4) p.b(u, -1, v, q > 2.5 ? B.slate : B.paver); else if (q > 7.6 && q <= 8.3 && p.wear(u, 0, v) < 0.7) p.b(u, -1, v, B.stone_brick); }
  for (let k = 1; k < 8; k++) { // the faces, laid in the ground: k eighths of a month
    const a = k / 8 * 6.283 + Math.PI, u = Math.round(Math.sin(a) * 6), v = Math.round(Math.cos(a) * 6); if (k === 4) { p.fill(-1, -1, 3, 1, -1, 9, B.paver); continue; }
    for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const lit = k < 4 ? c > 1 - k : c < 7 - k; p.b(u + c, -1, v + b, lit ? B.marble : B.obsidian); } p.p('lantern', Math.round(u * 1.36), 0, Math.round(v * 1.36));
  }
  // the standing crescent
  p.fill(-4, 0, -8, 4, 0, -4, mix(p, B.stone_brick, B.mossy_brick, 0.2)); p.fill(-3, 1, -7, 3, 1, -5, B.slate); p.fill(-1, 0, -3, 1, 0, -3, B.marble);
  for (let h = 1; h <= 13; h++) for (let u = -6; u <= 6; u++) { const o = Math.hypot(u, h - 7), i = Math.hypot(u - 1.9, h - 8.3); if (o <= 6 && i > 4.4) { p.b(u, h, -6, i < 5.3 ? B.gold : B.marble); if (i > 5.1 && o < 5.6) p.b(u, h, -7, B.marble); } }
  p.b(2, 9, -6, B.amber_lamp); p.b(2, 10, -6, B.gold); p.b(2, 8, -6, B.gold); p.b(1, 9, -6, B.gold); p.b(3, 9, -6, B.gold); // the star it keeps
  p.fill(-1, 0, -2, 1, 0, 0, B.slate); p.p('altar', 0, 1, -1); p.b(0, 0, 1, B.marble); p.p('lanternflower', -4, 1, -4); p.p('lanternflower', 4, 1, -4); p.p('lanternflower', -4, 1, -7); p.p('lanternflower', 4, 1, -7);
  put(p, [['bench', -2, 0, 3, 2], ['bench', 2, 0, 3, 2], ['lantern', -1, 1, -4], ['lantern', 1, 1, -4]]); sign(p, 2, 0, 8); p.spot('offer', 0, 0, 2); p.spot('npc', -3, 0, 0);
}

/** A stone toad, big as a barn. The way in is the mouth, the way out is polite. */
function jungletemple(p: Stamp) {
  const skin = (u: Num, h: Num, v: Num) => { const q = p.wear(u, h, v); return q < 0.13 ? B.stone_brick : q < 0.36 && h > 2 ? B.hedge : v > 3 && h < 3 ? B.plaster_sage : B.mossy_brick; };
  const body = (h: Num): [Num, Num, Num] => (h < 1 ? [6, -11, 3] : h < 4 ? [7, -12, 4] : h < 5 ? [6, -11, 4] : h < 6 ? [5, -10, 3] : [3, -9, 0]); // half width, back, front
  for (let h = 0; h <= 6; h++) { const [w, a, b] = body(h); p.fill(-w, h, a, w, h, b, (u, _h, v) => (w - Math.abs(u) + v - a < (h < 4 ? 3 : 4) || w - Math.abs(u) + b - v < (h < 5 ? 1 : 2) ? -1 : skin(u, h, v))); }
  for (const s of [-1, 1]) { // legs, toes and eyes
    p.fill(s > 0 ? 7 : -9, 0, -11, s > 0 ? 9 : -7, 3, -6, skin); p.fill(s > 0 ? 7 : -8, 4, -10, s > 0 ? 8 : -7, 4, -7, skin); p.fill(s > 0 ? 8 : -10, 0, -5, s > 0 ? 10 : -8, 0, -4, skin); for (const t of [8, 10]) p.b(s * t, 0, -3, B.slate);
    p.fill(s > 0 ? 6 : -8, 0, 2, s > 0 ? 8 : -6, 1, 5, skin); for (const t of [6, 8]) { p.b(s * t, 0, 6, skin(t, 0, 6)); p.b(s * t, 0, 7, B.slate); }
    p.fill(s > 0 ? 3 : -5, 5, 1, s > 0 ? 5 : -3, 7, 4, skin); p.fill(s > 0 ? 3 : -5, 6, 5, s > 0 ? 5 : -3, 7, 5, B.gold); p.fill(s * 4, 6, 5, s * 4, 7, 5, B.obsidian); p.fill(s > 0 ? 3 : -5, 8, 2, s > 0 ? 5 : -3, 8, 4, B.mossy_brick); // heavy lids
  }
  for (let v = -11; v <= 0; v += 2) { const h = v > -10 ? 6 : 5; for (const u of [-2, 0, 2]) if (p.wear(u, 9, v) < 0.75) p.b(u, h + 1, v, u ? B.mossy_brick : B.roof_amber); } // warts, and a proud stripe
  // lips, mouth, hall
  p.fill(-6, 3, 5, 6, 3, 5, B.plaster_cream); for (const s of [-1, 1]) p.b(s * 7, 3, 4, B.plaster_cream); p.fill(-4, 0, -5, 4, 3, 2, B.air); p.fill(-3, 0, 3, 3, 2, 5, B.air); for (const u of [-2, 0, 2]) p.b(u, 3, 5, B.marble); for (const s of [-1, 1]) p.b(s * 4, 2, 5, B.stone_brick);
  p.fill(-4, -1, -5, 4, -1, 2, (u, _h, v) => ((u + v) & 1 ? B.slate : B.stone_brick)); for (let v = -4; v <= 13; v++) for (let u = -1; u <= 1; u++) if (v < 12 || !u) p.b(u + (v > 9 ? 1 : v > 7 ? (u < 1 ? 0 : 1) : 0), -1, v, v > 10 ? B.plaster_rose : B.roof_red); // the tongue
  // the belly behind the golden door
  p.fill(-4, 0, -6, 4, 3, -6, B.stone_brick); p.fill(-3, 0, -10, 3, 3, -7, B.air); p.fill(-3, -1, -10, 3, -1, -7, B.marble); p.fill(-1, 0, -6, 1, 2, -6, (u, h) => (u === 0 && h === 1 ? B.amber_lamp : B.gold)); for (let h = 0; h < 3; h++) for (let u = -1; u <= 1; u++) p.spot('gate', u, h, -6);
  p.fill(-1, 0, -10, 1, 0, -9, B.gold); chest(p, 0, 1, -9); p.spot('relic', 0, 1, -9); p.fill(-3, 0, -10, -3, 2, -10, B.amber_lamp); p.fill(3, 0, -10, 3, 2, -10, B.amber_lamp); p.p('crystal', -2, 0, -10); p.p('crystal', 2, 0, -10);
  for (const [u, v] of [[-4, -4], [4, -4], [-5, 9], [5, 9]]) { p.b(u, 0, v, B.slate); p.spot('brazier', u, 1, v); } for (const [u, v] of [[-5, 9], [5, 9]]) p.fill(u - 1, -1, v - 1, u + 1, -1, v + 1, B.stone_brick); // the flame goes on the bowl
  put(p, [['bones', 3, 0, 1], ['glowshroom', -4, 0, 0], ['glowshroom', 4, 0, -1], ['mushroom', -7, 0, 9], ['bush', 9, 0, 1], ['tallgrass', -9, 0, 0], ['bush', -10, 0, -8], ['tallgrass', 8, 0, 9], ['lantern', -3, 0, 10], ['glowshroom', 7, 0, -13]]); sign(p, 3, 0, 11);
  for (const [u, v] of [[-7, -2], [7, -8], [-5, -11], [6, 1]]) for (let k = 0; k < 2 + p.int(0, 2); k++) p.b(u + Math.sign(u) * (k > 1 ? 1 : 0), 4 - k, v, B.leaves); // creepers
  p.spot('door', 0, 0, 5); for (const [u, v] of [[2, -2], [-2, -2], [8, 6]]) p.spot('enemy', u, 0, v); p.spot('npc', -3, 0, 12);
}

/** Four houses on legs above a lagoon, one boardwalk, too many nets. */
function stilts(p: Stamp) {
  const D = 1, F = D + 1, deep = -5; // the deck block and the height people walk at
  const deck = (u0: Num, v0: Num, u1: Num, v1: Num) => { p.fill(u0, D, v0, u1, D, v1, (u, _h, v) => (u === u0 || u === u1 || v === v0 || v === v1 ? B.timber : B.plank)); for (const u of [u0, u1]) for (const v of [v0, v1]) p.fill(u, deep, v, u, D, v, B.log); };
  deck(-1, -7, 1, 7); deck(-8, -1, 8, 1); for (const v of [-3, 3]) for (const u of [-1, 1]) p.fill(u, deep, v, u, D, v, B.log); p.fill(-1, D, -7, 1, D, 7, B.plank); p.fill(-8, D, -1, 8, D, 1, B.plank); p.fill(-1, 0, 8, 1, 0, 9, B.plank); p.fill(-1, -1, 10, 1, -1, 12, B.path);
  const hut = (u: Num, v: Num, rot: Num, roof: Num, band: Num, tall: Num) => p.at(u, v, rot, () => { deck(-3, -3, 3, 3); box(p, -2, -3, 2, 1, F, tall, B.bamboo_wall, B.log, B.plank, 0); hip(p, -3, -4, 3, 2, F + tall, roof, band); p.p('finial', 0, F + tall + 4, -1); p.p('niche', 1, F, 2); p.spot('door', 0, F, 1); p.spot('home', 0, F, -1); });
  hut(-9, 0, 1, B.thatch, B.roof_teal, 3); p.at(-9, 0, 1, () => { put(p, [['bed', 1, F, -2], ['shelf', -1, F, -2], ['lantern', 0, F, -2], ['barrel', 2, F, 3], ['stool', -2, F, 3]]); });
  hut(9, 0, 3, B.roof_amber, B.thatch, 3); p.at(9, 0, 3, () => { put(p, [['table', -1, F, -2], ['lantern', 1, F, -2], ['potrack', 0, F, -2], ['silk_net', 2, F, 3], ['crate', -2, F, 3]]); });
  // the trading house at the end, open to the front
  p.at(0, -9, 0, () => {
    deck(-4, -3, 4, 3); for (const u of [-3, 3]) for (const v of [-2, 1]) p.fill(u, F, v, u, F + 2, v, B.log); p.fill(-3, F, -2, 3, F + 2, -2, (u, h) => (h === F + 1 && u % 2 === 0 ? B.glass : Math.abs(u) === 3 ? B.log : B.bamboo_wall)); for (const u of [-3, 3]) p.fill(u, F, -1, u, F, 0, B.bamboo_wall); hip(p, -4, -3, 4, 2, F + 3, B.roof_teal, B.thatch); p.p('finial', 0, F + 6, -1);
    for (const u of [-2, -1, 1, 2]) p.b(u, F, 0, u % 2 ? B.timber : B.plank); put(p, [['crate', -2, F + 1, 0], ['flowerpot', 2, F + 1, 0], ['barrel', 2, F, -1], ['potrack', -2, F, -1], ['lantern', 1, F + 1, 0], ['banner', -4, F, 2], ['banner', 4, F, 2]]); p.spot('npc', 0, F, -1); p.spot('trade', 0, F, 2);
  });
  // a look-out nest at the front corner
  p.at(-6, 6, 0, () => { p.fill(0, deep, 0, 0, 5, 0, B.log); p.fill(-1, 6, -1, 1, 6, 1, B.plank); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.b(a, 7, b, B.timber); p.p('lantern', 0, 7, 0); p.b(0, 5, 0, B.timber); });
  // two flat boats, nets and lights
  const w = SEA - 1 - p.y; for (const [u, v, r] of [[4, 5, 0], [-5, -6, 1]] as P3[]) p.at(u, v, r, () => { p.fill(-1, w, -2, 1, w, 2, B.timber); for (let q = -2; q <= 2; q++) for (const s of [-1, 1]) p.b(s, w + 1, q, q === 0 ? B.roof_red : B.plank); p.b(0, w + 1, -2, B.plank); p.b(0, w + 1, 2, B.plank); p.b(0, w, 3, B.timber); p.p('crate', 0, w + 1, -1); });
  put(p, [['lamppost', 2, 0, 9], ['lamppost', -2, 0, 9], ['fence', -1, F, -4, 1], ['fence', 1, F, -4, 1], ['fence', -1, F, 4, 1], ['fence', 1, F, 4, 1], ['fence', 1, F, 5, 1], ['silk_net', 4, 0, 10], ['barrel', 5, 0, 9], ['bench', -4, 0, 10, 2], ['fence', -1, F, 5, 1], ['lantern', -3, F, -1], ['lantern', 3, F, 1]]);
  for (let k = 0; k < 30; k++) { const a = p.rnd() * 6.283, q = 4 + p.rnd() * 7.5, u = Math.round(Math.cos(a) * q), v = Math.round(Math.sin(a) * q), l = p.land(u, v); if (l < -3 || l > -1 || Math.abs(u) < 3 || Math.abs(v) < 3) continue; p.p(k % 3 ? 'lily' : 'reeds', u, k % 3 ? WATER_Y - p.y : l, v); }
  sign(p, 3, 0, 10); chest(p, -8, F, -1, 1); p.clear(0, 9); p.clear(0, 10); p.spot('npc', 2, F, -1); p.spot('npc', -2, F, 1);
}

/** A tower for looking up: a study below, a turning dome above, stairs around the outside. */
function observatory(p: Stamp) {
  const T = 8, oct = (u: Num, v: Num) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72), wall = (u: Num, h: Num, v: Num) => (h === 0 ? B.slate : h === 4 ? B.slate : p.wear(u, h, v) < 0.14 ? B.stone_brick : B.plaster_sky);
  for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const q = Math.hypot(u, v); if (q > 6.6 && q <= 7.8 && p.wear(u, 0, v) < 0.8) p.b(u, -1, v, (Math.floor(turnOf(u, v) * 3.82) & 1) ? B.marble : B.slate); else if (q <= 6.6) p.b(u, -1, v, B.paver); } // twelve hours, light and dark
  for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const q = oct(u, v); if (q > 4) continue; const e = q > 3; for (let h = 0; h < T; h++) p.b(u, h, v, e ? ((h === 2 || h === 6) && (!u || !v) ? B.stained_glass : wall(u, h, v)) : B.air); if (!e) p.b(u, -1, v, (u + v) & 1 ? B.plank : B.timber); }
  winding(p, 4.3, 6.4, T, B.stone_brick, B.slate);
  for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const q = Math.hypot(u, v), a = turnOf(u, v); if (oct(u, v) <= 4) p.b(u, T, v, B.paver); else if (q <= 6.4 && (a < 2.5 || a > 5.7)) { p.b(u, T, v, q > 5.6 ? B.slate : B.plank); if (q > 5.6 && a < 2.5) p.p('fence', u, T + 1, v, Math.abs(u) > Math.abs(v) ? 1 : 0); } }
  p.fill(-1, 0, 3, 1, 1, 4, (u) => (u ? B.timber : B.air)); p.fill(-1, 2, 4, 1, 2, 4, B.timber); p.b(0, 2, 3, B.air); p.fill(0, -1, 5, 0, -1, 9, B.paver); for (const u of [-6, 6]) p.fill(u > 0 ? 5 : u, 0, 3, u > 0 ? 5 : u, 0, 3, B.air);
  // the dome, split open at the front
  const R = [4, 4, 4, 3.6, 2.8, 1.5], shut = (u: Num, v: Num) => Math.abs(u) <= 1 && v > 0; for (let k = 0; k < 6; k++) for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const q = oct(u, v), n = R[k + 1] ?? 0; if (q > R[k] || shut(u, v)) continue; const e = k < 3 ? q > 3 : q > n - 0.9 || k === 5; p.b(u, T + 1 + k, v, e ? (k === 0 ? B.slate : k === 2 ? B.gold : Math.abs(u) === 2 && v > 0 ? B.gold : (u + v * 2 + k * 3) % 7 === 0 ? B.marble : k < 2 ? B.plaster_sky : B.roof_blue) : B.air); }
  // the telescope
  p.b(0, T + 1, -1, B.slate); p.b(0, T + 2, -1, B.gold); const tube: P3[] = [[0, 2, -1], [0, 3, 0], [0, 4, 1], [0, 4, 2], [0, 5, 3], [0, 5, 4], [0, 6, 5]]; tube.forEach(([u, h, v], i) => { p.b(u, T + h, v, i % 3 === 2 ? B.gold : B.slate); if (i > 3) for (const s of [-1, 1]) p.b(s, T + h, v, i === 6 ? B.gold : B.slate); if (i > 3) p.b(u, T + h + 1, v, i === 6 ? B.gold : B.slate); }); p.b(0, T + 6, 6, B.glass); p.b(0, T + 7, 6, B.glass);
  put(p, [['bed', -2, 0, -2], ['table', 2, 0, -1, 3], ['shelf', 0, 0, -3], ['shelf', 1, 0, -3], ['lantern', -1, 0, -3], ['roundtable', -2, 0, 1], ['stool', -1, 0, 1], ['rug', 0, 0, 0], ['crate', 2, 0, 1], ['easel', 2, T + 1, -2, 3], ['lantern', -2, T + 1, -2], ['stool', -1, T + 1, -2]]);
  put(p, [['lamppost', -3, 0, 7], ['lamppost', 3, 0, 7], ['bench', 4, T + 1, -3, 3]]); chest(p, 2, T + 1, 1, 3); sign(p, 2, 0, 8); p.spot('gaze', 1, T + 1, -1); p.spot('door', 0, 0, 4); p.spot('npc', 0, 0, 1); p.spot('npc', 1, 0, 6);
}

/** Nine giant caps in a ring. The gap at the front is for guests. */
function fairyring(p: Stamp) {
  for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const q = Math.hypot(u, v), arm = (Math.atan2(v, u) / 6.283 + 1 + q * 0.09) * 3 % 1; if (q > 4.5) continue; if (q < 1.3) p.b(u, -1, v, q < 0.5 ? B.amber_lamp : B.marble); else if (arm < 0.22) p.b(u, -1, v, B.marble); else if (q > 3.6 && p.wear(u, 0, v) < 0.45) p.p(p.wear(u, 1, v) < 0.5 ? 'lanternflower' : 'glowshroom', u, 0, v); }
  const caps = [B.shroom_block, B.roof_plum, B.shroom_block, B.roof_amber]; for (let k = 0; k < 9; k++) {
    const a = 0.62 + k / 8 * 5.04, u = Math.round(Math.sin(a) * 6.4), v = Math.round(Math.cos(a) * 6.4), big = k % 3 === 0, t = big ? 4 + p.int(0, 1) : k % 3 === 1 ? 2 : 3, r = big ? 2 : 1, id = caps[k & 3];
    p.fill(u, 0, v, u, t, v, B.shroom_stem); if (big) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.b(u + x, 0, v + z, B.shroom_stem);
    for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { const c = Math.abs(x) === r && Math.abs(z) === r; if (!(c && big)) p.b(u + x, t, v + z, big && (Math.abs(x) === r || Math.abs(z) === r) ? id : B.shroom_stem); if (Math.abs(x) < r + (big ? 0 : 1) && Math.abs(z) < r + (big ? 0 : 1) && !(c && !big)) p.b(u + x, t + 1, v + z, (x * 3 + z * 5 + k) % 4 === 0 ? B.wool : id); }
    if (!big) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (x || z) p.b(u + x, t, v + z, id); if (big) p.b(u, t + 2, v, id);
    if (k === 3 || k === 6) { const s = Math.abs(u) > Math.abs(v) ? 1 : 0; p.b(u - (s ? Math.sign(u) : 0), 1, v - (s ? 0 : Math.sign(v)), B.amber_lamp); } // somebody is at home
  }
  for (const [u, v] of [[-2, 7], [2, 7]]) p.p('lanternflower', u, 0, v); p.fill(0, -1, 4, 0, -1, 9, B.marble); p.p('stool', 1, 0, -2); p.p('stool', -2, 0, 1, 1); p.p('roundtable', -2, 0, -2); for (const [u, v] of [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]]) p.clear(u, v);
  sign(p, 3, 0, 8); p.spot('ring', 0, 0, 0); p.spot('npc', 1, 0, 2);
}

/** Lightning that stood still. Hollow at the foot, with four ways in. */
function crystalspire(p: Stamp) {
  const gem = (u: Num, h: Num, v: Num) => { const q = p.wear(u, h, v); return q < 0.035 && h > 2 ? B.amber_lamp : q < 0.16 && h < 5 ? B.prism_rock : B.crystal_block; };
  const shaft = (u: Num, v: Num, w: Num, tall: Num, lu: Num, lv: Num) => { for (let h = -1; h < tall; h++) { const t = h / tall, r = Math.max(0, w * (1 - Math.max(0, t - 0.45) * 1.8)), cu = u + lu * h, cv = v + lv * h; for (let b = Math.ceil(cv - r); b <= Math.floor(cv + r + 0.01); b++) for (let a = Math.ceil(cu - r); a <= Math.floor(cu + r + 0.01); a++) p.b(a, h, b, gem(a, h, b)); } };
  for (const [u, v, w, t, a, b] of [[5, -4, 1.2, 11, 0.24, -0.1], [-5, -5, 1.4, 13, -0.2, -0.12], [-6, 2, 0.8, 7, -0.25, 0.1], [6, 3, 1, 9, 0.22, 0.12], [1, -7, 1, 10, 0.05, -0.2], [4, 7, 0.6, 4, 0.2, 0.25], [-4, 6, 0.6, 5, -0.2, 0.2]]) shaft(u, v, w, t, a, b);
  const at = (h: Num): [Num, Num, Num] => [Math.floor(h * 0.13), h < 5 ? 3 : h < 11 ? 2 : h < 17 ? 1 : 0, 0]; // lean, half width
  for (let h = 0; h < 20; h++) { const [l, r] = at(h); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const m = Math.max(Math.abs(u), Math.abs(v)), corner = Math.abs(u) === r && Math.abs(v) === r && r > 1; if (corner && h % 4 !== 3) continue; if (m < r) { p.b(u + l, h, v - (l >> 1), h === 9 ? B.amber_lamp : B.air); continue; } p.b(u + l, h, v - (l >> 1), gem(u, h, v)); } }
  for (const [u, v] of [[0, 3], [0, -3], [3, 0], [-3, 0]]) { p.fill(u ? u : -1, 0, v ? v : -1, u ? u : 1, 1, v ? v : 1, B.air); p.b(u, 2, v, B.air); p.b(u, 3, v, B.amber_lamp); } // pointed arches
  for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const q = Math.abs(u) + Math.abs(v); p.b(u, -1, v, q === 3 ? B.gold : q < 2 ? B.amber_lamp : q === 2 ? B.marble : B.prism_rock); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) p.p('crystal', s * 2, 0, t * 2); for (const [u, v] of [[5, 1], [-5, -1], [2, 6], [-3, -7], [8, -1], [-8, 0], [5, -7]]) p.p('crystal', u, 0, v); p.fill(0, -1, 5, 0, -1, 9, B.marble); put(p, [['crystal_lamp', -2, 0, 8], ['crystal_lamp', 2, 0, 8], ['bench', -5, 0, 5, 1]]);
  chest(p, -2, 0, -6); sign(p, 3, 0, 9); p.spot('charge', 0, 0, 0); p.spot('npc', 1, 0, 6); p.spot('enemy', 7, 0, 0);
}

/** Two houses on wheels, a counter, a pot of soup and room for the beasts. */
function caravan(p: Stamp) {
  for (let v = -5; v <= 6; v++) for (let u = -5; u <= 5; u++) if (Math.hypot(u, v) < 5.2 && p.wear(u, 0, v) < 0.72) p.b(u, -1, v, B.path);
  const wagon = (u: Num, v: Num, rot: Num, roof: Num, band: Num, wall: Num) => p.at(u, v, rot, () => {
    for (const s of [-1, 1]) for (const q of [-3, 2]) { p.fill(s * 3, 0, q, s * 3, 1, q + 1, B.timber); p.b(s * 3, 0, q, B.gold); p.b(s * 3, 1, q + 1, B.gold); p.b(s * 2, 0, q, B.log); } // square wheels: slow, but they never roll away
    p.fill(-2, 1, -3, 2, 1, 3, B.plank); p.fill(-2, 0, 4, 2, 0, 4, B.timber); for (let q = -3; q <= 3; q++) for (const s of [-1, 1]) { p.b(s * 2, 2, q, wall); p.b(s * 2, 3, q, Math.abs(q) === 1 ? B.glass : wall); } p.fill(-2, 2, -3, 2, 4, -3, wall); p.b(0, 3, -3, B.stained_glass); p.fill(-1, 2, -2, 1, 3, 3, B.air); for (const s of [-1, 1]) p.fill(s * 2, 2, 3, s * 2, 3, 3, B.timber);
    for (let q = -4; q <= 4; q++) { const k = q & 1 ? band : roof; for (const s of [-1, 1]) { p.b(s * 3, 4, q, k); p.b(s * 2, 4, q, k); p.b(s * 1, 5, q, k); } p.b(0, 5, q, k); if (Math.abs(q) < 4) p.b(0, 6, q, k); } p.p('niche', 2, 0, 5);
  });
  wagon(-6, -3, 1, B.roof_plum, B.wool, B.plaster_rose); p.at(-6, -3, 1, () => { put(p, [['bed', -1, 2, -2], ['shelf', 1, 2, -2], ['rug', 0, 2, 0], ['lantern', 1, 2, 0], ['barrel', -1, 2, 1]]); p.spot('home', 0, 2, 0); });
  wagon(6, -4, 3, B.roof_teal, B.wool, B.plaster_cream); p.at(6, -4, 3, () => { put(p, [['crate', -1, 2, -2], ['lantern', 0, 2, -2], ['barrel', 1, 2, -2], ['crate', 1, 2, 0], ['potrack', -1, 2, 0]]); chest(p, 1, 2, 1, 3); });
  // the counter, under its own striped cloth
  p.at(0, -6, 0, () => { p.fill(-2, 0, 1, 2, 0, 1, (u) => (u & 1 ? B.timber : B.plank)); for (const u of [-3, 3]) { p.fill(u, 0, 1, u, 2, 1, B.timber); p.fill(u, 0, -2, u, 3, -2, B.timber); } for (let v = -3; v <= 2; v++) for (let u = -3; u <= 3; u++) p.b(u, v > 0 ? 3 : 4, v, u & 1 ? B.roof_amber : B.wool); p.fill(-3, 0, -2, 3, 1, -2, (u) => (u & 1 ? B.roof_amber : B.wool)); put(p, [['crate', -2, 1, 1], ['barrel', -1, 1, 1], ['lantern', 1, 1, 1], ['flowerpot', 2, 1, 1], ['crate', 2, 0, -1], ['barrel', -2, 0, -1], ['rug', 0, 0, 3]]); p.spot('npc', 0, 0, 0); p.spot('trade', 0, 0, 2); });
  put(p, [['campfire', 0, 0, 2], ['bench', 0, 0, 5, 2], ['stool', -2, 0, 3, 1], ['stool', 2, 0, 3, 3], ['haystack', 7, 0, 3], ['haystack', 7, 0, 5], ['trough', 5, 0, 7, 0], ['banner', -4, 0, 8], ['banner', 3, 0, 9], ['crate', -7, 0, 3], ['barrel', -8, 0, 3], ['windchime', -7, 0, 5]]); for (let u = 4; u <= 8; u++) p.p('fence', u, 0, 8, 0); for (let v = 4; v <= 7; v++) p.p('fence', 8, 0, v, 1);
  const posts: [Num, Num][] = [[-4, 2], [4, 2], [3, -4], [-3, -4]]; posts.forEach(([u, v], i) => { const n = posts[(i + 1) % 4]; p.p('stringpost', u, 0, v, 0, [[p.X(n[0], n[1]) - p.X(u, v), 0, p.Z(n[0], n[1]) - p.Z(u, v)]]); });
  sign(p, 1, 0, 9); p.spot('npc', -3, 0, 4); p.spot('npc', 5, 0, 5); p.spot('beast', 6, 0, 6);
}

/** A house among the leaves, with a bridge to the neighbour's tree. */
function treehouse(p: Stamp) {
  const T = 7, F = T + 1, puff = (u: Num, h: Num, v: Num, r: Num, t: Num) => { for (let k = 0; k < t; k++) { const q = k === 0 || k === t - 1 ? r - 1 : r; for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (!(Math.abs(a) === q && Math.abs(b) === q) && p.wear(u + a, h + k, v + b) < 0.94) p.b(u + a, h + k, v + b, p.wear(u + a, h + k, v + b) < 0.16 ? B.hedge : B.leaves); } };
  // crowns first: everything else is carved out of them
  puff(0, 16, 1, 3, 3); puff(5, 14, -1, 2, 3); puff(-5, 15, 1, 3, 3); puff(1, 19, 0, 2, 2); puff(0, 15, -4, 2, 2); puff(9, 14, 4, 3, 3); puff(9, 17, 4, 2, 1);
  winding(p, 1.6, 3.7, T, B.plank, B.timber);
  for (let v = -9; v <= 4; v++) for (let u = -5; u <= 5; u++) { const q = Math.hypot(u, v), a = turnOf(u, v); if (q <= 3.7 && a > 3.05 && a < 5.75) continue; if (Math.abs(u) === 5 && (v === 4 || v === -9)) continue; const e = Math.abs(u) === 5 || v === 4 || v === -9; p.b(u, T, v, e ? B.timber : B.plank); if (e && !(u === 5 && v > 0 && v < 4) && !(v < -4)) p.p('fence', u, F, v, Math.abs(u) === 5 ? 1 : 0); }
  for (let v = -3; v <= 1; v++) p.p('fence', -4, F, v, 1);
  p.fill(-1, 0, -1, 1, 16, 1, B.log); for (const [u, v] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2]]) p.b(u, v === 2 && !u ? -1 : 0, v, B.log); for (const [a, h, b] of [[2, 13, 0], [3, 14, 0], [4, 14, -1], [-2, 14, 0], [-3, 15, 0], [-4, 15, 0], [0, 14, -2], [0, 15, -3]] as P3[]) p.b(a, h, b, B.log);
  for (const u of [-4, 4]) for (const v of [-8, 3]) p.fill(u, 0, v, u, T, v, B.log);
  // the house
  box(p, -4, -9, 4, -5, F, 3, B.plaster_sage, B.log, B.plank, 2); for (const u of [-2, 0]) p.b(u, F + 1, -5, B.glass); hip(p, -5, -10, 5, -4, F + 3, B.thatch, B.roof_red); p.p('finial', 0, F + 7, -7);
  put(p, [['bed', -3, F, -8], ['shelf', -1, F, -8], ['lantern', 0, F, -8], ['table', 2, F, -8], ['stool', 2, F, -7], ['rug', 1, F, -6], ['planter', -3, F, -6], ['niche', 3, F, -4], ['flowerpot', -1, F, -4], ['windchime', -3, F, -4], ['lantern', 4, F, 3]]); chest(p, 3, F, -8);
  // bridge and look-out
  p.fill(6, T, 1, 6, T, 3, B.plank); p.fill(7, T, 0, 11, T, 5, (u, _h, v) => ((u === 7 || u === 11) && (v === 0 || v === 5) ? -1 : B.plank)); p.fill(9, 0, 4, 9, 15, 4, B.log); p.b(10, 0, 4, B.log); p.b(8, 0, 4, B.log); for (const [u, v, r] of [[8, 0, 0], [9, 0, 0], [10, 0, 0], [11, 1, 1], [11, 2, 1], [11, 3, 1], [11, 4, 1], [8, 5, 0], [9, 5, 0], [10, 5, 0]] as P3[]) p.p('fence', u, F, v, r); p.p('easel', 10, F, 1); p.p('stool', 9, F, 2); p.p('lantern', 8, F, 4);
  p.fill(6, F, 1, 7, F + 3, 3, B.air); put(p, [['lantern', 2, 0, 5], ['lantern', -2, 0, 5], ['crate', 4, 0, -4], ['barrel', 4, 0, -5], ['bench', -4, 0, 5, 2], ['campfire', -5, 0, 8], ['stool', -7, 0, 8, 1], ['haystack', 3, 0, -7]]); p.fill(-1, -1, 3, 1, -1, 9, B.path); sign(p, 3, 0, 7);
  p.spot('rest', -2, F, -7); p.spot('door', 2, F, -5); p.spot('home', 0, F, -7); p.spot('npc', 1, F, -3); p.spot('npc', 0, 0, 6);
}

/** A small, cheerful ship in two halves: the stern in the shallows, the bow up on the sand. */
function wreck(p: Stamp) {
  const wood = (u: Num, h: Num, v: Num) => { const q = p.wear(u, h, v); return q < 0.1 ? B.log : (h & 1) ? B.timber : B.plank; }, V = -5;
  // stern: walk in from the broken side
  for (let u = -11; u <= -2; u++) { const w = u < -9 ? 3 : 4; for (let k = -w; k <= w; k++) { const v = V + k, e = Math.abs(k) === w || u === -11; p.dry(u, v, 0); p.fill(u, -5, v, u, -2, v, (a, h, b) => (Math.abs(k) <= w + h * 0.4 + 1 ? wood(a, h, b) : B.sand)); p.b(u, -1, v, B.plank); const rag = u >= -3 ? Math.floor(p.wear(u, 7, v) * 3) + (u === -2 ? 0 : 1) : 9; for (let h = 0; h <= 7; h++) p.b(u, h, v, B.air); for (let h = 0; h <= 2; h++) if (e && h < rag) p.b(u, h, v, u === -7 && h === 1 ? B.glass : wood(u, h, v)); if (u < -3 || (u === -3 && k & 1)) p.b(u, 3, v, e ? B.log : B.plank); if (e && u < -3) p.b(u, 4, v, B.roof_red); } }
  p.fill(-11, 4, V - 3, -7, 6, V + 3, (u, h, v) => (u === -11 || u === -7 || Math.abs(v - V) === 3 ? (h === 5 && (Math.abs(v - V) === 1 && u === -11 || u === -9) ? B.stained_glass : u === -7 && v === V && h < 6 ? B.air : B.plaster_cream) : B.air)); hip(p, -12, V - 4, -6, V + 4, 7, B.roof_red, B.wool, 2); p.fill(-10, 8, V - 2, -8, 8, V + 2, B.roof_red); // a cabin with a proper roof
  for (let k = 0; k < 3; k++) { p.fill(-7 + k, 0, V - 3, -7 + k, 2 - k, V - 2, B.plank); } p.fill(-8, 3, V - 3, -4, 3, V - 2, B.air); p.fill(-8, 0, V - 3, -8, 3, V - 2, B.plank); for (let h = 4; h < 7; h++) p.fill(-6, h, V - 3, -4, h, V - 2, B.air);
  p.fill(-5, 0, V, -5, 9, V, B.log); p.b(-5, 10, V, B.gold); p.fill(-5, 8, V - 3, -5, 8, V + 3, B.log); for (let k = -3; k <= 3; k++) for (let h = 5; h <= 7; h++) if (p.wear(-5, h, k) < 0.5 + (h - 5) * 0.25) p.b(-4, h, V + k, h === 6 ? B.roof_teal : B.wool);
  p.fill(-1, -1, V - 1, 1, -1, V + 6, B.plank); p.fill(-1, -4, V - 1, 1, -2, V + 1, B.log); // a gangway to the beach
  // bow: nose in the air
  for (let u = 3; u <= 11; u++) { const w = u < 6 ? 3 : u < 9 ? 2 : 1, up = Math.floor((u - 3) / 2.6); for (let k = -w; k <= w; k++) { const v = 1 + k, e = Math.abs(k) === w || u === 11; p.fill(u, 0, v, u, Math.max(0, up - 1), v, up ? wood : B.air); p.b(u, -1, v, B.plank); for (let h = up; h <= up + 3; h++) p.b(u, h, v, e && h - up < 3 && (u > 3 || p.wear(u, h, v) < 0.5) ? wood(u, h - up, v) : B.air); if (e) p.b(u, up + 3, v, B.roof_red); else if (u > 5) p.b(u, up + 3, v, B.plank); } }
  for (let k = 0; k < 4; k++) p.b(12 + k, 6 + (k >> 1), 1, k === 3 ? B.gold : B.log); p.fill(12, 3, 1, 12, 5, 1, B.gold);
  // the other mast lies where it fell, its sail over the sand
  for (let k = 0; k < 9; k++) p.b(-6 + k, 0, 6 + (k >> 2), B.log); for (let v = 7; v <= 10; v++) for (let u = -5; u <= 0; u++) if (p.wear(u, 0, v) < 0.9 - (v - 7) * 0.12) p.b(u, -1, v, v & 1 ? B.wool : B.roof_teal);
  p.b(-1, 0, 7, B.air); for (let v = 2; v < 12; v++) for (const u of [1, 2]) p.clear(u, v);
  chest(p, -10, 0, V, 1); p.spot('loot', -10, 0, V); chest(p, 5, 0, 2, 3); put(p, [['barrel', -10, 0, V - 2], ['crate', -10, 0, V + 2], ['barrel', -4, 0, V + 3], ['lantern', -9, 0, V + 2], ['bed', -10, 4, V - 1], ['table', -9, 4, V + 2], ['lantern', -8, 4, V - 2], ['lantern', 5, 0, 0], ['crate', 4, 0, -1], ['campfire', 5, 0, 7], ['stool', 7, 0, 7, 3], ['bones', 9, 0, 6], ['crate', -8, 0, 4], ['barrel', -9, 0, 5], ['drygrass', -10, 0, 8], ['rock', 8, 0, 9], ['drygrass', 10, 0, 5], ['crate', 2, 0, -2]]);
  sign(p, 3, 0, 9); p.spot('door', -2, 0, V); p.spot('npc', 4, 0, 8); p.spot('enemy', -6, 0, V + 1); p.spot('enemy', -6, 0, 10);
}

/** Somebody enormous lay down here. In at the smile, out between the ribs. */
function giantbones(p: Stamp) {
  const bone = (u: Num, h: Num, v: Num) => (p.wear(u, h, v) < 0.16 ? B.plaster_cream : h < 1 && p.wear(u, h, v) < 0.4 ? B.stone_brick : B.marble);
  const ribs: P3[] = [[3, 5, 7], [0, 6, 8], [-3, 6, 8], [-6, 5, 7], [-9, 4, 5]]; // v, half width, height
  for (const [v, w, t] of ribs) for (const s of [-1, 1]) { const gone = (v === 0 && s > 0) || (v === -6 && s < 0); for (let h = 0; h <= t; h++) { const in0 = h > t - 1 ? 2 : h > t - 2 ? 1 : h < 1 ? 1 : 0; if (gone && h > 2 && h < t) continue; p.b(s * (w - in0), h, v, bone(s * w, h, v)); if (h === t) for (let q = 1; q < w - 2; q++) p.b(s * q, h + (q < w - 3 ? 1 : 0), v, bone(q, h, v)); if (h === t - 1) p.b(s * (w - 1), h + 1, v, bone(w, h, v)); } if (gone) p.fill(s > 0 ? w + 1 : -w - 3, 0, v + 1, s > 0 ? w + 3 : -w - 1, 0, v + 1, bone); }
  for (let v = -11; v <= 6; v++) { const t = v > 3 ? 7 : v > -5 ? 9 : v > -8 ? 8 : v > -10 ? 6 : 4; p.b(0, t, v, bone(0, t, v)); if (v % 3 === 0) { p.b(0, t + 1, v, bone(1, t, v)); p.b(0, t + 2, v - 1, bone(2, t, v)); p.b(1, t, v, B.marble); p.b(-1, t, v, B.marble); } }
  for (const [u, v, h] of [[0, -12, 3], [1, -13, 2], [2, -13, 1], [3, -13, 1], [5, -12, 0], [7, -11, 0]] as P3[]) { p.fill(u, 0, v, u, h, v, bone); } // the tail curls round
  // skull
  p.fill(-4, 0, 6, 4, 6, 12, (u, h, v) => { const x = Math.abs(u), top = v > 10 ? 4 : v > 8 ? 5 : 6, side = v > 10 ? 3 : 4; if (x > side || h > top) return -1; if (x === side || h === top || h === top - 1 && x === side - 1) return bone(u, h, v); return B.air; });
  p.fill(-2, 0, 6, 2, 3, 6, B.air); for (const s of [-1, 1]) { p.fill(s * 4, 3, 8, s * 4, 4, 9, B.obsidian); p.b(s * 3, 5, 10, B.obsidian); p.b(s * 2, 5, 10, B.obsidian); p.b(s * 3, 5, 9, B.obsidian); p.b(s * 2, 5, 9, B.amber_lamp); p.b(s, 4, 12, B.obsidian); for (const [x, h, z] of [[5, 5, 7], [6, 6, 7], [7, 6, 6], [8, 7, 6], [8, 8, 5], [8, 9, 5]] as P3[]) p.b(s * x, h, z, h > 7 ? B.gold : B.plaster_cream); p.b(s * 3, 0, 13, bone(3, 0, 13)); p.b(s * 2, 3, 12, B.marble); p.b(s * 3, 1, 13, B.marble); }
  p.fill(-2, 0, 11, 2, 2, 12, B.air); p.b(0, 3, 12, B.air); p.fill(-1, 3, 13, 1, 3, 13, (u) => (u ? B.marble : -1)); // front teeth
  p.fill(-1, -1, -3, 1, -1, 13, (u, _h, v) => (p.wear(u, 0, v) < 0.75 ? B.path : -1));
  // what he guarded
  for (let v = -8; v <= -4; v++) for (let u = -3; u <= 3; u++) { const q = Math.max(Math.abs(u), Math.abs(v + 6)); p.b(u, -1, v, B.slate); if (q <= 1) p.b(u, 0, v, B.stone_brick); } chest(p, 0, 1, -6); p.spot('relic', 0, 1, -6); for (const s of [-1, 1]) for (const v of [-8, -4]) lamp(p, s * 3, 0, v);
  put(p, [['lanternflower', -1, 1, -7], ['lanternflower', 1, 1, -7], ['lanternflower', 1, 1, -5], ['lanternflower', -1, 1, -5], ['flower', -2, 0, 1], ['flower', 3, 0, -1], ['tuft', 2, 0, 4], ['flower', -4, 0, -3], ['bones', 9, 0, 3], ['drygrass', -8, 0, 5], ['drygrass', 9, 0, -7], ['rock', -9, 0, -5], ['lantern', 5, 0, 12], ['lantern', -5, 0, 12]]); sign(p, 4, 0, 13);
  p.spot('door', 0, 0, 12); for (const [u, v] of [[3, 1], [-3, -1], [0, -10]]) p.spot('enemy', u, 0, v); p.spot('npc', -6, 0, 11);
}

export const PLACES: Partial<Record<StructureKind, (p: Stamp) => void>> = { hotspring, oasis, moonshrine, jungletemple, stilts, observatory, fairyring, crystalspire, caravan, treehouse, wreck, giantbones };
