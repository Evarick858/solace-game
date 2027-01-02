// Buildings. Planning (where, how flat) uses only the seed; the blocks are stamped later, when a chunk asks for them.
import type { Structure, StructureKind } from './api';
import { B, type Biome, CS, H, HOME, PIT, PropType, SEA, SOLID_PROP, World, NEW_FAR, clamp, hash, inEve } from './world';
import { NEW_KINDS, PLACES, PLACE_NAME, PLACE_R, drySide, fits, placePad } from './places';
import { keepHalls } from './lairs';
import { BAY_R, bayPad, galleon } from './galleon';
import { NEST_R, nest, nestPad } from './nest';
import { PIT_Y, abyss } from './abyss';
import { CITY_R, kingdom } from './kingdom';
import { hamlet } from './hamlet';
import { hamlet2, walledTown } from './town';
import { CITADEL_R, citadel } from './citadel';
export { PLACE_USE } from './places';

/** side of the square that holds one beacon, in worlds made before 4.4 */ export const REGION = 88;
export interface Pad { r: number; blend: number; /** ground height at an offset; nat = the land already there, d = distance outside r */ h(dx: number, dz: number, nat: number, d: number): number; top?(dx: number, dz: number, h: number): number }
export interface Site { s: Structure; x: number; z: number; y: number; rot: number; pad: Pad; build(p: Stamp): void; done: Stamp | null; /** the region it answers to, when it stands outside of it */ reg?: [number, number] }
type Rect = [number, number, number, number];
interface Part { /** index, id pairs */ cells: number[]; props: { type: PropType; x: number; y: number; z: number; rot: number; links?: [number, number, number][] }[]; /** column, new ground height: keeps water out of hulls */ dry: number[] }

const C = [1, 0, -1, 0], S = [0, 1, 0, -1]; // same turning rule as Builder.add: at rot 0 a thing faces +v
/** A brush with its own origin and quarter turn: u = right, h = height above the floor, v = towards the front. */
export class Stamp {
  parts = new Map<string, Part>(); spots: Structure['spots'] = []; private n = 0;
  ox: number; oz: number; y: number; rot: number;
  constructor(public w: World, public site: Site) { this.ox = site.x; this.oz = site.z; this.y = site.y; this.rot = site.rot; }
  X(u: number, v: number) { return this.ox + u * C[this.rot] + v * S[this.rot]; }
  Z(u: number, v: number) { return this.oz - u * S[this.rot] + v * C[this.rot]; }
  /** next number of this building's own dice */
  rnd() { return hash(this.site.x * 7 + ++this.n, this.site.z, this.w.seed + 700); }
  int(a: number, b: number) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  /** steady noise per cell, for weathering */
  wear(u: number, h: number, v: number) { return hash(this.X(u, v) * 3 + h * 17, this.Z(u, v) * 5 - h * 29, this.w.seed + 701); }
  private part(x: number, z: number): Part { const k = Math.floor(x / CS) + ',' + Math.floor(z / CS); let p = this.parts.get(k); if (!p) this.parts.set(k, (p = { cells: [], props: [], dry: [] })); return p; }
  b(u: number, h: number, v: number, id: number) {
    const x = this.X(u, v), z = this.Z(u, v), y = this.y + h; if (y < 1 || y >= H) return;
    this.part(x, z).cells.push((y * CS + (z - Math.floor(z / CS) * CS)) * CS + (x - Math.floor(x / CS) * CS), id);
  }
  fill(u0: number, h0: number, v0: number, u1: number, h1: number, v1: number, id: number | ((u: number, h: number, v: number) => number)) {
    for (let h = h0; h <= h1; h++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const q = typeof id === 'number' ? id : id(u, h, v); if (q >= 0) this.b(u, h, v, q); }
  }
  p(type: PropType, u: number, h: number, v: number, rot = 0, links?: [number, number, number][]) { const x = this.X(u, v), z = this.Z(u, v), l = this.part(x, z).props, i = l.findIndex(q => q.x === x && q.z === z); if (i >= 0) l.splice(i, 1); l.push({ type, x, y: this.y + h, z, rot: (rot + this.rot) & 3, links }); }
  /** Keep a cell open for people: whatever solid thing ended up here goes. */
  clear(u: number, v: number) { const x = this.X(u, v), z = this.Z(u, v), l = this.part(x, z).props, i = l.findIndex(q => q.x === x && q.z === z); if (i >= 0 && SOLID_PROP[l[i].type] && l[i].y === this.y) l.splice(i, 1); this.b(u, 0, v, B.air); this.b(u, 1, v, B.air); }
  spot(type: string, u: number, h: number, v: number) { this.spots.push({ type, x: this.X(u, v) + 0.5, y: this.y + h, z: this.Z(u, v) + 0.5 }); }
  dry(u: number, v: number, h: number) { const x = this.X(u, v), z = this.Z(u, v); this.part(x, z).dry.push((z - Math.floor(z / CS) * CS) * CS + (x - Math.floor(x / CS) * CS), this.y + h); }
  /** Work in a turned, moved frame for a while. */
  at(u: number, v: number, rot: number, f: () => void) { const o = [this.ox, this.oz, this.rot]; const x = this.X(u, v), z = this.Z(u, v); this.ox = x; this.oz = z; this.rot = (this.rot + rot) & 3; f(); [this.ox, this.oz, this.rot] = o; }
  /** natural land height relative to the floor */
  land(u: number, v: number) { return this.w.landHeight(this.X(u, v), this.Z(u, v)) - this.y; }
}

const flat = (r: number, y: number, blend = 10): Pad => ({ r, blend, h: (_x, _z, nat, d) => { const e = Math.ceil(d); return d <= 0 ? y : clamp(nat, y - e, y + e); } });

/* ---------- names ---------- */
const NAME: Partial<Record<StructureKind, string[]>> = {
  beacon: ['Ember', 'Wren', 'Hollow', 'Maple', 'Thistle', 'Gull', 'Foxglove', 'Lantern', 'Marrow', 'Clover', 'Sorrow', 'Bramble', 'Widow', 'Honey', 'Raven', 'Cinder'],
  village: ['Little Oxley', 'Butterwick', 'Nettlecombe', 'Dunmarrow', 'Pebble End', 'Lower Snoring', 'Applegarth', 'Tansy Hollow', 'Crumbleford', 'Mossbeck', 'Goosegreen', 'Hobbleton'],
  camp: ['Cutpurse Camp', 'Rattlebone Camp', 'Sour Ale Camp', 'Three-Finger Camp', 'Mudboot Camp'],
  ruin: ['Ruins of Elennar', 'The Broken Choir', 'Moonfall Arches', 'Ruins of Ithil Vey', 'The Quiet Court'],
  greattree: ['Grandmother Oak', 'The Listening Tree', 'Old Hush', 'The Hundred Rings'],
  cavemouth: ['Drip Hole', 'The Yawning Door', 'Grumblecave', 'Glimmer Deep', 'Badger\'s Regret'],
  ...PLACE_NAME,
};
const TAIL = [' Beacon', ' Hill Beacon', ' Watch', ' Light'];

/* ---------- planning ---------- */
const LAND: { kind: StructureKind; name: string; near: number; far: number; r: number; /** how much ground it really takes; r only picks the spot, so old worlds keep theirs */ wide: number; tier: number }[] = [
  { kind: 'keep', name: 'Hollow Keep', near: 260, far: 320, r: 56, wide: 66, tier: 3 }, { kind: 'galleon', name: 'Drowned Galleon', near: 400, far: 485, r: 30, wide: BAY_R, tier: 4 }, { kind: 'nest', name: 'Dragon Nest', near: 565, far: 670, r: 34, wide: NEST_R, tier: 5 },
];
/** From 6.0 on the three great places lie a real journey away, each in its own direction. Nothing points to them but a bought map. */
const WILDS: Partial<Record<StructureKind, [number, number]>> = { keep: [1500, 2000], galleon: [2500, 3200], nest: [3500, 4500] };
const RADIUS: Record<string, number> = { beacon: 8, village: 21, camp: 9, ruin: 10, greattree: 11, cavemouth: 10, ...PLACE_R };

/** wide villages of 5.0 */ export const HAMLET_R = 38;
const CARDS: (StructureKind | 'cave' | 'far' | '')[] = ['village', 'village', 'cave', 'cave', 'ruin', 'camp', 'far', 'far', 'far', 'far', '', ''];

/** 6.0: of twelve squares ten hold nothing but their beacon. One of the other two gets a far place, one gets this. */
const RARE: (StructureKind | 'cave')[] = ['village', 'cave', 'ruin', 'camp', 'village', 'ruin', 'greattree', 'cave'];

/** the walled towns besides Highmere */ const TOWNS = ['Lower Candlewick', 'Saltmere Gate', 'Ravenhold', 'Winter Cross'];
/** every world has five of each of these; the pickiest choose first */ const SWORN: StructureKind[] = ['oasis', 'crystalspire', 'jungletemple', 'stilts', 'wreck', 'hotspring', 'observatory', 'giantbones', 'treehouse', 'caravan', 'fairyring', 'moonshrine', 'cavemouth', 'greattree', 'village', 'ruin', 'camp'];
/** how far from home the first, second ... of a kind is looked for */ const PACE = [700, 1600, 2500, 3300, 4100];

export class Planner {
  /** From 4.4 on the squares are four times as large, so there is open country between places. Older worlds keep theirs. */
  get side() { return this.w.gen < 4 ? REGION : this.w.gen < 6 ? REGION * 2 : REGION * 6; }
  /** From 5.0 on villages are wide enough to walk through. */
  private rad(kind: StructureKind) { return kind === 'village' && this.w.gen > 5 ? HAMLET_R : RADIUS[kind]; }
  private regions = new Map<string, Site[]>(); private big: Site[] | null = null; private nearKey = ''; private nearVal: Site[] = [];
  constructor(private w: World) {}

  private rough(x: number, z: number, r: number): [number, number, number] { // mean height, unevenness, wet share
    let sum = 0, lo = 99, hi = 0, wet = 0;
    for (let k = 0; k < 9; k++) { const q = k ? r * 0.9 : 0, h = this.w.genHeight(Math.round(x + Math.cos(k * 0.785) * q), Math.round(z + Math.sin(k * 0.785) * q)); sum += h; lo = Math.min(lo, h); hi = Math.max(hi, h); if (h <= SEA) wet++; }
    return [Math.round(sum / 9), hi - lo, wet / 9];
  }

