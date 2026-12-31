// The Hollow Keep outside the inner castle, and the tools every lair is built with. The other lairs: galleon.ts, nest.ts, abyss.ts.
// structures.ts plans where they stand; rites.ts runs them. Spot names are the contract (see LairPlan in rites.ts).
import { B } from './world';
import type { Stamp } from './structures';
import type { LairPlan } from './rites';

type Cell = [number, number];

/** A portcullis: solid until its rite is done, then every one of its cells is cleared. */
export function gate(p: Stamp, name: string, u0: number, v0: number, u1: number, v1: number, h0: number, h1: number) {
  p.fill(u0, h0, v0, u1, h1, v1, (u, h, v) => ((u + v + h) % 4 === 0 ? B.ember_vein : B.rust_iron));
  for (let h = h0; h <= h1; h++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) p.spot('gate:' + name, u, h, v);
}

/* ================= the Hollow Keep: everything outside the inner castle ================= */
export function keepHalls(p: Stamp) {
  p.spots = p.spots.filter(q => q.type !== 'door' && q.type !== 'sign'); // the way in is out here now
  const br = (u: number, h: number, v: number) => { const q = p.wear(u, h, v); return q < 0.03 ? B.rust_iron : q < 0.05 ? B.dark_brick : B.gloom_stone; };
  const TOP = 6;
  /** a wall with teeth, a dark footing and now and then an eye of fire */
  const wall = (u0: number, v0: number, u1: number, v1: number, top = TOP) => {
    p.fill(u0, -3, v0, u1, top - 1, v1, br);
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if ((u + v) % 3 === 0) p.b(u, top, v, p.wear(u, 9, v) < 0.3 ? B.rust_iron : B.gloom_stone);
  };
  const door = (u0: number, v0: number, u1: number, v1: number) => p.fill(u0, 0, v0, u1, 3, v1, B.air);
  // ground first: flags, soot, and a glow in the cracks
  for (let v = -46; v <= 46; v++) for (let u = -46; u <= 46; u++) {
    if (Math.max(Math.abs(u), Math.abs(v)) <= 21) continue; if (v > 20 && v < 28 && Math.abs(u) <= 8) continue;
    const q = p.wear(u, 0, v), n = p.w.noise(u * 0.16 + 9, v * 0.16, 861 + p.site.x);
    p.b(u, -1, v, Math.abs(n) < 0.018 ? B.ember_vein : q < 0.1 ? B.gloom_stone : q < 0.14 ? B.dark_brick : B.gloom_floor);
  }
  // outer wall, two thick and higher, with ribs outside and iron horns
  for (const s of [-1, 1]) { wall(s > 0 ? 45 : -46, -46, s > 0 ? 46 : -45, 46, 9); }
  wall(-44, -46, 44, -45, 9); wall(-44, 45, -3, 46, 9); wall(3, 45, 44, 46, 9);
  for (const a of [-36, -24, -12, 12, 24, 36]) for (const s of [-1, 1]) { p.fill(a, 0, s * 47, a, 6, s * 47, br); p.fill(a, 7, s * 47, a, 8, s * 47, B.old_bone); p.fill(s * 47, 0, a, s * 47, 6, a, br); p.fill(s * 47, 7, a, s * 47, 8, a, B.old_bone); }
  for (const a of [-45, 45]) for (const b of [-45, 45]) { // corner towers with burning crowns
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const q = Math.hypot(u, v); if (q > 3.6) continue; p.fill(a + u, -3, b + v, a + u, 13, b + v, br); if (q > 2.6 && (Math.round(Math.atan2(v, u) * 3) & 1)) p.fill(a + u, 14, b + v, a + u, 16, b + v, B.rust_iron); }
    p.fill(a, 14, b, a, 15, b, B.ember_vein); for (const k of [5, 9]) for (const [x, y] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) p.b(a + x, k, b + y, B.ember_vein);
  }
  // the outer gate: jaws in the wall
  p.fill(-7, -3, 44, 7, 11, 47, (u, h, v) => (Math.abs(u) <= 2 && h >= 0 && h < 6 ? B.air : h === 11 && (u + v) & 1 ? -1 : br(u, h, v)));
  for (const u of [-2, 0, 2]) p.fill(u, u ? 4 : 5, 47, u, 5, 47, B.old_bone); for (const s of [-1, 1]) { p.fill(s * 3, 0, 48, s * 3, 3, 48, B.old_bone); p.fill(s * 5, 3, 48, s * 5, 9, 48, B.blood_cloth); p.fill(s * 6, 12, 45, s * 6, 15, 45, B.rust_iron); p.p('torch', s * 4, 0, 49); }
  // the rooms: a court, two wings of three halls each, and a vault behind the castle
  for (const s of [-1, 1]) {
    const w = (u0: number, v0: number, u1: number, v1: number) => (s > 0 ? wall(u0, v0, u1, v1) : wall(-u1, v0, -u0, v1)), d = (u0: number, v0: number, u1: number, v1: number) => (s > 0 ? door(u0, v0, u1, v1) : door(-u1, v0, -u0, v1));
    w(13, 20, 14, 44); d(13, 33, 14, 35); w(15, 22, 44, 23); d(34, 22, 36, 23); w(23, -44, 24, 21); w(25, -10, 44, -9);
    for (const [a, b] of [[12, 32], [12, 36]]) p.fill(s * a, 0, b, s * a, 4, b, B.old_bone);
  }
  wall(-22, -24, 22, -23);
  gate(p, 'inner', -2, 18, 2, 18, 0, 6);
  gate(p, 'sorrow', -36, -9, -34, -9, 0, 3); gate(p, 'iron', 34, -9, 36, -9, 0, 3); door(-36, -10, -34, -10); door(34, -10, 36, -10);
  gate(p, 'breath', -36, 22, -34, 22, 0, 3); gate(p, 'barracks', 34, 22, 36, 22, 0, 3);
  gate(p, 'vault', -24, -36, -24, -34, 0, 3); gate(p, 'vault', 24, -36, 24, -34, 0, 3); door(-23, -36, -23, -34); door(23, -36, 23, -34);
  const torch = (...l: Cell[]) => { for (const [u, v] of l) p.p('torch', u, 0, v); }, bones = (...l: Cell[]) => { for (const [u, v] of l) p.p('bones', u, 0, v, p.int(0, 3)); };
  const pillar = (u: number, v: number, t = 5) => { p.fill(u, 0, v, u + 1, t, v + 1, br); p.b(u, t + 1, v, B.ember_vein); p.b(u + 1, t + 1, v + 1, B.rust_iron); };

  /* --- the court: gallows, and a long walk to a shut door --- */
  torch([-11, 43], [11, 43], [-11, 30], [11, 30], [-10, 24], [10, 24]);
  for (const s of [-1, 1]) { p.fill(s * 9, 0, 39, s * 9, 6, 39, B.log); p.fill(s * 7, 6, 39, s * 9, 6, 39, B.log); p.fill(s * 7, 3, 39, s * 7, 5, 39, B.rust_iron); p.b(s * 7, 2, 39, B.old_bone); }
  p.p('sign', 4, 0, 42); p.spot('sign', 4, 0, 42); p.spot('door', 0, 0, 43); bones([-7, 41], [6, 35], [-9, 27]); p.spot('guard:skeleton,skeleton', 0, 0, 36); p.spot('hall:muster:12:9', 0, 0, 34); for (const [u, v] of [[-9, 41], [9, 41], [-9, 27], [9, 27], [0, 26]]) p.spot('in:muster', u, 0, v); p.spot('whisper:0', 0, 0, 40); p.p('skull_post', -8, 0, 33); p.p('skull_post', 8, 0, 33);

  /* --- west 1: the Hall of Breath, floor vents that breathe fire in turn --- */
  for (const u of [-40, -31, -22]) for (const v of [27, 40]) pillar(u, v); torch([-43, 43], [-43, 25], [-17, 43], [-17, 25], [-30, 34]);
  let beat = 0; for (const u of [-19, -24, -29, -34, -39]) for (const v of [31, 36]) { p.fill(u - 1, -1, v - 1, u + 1, -1, v + 1, (a, _h, b) => (a === u && b === v ? B.lava : B.ember_vein)); p.spot('vent:' + ((beat++ + (v > 33 ? 1 : 0)) % 3), u, 0, v); }
  p.spot('guard:husk,skeleton', -36, 0, 27); p.spot('whisper:1', -26, 0, 34); bones([-20, 40], [-37, 41], [-28, 26]); p.fill(-43, 0, 34, -43, 3, 34, B.rust_iron); p.b(-43, 2, 33, B.rust_iron); p.b(-43, 2, 35, B.rust_iron); p.b(-43, 2, 34, B.ember_vein); p.spot('lever:breath', -42, 0, 34); p.p('chest', -42, 0, 41, 1); p.spot('chest', -42, 0, 41);
  /* --- west 2: the Small Griefs. Four heaps of bone, four cold bowls: light them from the smallest to the greatest --- */
  const heaps: [number, number, number][] = [[-41, 16, 3], [-28, 13, 1], [-41, 2, 2], [-28, -3, 4]];
  for (const [u, v, n] of heaps) { p.fill(u - 1, -1, v - 1, u + 1, -1, v + 1, B.gloom_stone); p.fill(u, 0, v, u, n - 1, v, B.old_bone); p.b(u, n, v, B.gloom_stone); if (n > 2) { p.b(u + 1, 0, v, B.old_bone); p.b(u - 1, 0, v, B.old_bone); } const q = v > 7 ? v - 2 : v + 2; p.b(u, -1, q, B.slate); p.spot('order:bowls:' + n, u, 0, q); }
  p.p('sign', -35, 0, 9); p.spot('sign', -35, 0, 9); torch([-43, 20], [-26, 20], [-43, -7], [-26, -7], [-35, 7]); bones([-33, 14], [-37, 4], [-31, 6]); p.spot('guard:wisp,shade', -35, 0, 4); p.spot('whisper:2', -35, 0, 14);
  for (const v of [-6, -1, 4, 9, 14]) p.fill(-44, 3, v, -44, 5, v, B.blood_cloth);
  /* --- west 3: the chapel of the bell --- */
  for (const v of [-19, -23, -27, -31]) for (const [a, b] of [[-42, -38], [-31, -27]]) if (p.wear(a, 5, v) < 0.8) { p.fill(a, 0, v, b, 0, v, B.log); p.fill(a, 1, v, a, 1, v, B.log); }
  p.fill(-40, 0, -44, -29, 0, -41, B.gloom_stone); p.fill(-36, 1, -44, -33, 3, -44, B.rust_iron); p.fill(-38, 1, -44, -38, 9, -43, br); p.fill(-31, 1, -44, -31, 9, -43, br); p.fill(-37, 9, -43, -32, 9, -43, B.log); p.fill(-36, 5, -43, -33, 8, -43, (u, h) => (h === 5 || Math.abs(u + 34.5) < 1 ? B.gold : B.rust_iron)); // the bell nobody rings
  torch([-43, -13], [-26, -13], [-43, -39], [-26, -39], [-39, -40], [-30, -40]); bones([-40, -15], [-28, -34], [-35, -25]); p.spot('champ:sorrow', -34, 0, -34); p.spot('whisper:3', -35, 0, -16);

  /* --- east 1: the barracks, with something bricked up in the corner --- */
  for (const u of [18, 23, 28, 33]) { p.p('bed', u, 0, 42, 2); p.fill(u + 2, 0, 43, u + 2, 1, 43, B.log); } for (const [u, v] of [[20, 29], [29, 31]]) { p.p('roundtable', u, 0, v); p.p('stool', u + 1, 0, v); p.p('stool', u - 1, 0, v); }
  for (const [u, n] of [[17, 3], [21, 4], [25, 3], [29, 4]]) { p.fill(u, 0, 24, u, n, 24, B.rust_iron); p.b(u, 1, 24, B.log); }
  pillar(24, 34); pillar(36, 34); torch([17, 43], [32, 25], [17, 25], [43, 25], [30, 38]); p.p('barrel', 42, 0, 27); p.p('crate', 42, 0, 28); p.p('crate', 38, 0, 24); bones([22, 36], [33, 28]);
  wall(39, 37, 39, 44); wall(40, 37, 44, 37); p.fill(41, 0, 37, 42, 2, 37, B.mossy_brick); p.p('chest', 42, 0, 42); p.spot('chest', 42, 0, 42); p.p('crystal', 41, 0, 40); p.p('lantern', 43, 0, 43); p.spot('secret', 41, 0, 37); // softer stone: a pickaxe finds the way
  p.spot('hall:barracks:14.3:9.7', 29, 0, 33); for (const [u, v] of [[18, 40], [28, 40], [36, 40], [42, 30], [20, 26]]) p.spot('in:barracks', u, 0, v); p.spot('whisper:4', 20, 0, 34);
  /* --- east 2: the gaol. Three chains among the cells hold the last door --- */
  const bars = (u0: number, v0: number, u1: number, v1: number) => p.fill(u0, 0, v0, u1, 3, v1, (u, h, v) => ((u + v) & 1 || h === 3 ? B.rust_iron : -1));
  for (const v of [15, 9, 3, -3]) { p.fill(25, 0, v + 3, 30, 4, v + 3, br); p.fill(40, 0, v + 3, 44, 4, v + 3, br); }
  for (const v of [-6, 0, 6, 12, 18]) { const open = v === 12 || v === -6; bars(30, v, 30, v + (v === 18 ? 3 : 5)); if (open || v === 18) p.fill(30, 0, v + 2, 30, 2, v + 3, B.air); const op = v === 0 || v === 6; bars(40, v, 40, v + (v === 18 ? 3 : 5)); if (op || v === 18) p.fill(40, 0, v + 2, 40, 2, v + 3, B.air); }
  for (const [n, u, v, s] of [[1, 26, 14, 1], [2, 43, 8, -1], [3, 26, -4, 1]]) { p.fill(u - s, 1, v, u - s, 5, v, B.rust_iron); p.b(u - s, 0, v, B.ember_vein); p.b(u, -1, v, B.gloom_stone); p.spot('lever:chain' + n, u, 0, v); }
  for (const [u, v] of [[27, 8], [27, 2], [42, 14], [42, -4], [27, 20]]) { p.p('bones', u, 0, v, p.int(0, 3)); p.p('skull_post', u + 1, 0, v + 1); } torch([32, 19], [38, 19], [32, 7], [38, 1], [32, -5], [38, -7]);
  for (const [v, b] of [[13, 0], [1, 2]]) { p.fill(34, -1, v - 1, 36, -1, v + 1, (a, _h, c) => (a === 35 && c === v ? B.lava : B.ember_vein)); p.spot('vent:' + b, 35, 0, v); } p.spot('guard:skeleton,skeleton', 35, 0, 5); p.spot('whisper:5', 35, 0, 16); p.p('sign', 33, 0, 20); p.spot('sign', 33, 0, 20);
  /* --- east 3: the smelting pit --- */
  for (const [u, v] of [[29, -17], [41, -17], [29, -38], [41, -38]]) p.fill(u - 1, -1, v - 1, u + 1, -1, v + 1, B.lava); for (const [u, v] of [[27, -28], [42, -28]]) pillar(u, v, 7);
  for (const u of [31, 35, 39]) { p.fill(u, 6, -44, u, 8, -40, B.rust_iron); p.fill(u, 3, -40, u, 5, -40, B.rust_iron); p.fill(u - 1, 1, -40, u + 1, 2, -40, (a, h) => (h === 2 && a === u ? B.old_bone : B.rust_iron)); } // cages
  p.p('forge', 35, 0, -43); torch([26, -13], [43, -13], [26, -43], [43, -43]); bones([32, -20], [38, -33], [30, -31]); p.spot('champ:iron', 35, 0, -28); p.spot('whisper:6', 35, 0, -14);

  /* --- the vault behind the castle: opens from both sides once both keepers are down --- */
  p.fill(-6, 0, -43, 6, 0, -38, B.gloom_stone); p.fill(-2, 1, -43, 2, 1, -41, B.gold); p.b(0, 2, -43, B.gold); p.fill(-1, 1, -42, 1, 1, -42, B.air); p.p('altar', 0, 1, -39);
  for (const [u, v, h] of [[-4, -41, 1], [4, -41, 1], [0, -42, 1], [-16, -42, 0]] as [number, number, number][]) { p.p('chest', u, h, v); p.spot('chest', u, h, v); }
  for (const [u, v] of [[-10, -40], [10, -40], [-14, -30], [14, -30], [9, -43], [-9, -43]]) p.b(u, 0, v, B.gold); for (const s of [-1, 1]) { pillar(s * 12 - (s < 0 ? 1 : 0), -36, 6); p.p('lantern', s * 7, 0, -37); p.p('crystal', s * 18, 0, -42); } torch([-20, -27], [20, -27], [0, -27]);
  p.spot('guard:mimic', 16, 0, -38); p.spot('whisper:7', 0, 0, -30);
}


