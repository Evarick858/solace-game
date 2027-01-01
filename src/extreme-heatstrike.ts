// Heatstrike, the molten forge hammer. Slam in front, slam behind, Earthquake; every blow that lands makes it hotter, and at white heat the next one is MOLTEN SLAM.
import { Arm, Rise, Swarm, TAU, clamp, rnd, type Kit } from './extreme-core';
import type { Box } from './actors';
import type { Vx } from './vfx';

/** a slab of torn-up ground, molten on the inner side */
const SLAB: Box[] = [[-0.5, 0, -0.3, 1, 0.5, 0.55, '#3a2c30'], [-0.42, 0.5, -0.26, 0.76, 0.28, 0.44, '#54403f'], [-0.2, 0.78, -0.2, 0.44, 0.22, 0.32, '#6e5450'], [-0.4, 0.04, 0.25, 0.7, 0.16, 0.05, '*#e8541a'], [-0.24, 0.16, 0.25, 0.14, 0.3, 0.05, '*#ff9a2e'], [0.08, 0.16, 0.25, 0.12, 0.18, 0.05, '*#ff7a1e'], [0.3, 0.5, -0.2, 0.16, 0.16, 0.3, '#2a1f24']];
/** one stitch of a glowing fissure, flat on the ground */
const SEAM: Box[] = [[-0.5, 0, -0.5, 1, 0.5, 1, '#2a1416'], [-0.36, 0.1, -0.56, 0.72, 0.5, 1.12, '*#d63c12'], [-0.2, 0.2, -0.6, 0.4, 0.52, 1.2, '*#ff9a2e'], [-0.08, 0.3, -0.5, 0.16, 0.5, 1, '*#fff2b0']];
/** a tongue of lava that stands up like a splash */
const TONGUE: Box[] = [[-0.5, 0, -0.5, 1, 0.22, 1, '*#b0280e'], [-0.36, 0.18, -0.36, 0.72, 0.3, 0.72, '*#ff6a1a'], [-0.24, 0.44, -0.24, 0.48, 0.3, 0.48, '*#ff9a2e'], [-0.13, 0.7, -0.13, 0.26, 0.3, 0.26, '*#ffd05a'], [0.18, 0.5, -0.1, 0.16, 0.2, 0.16, '*#ffb03a'], [-0.36, 0.55, 0.05, 0.14, 0.16, 0.14, '*#ffb03a']];
const DUST = ['#5a4640', '#7d655a', '#3a2c30', '#ff7a1e'], TINT = ['#ff3a10', '#ff5a14', '#ff8a20', '#ffd070'];
interface Pool { on: boolean; x: number; y: number; z: number; r: number; t: number; q: Vx | null }
interface Crack { x: number; y: number; z: number; yaw: number; d: number; next: number; dmg: number; hot: number; skip: Set<object> }

/** x weapon damage. Measured in dev/extreme.ts (C.dps) against one big foe: every Extreme weapon does about 1.4x a diamond sword */ const MUL = { slam: 1.2, quake: 2, molten: 3.5, lava: 0.14 };

export class Heatstrike extends Arm {
  private heat = 0; private cold = 0; private glow = 0; private move: 'front' | 'back' | 'quake' | 'molten' = 'front'; private pools: Pool[] = []; private burnt = new Set<object>(); private tick = 0; private cracks: Crack[] = []; private emit = 0; private shown = -1;
  private slab: Swarm; private seam: Swarm; private tongue: Swarm; private rise: Rise; private bar = { k: 0, color: '#ff7a1e', name: 'Heat', full: false };
  constructor(k: Kit) {
    super(k, 'heatstrike'); const s = k.g.scene; this.slab = new Swarm(s, SLAB, 64); this.seam = new Swarm(s, SEAM, 40, undefined, false); this.tongue = new Swarm(s, TONGUE, 30, undefined, false); this.rise = new Rise([this.slab, this.seam, this.tongue], 120); this.gauge = this.bar;
    for (let i = 0; i < 8; i++) this.pools.push({ on: false, x: 0, y: 0, z: 0, r: 1, t: 0, q: null });
  }
  /** 0 cold, 1 warm, 2 hot, 3 white */ private get tier() { return this.heat >= 1 ? 3 : this.heat >= 0.66 ? 2 : this.heat >= 0.33 ? 1 : 0; }
  private hotter() { return 1 + 0.5 * this.heat; }