  private make(kind: StructureKind, x: number, z: number, id: string, o: { name?: string; y?: number; rot?: number; r?: number; tier?: number; deep?: [number, number] } = {}): Site {
    const w = this.w, sp = w.findSpawn(), q = hash(x, z, w.seed + 801), list = NAME[kind], r = o.r ?? this.rad(kind), y = o.y ?? clamp(this.rough(x, z, r)[0], SEA + 1, 32), rot = o.rot ?? Math.floor(hash(x, z, w.seed + 802) * 4);
    const name = o.name ?? (list ? list[Math.floor(q * list.length)] + (kind === 'beacon' ? TAIL[Math.floor(q * 997) % TAIL.length] : '') : kind);
    const top = kind === 'beacon' ? 3 : 0;
    const s: Structure = { id, kind, name, x: x + 0.5, y: y + top, z: z + 0.5, r, biome: w.land(x, z), tier: o.tier ?? (w.gen > 10 ? w.zone(x, z) : clamp(1 + Math.floor(Math.hypot(x - sp[0], z - sp[2]) / (w.gen < 6 ? 85 : 190)), 1, 5)), spots: [] };
    const site: Site = { s, x, z, y, rot, pad: flat(r, y), build: () => {}, done: null };
    // spots come with the blocks, so asking for far away names and places stays cheap
    Object.defineProperty(s, 'spots', { enumerable: true, get: () => this.stamp(site).spots });
    site.build = kind === 'cavemouth' ? p => cavemouth(p, ...o.deep!) : BUILD[kind] ?? camp;
    if (kind === 'nest') site.pad = nestPad(w, site); else if (kind === 'galleon') site.pad = bayPad(w, site); else if (kind === 'cavemouth') site.pad = moundPad(site);
    else if (PLACES[kind]) { site.build = PLACES[kind]!; site.pad = placePad(w, site); }
    else if (kind === 'keep') site.pad.top = (dx, dz) => { const d = Math.hypot(dx, dz), e = hash(x + dx, z + dz, 848); return d > r + 2 + w.noise((x + dx) * 0.12, (z + dz) * 0.12, 847) * 9 + e * 2 ? 0 : e < 0.05 ? B.gloom_stone : e < 0.45 ? B.gloom_floor : B.ash_sand; }; // nothing grows near it
    else if (kind === 'greattree') site.pad.top = (dx, dz) => (dx * dx + dz * dz < 121 && hash(x + dx, z + dz, 811) < 0.8 ? B.forest : 0);
    return site;
  }

  /** The hand-placed part: home beacon, first village and the three great places. */
  private globals(): Site[] {
    if (this.big) return this.big;
    const w = this.w, [sx, , sz] = w.findSpawn(), out: Site[] = []; let best: [number, number, number] = [HOME + 23, HOME, 1e9], turn = hash(1, 2, w.seed + 820) * 6.283;
    for (let k = 0; k < 24; k++) for (const d of [21, 23.5, 26]) { const a = turn + k / 24 * 6.283, x = Math.round(sx - 0.5 + Math.cos(a) * d), z = Math.round(sz - 0.5 + Math.sin(a) * d); if (Math.min(x, z) < 10 || Math.max(x, z) > 77) continue; const [m, u, wet] = this.rough(x, z, 9), c = u + wet * 50 - m * 0.3 + hash(k, 1, w.seed); if (c < best[2]) best = [x, z, c]; }
    const [bx, bz] = best; out.push(this.make('beacon', bx, bz, 'beacon:0,0', { name: 'Firstlight Beacon' })); best = [bx, bz + 40, 1e9];
    for (let k = 0; k < 32; k++) for (const d of w.gen < 6 ? [35, 39, 43] : [56, 61, 66]) { const a = turn + k / 32 * 6.283, x = Math.round(bx + Math.cos(a) * d), z = Math.round(bz + Math.sin(a) * d); if (Math.hypot(x - sx, z - sz) < (w.gen < 6 ? 26 : 46)) continue; const [m, u, wet] = this.rough(x, z, this.rad('village')), c = u + wet * 60 - m * 0.2 + Math.hypot(x - HOME, z - HOME) * 0.12; if (c < best[2]) best = [x, z, c]; }
    out.push(this.make('village', best[0], best[1], 'village:0,0', { name: 'Little Oxley', tier: 1 }));
    turn = hash(3, 4, w.seed + 821) * 6.283;
    LAND.forEach((L, i) => {
      let b: [number, number, number] = [0, 0, 1e9]; const wild = w.gen > 10 ? WILDS[L.kind]! : null;
      for (let k = 0; k < (wild ? 110 : 40); k++) {
        const a = turn + hash(k, i, w.seed + 822) * 6.283, far6 = w.gen < 6 ? 1 : 1.6, d = wild ? wild[0] + hash(k, i, w.seed + 823) * (wild[1] - wild[0]) : (L.near + hash(k, i, w.seed + 823) * (L.far - L.near)) * far6, x = Math.round(sx + Math.cos(a) * d), z = Math.round(sz + Math.sin(a) * d);
        let far = 1e9; for (const o of out) far = Math.min(far, Math.hypot(o.x - x, o.z - z)); if (far < (w.gen < 6 ? 130 : wild ? 1100 : 300)) continue; if (wild && [[0, 0], [110, 0], [-110, 0], [0, 110], [0, -110]].some(([u, v]) => w.sea(x + u, z + v) > 0.1)) continue; // on the mainland: nobody has to sail there
        const [m, u, wet] = this.rough(x, z, L.r), ex = Math.abs(((x % this.side) + this.side) % this.side - this.side / 2), ez = Math.abs(((z % this.side) + this.side) % this.side - this.side / 2);
        const c = (L.kind === 'galleon' ? Math.abs(m - SEA) * 2 - Math.min(wet, 0.55) * 26 : u * 0.6 + wet * 22 + Math.abs(m - SEA - (L.kind === 'nest' ? 6 : 4))) + (ex + ez) * 0.04; // a middle spot leaves the region room for its beacon
        if (c < b[2]) b = [x, z, c];
      }
      const m = this.rough(b[0], b[1], L.r)[0];
      let rot = Math.floor(hash(i, 9, w.seed) * 4);
      if (L.kind === 'galleon') { let lo = 99; for (let k = 0; k < 4; k++) { let h = 0; for (let q = -12; q <= 12; q += 6) h += Math.min(SEA + 3, w.genHeight(b[0] + q * C[k] - 22 * S[k], b[1] - q * S[k] - 22 * C[k])); if (h / 5 < lo) { lo = h / 5; rot = k; } } } // the ship lies on the wettest side
      out.push(this.make(L.kind, b[0], b[1], L.kind, { name: L.name, tier: L.tier, r: L.wide, rot, y: L.kind === 'galleon' ? SEA + 1 : clamp(m, SEA + 2, SEA + 12) }));
    });
    { const city = w.gen < 6 ? CITY_R : CITADEL_R; // the kingdom: gentle ground, a fair walk from home; in worlds from before it existed it stands further out, where nobody has built yet
      const [lo, hi] = w.gen < 3 ? [330, 440] : w.gen < 4 ? [185, 260] : w.gen < 6 ? [270, 350] : [420, 540]; let b: [number, number, number] = [0, 0, 1e9]; turn = hash(7, 8, w.seed + 824) * 6.283;
      for (let k = 0; k < 90; k++) { const a = turn + hash(k, 1, w.seed + 825) * 6.283, d = lo + hash(k, 2, w.seed + 826) * (hi - lo), x = Math.round(sx + Math.cos(a) * d), z = Math.round(sz + Math.sin(a) * d); let far = 1e9; for (const o of out) far = Math.min(far, Math.hypot(o.x - x, o.z - z) - o.pad.r); if (far < city + (w.gen < 6 ? 24 : 200)) continue;
        const [m, u, wet] = this.rough(x, z, city), bio = w.land(x, z), c = u * 0.8 + wet * 30 + Math.abs(m - SEA - 4) + (bio === 'meadow' || bio === 'blossom' ? 0 : bio === 'forest' || bio === 'savanna' ? 3 : 9); if (c < b[2]) b = [x, z, c]; }
      if (b[2] < 1e9) out.push(this.make('kingdom', b[0], b[1], 'kingdom', { name: 'Highmere', tier: 1, r: city, rot: drySide(w, b[0], b[1], city, false), y: clamp(this.rough(b[0], b[1], city)[0], SEA + 2, SEA + (w.gen < 6 ? 7 : 5)) }));
    }
    if (w.gen > 11) TOWNS.forEach((name, i) => { // four more walled towns, each further out than the last
      const city = CITADEL_R; let b: [number, number, number] = [0, 0, 1e9]; turn = hash(i, 12, w.seed + 828) * 6.283;
      for (let wide = 0; wide < 3 && b[2] > 1e8; wide++) for (let k = 0; k < 120; k++) { const a = turn + hash(k, i + wide * 9, w.seed + 829) * 6.283, d = 1500 + i * 1000 + hash(k, i + 20 + wide * 9, w.seed + 829) * (800 + wide * 700), x = Math.round(sx + Math.cos(a) * d), z = Math.round(sz + Math.sin(a) * d); if (out.some(o => Math.hypot(o.x - x, o.z - z) < 700 - wide * 200) || [[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]].some(([u, v]) => w.sea(x + u, z + v) > 0.1)) continue;
        const [m, u, wet] = this.rough(x, z, city), c = u * 0.8 + wet * 30 + Math.abs(m - SEA - 4) + Math.abs(d - 1900 - i * 1000) * 0.002; if (c < b[2]) b = [x, z, c]; }
      if (b[2] < 1e9) out.push(this.make('kingdom', b[0], b[1], 'kingdom:' + (i + 2), { name, tier: w.zone(b[0], b[1]), r: city, rot: drySide(w, b[0], b[1], city, false), y: clamp(this.rough(b[0], b[1], city)[0], SEA + 2, SEA + 5) }));
    });
    for (const L of out.filter(o => o.pad.r > 40)) { // no room for a beacon inside: it stands watch just outside, and still belongs to that region
      const rx = Math.floor(L.x / this.side), rz = Math.floor(L.z / this.side), t0 = hash(L.x, L.z, w.seed + 827) * 6.283; let b: [number, number, number] = [L.x, L.z, 1e9];
      for (let k = 0; k < 28; k++) for (const e of [13, 17]) { const a = t0 + k / 28 * 6.283, d = L.pad.r + e, x = Math.round(L.x + Math.cos(a) * d), z = Math.round(L.z + Math.sin(a) * d); let gap = 1e9; for (const o of out) gap = Math.min(gap, Math.hypot(o.x - x, o.z - z) - o.pad.r); if (gap < 10) continue; const [m, u, wet] = this.rough(x, z, 8), [fx, fz] = [S[L.rot], C[L.rot]], c = u * 0.7 + wet * 30 + Math.max(0, m - SEA - 14) - (fx * Math.cos(a) + fz * Math.sin(a)) * 3; if (c < b[2]) b = [x, z, c]; }
      const s = this.make('beacon', b[0], b[1], `beacon:${rx},${rz}${w.gen < 4 ? '' : ':' + L.s.kind}`, { tier: L.s.tier }); s.reg = [rx, rz]; out.push(s);
    }
    return (this.big = out);
  }

