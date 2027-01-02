// What the four Extreme weapons share: a clock for their moves, blows, pooled voxel swarms and things that burst out of the ground.
import * as THREE from 'three';
import { boxGeo, itemMat, type Box, type Unit } from './actors';
import { themeOf, type ExtremeId } from './arms';
import { statsOf, type Fx, type HitX } from './weapons';
import type { CoreId, Game } from './api';

export const TAU = Math.PI * 2;
export const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const fast = (x: number) => 1 - (1 - clamp(x)) ** 3;
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export interface Gauge { k: number; color: string; name: string; full: boolean; /** 0..1: the button is being held for the big one; set by extreme.ts */ hold?: number }

/** Many copies of one voxel shape in a single draw. begin(), put() each, end(); every frame. */
export class Swarm {
  readonly m: THREE.InstancedMesh; private n = 0; private static o = new THREE.Object3D();
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry | Box[], private cap: number, mat: THREE.Material = itemMat, shadow = true) { this.m = new THREE.InstancedMesh(Array.isArray(geo) ? boxGeo(geo) : geo, mat, cap); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.castShadow = shadow; this.m.count = 0; this.m.visible = false; Swarm.o.rotation.order = 'YXZ'; scene.add(this.m); }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, sx: number, sy = sx, sz = sx) { if (this.n >= this.cap) return; const o = Swarm.o; o.position.set(x, y, z); o.rotation.set(pitch, yaw, roll); o.scale.set(sx, sy, sz); o.updateMatrix(); this.m.setMatrixAt(this.n++, o.matrix); }
  end() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) this.m.instanceMatrix.needsUpdate = true; }
}

interface Spike { on: boolean; s: Swarm | null; x: number; y: number; z: number; yaw: number; lean: number; w: number; h: number; t: number; hold: number }
/** Things that shoot up out of the ground, stand a while and sink back. Shapes are 1 high, 1 wide, feet at 0. Everything on it finishes by itself. */
export class Rise {
  private list: Spike[] = []; private at = 0;
  constructor(private swarms: Swarm[], cap = 90) { for (let i = 0; i < cap; i++) this.list.push({ on: false, s: null, x: 0, y: 0, z: 0, yaw: 0, lean: 0, w: 1, h: 1, t: 0, hold: 1 }); }
  add(s: Swarm, x: number, y: number, z: number, yaw: number, lean: number, w: number, h: number, delay: number, hold: number) { const q = this.list[this.at]; this.at = (this.at + 1) % this.list.length; q.on = true; q.s = s; q.x = x; q.y = y; q.z = z; q.yaw = yaw; q.lean = lean; q.w = w; q.h = h; q.t = -delay; q.hold = hold; }
  update(dt: number) {
    for (const s of this.swarms) s.begin();
    for (const q of this.list) { if (!q.on) continue; q.t += dt; if (q.t < 0) continue; const u = q.t / 0.13, out = (q.t - q.hold) / 0.4; if (out >= 1) { q.on = false; continue; } const k = u < 1 ? 1.22 * fast(u) : u < 2 ? 1.22 - 0.22 * smooth(u - 1) : 1, s = out > 0 ? 1 - out * out : 1; q.s!.put(q.x, q.y - 0.06 - (1 - s) * 0.25 * q.h, q.z, q.yaw, q.lean, 0, q.w * (0.7 + 0.3 * k) * (0.5 + 0.5 * s), q.h * k * s, q.w * (0.7 + 0.3 * k) * (0.5 + 0.5 * s)); }
    for (const s of this.swarms) s.end();
  }
}

