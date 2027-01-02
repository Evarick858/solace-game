// Animals in healed land. They graze, drink, hunt, nap in heaps, look after their young and run from storms and monsters. Looks and numbers live in fauna.ts.
// A weapon hurts them, an empty hand only startles. Feed one its favourite food and it is yours: tame animals are never lost and never hurt.
import * as THREE from 'three';
import type { Game, ItemId } from './api';
import { Cloud, rnd } from './ambience';
import { faunaPicture, SPECIES, bake, partsOf } from './fauna';
import type { AnimalId, Parts, Species } from './fauna';
import { uniforms } from './pixel';
import { H, SOLID_PROP, WATER_Y, clamp } from './world';
import type { Biome, Prop } from './world';
export { FAUNA, faunaPicture } from './fauna';
export type { AnimalId } from './fauna';

import { ANGRY, MORE, MOST, STEEDS } from './steeds';
import { saddleOf } from './fauna';
const TAU = Math.PI * 2, /** wild ones around the hero */ CAP = 16, /** tame ones in the whole world */ HERD = 24, GROWN = 2, turnTo = (a: number, b: number) => { const e = b - a; return Math.atan2(Math.sin(e), Math.cos(e)); };
const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
const LIGHTER = new Set<string>(['clear', 'rainbow', 'petals', 'aurora', 'starshower', 'spores', 'wind', 'fog', 'rain', 'snowfall', 'heat', 'ashfall']);
const GRASS = new Set(['tuft', 'tallgrass', 'drygrass', 'flower', 'bush', 'lanternflower', 'reeds', 'haystack', 'trough']), BLOOM = new Set(['flower', 'lanternflower', 'glowshroom', 'mushroom', 'blossom', 'planter', 'flowerpot', 'beehive', 'bush']);
const TREE = new Set(['oak', 'pine', 'snowpine', 'birch', 'autumn', 'blossom', 'willow', 'deadtree', 'lanterntree', 'palm', 'mango', 'jungletree', 'acacia', 'baobab', 'mangrove', 'cypress', 'glowtree']);
const isTree = (t: string) => TREE.has(t) || /tree|palm|pine|oak|willow|baobab|acacia/.test(t);
const NAMES = ['Button', 'Pudding', 'Biscuit', 'Pebble', 'Turnip', 'Noodle', 'Waffle', 'Clover', 'Mochi', 'Dumpling', 'Sir Fluff', 'Pickle', 'Bramble', 'Sprout', 'Muffin', 'Tuesday', 'Acorn', 'Crumb', 'Marzipan', 'Doily', 'Professor', 'Bean', 'Teacup', 'Nettle', 'Truffles', 'Gravy', 'Moss', 'Pancake', 'Lady Hoof', 'Socks', 'Figgy', 'Parsnip', 'Domino', 'Captain', 'Raisin', 'Bobbin', 'Custard', 'Hiccup', 'Thimble', 'Maple', 'Radish', 'Mister', 'Cobbler', 'Juniper', 'Toast', 'Lentil', 'Duchess', 'Pip', 'Barley', 'Sesame'];

/* ---------- drawing: one instanced mesh per body part, shared by everyone who has that part ---------- */
/** Colours above 1 shine, more so at night. A hurt animal is tinted far above 1 for a moment, so it flashes. */
const fur = new THREE.MeshLambertMaterial({ vertexColors: true });
fur.onBeforeCompile = s => { s.uniforms.uNight = uniforms.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*smoothstep(1.05,1.6,max(vColor.r,max(vColor.g,vColor.b)))*(.35+uNight*.75);'); };
class Crowd {
  private pools = new Map<THREE.BufferGeometry, { m: THREE.InstancedMesh; n: number }>();
  constructor(private scene: THREE.Scene) {}
  begin() { for (const p of this.pools.values()) p.n = 0; }
  add(g: THREE.BufferGeometry, at: THREE.Matrix4, k: number, shadow = true) {
    let p = this.pools.get(g); if (!p || p.n >= p.m.instanceMatrix.count) {
      const n = p ? p.m.instanceMatrix.count * 2 : 6, m = new THREE.InstancedMesh(g, fur, n); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      if (p) { (m.instanceMatrix.array as Float32Array).set(p.m.instanceMatrix.array as Float32Array); (m.instanceColor.array as Float32Array).set(p.m.instanceColor!.array as Float32Array); this.scene.remove(p.m); p.m.dispose(); } this.scene.add(m); p = { m, n: p ? p.n : 0 }; this.pools.set(g, p);
    }
    at.toArray(p.m.instanceMatrix.array as Float32Array, p.n * 16); const c = p.m.instanceColor!.array as Float32Array, i = p.n++ * 3; c[i] = c[i + 1] = c[i + 2] = k;
  }
  end() { for (const p of this.pools.values()) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor!.needsUpdate = true; } } }
}
const ROOT = new THREE.Matrix4(), PART = new THREE.Matrix4(), OUT = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3();
const set = (m: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy = sx, sz = sx) => m.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
/** things carried in the mouth */
const small = (w: number, h: number, c: string, cap = '') => bake([[-w / 2, -h / 2, -w / 2, w, h, w, c], ...(cap ? [[-w / 3, h / 2, -w / 3, w / 1.5, h * 0.35, w / 1.5, cap] as [number, number, number, number, number, number, string]] : [])]).geometry();
const NUT = small(0.11, 0.1, '#b98a4a', '#6b4631'), STICK = bake([[-0.25, -0.03, -0.03, 0.5, 0.06, 0.06, '#8a5f3c'], [0.12, 0.02, -0.02, 0.05, 0.12, 0.05, '#6cae4c']]).geometry(), LOOT = small(0.17, 0.17, '#ff9a4a', '#6cae4c'), FISH = bake([[-0.16, -0.05, -0.03, 0.26, 0.11, 0.06, '#9fc4d8'], [0.08, -0.07, -0.02, 0.09, 0.15, 0.04, '#6d9ab8']]).geometry();

/* ---------- one animal ---------- */
type Mood = 'idle' | 'graze' | 'walk' | 'go' | 'flee' | 'follow' | 'sleep' | 'peek' | 'hunt' | 'fight' | 'drink' | 'dig' | 'gnaw' | 'climb' | 'fly' | 'proud';
/** A tame animal. It exists here even while nobody is near enough to see it. */
interface Rec { id: AnimalId; v: number; x: number; y: number; z: number; /** day of the last gift */ day: number; name: string; /** 0 = grown up, else the day it was born */ born: number; follow: boolean; a: Animal | null; /** day of the last meal */ fed: number; bred: number; /** where it stays */ hx: number; hz: number; /** 0 bare, 1 saddled, 2 ridden in */ sad?: number; /** number of its saddlebag */ bag?: number }
const gearOfRec = (r: Rec) => (r.sad ?? 0) + (r.bag ?? 0) * 10, readGear = (n?: number) => ({ sad: (n ?? 0) % 10, bag: Math.floor((n ?? 0) / 10) });
export class Animal {
  /** somebody sits on it: how far the climb up is (0..1), and how it throws itself about */ ridden = false; rk = 0; hop = 0; tiltX = 0; tiltZ = 0; /** stamping before it comes: seconds left */ warn = 0; /** what the bites so far have earned */ luck = 0;
  p: Parts; bareNow = 0; vy = 0; yaw = Math.random() * TAU; aim = 0; mood: Mood = 'idle'; t = rnd(0.5, 3); step = 0; love = 0; sq = 0; phase = Math.random() * 9; stuck = 0; gone = false; inv = 0; tick = Math.random() * 0.5; k: Species; tone = rnd(0.94, 1.05);
  hp: number; flash = 0; dead = 0; side = 1; /** knocked back */ kx = 0; kz = 0; rec: Rec | null = null; baby = false; mother: Animal | null = null; lead: Animal | null = null; fed = 0; given = 0; met = false;
  /** walking somewhere for a reason */ tx = 0; tz = 0; then: Mood = 'idle'; prey: Animal | null = null; hunger = rnd(8, 50); thirst = rnd(20, 70); lay = rnd(60, 260); work = 0; carry: THREE.BufferGeometry | null = null; hold: ItemId | null = null; holdT = 0;
  /** fighting */ rage = 0; wind = 0; lunge = 0; cool = 0; onFoe = false; /** flying */ air = 0; fx = 0; fy = 0; fz = 0; ft = 0; away = false;
  /** smoothed for drawing, and where it was drawn last */ by = 0; hx = 0; hy = 0; low = 0; roll = 0; wade = false; fxd = 0; fzd = 0; v0 = 0; gait = Math.random() * 6;
  constructor(public id: AnimalId, public v: number, public x: number, public y: number, public z: number) { this.k = SPECIES[id]; this.p = partsOf(id, v); this.hp = this.k.hp; this.aim = this.yaw; this.fxd = x; this.fzd = z; }
  get size() { return this.k.size * (this.baby ? 0.56 : 1); } get rad() { return this.k.rad * (this.baby ? 0.6 : 1); } get tall() { return this.p.tall * this.size + (this.k.lift ?? 0); }
}
/** small signs above a head: a heart, a sleepy z, an angry mark */
const SIGN = { heart: [['.x.x.', 'xxxxx', 'xxxxx', '.xxx.', '..x..'], '#ff5f7a', '#ffb0bd'], zed: [['xxxx.', '...x.', '..x..', '.x...', 'xxxx.'], '#cfe0ff', '#ffffff'], mark: [['..x..', '..x..', '..x..', '.....', '..x..'], '#ff7a3a', '#ffce5c'], note: [['..xx.', '..x.x', '..x..', 'xxx..', 'xxx..'], '#ffe08a', '#ffffff'] } as const;
type SignId = keyof typeof SIGN; const INK = new Map<string, THREE.Color>(); for (const k in SIGN) for (const c of [SIGN[k as SignId][1], SIGN[k as SignId][2]]) INK.set(c, new THREE.Color(c));
/** What F would do. */
export interface AnimalOffer { label: string; id: AnimalId; /** its name, if it has one */ name: string; go: () => void }
export interface GroundItem { x: number; y: number; z: number; id: ItemId; take: () => void }

export class Wildlife {
  list: Animal[] = []; herd: Rec[] = []; /** game.ts may fill this in: the nearest thing lying on the ground, so monkeys have something to steal */ loot: ((x: number, z: number, r: number) => GroundItem | null) | null = null;
  private signs: { x: number; y: number; z: number; t: number; s: number; k: SignId }[] = []; private wait = 0.4; private still = 0; private art: Cloud; private crowd: Crowd; private first = true; private slow = 0; private tidy = 5; private table = new Map<Biome, Species[]>(); private scolded = -99; private babies: { t: number; a: Rec; b: Rec }[] = [];
  constructor(private g: Game) {
    this.art = new Cloud(g.scene, 'glow', 520); this.crowd = new Crowd(g.scene); this.load(); (g as unknown as { fauna: Wildlife }).fauna = this;
    g.on(e => { if (e.k === 'season') for (const a of this.list) if (!a.rec && a.k.year[e.id] === 0) { a.t = 0; if (a.k.fly || a.k.lift) this.flyOff(a); } });
  }