  /* ---------- what every world has (worlds made since 6.12.1) ---------- */
  private sworn: Map<string, Site> | null = null;
  /** Five of every kind of place, the first ones nearer home, each in a square of its own and never in two squares side by side. Worked out once; the order never changes. */
  private promises(): Map<string, Site> {
    if (this.sworn) return this.sworn; const out = (this.sworn = new Map<string, Site>()), w = this.w, side = this.side, big = this.globals(), N = Math.ceil(7600 / side), cells: [number, number, number][] = [];
    for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) { const d = Math.hypot((i + 0.5) * side - HOME, (j + 0.5) * side - HOME); if (d > 7600 || (i === 0 && j === 0) || big.some(b => (b.reg ? b.reg[0] === i && b.reg[1] === j : Math.floor(b.x / side) === i && Math.floor(b.z / side) === j))) continue; cells.push([i, j, d + hash(i, j, w.seed + 898) * 500]); }
    const lands = new Map<string, Set<Biome>>(), landsOf = (i: number, j: number) => { const k = i + ',' + j; let s = lands.get(k); if (!s) { s = new Set(); for (let q = 0; q < 9; q++) s.add(w.land(Math.round((i + 0.2 + (q % 3) * 0.3) * side), Math.round((j + 0.2 + Math.floor(q / 3) * 0.3) * side))); lands.set(k, s); } return s; };
    for (let n = 0; n < 5; n++) { const want = PACE[n], near = cells.slice().sort((a, b) => Math.abs(a[2] - want) - Math.abs(b[2] - want));
      for (const kind of n ? SWORN : [...SWORN.slice(12), ...SWORN.slice(0, 12)]) { // closest to home: what a beginner needs
        // first with room on all sides and a spot it likes; if the world is stingy, closer together; in the end any dry place will do
        for (let pass = 0, done = false; pass < 4 && !done; pass++) for (const [i, j] of near) {
          const k = i + ',' + j; if (out.has(k)) continue; let crowd = false; for (let b = -1; b <= 1 && !crowd; b++) for (let a = -1; a <= 1; a++) { const o = (a || b) && out.get(i + a + ',' + (j + b)); if (o && (pass === 0 || (pass === 1 && (!a || !b)) || o.s.kind === kind)) { crowd = true; break; } } if (crowd && pass < 3) continue;
          const s = this.settle(kind, i, j, pass, pass < 2 ? landsOf(i, j) : null); if (s) { out.set(k, s); done = true; break; }
        }
      } }
    return out;
  }
  private settle(kind: StructureKind, rx: number, rz: number, pass: number, lands: Set<Biome> | null): Site | null {
    const w = this.w, X = rx * this.side, Z = rz * this.side, id = `${kind}:${rx},${rz}`, big = this.globals(), i = SWORN.indexOf(kind); let n = 0; const rnd = () => hash(rx * 149 + ++n, rz * 23 + i * 7, w.seed + 899), gapTo = (x: number, z: number, r: number) => { let m = 1e9; for (const o of big) m = Math.min(m, Math.hypot(o.x - x, o.z - z) - o.pad.r - r); return m; };
    if (kind === 'cavemouth') { const l: Site[] = []; this.dig(l, X, Z, rx, rz, rnd, gapTo); return l[0] && w.sea(l[0].x, l[0].z) < 0.1 ? l[0] : null; }
    const own = PLACE_R[kind], r = own ?? this.rad(kind); if (own && lands && ![...lands].some(b => fits(kind, b, SEA + 6, 0, kind === 'wreck' ? 0.45 : 0) > 0 || kind === 'wreck' || kind === 'stilts' || kind === 'hotspring' || kind === 'oasis')) return null; if (own && lands && (kind === 'hotspring' || kind === 'oasis') && ![...lands].some(b => fits(kind, b, SEA + 2, 0, 0) > 0)) return null;
    let best: [number, number, number] | null = null; const e = Math.max(40, r + 6);
    for (let q = 0; q < 36; q++) {
      const x = X + e + Math.floor(rnd() * (this.side - 2 * e)), z = Z + e + Math.floor(rnd() * (this.side - 2 * e)), sea = w.sea(x, z); if (sea > (kind === 'wreck' ? 0.6 : 0.05) || gapTo(x, z, r) < 90) continue; const [m, u, wet] = this.rough(x, z, own ? 11 : r); let c: number;
      if (own) { c = fits(kind, w.land(x, z), m, u, wet); if (c < (pass < 2 ? 1 : pass < 3 ? -3 : -30)) continue; c = -c; }
      else { c = u + wet * 30 + Math.max(0, m - SEA - 14); if (kind === 'greattree') { const b = w.land(x, z); c += (b === 'desert' || b === 'snow' ? 40 : 0) + Math.max(0, SEA + 3 - m) * 4; } if (c > (kind === 'village' ? 15 : 13) + pass * 8) continue; }
      if (!best || c < best[2]) best = [x, z, c];
    }
    if (!best) return null; const [x, z] = best; return own ? this.raise(kind, x, z, id) : this.make(kind, x, z, id);
  }
  /** one of the places of 4.0, at its own height and turned the right way */
  private raise(kind: StructureKind, x: number, z: number, id: string): Site { const w = this.w, [m] = this.rough(x, z, 11); return this.make(kind, x, z, id, { y: ['hotspring', 'oasis', 'stilts', 'wreck'].includes(kind) ? SEA + 1 : clamp(m + (kind === 'observatory' ? 1 : 0), SEA + 1, kind === 'observatory' ? 29 : 27), rot: drySide(w, x, z, PLACE_R[kind]!, kind === 'stilts' || kind === 'wreck') }); }

  private deep: Site | null = null;
  /** the one place that is not on any map */
  abyss(): Site { return (this.deep ??= this.make('abyss', PIT.x, PIT.z, 'abyss', { name: 'Where You Were Not', y: PIT_Y, rot: 0, r: 130, tier: 5 })); }

  private region(rx: number, rz: number): Site[] {
    const k = rx + ',' + rz; let l = this.regions.get(k); if (l) return l;
    const w = this.w, big = this.globals(), X = rx * this.side, Z = rz * this.side, home = rx === 0 && rz === 0, ring = Math.max(Math.abs(rx), Math.abs(rz)) === 1; let n = 0;
    const rnd = () => hash(rx * 101 + ++n, rz * 7, w.seed + 830);
    l = big.filter(b => (b.reg ? b.reg[0] === rx && b.reg[1] === rz : Math.floor(b.x / this.side) === rx && Math.floor(b.z / this.side) === rz)); this.regions.set(k, l);
    const free = (x: number, z: number, r: number) => { let m = Math.hypot(x - HOME, z - HOME) - 16 - r; for (const o of big) m = Math.min(m, Math.hypot(o.x - x, o.z - z) - o.pad.r - r); for (const o of l!) m = Math.min(m, Math.hypot(o.x - x, o.z - z) - o.pad.r - r); return m; };
    const place = (kind: StructureKind, tries: number, must = false) => {
      const r = this.rad(kind), edge = kind === 'beacon' && w.gen >= 4 ? (w.gen > 5 ? 150 : 40) : r + 3; /* towers keep to the middle, so two never crowd each other */ let best: [number, number, number] | null = null;
      for (let q = 0; q < tries; q++) {
        const x = X + edge + Math.floor(rnd() * (this.side - 2 * edge)), z = Z + edge + Math.floor(rnd() * (this.side - 2 * edge)), gap = free(x, z, r); if (gap < (w.gen < 4 ? 5 : w.gen < 6 ? 28 : 110) && !must) continue;
        const [m, u, wet] = this.rough(x, z, r), b = w.baseBiome(x, z); let c = u * (kind === 'beacon' ? 0.7 : 1) + wet * 30 + (gap < 5 ? (5 - gap) * 50 : 0) + (w.gen > 5 && gap < 110 ? 40 + (110 - gap) * 2 : 0) + Math.max(0, m - SEA - 14);
        if (kind === 'greattree') c += (b === 'desert' || b === 'snow' ? 40 : 0) + Math.max(0, SEA + 3 - m) * 4;
        if (!best || c < best[2]) best = [x, z, c];
      }
      if (best && (must || best[2] < (kind === 'village' ? 15 : 13))) l!.push(this.make(kind, best[0], best[1], `${kind}:${rx},${rz}`));
    };
    const sworn = w.gen > 11 ? this.promises().get(k) : undefined; if (sworn) l.push(sworn); // first, so that the beacon keeps its distance
    const wide = w.gen >= 4; if (!l.some(s => s.s.kind === 'beacon')) place('beacon', 40, true);
    if (w.gen > 5) { this.lone(l, X, Z, rx, rz, rnd, free, place); return l; }
    if (!home && !l.some(s => s.pad.r > 25)) { if (rnd() < (wide ? 0.34 : 0.18)) place('village', 24); }
    const tree = hash(5, 5, w.seed) < 0.5 ? 1 : -1; // one great tree always stands next door
    if (rnd() < (wide ? 0.1 : 0.07) || (rx === tree && rz === 0)) place('greattree', 40);
    if (rnd() < (wide ? 0.5 : 0.8) || home) this.dig(l, X, Z, rx, rz, rnd, free);
    if (rnd() < (ring ? 0.35 : 0.25)) place('ruin', 14);
    if (!home && rnd() < (wide ? 0.24 : 0.27)) place('camp', 14);
    this.fresh(l, X, Z, rx, rz);
    return l;
  }

  /** From 5.0 on: open country. Besides its beacon a square holds one place or none, dealt like cards to every 4 x 3 squares so that nothing stays away for long. */
  private lone(l: Site[], X: number, Z: number, rx: number, rz: number, rnd: () => number, free: (x: number, z: number, r: number) => number, place: (k: StructureKind, tries: number) => void) {
    const w = this.w; if (rx === 0 && rz === 0) { if (!l.some(s => s.s.kind === 'cavemouth')) this.dig(l, X, Z, rx, rz, rnd, free, 260); return; } // the way down to the first copper is never far
    if (l.some(s => s.pad.r > 25 || s.s.kind !== 'beacon')) return; if (w.gen > 11) { if (Math.hypot((rx + 0.5) * this.side - HOME, (rz + 0.5) * this.side - HOME) < 5600) return; const P = this.promises(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (P.has(rx + i + ',' + (rz + j))) return; } /* in here, and right beside it, only what was promised */ if (w.gen > 10) { const k = this.rare(rx, rz); if (k === 'cave') this.dig(l, X, Z, rx, rz, rnd, free); else if (k === 'far') this.fresh(l, X, Z, rx, rz); else if (k) place(k, 60); return; } if (rz === 0 && rx === (hash(5, 5, w.seed) < 0.5 ? 1 : -1)) { place('greattree', 60); return; }
    const card = this.card(rx, rz); if (!card) return; // where the next squares are the same land, only one of them keeps its place
    const mid = (i: number, j: number) => w.land(Math.round((i + 0.5) * this.side), Math.round((j + 0.5) * this.side)), own = mid(rx, rz), luck = hash(rx * 7, rz * 13, w.seed + 891);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && this.card(rx + i, rz + j) && mid(rx + i, rz + j) === own && hash((rx + i) * 7, (rz + j) * 13, w.seed + 891) > luck) return;
    if (card === 'cave') this.dig(l, X, Z, rx, rz, rnd, free); else if (card === 'far') this.fresh(l, X, Z, rx, rz); else if (card) place(card, 40);
  }

  /** 6.0: what a square holds besides its beacon, mostly nothing. Two of every 4 x 3 squares are chosen, never side by side with each other. */
  private rare(rx: number, rz: number): StructureKind | 'cave' | 'far' | '' {
    const w = this.w, bx = Math.floor(rx / 4), bz = Math.floor(rz / 3), seat = rx - bx * 4 + (rz - bz * 3) * 4, a = Math.floor(hash(bx * 43, bz * 61, w.seed + 895) * 12), b = (a + 5 + Math.floor(hash(bx * 47, bz * 67, w.seed + 896) * 3)) % 12;
    return seat === a ? 'far' : seat === b ? RARE[Math.floor(hash(bx * 53, bz * 71, w.seed + 897) * RARE.length)] : '';
  }
  private card(rx: number, rz: number) { const w = this.w, bx = Math.floor(rx / 4), bz = Math.floor(rz / 3), seat = rx - bx * 4 + (rz - bz * 3) * 4; return CARDS.map((k, i) => [hash(bx * 41 + i, bz * 59, w.seed + 890), k] as const).sort((a, b) => a[0] - b[0])[seat][1]; }

  /** The places of 4.0: chosen after everything else, with dice of their own, so nothing older ever moves. At most two per region. */
  private fresh(l: Site[], X: number, Z: number, rx: number, rz: number) {
    const w = this.w, big = this.globals(), old = l.length, dice = (a: number, b: number) => hash(rx * 131 + a, rz * 17 + b, w.seed + 870), last = w.gen === 1 ? NEW_FAR + 30 : 108; // far enough that not even their slopes touch the land around home
    if (Math.hypot(X + this.side / 2 - HOME, Z + this.side / 2 - HOME) + (w.gen < 4 ? 62 : 125) < last) return;
    // kinds are dealt like cards to every 4 x 3 regions, so none of them stays away for long
    const bx = Math.floor(rx / 4), bz = Math.floor(rz / 3), seat = rx - bx * 4 + (rz - bz * 3) * 4, deck = NEW_KINDS.map((k, i) => [hash(bx * 37 + i, bz * 53, w.seed + 871), k] as const).sort((a, b) => a[0] - b[0]), dealt = [deck[seat][1], deck[(seat + 5) % 12][1]], wide = w.gen >= 4;
    for (let turn = 0; turn < 2; turn++) {
      if (turn && (w.gen > 5 || dice(9, turn) > (wide ? 0.3 : 0.5))) break; let best: [number, number, StructureKind, number] | null = null;
      for (let q = 0; q < 30; q++) {
        const x = X + 16 + Math.floor(dice(q, 2 + turn) * (this.side - 32)), z = Z + 16 + Math.floor(dice(q, 5 + turn) * (this.side - 32)); if (Math.hypot(x - HOME, z - HOME) < last) continue;
        let gap = 99; for (const o of big) gap = Math.min(gap, Math.hypot(o.x - x, o.z - z) - o.pad.r); l.forEach((o, i) => { gap = Math.min(gap, Math.hypot(o.x - x, o.z - z) - o.pad.r - (o.s.kind === 'cavemouth' ? 7 : i < old ? 0 : 6)); }); if (gap < (w.gen > 5 ? 90 : wide ? 38 : 14)) continue; // a cave's way down reaches behind its door
        const [m, u, wet] = this.rough(x, z, 11), b = w.land(x, z);
        NEW_KINDS.forEach((k, i) => { if (gap < PLACE_R[k]! + 6 || x < X + PLACE_R[k]! + 4 || z < Z + PLACE_R[k]! + 4 || x > X + this.side - PLACE_R[k]! - 5 || z > Z + this.side - PLACE_R[k]! - 5 || l.some(o => o.s.kind === k)) return; const f = fits(k, b, m, u, wet), c = f + (f > -20 ? dice(i, 8 + turn) * 5 + (k === dealt[turn] ? 8 : 0) : 0); if (f > -20 && c > 4 && (!best || c > best[3])) best = [x, z, k, c]; });
      }
      if (!best) continue; const [x, z, kind] = best as [number, number, StructureKind, number], [m] = this.rough(x, z, 11), r = PLACE_R[kind]!;
      l.push(this.make(kind, x, z, `${kind}:${rx},${rz}`, { y: ['hotspring', 'oasis', 'stilts', 'wreck'].includes(kind) ? SEA + 1 : clamp(m + (kind === 'observatory' ? 1 : 0), SEA + 1, kind === 'observatory' ? 29 : 27), rot: drySide(w, x, z, r, kind === 'stilts' || kind === 'wreck') }));
    }
  }

  /** Look for a deep cave big enough to be worth a door, and a straight way down to it. */
  private dig(l: Site[], X: number, Z: number, rx: number, rz: number, rnd: () => number, free: (x: number, z: number, r: number) => number, side = this.side) {
    const w = this.w;
    for (let q = 0, looked = 0; q < 90 && looked < 5; q++) {
      const px = X + 14 + Math.floor(rnd() * (side - 28)), pz = Z + 14 + Math.floor(rnd() * (side - 28)), c = w.cave(px, pz, w.genHeight(px, pz)); if (!c) continue;
      const f = c & 255;
      for (let rot = 0; rot < 4; rot++) {
        const ex = (len: number) => px + S[rot] * len, ez = (len: number) => pz + C[rot] * len;
        for (let len = 5; len < 15; len++) {
          const x = ex(len), z = ez(len), g = w.genHeight(x, z); if (g <= SEA || g - f + 1 !== len) continue;
          if (x < X + 13 || z < Z + 13 || x > X + this.side - 14 || z > Z + this.side - 14 || free(x, z, 10) < (w.gen < 4 ? 4 : w.gen < 6 ? 24 : 40) || w.genHeight(x + S[rot] * 4, z + C[rot] * 4) <= SEA || Math.abs(w.genHeight(x + S[rot] * 5, z + C[rot] * 5) - g) > 3) continue;
          let roofed = true; // the way down must stay under solid ground
          for (let i = 2; i <= len + 2 && roofed; i++) for (const u of [-2, 0, 2]) { const h = w.genHeight(x - S[rot] * i + u * C[rot], z - C[rot] * i - u * S[rot]); if (h <= SEA || (i > 7 && h < g - Math.min(i, len - 1) + 6)) roofed = false; }
          if (!roofed) continue;
          looked++; if (this.room(px, pz) < 160) break;
          l.push(this.make('cavemouth', x, z, `cavemouth:${rx},${rz}`, { rot, y: g, deep: [f - g, len] })); return;
        }
      }
    }
  }
  private room(x: number, z: number): number { // walkable cave cells reachable from here, counted up to 160
    const w = this.w, seen = new Set<number>([0]), list: [number, number, number][] = [[x, z, w.cave(x, z, w.genHeight(x, z)) & 255]];
    for (let i = 0; i < list.length && list.length < 160; i++) for (let k = 0; k < 4; k++) {
      const a = list[i][0] + C[k], b = list[i][1] + S[k], key = (a - x) * 1000 + (b - z); if (seen.has(key)) continue; seen.add(key);
      const c = w.cave(a, b, w.genHeight(a, b)); if (c && Math.abs((c & 255) - list[i][2]) < 2) list.push([a, b, c & 255]);
    }
    return list.length;
  }

  /** Everything that shapes the ground inside a rectangle of cells. */
  near(x0: number, z0: number, x1: number, z1: number): Site[] {
    if (inEve(x0, z0)) return this.w.eve.near(x0, z0, x1, z1); const M = 100, a = Math.floor((x0 - M) / this.side), b = Math.floor((x1 + M) / this.side), c = Math.floor((z0 - M) / this.side), d = Math.floor((z1 + M) / this.side), out: Site[] = [];
    const key = a + ',' + b + ',' + c + ',' + d; if (key !== this.nearKey) { const all: Site[] = []; for (let r = c; r <= d; r++) for (let q = a; q <= b; q++) all.push(...this.region(q, r)); this.nearKey = key; this.nearVal = all; }
    for (const s of this.nearVal) { const R = s.pad.r + s.pad.blend + 1, dx = Math.max(x0 - s.x, 0, s.x - x1), dz = Math.max(z0 - s.z, 0, s.z - z1); if (dx * dx + dz * dz <= R * R) out.push(s); }
    return out;
  }
  stamp(s: Site): Stamp { if (!s.done) { s.done = new Stamp(this.w, s); s.build(s.done); } return s.done; }
  around(x: number, z: number, radius: number): Structure[] {
    const R = radius + 84, out: [number, Structure][] = [];
    for (let r = Math.floor((z - R) / this.side); r <= Math.floor((z + R) / this.side); r++) for (let q = Math.floor((x - R) / this.side); q <= Math.floor((x + R) / this.side); q++) for (const { s } of this.region(q, r)) { const d = Math.hypot(s.x - x, s.z - z); if (d <= radius + s.r) out.push([d, s]); }
    return out.sort((a, b) => a[0] - b[0]).map(o => o[1]);
  }
  beacon(x: number, z: number): Structure { for (const b of this.globals()) if (b.reg && b.s.kind === 'beacon' && Math.hypot(b.x - x, b.z - z) < 12) return b.s; return this.region(Math.floor(x / this.side), Math.floor(z / this.side)).filter(s => s.s.kind === 'beacon').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0].s; }
  /** quarter turns of a building */
  rotOf(s: Structure): number { return s.kind === 'abyss' ? 0 : this.region(Math.floor(s.x / this.side), Math.floor(s.z / this.side)).find(o => o.s === s)?.rot ?? this.globals().find(o => o.s === s)?.rot ?? 0; }
  landmarks(): Structure[] { return this.globals().filter(s => s.pad.r > 25).map(s => s.s); }
}

