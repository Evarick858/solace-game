// Villages of 5.0: timber frames on stone, steep quiet roofs, and room to walk between them. Older worlds keep the round houses of structures.ts.
import { B, PropType } from './world';
import type { House, Stamp } from './structures';

export interface Build { wall: number; base: number; roof: number; frame: number }
const S = [0, 1, 0, -1], C = [1, 0, -1, 0];

/** A long house with a steep roof. hw, hd = half width and half depth; the gable looks along v, the door is in the middle of the front. */
export function gable(p: Stamp, hw: number, hd: number, tall: number, st: Build, wide = false, gate = false) {
  for (let v = -hd; v <= hd; v++) for (let u = -hw; u <= hw; u++) {
    const eu = Math.abs(u) === hw, ev = Math.abs(v) === hd; p.b(u, -1, v, eu || ev ? st.base : B.plank);
    for (let h = 0; h < tall; h++) {
      if (!eu && !ev) { p.b(u, h, v, B.air); continue; }
      const door = v === hd && Math.abs(u) <= (gate ? 1 : 0), post = (eu && ev) || (v === hd && Math.abs(u) === (gate ? 2 : 1)) || (eu && hd > 3 && v === 0), win = !post && h === 1 && (eu ? Math.abs(v) % 3 === 2 || (hd < 4 && v === 0) : Math.abs(u) === Math.max(2, hw - 1) || (v < 0 && u === 0));
      p.b(u, h, v, door ? (h < (gate ? 3 : 2) ? B.air : st.frame) : post ? st.frame : h === 0 ? st.base : win ? B.glass : h === tall - 1 ? st.frame : st.wall);
    }
  }
  // the roof: one colour, a beam along the ridge, a step for every block inwards
  for (let v = -hd - 1; v <= hd + 1; v++) for (let u = -hw - 1; u <= hw + 1; u++) {
    const k = hw + 1 - Math.abs(u), y = tall - 1 + k, front = Math.abs(v) === hd; if (Math.abs(v) <= hd && Math.abs(u) <= hw - 1) for (let h = tall; h < y; h++) p.b(u, h, v, front ? (u === 0 || h === tall ? st.frame : st.wall) : B.air);
    p.b(u, y, v, u === 0 ? st.frame : st.roof); if (k > 0 && Math.abs(v) <= hd + 1 && u !== 0) p.b(u, y - 1, v, Math.abs(v) === hd + 1 ? st.frame : st.roof);
  }
  if (hw > 2 && front(hw)) { p.b(0, tall + 1, hd, B.glass); p.b(0, tall + 1, -hd, B.glass); } void wide;
}
const front = (hw: number) => hw >= 3;
/** A chimney up the back wall. */
const flue = (p: Stamp, u: number, v: number, top: number) => { p.fill(u, 0, v, u, top, v, B.stone_brick); p.b(u, top + 1, v, B.slate); };

/** Every kind of house; all face +v, the middle stays free. */
export function cottage(p: Stamp, kind: House, st: Build, k: number, tall = 3) {
  if (kind === 'hall') {
    gable(p, 4, 6, 4, st, true, true);
    for (const s of [-1, 1]) { p.p('bench', s * 2, 0, 2, s > 0 ? 3 : 1); p.p('bench', s * 2, 0, -1, s > 0 ? 3 : 1); p.p('lantern', s * 3, 0, 4); p.p('lamppost', s * 3, 0, 8); } p.p('roundtable', 0, 0, -3); p.p('shelf', -3, 0, -5); p.p('bed', 3, 0, -5); p.p('chest', 0, 0, -5); p.p('rug', 0, 0, 1); p.p('banner', 3, 0, 7); p.spot('chest', 0, 0, -5);
    p.spot('door', 0, 0, 6); p.spot('npc', 1, 0, 8); p.spot('home', 0, 0, 0); return;
  }
  const f = kind === 'forge', hd = f ? 4 : 3; gable(p, 3, hd, tall, st, false, f); if (kind !== 'home') flue(p, 2, -hd - 1, (f ? 5 : 4) + tall);
  if (f) { p.p('forge', 0, 0, -3); p.p('bed', -2, 0, -2, 1); p.p('barrel', 2, 0, -3); p.p('crate', 2, 0, -2); p.p('lantern', -2, 0, -3); p.p('barrel', 4, 0, 5); p.p('crate', -4, 0, 5); p.p('lamppost', 4, 0, 6); }
  else if (kind === 'kitchen') { p.p('oven', 0, 0, -2); p.p('potrack', -1, 0, -2); p.p('table', 2, 0, 0, 3); p.p('bed', -2, 0, 0, 1); p.p('lantern', 1, 0, -2); p.p('barrel', 2, 0, -2); p.p('shelf', -2, 0, -2, 1); p.p('campfire', 5, 0, 5); p.p('stool', 6, 0, 6); p.p('crate', -4, 0, 4); }
  else { p.p('bed', k & 1 ? -1 : 1, 0, -2); p.p('shelf', 0, 0, -2); p.p('lantern', k & 1 ? 1 : -1, 0, -2); p.p('table', 2, 0, k & 1 ? 0 : -1, 3); p.p('chair', 2, 0, 1, 3); p.p(k % 3 ? 'barrel' : 'crate', -2, 0, 1); p.p('rug', 0, 0, 1); p.p(k & 1 ? 'barrel' : 'bench', 3, 0, 5); }
  p.spot('door', 0, 0, hd); p.spot('npc', 1, 0, hd + 2); p.spot('home', 0, 0, 0);
}

