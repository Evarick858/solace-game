// A garden: a hoe opens the ground, water comes from a lake, a ditch, a bucket, a can or the rain, and seeds turn into food worth cooking. Dry crops wait; they never die.
import * as THREE from 'three';
import type { Game, ItemId } from './api';
import type { SeasonId } from './seasons';
import { B, H, Prop, SEA, SOLID_PROP, WAYS } from './world';

import { CROPS, CropId, GROW, OLD_SECS } from './crops';
export { CROPS } from './crops';
export type { CropId } from './crops';
type Row = [string, number, number, number, number, number?, number?];
/** what a hoe opens; sand and snow fall shut again */ const TILL = new Set<number>([B.grass, B.forest, B.dirt, B.petal_grass, B.lush_turf, B.gold_turf, B.myco_turf, B.mud]); /** holes in these can be a ditch */ const BANK = new Set<number>([...TILL, B.sand, B.snow, B.path, B.farmland, B.wet_soil, B.stone, B.ash_sand, B.ice]);
/** how far water runs along a ditch, and how far from it the ground stays wet */ export const RUN = 12, SEEP = 3; const LEVEL = 0.78;
const GREENS = new Set(['tuft', 'tallgrass', 'drygrass']);
export const isCrop = (t: string) => t === 'sprout' || t.startsWith('stalk_') || t.startsWith('ripe_');

export class Farm {
  /** ground that only seeps or is watered: cell -> is there water near */ private seep = new Map<number, boolean>(); private wet = new Map<number, number>(); private pool: THREE.Mesh | null = null; stale = true; private look = 0; private step = 0; /** when the crops were last looked at, in days */ private clock = -1;
  private wait = 1; /** from the weather */ sky = 1; constructor(private g: Game, /** how water is drawn */ private paint?: THREE.Material) {
    const v = g.save; if (!v.soil) { v.soil = []; v.oldcrops = v.crops.map(c => c.slice(1, 4).join()); } v.ditch ??= []; v.pond ??= [];
    if (!v.flags.crops2) { v.flags.crops2 = 1; for (const c of v.crops) c[4] = Math.min(GROW, c[4] * GROW / (OLD_SECS[c[0] as CropId] ?? GROW)); } // 6.13: a crop takes two days now; half-grown ones stay half-grown
  }
  /** null = the seed may go here */ refuse(x: number, y: number, z: number): string | null { const id = this.g.world.get(x, y - 1, z); return id === B.farmland || id === B.wet_soil ? null : TILL.has(id) ? 'Lumi: The ground is shut. A hoe opens it.' : 'Lumi: Seeds like soft ground. That is not soft ground.'; }
  plant(id: ItemId, x: number, y: number, z: number) { const w = this.g.world, old = this.g.save.soil!.findIndex(r => r[0] === x && r[1] === y && r[2] === z), last = old >= 0 ? this.g.save.soil!.splice(old, 1)[0][3] : -1; if (w.get(x, y - 1, z) !== B.farmland && w.get(x, y - 1, z) !== B.wet_soil) w.set(x, y - 1, z, B.farmland); w.addProp('sprout' as never, x, y, z, 0); this.g.save.crops.push([id.replace('seed_', ''), x, y, z, 0, ...(last === this.g.day && this.wetSoil(x, y, z) ? [last] : [])] as Row); this.g.log('planted'); const g = this.g; if (!g.creative && !g.save.flags['l:plant']) { g.save.flags['l:plant'] = 1; g.say(g.count('watering_can') ? 'Lumi: Now water it, or dig a ditch from the lake. Every seed has a season it likes, too.' : 'Lumi: It grows while the ground is wet. Rain helps. So does a ditch from the nearest lake.', 5); } }
  /** set by homestead.ts: a stove keeps this spot out of the winter */ warm: (x: number, z: number) => boolean = () => false;
  /** How fast this kind grows today: two days as a rule. The Long White nearly stops everything that is not made for it. */
  pace(id: CropId, x: number, z: number): number { const s = this.g.season, k = CROPS[id]; return s === 'winter' && !k.best.includes(s) && !this.warm(x, z) ? 0.25 : 1; }
  /** Dry crops in reach, nearest first. */
  thirsty(x: number, z: number, y: number, r: number): Row[] { const d = (c: Row) => Math.hypot(c[1] + 0.5 - x, c[3] + 0.5 - z); return this.g.save.crops.filter(c => d(c) < r && Math.abs(c[2] - y) < 2 && CROPS[c[0] as CropId] && c[4] < GROW && !this.wetSoil(c[1], c[2], c[3])).sort((a, b) => d(a) - d(b)); }
  private wetSoil(x: number, y: number, z: number) { return this.g.world.get(x, y - 1, z) === B.wet_soil; }
  soak(c: Row) { c[5] = this.g.day; this.g.world.set(c[1], c[2] - 1, c[3], B.wet_soil, true); }
  /** ground with nothing on it yet */ private soakSoil(r: [number, number, number, number]) { r[3] = this.g.day; this.g.world.set(r[0], r[1] - 1, r[2], B.wet_soil, true); }