/* ---------- shaped ground ---------- */
export const local = (s: Site, dx: number, dz: number): [number, number] => [dx * C[s.rot] - dz * S[s.rot], dx * S[s.rot] + dz * C[s.rot]];

/** A rocky hump behind the doorway, level ground before it. */
function moundPad(s: Site): Pad {
  const y = s.y, hump = (u: number, v: number) => y + 6 - Math.max(0, Math.hypot(u, v + 4) - 3.4) * 1.05 + (hash(s.x + u, s.z + v, 844) < 0.25 ? 1 : 0);
  return {
    r: 10, blend: 0,
    h: (dx, dz, nat) => { const [u, v] = local(s, dx, dz); if (v <= 0) return Math.max(nat, Math.floor(hump(u, v))); const e = Math.max(Math.abs(u) - 4, v - 3, 0); return clamp(nat, y - e, y + e); },
    top: (dx, dz, g) => { const [u, v] = local(s, dx, dz); return v <= 0 && g > y + 1 && Math.hypot(u, v + 4) < 8 ? (hash(s.x + dx, s.z + dz, 845) < 0.25 ? B.mossy_brick : B.stone) : 0; },
  };
}

/* ---------- the buildings ---------- */
const old = (p: Stamp, moss = 0.35) => (u: number, h: number, v: number) => (p.wear(u, h, v) < moss ? B.mossy_brick : B.stone_brick);