export const KEEP: LairPlan = {
  boss: 'warden', radius: 66, square: 47, tone: 'fire', dread: 0.85, arena: 17.2, need: ['breath', 'bowls', 'sorrow', 'barracks', 'chain1', 'chain2', 'chain3', 'iron', 'muster'],
  gates: { sorrow: ['bowls'], iron: ['chain1', 'chain2', 'chain3'], inner: ['muster'], breath: ['breath'], barracks: ['barracks'], vault: ['sorrow', 'iron'] },
  orders: { bowls: { n: 4, label: 'Light the bowl', step: 'griefs lit', wrong: 'Lumi: They all went out! ...Something over there did not like that.', right: 'Lumi: From the smallest to the greatest. That is how you carry them, too.', wake: ['skeleton', 'shade'] } },
  halls: {
    barracks: { title: 'The night shift', sub: 'Eight beds. Somebody is getting up.', waves: [['skeleton', 'skeleton', 'bandit'], ['orc', 'skeleton', 'skeleton'], ['husk', 'orc']], done: 'Lights out', loot: [['iron', 6], ['arrow', 20]] },
    muster: { after: ['sorrow', 'iron'], title: 'The last muster', sub: 'Everybody who ever stood guard here has come to the gate.', waves: [['skeleton', 'skeleton', 'skeleton'], ['husk', 'wisp', 'wisp'], ['orc', 'husk', 'skeleton']], elite: 'vampire', done: 'Dismissed', loot: [['light_shard', 4], ['berry_pie', 2]] },
  },
  levers: { breath: { label: 'Turn the wheel', wake: ['husk', 'skeleton'], toast: 'The way north grinds open' }, chain1: { label: 'Pull the chain', wake: ['skeleton', 'skeleton'], toast: 'A lock falls somewhere' }, chain2: { label: 'Pull the chain', wake: ['skeleton', 'skeleton'], toast: 'A lock falls somewhere' }, chain3: { label: 'Pull the chain', wake: ['husk'], toast: 'A lock falls somewhere' } },
  champs: {
    sorrow: { id: 'bellback', elite: 'giant', name: 'Old Tollbell', hp: 330, call: 'The bell rings. Nobody is pulling the rope.', fall: 'The Seal of Sorrow breaks', after: 'The other seal is on the far side of the keep.', escort: ['skeleton'], loot: ['core_frost', 1] },
    iron: { id: 'husk', elite: 'molten', name: 'The Gaoler', hp: 300, call: 'Keys, dragging on stone. A great many keys.', fall: 'The Seal of Iron breaks', after: 'The other seal is on the far side of the keep. Then the court.', escort: ['skeleton'], loot: ['core_ember', 1] },
  },
  whispers: { 0: 'The gate closes behind you. No. It was never open.', 1: 'The floor breathes in.', 2: 'Somewhere in the wall, somebody is counting. They have reached you.', 3: 'Every pew is facing the door. Every pew is facing you.', 4: 'Eight beds. All of them still warm.', 5: '"Let me out," says an empty cell, quite politely.', 6: 'The cages are swinging. There is no wind.', 7: 'The gold has fingerprints on it. They go all the way round.' },
  lumi: 'Two wings, two seals, one very locked door. Left smells of candles. Right smells of... Let us start left. ...The door in the middle can wait. It looks like it is good at waiting.', ready: ['The gate falls', 'Behind it, somebody very large stands up.'],
};