  /* ---------- the hoe ---------- */
  /** Opens the ground under a blow: one square, from iron on three side by side, with diamond nine. */
  till(x: number, y: number, z: number): boolean {
    const g = this.g, w = g.world, s = g.held(), tier = (s && g.def(s.id)?.tier) || 1, side = Math.abs(Math.sin(g.hero.yaw)) > Math.abs(Math.cos(g.hero.yaw)), cells: number[][] = []; let n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tier > 4 || (tier > 2 ? (side ? !a : !b) : !a && !b)) cells.push([x + a, z + b]);
    for (const [X, Z] of cells) {
      let Y = y; if (X !== x || Z !== z) { if (w.get(X, y + 1, Z)) continue; } if (!TILL.has(w.get(X, Y, Z)) || w.get(X, Y + 1, Z)) continue; const q = w.propAt(X, Z, Y + 1); if (q && q.y === Y + 1 && (SOLID_PROP[q.type] || isCrop(q.type))) continue;
      w.set(X, Y, Z, B.farmland); const r: [number, number, number, number] = [X, Y + 1, Z, g.day]; g.save.soil!.push(r); if (this.near(X, Y + 1, Z) || g.rain > 0.35) this.soakSoil(r); n++; g.bits.burst(X + 0.5, Y + 1.1, Z + 0.5, ['#8a5f5a', '#744d58', '#a5766a'], 8, 2.4);
    }
    if (!n) { const id = w.get(x, y, z); g.sfx('deny', 0.4); if (id !== B.farmland && id !== B.wet_soil) g.say(TILL.has(id) ? 'Lumi: Something is standing on it.' : 'Lumi: That will not turn into a garden. Try grass or soil.', 2.5); return false; }
    g.sfx('step_grass', 0.9); g.sfx('mine', 0.25); g.log('tilled'); if (!g.save.flags['l:till']) { g.save.flags['l:till'] = 1; g.say(this.near(x, y + 1, z) ? 'Lumi: See how dark it is? There is water close by. This bed will never be thirsty.' : 'Lumi: Ready for seeds. Dig a ditch from the lake and it stays wet by itself. Left dry and empty, the grass takes it back.', 6); } return true;
  }

  /* ---------- water ---------- */
  private key(x: number, y: number, z: number) { return ((x + 50000) * 100003 + z + 50000) * 64 + y; }
  /** the surface of a lake here, with nothing built over it */ private lake(x: number, z: number) { const w = this.g.world; return w.isWater(x, z) && !w.get(x, SEA - 1, z); }
  /** is there water within three blocks of what grows here? */
  private near(x: number, y: number, z: number): boolean {
    const k = this.key(x, y, z); let v = this.seep.get(k); if (v !== undefined) return v; v = false;
    for (let j = -SEEP; j <= SEEP && !v; j++) for (let i = -SEEP; i <= SEEP && !v; i++) { for (let d = -2; d <= 0 && !v; d++) v = this.wet.has(this.key(x + i, y + d, z + j)); if (!v && Math.abs(SEA - 1 - (y - 1)) <= 1) v = this.lake(x + i, z + j); } this.seep.set(k, v); return v;
  }
  /** a hole was made */ dug(x: number, y: number, z: number, was: number) { const w = this.g.world; if (!BANK.has(was) || w.ceilingAt(x, y + 1, z) < H) return; this.g.save.ditch!.push([x, y, z]); this.stale = true; }
  /** and filled again */ filled(x: number, y: number, z: number) { const v = this.g.save, no = (q: number[]) => q[0] !== x || q[1] !== y || q[2] !== z; if (v.ditch!.every(no)) return; v.ditch = v.ditch!.filter(no); v.pond = v.pond!.filter(no); this.stale = true; }
  /** Water runs from lakes and from what was poured out, level or one step down at a time, twelve blocks at most. */
  private flow() {
    const g = this.g, w = g.world, v = g.save; this.stale = false; v.ditch = v.ditch!.filter(([x, y, z]) => !w.get(x, y, z)); const open = new Map<number, [number, number, number]>(); for (const q of v.ditch) open.set(this.key(...q), q);
    v.pond = v.pond!.filter(q => open.has(this.key(...q))); const was = this.wet, wet = new Map<number, number>(), list: [number, number, number, number][] = [], add = (x: number, y: number, z: number, n: number) => { const k = this.key(x, y, z); if (n > RUN || !open.has(k) || wet.has(k)) return; const p = w.propAt(x, z, y); if (p && p.y === y && SOLID_PROP[p.type]) return; wet.set(k, n); list.push([x, y, z, n]); };
    for (const q of v.pond) add(...q, 0); for (const [x, y, z] of v.ditch) if (y === SEA - 1 && WAYS.some(([i, j], k) => k < 4 && this.lake(x + i, z + j))) add(x, y, z, 1);
    for (let i = 0; i < list.length; i++) { const [x, y, z, n] = list[i]; if (y !== SEA - 1 && !w.get(x, y - 1, z) && open.has(this.key(x, y - 1, z))) { add(x, y - 1, z, n); continue; } for (let k = 0; k < 4; k++) { const X = x + WAYS[k][0], Z = z + WAYS[k][1]; add(X, y, Z, n + 1); } }
    list.sort((a, b) => a[3] - b[3]); this.wet = wet; this.seep.clear(); if (was.size !== wet.size || [...wet.keys()].some(k => !was.has(k))) this.draw(list);
    if (wet.size > was.size && !g.save.flags['l:ditch'] && !g.creative && v.ditch.length) { g.save.flags['l:ditch'] = 1; g.say('Lumi: It is following us! Water runs twelve blocks along a ditch, and the ground stays wet three blocks to each side.', 6); }
  }
  private draw(list: [number, number, number, number][]) {
    if (this.pool) { this.g.scene.remove(this.pool); this.pool.geometry.dispose(); this.pool = null; } if (!list.length || !this.paint) return;
    const w = this.g.world, pos: number[] = [], nor: number[] = [], shore: number[] = [], depth: number[] = [], idx: number[] = [], is = (x: number, y: number, z: number) => this.wet.has(this.key(x, y, z)) || (y === SEA - 1 && this.lake(x, z)), quad = (p: number[][], n: number[], s: number[]) => { const b = pos.length / 3; p.forEach((q, i) => { pos.push(...q); nor.push(...n); shore.push(s[i]); depth.push(0.9); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (const [x, y, z] of list) {
      if (is(x, y + 1, z)) continue; const Y = y + LEVEL, edge = (a: number, e: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].every(([p, q]) => is(x + a + p, y, z + e + q)) ? 0 : 0.3; quad([[x, Y, z + 1], [x + 1, Y, z + 1], [x + 1, Y, z], [x, Y, z]], [0, 1, 0], [edge(0, 1), edge(1, 1), edge(1, 0), edge(0, 0)]);
      for (let k = 0; k < 4; k++) { const [i, j] = WAYS[k], X = x + i, Z = z + j; if (is(X, y, Z) || w.get(X, y, Z)) continue; const lo = is(X, y - 1, Z) ? y - 1 + LEVEL : y, a = i ? [x + (i > 0 ? 1 : 0), z + (i > 0 ? 1 : 0)] : [x + (j > 0 ? 0 : 1), z + (j > 0 ? 1 : 0)], b = i ? [a[0], z + (i > 0 ? 0 : 1)] : [x + (j > 0 ? 1 : 0), a[1]]; quad([[a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], Y, b[1]], [a[0], Y, a[1]]], [i, 0, j], [0.5, 0.5, 0.5, 0.5]); } // where it runs over an edge
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1)); q.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1)); q.setIndex(idx);
    this.pool = new THREE.Mesh(q, this.paint); this.pool.frustumCulled = false; this.g.scene.add(this.pool);
  }
  /** is somebody standing in a ditch here? */ wading(x: number, y: number, z: number) { return this.wet.size > 0 && this.wet.has(this.key(Math.floor(x), Math.floor(y + 0.05), Math.floor(z))); }
  /** is there water to fill something with, in a ditch or a lake, close by? */
  source(x: number, y: number, z: number, r = 2): boolean { const X = Math.floor(x), Y = Math.floor(y + 0.05), Z = Math.floor(z); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { for (let d = -2; d <= 0; d++) if (this.wet.has(this.key(X + i, Y + d, Z + j))) return true; if (Math.abs(y - SEA) < 3 && this.lake(X + i, Z + j)) return true; } return false; }
  /** A bucket over this cell. Full: into a hole, or over the bed around it. Empty: out of any water. */
  pour(x: number, y: number, z: number) {
    const g = this.g, w = g.world, v = g.save, inv = v.inv, s = g.held(), full = s?.id === 'bucket_water', swap = (id: ItemId) => { if (!g.creative) inv.slots[inv.sel] = { id, n: 1 }; }, drops = (X: number, Y: number, Z: number, n = 16) => { g.bits.burst(X + 0.5, Y + 0.6, Z + 0.5, ['#8fd0f0', '#d8f2ff', '#5aa8dc'], n, 2.4); g.sfx('splash', 0.5); };
    for (let k = 0; k < 3 && !w.get(x, y, z) && !w.get(x, y - 1, z) && !this.wet.has(this.key(x, y, z)); k++) y--; // held over a hole: what counts is its bottom
    if (!full) {
      const k = v.pond!.findIndex(q => q[0] === x && q[1] === y && q[2] === z); if (k >= 0) { v.pond!.splice(k, 1); this.stale = true; } else if (!this.wet.has(this.key(x, y, z)) && !(this.lake(x, z) && Math.abs(y - SEA) < 2) && !this.source(g.hero.pos.x, g.hero.pos.y, g.hero.pos.z, 2)) { g.sfx('deny', 0.4); g.say('Lumi: Nothing to scoop here. A lake, a river or a ditch will do.', 2.5); return; } swap('bucket_water'); drops(x, y, z); return;
    }
    const walls = WAYS.filter(([i, j], k) => k < 4 && (w.get(x + i, y, z + j) || this.wet.has(this.key(x + i, y, z + j)) || v.ditch!.some(q => q[0] === x + i && q[1] === y && q[2] === z + j))).length, p = w.propAt(x, z, y);
    if (!w.get(x, y, z) && w.get(x, y - 1, z) && walls === 4 && !(p && p.y === y)) { const same = (q: number[]) => q[0] === x && q[1] === y && q[2] === z; if (!v.ditch!.some(same)) v.ditch!.push([x, y, z]); if (!v.pond!.some(same)) v.pond!.push([x, y, z]); this.stale = true; swap('bucket'); drops(x, y, z); g.log('poured'); return; }
    let n = 0; for (const c of v.crops) if (Math.abs(c[1] - x) < 2 && Math.abs(c[3] - z) < 2 && Math.abs(c[2] - y) < 2) { this.soak(c); n++; } for (const r of v.soil!) if (Math.abs(r[0] - x) < 2 && Math.abs(r[2] - z) < 2 && Math.abs(r[1] - y) < 2) { this.soakSoil(r); n++; }
    if (!n) { g.sfx('deny', 0.4); g.say('Lumi: It would only run away. Dig a hole for it, or pour it over a garden bed.', 3); return; } swap('bucket'); drops(x, y, z, 30); g.log('watered');
  }

  /** Crops in reach that could use a handful of fertilizer, nearest first. */
  hungry(x: number, z: number, y: number, r: number): Row[] { const d = (c: Row) => Math.hypot(c[1] + 0.5 - x, c[3] + 0.5 - z); return this.g.save.crops.filter(c => d(c) < r && Math.abs(c[2] - y) < 2 && CROPS[c[0] as CropId] && c[4] < GROW && !c[6]).sort((a, b) => d(a) - d(b)); }
  /** One handful does four plants: ready in two thirds of the time, and one more from each. */
  feed(): boolean {
    const g = this.g, p = g.hero.pos, l = this.hungry(p.x, p.z, p.y, 2.6).slice(0, 4); if (!l.length) { g.say('Lumi: Stand closer to something that is still growing.', 2.5); return false; } if (!g.creative && !g.take('fertilizer', 1)) return false;
    for (const c of l) { c[5] ??= -1; c[6] = 1; g.bits.burst(c[1] + 0.5, c[2] + 0.4, c[3] + 0.5, ['#7a5136', '#ab8a60', '#8fbf6a'], 7, 1.8); g.bits.sparkle(c[1] + 0.5, c[2] + 0.5, c[3] + 0.5, ['#b6e07a', '#ffce5c'], 5, 1.6); } g.sfx('step_grass', 0.8); g.log('fertilized');
    if (!g.save.flags['l:dung']) { g.save.flags['l:dung'] = 1; g.say('Lumi: I am not going to smell it. But they will be ready much sooner, and there will be more of them.', 5); } return true;
  }

  /* ---------- the sickle ---------- */
  /** One sweep takes everything ripe in front and sows it again. Returns how many. */
  reap(tier: number): number {
    const g = this.g, w = g.world, h = g.hero, [wide, deep] = [[1, 3], [1, 3], [1, 4], [2, 4], [2, 5], [2, 5]][Math.min(5, tier)], a = Math.round(h.yaw / (Math.PI / 2)) * Math.PI / 2, fx = Math.round(Math.sin(a)), fz = Math.round(Math.cos(a)), X = Math.floor(h.pos.x), Z = Math.floor(h.pos.z); let n = 0, cut = 0;
    for (let d = 0; d < deep; d++) for (let s = -wide; s <= wide; s++) { const x = X + fx * d + fz * s, z = Z + fz * d - fx * s, p = w.propAt(x, z, h.pos.y); if (!p || Math.abs(p.y - h.pos.y) > 1.6) continue; if (p.type.startsWith('ripe_')) { this.pull(p, true); n++; } else if (GREENS.has(p.type) && cut < 12) { cut++; w.removeProp(p); g.bits.burst(x + 0.5, p.y + 0.3, z + 0.5, ['#8fc455', '#6fae4c', '#a5d163'], 4, 2); if (Math.random() < 0.4) g.drop(x + 0.5, p.y + 0.5, z + 0.5, 'fiber', 1); } }
    if (n || cut) g.sfx('step_grass', 1); return n + cut;
  }
  private find(x: number, y: number, z: number) { return this.g.save.crops.findIndex(c => c[1] === x && c[2] === y && c[3] === z); }
  /** A crop prop was pulled out or picked. */
  pull(p: Prop, again = false) {
    const g = this.g, i = this.find(p.x, p.y, p.z), c = i >= 0 ? g.save.crops.splice(i, 1)[0] : null, kind = (c?.[0] ?? p.type.replace(/^(stalk|ripe)_/, '')) as CropId, ripe = p.type.startsWith('ripe_'); g.world.removeProp(p); if (!CROPS[kind]) return; const sow = again && ripe && !!c, bed = g.world.get(p.x, p.y - 1, p.z), key = [p.x, p.y, p.z].join(), old = g.save.oldcrops ?? []; if (old.includes(key) && !sow) g.save.oldcrops = old.filter(q => q !== key);
    if (sow) { g.save.crops.push([kind, p.x, p.y, p.z, 0, ...(c![5] !== undefined ? [c![5]] : [])] as Row); g.world.addProp('sprout' as never, p.x, p.y, p.z, 0); } else if (bed === B.farmland || bed === B.wet_soil) g.save.soil!.push([p.x, p.y, p.z, g.day]);
    const X = p.x + 0.5, Z = p.z + 0.5; g.bits.burst(X, p.y + 0.5, Z, ['#8fbf6a', '#ffce5c', '#e9d6ab'], ripe ? 16 : 6, 2.6); if (ripe) { g.drop(X, p.y + 0.6, Z, kind as ItemId, CROPS[kind].yields + (CROPS[kind].best.includes(g.season as SeasonId) ? 1 : 0) + (c?.[6] ? 1 : 0) + (Math.random() < 0.4 * g.stats.luck ? 1 : 0)); g.xp(6); g.log('harvest'); g.log('harvest:' + kind); g.sfx('pickup'); } const seeds = (ripe && Math.random() < 0.55 ? 2 : 1) - (sow ? 1 : 0); if (seeds) g.drop(X, p.y + 0.5, Z, `seed_${kind}` as ItemId, seeds);
  }
  /** 7.0: with others, only one game lets things grow and tells the rest */ keeper = true;
  update(dt: number) {
    { const h = this.g.hero, p = h.pos; if ((this.step -= dt) < 0 && h.speed > 0.5 && this.wading(p.x, p.y, p.z)) { this.step = 0.34; this.g.bits.burst(p.x, p.y + 0.75, p.z, ['#bfeaf0', '#7fc4d6', '#e8fbff'], 6, 1.8); this.g.sfx('splash', 0.16, p.x, p.z); } }
    if ((this.wait -= dt) > 0) return; const g = this.g, w = g.world, step = 1 - this.wait; this.wait = 1; let ripe = 0;
    if (this.stale || --this.look <= 0) { this.look = 15; if (this.stale || g.save.ditch!.length) this.flow(); else this.seep.clear(); } const old = new Set(g.save.oldcrops), rain = g.rain > 0.35;
    if (!this.keeper) { this.clock = g.day + g.time; return; }
    const keep = g.save.soil!.filter(r => { if (Math.hypot(r[0] - g.hero.pos.x, r[2] - g.hero.pos.z) > 90) return true; const [x, y, z] = r, id = w.get(x, y - 1, z), q = w.propAt(x, z, y); if ((id !== B.farmland && id !== B.wet_soil) || (q && q.y === y && isCrop(q.type))) return false; const soaked = rain || this.near(x, y, z); if (soaked) r[3] = g.day; if (!soaked && g.day - r[3] >= 2) { w.set(x, y - 1, z, B.dirt, true); return false; } const wet = soaked || (r[3] === g.day && id === B.wet_soil); if (wet !== (id === B.wet_soil)) w.set(x, y - 1, z, wet ? B.wet_soil : B.farmland, true); return true; }); if (keep.length !== g.save.soil!.length) g.save.soil = keep;
    const now = g.day + g.time, passed = this.clock < 0 ? 0 : Math.max(0, Math.min(1, now - this.clock)) * 540, frozen = g.creative && !passed, grow = frozen ? step : passed, slept = passed > 20; this.clock = now; // the calendar counts, so a night in bed does too
    for (const c of g.save.crops) {
      const k = CROPS[c[0] as CropId]; if (!k) continue; if (rain) c[5] = g.day; const wet = c[5] === g.day || (slept && c[5] === g.day - 1) || this.near(c[1], c[2], c[3]), id = w.get(c[1], c[2] - 1, c[3]); if (c[5] !== undefined && c[5] !== g.day) c[5] = -1; if (wet ? id === B.farmland : id === B.wet_soil) w.set(c[1], c[2] - 1, c[3], wet ? B.wet_soil : B.farmland, true);
      if (c[4] >= GROW) continue; const lit = g.creative || g.dark(c[1], c[3]) < 0.5, was = c[4]; c[4] = Math.min(GROW, c[4] + grow * (lit && (wet || g.creative || old.has(c[1] + ',' + c[2] + ',' + c[3])) ? (c[6] ? 1.5 : 1) * Math.max(0.9, Math.min(1.1, this.sky)) * this.pace(c[0] as CropId, c[1], c[3]) : 0)); const at = (v: number) => (v >= GROW ? 2 : v > GROW * 0.45 ? 1 : 0);
      if (at(c[4]) !== at(was)) { const near = Math.hypot(c[1] - g.hero.pos.x, c[3] - g.hero.pos.z) < 60; w.addProp((at(c[4]) === 2 ? 'ripe_' : 'stalk_') + c[0] as never, c[1], c[2], c[3], 0); if (near) { g.bits.sparkle(c[1] + 0.5, c[2] + 0.5, c[3] + 0.5, ['#8fbf6a', '#ffce5c'], 7, 2); if (at(c[4]) === 2) ripe++; } }
    }
    if (ripe && !g.save.flags['l:ripe']) { g.save.flags['l:ripe'] = 1; g.say('Lumi: It GREW! We did nothing and it grew! Farming is the best kind of fighting.', 5); }
  }
  /** Drop crops whose plant is gone. */
  tidy() { const w = this.g.world; this.g.save.crops = this.g.save.crops.filter(c => { const p = w.propAt(c[1], c[3], c[2]); return !!p && p.y === c[2] && isCrop(p.type); }); }
}