function beacon(p: Stamp) {
  const br = old(p), oct = (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.72);
  for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) {
    const o = oct(u, v), stair = Math.min(Math.abs(u), Math.abs(v)) <= 1;
    if (o <= 7 && o > 6 && (stair || p.wear(u, 0, v) < 0.6)) p.b(u, -1, v, stair ? B.paver : br(u, -1, v));
    for (let k = 0; k < 3; k++) if (o <= 6 - k * 1.5) p.b(u, k, v, stair && o > 1 ? (k & 1 ? B.slate : B.marble) : k === 2 && o > 2 ? B.paver : br(u, k, v));
  }
  for (const [a, b] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) { const t = p.int(2, 5); for (let k = 0; k < t; k++) { const o = k > 1 ? Math.sign(a) : 0, q = k > 1 ? Math.sign(b) : 0; p.b(a + o, k, b + q, k === t - 1 && t > 3 ? B.slate : k === 2 ? B.marble : br(a, k, b)); if (k === 2) p.b(a, k, b, B.stone_brick); } } // tusks of stone, leaning away from the light
  p.p('beacon', 0, 3, 0); p.p('sign', 2, 0, 7); p.spot('sign', 2, 0, 7);
  p.spot('npc', -2, 0, 7); for (const [a, b] of [[7, 5], [-7, 5], [0, -7]]) p.spot('enemy', a, 0, b);
}

/* ---------- the lantern-keepers' village ---------- */
export interface Style { wall: number; base: number; roof: number; band: number; swirl?: boolean }
/** How high a swept roof stands above its eaves, by the distance in from its rim: shallow at the skirt, steep towards the tip. */
const SWEEP = [0.95, 1.85, 2.55, 3.25, 3.95, 4.6, 5.3];
const lift = (t: number) => { let k = 0; while (k < SWEEP.length && t >= SWEEP[k]) k++; return k; };
/** A hollow roof over any round-ish plan. rho = distance from the middle in the plan's own measure, R = its rim. */
export function sweep(p: Stamp, rho: (u: number, v: number) => number, R: number, h0: number, st: Style, reach: number, up = lift) {
  const top = (u: number, v: number) => { const t = R - rho(u, v); return t < 0 ? -1 : h0 + up(t); };
  for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
    const t = top(u, v); if (t < 0) continue; let lo = t; for (let k = 0; k < 4; k++) { const n = top(u + C[k], v + S[k]); if (n >= 0) lo = Math.min(lo, n + 1); }
    for (let h = lo; h <= t; h++) p.b(u, h, v, (st.swirl ? Math.floor((Math.atan2(v, u) / 6.283 + 1) * 6 + (h - h0) * 0.55) % 2 === 0 : (h - h0) % 3 === 1) ? st.band : st.roof);
  }
  return top;
}
/** Round (or drop-shaped) walls on a ring of stone. gap = half width of the way in at the front. */
export function walls(p: Stamp, rho: (u: number, v: number) => number, R: number, st: Style, reach: number, front: number, gap: number, win: [number, number][], tall = 3) {
  const inn = (u: number, v: number) => rho(u, v) <= R;
  for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
    if (!inn(u, v)) continue; const edge = !inn(u + 1, v) || !inn(u - 1, v) || !inn(u, v + 1) || !inn(u, v - 1); p.b(u, -1, v, edge ? B.stone_brick : (u * u + v * v) % 5 === 0 ? B.timber : B.plank); if (!edge) { for (let h = 0; h < tall + 1; h++) p.b(u, h, v, B.air); continue; }
    const door = v === front && Math.abs(u) <= gap, post = v === front && Math.abs(u) === gap + 1, w = win.some(q => q[0] === u && q[1] === v);
    for (let h = 0; h < tall; h++) p.b(u, h, v, door ? (h < (gap ? 3 : 2) ? B.air : B.timber) : post ? B.timber : h === 0 ? st.base : w && h === 1 ? (st.swirl ? B.stained_glass : B.glass) : st.wall);
  }
}
export const ring = (u: number, v: number) => Math.hypot(u, v);
/** The plan of a drop of water: round in front, drawn out to a tail behind. */
const drop = (u: number, v: number) => (v >= 0 ? Math.hypot(u, v) : Math.hypot(u * (1 - v / 16), v * 0.55));
/** A flue that has settled over the years. */
function chimney(p: Stamp, u: number, v: number, s: number, top: number) { p.fill(u, 0, v, u, top - 3, v, B.stone_brick); p.fill(u + s, top - 3, v, u + s, top - 1, v, B.stone_brick); p.b(u + s, top, v, B.slate); }

export type House = 'kitchen' | 'forge' | 'hall' | 'home';
/** All face +v. The middle stays free for sleepers, the way from door to middle too. */
export function house(p: Stamp, kind: House, st: Style, k: number) {
  if (kind === 'hall') { // the long hall, tail to the wind
    walls(p, drop, 4.4, st, 9, 4, 1, [[4, 1], [-4, 1], [4, -1], [-4, -1], [3, -3], [-3, -3], [2, -5], [-2, -5]]); sweep(p, drop, 5.5, 3, st, 10); p.p('finial', 0, 10, 0);
    for (const s of [-1, 1]) { p.p('bench', s * 3, 0, 1, s > 0 ? 3 : 1); p.p('shelf', s * 3, 0, -1, s > 0 ? 3 : 1); p.p('banner', s * 3, 0, 5); p.p('niche', s * 2, 0, 5); } p.p('roundtable', 1, 0, -3); p.p('stool', -1, 0, -3); p.p('bed', 1, 0, -5); p.p('table', -1, 0, -5); p.p('lantern', 0, 0, -6); p.p('chest', 0, 0, -4); p.p('rug', 0, 0, 2); p.spot('chest', 0, 0, -4);
    p.spot('door', 0, 0, 4); p.spot('npc', 1, 0, 6); p.spot('home', 0, 0, 0); return;
  }
  const f = kind === 'forge';
  walls(p, ring, 3.4, st, 4, 3, f ? 1 : 0, f ? [[3, 0], [-3, 0]] : [[3, 0], [-3, 0], [2, -2], [-2, -2], [2, 2], [-2, 2]]); sweep(p, ring, 4.45, 3, st, 5); p.p('finial', 0, 9, 0);
  if (kind !== 'home') chimney(p, 0, -4, k & 1 ? 1 : -1, f ? 9 : 8);
  if (f) { p.p('forge', 0, 0, -2); p.p('bed', -2, 0, 0, 1); p.p('barrel', 2, 0, -1); p.p('crate', 2, 0, 0); p.p('lantern', -1, 0, -2); p.p('barrel', 4, 0, 3); p.p('crate', -3, 0, 4); p.p('niche', 2, 0, 3); p.p('niche', -2, 0, 3); }
  else if (kind === 'kitchen') { p.p('oven', 0, 0, -2); p.p('potrack', -1, 0, -2); p.p('table', 2, 0, 0, 3); p.p('bed', -2, 0, 0, 1); p.p('lantern', 1, 0, -2); p.p('crate', 2, 0, 1); p.p('barrel', 2, 0, -1); p.p('shelf', -2, 0, -1, 1); p.p('awning', 0, 0, 4); p.p('campfire', 4, 0, 4); p.p('stool', 5, 0, 5); p.p('haystack', -4, 0, 3); }
  else { p.p('bed', k & 1 ? -1 : 1, 0, -2); p.p('shelf', 0, 0, -2); p.p('lantern', k & 1 ? 1 : -1, 0, -2); p.p('table', 2, 0, k & 1 ? 0 : -1, 3); p.p('chair', 2, 0, 1, 3); p.p(k % 3 ? 'barrel' : 'crate', -2, 0, 1); p.p(k % 3 === 1 ? 'easel' : k % 3 ? 'roundtable' : 'planter', -2, 0, 0, 1); p.p('rug', 0, 0, 1); p.p('awning', 0, 0, 4); p.p(k & 1 ? 'windchime' : 'planter', 3, 0, 4); p.p('flowerpot', -2, 0, 4); }
  p.spot('door', 0, 0, 3); p.spot('npc', 1, 0, 5); p.spot('home', 0, 0, 0);
}