  /* ---------- who lives where ---------- */
  private near(x: number, z: number, r = 3) { const w = this.g.world; return w.isWater(x + r, z) || w.isWater(x - r, z) || w.isWater(x, z + r) || w.isWater(x, z - r); }
  /** Everyone who could turn up here, now. */
  private locals(b: Biome): Species[] { let l = this.table.get(b); if (!l) this.table.set(b, (l = Object.values(SPECIES).filter(s => s.lives[b]))); return l; }
  private odds(s: Species, b: Biome, shore: boolean): number {
    const g = this.g, night = g.night > 0.55; if ((s.water === 'near' && !shore) || (s.active === 'night' && !night) || (s.active === 'day' && night && Math.random() < 0.6)) return 0;
    let w = s.lives[b]! * (s.year[g.season] ?? 1); if (shore && s.water === 'near') w *= 2.6; if (g.rain > 0.4 && (s.id === 'frog' || s.id === 'toad' || s.id === 'duck' || s.id === 'lampsnail')) w *= 2; if (night && s.active === 'night') w *= 2.2;
    let n = 0; for (const a of this.list) if (a.id === s.id && !a.rec) n++; return n >= (this.locals(b).length < 8 ? s.group + 2 : Math.max(2, s.group)) ? 0 : w / (1 + n);
  }
  private kindAt(x: number, z: number): Species | null {
    const b = this.g.world.biome(x, z), l = this.locals(b), shore = this.near(x, z) || this.near(x, z, 1); let sum = 0; const w = l.map(s => (sum += this.odds(s, b, shore))); if (sum <= 0) return null; const r = Math.random() * sum; return l[w.findIndex(q => q > r)] ?? null;
  }
  /** Can something stand (or float) in this cell? */
  private free(x: number, y: number, z: number, self?: Animal): boolean {
    const w = this.g.world, X = Math.floor(x), Z = Math.floor(z), wet = w.isWater(X, Z) && y < WATER_Y + 0.6; if (wet && !(self && (self.wade || self.k.swim || self.k.lift))) return false; if (w.get(X, Math.floor(y + 0.1), Z) || w.get(X, Math.floor(y + 0.9), Z) || (self && self.tall > 1.75 && w.get(X, Math.floor(y + 1.7), Z))) return false; const p = w.propAt(X, Z, y);
    if (self && !self.k.lift && X !== Math.floor(self.x) && Z !== Math.floor(self.z)) { const shut = (a: number, b: number) => { const q = w.propAt(a, b, y); return !!q && (q.type === 'fence' || q.type === 'gate') && Math.abs(q.y - y) < 1.2; }; if (shut(X, Math.floor(self.z)) && shut(Math.floor(self.x), Z)) return false; } // no slipping through where two fences touch at a corner
    return !(p && SOLID_PROP[p.type] && Math.abs(p.y - y) < 1.2 && !(self && Math.floor(self.x) === X && Math.floor(self.z) === Z));
  }
  /** Wide animals also need room at the shoulders. */
  private room(a: Animal, x: number, y: number, z: number, dir: number): boolean { if (!this.free(x, y, z, a)) return false; const r = a.rad; if (r < 0.45) return true; const c = Math.cos(dir) * r * 0.85, s = -Math.sin(dir) * r * 0.85; return this.free(x + c, y, z + s, a) && this.free(x - c, y, z - s, a); }
  /** Height of the ground, or of the water for those who swim. */
  private under(a: Animal, x: number, y: number, z: number): number { const w = this.g.world, f = w.floorAt(x, y, z); return w.isWater(Math.floor(x), Math.floor(z)) && f < WATER_Y ? Math.max(f, a.k.lift ? WATER_Y : WATER_Y - Math.min(0.75, a.p.leg * a.size * 0.95 + 0.06)) : f; }
  private make(s: Species, v: number, x: number, y: number, z: number): Animal { const a = new Animal(s.id, clamp(v, 0, s.variants - 1), x, y, z); this.list.push(a); return a; }
  private spawn(near: boolean) {
    const g = this.g, h = g.hero.pos, wild = this.wild(), star = this.starry(), wet = !star && Math.random() < 0.45; for (let q = 0; q < 22; q++) {
      const a = Math.random() * TAU, r = near ? rnd(6, 14) : rnd(24, 30), x = Math.floor(h.x + Math.sin(a) * r), z = Math.floor(h.z + Math.cos(a) * r); if (g.world.structures(x, z, 4).some(q => (q.kind === 'keep' || q.kind === 'galleon' || q.kind === 'nest' || q.kind === 'kingdom') && Math.hypot(q.x - x, q.z - z) < q.r)) continue; /* no beast will graze in that shadow */ if ((g.dark(x, z) > 0.35 && (wild >= 8 || g.night > 0.5)) || /* swallowed land keeps a few animals by day; healed land is full of them */ g.world.isWater(x, z) || (wet && q < 14 && !this.near(x, z))) continue; const s = star ? SPECIES.veilcalf : this.kindAt(x, z); if (!s) { if (q > 16) return; continue; }
      this.settle(s, x, z, Math.min(1 + Math.floor(Math.random() * s.group), Math.max(1, CAP - wild)), h.y); return;
    }
  }
  /** In Starveil every night has its visitor from above. */
  private starry() { const g = this.g; return g.season === 'starveil' && g.night > 0.6 && g.underground < 0.5 && !this.list.some(a => a.id === 'veilcalf' && !a.rec); }
  /** A small family: a leader, some friends, now and then a young one. */
  private settle(s: Species, x: number, z: number, n: number, near: number) {
    const w = this.g.world, coat = s.coat?.[w.biome(x, z)], base = Math.floor(Math.random() * s.variants); let lead: Animal | null = null;
    for (let i = 0; i < n; i++) {
      const X = x + 0.5 + (i ? rnd(-2.4, 2.4) : 0), Z = z + 0.5 + (i ? rnd(-2.4, 2.4) : 0), y = w.floorAt(X, H, Z); if (Math.abs(y - near) > 9 || !this.free(X, y, Z)) continue;
      const a = this.make(s, coat ?? (Math.random() < 0.65 ? base : Math.floor(Math.random() * s.variants)), X, y, Z); if (lead) { a.lead = lead; if (i === n - 1 && n > 1 && Math.random() < 0.55 && s.id !== 'veilcalf') { a.baby = true; a.mother = lead; a.hp = Math.ceil(s.hp * 0.4); } } else lead = a;
    }
  }
  private wild() { let n = 0; for (const a of this.list) if (!a.rec) n++; return n; }
  /** For the creative menu and for tests. */
  spawnAnimal(id: AnimalId, x: number, z: number, v?: number): Animal | null { const s = SPECIES[id]; if (!s || this.list.length > 90) return null; const g = this.g, y = g.world.floorAt(x, Math.min(H, g.hero.pos.y + 6), z), a = this.make(s, v ?? Math.floor(Math.random() * s.variants), x, g.world.isWater(Math.floor(x), Math.floor(z)) ? Math.max(y, WATER_Y) : y, z); g.sfx(s.sfx, s.vol, x, z); g.bits.burst(x, y + 0.4, z, s.bits, 10, 2.4); return a; }
  /** Healed caves have small, harmless lodgers. */
  private lodger() { const g = this.g, h = g.hero.pos; let n = 0; for (const a of this.list) if (a.k.cave) n++; if (n > 3) return; for (let q = 0; q < 8; q++) { const a = Math.random() * TAU, r = rnd(7, 14), x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r, y = g.world.floorAt(x, h.y + 2, z); if (Math.abs(y - h.y) > 3 || g.world.ceilingAt(x, y, z) >= H || !this.free(x, y, z)) continue; this.make(SPECIES[Math.random() < 0.5 ? 'lampsnail' : 'glowbeetle'], Math.floor(Math.random() * 2), x, y, z); return; } }

  /* ---------- the herd: tame animals ---------- */
  private load() { for (const q of this.g.save.herd ?? []) { const s = SPECIES[q?.[0]]; if (!s || !q.slice(1, 6).every(n => typeof n === 'number' && isFinite(n))) continue; const born = Math.floor(q[1] / 100); this.herd.push({ id: s.id, v: q[1] % 50, follow: q[1] % 100 >= 50, born, x: q[2], y: q[3], z: q[4], day: q[5], name: String(q[6] || pick(NAMES)), a: null, fed: 0, bred: 0, hx: q[2], hz: q[4], ...readGear(q[7]) }); } }
  private row(r: Rec): Game['save']['herd'][number] { const a = r.a; if (a) { r.x = a.x; r.y = a.y; r.z = a.z; } return [r.id, r.v + (r.follow ? 50 : 0) + r.born * 100, r.x, r.y, r.z, r.day, r.name, gearOfRec(r)]; }
  private part(r: Rec) { const q = this.row(r); if (r.a) { r.a.rec = null; r.a.gone = true; r.a = null; } this.herd.splice(this.herd.indexOf(r), 1); return q; }
  /** Takes every tame animal standing in some place out of the world, for a ship or a wagon to carry. */
  stow(f: (x: number, y: number, z: number) => boolean) { const l = this.herd.filter(r => { const a = r.a ?? r; return f(a.x, a.y, a.z); }).map(r => this.part(r)); this.save(); return l; }
  land(l: Game['save']['herd']) { for (const q of l) this.herd.push({ id: q[0] as AnimalId, v: q[1] % 50, follow: q[1] % 100 >= 50, born: Math.floor(q[1] / 100), x: q[2], y: q[3], z: q[4], day: q[5], name: q[6], a: null, fed: 0, bred: 0, hx: q[2], hz: q[4], ...readGear(q[7]) }); this.save(); this.slow = 0; }
  private byMe(x: number, z: number, r: number): Rec | null { let b: Rec | null = null, d = r; for (const q of this.herd) if (q.a && !q.a.dead) { const e = Math.hypot(q.a.x - x, q.a.z - z); if (e < d) { d = e; b = q; } } return b; }
  nearBy(x: number, z: number, r: number) { return this.byMe(x, z, r)?.name ?? null; }
  pickUp(x: number, z: number, r: number) { const q = this.byMe(x, z, r); if (!q) return null; const o = this.part(q); this.save(); return o; }
  show(q: Game['save']['herd'][number]): THREE.Object3D | null { const s = SPECIES[q[0]]; if (!s) return null; const m = new THREE.Mesh(faunaPicture(q[0] as AnimalId, q[1] % 50), fur); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, l = Math.max((b.max.z - b.min.z) / 1.15, (b.max.x - b.min.x) / 0.85); m.scale.setScalar(Math.min(s.size * (q[1] >= 100 ? 0.56 : 1), 1 / l)); m.position.y = 0; m.castShadow = true; const o = new THREE.Group(); o.add(m); return o; }
  /** Writes the herd into the save. Called by itself whenever something changes. */
  save() { this.g.save.herd = this.herd.map(r => { const a = r.a, n = (q: number) => Math.round(q * 10) / 10; if (a) { r.x = a.x; r.y = a.air || a.k.lift ? this.under(a, a.x, a.y + 0.4, a.z) : a.y; r.z = a.z; } return [r.id, r.v + (r.follow ? 50 : 0) + r.born * 100, n(r.x), n(r.y), n(r.z), r.day, r.name, gearOfRec(r)]; }); }
  /** Tame ones appear when the hero is near, and followers catch up if they were left behind. */
  private tend() {
    const g = this.g, h = g.hero.pos; for (const r of this.herd) {
      if (r.born && g.day - r.born >= GROWN) { r.born = 0; if (r.a) { r.a.baby = false; r.a.mother = null; r.a.sq = 1; this.sign(r.a, 'heart'); } this.save(); }
      const a = r.a; if (r.follow && (a ? Math.hypot(a.x - h.x, a.z - h.z) > 21 || (Math.hypot(a.x - h.x, a.z - h.z) > 9 && Math.abs(a.y - h.y) > 7) : true)) { const at = this.beside(h.x, h.y, h.z); if (at) { r.x = at[0]; r.y = at[1]; r.z = at[2]; if (a) { a.x = r.x; a.y = r.y; a.z = r.z; a.air = a.vy = 0; a.mood = 'follow'; } else this.wake(r); } continue; }
      const d = Math.hypot((a ?? r).x - h.x, (a ?? r).z - h.z); if (!a && d < 30) this.wake(r); else if (a && d > 40) { r.x = a.x; r.y = a.y; r.z = a.z; r.a = null; a.gone = true; }
    }
  }
  private beside(x: number, y: number, z: number): [number, number, number] | null { const w = this.g.world, back = this.g.hero.yaw + Math.PI; for (let i = 0; i < 14; i++) { const a = back + rnd(-1.4, 1.4), r = rnd(3, 6), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, Y = w.floorAt(X, y + 1.5, Z); if (Math.abs(Y - y) < 2.5 && this.free(X, Y, Z)) return [X, Y, Z]; } return null; }
  private wake(r: Rec) { const s = SPECIES[r.id], w = this.g.world, wet = w.isWater(Math.floor(r.x), Math.floor(r.z)), y = wet ? WATER_Y : this.free(r.x, r.y, r.z) ? w.floorAt(r.x, r.y + 0.4, r.z) : w.floorAt(r.x, H, r.z), a = this.make(s, r.v, r.x, y, r.z); a.rec = r; r.a = a; a.wade = true; a.baby = r.born > 0; a.t = rnd(0, 2); if (s.gift.label === 'Shear' && r.day === this.g.day) a.bareNow = 60; if (a.baby) { let bd = 12; for (const q of this.list) if (q.rec && q !== a && q.id === a.id && !q.baby) { const d = Math.hypot(q.x - a.x, q.z - a.z); if (d < bd) { bd = d; a.mother = q; } } } }
  private adopt(a: Animal) {
    const g = this.g, used = new Set(this.herd.map(r => r.name)), left = NAMES.filter(n => !used.has(n)), name = pick(left.length ? left : NAMES), r: Rec = { id: a.id, v: a.v, x: a.x, y: a.y, z: a.z, day: g.day, name, born: a.baby ? g.day : 0, follow: false, a, fed: g.day, bred: 0, hx: a.x, hz: a.z };
    a.rec = r; a.wade = true; a.lead = null; a.rage = 0; a.hp = a.k.hp; this.herd.push(r); this.save(); for (let i = 0; i < 7; i++) this.sign(a, 'heart', i * 0.16); g.sfx('levelup', 0.5); g.bits.sparkle(a.x, a.y + a.tall * 0.6, a.z, ['#ffce5c', '#ff9ab0', '#ffffff'], 18, 3); g.emit({ k: 'tame', id: a.id }); g.log('tamed'); g.log('tame:' + a.id); g.xp(12);
    g.say(`Lumi: ${pick([`This one is ${name}. I have decided.`, `${name}! It looks like a ${name}. Hello, ${name}.`, `It chose us. It is called ${name} and it lives here now.`, `I am naming it ${name}. You may name the next one. Probably.`])}`, 4.5);
  }
  private birth(a: Rec, b: Rec) {
    const g = this.g, m = a.a, q = b.a; if (!m || !q || this.herd.length >= HERD) return; const c = this.make(m.k, Math.random() < 0.5 ? a.v : b.v, (m.x + q.x) / 2, Math.max(m.y, q.y), (m.z + q.z) / 2); c.baby = true; c.mother = m; const used = new Set(this.herd.map(r => r.name)), left = NAMES.filter(n => !used.has(n)), name = pick(left.length ? left : NAMES);
    if (!this.free(c.x, c.y, c.z, c)) { c.x = m.x; c.y = m.y; c.z = m.z; } c.wade = true; c.rec = { id: m.id, v: c.v, x: c.x, y: c.y, z: c.z, day: g.day, name, born: g.day, follow: a.follow, a: c, fed: 0, bred: 0, hx: a.hx, hz: a.hz }; this.herd.push(c.rec); c.sq = 1; for (let i = 0; i < 4; i++) this.sign(c, 'heart', i * 0.2); g.sfx('lumi', 0.6); g.bits.sparkle(c.x, c.y + 0.5, c.z, ['#ffffff', '#ffce5c', '#ff9ab0'], 16, 3); g.log('babies'); g.say(`Lumi: Oh! There is a small one now. ${name}. It has ears and everything.`, 5); this.save();
  }