export function palette(biome: string): Build[] {
  const q = (wall: number, base: number, roof: number, frame: number): Build => ({ wall, base, roof, frame });
  return biome === 'desert' ? [q(B.plaster_cream, B.stone_brick, B.roof_amber, B.timber), q(B.stone_brick, B.stone_brick, B.roof_red, B.timber), q(B.plaster_cream, B.stone_brick, B.thatch, B.timber)]
    : biome === 'snow' ? [q(B.plank, B.slate, B.slate, B.timber), q(B.stone_brick, B.slate, B.roof_blue, B.timber), q(B.plaster_cream, B.slate, B.slate, B.timber)]
      : [q(B.plaster_cream, B.stone_brick, B.thatch, B.timber), q(B.stone_brick, B.slate, B.slate, B.timber), q(B.plaster_cream, B.stone_brick, B.roof_red, B.timber)];
}

/** One street, one green in the middle, seven plots with open ground around each. */
export function hamlet(p: Stamp) {
  const b = p.site.s.biome, hot = b === 'desert', cold = b === 'snow', looks = palette(b), m = p.rnd() < 0.5 ? 1 : -1, soil = B.path, busy: [number, number, number][] = [], road = new Set<string>();
  const pave = (u: number, v: number) => { if (p.wear(u, 0, v) < 0.9) p.b(u, -1, v, p.wear(u, 2, v) < 0.14 ? B.paver : soil); road.add(u + ',' + v); };
  // the street bends a little on its way through; lanes lead off to the doors
  const bow = (v: number) => Math.round(Math.sin(v * 0.085 + p.site.x) * 2.2); for (let v = -12; v <= 37; v++) for (let q = -1; q <= 1; q++) pave(bow(v) + q, v);
  const lane = (u: number, v: number) => { const s = Math.sign(u) || 1, to = bow(v); for (let x = u; s > 0 ? x > to : x < to; x -= s) { pave(x, v); if (Math.abs(x - to) > 2) pave(x, v + 1); } };
  // the green: worn paving around an old lamp of stone
  for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const d = Math.hypot(u, v) + p.wear(u, 1, v) * 1.1; if (d < 7.2) { p.b(u, -1, v, d > 6.2 ? soil : p.wear(u, 3, v) < 0.25 ? B.stone_brick : B.paver); road.add(u + ',' + v); } }
  for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) p.b(u, 0, v, B.stone_brick); p.fill(0, 1, 0, 0, 3, 0, B.slate); p.b(0, 4, 0, B.amber_lamp); p.b(0, 5, 0, B.slate);
  for (const [u, v, r] of [[-5, 0, 1], [5, 0, 3]] as [number, number, number][]) p.p('bench', u, 0, v, r); for (const [u, v] of [[-5, -5], [5, 5], [5, -5], [-5, 5]]) p.p('lamppost', u, 0, v); p.p('sign', 3, 0, 7, 0); p.spot('sign', 3, 0, 7);
  const plots: [House, number, number, number][] = [['kitchen', 18 * m, -7, m > 0 ? 3 : 1], ['forge', -19 * m, 9, m > 0 ? 1 : 3], ['hall', 0, -23, 0], ['home', -18 * m, -12, m > 0 ? 1 : 3], ['home', 17 * m, 25, m > 0 ? 3 : 1], ['home', -16 * m, 28, m > 0 ? 1 : 3]];
  plots.forEach(([kind, u, v, f], i) => {
    const j = kind === 'hall' ? 0 : p.int(-1, 1), z = v + j; busy.push([u, z, kind === 'hall' ? 9 : 6.5]);
    if (kind === 'hall') for (let q = -16; q <= -7; q++) for (let x = -1; x <= 1; x++) pave(x, q); else lane(u + S[f] * 5, z); p.at(u, z, f, () => { cottage(p, kind, looks[i % looks.length], i + Math.abs(p.site.x)); const o = kind === 'hall' ? 7 : kind === 'forge' ? 5 : 4; for (let q = o; q < o + 3; q++) { p.clear(0, q); p.b(0, -1, q, soil); } p.clear(1, o + 1); });
  });
  { const u = 11 * m, v = 9, f = m > 0 ? 3 : 1; busy.push([u, v, 4.5]); p.at(u, v, f, () => { // the trader: one plain cloth over four posts
    for (let c = -2; c <= 2; c++) for (let a = -3; a <= 3; a++) { p.b(a, -1, c, B.plank); p.b(a, c > 0 ? 3 : 4, c, Math.abs(a) === 3 ? B.timber : B.wool); if (c === 0) p.b(a, 3, c, Math.abs(a) === 3 ? B.timber : B.air); }
    for (const a of [-3, 3]) { p.fill(a, 0, 2, a, 2, 2, B.timber); p.fill(a, 0, -2, a, 3, -2, B.timber); } for (let a = -2; a <= 2; a++) p.b(a, 0, 1, a & 1 ? B.timber : B.plank); p.p('crate', -2, 1, 1); p.p('barrel', 2, 1, 1); p.p('crate', 2, 0, -2); p.p('barrel', -2, 0, -2); p.p('lantern', -1, 0, -2); p.spot('npc', 0, 0, -1); p.spot('stall', 0, 0, 3); }); }
  { const u = 27 * m, v = 9; busy.push([u, v, 8]); // the field, fenced, with a gate to the street
    for (let c = -6; c <= 6; c++) for (let a = -6; a <= 6; a++) { const x = u + a, z = v + c, e = Math.abs(a) === 6 || Math.abs(c) === 6, gate = c === 6 && Math.abs(a) < 2; if (gate) { p.b(x, -1, z, soil); continue; } if (e) { p.p('fence', x, 0, z, Math.abs(a) === 6 ? 1 : 0); continue; } p.b(x, -1, z, c % 3 === 0 ? soil : B.farmland); if (c % 3 !== 0 && !hot && !cold) p.p('wheat', x, 0, z); else if (c % 3 && p.wear(x, 0, z) < 0.5) p.p('wheat', x, 0, z); }
    p.p('haystack', u - 8 * m, 0, v + 5); p.spot('npc', u, 0, v + 8); }
  { const u = -29 * m, v = -6; busy.push([u, v, 5]); // the watchtower, where a mill would catch no wind
    p.fill(u - 2, -1, v - 2, u + 2, -1, v + 2, B.stone_brick); p.fill(u - 2, 0, v - 2, u + 2, 7, v + 2, (a, h, c) => (Math.abs(a - u) === 2 || Math.abs(c - v) === 2 ? (a === u && c === v + 2 && h < 2 ? B.air : h < 4 ? (p.wear(a, h, c) < 0.2 ? B.slate : B.stone_brick) : Math.abs(a - u) === 2 && Math.abs(c - v) === 2 ? B.timber : h === 5 && (a === u || c === v) ? B.glass : B.plank) : B.air));
    for (let k = 0; k < 4; k++) p.fill(u - 3 + k, 8 + k, v - 3 + k, u + 3 - k, 8 + k, v + 3 - k, looks[1].roof); p.p('crate', u + 1, 0, v - 1); p.p('lantern', u - 1, 0, v - 1); p.spot('npc', u, 0, v + 4); }
  // trees with air around them
  const kinds: PropType[] = hot ? ['palm', 'cactus', 'deadtree'] : cold ? ['snowpine', 'snowpine', 'deadtree'] : b === 'blossom' ? ['blossom', 'willow', 'birch'] : ['oak', 'birch', 'oak', 'willow'];
  for (let q = 0, n = 0; q < 120 && n < 11; q++) { const a = p.rnd() * 6.283, d = 12 + p.rnd() * 25, u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d); if (busy.some(s => Math.hypot(s[0] - u, s[1] - v) < s[2] + 1.5) || [...road].some(k => { const [x, z] = k.split(','); return Math.abs(+x - u) < 2 && Math.abs(+z - v) < 2; })) continue; busy.push([u, v, 3]); n++; p.p(kinds[n % kinds.length], u, 0, v); }
}
void C;