/** Plan of a village: one plaza with a lantern tree, everything else in a ring of sectors around it. */
function village(p: Stamp) {
  const b = p.site.s.biome, hot = b === 'desert', cold = b === 'snow', way = p.rnd() < 0.5 ? 1 : -1, turn = p.int(0, 3) * 90 + p.int(-7, 7), lane = new Set<string>(), solid: [number, number, number][] = [];
  const S2 = (wall: number, base: number, roof: number, band: number, swirl = false): Style => ({ wall, base, roof, band, swirl });
  const looks: Style[] = hot ? [S2(B.plaster_cream, B.stone_brick, B.roof_amber, B.wool), S2(B.stone_brick, B.slate, B.roof_red, B.roof_amber), S2(B.plaster_rose, B.stone_brick, B.roof_teal, B.wool, true), S2(B.plaster_cream, B.stone_brick, B.thatch, B.roof_red), S2(B.plaster_rose, B.stone_brick, B.roof_amber, B.roof_teal)]
    : cold ? [S2(B.plaster_cream, B.slate, B.roof_red, B.wool), S2(B.stone_brick, B.slate, B.roof_blue, B.roof_teal), S2(B.plaster_sky, B.slate, B.roof_plum, B.wool, true), S2(B.plaster_sky, B.slate, B.roof_blue, B.wool), S2(B.plaster_rose, B.slate, B.roof_teal, B.wool)]
      : [S2(B.plaster_cream, B.stone_brick, B.thatch, B.roof_red), S2(B.stone_brick, B.slate, B.roof_blue, B.roof_teal), S2(B.plaster_sky, B.stone_brick, B.roof_teal, B.wool, true), S2(B.plaster_rose, B.stone_brick, B.roof_plum, B.wool), S2(B.plaster_sage, B.stone_brick, B.roof_red, B.roof_amber)];
  // who sits where: sector width in degrees and distance from the middle
  const plan: [string, number, number][] = [['hall', 48, 11.5], ['home', 42, 13.5], ['garden', 38, 13.5], ['kitchen', 42, 13.2], ['market', 40, 10.5], ['forge', 42, 13.4], ['mill', 28, 15.5], ['home2', 42, 13.5], ['deck', 36, 12.8]];
  const at = new Map<string, [number, number, number]>(); let deg = turn - 24 * way; for (const [k, w, d] of plan) { const a = (deg + w / 2 * way) * Math.PI / 180; deg += w * way; const u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d); at.set(k, [u, v, Math.abs(u) > Math.abs(v) ? (u > 0 ? 3 : 1) : v > 0 ? 2 : 0]); }
  // the plaza: a swirl of pale stone around a round of soft ground
  for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) { const d = Math.hypot(u, v); if (d > 5.5) continue; const a = Math.atan2(v, u) / 6.283 + 1, arm = (a * 5 + d * 0.16) % 1; p.b(u, -1, v, d > 4.8 ? B.stone_brick : arm < 0.24 ? B.marble : arm < 0.3 ? B.stone_brick : B.paver); if (d < 2.3) p.b(u, -1, v, hot ? B.sand : cold ? B.snow : B.petal_grass); }
  // stepping stones wander from a door to the plaza
  const steps = (u: number, v: number, f: number, off: number) => { const x0 = u + S[f] * off, z0 = v + C[f] * off, d = Math.hypot(x0, z0) || 1, bow = (p.rnd() - 0.5) * 7, cx = x0 * 0.55 + S[f] * 2 - z0 / d * bow, cz = z0 * 0.55 + C[f] * 2 + x0 / d * bow; for (let k = 0; k <= 26; k++) { const t = k / 26, q = 1 - t, x = Math.round(q * q * x0 + 2 * q * t * cx), z = Math.round(q * q * z0 + 2 * q * t * cz); if (Math.hypot(x, z) < 5.6) break; const key = x + ',' + z; if (lane.has(key)) continue; lane.add(key); if (!solid.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2])) p.b(x, -1, z, B.path); } };
  const kinds: [string, House][] = [['kitchen', 'kitchen'], ['forge', 'forge'], ['hall', 'hall'], ['home', 'home'], ['home2', 'home']]; for (const [k] of kinds) { const q = at.get(k)!; solid.push([q[0], q[1], k === 'hall' ? 4.6 : 3.7]); }
  kinds.forEach(([key, kind], i) => { const [u, v, f] = at.get(key)!; p.at(u, v, f, () => house(p, kind, looks[i % looks.length], i + Math.abs(p.site.x))); steps(u, v, f, kind === 'hall' ? 5 : 4); lane.add(u + S[f] * 5 + ',' + (v + C[f] * 5)); });
  { // market: a crescent counter under a cloth shell
    const [u, v, f] = at.get('market')!; solid.push([u, v, 3.4]); p.at(u, v, f, () => {
      for (let a = -3; a <= 3; a++) for (let c = -2; c <= 2; c++) if (Math.hypot(a, c * 1.3) < 3.5) p.b(a, -1, c, B.plank);
      for (const [a, c] of [[-1, 1], [0, 1], [1, 1], [-2, 0], [2, 0]]) p.b(a, 0, c, a & 1 ? B.timber : B.plank); for (const a of [-3, 3]) p.fill(a, 0, -1, a, 2, -1, B.timber); for (const a of [-2, 2]) p.fill(a, 0, 1, a, 2, 1, B.timber);
      const top = (a: number, c: number) => { const t = 4.4 - Math.hypot(a, c * 1.45); return t < 0 ? -1 : 3 + Math.min(2, Math.floor(t * 0.62)); }; for (let c = -3; c <= 3; c++) for (let a = -4; a <= 4; a++) { const t = top(a, c); if (t > 0) p.b(a, t, c, a & 1 ? (hot ? B.roof_teal : B.roof_amber) : B.wool); }
      p.p('crate', -1, 1, 1); p.p('barrel', 1, 1, 1); p.p('flowerpot', 2, 1, 0); p.p('crate', 1, 0, -1); p.p('barrel', -2, 0, -1); p.p('lantern', 4, 0, 2); p.spot('npc', 0, 0, -1); p.spot('stall', 0, 0, 3); });
    steps(u, v, f, 3);
  }
  { // ring garden: a walk between a curved field and a terraced mound, hedge outside
    const [u, v, f] = at.get('garden')!; solid.push([u, v, 4.6]); p.at(u, v, f, () => {
      for (let c = -5; c <= 5; c++) for (let a = -5; a <= 5; a++) { const d = Math.hypot(a, c), gate = a === 0 && c > 0; if (d > 4.5) continue; if (gate && d > 1.4) { p.b(a, -1, c, B.path); continue; } if (d > 3.6) { p.b(a, 0, c, B.hedge); continue; } if (d > 2.4) { p.b(a, -1, c, B.farmland); p.p('wheat', a, 0, c); continue; } if (d > 1.5) { p.b(a, -1, c, B.paver); continue; } p.b(a, 0, c, d < 1 && d > 0 || d === 0 ? B.farmland : B.stone_brick); if (d === 0) { p.b(0, 1, 0, B.stone_brick); p.p('planter', 0, 2, 0); } else p.p(d < 1.1 ? 'lanternflower' : 'flowerpot', a, 1, c); }
      p.p('haystack', 3, 0, 5); p.p('lamppost', -2, 0, 5); p.spot('npc', 0, 0, 2); });
    steps(u, v, f, 5);
  }
  { // wind tower with sails
    const [u, v, f] = at.get('mill')!; solid.push([u, v, 3]); p.at(u, v, f, () => { const st = looks[(p.site.x & 1) + 3]; walls(p, ring, 2.3, { ...st, wall: B.plaster_cream }, 3, 99, 0, [[2, 0], [-2, 0]], 7); for (let q = 3; q < 6; q += 2) for (const [a, c] of [[2, 0], [-2, 0]]) p.b(a, q, c, B.glass); p.fill(-1, 0, 2, 1, 0, 2, B.stone_brick); p.b(0, 0, 2, B.timber); p.b(0, 1, 2, B.timber); sweep(p, ring, 3.3, 7, st, 4); p.p('finial', 0, 11, 0); p.p('windsail', 0, 6, 3); p.p('haystack', 3, 0, 1); p.p('barrel', -3, 0, 0); p.spot('npc', 2, 0, 4); });
  }
  { // a raised boardwalk with an arched bridge: the place to sit and paint the view
    const [u, v, f] = at.get('deck')!; solid.push([u, v, 3.4]); p.at(u, v, f, () => {
      for (let c = -4; c <= 4; c++) for (let a = -4; a <= 4; a++) { const d = Math.hypot(a, c); if (d < 3.5) { p.b(a, 0, c, d > 2.7 ? B.timber : B.plank); if (d > 2.7 && c < 2 && (a + c) & 1) p.p('fence', a, 1, c, Math.abs(a) > Math.abs(c) ? 1 : 0); } }
      p.fill(-1, 0, 4, 1, 0, 6, B.plank); for (const a of [-1, 1]) { p.p('fence', a, 1, 5, 1); p.p('fence', a, 1, 6, 1); } p.p('lamppost', 2, 1, 1); p.p('bench', 0, 1, -2); p.p('easel', -2, 1, 1, 1); p.p('flowerpot', 1, 1, -2); p.p('windchime', -1, 1, -2); p.spot('npc', 0, 1, 0); });
    steps(u, v, f, 7);
  }
  for (const [k] of kinds) { const [u, v, f] = at.get(k)!, o = k === 'hall' ? 5 : 4; p.at(u, v, f, () => { for (let q = o; q < o + 3; q++) p.clear(0, q); p.clear(1, o + 1); }); } // nobody gets walled in by a neighbour
  p.p('lanterntree', 0, 0, 0); if (!hot && !cold) for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.p('lanternflower', u, 0, v);
  const open = (u: number, v: number, r = 0) => !lane.has(u + ',' + v) && !solid.some(s => Math.hypot(s[0] - u, s[1] - v) < s[2] + r);
  // masts around the plaza, strung with lights
  const masts: [number, number][] = []; for (let k = 0; k < 6; k++) { for (let q = 0; q < 9; q++) { const a = (k + 0.5) / 6 * 6.283 + (q & 1 ? 1 : -1) * (q >> 1) * 0.14, u = Math.round(Math.cos(a) * 6.2), v = Math.round(Math.sin(a) * 6.2); if (open(u, v, 1.1) && !masts.some(m => Math.hypot(m[0] - u, m[1] - v) < 3)) { masts.push([u, v]); break; } } }
  masts.forEach(([u, v], k) => { const n = masts[(k + 1) % masts.length], far = Math.hypot(n[0] - u, n[1] - v); p.p('stringpost', u, 0, v, 0, masts.length > 2 && far < 11 ? [[p.X(n[0], n[1]) - p.X(u, v), 0, p.Z(n[0], n[1]) - p.Z(u, v)]] : undefined); });
  const taken = (u: number, v: number) => masts.some(m => m[0] === u && m[1] === v), rim: [PropType, number][] = [['lantern', 0], ['bench', 1], ['sign', 0], ['lantern', 0], ['bench', 1], ['flowerpot', 0], ['lantern', 0], ['planter', 1], ['lantern', 0]];
  rim.forEach(([t], k) => { for (let q = 0; q < 7; q++) { const a = k / rim.length * 6.283 + q * 0.11, u = Math.round(Math.cos(a) * 5.3), v = Math.round(Math.sin(a) * 5.3); if (!open(u, v, 0.4) || taken(u, v)) continue; masts.push([u, v]); p.p(t, u, 0, v, Math.abs(u) > Math.abs(v) ? (u > 0 ? 3 : 1) : v > 0 ? 2 : 0); if (t === 'sign') p.spot('sign', u, 0, v); return; } if (t === 'sign') { p.p('sign', 5, 0, 1, 1); p.spot('sign', 5, 0, 1); } });
  // trees and pots in what is left
  for (let q = 0, n = 0; q < 90 && n < 8; q++) { const a = p.rnd() * 6.283, d = 8 + p.rnd() * 11.5, u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d); if (!open(u, v, d < 12 ? 1.8 : 1.4) || [...lane].some(k => { const [x, z] = k.split(','); return Math.abs(+x - u) < 2 && Math.abs(+z - v) < 2; })) continue; solid.push([u, v, 1.8]); n++; p.p(hot ? (n % 3 ? 'cactus' : 'deadtree') : cold ? 'snowpine' : b === 'blossom' ? (n % 3 ? 'blossom' : 'willow') : (['blossom', 'birch', 'oak', 'willow'] as PropType[])[n & 3], u, 0, v); }
}