  /* ---------- what the game calls ---------- */
  private reach(a: Animal, x: number, z: number) { return Math.hypot(a.x - x, a.z - z) - a.rad * 0.8; }
  private find(x: number, z: number, r: number, ok: (a: Animal) => boolean = () => true): Animal | null { let b: Animal | null = null; const y = this.g.hero.pos.y; for (const a of this.list) { if (a.dead || a.air > 0.4 || Math.abs(a.y - y) > 1.8 || !ok(a)) continue; const d = this.reach(a, x, z); if (d < r) { r = d; b = a; } } return b; }
  nearest(x: number, z: number, r: number): { id: AnimalId; name: string; x: number; y: number; z: number } | null { const a = this.find(x, z, r); return a ? { id: a.id, name: a.k.name, x: a.x, y: a.y, z: a.z } : null; }
  private ready(a: Animal) { const day = this.g.day; return !a.baby && (a.rec ? a.rec.day !== day : !!a.k.gift.free && a.given !== day) && !(a.k.gift.label === 'Shear' && a.bareNow > 0); }
  /** What F does with the animal beside the hero. Null when there is none, or when it is in no mood. */
  offer(x: number, z: number, r = 1.7): AnimalOffer | null {
    const g = this.g, a = this.find(x, z, r, q => q.mood !== 'fight' && q.mood !== 'hunt'); if (!a) return null; const k = a.k, t = a.rec, held = g.held()?.id, fond = !!held && k.food.includes(held), say = (label: string, go: () => void): AnimalOffer => ({ label, id: a.id, name: t?.name ?? '', go });
    const big = STEEDS[a.id]; if (big && !t && fond) return say('Offer food', () => this.coax(a, held!));
    if (fond && (t ? t.fed !== g.day : true)) return say('Feed', () => this.feed(a, held!));
    if (big && t && !a.baby) { if (t.sad) return say(t.name, () => void this.menu(a)); if (held?.startsWith('saddle_') || g.count(big.saddle)) return say('Put on the saddle', () => this.tack(a, held?.startsWith('saddle_') ? held : big.saddle)); } if (this.ready(a)) return say(k.gift.label, () => this.collect(a));
    if (t) return say(t.follow ? 'Stay here' : 'Follow me', () => { t.follow = !t.follow; const q = a; t.hx = q.x; t.hz = q.z; q.love = 0; q.mood = t.follow ? 'follow' : 'idle'; q.t = 1; q.sq = 0.8; this.sign(q, t.follow ? 'note' : 'heart'); g.sfx(k.sfx, k.vol + 0.15, q.x, q.z); g.sfx(t.follow ? 'whistle' : 'lumi', 0.3); g.ui.toast(t.follow ? `${t.name} is coming along` : `${t.name} stays here`); this.save(); });
    if (k.temper === 'hunter' && a.mood !== 'sleep' && !g.creative) return null; return say('Pet', () => { g.log('pets'); this.pet(a); });
  }
  /** What the one on its back may do; game.ts fills this in. */ onRide: ((a: Animal) => void) | null = null;
  /** One bite for a big wild one: it stays, it thinks about it, or it takes offence. */
  private coax(a: Animal, id: ItemId) {
    const g = this.g, q = STEEDS[a.id]; if (this.herd.length >= HERD) { g.say('Lumi: Twenty-four. I counted. That is not a herd, that is a village.', 3.5); return; } if (!g.take(id, 1)) return;
    a.sq = 1; a.aim = Math.atan2(g.hero.pos.x - a.x, g.hero.pos.z - a.z); a.mood = 'proud'; a.t = 1.6; g.sfx('eat', 0.5); g.log('fed'); g.bits.burst(a.x + Math.sin(a.yaw) * a.rad, a.y + a.p.m.neck[0] * a.size, a.z + Math.cos(a.yaw) * a.rad, ['#e2483d', '#ffd98a', '#8cc156'], 7, 1.6);
    const roll = Math.random(), odds = Math.min(MOST, q.luck + a.luck), lost = roll < ANGRY; if (!lost && roll < ANGRY + odds) { this.adopt(a); g.ui.toast(`Next: a ${g.def(q.saddle)?.name.toLowerCase()}`, q.saddle); return; }
    a.luck += MORE; if (lost && !g.creative) { this.enrage(a); g.ui.toast(`${a.k.name}: it did NOT like that`, id); if (!g.save.flags['l:coax']) { g.save.flags['l:coax'] = 1; g.say('Lumi: It is stamping. Stamping means MOVE. We try again when it has calmed down.', 5); } return; }
    g.sfx(a.k.sfx, a.k.vol + 0.1, a.x, a.z); this.sign(a, 'note'); g.ui.toast(`${a.k.name}: not yet. It is thinking about it`, id);
  }
  private tack(a: Animal, id: ItemId) {
    const g = this.g, t = a.rec!, q = STEEDS[a.id]; if (id !== q.saddle) { g.sfx('deny', 0.5); g.say(`Lumi: Wrong size. ${t.name} needs the ${g.def(q.saddle)?.name.toLowerCase()}.`, 3.5); return; } if (!g.take(id, 1)) return;
    t.sad = 1; a.sq = 1; a.mood = 'proud'; a.t = 1.2; g.sfx('equip', 0.8); this.sign(a, 'heart'); this.save(); if (!g.save.flags['l:saddle']) { g.save.flags['l:saddle'] = 1; g.say(`Lumi: It fits. Now somebody has to sit on it. ${t.name} has views about that. Hold on tight.`, 5); }
  }
  private async menu(a: Animal) {
    const g = this.g, t = a.rec; if (!t) return; const todo: [string, () => void][] = [['Ride', () => this.onRide?.(a)], [t.follow ? 'Stay here' : 'Follow me', () => this.heel(a)]];
    if (a.id === 'elephant' && t.sad === 2) todo.push(['Open the saddlebag', () => { if (!t.bag) { t.bag = g.save.flags.bags = (g.save.flags.bags ?? 0) + 1; this.save(); } const id = `bag:${t.bag}`; g.save.chests[id] ??= Array.from({ length: 24 }, () => null); g.sfx('chest', 0.5); g.ui.chest(id, `${t.name}'s saddlebag`); }]);
    if (this.ready(a)) todo.push([`${a.k.gift.label} ${g.def(a.k.gift.id)?.name.toLowerCase() ?? ''}`.trim(), () => this.collect(a)]);
    a.mood = 'proud'; a.t = 1; const i = await g.ui.talk([{ who: t.name, portrait: '', text: t.sad === 2 ? pick(['(Looks at you. Looks at the horizon. Looks at you.)', '(Shifts its weight so the saddle sits right.)', '(Breathes on your hand. Warm.)']) : '(Has noticed the saddle. Has not forgiven the saddle.)', choices: [...todo.map(q => q[0]), 'Never mind'] }]);
    if (a.rec === t && !a.gone) todo[i]?.[1]();
  }
  private heel(a: Animal) { const t = a.rec!, g = this.g; t.follow = !t.follow; t.hx = a.x; t.hz = a.z; a.mood = t.follow ? 'follow' : 'idle'; a.t = 1; a.sq = 0.8; this.sign(a, t.follow ? 'note' : 'heart'); g.sfx(a.k.sfx, a.k.vol + 0.15, a.x, a.z); g.ui.toast(t.follow ? `${t.name} is coming along` : `${t.name} stays here`); this.save(); }
  /** It held out, the rider did not: now and then that undoes everything. */
  thrown(a: Animal) {
    const g = this.g, t = a.rec; if (!t) return; const q = STEEDS[a.id]; a.sq = 1; g.sfx(a.k.sfx, a.k.vol + 0.25, a.x, a.z); if (Math.random() >= q.lose) { a.mood = 'proud'; a.t = 1.5; this.sign(a, 'mark'); g.ui.toast(`${t.name} threw you off. Try again`, q.saddle); return; }
    this.herd.splice(this.herd.indexOf(t), 1); a.rec = null; a.luck = 0; a.love = 0; a.mood = 'flee'; a.t = 2.2; a.aim = a.yaw; g.drop(a.x, a.y + 1, a.z, q.saddle, 1); for (let i = 0; i < 3; i++) this.sign(a, 'mark', i * 0.3); this.save(); g.ui.toast(`${t.name} went wild again`, q.saddle); g.say(`Lumi: And it is gone. It left the saddle. That is almost polite. We start over with the ${this.nameOf(q.food[0])}.`, 5);
  }
  /** It gave in. */
  broken(a: Animal) { const g = this.g, t = a.rec; if (!t) return; t.sad = 2; for (let i = 0; i < 6; i++) this.sign(a, 'heart', i * 0.15); g.sfx('levelup', 0.6); g.bits.sparkle(a.x, a.y + a.tall * 0.7, a.z, ['#ffce5c', '#ffffff', '#8fdcc4'], 24, 4); g.log('rode:' + a.id); g.xp(20); g.say(`Lumi: You are still up there! ${t.name} has decided that counts.`, 4); this.save(); }
  settleHere(a: Animal) { const t = a.rec; a.ridden = false; a.rk = a.hop = a.tiltX = a.tiltZ = 0; a.vy = 0; a.mood = 'idle'; a.t = 1.5; if (t) { t.hx = a.x; t.hz = a.z; this.save(); } }
  private feed(a: Animal, id: ItemId) {
    const g = this.g, t = a.rec; if (!t && this.herd.length >= HERD) { g.say(`Lumi: Twenty-four. I counted. That is not a herd, that is a village.`, 3.5); return; } if (!g.take(id, 1)) return;
    a.fed++; a.love = t ? 0 : 26; a.rage = 0; a.mood = t ? 'proud' : 'follow'; a.t = 1.4; a.sq = 1; a.aim = Math.atan2(g.hero.pos.x - a.x, g.hero.pos.z - a.z); a.hp = Math.min(a.k.hp, a.hp + 4); if (a.hold) this.giveBack(a); g.sfx('eat', 0.5); g.sfx(a.k.sfx, a.k.vol + 0.15, a.x, a.z); g.bits.burst(a.x + Math.sin(a.yaw) * a.rad, a.y + a.p.m.neck[0] * a.size, a.z + Math.cos(a.yaw) * a.rad, ['#e2483d', '#ffd98a', '#8cc156'], 7, 1.6); for (let i = 0; i < 3; i++) this.sign(a, 'heart', i * 0.25); g.log('fed');
    if (!t) { if (a.fed >= a.k.trust) this.adopt(a); else g.ui.toast(`${a.k.name}: ${a.k.trust - a.fed} more and it stays`, id); return; }
    t.fed = g.day; if (a.baby) return; if (/^(cow|sheep|goat|pig|horse|chicken|duck|goose|camel|zebra|moose|ostrich|cloudram|elephant|rhino|boar)$/.test(a.id)) g.drop(a.x - Math.sin(a.yaw) * (a.rad + 0.4), a.y + 0.3, a.z - Math.cos(a.yaw) * (a.rad + 0.4), 'fertilizer', 1); const o = this.herd.find(r => r !== t && r.id === t.id && r.a && !r.a.baby && r.fed === g.day && r.bred !== g.day && Math.hypot(r.a.x - a.x, r.a.z - a.z) < 10); if (o && t.bred !== g.day) { if (this.herd.length >= HERD) { g.say('Lumi: They would like a small one. There is no more room for small ones.', 4); return; } o.bred = t.bred = g.day; o.a!.mood = 'proud'; o.a!.t = 2; a.t = 2; for (const q of [a, o.a!]) for (let i = 0; i < 3; i++) this.sign(q, 'heart', 0.3 + i * 0.3); this.babies.push({ t: 2, a: t, b: o }); }
  }
  /** Milk, wool, a feather: once a day, and nobody minds. */
  private collect(a: Animal) {
    const g = this.g, q = a.k.gift, t = a.rec, extra = t ? (this.well(t.hx, t.hz) || t.fed === g.day ? q.n : Math.random() < 0.25 ? 1 : 0) : 0; if (t) { t.day = g.day; this.save(); } else a.given = g.day; if (q.label === 'Shear') { a.bareNow = 110; g.bits.burst(a.x, a.y + a.tall * 0.5, a.z, a.k.bits, 14, 2.4); g.sfx('equip', 0.6); } a.sq = 1; a.mood = 'proud'; a.t = 1.2; a.aim = Math.atan2(g.hero.pos.x - a.x, g.hero.pos.z - a.z);
    this.sign(a, 'heart'); g.sfx(a.k.sfx, a.k.vol + 0.1, a.x, a.z); g.drop(a.x, a.y + 0.7, a.z, q.id, q.n + extra); g.log('gifts'); g.log(q.label === 'Shear' ? 'sheared' : q.label === 'Milk' ? 'milked' : 'collected');
  }
  petNearest(): boolean { const p = this.g.hero.pos, a = this.find(p.x, p.z, 1.9); if (!a) return false; this.pet(a); return true; }
  private pet(a: Animal) {
    const g = this.g, p = g.hero.pos; if (!a.rec) { a.love = 28; a.mood = 'follow'; } else a.mood = 'proud'; a.t = 1.1; a.sq = 1; a.stuck = 0; a.rage = 0; a.aim = Math.atan2(p.x - a.x, p.z - a.z); if (a.hold) this.giveBack(a); g.sfx(a.k.sfx, a.k.vol + 0.15, a.x, a.z); g.sfx('lumi', 0.35); for (let i = 0; i < 4; i++) this.sign(a, 'heart', i * 0.28);
    const l = SPECIES[a.id], f = g.save.flags; if (!f['l:tame'] && !a.rec) { f['l:tame'] = 1; g.say(`Lumi: It likes you. It would like you more with ${this.nameOf(l.food[0])} in your hand.`, 4.5); }
  }
  private nameOf(id: ItemId) { return this.g.def(id)?.name.toLowerCase() ?? id; }
  private giveBack(a: Animal) { if (a.hold) this.g.drop(a.x, a.y + 0.6, a.z, a.hold, 1); a.hold = null; a.carry = null; a.holdT = 0; }

