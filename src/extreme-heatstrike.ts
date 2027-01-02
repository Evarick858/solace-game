// Heatstrike, the molten forge hammer. Slam in front, slam behind, Earthquake; every blow that lands makes it hotter, and at white heat the button can be held for the Small Volcano:
// a hammer of fire as tall as a house comes down with him, the ground tears open in eight directions, and where it was hit a mountain grows that spits at everybody until it bursts.
import { Arm, Rise, Swarm, TAU, clamp, rnd, type Kit } from './extreme-core';
import { bodyMat, type Box, type Unit } from './actors';
import { heldModel } from './weapon-models';
import * as THREE from 'three';
import type { Vx } from './vfx';

/** a slab of torn-up ground, molten on the inner side */
const SLAB: Box[] = [[-0.5, 0, -0.3, 1, 0.5, 0.55, '#3a2c30'], [-0.42, 0.5, -0.26, 0.76, 0.28, 0.44, '#54403f'], [-0.2, 0.78, -0.2, 0.44, 0.22, 0.32, '#6e5450'], [-0.4, 0.04, 0.25, 0.7, 0.16, 0.05, '*#e8541a'], [-0.24, 0.16, 0.25, 0.14, 0.3, 0.05, '*#ff9a2e'], [0.08, 0.16, 0.25, 0.12, 0.18, 0.05, '*#ff7a1e'], [0.3, 0.5, -0.2, 0.16, 0.16, 0.3, '#2a1f24']];
/** one stitch of a glowing fissure, flat on the ground */
const SEAM: Box[] = [[-0.5, 0, -0.5, 1, 0.5, 1, '#2a1416'], [-0.36, 0.1, -0.56, 0.72, 0.5, 1.12, '*#d63c12'], [-0.2, 0.2, -0.6, 0.4, 0.52, 1.2, '*#ff9a2e'], [-0.08, 0.3, -0.5, 0.16, 0.5, 1, '*#fff2b0']];
/** a tongue of lava that stands up like a splash */
const TONGUE: Box[] = [[-0.5, 0, -0.5, 1, 0.22, 1, '*#b0280e'], [-0.36, 0.18, -0.36, 0.72, 0.3, 0.72, '*#ff6a1a'], [-0.24, 0.44, -0.24, 0.48, 0.3, 0.48, '*#ff9a2e'], [-0.13, 0.7, -0.13, 0.26, 0.3, 0.26, '*#ffd05a'], [0.18, 0.5, -0.1, 0.16, 0.2, 0.16, '*#ffb03a'], [-0.36, 0.55, 0.05, 0.14, 0.16, 0.14, '*#ffb03a']];
/** what the mountain throws */
const BOMB: Box[] = [[-0.5, -0.4, -0.4, 1, 0.8, 0.8, '#3a2420'], [-0.4, -0.5, -0.35, 0.8, 1, 0.7, '*#d6420f'], [-0.3, -0.35, -0.52, 0.6, 0.7, 1.04, '*#ff8a20'], [-0.52, -0.1, -0.2, 0.3, 0.3, 0.5, '*#ffd05a'], [0.2, 0.15, -0.1, 0.34, 0.3, 0.4, '#54302a']];
const DUST = ['#5a4640', '#7d655a', '#3a2c30', '#ff7a1e'], TINT = ['#ff3a10', '#ff5a14', '#ff8a20', '#ffd070'];
interface Pool { on: boolean; x: number; y: number; z: number; r: number; t: number; q: Vx | null }
interface Crack { x: number; y: number; z: number; yaw: number; d: number; next: number; dmg: number; hot: number; far: number; skip: Set<object> }
interface Bomb { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; d: number; ty: number; a: number }
/** the mountain: seconds it spits, seconds between two stones */ const SPIT = 2.6, GAP = 0.12, GRAV = 20;

