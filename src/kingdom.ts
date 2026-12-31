// Highmere, the last city with a light on: eight-sided walls, an avenue, a market square, two rows of houses and a castle with a warm throne room.
// structures.ts plans where it stands, npcs.ts fills it with people, royal.ts gives the crown something to ask for.
import { B, PropType } from './world';
import { House, Stamp, Style, house, ring, sweep } from './structures';

export const CITY_R = 50;
/** distance from the middle in the measure of an eight-sided wall */
const oct = (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72);
const WALL = 42;

export function kingdom(p: Stamp) {
  const hot = p.site.s.biome === 'desert', st = (wall: number, roof: number, band: number, swirl = false): Style => ({ wall, base: B.stone_brick, roof, band, swirl });
  const looks = [st(B.plaster_cream, B.roof_blue, B.wool), st(B.plaster_sky, B.roof_teal, B.roof_blue), st(B.plaster_rose, B.roof_red, B.wool), st(B.plaster_sage, B.roof_plum, B.wool), st(B.plaster_cream, B.roof_amber, B.roof_red, true)];
  const stone = (u: number, h: number, v: number) => (h % 5 === 4 ? B.marble : p.wear(u, h, v) < 0.12 ? B.slate : B.stone_brick);
  /** a round tower with a pointed blue hat */
  const tower = (a: number, b: number, r: number, top: number, roof: number = B.roof_blue, band: number = B.gold) => p.at(a, b, 0, () => {
    const n = Math.ceil(r); for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) { const q = Math.hypot(u, v); if (q > r) continue; const e = q > r - 1.1; p.fill(u, -2, v, u, top, v, e ? stone : B.stone_brick); if (e) for (const k of [Math.floor(top * 0.45), top - 2]) if ((!u || !v) && k > 1) { p.b(u, k, v, B.amber_lamp); p.b(u, k + 1, v, B.stained_glass); } }
    sweep(p, ring, r + 1.05, top + 1, { wall: 0, base: 0, roof, band }, n + 2); p.p('finial', 0, top + 1 + Math.min(7, Math.round((r + 1.05) * 1.25)), 0);
  });

  /* --- ground: lawns, a paved ring, the avenue and the market square --- */
  for (let v = -WALL; v <= WALL; v++) for (let u = -WALL; u <= WALL; u++) {
    const o = oct(u, v); if (o > WALL) continue; const plaza = Math.hypot(u, v - 14), n = p.wear(u, 0, v);
    p.b(u, -1, v, o > 38 && o <= 40.2 ? (n < 0.2 ? B.stone_brick : B.paver) : Math.abs(u) <= 2 && v > -9 ? (Math.abs(u) === 2 ? B.stone_brick : B.marble) : plaza < 10.5 ? (plaza > 9.4 ? B.stone_brick : ((Math.atan2(v - 14, u) / 6.283 + 1) * 8 + plaza * 0.12) % 1 < 0.3 ? B.marble : B.paver) : hot ? B.sand : p.w.noise(u * 0.11 + 5, v * 0.11, 871 + p.site.x) > 0.3 ? B.petal_grass : B.grass);
    for (let h = 0; h < 4; h++) if (h) p.b(u, h, v, B.air);
  }

  /* --- the walls, with a walk on top and a tower at every corner --- */
  for (let v = -WALL - 1; v <= WALL + 1; v++) for (let u = -WALL - 1; u <= WALL + 1; u++) {
    const o = oct(u, v); if (o <= 40.2 || o > WALL + 0.4) continue; if (Math.abs(u) <= 3 && v > 0) continue; const out = o > 41.3;
    p.fill(u, -3, v, u, 7, v, stone); if (out) p.b(u, 8, v, (u + v) & 1 ? B.stone_brick : B.slate); if (out && (u + v) & 1) p.b(u, 9, v, B.marble);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { tower(a * 41, b * 17, 3.4, 12); tower(a * 17, b * 41, 3.4, 12); }
  // the gate: two broad towers, an arch, a raised portcullis and lamps
  p.fill(-6, 0, 39, 6, 10, 43, (u, h, v) => (Math.abs(u) <= 2 && h < 6 && !(Math.abs(u) === 2 && h === 5) ? B.air : stone(u, h, v))); for (let u = -6; u <= 6; u++) if (u & 1) { p.b(u, 11, 43, B.marble); p.b(u, 11, 39, B.marble); }
  for (const u of [-1, 1]) p.fill(u, 5, 41, u, 5, 41, B.rust_iron); p.b(0, 5, 41, B.rust_iron); p.fill(-1, 7, 44, 1, 9, 44, B.roof_blue); p.b(0, 8, 44, B.gold);
  for (const s of [-1, 1]) { tower(s * 7, 42, 3.4, 14, B.roof_blue); p.p('lamppost', s * 4, 0, 47); p.p('banner', s * 3, 0, 45); p.spot('post', s * 3, 0, 46); }
  p.fill(-2, -1, 41, 2, -1, 49, (u) => (Math.abs(u) === 2 ? B.stone_brick : B.marble)); p.p('sign', 5, 0, 48); p.spot('sign', 5, 0, 48);

  /* --- houses, all looking at the street they belong to --- */
  const rows: [number, number, number, House][] = [[-12, 32, 2, 'home'], [12, 32, 2, 'kitchen'], [-24, 25, 1, 'home'], [24, 25, 3, 'home'], [-21, 12, 1, 'forge'], [21, 12, 3, 'home'], [-34, 13, 1, 'home'], [34, 13, 3, 'home'], [-34, 0, 1, 'kitchen'], [34, 0, 3, 'home'], [-23, -1, 1, 'home'], [23, -1, 3, 'home']];
  rows.forEach(([u, v, f, kind], i) => { p.at(u, v, f, () => { house(p, kind, looks[(i * 2 + (i >> 2)) % looks.length], i + Math.abs(p.site.x)); for (let q = 4; q < 7; q++) { p.clear(0, q); p.b(0, -1, q, B.path); } }); });

  /* --- market: four stalls around the keeper of the light, carved bigger than he was --- */
  for (const [u, v, f, c] of [[-7, 19, 1, 0], [7, 19, 3, 1], [-7, 9, 1, 2], [7, 9, 3, 3]] as [number, number, number, number][]) p.at(u, v, f, () => {
    const cloth = [B.roof_red, B.roof_blue, B.roof_amber, B.roof_teal][c]; p.fill(-2, 0, 1, 2, 0, 1, B.timber); for (const a of [-2, 2]) for (const b of [-1, 1]) p.fill(a, b > 0 ? 1 : 0, b, a, 2, b, B.timber); p.fill(-2, 3, -1, 2, 3, 1, a => (a & 1 ? cloth : B.wool)); p.fill(-2, 3, 2, 2, 3, 2, a => (a & 1 ? B.wool : cloth));
    p.p((['crate', 'barrel', 'flowerpot', 'planter'] as PropType[])[c], -1, 1, 1); p.p((['flowerpot', 'crate', 'crate', 'crystal_lamp'] as PropType[])[c], 1, 1, 1); p.p('barrel', -1, 0, -1); if (c < 3) p.spot('npc', 0, 0, 3); else p.spot('royal:keeper', 0, 0, 0); p.spot('stall', 0, 0, 3);
  });
  for (let v = 11; v <= 17; v++) for (let u = -3; u <= 3; u++) { const q = Math.hypot(u, v - 14); if (q > 3.4) continue; p.b(u, 0, v, q > 2.5 ? B.marble : B.slate); if (q > 1.4 && q <= 2.5) p.p(u === 0 || v === 14 ? 'lanternflower' : 'flowerpot', u, 1, v); }
  p.fill(-1, 1, 13, 1, 2, 15, B.marble); for (const s of [-1, 1]) p.fill(s, 3, 14, s, 4, 14, B.slate); p.fill(-1, 5, 14, 1, 7, 14, B.stone_brick); p.b(0, 6, 15, B.marble); p.b(0, 8, 14, B.marble); p.b(0, 9, 14, B.slate); p.fill(-2, 7, 14, -2, 9, 14, B.stone_brick); p.b(-2, 10, 14, B.amber_lamp); p.fill(2, 5, 14, 2, 6, 14, B.stone_brick); p.fill(-1, 4, 13, 1, 7, 13, B.roof_blue); // the statue
  const masts: [number, number][] = [[-9, 24], [9, 24], [11, 14], [9, 4], [-9, 4], [-11, 14]]; masts.forEach(([u, v], k) => { const n = masts[(k + 1) % 6], far = Math.hypot(n[0] - u, n[1] - v); p.p('stringpost', u, 0, v, 0, far < 12 ? [[p.X(n[0], n[1]) - p.X(u, v), 0, p.Z(n[0], n[1]) - p.Z(u, v)]] : undefined); });
  for (const v of [36, 29, 0]) for (const s of [-1, 1]) p.p('lamppost', s * 3, 0, v); for (const [u, v, r] of [[-4, 21, 1], [4, 21, 3], [-4, 7, 1], [4, 7, 3]]) p.p('bench', u, 0, v, r); for (const s of [-1, 1]) { p.spot('beat', s * 4, 0, 34); p.spot('beat', s * 10, 0, 1); p.spot('beat', s * 31, 0, 21); p.spot('beat', s * 28, 0, -9); }

  castle(p, stone, tower);

  /* --- left of the castle: the yard where the guard trains; right: the queen's garden --- */
  for (let v = -25; v <= -9; v++) for (let u = 25; u <= 37; u++) { if (oct(u, v) > 37) continue; for (const s of [-1, 1]) { const e = u === 25 || v === -25 || v === -9 || oct(u + 1, v) > 37 || oct(u, v - 1) > 37, open = u === 25 && Math.abs(v + 17) <= 1; if (s < 0) { p.b(-u, -1, v, B.path); if (e && !open) p.p('fence', -u, 0, v, v === -25 || v === -9 ? 0 : 1); } else if (e && !open) p.fill(u, 0, v, u, 1, v, B.hedge); else p.b(u, -1, v, Math.abs(v + 17) <= 1 || u === 31 ? B.path : B.petal_grass); } }
  for (const [u, v] of [[-34, -12], [-34, -16], [-34, -20]]) p.p('haystack', u, 0, v); p.p('barrel', -27, 0, -11); p.p('crate', -28, 0, -11); for (const v of [-13, -18]) { p.fill(-29, 0, v - 2, -29, 1, v - 2, B.log); p.b(-29, 2, v - 2, B.wool); } p.spot('royal:captain', -28, 0, -16); p.spot('npc', -31, 0, -19);
  for (const [t, u, v] of [['blossom', 28, -12], ['blossom', 34, -13], ['blossom', 28, -22], ['willow', 33, -21], ['bench', 31, -23], ['planter', 27, -19], ['planter', 27, -15], ['lanternflower', 30, -15], ['lanternflower', 32, -19], ['lanternflower', 30, -19], ['flowerpot', 33, -16], ['statue', 35, -17]] as [PropType, number, number][]) p.p(hot && t === 'blossom' ? 'palm' : t, u, 0, v); p.spot('npc', 30, 0, -17);
  // trees in the corners that are left
  for (const [u, v] of [[-16, 37], [16, 37], [-30, 28], [30, 28], [-38, 7], [38, 7], [-16, 5], [16, 5], [-29, 6], [29, 6]]) if (oct(u, v) < 38.5) p.p(hot ? 'palm' : (['birch', 'blossom', 'oak'] as PropType[])[Math.abs(u + v) % 3], u, 0, v);
}