  /** A blow lands around x,z. Without dmg it depends on what the hero holds: a weapon hurts, anything else only startles. True if an animal noticed. */
  strikeAt(x: number, z: number, reach: number, dmg?: number): boolean {
    const g = this.g, s = g.held(), d = s ? g.def(s.id) : null, armed = d?.kind === 'weapon'; dmg ??= armed ? Math.max(1.5, d!.dmg ?? 2) * (g.stats?.dmg ?? 1) : 0; return this.blow(x, z, reach, dmg, g.hero.pos.x, g.hero.pos.z, g.hero.pos.y) > 0;
  }
  /** Arrows, Lumi's powers, falling rocks: everybody within r is hurt. Returns how many. y = height of the ground there. */
  hitCircle(x: number, z: number, r: number, dmg: number, y = this.g.hero.pos.y, fromX = this.g.hero.pos.x, fromZ = this.g.hero.pos.z): number { return this.blow(x, z, r, dmg, fromX, fromZ, y); }
  private blow(x: number, z: number, r: number, dmg: number, fx: number, fz: number, y: number): number {
    let n = 0; for (const a of this.list) { if (a.dead || a.ridden || a.inv > 0 || Math.abs(a.y - y) > 1.7 + (a.air ? 1.5 : 0) || this.reach(a, x, z) > r || (a.rec && dmg > 0)) continue; n++; this.hurt(a, dmg, fx, fz); } return n;
  }
  private hurt(a: Animal, dmg: number, fx: number, fz: number, byAnimal = false) {
    const g = this.g, l = Math.hypot(a.x - fx, a.z - fz) || 1; a.inv = 0.28; a.sq = 1; a.vy = Math.max(a.vy, a.k.rad > 0.45 ? 1.5 : 3.6); a.love = 0; if (a.hold) this.giveBack(a); g.sfx(a.k.sfx, a.k.vol + 0.2, a.x, a.z); if (a.air) { a.air = 0; a.vy = 0; }
    if (a.baby && dmg > 0) { dmg = 0; if (g.t - this.scolded > 20) { this.scolded = g.t; g.say('Lumi: That is a BABY. Its mother is looking at you. So am I.', 3.5); } const m = a.mother; if (m && !m.dead && m.k.temper !== 'shy') this.enrage(m); }
    if (dmg <= 0) { g.sfx('land', 0.6); g.bits.burst(a.x, a.y + 0.5, a.z, a.k.bits, 7, 2.2); if (!a.rec) { if (STEEDS[a.id] && !byAnimal && !a.baby) this.enrage(a); else this.scare(a, 3.5, fx, fz); } return; }
    a.hp -= dmg; a.flash = 0.12; a.kx = ((a.x - fx) / l) * 5 / (1 + a.rad * 2); a.kz = ((a.z - fz) / l) * 5 / (1 + a.rad * 2); g.sfx('hit', 0.6, a.x, a.z); g.bits.burst(a.x, a.y + a.tall * 0.5, a.z, a.k.bits, 9, 2.8); if (!byAnimal) { (g.enemies as unknown as { fx?: { word?: (s: string, x: number, y: number, z: number, c: string, k: number) => void } }).fx?.word?.(String(Math.max(1, Math.round(dmg))), a.x, a.y + a.tall + 0.3, a.z, '#fff6e0', 0.9); g.hitStop(0.03); }
    if (a.hp <= 0) { a.dead = 0.001; a.side = Math.random() < 0.5 ? 1 : -1; a.mood = 'idle'; g.sfx('land', 0.5, a.x, a.z); if (byAnimal) a.given = -1; return; }
    const angry = a.k.temper === 'bold' || a.k.temper === 'hunter'; if (angry && !byAnimal) this.enrage(a); else this.scare(a, rnd(3, 5), fx, fz);
    for (const o of this.list) if (o !== a && o.id === a.id && !o.rec && !o.dead && Math.hypot(o.x - a.x, o.z - a.z) < 9) { if (STEEDS[o.id] && !o.baby) continue; /* the big ones settle their own affairs */ if (angry && !o.baby && !byAnimal && o.k.group > 1) this.enrage(o); else if (o.mood !== 'fight') this.scare(o, rnd(2, 4), fx, fz); }
  }
  private enrage(a: Animal) { const big = STEEDS[a.id]; if (big && this.g.creative) return; if (big && !a.rec && !a.baby && a.mood !== 'fight') { a.warn = 1; this.g.sfx(a.k.sfx, a.k.vol + 0.25, a.x, a.z); } if (this.g.creative || a.baby || a.rec) { if (!a.rec) this.scare(a, 3); return; } if (a.mood !== 'fight') this.sign(a, 'mark'); a.mood = 'fight'; a.onFoe = false; a.rage = 11; a.wind = a.lunge = 0; a.cool = Math.max(a.cool, 0.5); }
  /** Tip over, a small puff, and what it leaves behind. */
  private fall(a: Animal) {
    const g = this.g, y = a.y + 0.4; a.gone = true; g.bits.burst(a.x, y, a.z, ['#ffffff', '#e8e4f0', ...a.k.bits], 16, 2.6); g.sfx('soul', 0.12, a.x, a.z); if (a.given === -1) return; // taken by a hunter, not by the hero
    for (const [id, lo, hi, c] of a.k.drops) if (Math.random() < c * (c < 0.6 ? g.stats?.luck ?? 1 : 1)) g.drop(a.x + rnd(-0.3, 0.3), y + 0.3, a.z + rnd(-0.3, 0.3), id, lo + Math.floor(Math.random() * (hi - lo + 1)));
    g.emit({ k: 'hunt', id: a.id }); g.log('hunt:' + a.id); g.log('hunts'); g.xp(Math.round(2 + a.k.hp / 6));
  }
  private scare(a: Animal, t: number, x = this.g.hero.pos.x, z = this.g.hero.pos.z) { if (a.dead || a.air) return; a.mood = 'flee'; a.t = t; a.prey = null; a.aim = Math.atan2(a.x - x, a.z - z) + rnd(-0.4, 0.4); if (a.k.fly && !a.baby && !a.rec && Math.random() < 0.75) { if (!this.takeOff(a, a.aim, rnd(6, 10)) && Math.random() < 0.5) this.flyOff(a); } }
  private sign(a: Animal, k: SignId, late = 0) { if (this.signs.length > 40) return; const r = this.g.view.right, o = k === 'heart' ? rnd(-0.5, 0.5) : 0.15; this.signs.push({ x: a.x + r.x * o, y: a.y + a.tall + 0.25, z: a.z + r.z * o, t: -late, s: k === 'heart' ? rnd(0.045, 0.065) : k === 'mark' ? 0.075 : 0.05, k }); }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g, h = g.hero, p = h.pos; if (!(dt >= 0) || g.dreaming) return; this.still = h.speed < 0.4 ? this.still + dt : 0;
    if ((this.wait -= dt) < 0) { const n = this.wild(); this.wait = n < 7 ? 0.6 : rnd(1.5, 4); if (g.underground > 0.5) this.lodger(); else if (this.first) { this.first = false; for (let i = 0; i < 4; i++) this.spawn(true); } else if (n < CAP || (n < CAP + 2 && this.starry())) this.spawn(false); }
    if ((this.slow -= dt) < 0) { this.slow = 0.8; this.tend(); } if ((this.tidy -= dt) < 0) { this.tidy = 8; if (this.herd.length) this.save(); }
    for (let i = this.babies.length - 1; i >= 0; i--) if ((this.babies[i].t -= dt) <= 0) { const b = this.babies.splice(i, 1)[0]; this.birth(b.a, b.b); }
    const l = this.list; for (let i = 0; i < l.length; i++) this.live(l[i], dt, p.x, p.y, p.z); this.apart(dt);
    for (let i = l.length - 1; i >= 0; i--) if (l[i].gone) { const a = l[i]; if (a.rec) a.rec.a = null; l.splice(i, 1); for (const o of l) { if (o.lead === a) o.lead = null; if (o.mother === a) o.mother = null; if (o.prey === a) o.prey = null; } }
    this.crowd.begin(); for (const a of l) this.pose(a, dt, p); this.crowd.end(); this.paint(dt);
  }
  /** Nobody stands inside anybody else. */
  private apart(dt: number) { const l = this.list; for (let i = 0; i < l.length; i++) { const a = l[i]; if (a.air || a.dead || a.ridden) continue; for (let j = i + 1; j < l.length; j++) { const b = l[j]; if (b.air || b.dead || b.ridden) continue; const dx = b.x - a.x, dz = b.z - a.z, r = (a.rad + b.rad) * 0.95; if (dx > r || dx < -r || dz > r || dz < -r) continue; const d = Math.hypot(dx, dz) || 0.01; if (d >= r || Math.abs(a.y - b.y) > 1) continue; const q = (r - d) * Math.min(1, dt * 5) * 0.5, nx = (dx / d) * q, nz = (dz / d) * q; if (this.free(a.x - nx, a.y, a.z - nz, a)) { a.x -= nx; a.z -= nz; } if (this.free(b.x + nx, b.y, b.z + nz, b)) { b.x += nx; b.z += nz; } } } }
  private paint(dt: number) { // little pixel signs that always face the screen
    const c = this.art, R = this.g.view.right, U = this.g.view.up, yaw = this.g.view.yaw; c.begin();
    for (let i = this.signs.length - 1; i >= 0; i--) { const q = this.signs[i]; q.t += dt; if (q.t < 0) continue; if (q.t > 1.3) { this.signs.splice(i, 1); continue; } const [art, a, b] = SIGN[q.k], A = INK.get(a)!, B = INK.get(b)!, s = q.s * Math.min(1, q.t * 7) * Math.min(1, (1.3 - q.t) * 4), y = q.y + q.t * 0.85, w = Math.sin(q.t * 5 + i) * 0.1; for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) if (art[r][k] === 'x') { const u = (k - 2) * s * 1.45 + w, v = (2 - r) * s * 1.45; c.add(q.x + R.x * u + U.x * v, y + U.y * v, q.z + R.z * u + U.z * v, s * 1.5, s * 1.5, s * 1.5, r === 1 && k === 1 ? B : A, 1, yaw, -0.82); } }
    c.end();
  }

  /* ---------- minds ---------- */
  /** The nearest useful plant around an animal: one pass over the props of its own chunk. */
  private seek(a: Animal, ok: (t: string) => boolean, r: number): Prop | null { let b: Prop | null = null; const w = this.g.world; for (const p of w.chunk(Math.floor(a.x / 16), Math.floor(a.z / 16)).props) { if (Math.abs(p.y - a.y) > 2 || !ok(p.type)) continue; const d = Math.hypot(p.x + 0.5 - a.x, p.z + 0.5 - a.z) + Math.random() * 3; if (d < r) { r = d; b = p; } } return b; }
  private goTo(a: Animal, x: number, z: number, then: Mood, t = 8) { a.mood = 'go'; a.tx = x; a.tz = z; a.then = then; a.t = t; a.stuck = 0; }
  private shore(a: Animal): boolean { const w = this.g.world, o = Math.random() * TAU; for (let i = 0; i < 8; i++) { const q = o + (i * TAU) / 8, s = Math.sin(q), c = Math.cos(q); for (let r = 1; r < 8; r++) if (w.isWater(Math.floor(a.x + s * r), Math.floor(a.z + c * r))) { const k = a.k.swim ? r + 0.8 : Math.max(0, r - 0.9); this.goTo(a, a.x + s * k, a.z + c * k, 'drink'); return true; } } return false; }
  /** A short flight to somewhere it can stand. */
  private takeOff(a: Animal, dir: number, r: number): boolean { const g = this.g; for (let i = 0; i < 5; i++) { const q = dir + rnd(-0.7, 0.7) * (1 + i * 0.4), x = a.x + Math.sin(q) * r, z = a.z + Math.cos(q) * r, y = this.under(a, x, Math.min(H, a.y + 7), z); if (Math.abs(y - a.y) > 6 || !this.free(x, y, z, a) || (g.night > 0.5 && g.dark(x, z) > 0.6)) continue; a.mood = 'fly'; a.air = 0.01; a.ft = 0; a.fx = a.x; a.fy = a.y; a.fz = a.z; a.tx = x; a.tz = z; a.kz = a.kx = 0; a.step = y; a.away = false; a.aim = Math.atan2(x - a.x, z - a.z); if (Math.hypot(a.x - g.hero.pos.x, a.z - g.hero.pos.z) < 14) g.sfx('fx:wings', 0.35, a.x, a.z); return true; } return false; }
  private flyOff(a: Animal) { if (a.rec || a.dead) return; a.mood = 'fly'; a.away = true; a.air = Math.max(a.air, 0.01); a.ft = 0; a.aim = Math.random() * TAU; }
  private think(a: Animal, d: number) {
    const g = this.g, k = a.k, night = g.night > 0.6, q = Math.random(), home = a.rec, asleep = k.active === 'day' ? night : k.active === 'night' ? g.night < 0.35 && !g.underground : false;
    if (home?.follow) { a.mood = 'follow'; a.t = 2; return; } const m = a.mother; if (m && !m.dead && !m.gone) { const e = Math.hypot(m.x - a.x, m.z - a.z); if (e > 2.2) { this.goTo(a, m.x + rnd(-1, 1), m.z + rnd(-1, 1), m.mood === 'sleep' ? 'sleep' : 'idle', 4); return; } if (m.mood === 'sleep') { a.mood = 'sleep'; a.t = rnd(6, 10); return; } }
    if (!LIGHTER.has(g.weather) && g.gale > 0.3 && !k.lift && q < 0.8) { const t = this.seek(a, isTree, 10); if (t) { const s = rnd(0, TAU); this.goTo(a, t.x + 0.5 + Math.sin(s) * 0.95, t.z + 0.5 + Math.cos(s) * 0.95, 'sleep', 6); } else { a.mood = 'sleep'; a.t = rnd(5, 9); } return; }
    const l = a.lead; if (asleep && q < 0.9) { const to = l ?? (home ? this.friend(a) : null); if (to && Math.hypot(to.x - a.x, to.z - a.z) > 1.8 + a.rad && Math.random() < 0.8) this.goTo(a, to.x + rnd(-1.1, 1.1), to.z + rnd(-1.1, 1.1), 'sleep', 6); else { a.mood = 'sleep'; a.t = rnd(9, 18); } return; }
    if (home) { const e = Math.hypot(home.hx - a.x, home.hz - a.z), trough = this.near2(home), r = trough ? 3.2 : 7; if (e > r) { this.goTo(a, home.hx + rnd(-1.5, 1.5), home.hz + rnd(-1.5, 1.5), 'idle', 9); return; } if (trough && q < 0.3) { this.goTo(a, trough.x + 0.5 + rnd(-1, 1), trough.z + 0.5 + rnd(-1, 1), 'graze', 6); return; } }
    if (!home && g.night > 0.5 && g.dark(a.x, a.z) > 0.3) { const o = this.g.hero.pos; for (let i = 0; i < 6; i++) { const e = Math.random() * TAU, x = a.x + Math.sin(e) * 6, z = a.z + Math.cos(e) * 6; if (g.dark(x, z) < 0.25) { this.goTo(a, x, z, 'idle'); return; } } this.goTo(a, a.x + (o.x - a.x) * 0.3, a.z + (o.z - a.z) * 0.3, 'idle'); return; }
    if (a.hunger <= 0 && k.prey && !a.baby && !home) { a.hunger = rnd(35, 80); let b: Animal | null = null, bd = 11; for (const o of this.list) if (!o.rec && !o.dead && !o.baby && !o.air && k.prey.includes(o.id)) { const e = Math.hypot(o.x - a.x, o.z - a.z); if (e < bd) { bd = e; b = o; } } if (b) { for (const o of this.list) if ((o === a || (o.id === a.id && k.temper === 'hunter')) && !o.baby && !o.rec && !o.dead && Math.hypot(o.x - a.x, o.z - a.z) < 8) { o.prey = b; o.mood = 'hunt'; o.t = 9; o.hunger = rnd(35, 80); } return; } }
    if (!home && !m && a.phase > 100 && q < 0.14) { const e = Math.atan2(a.x - g.hero.pos.x, a.z - g.hero.pos.z) + rnd(-0.5, 0.5); this.goTo(a, a.x + Math.sin(e) * 14, a.z + Math.cos(e) * 14, 'idle', 22); return; } // time to see the next valley
    if (a.thirst <= 0) { a.thirst = rnd(45, 110); if (this.shore(a)) return; }
    if (k.trick && Math.random() < 0.4 && !a.baby && this.habit(a)) return; if (k.fly && q < 0.22 && d > 3 && !a.baby && this.takeOff(a, rnd(0, TAU), rnd(3, 6))) return;
    if (l && !l.dead && !l.gone && Math.hypot(l.x - a.x, l.z - a.z) > 4.5) { this.goTo(a, l.x + rnd(-2, 2), l.z + rnd(-2, 2), 'graze', 7); return; }
    if (k.swim && g.world.isWater(Math.floor(a.x), Math.floor(a.z)) && q < 0.75) { if (k.eats === 'fish' && Math.random() < 0.3) { a.mood = 'drink'; a.t = rnd(2, 5); return; } a.mood = 'walk'; a.aim = a.yaw + rnd(-1.2, 1.2); a.t = rnd(2, 5); return; }
    if (q < 0.55 && (k.eats === 'grass' || k.eats === 'flowers' || k.eats === 'leaves' || k.eats === 'trees')) { const p = this.seek(a, t => (k.eats === 'flowers' ? BLOOM.has(t) : k.eats === 'trees' || k.trick === 'graze-high' ? isTree(t) : GRASS.has(t)), 8); if (p) { const solid = SOLID_PROP[p.type], e = Math.atan2(a.x - p.x - 0.5, a.z - p.z - 0.5), r = (solid ? 0.75 : 0.35) + a.rad * 0.6; this.goTo(a, p.x + 0.5 + Math.sin(e) * r, p.z + 0.5 + Math.cos(e) * r, 'graze', 8); return; } }
    if (q < 0.3) a.mood = 'idle'; else if (q < 0.6 && k.eats !== 'meat' && k.eats !== 'fish') a.mood = 'graze'; else if (q < 0.68 && k.temper === 'hunter') a.mood = 'sleep'; else { a.mood = 'walk'; a.aim = Math.random() * TAU; } a.t = a.mood === 'sleep' ? rnd(6, 12) : a.mood === 'walk' ? rnd(1.2, 3.4) : rnd(1.5, 4.5); if (a.mood === 'idle' && d < 12 && Math.random() < 0.22) g.sfx(k.sfx, k.vol * 0.5, a.x, a.z);
  }
  private friend(a: Animal): Animal | null { let b: Animal | null = null, bd = 9; for (const o of this.list) if (o !== a && o.rec && o.mood === 'sleep') { const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < bd) { bd = d; b = o; } } return b; }
  /** a trough near its place keeps a tame animal there */
  /** set by homestead.ts: the trough here was full this morning */ well: (x: number, z: number) => boolean = () => false;
  around(x: number, z: number, r: number): { id: AnimalId; born: number }[] { return this.herd.filter(q => Math.hypot(q.hx - x, q.hz - z) < r); }
  /** Each morning: small ones beside a full trough grow a day faster. */
  fatten() { let n = 0; for (const r of this.herd) if (r.born > 1 && this.well(r.hx, r.hz)) { r.born--; n++; } if (n) this.save(); }
  private near2(r: Rec): { x: number; z: number } | null { for (const p of this.g.world.addedProps) if (p[0] === 'trough' && Math.hypot(p[1] - r.hx, p[3] - r.hz) < 9) return { x: p[1], z: p[3] }; return null; }
  /** Pigs dig, beavers gnaw, squirrels climb, monkeys steal. */
  private habit(a: Animal): boolean {
    const k = a.k; if (k.trick === 'dig') { const w = this.g.world, y = Math.floor(a.y) - 1; if (!w.get(Math.floor(a.x), y, Math.floor(a.z)) || w.isWater(Math.floor(a.x), Math.floor(a.z))) return false; a.mood = 'dig'; a.t = rnd(2.4, 4); a.work = a.t; return true; }
    if (k.trick === 'gnaw' || k.trick === 'climb') { const p = this.seek(a, isTree, 10); if (!p) return false; const e = Math.atan2(a.x - p.x - 0.5, a.z - p.z - 0.5), r = (SOLID_PROP[p.type] ?? 0.3) + (k.trick === 'gnaw' ? 0.62 : 0.55); this.goTo(a, p.x + 0.5 + Math.sin(e) * r, p.z + 0.5 + Math.cos(e) * r, k.trick, 9); return true; }
    if (k.trick === 'steal' && !a.hold) { const l = this.loot?.(a.x, a.z, 10); if (l && this.g.def(l.id)?.kind === 'food') { this.goTo(a, l.x, l.z, 'proud', 7); a.work = 99; return true; } } return false;
  }
  /** It got where it was going. */
  private arrive(a: Animal) {
    const g = this.g; a.mood = a.then; a.t = a.then === 'sleep' ? rnd(8, 16) : a.then === 'climb' ? 3.4 : rnd(2, 4.5); a.work = a.work === 99 ? 99 : a.t; if (a.then === 'drink' || a.then === 'graze' || a.then === 'gnaw') a.aim = a.yaw;
    if (a.work === 99) { a.work = 0; const l = this.loot?.(a.x, a.z, 1.4); if (l && g.def(l.id)?.kind === 'food') { l.take(); a.hold = l.id; a.holdT = rnd(9, 14); a.carry = LOOT; g.sfx('pickup', 0.5, a.x, a.z); g.sfx(a.k.sfx, a.k.vol + 0.1, a.x, a.z); this.sign(a, 'note'); this.scare(a, 5); if (!g.save.flags['l:monkey']) { g.save.flags['l:monkey'] = 1; g.say('Lumi: It took your lunch! ...Honestly, it was very well done.', 4); } } }
  }
  /** Small results of being busy. */
  private chores(a: Animal, dt: number) {
    const g = this.g, k = a.k, m = a.mood; if (m === 'graze' && Math.random() < dt * 2.2 && k.trick !== 'graze-high' && !a.k.lift) g.bits.burst(a.x + Math.sin(a.yaw) * (a.rad + 0.35), a.y + 0.15, a.z + Math.cos(a.yaw) * (a.rad + 0.35), ['#8cc156', '#5da04b'], 2, 1.1);
    if (m === 'dig') { if (Math.random() < dt * 7) g.bits.burst(a.x + Math.sin(a.yaw) * (a.rad + 0.25), a.y + 0.15, a.z + Math.cos(a.yaw) * (a.rad + 0.25), ['#7a5236', '#5c3d28'], 3, 2.2); if (a.t <= 0 && a.work > 0) { a.work = 0; if (a.lay < 0 && Math.random() < 0.6) { a.lay = rnd(170, 330); const e = k.id === 'badger' ? (Math.random() < 0.3 ? 'coin' : 'stone') : 'truffle'; g.drop(a.x + Math.sin(a.yaw) * 0.5, a.y + 0.4, a.z + Math.cos(a.yaw) * 0.5, e as ItemId, 1); this.sign(a, 'note'); g.sfx(k.sfx, k.vol + 0.1, a.x, a.z); } } }
    else if (m === 'gnaw') { if (Math.random() < dt * 5) { g.bits.burst(a.x + Math.sin(a.yaw) * (a.rad + 0.3), a.y + 0.3, a.z + Math.cos(a.yaw) * (a.rad + 0.3), ['#d8ae74', '#8a5f3c'], 2, 1.6); if (Math.random() < 0.3) g.sfx('chop', 0.12, a.x, a.z); } if (a.t <= 0 && a.work > 0) { a.work = 0; a.carry = STICK; a.holdT = rnd(8, 14); if (a.lay < 0) { a.lay = rnd(120, 260); g.drop(a.x, a.y + 0.4, a.z, 'wood', 1); } this.shore(a); } }
    else if (m === 'climb' && a.t <= 0) { a.carry = NUT; a.holdT = rnd(7, 12); a.t = 0; }
    if (a.holdT > 0 && (a.holdT -= dt) <= 0) { if (a.hold) { g.sfx('eat', 0.4, a.x, a.z); g.bits.burst(a.x, a.y + 0.6, a.z, ['#ffb35a', '#ffe0a0'], 6, 1.6); this.sign(a, 'heart'); } else if (a.carry === NUT && Math.random() < 0.15) g.drop(a.x, a.y + 0.4, a.z, pick(['seed_puffwheat', 'seed_sunroot', 'apple'] as const), 1); a.hold = null; a.carry = null; }
    if ((a.lay -= dt) < 0 && k.lays && !a.baby && m !== 'sleep' && m !== 'flee' && m !== 'fly' && !g.world.isWater(Math.floor(a.x), Math.floor(a.z)) && Math.hypot(a.x - g.hero.pos.x, a.z - g.hero.pos.z) < 20) { a.lay = a.rec ? rnd(150, 280) : rnd(260, 480); g.drop(a.x, a.y + 0.3, a.z, k.lays, 1); a.sq = 1; g.sfx(k.sfx, k.vol, a.x, a.z); this.sign(a, 'note'); }
  }

  /* ---------- a fight ---------- */
  private fight(a: Animal, dt: number, tx: number, ty: number, tz: number, foe: boolean): number {
    const g = this.g, dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), reach = a.rad + 0.95; a.cool -= dt; if (a.lunge > 0) { // the blow itself
      a.lunge -= dt; if (a.lunge <= 0) { a.cool = foe ? 1.1 : rnd(1.1, 1.7); const s = Math.sin(a.yaw), c = Math.cos(a.yaw); if (foe) { const dmg = 1 + a.k.dmg * 0.8; g.enemies.strike({ x: a.x, y: a.y, z: a.z, dirX: s, dirZ: c, reach: reach + 0.7, arc: 0.2, dmg: a.baby ? 1 : dmg, kb: 2.5 }); } else if (d < reach + 0.45 && Math.abs(ty - a.y) < 1.5 && (s * dx + c * dz) / (d || 1) > 0.3 && !g.creative) g.hurtHero(a.k.dmg, a.x, a.z, 5 + a.rad * 6); } return a.k.run * 0.9;
    }
    a.aim = Math.atan2(dx, dz); if (a.warn > 0 && !foe) { // stamping: this is the moment to step aside
      const was = Math.floor(a.warn * 4); a.warn -= dt; if (Math.floor(a.warn * 4) !== was) { a.sq = 0.55; g.sfx('land', 0.5, a.x, a.z); g.bits.burst(a.x + Math.sin(a.yaw) * a.rad, a.y + 0.1, a.z + Math.cos(a.yaw) * a.rad, ['#cbbf9a', '#a8a08a'], 6, 2); this.sign(a, 'mark'); } return 0; }
    if (a.wind > 0) { a.wind -= dt; if (a.wind <= 0) { a.lunge = 0.2; g.sfx('bite', 0.4, a.x, a.z); } return 0; }
    if (d < reach + 0.35 && a.cool <= 0) { a.wind = foe ? 0.3 : 0.5 + a.rad * 0.3; a.sq = 0.5; if (!foe) { g.sfx(a.k.sfx, a.k.vol + 0.15, a.x, a.z); this.sign(a, 'mark'); } return 0; } return d < reach ? 0 : a.cool > 0.6 && !foe ? a.k.speed : Math.min(a.k.run * 0.78, 4.6);
  }

  /* ---------- one animal, one frame ---------- */
  private live(a: Animal, dt: number, hx: number, hy: number, hz: number) {
    const g = this.g, k = a.k, dx = hx - a.x, dz = hz - a.z, d = Math.hypot(dx, dz), run = g.hero.speed > 2.5, tame = a.rec; if (a.gone) return;
    if (a.ridden) { const h = g.hero, q = a.rk * a.rk * (3 - 2 * a.rk); a.phase += dt; a.sq = Math.max(0, a.sq - dt * 4); a.love = a.stuck = 0; a.mood = 'idle'; a.t = 1; a.x += (hx - a.x) * q; a.z += (hz - a.z) * q; a.y += (h.visY - a.y) * q; if (a.rk >= 1) a.yaw = h.body.rotation.y; a.aim = a.yaw; a.vy = 0; return; }
    const big = !tame && !!STEEDS[a.id];
    if (a.dead) { a.dead += dt; a.phase += dt; const f = this.under(a, a.x, a.y + 0.4, a.z); a.vy -= 17 * dt; a.y = Math.max(f, a.y + a.vy * dt); a.x += a.kx * dt; a.z += a.kz * dt; a.kx *= 1 - Math.min(1, dt * 6); a.kz *= 1 - Math.min(1, dt * 6); if (a.dead > 0.75) this.fall(a); return; }
    if (!tame && (d > 40 || (d > 26 && ((g.night > 0.5 && g.dark(a.x, a.z) > 0.8) || (a.phase > 90 && Math.random() < dt * 0.02))))) { // the ones out of sight move on in time, so new faces come by
      a.gone = true; return; }
    a.t -= dt; a.inv -= dt; a.love -= dt; a.phase += dt; a.hunger -= dt; a.thirst -= dt; a.flash -= dt; a.sq = Math.max(0, a.sq - dt * 4); if (a.bareNow > 0 && (a.bareNow -= dt) <= 0) a.sq = 1;
    if (d < 7 && !a.met && !a.air) { a.met = true; const key = 'met:' + a.id; if (!g.save.log[key]) g.log(key); } if (a.air) { this.wing(a, dt, d); return; }

    if (d < a.rad + 0.24 && Math.abs(hy - a.y) < 1.2) { const q = dt * 3 / (d || 1), x = a.x - dx * q, z = a.z - dz * q; if (this.free(x, a.y, z, a)) { a.x = x; a.z = z; } } // steps out of the hero's way
    // a look around, twice a second
    if ((a.tick -= dt) < 0) {
      a.tick = rnd(0.35, 0.6); const e = g.enemies.nearest(a.x, a.z, tame ? 8 : 6.5);
      if (tame && !a.baby && (k.temper === 'bold' || k.temper === 'hunter' || k.id === 'fox') && e && Math.abs(e.y - a.y) < 2.5 && (tame.follow ? d < 14 : Math.hypot(e.x - tame.hx, e.z - tame.hz) < 9)) { if (a.mood !== 'fight') { a.wind = a.lunge = 0; a.cool = 0.2; } a.mood = 'fight'; a.onFoe = true; a.rage = 3; }
      else if (e && !STEEDS[a.id] && a.mood !== 'fight' && a.mood !== 'flee' && !(tame?.follow && k.hp > 20)) this.scare(a, rnd(2, 3.5), e.x, e.z);
      if (!g.creative && !tame && !big && !a.baby && a.mood !== 'fight' && g.hp > 0 && Math.abs(hy - a.y) < 2.5 && a.love <= 0) {
        if (k.temper === 'hunter' && g.night > 0.7 && d < 8.5 && a.mood !== 'flee' && g.hero.speed >= 0) { let n = 0; for (const o of this.list) if (o.id === a.id && !o.baby && Math.hypot(o.x - a.x, o.z - a.z) < 9) n++; if (n > 1 && Math.random() < 0.25) for (const o of this.list) if (o.id === a.id && !o.rec && Math.hypot(o.x - a.x, o.z - a.z) < 9) this.enrage(o); }
        if (k.temper !== 'shy' && k.dmg >= 1.5) for (const o of this.list) if (o.mother === a && Math.hypot(o.x - hx, o.z - hz) < 2.6) { this.enrage(a); break; } // too close to the little one
      }
    }
    // moods that outrank plans
    if (a.mood === 'fight') { a.rage -= dt; if (a.rage <= 0 || (!a.onFoe && (d > (big ? 11 : 15) || g.hp <= 0 || g.creative || Math.abs(hy - a.y) > 5))) { a.mood = 'idle'; a.t = 1; a.wind = a.lunge = 0; } }
    else if (tame) { if (tame.follow && a.mood !== 'flee' && a.mood !== 'proud') { a.mood = 'follow'; } else if (!tame.follow && a.mood === 'follow') { a.mood = 'idle'; a.t = 1; } }
    else if (a.love > 0) { if (a.mood !== 'flee' && a.mood !== 'proud') a.mood = 'follow'; }
    else {
      if (a.mood === 'follow') { a.mood = 'idle'; a.t = 1; } const r = k.shy * (run ? 1 : 0.55); if (k.shy && d < r && a.mood !== 'flee' && a.mood !== 'climb' && Math.abs(hy - a.y) < 4 && !(a.mood === 'peek' && !run) && a.mood !== 'proud') this.scare(a, rnd(1.4, 2.6));
      else if ((a.id === 'fox' || a.id === 'emberfox' || a.id === 'veilcalf') && this.still > 2.5 && d < 11 && d > 1.8 && a.mood !== 'flee' && a.mood !== 'hunt') a.mood = 'peek'; // sit still and the shy ones get curious
      if (a.mood === 'peek' && (run || this.still < 0.1)) { if (d < k.shy) this.scare(a, 2); else a.mood = 'idle'; }
    }
    if (a.mood as string === 'fly') return; this.chores(a, dt);
    let v = 0; const swim = g.world.isWater(Math.floor(a.x), Math.floor(a.z)) && a.y < WATER_Y + 0.05 && !k.lift;
    switch (a.mood) {
      case 'fight': { if (a.onFoe) { const e = g.enemies.nearest(a.x, a.z, 9); if (!e) { a.rage = 0; break; } a.rage = 2; v = this.fight(a, dt, e.x, e.y, e.z, true); } else v = this.fight(a, dt, hx, hy, hz, false); break; }
      case 'walk': v = k.speed; break; case 'flee': v = k.run * (a.baby ? 0.9 : 1); break; case 'proud': break;
      case 'peek': a.aim = Math.atan2(dx, dz); v = d > 2.2 + a.rad ? 0.7 : 0; break;
      case 'follow': { const gap = 1.7 + a.rad + (tame ? (a.phase * 7 % 1) + (tame.hx * 13 % 1) * 1.4 : 0); a.aim = Math.atan2(dx, dz); v = a.t > 0 && !tame ? 0 : d < gap ? 0 : d > 4.5 ? Math.max(k.speed * 2, Math.min(Math.max(k.run, tame ? 4.4 : 0), g.hero.speed + 1.6, 7)) : Math.max(k.speed * 1.5, tame ? 1.8 : 0); if (v && !tame && d > 12) a.love = 0; if (d < gap + 0.4 && Math.random() < dt * (tame ? 0.03 : 0.25)) { this.sign(a, 'heart'); a.sq = 0.6; } break; }
      case 'go': { const ex = a.tx - a.x, ez = a.tz - a.z, e = Math.hypot(ex, ez); if (e < 0.28 || (e < 0.9 && a.stuck > 0.3)) { this.arrive(a); break; } if (a.stuck > 1.6) { a.mood = 'idle'; a.t = 0.6; break; } a.aim = Math.atan2(ex, ez) + (a.stuck > 0.15 ? Math.sin(a.phase * 2) * 1.3 : 0); v = Math.min(k.speed * (k.trick === 'climb' || k.trick === 'steal' ? 1.7 : 1.15), e * 4 + 0.3); break; }
      case 'hunt': { const o = a.prey; if (!o || o.dead || o.gone || a.t <= 0) { a.prey = null; a.mood = 'idle'; a.t = 2; break; } const ex = o.x - a.x, ez = o.z - a.z, e = Math.hypot(ex, ez); a.aim = Math.atan2(ex, ez); v = e > 4.5 && o.mood !== 'flee' ? k.speed * 0.9 : k.run; if (e < 4.5 && o.mood !== 'flee' && o.mood !== 'fly') this.scare(o, 4, a.x, a.z); if (e < 0.55 + a.rad + o.rad) { a.prey = null; if (Math.random() < 0.45 && o.k.hp < 16) { this.hurt(o, 99, a.x, a.z, true); a.mood = 'graze'; a.t = 4; a.hunger = rnd(90, 160); for (const q of this.list) if (q.prey === o) { q.prey = null; q.mood = 'graze'; q.t = rnd(3, 5); } } else { g.bits.burst(o.x, o.y + 0.5, o.z, o.k.bits, 6, 2); o.inv = 0.3; this.scare(o, 5, a.x, a.z); a.mood = 'idle'; a.t = 3; } } break; }
      case 'climb': v = 0; break;
      case 'sleep': if (Math.random() < dt * 0.16 && d < 16) this.sign(a, 'zed'); if (k.shy && run && d < k.shy + 0.5) this.scare(a, 2.5); break;
      default: if (swim && k.swim) v = 0.12;
    }
    if (a.t <= 0 && a.mood !== 'peek' && a.mood !== 'fight' && a.mood !== 'hunt' && !(a.mood === 'follow')) { this.think(a, d); if (a.air || a.gone) return; }
    if (swim && v > 0.2) v = Math.min(v * (k.swim ? 1.1 : 0.75), 5); this.walk(a, dt, v, swim);
  }
  /** Turning, hopping, stepping up, falling, being pushed. */
  private walk(a: Animal, dt: number, v: number, swim: boolean) {
    const k = a.k, W = this.g.world; a.yaw += clamp(turnTo(a.yaw, a.aim), -dt * 7, dt * 7); if (W.get(Math.floor(a.x), Math.floor(a.y + 0.12), Math.floor(a.z))) a.y = Math.floor(a.y + 0.12) + 1; const up = a.mood === 'climb' ? Math.max(0, Math.sin((1 - clamp(a.t / 3.4, 0, 1)) * Math.PI)) * 1.5 : 0, floor = this.under(a, a.x, a.y + 0.4, a.z) + 0, on = a.y <= floor + 0.02 && a.vy <= 0, hops = !!k.hop && !swim;
    if (up > 0) { a.y = Math.max(floor, floor + up); a.vy = 0; a.low = up; return; } if (a.low > 0) { a.y = Math.max(floor, a.y - dt * 3); if (a.y <= floor + 0.01) a.low = 0; return; }
    if (on) { if (a.vy < -3) a.sq = Math.max(a.sq, 0.7); a.y = floor; a.vy = 0; if (hops && v > 0 && (a.step -= dt) <= 0) { a.vy = k.hop! * (a.mood === 'flee' ? 1.25 : 1); a.step = a.mood === 'flee' ? 0.04 : rnd(0.15, 0.5); } } else a.vy = Math.max(-16, a.vy - (k.lift ? 9 : 17) * dt);
    if (Math.abs(a.kx) + Math.abs(a.kz) > 0.1) { const x = a.x + a.kx * dt, z = a.z + a.kz * dt; if (this.free(x, a.y + 0.05, z, a)) { a.x = x; a.z = z; } const f = 1 - Math.min(1, dt * 5); a.kx *= f; a.kz *= f; }
    if (v > 0 && !(hops && on && a.vy <= 0)) {
      const dir = a.id === 'crab' && a.mood !== 'follow' && a.mood !== 'fight' && a.mood !== 'go' ? a.yaw + Math.PI / 2 : a.yaw, s = Math.sin(dir), c = Math.cos(dir), sx = s * v * dt, sz = c * v * dt, r = Math.max(0.35, a.rad), fx = a.x + s * r, fz = a.z + c * r;
      const ahead = this.room(a, fx, a.y, fz, dir), drop = a.y - this.under(a, fx, a.y + 0.3, fz), calm = a.mood === 'walk' || a.mood === 'go' || a.mood === 'graze', wet = !k.swim && !a.k.lift && calm && this.g.world.isWater(Math.floor(fx), Math.floor(fz)) && !swim;
      if (ahead && !wet && (drop < 1.6 || !calm || k.lift)) { a.x += sx; a.z += sz; a.stuck = Math.max(0, a.stuck - dt * 2); } else if (on && !ahead && this.room(a, fx, Math.floor(a.y + 0.05) + 1, fz, dir)) a.vy = swim ? 7.2 : 6.4; // hop up one block
      else if (!on && this.room(a, fx, a.y + 0.1, fz, dir)) { a.x += sx; a.z += sz; } else if (on) { a.stuck += dt; if (a.mood === 'flee') a.aim += rnd(-1, 1) * dt * 22; else if (a.mood === 'walk') a.aim += Math.PI * rnd(0.6, 1.4); if (a.stuck > 4 && a.mood === 'follow' && !a.rec) { a.love = 0; a.stuck = 0; } }
      else if (!on && a.vy > 0 && this.room(a, a.x + s * 0.2, a.y + 0.1, a.z + c * 0.2, dir)) { a.x += sx * 0.5; a.z += sz * 0.5; }
    } else if (v === 0) a.stuck = Math.max(0, a.stuck - dt);
    a.y = Math.max(a.y + a.vy * dt, on && a.vy <= 0 ? floor : this.under(a, a.x, a.y + 0.4, a.z)); if (swim && v > 1.5 && Math.random() < dt * 5) this.g.bits.burst(a.x, WATER_Y + 0.1, a.z, ['#d8f4ff', '#8fd0ea'], 2, 1.4);
  }
  /** In the air: a short arc to a landing place, or up and out of sight. */
  private wing(a: Animal, dt: number, d: number) {
    a.yaw += clamp(turnTo(a.yaw, a.aim), -dt * 6, dt * 6); a.phase += dt; a.ft += dt;
    if (a.away) { a.air = a.ft * 2.6; a.x += Math.sin(a.yaw) * dt * 5; a.z += Math.cos(a.yaw) * dt * 5; a.y += dt * Math.min(3.6, 1.5 + a.ft * 2); if (a.ft > 4.5 || d > 24) a.gone = true; return; }
    const l = Math.hypot(a.tx - a.fx, a.tz - a.fz), u = Math.min(1, (a.ft * 4.6) / Math.max(1, l)), s = u * u * (3 - 2 * u); a.x = a.fx + (a.tx - a.fx) * s; a.z = a.fz + (a.tz - a.fz) * s; a.air = Math.sin(u * Math.PI) * Math.min(3, 0.8 + l * 0.22) + 0.01; a.y = a.fy + (a.step - a.fy) * s; if (u >= 1) { a.air = 0; a.y = a.step; a.step = 0; a.vy = 0; a.mood = 'idle'; a.t = rnd(0.8, 2.5); a.sq = 0.6; a.stuck = 0; }
  }

  /* ---------- drawing ---------- */
  private pose(a: Animal, dt: number, h: THREE.Vector3) {
    const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz); if (d > 27 || (this.g.underground > 0.5 && a.y > h.y + 4)) return; // out of sight
    const p = a.p, m = p.m, k = a.k, id = a.id, t = a.phase, C = this.crowd, w = this.g.world, wet = !k.lift && w.isWater(Math.floor(a.x), Math.floor(a.z)) && a.y < WATER_Y + 0.05, fly = a.air > 0, on = a.y <= this.floor0(a) + 0.03, nap = a.mood === 'sleep', still = a.mood === 'graze' || a.mood === 'drink' || a.mood === 'dig' || a.mood === 'gnaw';
    const moved = Math.hypot(a.x - a.fxd, a.z - a.fzd) / Math.max(dt, 0.001); a.fxd = a.x; a.fzd = a.z; a.v0 += (Math.min(8, moved) - a.v0) * Math.min(1, dt * 10); const v = a.v0, go = v > 0.15 && !fly ? 1 : 0; a.gait += dt * (4 + v * 3.2) * (a.baby ? 1.5 : 1); const s = Math.sin(a.gait) * go, co = Math.cos(a.gait) * go, hop = !!k.hop && !wet, roll = k.trick === 'roll' && go && !nap, slide = id === 'penguin' && a.mood === 'flee' && !wet, fold = nap || wet || fly || slide, L = p.leg;
    const seated = nap ? -L * 0.88 : 0, bob = Math.abs(s) * 0.045 + (go ? 0 : Math.sin(t * 2.2) * 0.012) + (a.wind > 0 ? -0.05 : 0); a.by += (seated + bob - a.by) * Math.min(1, dt * 12); const by = a.by;
    let look = 0; if (a.ridden) look = 0; else if (d < 5 && !go && !nap && !still && !fly) look = clamp(turnTo(a.yaw, Math.atan2(dx, dz)), -1, 1); a.hy += (look - a.hy) * Math.min(1, dt * 5);
    const busy = a.mood === 'dig' || a.mood === 'gnaw' ? Math.sin(t * 16) * 0.18 : 0, dip = a.mood === 'graze' && k.trick === 'graze-high' ? -0.15 + Math.sin(t * 3) * 0.06 : a.mood === 'gnaw' ? 0.15 + busy : still ? (m.long ? (id === 'camel' || id === 'giraffe' ? 1.5 : 2.05) : 0.75) + Math.sin(t * 7) * 0.12 + busy : nap ? (m.long ? 0.9 : 0.45) : a.wind > 0 ? -0.35 : a.lunge > 0 ? 0.6 : fly && m.long ? 0.9 : Math.sin(t * 1.3) * 0.05 + (m.long ? s * 0.06 : 0); a.hx += (dip - a.hx) * Math.min(1, dt * 8);
    // the whole animal
    const z = a.size, lift = k.lift ? k.lift * (nap ? 0.25 : 1) * (a.baby ? 0.8 : 1) + Math.sin(t * 1.7) * 0.09 : 0, q = a.sq > 0 ? Math.sin(a.sq * Math.PI * 2) * 0.16 * a.sq : hop && !on && !fly ? 0.1 : 0, tip = a.dead ? Math.min(1, a.dead / 0.32) ** 2 * 1.5 * a.side : 0, shrink = a.dead > 0.6 ? Math.max(0.05, 1 - (a.dead - 0.6) * 6) : 1; let rx = slide ? 1.25 : a.mood === 'climb' && a.low > 0 ? -1.35 : hop && !on && !fly ? clamp(-a.vy * 0.09, -0.4, 0.4) : 0, rz = tip + (id === 'penguin' && go && !slide ? s * 0.16 : id === 'chicken' && a.mood === 'flee' ? Math.sin(t * 30) * 0.14 : k.lift && k.lift > 1.3 ? Math.sin(t * 0.8) * 0.08 : 0), ry = a.yaw, dy = lift + a.air + (slide ? 0.2 : 0) + (a.dead ? Math.abs(tip) * a.rad * 0.6 : 0) + (wet ? Math.sin(t * 2.4) * 0.03 : 0);
    if (a.ridden) { rx += a.tiltX; rz += a.tiltZ; dy += a.hop; } if (a.lunge > 0) rx += 0.18; else if (a.wind > 0) rx -= 0.14; if (id === 'snake' && go) ry += Math.sin(t * 9) * 0.18; if (roll) a.roll += v * dt / 0.32; else a.roll *= Math.max(0, 1 - dt * 6);
    set(ROOT, a.x, a.y + dy, a.z, rx, ry, rz, z * shrink * (1 - q * 0.6), z * shrink * (1 + q), z * shrink * (1 - q * 0.6)); if (roll || Math.abs(a.roll % TAU) > 0.05) { set(PART, 0, 0.32, 0, a.roll % TAU, 0, 0, 1); ROOT.multiply(PART); set(PART, 0, -0.32, 0, 0, 0, 0, 1); ROOT.multiply(PART); }
    const tone = a.flash > 0 ? 3.2 : a.tone, put = (g: THREE.BufferGeometry | null, sh = true) => { if (g) C.add(g, OUT.multiplyMatrices(ROOT, PART), tone, sh); };
    set(PART, 0, by, 0, 0, 0, 0, 1); put(a.bareNow > 0 && p.bare ? p.bare : p.body);
    const n = m.neck, fat = a.baby ? 1.38 : 1, down = still && !m.long && k.trick !== 'graze-high' ? Math.min(0.26, n[0] * 0.4) : nap && !m.long ? n[0] * 0.08 : 0; set(PART, 0, n[0] + by - down, n[1] + (down ? 0.05 : 0), a.hx, a.hy, 0, fat); put(p.head);
    if (a.carry) { set(PART, 0, n[0] + by - down + (m.long ? 0.3 : -0.04), n[1] + 0.36 + a.rad * 0.2, 0, 0.3, 0, 1 / z); put(a.carry, false); } else if (a.mood === 'drink' && k.eats === 'fish' && a.t < 0.8 && a.work > 2.6) { set(PART, 0, n[0] + by, n[1] + 0.4, 0, 0, 0.3, 1 / z); put(FISH, false); }
    if (a.rec) { set(PART, 0, by, 0, 0, 0, 0, 1); put(p.scarf, false); if (a.rec.sad) put(saddleOf(id, a.v).g); }
    if (p.a && !fold) { const up = Math.min(0.12, L * 0.3), st = Math.min(0.26, 0.05 + L * 0.2) * Math.min(1, 0.4 + v * 0.3), air = hop && !on; set(PART, 0, air ? 0.03 : Math.max(0, s) * up, hop ? 0 : co * st, 0, 0, 0, 1); put(p.a, false); set(PART, 0, air ? 0.03 : Math.max(0, -s) * up, hop ? 0 : -co * st, 0, 0, 0, 1); put(p.b, false); }
    else if (p.a && (slide || (fly && m.back === 99))) { set(PART, 0, 0.08, -0.12, 0.9, 0, 0, 1); put(p.a, false); put(p.b, false); }
    if (p.tail) { const wag = id === 'snake' ? Math.sin(t * 9 - 1.2) * 0.5 * (go || 0.15) : k.id === 'veilcalf' ? 0 : Math.sin(t * (a.love > 0 || a.mood === 'proud' ? 14 : 3)) * (a.love > 0 || a.mood === 'proud' ? 0.4 : 0.14); set(PART, 0, m.tp![0] + by, m.tp![1], k.id === 'veilcalf' ? Math.sin(t * 2.2) * 0.28 : id === 'driftjelly' ? Math.sin(t * 2.4) * 0.12 : 0, wag, 0, 1, id === 'driftjelly' ? 1 + Math.sin(t * 2.4) * 0.12 : 1, 1); put(p.tail, a.rad > 0.45); }
    if (p.wr) { const bee = id === 'humbear', moth = id === 'lanternmoth', fin = id === 'veilcalf', open = fly || bee || moth ? 1 : fin ? 0.55 + Math.sin(t * 1.6) * 0.3 : (a.mood === 'flee' || (a.mood === 'proud' && a.t > 0.4)) ? 0.45 + Math.sin(t * 26) * 0.3 : slide ? 0.6 : 0, beat = bee ? Math.sin(t * 60) * 0.5 : moth ? Math.sin(t * 13) * 0.75 : fly ? Math.sin(t * 17) * 0.7 : 0, r = open * 1.7 + beat, long = fly ? 1.7 : 1, o = m.wp!; set(PART, o[0], o[1] + by, o[2], 0, 0, r, 1, long, 1); put(p.wr, !!k.lift); set(PART, -o[0], o[1] + by, o[2], 0, 0, -r, 1, long, 1); put(p.wl, !!k.lift); }
    if (k.fantasy && Math.random() < dt * 0.9) this.shimmer(a, dy);
  }
  private floor0(a: Animal) { return a.mood === 'climb' ? a.y : this.under(a, a.x, a.y + 0.4, a.z); }
  /** The strange ones leave a little light behind. */
  private shimmer(a: Animal, dy: number) { const c = a.id === 'emberfox' || a.id === 'cindernewt' || a.id === 'wickbird' ? '#ff9a3c' : a.id === 'veilcalf' || a.id === 'lanternmoth' ? '#ffe08a' : a.id === 'moonhare' ? '#dfe6ff' : a.id === 'glassstag' ? '#a8f4ff' : a.id === 'driftjelly' ? '#e4b8ff' : a.id === 'glowbeetle' || a.id === 'lampsnail' || a.id === 'mosshorn' ? '#a8f8c0' : ''; if (c && a.mood !== 'sleep') this.g.bits.spark(a.x + rnd(-0.3, 0.3), a.y + dy + a.p.tall * a.size * rnd(0.4, 0.9), a.z + rnd(-0.3, 0.3), 0, a.id === 'veilcalf' ? -0.5 : 0.5, 0, c, 0.9, 0.07, 0); }
}