/** x weapon damage. The four are meant to be worth the same and each to be the best at one thing: the hammer against one big foe (and it takes half the pain), the staff at holding a crowd still, Ashura surrounded, the bow from afar. About 65 to 75 a second on one foe, and an ultimate is worth 60 to 90 on one and 650 to 1000 on twelve more than ten seconds of plain blows */ const MUL = { slam: 1.45, quake: 2.5, molten: 2.2, tear: 0.8, bomb: 0.72, burst: 2.3, lava: 0.14 };

const smoothstep = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export class Heatstrike extends Arm {
  private heat = 0; private cold = 0; private glow = 0; private move: 'front' | 'back' | 'quake' | 'molten' = 'front'; private pools: Pool[] = []; private burnt = new Set<object>(); private tick = 0; private cracks: Crack[] = []; private emit = 0; private shown = -1;
  private slab: Swarm; private seam: Swarm; private tongue: Swarm; private rise: Rise; private bar = { k: 0, color: '#ff7a1e', name: 'Heat', full: false }; private big: THREE.Mesh; private bombs: Bomb[] = []; private stone: Swarm; private fell = true; private mount: { x: number; y: number; z: number; t: number; next: number; n: number; puff: number } | null = null;
  constructor(k: Kit) {
    super(k, 'heatstrike'); const s = k.g.scene; this.slab = new Swarm(s, SLAB, 190); this.seam = new Swarm(s, SEAM, 130, undefined, false); this.tongue = new Swarm(s, TONGUE, 50, undefined, false); this.rise = new Rise([this.slab, this.seam, this.tongue], 260); this.stone = new Swarm(s, BOMB, 30); for (let i = 0; i < 30; i++) this.bombs.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, d: 1, ty: 0, a: 0 }); { const m = bodyMat(); m.u.uTint.value.set(1.35, 0.25, 0.02, 0.62); this.big = new THREE.Mesh((heldModel({ id: 'heatstrike', n: 1 }) as THREE.Mesh).geometry, m); this.big.frustumCulled = false; this.big.visible = false; this.big.rotation.order = 'YXZ'; s.add(this.big); } this.hue = 1; this.lens = 0.08; this.gauge = this.bar;
    for (let i = 0; i < 8; i++) this.pools.push({ on: false, x: 0, y: 0, z: 0, r: 1, t: 0, q: null });
  }
  /** 0 cold, 1 warm, 2 hot, 3 white */ private get tier() { return this.heat >= 1 ? 3 : this.heat >= 0.66 ? 2 : this.heat >= 0.33 ? 1 : 0; }
  private hotter() { return 1 + 0.5 * this.heat; }

  protected begin() {
    const { k } = this, h = k.hero, g = k.g; const big = this.ask; this.ask = false; this.move = big ? 'molten' : (['front', 'back', 'quake'] as const)[this.n % 3]; this.n = this.move === 'molten' ? 0 : this.n + 1; const m = this.move;
    if (m === 'back') { const from = h.yaw; h.yaw = from + Math.PI; if (!k.assist(4, 1.2, true)) { h.yaw = from; /* nobody there: the same side again */ k.assist(5, 1.3); } } else { const d = k.assist(m === 'quake' ? 6.5 : 5.6, 1.3), far = Math.min(3.2, d - 1.9), p = h.pos; /* a step into the blow, never over an edge */ if (far > 0.3 && m !== 'molten') { const f = k.floor(p.x + Math.sin(h.yaw) * far, p.z + Math.cos(h.yaw) * far); if (f === f && Math.abs(f - p.y) < 1.1) { h.push.x += Math.sin(h.yaw) * far * 7; h.push.z += Math.cos(h.yaw) * far * 7; } } }
    this.dur = m === 'front' ? 0.75 : m === 'back' ? 0.71 : m === 'quake' ? 1.02 : 1.9; this.slowMul = m === 'molten' ? 0.5 : 0.45; this.guard = 0.55; /* whoever swings this does not feel much */ h.play(m === 'quake' ? 'hsQuake' : m === 'molten' ? 'hsMolten' : 'hsSlam', this.dur / k.haste); g.sfx(m === 'molten' ? 'fx:heat_rise' : 'fx:heat_swing', m === 'quake' ? 1 : 0.8);
    if (m === 'molten') { const p = h.pos; k.v.decal('sigil', p.x, p.y, p.z, 2.6, 1.3, this.P); this.guard = 0.25; this.heat = 0; this.cold = 0; this.fell = false; }
  }
  protected run() {
    const { k } = this, h = k.hero, p = h.pos, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), y = h.visY, m = this.move, T = m === 'quake' ? 0.55 : m === 'molten' ? 0.6 : 0.52, hit = T * this.dur;
    h.grow = this.t < hit * 0.35 ? 1.15 : this.t < hit + 0.16 ? (m === 'molten' ? 2.1 : 1.6) : 1;
    if (this.at(hit - 0.13)) { const lift = m === 'molten' ? 1.6 : 0.9, R = m === 'molten' ? 3.6 : 2.7; k.v.arc(p.x + sx * 0.2, y + lift, p.z + sz * 0.2, h.yaw, 2.5, R * 0.42, R, 1, 0.3, this.P, -Math.PI / 2, 0.5); }
    if (m === 'quake' && this.at(hit * 0.28)) k.v.arc(p.x, y + 0.7, p.z, h.yaw, TAU * 0.8, 0.8, 2.5, 1, 0.34, this.P, 0.1, 0.4);
    if (m === 'molten') { if (this.t < hit * 0.5) this.gather(p.x, y, p.z); if (this.at(this.dur * 0.27)) { k.v.wave(p.x, y, p.z, 0.4, 2.6, 0.7, 0.35, this.P); k.v.pillar(p.x, y, p.z, 0.9, 4, 0.5, this.P); k.v.debris(p.x, y, p.z, 12, 5, DUST, 0.18, 0.4); k.g.shake(0.15); k.g.sfx('fx:heat_swing', 1); } }
    if (m === 'molten') this.loom(hit);
    if (this.at(hit)) { if (m === 'molten') this.molten(p.x + sx * 3.4, p.z + sz * 3.4); else if (m === 'quake') this.quake(p.x + sx * 1.1, p.z + sz * 1.1); else this.slam(p.x + sx * 1.35, p.z + sz * 1.35); }
  }
  protected drop() { this.big.visible = false; if (this.move === 'molten' && !this.fell) { this.heat = Math.max(this.heat, 0.4); this.cold = 9; } /* broken off before it fell: some of it stays */ this.fell = true; if (!this.mount) this.mood = 0; }
  /** The other hammer, the one that is only fire. It grows behind him and falls with him. */
  private loom(hit: number) {
    const { k } = this, h = k.hero, p = h.pos, t = this.t, m = this.big, e = clamp(t / (hit * 0.55)), fall = clamp((t - hit * 0.72) / (hit * 0.28)), q = fall * fall * (1.7 - 0.7 * fall), s = 1.25 + 4.6 * smoothstep(e), after = clamp((t - hit) / 0.3); this.mood = smoothstep(t / 0.4); m.visible = t > 0.06 && after < 1; if (!m.visible) return;
    m.scale.setScalar(s * (1 - after * after)); m.position.set(p.x - Math.sin(h.yaw) * 0.3, h.visY + 1.3 + 0.9 * smoothstep(e) * (1 - q), p.z - Math.cos(h.yaw) * 0.3); m.rotation.set(-1.95 - 0.35 * smoothstep(t / hit / 0.7) + 2.42 * q + (e < 1 ? 0 : 0.015 * Math.sin(t * 90)), h.yaw, 0);
    if (t < hit) for (let i = 0; i < 3; i++) { const f = rnd(1.15, 0.1) * s; k.q.set(rnd(0.3, -0.3) * s, rnd(0.5, -0.5) * s, f).applyEuler(m.rotation).add(m.position); k.spark(k.q.x, k.q.y, k.q.z, rnd(1, -1), rnd(2.5, 0.5), rnd(1, -1), TINT[1 + Math.floor(rnd(2.99))], rnd(0.7, 0.3), 0.14, -2); }
    if (this.at(hit * 0.3) || this.at(hit * 0.55)) { k.g.shake(0.18); k.v.wave(p.x, h.visY, p.z, 0.4, 3.4, 0.7, 0.35, this.P); }
  }

  /** Sparks drawn towards the hammer before the leap. */
  private gather(x: number, y: number, z: number) { for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(3, 1.8); this.k.spark(x + Math.sin(a) * r, y + rnd(1.6), z + Math.cos(a) * r, -Math.sin(a) * r * 3, 1.5, -Math.cos(a) * r * 3, i ? '#ffd05a' : '#ff7a1e', 0.32, 0.12); } }
  private warm(n: number, by: number) { if (!n || this.mount || (this.on && this.move === 'molten')) return; const was = this.tier; this.heat = Math.min(1, this.heat + by); this.cold = 9; const now = this.tier; if (now > was) { const p = this.k.hero.pos; this.k.fx.word(['', 'HOT', 'HOTTER', 'WHITE HOT!'][now], p.x, p.y + 2.2, p.z, TINT[now], now > 2 ? 1.2 : 0.9); if (now > 2) this.k.g.sfx('fx:heat_ready', 0.9); } }
  /** ring of slabs that lean away from the blow */
  private crown(x: number, z: number, y: number, r: number, n: number, high: number, hold: number, late = 0) { const o = rnd(TAU); for (let i = 0; i < n; i++) { const a = o + (i / n) * TAU + rnd(0.14, -0.14), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, f = this.k.floor(X, Z, y); if (f === f) this.rise.add(this.slab, X, f, Z, a + Math.PI, -rnd(0.75, 0.4), rnd(1.1, 0.7) * (0.5 + high * 0.5), high * rnd(1.15, 0.7), late + rnd(0.04), hold * rnd(1.2, 0.8)); } }
  private pool(x: number, z: number, y: number, r: number, secs: number) {
    const f = this.k.floor(x, z, y); if (f !== f) return; for (const q of this.pools) if (q.on && Math.hypot(q.x - x, q.z - z) < q.r * 0.6 && r <= q.r) { q.t = Math.max(q.t, secs); return; } // feeds the one that is there
    let q = this.pools[0]; for (const o of this.pools) if (!o.on || (q.on && o.t < q.t)) q = o; q.q?.end(); q.on = true; q.x = x; q.y = f; q.z = z; q.r = r; q.t = secs; q.q = this.k.v.decal('pool', x, f, z, r * 1.15, 0, this.P);
  }

  private slam(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, T = this.tier, R = 2.5, dmg = k.power() * MUL.slam * this.hotter(), n = k.hit(x, y, z, k.hero.yaw, R, -1, dmg, 4, 'ember', undefined, 0.35, true), b = k.beasts(x, y, z, R, dmg);
    k.v.blast(x, y + 0.35, z, 1.15 + T * 0.18, 0.4, this.P, 0.9, 0.8); k.v.wave(x, y, z, 0.5, R + 0.5, 0.75 + T * 0.12, 0.34, this.P); k.v.decal('crack', x, y, z, R + 0.35, 2.6, this.P); k.v.debris(x, y + 0.1, z, 14 + T * 3, 6, DUST, 0.2, 0.6, 1.3); k.v.smoke(x, y, z, 4, 1.4, 0.5, 0.7); this.crown(x, z, y, R * 0.72, 7, 0.75 + T * 0.12, 0.7);
    if (T) { this.pool(x, z, y, 1.15 + T * 0.12, 3.2 + T * 0.4); for (let i = 0; i < T; i++) { const a = rnd(TAU), r = rnd(1.5, 0.7); k.after(0.06 + i * 0.07, () => this.geyser(x + Math.sin(a) * r, z + Math.cos(a) * r, y, 0.42, 1.5 + T * 0.5)); } }
    g.shake(0.3 + T * 0.04); g.sfx('fx:heat_slam', 1, x, z); if (n) g.hitStop(0.09); this.warm(n, 0.037); if (!n && !b) g.useOnWorld();
  }
  private geyser(x: number, z: number, y: number, r: number, high: number) { const f = this.k.floor(x, z, y); if (f !== f) return; this.k.v.pillar(x, f, z, r, high, 0.5, this.P); this.rise.add(this.tongue, x, f, z, rnd(TAU), 0, r * 2, high * 0.45, 0, 0.24); }

  private quake(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, yaw = k.hero.yaw; g.shake(0.42); g.sfx('fx:heat_quake', 1, x, z); k.v.blast(x, y + 0.3, z, 1.2, 0.34, this.P, 0.8, 0.8); k.v.wave(x, y, z, 0.4, 2.3, 0.9, 0.34, this.P); k.v.debris(x, y, z, 14, 6, DUST, 0.22, 0.6, 1.3); this.crown(x - Math.sin(yaw) * 0.2, z - Math.cos(yaw) * 0.2, y, 1.5, 6, 0.7, 0.9);
    const c: Crack = { x, y, z, yaw, d: 0, next: 0, dmg: k.power() * MUL.quake * this.hotter(), hot: this.tier, far: 6, skip: new Set() }, n = k.hit(x, y, z, yaw, 2.2, -1, c.dmg, 4, 'ember', c.skip, 1, true); if (n) { g.hitStop(0.1); this.warm(n, 0.05); } else if (!k.beasts(x, y, z, 1.7, c.dmg)) g.useOnWorld(); if (this.cracks.length < 4) this.cracks.push(c);
  }
  /** The crack runs on by itself: a glowing seam with slabs thrown up on both sides. */
  private race(c: Crack, dt: number): boolean {
    const { k } = this, sx = Math.sin(c.yaw), sz = Math.cos(c.yaw); c.d += 21 * dt;
    while (c.next <= c.d) {
      const d = c.next, i = Math.round(d / 0.55), w = Math.sin(i * 2.4) * 0.22, x = c.x + sx * d + sz * w, z = c.z + sz * d - sx * w, f = this.k.floor(x, z, c.y); c.next += 0.55; if (f !== f || Math.abs(f - c.y) > 1.3 || d > c.far) return false; c.y = f;
      const big = 0.8 + d * 0.09, hold = 1.5 - d * 0.06; this.rise.add(this.seam, x, f, z, c.yaw + (i % 2 ? 0.45 : -0.45), 0, 0.72, 0.14, 0, hold + 0.7); for (const s of [-1, 1]) { const o = 0.55 + rnd(0.15); this.rise.add(this.slab, x + sz * o * s, f, z - sx * o * s, c.yaw - (Math.PI / 2) * s + rnd(0.3, -0.3), -rnd(0.8, 0.45), rnd(0.85, 0.6), big * rnd(1.15, 0.75), 0, hold); }
      k.v.debris(x, f, z, 2, 5, DUST, 0.17, 0.6, 1.5); if (i % 3 === 1) { if (c.hot > 1) this.geyser(x, z, f, 0.45, 2.2); else k.v.pillar(x, f, z, 0.45, 1.8, 0.36, this.P); } if (i % 2 && c.hot > 1 && d > 1 && c.far < 7) this.pool(x, z, f, 1.05, 3.4);
      const n = k.hit(x, f, z, c.yaw, 1.3, -1, c.dmg, 4, 'ember', c.skip, 1, true); if (n) { k.g.hitStop(0.05); this.warm(n, 0.012); } if (i % 4 === 2) k.beasts(x, f, z, 1.2, c.dmg); k.g.shake(0.16);
    }
    return true;
  }

  private molten(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, dmg = k.power() * MUL.molten * 1.5; this.fell = true;
    const n = k.hit(x, y, z, k.hero.yaw, 5, -1, dmg, 6, 'ember', undefined, 1.6, true); if (!k.beasts(x, y, z, 5, dmg) && !n) g.useOnWorld(); g.hitStop(n ? 0.16 : 0.08); g.shake(0.85); g.flash?.(0.28); g.sfx('fx:heat_molten', 1.2, x, z);
    k.v.blast(x, y + 0.9, z, 3.1, 0.52, this.P, 1, 0.8); k.v.pillar(x, y, z, 1.5, 8.5, 0.62, this.P); k.v.wave(x, y, z, 0.8, 6, 1.9, 0.5, this.P); k.after(0.09, () => k.v.wave(x, y, z, 0.5, 4.6, 1.1, 0.5, this.P)); k.v.decal('scorch', x, y, z, 5.4, 6, this.P); k.v.decal('crack', x, y, z, 6.4, 5, this.P); k.v.debris(x, y + 0.3, z, 46, 11, DUST, 0.3, 1, 1.35); k.v.smoke(x, y, z, 8, 3.4, 0.9, 1.2);
    this.crown(x, z, y, 3.9, 13, 1.15, 1.2, 0.07); this.pool(x, z, y, 2.6, 5); { const skip = new Set<object>(), o = rnd(TAU); for (let i = 0; i < 8; i++) this.cracks.push({ x, y, z, yaw: o + (i / 8) * TAU + rnd(0.2, -0.2), d: 1.5, next: 1.65, dmg: k.power() * MUL.tear, hot: 0, far: 9.5, skip }); } k.after(0.28, () => { this.raise(x, z, y); k.g.shake(0.5); k.g.sfx('fx:heat_quake', 1, x, z); k.v.debris(x, y, z, 24, 8, DUST, 0.26, 0.8, 1.3); });
    for (let i = 0; i < 26; i++) { const a = rnd(TAU), v = rnd(7, 2); k.spark(x, y + 0.6, z, Math.sin(a) * v, rnd(9, 3), Math.cos(a) * v, i % 3 ? '#ff7a1e' : '#ffd05a', rnd(1.3, 0.7), 0.13, 9); }
  }

  /** The mountain: three rings of slabs that lean on each other, open at the top. */
  private raise(x: number, z: number, y: number) {
    const o = rnd(TAU); for (const [r, n, high, w, late] of [[2.5, 13, 1.3, 1.5, 0], [1.75, 10, 2.5, 1.35, 0.05], [1.05, 7, 3.7, 1.1, 0.1]]) for (let i = 0; i < n; i++) { const a = o + r + (i / n) * TAU, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, f = this.k.floor(X, Z, y); if (f === f) this.rise.add(this.slab, X, f, Z, i % 2 ? a : a + Math.PI, (i % 2 ? -1 : 1) * rnd(0.36, 0.22), w * rnd(1.1, 0.9), high * rnd(1.12, 0.88), late + rnd(0.04), SPIT + 0.35); } for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; this.rise.add(this.tongue, x + Math.sin(a) * 0.45, y + 2.2, z + Math.cos(a) * 0.45, a, 0, 0.8, 1.3, 0.12, SPIT + 0.2); } /* and it runs down the sides */ for (let i = 0; i < 9; i++) { const a = o + (i / 9) * TAU + rnd(0.2, -0.2), r = i % 2 ? 2.75 : 2.05; this.rise.add(this.tongue, x + Math.sin(a) * r, y, z + Math.cos(a) * r, a + Math.PI, 0.34, 0.62, i % 2 ? 1.7 : 2.9, 0.15 + i * 0.03, SPIT + 0.1); }
    this.mount = { x, y, z, t: 0, next: 0.3, n: 0, puff: 0.2 };
  }
  /** One stone, in a high curve, to somebody; or nowhere in particular. */
  private spit(M: NonNullable<Heatstrike['mount']>) {
    const { k } = this, all = k.near(M.x, M.z, 11), u: Unit | null = all.length && (all.length < 4 ? M.n % 2 : M.n % 4 !== 3) ? all[Math.floor(rnd(all.length - 0.01))] : null, a = rnd(TAU), r = rnd(9, 3.5), o = u?.orbs[0], X = o ? o.x + rnd(0.4, -0.4) : M.x + Math.sin(a) * r, Z = o ? o.z + rnd(0.4, -0.4) : M.z + Math.cos(a) * r, f = k.floor(X, Z, M.y), Y = f === f ? f : M.y, b = this.bombs.find(q => !q.on); M.n++; if (!b) return; const d = rnd(0.95, 0.72), y0 = M.y + 3.5; b.on = true; b.x = M.x; b.y = y0; b.z = M.z; b.t = 0; b.d = d; b.vx = (X - M.x) / d; b.vz = (Z - M.z) / d; b.vy = (Y - y0) / d + (GRAV * d) / 2; b.ty = Y; b.a = rnd(TAU); if (M.n % 3 === 0) k.fx.mark('circle', X, Y, Z, 0, 1.3, 0, d, '#ff8a20');
    k.v.star(M.x, y0, M.z, 1, 0.14, this.P, 7); for (let i = 0; i < 4; i++) k.spark(M.x, y0, M.z, rnd(3, -3), rnd(8, 3), rnd(3, -3), TINT[Math.floor(rnd(3.99))], rnd(0.9, 0.4), 0.13, 9); if (M.n % 3 === 1) { k.g.sfx('fx:heat_swing', 0.6, M.x, M.z); k.g.shake(0.12); }
  }
  private erupt(dt: number) {
    const { k } = this, g = k.g, M = this.mount; this.stone.begin();
    for (const b of this.bombs) { if (!b.on) continue; b.t += dt; b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; this.stone.put(b.x, b.y, b.z, b.a + b.t * 7, b.t * 9, 0, 0.62); k.spark(b.x, b.y, b.z, rnd(0.5, -0.5), rnd(0.6), rnd(0.5, -0.5), TINT[Math.floor(rnd(3.99))], rnd(0.5, 0.25), 0.14, -1); if (b.t < b.d) continue; b.on = false;
      const n = k.near(b.x, b.z, 1.5); for (const u of n) if (Math.abs(u.pos.y - b.ty) < 4) { k.sap(u, k.power() * MUL.bomb, '#ffd05a'); if (u.kbMul >= 0.3) u.stun = Math.max(u.stun, 0.35); } k.beasts(b.x, b.ty, b.z, 1.4, k.power()); k.v.blast(b.x, b.ty + 0.4, b.z, 0.95, 0.34, this.P, 0.8, 0.8); k.v.wave(b.x, b.ty, b.z, 0.3, 1.9, 0.6, 0.28, this.P); k.v.debris(b.x, b.ty + 0.1, b.z, 4, 5, DUST, 0.17, 1, 1.2); if (Math.random() < 0.35) this.pool(b.x, b.z, b.ty, 0.9, 2.4); g.sfx('fx:heat_slam', 0.4, b.x, b.z); g.shake(0.13); }
    this.stone.end(); if (!M) return; M.t += dt; this.mood = Math.max(this.on && this.move === 'molten' ? this.mood : 0, M.t < SPIT + 0.35 ? 1 : 0);
    if (M.t < SPIT) { while (M.t > M.next) { M.next += GAP; this.spit(M); } if ((M.puff -= dt) <= 0) { M.puff = 0.42; k.v.pillar(M.x, M.y + 2.6, M.z, 0.75, rnd(6, 4), 0.42, this.P); k.v.smoke(M.x, M.y + 4, M.z, 2, 0.8, 0.7, 1); g.shake(0.15); } return; }
    if (M.t < SPIT + 0.35) return; // it holds its breath, and bursts
    this.mount = null; this.mood = 0; const { x, y, z } = M, l = k.near(x, z, 6.5); for (const u of l) { const o = u.orbs[0], dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1; k.sap(u, k.power() * MUL.burst, '#ffffff'); if (!u.dead && u.kbMul >= 0.3) { u.stun = Math.max(u.stun, 0.8); u.kx = (dx / d) * 10; u.kz = (dz / d) * 10; } } k.beasts(x, y, z, 6, k.power() * 2);
    g.hitStop(l.length ? 0.15 : 0.06); g.shake(0.9); g.flash?.(0.2); g.sfx('fx:heat_molten', 1.2, x, z); g.sfx('fx:heat_quake', 0.9, x, z); k.v.pillar(x, y, z, 2.1, 13, 0.75, this.P); k.v.blast(x, y + 1.6, z, 3.4, 0.6, this.P, 1, 0.9); k.v.wave(x, y, z, 1, 8.5, 2, 0.55, this.P); k.v.wave(x, y, z, 0.6, 6, 1, 0.7, this.P); k.v.decal('scorch', x, y, z, 5, 3, this.P); k.v.debris(x, y + 2, z, 50, 12, DUST, 0.32, 1.2, 1.3); k.v.smoke(x, y + 1, z, 9, 3, 1, 1.4);
    for (let i = 0; i < 34; i++) { const a = rnd(TAU), v = rnd(9, 2); k.spark(x, y + 2.5, z, Math.sin(a) * v, rnd(13, 5), Math.cos(a) * v, i % 3 ? '#ff7a1e' : '#ffd05a', rnd(1.4, 0.7), 0.15, 10); }
  }

  ground(dt: number, held: boolean) {
    const { k } = this, h = k.hero; this.erupt(dt); this.rise.update(dt); for (let i = this.cracks.length - 1; i >= 0; i--) if (!this.race(this.cracks[i], dt)) this.cracks.splice(i, 1);
    // lava burns whoever stands in it, once per beat however many pools there are
    this.tick -= dt; const beat = this.tick <= 0; if (beat) { this.tick = 0.5; this.burnt.clear(); }
    for (const q of this.pools) { if (!q.on) continue; if ((q.t -= dt) <= 0) { q.on = false; q.q?.end(); q.q = null; continue; } if (beat) k.hit(q.x, q.y, q.z, 0, q.r, -1, k.power() * MUL.lava, 0, null, this.burnt, 0, false, 0.1, true); if (Math.random() < dt * 5) { const a = rnd(TAU), r = rnd(q.r); k.spark(q.x + Math.sin(a) * r, q.y + 0.1, q.z + Math.cos(a) * r, 0, rnd(2.4, 1), 0, Math.random() < 0.5 ? '#ff7a1e' : '#ffd05a', 0.6, 0.09, -1); } }
    // heat: nine seconds without a blow and it begins to cool
    if (!this.on) { if (this.cold > 0) this.cold -= dt; else if (this.heat < 1) this.heat = Math.max(0, this.heat - dt * 0.04); } const T = this.tier, b = this.bar; b.k = this.heat; b.full = this.heat >= 1; b.color = TINT[T]; if (this.mount) b.k = clamp(1 - this.mount.t / SPIT); b.name = this.mount || (this.on && this.move === 'molten') ? 'Small Volcano' : b.full ? 'Hold: Small Volcano' : 'Heat';
    if (!held) return; this.glow += (this.heat - this.glow) * Math.min(1, dt * 6); const u = h.hotMat.u.uTint.value; if (T !== this.shown) { this.shown = T; const c = TINT[T]; u.x = parseInt(c.slice(1, 3), 16) / 255 * 1.5; u.y = (parseInt(c.slice(3, 5), 16) / 255) ** 2 * 1.5; u.z = (parseInt(c.slice(5), 16) / 255) ** 2 * 1.4; } u.w = clamp(this.glow * 0.44 + (T > 2 ? Math.sin(k.g.t * 9) * 0.12 : 0) + (this.on && this.move === 'molten' ? 0.2 : 0));
    this.emit -= dt * (1 + T * 2.2) * (this.on ? 3 : 1); if (this.emit < 0 && h.root.visible && !h.swimming) { this.emit = 0.11; h.tip(k.p, rnd(1, 0.65) * h.grow); k.spark(k.p.x + rnd(0.2, -0.2), k.p.y + rnd(0.15, -0.1), k.p.z + rnd(0.2, -0.2), rnd(0.5, -0.5), rnd(1.6, 0.6), rnd(0.5, -0.5), TINT[Math.min(3, T + (Math.random() < 0.4 ? 1 : 0))], 0.5, 0.07 + T * 0.02, -2); }
  }
}