  protected begin() {
    const { k } = this, h = k.hero, g = k.g; this.move = this.heat >= 1 ? 'molten' : (['front', 'back', 'quake'] as const)[this.n % 3]; this.n = this.move === 'molten' ? 0 : this.n + 1; const m = this.move;
    if (m === 'back') { const from = h.yaw; h.yaw = from + Math.PI; k.assist(4, 1.2, true); } else k.assist(m === 'quake' ? 6.5 : 4.4, 1.3);
    this.dur = m === 'front' ? 0.75 : m === 'back' ? 0.71 : m === 'quake' ? 1.02 : 1.5; this.slowMul = m === 'molten' ? 0.5 : 0.35; h.play(m === 'quake' ? 'hsQuake' : m === 'molten' ? 'hsMolten' : 'hsSlam', this.dur / k.haste); g.sfx(m === 'molten' ? 'fx:heat_rise' : 'fx:heat_swing', m === 'quake' ? 1 : 0.8);
    if (m === 'molten') { const p = h.pos; k.fx.word('MOLTEN SLAM!', p.x, p.y + 2.4, p.z, '#ffd05a', 1.25); k.v.decal('sigil', p.x, p.y, p.z, 2.2, 1.1, this.P); this.guard = 0.6; }
  }
  protected run() {
    const { k } = this, h = k.hero, p = h.pos, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), y = h.visY, m = this.move, T = m === 'quake' ? 0.55 : m === 'molten' ? 0.6 : 0.52, hit = T * this.dur;
    h.grow = this.t < hit * 0.35 ? 1.15 : this.t < hit + 0.16 ? (m === 'molten' ? 2.1 : 1.6) : 1;
    if (this.at(hit - 0.13)) { const lift = m === 'molten' ? 1.6 : 0.9, R = m === 'molten' ? 3.6 : 2.7; k.v.arc(p.x + sx * 0.2, y + lift, p.z + sz * 0.2, h.yaw, 2.5, R * 0.42, R, 1, 0.3, this.P, -Math.PI / 2, 0.5); }
    if (m === 'quake' && this.at(hit * 0.28)) k.v.arc(p.x, y + 0.7, p.z, h.yaw, TAU * 0.8, 0.8, 2.5, 1, 0.34, this.P, 0.1, 0.4);
    if (m === 'molten') { if (this.t < hit * 0.5) this.gather(p.x, y, p.z); if (this.at(this.dur * 0.27)) { k.v.wave(p.x, y, p.z, 0.4, 2.6, 0.7, 0.35, this.P); k.v.pillar(p.x, y, p.z, 0.9, 4, 0.5, this.P); k.v.debris(p.x, y, p.z, 12, 5, DUST, 0.18, 0.4); k.g.shake(0.15); k.g.sfx('fx:heat_swing', 1); } }
    if (this.at(hit)) { if (m === 'molten') this.molten(p.x + sx * 1.3, p.z + sz * 1.3); else if (m === 'quake') this.quake(p.x + sx * 1.1, p.z + sz * 1.1); else this.slam(p.x + sx * 1.35, p.z + sz * 1.35); }
  }
  protected drop() { /* the hammer never leaves the hand */ }

  /** Sparks drawn towards the hammer before the leap. */
  private gather(x: number, y: number, z: number) { for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(3, 1.8); this.k.spark(x + Math.sin(a) * r, y + rnd(1.6), z + Math.cos(a) * r, -Math.sin(a) * r * 3, 1.5, -Math.cos(a) * r * 3, i ? '#ffd05a' : '#ff7a1e', 0.32, 0.12); } }
  private warm(n: number, by: number) { if (!n) return; const was = this.tier; this.heat = Math.min(1, this.heat + by); this.cold = 3; const now = this.tier; if (now > was) { const p = this.k.hero.pos; this.k.fx.word(['', 'HOT', 'HOTTER', 'WHITE HOT!'][now], p.x, p.y + 2.2, p.z, TINT[now], now > 2 ? 1.2 : 0.9); if (now > 2) this.k.g.sfx('fx:heat_ready', 0.9); } }
  /** ring of slabs that lean away from the blow */
  private crown(x: number, z: number, y: number, r: number, n: number, high: number, hold: number, late = 0) { const o = rnd(TAU); for (let i = 0; i < n; i++) { const a = o + (i / n) * TAU + rnd(0.14, -0.14), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, f = this.k.floor(X, Z, y); if (f === f) this.rise.add(this.slab, X, f, Z, a + Math.PI, -rnd(0.75, 0.4), rnd(1.1, 0.7) * (0.5 + high * 0.5), high * rnd(1.15, 0.7), late + rnd(0.04), hold * rnd(1.2, 0.8)); } }
  private pool(x: number, z: number, y: number, r: number, secs: number) {
    const f = this.k.floor(x, z, y); if (f !== f) return; for (const q of this.pools) if (q.on && Math.hypot(q.x - x, q.z - z) < q.r * 0.6 && r <= q.r) { q.t = Math.max(q.t, secs); return; } // feeds the one that is there
    let q = this.pools[0]; for (const o of this.pools) if (!o.on || (q.on && o.t < q.t)) q = o; q.q?.end(); q.on = true; q.x = x; q.y = f; q.z = z; q.r = r; q.t = secs; q.q = this.k.v.decal('pool', x, f, z, r * 1.15, 0, this.P);
  }

  private slam(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, T = this.tier, R = 2.35, dmg = k.power() * MUL.slam * this.hotter(), n = k.hit(x, y, z, k.hero.yaw, R, -1, dmg, 9, 'ember', undefined, 0.35, true), b = k.beasts(x, y, z, R, dmg);
    k.v.blast(x, y + 0.35, z, 1.15 + T * 0.18, 0.4, this.P, 0.9, 0.8); k.v.wave(x, y, z, 0.5, R + 0.5, 0.75 + T * 0.12, 0.34, this.P); k.v.decal('crack', x, y, z, R + 0.35, 2.6, this.P); k.v.debris(x, y + 0.1, z, 14 + T * 3, 6, DUST, 0.2, 0.6, 1.3); k.v.smoke(x, y, z, 4, 1.4, 0.5, 0.7); this.crown(x, z, y, R * 0.72, 7, 0.75 + T * 0.12, 0.7);
    if (T) { this.pool(x, z, y, 1.15 + T * 0.12, 3.2 + T * 0.4); for (let i = 0; i < T; i++) { const a = rnd(TAU), r = rnd(1.5, 0.7); k.after(0.06 + i * 0.07, () => this.geyser(x + Math.sin(a) * r, z + Math.cos(a) * r, y, 0.42, 1.5 + T * 0.5)); } }
    g.shake(0.3 + T * 0.04); g.sfx('fx:heat_slam', 1, x, z); if (n) g.hitStop(0.09); this.warm(n, 0.15); if (!n && !b) g.useOnWorld();
  }
  private geyser(x: number, z: number, y: number, r: number, high: number) { const f = this.k.floor(x, z, y); if (f !== f) return; this.k.v.pillar(x, f, z, r, high, 0.5, this.P); this.rise.add(this.tongue, x, f, z, rnd(TAU), 0, r * 2, high * 0.45, 0, 0.24); }

  private quake(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, yaw = k.hero.yaw; g.shake(0.42); g.sfx('fx:heat_quake', 1, x, z); k.v.blast(x, y + 0.3, z, 1.2, 0.34, this.P, 0.8, 0.8); k.v.wave(x, y, z, 0.4, 2.3, 0.9, 0.34, this.P); k.v.debris(x, y, z, 14, 6, DUST, 0.22, 0.6, 1.3); this.crown(x - Math.sin(yaw) * 0.2, z - Math.cos(yaw) * 0.2, y, 1.5, 6, 0.7, 0.9);
    const c: Crack = { x, y, z, yaw, d: 0, next: 0, dmg: k.power() * MUL.quake * this.hotter(), hot: this.tier, skip: new Set() }, n = k.hit(x, y, z, yaw, 1.7, -1, c.dmg, 9, 'ember', c.skip, 1, true); if (n) { g.hitStop(0.1); this.warm(n, 0.2); } else if (!k.beasts(x, y, z, 1.7, c.dmg)) g.useOnWorld(); if (this.cracks.length < 4) this.cracks.push(c);
  }
  /** The crack runs on by itself: a glowing seam with slabs thrown up on both sides. */
  private race(c: Crack, dt: number): boolean {
    const { k } = this, sx = Math.sin(c.yaw), sz = Math.cos(c.yaw); c.d += 21 * dt;
    while (c.next <= c.d) {
      const d = c.next, i = Math.round(d / 0.55), w = Math.sin(i * 2.4) * 0.22, x = c.x + sx * d + sz * w, z = c.z + sz * d - sx * w, f = this.k.floor(x, z, c.y); c.next += 0.55; if (f !== f || Math.abs(f - c.y) > 1.3 || d > 6) return false; c.y = f;
      const big = 0.8 + d * 0.09, hold = 1.5 - d * 0.06; this.rise.add(this.seam, x, f, z, c.yaw + (i % 2 ? 0.45 : -0.45), 0, 0.72, 0.14, 0, hold + 0.7); for (const s of [-1, 1]) { const o = 0.55 + rnd(0.15); this.rise.add(this.slab, x + sz * o * s, f, z - sx * o * s, c.yaw - (Math.PI / 2) * s + rnd(0.3, -0.3), -rnd(0.8, 0.45), rnd(0.85, 0.6), big * rnd(1.15, 0.75), 0, hold); }
      k.v.debris(x, f, z, 2, 5, DUST, 0.17, 0.6, 1.5); if (i % 3 === 1) { if (c.hot > 1) this.geyser(x, z, f, 0.45, 2.2); else k.v.pillar(x, f, z, 0.45, 1.8, 0.36, this.P); } if (i % 2 && c.hot > 1 && d > 1) this.pool(x, z, f, 1.05, 3.4);
      const n = k.hit(x, f, z, c.yaw, 1.05, -1, c.dmg, 7, 'ember', c.skip, 1, true); if (n) { k.g.hitStop(0.05); this.warm(n, 0.1); } if (i % 4 === 2) k.beasts(x, f, z, 1.2, c.dmg); k.g.shake(0.16);
    }
    return true;
  }

  private molten(x: number, z: number) {
    const { k } = this, g = k.g, f = k.floor(x, z), y = f === f ? f : k.hero.pos.y, dmg = k.power() * MUL.molten * 1.5; this.heat = 0; this.cold = 0;
    const n = k.hit(x, y, z, k.hero.yaw, 5, -1, dmg, 16, 'ember', undefined, 1.4, true); if (!k.beasts(x, y, z, 5, dmg) && !n) g.useOnWorld(); g.hitStop(n ? 0.16 : 0.08); g.shake(0.85); g.flash?.(0.28); g.sfx('fx:heat_molten', 1.2, x, z);
    k.v.blast(x, y + 0.9, z, 3.1, 0.52, this.P, 1, 0.8); k.v.pillar(x, y, z, 1.5, 8.5, 0.62, this.P); k.v.wave(x, y, z, 0.8, 6, 1.9, 0.5, this.P); k.after(0.09, () => k.v.wave(x, y, z, 0.5, 4.6, 1.1, 0.5, this.P)); k.v.decal('scorch', x, y, z, 5.4, 6, this.P); k.v.decal('crack', x, y, z, 6.4, 5, this.P); k.v.debris(x, y + 0.3, z, 46, 11, DUST, 0.3, 1, 1.35); k.v.smoke(x, y, z, 8, 3.4, 0.9, 1.2);
    this.crown(x, z, y, 2.2, 8, 1.5, 1.6); this.crown(x, z, y, 3.9, 13, 1.15, 1.4, 0.07); this.pool(x, z, y, 2.3, 6);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, X = x + Math.sin(a) * 3.7, Z = z + Math.cos(a) * 3.7; k.after(0.16 + i * 0.055, () => { this.geyser(X, Z, y, 0.62, 3.8); k.v.debris(X, y, Z, 4, 6, DUST, 0.18, 1, 1.4); g.shake(0.2); g.sfx('fire', 0.35, X, Z); }); if (i % 2) k.after(0.2 + i * 0.055, () => this.pool(X, Z, y, 1.15, 4.5)); }
    for (let i = 0; i < 26; i++) { const a = rnd(TAU), v = rnd(7, 2); k.spark(x, y + 0.6, z, Math.sin(a) * v, rnd(9, 3), Math.cos(a) * v, i % 3 ? '#ff7a1e' : '#ffd05a', rnd(1.3, 0.7), 0.13, 9); }
  }

  ground(dt: number, held: boolean) {
    const { k } = this, h = k.hero; this.rise.update(dt); for (let i = this.cracks.length - 1; i >= 0; i--) if (!this.race(this.cracks[i], dt)) this.cracks.splice(i, 1);
    // lava burns whoever stands in it, once per beat however many pools there are
    this.tick -= dt; const beat = this.tick <= 0; if (beat) { this.tick = 0.5; this.burnt.clear(); }
    for (const q of this.pools) { if (!q.on) continue; if ((q.t -= dt) <= 0) { q.on = false; q.q?.end(); q.q = null; continue; } if (beat) k.hit(q.x, q.y, q.z, 0, q.r, -1, k.power() * MUL.lava, 0, null, this.burnt, 0, false, 0.1, true); if (Math.random() < dt * 5) { const a = rnd(TAU), r = rnd(q.r); k.spark(q.x + Math.sin(a) * r, q.y + 0.1, q.z + Math.cos(a) * r, 0, rnd(2.4, 1), 0, Math.random() < 0.5 ? '#ff7a1e' : '#ffd05a', 0.6, 0.09, -1); } }
    // heat: three seconds without a blow and it begins to cool
    if (!this.on) { if (this.cold > 0) this.cold -= dt; else this.heat = Math.max(0, this.heat - dt * 0.12); } const T = this.tier, b = this.bar; b.k = this.heat; b.full = this.heat >= 1; b.color = TINT[T]; b.name = b.full ? 'Molten Slam' : 'Heat';
    if (!held) return; this.glow += (this.heat - this.glow) * Math.min(1, dt * 6); const u = h.hotMat.u.uTint.value; if (T !== this.shown) { this.shown = T; const c = TINT[T]; u.x = parseInt(c.slice(1, 3), 16) / 255 * 1.5; u.y = (parseInt(c.slice(3, 5), 16) / 255) ** 2 * 1.5; u.z = (parseInt(c.slice(5), 16) / 255) ** 2 * 1.4; } u.w = clamp(this.glow * 0.44 + (T > 2 ? Math.sin(k.g.t * 9) * 0.12 : 0) + (this.on && this.move === 'molten' ? 0.2 : 0));
    this.emit -= dt * (1 + T * 2.2) * (this.on ? 3 : 1); if (this.emit < 0 && h.root.visible && !h.swimming) { this.emit = 0.11; h.tip(k.p, rnd(1, 0.65) * h.grow); k.spark(k.p.x + rnd(0.2, -0.2), k.p.y + rnd(0.15, -0.1), k.p.z + rnd(0.2, -0.2), rnd(0.5, -0.5), rnd(1.6, 0.6), rnd(0.5, -0.5), TINT[Math.min(3, T + (Math.random() < 0.4 ? 1 : 0))], 0.5, 0.07 + T * 0.02, -2); }
  }
}