type Beasts = { fauna?: { hitCircle(x: number, z: number, r: number, dmg: number, y: number, fx: number, fz: number): number } };
/** The hands of all four: the game, the painter, and how a blow is dealt. */
export class Kit {
  private later: { t: number; f: () => void }[] = []; private h: HitX = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 1, reach: 1, arc: -1, dmg: 1, kb: 0 }; readonly p = new THREE.Vector3(); readonly q = new THREE.Vector3();
  constructor(readonly g: Game, readonly fx: Fx, readonly power: () => number) {}
  get v() { return this.fx.v; } get hero() { return this.g.hero; } get haste() { return statsOf(this.g).haste; }
  get foes(): Unit[] { return (this.g.enemies as unknown as { foes?: Unit[] }).foes || []; }
  /** the lord of the Dark on the field, if any */ get chief(): Unit | null { return (this.g.enemies as unknown as { chief?: Unit | null }).chief || null; }
  /** everybody who can be hurt within r of a spot, the lord of the Dark included */ near(x: number, z: number, r: number): Unit[] { const l: Unit[] = []; for (const u of this.foes) { const f = u as Unit & { dying?: number; fading?: number }; if (!u.dead && !u.hidden && !f.dying && !f.fading && Math.hypot(u.pos.x - x, u.pos.z - z) < r + u.r * 0.5) l.push(u); } const c = this.chief; if (c && !c.dead && !c.hidden && c.orbs.some(o => Math.hypot(o.x - x, o.z - z) < r + o.r)) l.push(c); return l; }
  /** Hurt without a blow: no shields, no critical hits. spare = leaves the last bit of life. */ sap(u: Unit, d: number, c = '#ffffff', spare = false) { d = Math.round(spare ? Math.min(d, u.hp - 1) : d); if (d >= 1) (this.g.enemies as unknown as { wound(u: Unit, d: number, c: string, big: number): number }).wound(u, d, c, 0.85); }
  /** on the ground, whatever happens to the hero meanwhile */ after(t: number, f: () => void) { this.later.push({ t, f }); }
  update(dt: number) { const n = this.later.length; if (!n) return; for (let i = 0; i < n; i++) { const l = this.later[i]; if ((l.t -= dt) <= 0) l.f(); } this.later = this.later.filter(l => l.t > 0); }
  /** the ground near the height of the hero; NaN where a cliff or a pit begins */ floor(x: number, z: number, y = this.hero.pos.y) { const f = this.g.world.floorAt(x, y + 2.4, z); return Math.abs(f - y) > 3 ? NaN : f; }
  solid(x: number, y: number, z: number) { return !!this.g.world.get(Math.floor(x), Math.floor(y), Math.floor(z)); }
  /** One blow. arc as in Hit; -1 = all round. Returns how many foes felt it. */
  hit(x: number, y: number, z: number, yaw: number, reach: number, arc: number, dmg: number, kb: number, core: CoreId | null, skip?: Set<object>, stun = 0, heavy = false, wide = 0.1, shot = false) { const h = this.h; h.x = x; h.y = y; h.z = z; h.dirX = Math.sin(yaw); h.dirZ = Math.cos(yaw); h.reach = reach; h.arc = arc; h.dmg = dmg; h.kb = kb; h.core = this.g.held()?.core || core; h.skip = skip; h.stun = stun; h.heavy = heavy; h.wide = wide; h.shot = shot; return this.g.enemies.strike(h); }
  /** Animals feel it too. */
  beasts(x: number, y: number, z: number, r: number, dmg: number) { const p = this.hero.pos; return (this.g as unknown as Beasts).fauna?.hitCircle(x, z, r, dmg, y, p.x, p.z) ?? 0; }
  /** Turn towards the nearest foe that is roughly ahead; gives its distance, or 0. */
  assist(r: number, wide = 0.95, free = false) { const h = this.hero, own = h.steer !== null && !free; if (own) { h.yaw = h.steer!; wide = Math.min(wide, 0.35); } const e = this.g.enemies.aimAt(h.pos.x, h.pos.z, r); if (!e) return 0; const a = Math.atan2(e.x - h.pos.x, e.z - h.pos.z), D = Math.hypot(e.x - h.pos.x, e.z - h.pos.z); if (Math.abs(wrap(a - h.yaw)) < wide || (!own && D < 1.6)) { h.yaw = a; return D; } return 0; }
  spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: string, life = 0.45, size = 0.09, g = 0) { this.g.bits.spark?.(x, y, z, vx, vy, vz, c, life, size, g); }
}

/** the bar: what a blow is worth is multiplied by this (a full one takes a good minute of fighting), and how much comes by itself each second while the weapon is in the hand, whatever the hero does (five minutes from empty) */
export const PACE = 1 / 3, TRICKLE = 1 / 300;

/** One Extreme weapon: a combo of moves driven by a single clock. */
export abstract class Arm {
  on = false; slowMul = 1; guard = 1; /** 0..1: the world goes dark, only what is red stays; the camera comes closer */ mood = 0; /** what stays when it goes dark: 0 red, 1 gold and fire, 2 ice, 3 violet */ hue: 0 | 1 | 2 | 3 = 0; /** how much the camera moves: -0.3 = a third closer */ lens = -0.3; gauge: Gauge | null = null; protected t = 0; private was = 0; protected dur = 1; protected n = 0; private idle = 9; protected yaw = 0; protected readonly P: readonly [string, string, string, string, string];
  /** how full the bar is, 0..1 */ abstract fuel: number;
  constructor(protected k: Kit, readonly id: ExtremeId) { this.P = themeOf(id).fx; }
  /** choose and start the next move: set dur, play a pose */ protected abstract begin(): void;
  /** a move under way */ protected abstract run(dt: number): void;
  /** the next move is the big one */ protected ask = false;
  /** The big one: only with a full bar, and only because somebody held the button for it. */ ult(): boolean { if (!this.gauge?.full || this.ask) return false; if (this.on) this.stop(); this.ask = true; return true; }
  /** never mind */ forget() { this.ask = false; }
  /** always, also while the hero does something else: what lies on the ground or flies */ abstract ground(dt: number, held: boolean): void;
  /** hide what only exists during a move; may be called at any moment */ protected abstract drop(): void;
  /** true in the one frame in which the clock passes T */ protected at(T: number) { return this.was < T && this.t >= T; }
  /** true when a new move began */
  step(dt: number, want: boolean): boolean {
    want ||= this.ask; if (!this.on) { this.idle += dt; if (this.idle > 1.5) this.n = 0; if (!want) return false; this.on = true; this.t = this.was = 0; this.slowMul = 0.6; this.begin(); this.yaw = this.k.hero.yaw; return true; }
    this.was = this.t; this.t += dt * this.k.haste; this.run(dt); if (this.t >= this.dur) { this.stop(); this.idle = 0; } return false;
  }
  stop() { if (!this.on) return; this.on = false; this.slowMul = 1; this.guard = 1; this.mood = 0; this.idle = 0; const h = this.k.hero; h.hideHeld = h.hideOff = false; h.grow = 1; if (h.swing < 1 || h.charge > 0) h.cancel(); this.drop(); }
}