function camp(p: Stamp) {
  const n = p.int(2, 3), t0 = p.int(0, 3);
  for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (Math.hypot(u, v) < 3.4 && p.wear(u, 0, v) < 0.75) p.b(u, -1, v, B.path);
  p.p('campfire', 0, 0, 0);
  for (let k = 0; k < n; k++) { // tents: 5 wide, 4 deep, open towards the fire
    const r = (t0 + k) & 3; p.at(-S[r] * 6, -C[r] * 6, r, () => {
      const c = k % 2 ? B.roof_amber : B.roof_plum; for (let v = -2; v <= 1; v++) for (const u of [-2, 2]) { p.b(u, 0, v, v === 0 ? B.wool : c); p.b(u / 2, 1, v, v === 0 ? B.wool : c); } p.fill(0, 2, -2, 0, 2, 1, (_u, _h, v) => (v === 0 ? B.wool : c)); p.p('banner', 3, 0, 1); p.fill(-1, 0, -2, 1, 1, -2, (u, h) => (h && u ? -1 : c)); p.b(0, 1, -2, c);
      p.p(k ? 'crate' : 'chest', 0, 0, -1); if (!k) p.spot('chest', 0, 0, -1); p.spot('enemy', 0, 0, 3);
    });
  }
  const r = (t0 + 3) & 3; p.at(-S[r] * 5, -C[r] * 5, r, () => { p.fill(-1, 0, 2, 1, 0, 2, B.log); p.p('crate', -3, 0, 0); p.p('barrel', 3, 0, 1); p.p('barrel', 3, 0, 0); p.p('torch', -3, 0, 2); if (n === 2) { p.p('crate', 0, 0, -1); p.p('bones', 1, 0, 0); } });
  for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, u = Math.round(Math.cos(a) * 9), v = Math.round(Math.sin(a) * 9); if (k % 7 < 3 && Math.min(Math.abs(u), Math.abs(v)) > 2) { const h = 1 + (k % 2); p.fill(u, 0, v, u, h, v, B.log); } }
  p.spot('enemy', 3, 0, 3); p.spot('enemy', -3, 0, -3); p.spot('enemy', 3, 0, -3);
}

function ruin(p: Stamp) {
  const br = old(p, 0.45);
  for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const q = Math.hypot(u, v); if (q < 8.4 && p.wear(u, 0, v) < 1.05 - q * 0.09) p.b(u, -1, v, br(u, -1, v)); }
  // a ring of columns, some still joined by arches
  const N = 8, col: number[] = []; for (let k = 0; k < N; k++) col.push(p.rnd() < 0.45 ? 5 : p.int(1, 4)); col[1] = col[2] = col[5] = 5;
  const at = (k: number): [number, number] => [Math.round(Math.cos((k + 0.5) / N * 6.283) * 7), Math.round(Math.sin((k + 0.5) / N * 6.283) * 7)];
  for (let k = 0; k < N; k++) {
    const [u, v] = at(k), [a, b] = at((k + 1) % N); p.fill(u, 0, v, u, Math.min(3, col[k] - 1), v, br); if (col[k] > 3) { p.b(u, 0, v, B.marble); p.b(Math.round(u * 0.86), 4, Math.round(v * 0.86), B.marble); } // ribs that bend towards the altar
    if (col[k] === 5 && col[(k + 1) % N] === 5) for (let q = 0; q <= 8; q++) p.b(Math.round((u + (a - u) * q / 8) * 0.86), 5, Math.round((v + (b - v) * q / 8) * 0.86), q % 4 === 2 ? B.slate : br(u + q, 5, v)); // lintel
  }
  p.fill(-2, 0, -2, 2, 0, 2, br); p.fill(-1, 1, -1, 1, 1, 1, B.stone_brick); p.p('altar', 0, 2, 0); p.p('chest', 0, 1, -2, 2); p.spot('chest', 0, 1, -2);
  for (const [u, v] of [[4, 1], [-4, -2], [2, -5]]) p.b(u, 0, v, br(u, 0, v)); // fallen stones
  p.p('glowshroom', 4, 0, -4); p.p('crystal', -5, 0, 3); p.p('glowshroom', -3, 0, 5); p.p('tallgrass', 5, 0, 4); p.p('deadtree', -8, 0, -5); p.p('sign', 1, 0, 8);
  p.spot('sign', 1, 0, 8); p.spot('npc', 0, 0, 5); p.spot('enemy', 5, 0, 0); p.spot('enemy', -5, 0, 0); p.spot('enemy', 0, 0, -5);
}

/** A hollow giant: walk in at the foot, or climb the steps that wind round the trunk to a look-out under the leaves. */
function greattree(p: Stamp) {
  const HT = 19;
  const wall = (u: number, h: number, v: number) => { const q = Math.hypot(u, v), a = Math.atan2(v, u), out = 4.3 + (h < 3 ? (3 - h) * 0.5 * Math.max(0, Math.cos(a * 5 + 1)) : 0) - (h > 9 ? 0.5 : 0); return q <= out ? (q <= 2.9 && h < 12 ? 1 : 2) : 0; };
  for (let h = 0; h < HT; h++) for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) { const q = wall(u, h, v); if (q) p.b(u, h, v, q === 1 ? B.air : B.log); }
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.45 + p.rnd() * 0.3; for (let q = 4; q < 9 + p.int(0, 1); q++) { const u = Math.round(Math.cos(a) * q), v = Math.round(Math.sin(a) * q); if (Math.abs(u) < 3 && v > 0) continue; p.b(u, 0, v, B.log); if (q < 6) p.b(u, 1, v, B.log); } } // roots
  for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (Math.hypot(u, v) <= 2.9) p.b(u, -1, v, p.wear(u, 0, v) < 0.5 ? B.plank : B.forest);
  p.fill(-1, 0, 2, 1, 2, 7, B.air); p.b(0, 3, 4, B.air); p.fill(-1, -1, 3, 1, -1, 9, B.path); // the door, 3 wide
  // crown: heavy cushions of leaves
  const cr: number[][] = [[0, 21, 0, 8, 4.5], [6, 18, 3, 5, 3.2], [-6, 19, 3, 5, 3.4], [0, 18, -7, 5.5, 3.4], [2, 24, -1, 5, 3], [-4, 22, -4, 5, 3.2], [5, 21, -4, 5, 3.2]];
  for (const [a, h, b, r, t] of cr) for (let k = Math.ceil(-t); k <= t; k++) for (let v = Math.ceil(-r); v <= r; v++) for (let u = Math.ceil(-r); u <= r; u++) if ((u * u + v * v) / (r * r) + (k * k) / (t * t) < 0.86 + p.wear(a + u, h + k, b + v) * 0.24 && Math.hypot(a + u, b + v) < 11.4) p.b(a + u, h + k, b + v, B.leaves);
  // winding stair, 2 wide, one block up every few cells, up to h = 9
  for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) {
    const q = Math.hypot(u, v); if (q <= 4.4 || q > 6.6) continue; let a = Math.atan2(u, v); if (a < 0) a += 6.283; // 0 = in front of the door
    const s = (a - 0.42) / 5.3; if (s < 0 || s > 1) continue; const h = Math.floor(s * 9); p.b(u, h, v, B.plank); if (h > 1 && q > 5.6 && p.wear(u, 1, v) < 0.25) p.b(u, h - 1, v, B.log); for (let k = 1; k < 4; k++) p.b(u, h + k, v, B.air);
  }
  p.fill(-6, 9, 5, 1, 9, 8, B.plank); p.fill(-6, 10, 4, 1, 12, 8, (u, h, v) => (Math.hypot(u, v) > 4.4 ? B.air : -1)); for (const [u, v] of [[-6, 8], [1, 8]]) p.fill(u, 6, v, u, 8, v, B.log);
  p.p('chest', 0, 10, 6, 0); p.spot('chest', 0, 10, 6); p.p('lantern', 1, 10, 8); p.p('lantern', -6, 10, 8);
  p.p('altar', 0, 0, -1); p.p('glowshroom', -2, 0, 0); p.p('glowshroom', 2, 0, -1); p.p('mushroom', 2, 0, 1); p.p('lantern', -2, 0, -1); p.p('lantern', 2, 0, 8); p.p('lantern', -2, 0, 8); p.p('sign', 3, 0, 9);
  p.spot('door', 0, 0, 4); p.spot('npc', 1, 0, 0); p.spot('npc', -3, 0, 9); p.spot('sign', 3, 0, 9); p.spot('enemy', 8, 0, -4); p.spot('enemy', -8, 0, -4);
}

/** Doorway in a rocky hump with steps down to the deep caves. drop = cave floor below the doorway, len = steps. */
function cavemouth(p: Stamp, drop: number, len: number) {
  const br = old(p, 0.5);
  for (let i = -1; i <= len + 1; i++) { const f = Math.max(drop, -Math.max(0, i)); for (let u = -1; u <= 1; u++) { p.b(u, f - 1, -i, i > 0 && i < 6 ? B.stone_brick : i > 0 ? B.stone : B.path); for (let k = 0; k < (u ? 3 : 4); k++) p.b(u, f + k, -i, B.air); } }
  for (const u of [-2, 2]) { p.fill(u, 0, 1, u, 3, 1, br); p.b(u, 0, 2, B.mossy_brick); p.p('torch', u * 1.5, 0, 2); } p.fill(-2, 4, 1, 2, 4, 1, br); p.fill(-1, 5, 1, 1, 5, 1, br); p.b(0, 5, 1, B.amber_lamp); p.b(-3, 0, 1, B.slate); p.b(3, 0, 1, B.slate); p.b(-3, 1, 1, B.mossy_brick); p.b(-1, 3, 1, B.mossy_brick); p.b(1, 3, 1, B.mossy_brick);
  p.p('sign', 4, 0, 3); p.spot('sign', 4, 0, 3); p.spot('door', 0, 0, 0); p.p('bones', -3, 0, 4);
  p.p('chest', 1, drop, -len - 1, 1); p.spot('chest', 1, drop, -len - 1); p.p('crystal', -1, drop, -len - 1); p.spot('enemy', 0, drop, -len);
}