function castle(p: Stamp, stone: (u: number, h: number, v: number) => number, tower: (a: number, b: number, r: number, top: number, roof?: number, band?: number) => void) {
  const pale = (u: number, h: number, v: number) => (h === 1 ? B.slate : h % 5 === 0 ? B.marble : p.wear(u, h, v) < 0.1 ? B.stone_brick : B.plaster_cream);
  // a terrace one step up, with a broad stair
  for (let v = -39; v <= -8; v++) for (let u = -22; u <= 22; u++) { if (oct(u, v) > 38.4) continue; const e = Math.abs(u) === 22 || v === -8; if (v === -8 && Math.abs(u) > 21) continue; p.b(u, 0, v, e || Math.abs(u) <= 2 ? B.marble : (u + v) & 1 ? B.paver : B.stone_brick); }
  for (const s of [-1, 1]) { for (const v of [-9]) { p.p('planter', s * 5, 1, v); p.p('lamppost', s * 3, 1, v); p.p('planter', s * 10, 1, v); } p.p('banner', s * 7, 1, -9); p.spot('post', s * 3, 1, -10); }
  // the great hall: 17 wide, 20 deep, a blue roof held up by pillars
  const U = 8, F = -12, K = -32, H0 = 10;
  p.fill(-U, 1, K, U, H0, F, (u, h, v) => (Math.abs(u) === U || v === K || v === F ? pale(u, h, v) : B.air)); p.fill(-U + 1, 0, K + 1, U - 1, 0, F - 1, (u, _h, v) => (Math.abs(u) <= 1 ? B.roof_blue : (u + v) & 1 ? B.marble : B.slate));
  for (let v = K - 1; v <= F + 1; v++) for (let u = -U - 1; u <= U + 1; u++) { const k = Math.floor((U + 1 - Math.abs(u)) * 0.75), end = v === K || v === F; p.b(u, H0 + 1 + k, v, v === K - 1 || v === F + 1 || u === 0 ? B.gold : (v & 3) === 0 ? B.roof_teal : B.roof_blue); if (end && Math.abs(u) <= U) p.fill(u, H0 + 1, v, u, H0 + k, v, pale); }
  p.fill(-1, 1, F, 1, 4, F, B.air); p.b(-2, 5, F, B.timber); p.b(2, 5, F, B.timber); p.fill(-2, 1, F + 1, -2, 5, F + 1, B.marble); p.fill(2, 1, F + 1, 2, 5, F + 1, B.marble); p.fill(-2, 6, F + 1, 2, 6, F + 1, B.gold);
  for (let h = 7; h <= 12; h++) for (let u = -2; u <= 2; u++) if (Math.hypot(u, h - 9.5) < 2.7) p.b(u, h, F, B.stained_glass); // a rose window over the door
  for (const v of [-15, -19, -26, -29]) for (const s of [-1, 1]) { p.fill(s * U, 4, v, s * U, 8, v, B.stained_glass); p.b(s * U, 9, v, B.marble); }
  for (const v of [-15, -20, -25]) for (const s of [-1, 1]) { p.fill(s * 5, 1, v, s * 5, H0, v, (_u, h) => (h === 1 || h === H0 ? B.gold : B.marble)); p.p('crystal_lamp', s * 4, 1, v); p.fill(s * 5, 4, v + 1, s * 5, 8, v + 1, B.roof_blue); }
  p.fill(-3, 1, K + 1, 3, 1, K + 4, B.marble); p.fill(-2, 2, K + 1, 2, 2, K + 2, B.marble); p.fill(-1, 3, K + 1, 1, 3, K + 1, B.gold); p.fill(-1, 4, K + 1, 1, 6, K + 1, u => (u ? B.gold : B.roof_blue)); p.b(0, 7, K + 1, B.amber_lamp); p.b(0, 3, K + 1, B.roof_blue);
  for (const s of [-1, 1]) { p.fill(s * 4, 1, K + 1, s * 4, 9, K + 1, B.roof_blue); p.b(s * 4, 6, K + 1, B.gold); p.p('lantern', s * 3, 2, K + 2); p.p('planter', s * 6, 1, K + 2); }
  p.spot('royal:king', 0, 2, K + 3); p.spot('post', -4, 1, K + 6); p.spot('post', 4, 1, K + 6); p.spot('npc', 3, 1, -17); p.spot('throne', 0, 1, -24);
  // two wings: the armoury and the library
  for (const s of [-1, 1]) {
    const a = s > 0 ? 9 : -16, b = s > 0 ? 16 : -9; p.fill(a, 1, -29, b, 6, -16, (u, h, v) => (u === a || u === b || v === -29 || v === -16 ? pale(u, h, v) : B.air)); p.fill(a + 1, 0, -28, b - 1, 0, -17, (u, _h, v) => ((u + v) % 3 ? B.plank : B.timber));
    p.fill(a, 7, -29, b, 7, -16, (u, _h, v) => ((u + v) & 1 ? B.slate : B.stone_brick)); for (let v = -29; v <= -16; v++) if (v & 1) p.b(s > 0 ? b : a, 8, v, B.marble); for (let u = a; u <= b; u++) if (u & 1) { p.b(u, 8, -16, B.marble); p.b(u, 8, -29, B.marble); }
    p.fill(s * 8, 1, -23, s * 9, 3, -22, B.air); for (const v of [-19, -26]) p.fill(s * 16, 3, v, s * 16, 4, v, B.glass); for (const u of [11, 14]) p.fill(s * u, 3, -16, s * u, 4, -16, B.glass);
  }
  for (const [t, u, v, r] of [['forge', -13, -28, 0], ['table', -11, -28, 0], ['altar', -13, -22, 0], ['chest', -15, -20, 1], ['barrel', -15, -27, 0], ['crate', -15, -26, 0], ['lantern', -10, -27, 0], ['lantern', -15, -17, 0], ['shelf', -11, -17, 2], ['bed', 15, -27, 3], ['shelf', 11, -28, 0], ['shelf', 13, -28, 0], ['shelf', 11, -17, 2], ['shelf', 13, -17, 2], ['roundtable', 12, -23, 0], ['stool', 13, -23, 3], ['stool', 12, -22, 2], ['rug', 13, -25, 0], ['lantern', 15, -17, 0], ['easel', 15, -20, 3], ['lantern', 10, -27, 0]] as [PropType, number, number, number][]) p.p(t, u, 1, v, r); p.spot('chest', -15, 1, -20);
  p.spot('home', 15, 1, -26); p.spot('door', 7, 1, -23);
  // towers, and the tallest of them behind the throne with a fire that never went out
  for (const s of [-1, 1]) { tower(s * 17, -13, 3.4, 13, B.roof_blue); tower(s * 15, -32, 3.4, 16, B.roof_teal); }
  tower(0, -35, 3.4, 20, B.roof_blue); void stone;
}