/** The Hollow Keep: a black fortress built around something that will not lie down. Heights stay under 23 so no spire is cut off by the sky. */
function keep(p: Stamp) {
  const br = (u: number, h: number, v: number) => { const q = p.wear(u, h, v); return q < 0.04 ? B.rust_iron : B.gloom_stone; };
  /** a tapering spike of iron or bone */
  const spike = (u: number, h: number, v: number, n: number, id: number = B.rust_iron) => p.fill(u, h, v, u, h + n - 1, v, id);
  // the floor: worn flags, a broken seal in the middle, and fire showing through the cracks
  for (let v = -19; v <= 19; v++) for (let u = -19; u <= 19; u++) {
    const d = Math.hypot(u, v), a = Math.atan2(v, u), seal = (d > 9.5 && d < 10.7) || (d > 3.6 && d < 4.6), vein = d > 4.6 && d < 17 && p.wear(u, 3, v) < 0.8 && Math.abs(Math.sin(a * 3 + Math.sin(d * 0.55) * 0.9)) * d < 0.55;
    p.b(u, -1, v, vein || (d < 1.2) ? B.ember_vein : seal ? B.gloom_stone : p.wear(u, 0, v) < 0.07 ? B.gloom_stone : B.gloom_floor);
  }
  // curtain walls, two thick, with teeth, ribs of buttresses and torn war cloth
  for (let q = -19; q <= 19; q++) for (const [side, sgn] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (const t of [18, 19]) {
    const u = side ? q : sgn * t, v = side ? sgn * t : q; if (side && sgn > 0 && Math.abs(u) <= 8) continue; // the gatehouse stands there
    const bite = Math.max(0, Math.floor((p.w.noise(q * 0.21, side * 40 + sgn * 9, 850 + p.site.x) - 0.16) * 10)), full = side && sgn < 0 ? 11 : 8, top = Math.max(4, full - bite);
    p.fill(u, -3, v, u, top - 1, v, br);
    if (top === full && t === 19 && !(q & 1)) spike(u, top, v, q % 4 === 0 ? 3 : 1, q % 4 === 0 ? B.rust_iron : B.gloom_stone);
  }
  for (const a of [-11, -4, 4, 11]) for (const [side, sgn] of [[0, 1], [0, -1], [1, -1]]) { // buttresses, leaning in like ribs
    const at = (t: number): [number, number] => (side ? [a, sgn * t] : [sgn * t, a]), [u, v] = at(17), [x, z] = at(16), [c, d] = at(19);
    p.fill(u, 0, v, u, 6, v, br); p.fill(x, 0, z, x, 2, z, br); spike(c, 8, d, 5);
    if (Math.abs(a) === 4) p.fill(u, 3, v, u, 6, v, B.blood_cloth);
  }
  // four towers with broken iron crowns
  for (const a of [-18, 18]) for (const b of [-18, 18]) {
    const T = b < 0 ? 17 : 13, R = 4.3;
    for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) {
      const q = Math.hypot(u, v); if (q > R) continue;
      p.fill(a + u, -3, b + v, a + u, T - (q < 2.5 ? 2 : 0), b + v, br);
      if (q > R - 1.1) {
        for (const k of [5, 10]) if ((!u || !v) && k < T) p.fill(a + u, k, b + v, a + u, k + 1, b + v, B.ember_vein); // slits with fire behind
        const tooth = (Math.round(Math.atan2(v, u) * 4) & 1) === 0; if (tooth) spike(a + u, T + 1, b + v, 2 + Math.floor(p.wear(u, 7, v) * 3), B.gloom_stone);
        const m = Math.round(q); if (m === 4 && (!u || !v)) p.fill(a + u + Math.sign(u), T - 2, b + v + Math.sign(v), a + u + Math.sign(u), T, b + v + Math.sign(v), B.rust_iron); // hooks
      }
    }
    spike(a, T - 1, b, b < 0 ? 7 : 6); p.b(a, T + 2, b, B.ember_vein);
  }
  // the gate is a mouth: teeth above, tusks at the sides, two iron-horned towers
  p.fill(-8, -3, 16, 8, 10, 20, (u, h, v) => {
    const open = Math.abs(u) <= 2 && h >= 0 && h < 7 && !(Math.abs(u) === 2 && h > 4);
    return open ? B.air : h === 10 && (u + v) & 1 ? -1 : br(u, h, v);
  });
  for (let u = -2; u <= 2; u++) if (!(u & 1)) { p.fill(u, u ? 4 : 5, 20, u, 6, 20, B.old_bone); p.b(u, 6, 21, B.old_bone); }
  for (const s of [-1, 1]) {
    p.fill(s * 3, 0, 21, s * 3, 3, 21, B.old_bone); p.b(s * 3, 4, 20, B.old_bone); p.b(s * 3, 0, 22, B.old_bone);
    p.fill(s * 5 - 2, -3, 17, s * 5 + 2, 15, 21, (u, h, v) => (Math.abs(u - s * 5) === 2 && (v === 17 || v === 21) ? -1 : br(u, h, v)));
    for (const [du, dv] of [[-2, 18], [2, 18], [0, 17], [0, 21], [-1, 20], [1, 20]]) spike(s * 5 + du, 16, dv === 20 ? 20 : dv, 3, B.gloom_stone);
    for (let k = 0; k < 6; k++) p.b(s * (6 + Math.floor(k * 0.7)), 16 + k, 19, k > 3 ? B.old_bone : B.rust_iron); // horns
    p.fill(s * 5, 6, 22, s * 5, 12, 22, B.blood_cloth); p.fill(s * 5, 9, 21, s * 5, 10, 21, B.ember_vein); p.p('torch', s * 4, 0, 22);
  }
  p.fill(-2, -1, 15, 2, -1, 27, B.gloom_floor);
  // ribs of something enormous arch over the way in
  for (const v of [24, 27]) for (const s of [-1, 1]) {
    for (let h = -2; h <= 7; h++) { const x = s * (h < 4 ? 6 : h < 6 ? 5 : 4); p.b(x, h, v, h < 1 ? B.gloom_stone : B.old_bone); if (h === 3 || h === 5) p.b(x - s, h, v, B.old_bone); }
    p.b(s * 3, 7, v, B.old_bone); if (v === 24) p.b(s * 2, 6, v, B.old_bone);
  }
  // the throne, and over it the face of whoever built this
  p.fill(-7, 0, -15, 7, 0, -12, B.gloom_stone); p.fill(-5, 1, -15, 5, 1, -13, B.gloom_stone); p.fill(-1, 2, -15, 1, 3, -15, B.rust_iron); p.fill(-1, 4, -15, 1, 6, -15, B.blood_cloth);
  for (const s of [-1, 1]) { p.fill(s * 2, 2, -15, s * 2, 7, -15, B.rust_iron); p.b(s * 2, 8, -15, B.old_bone); p.fill(s, 2, -14, s, 2, -14, B.old_bone); }
  const face = (u: number, h: number): number => { // 0 nothing, 1 bone, 2 socket
    const dome = (u / 6.6) ** 2 + ((h - 14) / 5.4) ** 2 <= 1, cheek = Math.abs(u) <= 5 && h >= 10 && h <= 12, jaw = Math.abs(u) <= 4 && h >= 7 && h < 10;
    if (((Math.abs(u) - 2.9) / 2) ** 2 + ((h - 13.2) / 1.7) ** 2 <= 1) return 2;
    if (Math.abs(u) <= (12 - h) * 0.7 && h >= 10 && h <= 11) return 2; // nose
    if (h === 8 || h === 9) return Math.abs(u) <= 4 && !(u & 1) ? 1 : 2; // teeth with the dark between them
    return dome || cheek || jaw ? 1 : 0;
  };
  for (let h = 7; h <= 20; h++) for (let u = -7; u <= 7; u++) {
    const f = face(u, h); if (!f) continue;
    p.fill(u, h, -19, u, h, -18, B.gloom_stone);
    if (f === 2) p.b(u, h, -17, h >= 12 && Math.abs(Math.abs(u) - 3) <= 1 && h <= 14 ? B.ember_vein : B.gloom_stone);
    else { p.b(u, h, -17, B.old_bone); if (h >= 15 && (u / 5) ** 2 + ((h - 16) / 3.2) ** 2 <= 1 || h === 15 && Math.abs(u) <= 6 || h === 7) p.b(u, h, -16, B.old_bone); }
  }
  p.fill(-9, -3, -19, 9, 6, -19, br); for (const s of [-1, 1]) p.fill(s * 8, 0, -18, s * 8, 12, -18, br);
  for (const s of [-1, 1]) { // two horns sweep up off the brow
    const horn: [number, number][] = [[6, 16], [7, 16], [8, 17], [9, 17], [10, 18], [10, 19], [11, 20], [11, 21]];
    horn.forEach(([u, h], k) => { p.b(s * u, h, -17, k > 5 ? B.rust_iron : B.old_bone); if (k < 5) p.b(s * u, h - 1, -17, B.old_bone); });
    p.fill(s * 10, 0, -16, s * 10, 9, -16, br); spike(s * 10, 10, -16, 3); p.fill(s * 10, 4, -15, s * 10, 8, -15, B.blood_cloth);
  }
  for (const u of [-4, 4]) p.p('lantern', u * 1.5 | 0, 1, -12);
  p.p('chest', 0, 2, -14); p.spot('chest', 0, 2, -14); p.p('altar', 3, 2, -13);
  // broken pillars around the killing floor
  for (const u of [-13, 13]) for (const v of [-8, 0, 8]) {
    const t = p.int(3, 8); p.fill(u - (u > 0 ? 0 : 1), 0, v, u + (u > 0 ? 1 : 0), 0, v + 1, B.gloom_stone); p.fill(u, 1, v, u, t, v, br); if (t > 5) { p.b(u, t + 1, v, B.ember_vein); p.b(u, t + 2, v, B.rust_iron); }
    p.p('torch', u - Math.sign(u) * 2, 0, v);
  }
  // swords of those who tried
  for (const [u, v, n] of [[-10, 12, 5], [11, -10, 4], [9, 13, 3]]) { p.fill(u, 0, v, u, n, v, B.rust_iron); p.fill(u - 1, n, v, u + 1, n, v, B.gloom_stone); p.b(u, n + 1, v, B.blood_cloth); }
  for (const [u, v] of [[-12, 13], [12, 12], [13, -13], [-14, 4], [-15, -12], [6, -10], [-6, -11], [15, 5], [-8, 14], [14, 15]]) p.p('bones', u, 0, v, p.int(0, 3));
  for (const [u, v] of [[-4, 23], [4, 25], [-6, 26], [-16, 15], [16, -14]]) p.p(Math.abs(u) > 10 ? 'bones' : 'skull_post', u, 0, v);
  p.spot('boss', 0, 0, 0); p.spot('door', 0, 0, 17); for (const [u, v] of [[-9, 9], [9, 9], [-9, -8], [9, -8]]) p.spot('enemy', u, 0, v); p.p('sign', 3, 0, 22); p.spot('sign', 3, 0, 22);
  keepHalls(p);
}

const BUILD: Partial<Record<StructureKind, (p: Stamp) => void>> & Record<string, (p: Stamp) => void> = { beacon, village: p => (p.w.gen > 9 ? hamlet2(p) : p.w.gen > 5 ? hamlet(p) : village(p)), camp, ruin, keep, nest, galleon, greattree, kingdom: p => (p.w.gen > 9 ? walledTown(p) : p.w.gen > 5 ? citadel(p) : kingdom(p)), abyss };
