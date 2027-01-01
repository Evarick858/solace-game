// Dawnpiercer, the bow of light. Two arrows, then Dawnfall: a held breath, one huge arrow, four shards that hunt, one arrow into the sky, and a second later the sky answers.
import * as THREE from 'three';
import { Arm, Rise, Swarm, TAU, clamp, fast, rnd, smooth, wrap, type Kit } from './extreme-core';
import { boxGeo, itemMat, type Box, type Unit } from './actors';

/** an arrow of light along +z, tip at 0, a block and a half long */
const ARROW: Box[] = [[-0.05, -0.05, -0.12, 0.1, 0.1, 0.16, '*#ffffff'], [-0.1, -0.1, -0.3, 0.2, 0.2, 0.2, '*#fff2b8'], [-0.17, -0.05, -0.44, 0.34, 0.1, 0.18, '*#ffd36b'], [-0.05, -0.17, -0.44, 0.1, 0.34, 0.18, '*#ffd36b'], [-0.045, -0.045, -1.3, 0.09, 0.09, 0.95, '*#fff2b8'], [-0.17, -0.03, -1.42, 0.12, 0.06, 0.34, '*#ffd36b'], [0.05, -0.03, -1.42, 0.12, 0.06, 0.34, '*#ffd36b'], [-0.24, -0.02, -1.56, 0.1, 0.04, 0.26, '*#e08a2a'], [0.14, -0.02, -1.56, 0.1, 0.04, 0.26, '*#e08a2a'], [-0.03, 0.05, -1.42, 0.06, 0.12, 0.34, '*#ffd36b'], [-0.03, -0.17, -1.42, 0.06, 0.12, 0.34, '*#ffd36b']];
/** what it leaves in the air: one block along -z, thinner behind */
const TAIL: Box[] = [[-0.5, -0.5, -0.4, 1, 1, 0.4, '*#fff2b8'], [-0.38, -0.38, -0.7, 0.76, 0.76, 0.3, '*#ffd36b'], [-0.22, -0.22, -1, 0.44, 0.44, 0.3, '*#e08a2a']];
/** a small sun with rays, facing z */
const sun = (fat: number): Box[] => { const b: Box[] = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, x = Math.sin(a), y = Math.cos(a), w = i % 2 ? fat : fat + 0.04; b.push([x - w / 2, y - w / 2, -0.05, w, w, 0.1, i % 2 ? '*#ffd36b' : '*#fff2b8']); if (i % 3 === 0) { const l = i % 6 ? 1.22 : 1.3; for (let j = 0; j < (i % 6 ? 1 : 3); j++) { const q = l + j * 0.17, s = 0.24 - j * 0.05; b.push([x * q - s / 2, y * q - s / 2, -0.04, s, s, 0.08, j ? '*#e08a2a' : '*#ffd36b']); } } } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = Math.sin(a) * 0.62, y = Math.cos(a) * 0.62; b.push([x - 0.05, y - 0.05, -0.03, 0.1, 0.1, 0.06, i % 2 ? '*#fff2b8' : '*#e08a2a']); } return b; };
const GOLD = ['#ffffff', '#fff2b8', '#ffd36b', '#e08a2a'], MARK = '#ffcf4a';
/** x weapon damage, see heatstrike */ const MUL = { light: 1, great: 2, shard: 0.4, rain: 0.5 };
interface Dart { on: boolean; kind: 0 | 1 | 2 | 3 | 4 /* light, great, shard, to the sky, rain */; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; dmg: number; r: number; size: number; from: number; skip: Set<object>; to: Unit | null; beast: number; ox: number; oy: number; oz: number; ty: number }

export class Dawnpiercer extends Arm {
  private darts: Dart[] = []; private arrow: Swarm; private tail: Swarm; private stuck: Swarm; private rise: Rise; private halo: THREE.Mesh; private halo2: THREE.Mesh; private great = false; private emit = 0; private pull = 0; private sky = 0; private skyX = 0; private skyY = 0; private skyZ = 0;
  constructor(k: Kit) {
    super(k, 'dawnpiercer'); const s = k.g.scene; this.arrow = new Swarm(s, ARROW, 40, undefined, false); this.tail = new Swarm(s, TAIL, 40, undefined, false); this.stuck = new Swarm(s, ARROW.map(([x, y, z, w, h, d, c]) => [x, -z - d, y, w, d, h, c] as Box), 24, undefined, false); this.rise = new Rise([this.stuck], 24);
    this.halo = new THREE.Mesh(boxGeo(sun(0.27)), itemMat); this.halo2 = new THREE.Mesh(boxGeo(sun(0.15)), itemMat); for (const m of [this.halo, this.halo2]) { m.visible = false; m.frustumCulled = false; m.rotation.order = 'YXZ'; s.add(m); }
    for (let i = 0; i < 36; i++) this.darts.push({ on: false, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, dmg: 1, r: 0.5, size: 1, from: 0, skip: new Set(), to: null, beast: 0, ox: 0, oy: 0, oz: 0, ty: 0 });
  }
  private dart(kind: Dart['kind'], x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, mul: number, r: number, size: number): Dart { let q = this.darts.find(d => !d.on); if (!q) q = this.darts.reduce((a, b) => (a.t > b.t ? a : b)); q.on = true; q.kind = kind; q.x = q.ox = x; q.y = q.oy = y; q.z = q.oz = z; q.vx = vx; q.vy = vy; q.vz = vz; q.t = 0; q.life = life; q.dmg = this.k.power() * mul; q.r = r; q.size = size; q.skip.clear(); q.to = null; q.beast = 0; return q; }

  protected begin() {
    const { k } = this, h = k.hero, i = this.n % 3; this.great = i === 2; this.n++; k.assist(14, 0.7); this.pull = 0; this.dur = this.great ? 1.72 : 0.44; this.slowMul = this.great ? 0.4 : 1.1; h.charge = 0.02;
    if (this.great) { const p = h.pos; k.g.sfx('fx:dawn_gather', 0.9); k.v.decal('sigil', p.x, p.y, p.z, 1.9, 1, this.P); }
  }
  protected run() {
    const { k } = this, h = k.hero, p = h.pos, y = h.visY + 0.98, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), t = this.t;
    if (!this.great) { if (t < 0.2) { h.charge = this.pull = smooth(t / 0.18); } if (this.at(0.2)) this.loose(1); return; }
    if (t < 0.62) { h.charge = this.pull = Math.min(0.99, smooth(t / 0.5)); const u = t / 0.62, m = this.halo; m.visible = true; m.position.set(p.x + sx * 0.85, y, p.z + sz * 0.85); m.rotation.set(-0.3, h.yaw, t * 4); m.scale.setScalar(0.15 + 0.95 * fast(u)); const m2 = this.halo2; m2.visible = u > 0.3; m2.position.set(p.x + sx * 1.35, y, p.z + sz * 1.35); m2.rotation.set(-0.3, h.yaw, -t * 6); m2.scale.setScalar(0.6 * fast((u - 0.3) * 1.5));
      for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(2.6, 1.4), e = rnd(1.6, -0.8); k.spark(p.x + sx * 0.7 + Math.sin(a) * r, y + e, p.z + sz * 0.7 + Math.cos(a) * r, -Math.sin(a) * r * 3.4, -e * 3.4, -Math.cos(a) * r * 3.4, GOLD[Math.floor(rnd(2.99))], 0.28, 0.12); } }
    if (this.at(0.62)) { k.assist(15, 0.6); this.loose(2); }
    for (let i = 0; i < 4; i++) if (this.at(0.7 + i * 0.05)) this.shard(i);
    if (t > 0.62 && t < 0.86) { const u = (t - 0.62) / 0.24; this.halo.scale.setScalar(1.1 + u * 0.9); this.halo.rotation.z += 0.2; this.halo2.scale.setScalar(0.6 + u * 1.5); this.halo2.position.addScaledVector(k.p.set(sx, 0, sz), 0.12); } else if (t >= 0.86) this.halo.visible = this.halo2.visible = false;
    if (this.at(0.95)) { h.play('dpSky', 0.75 / k.haste); k.g.sfx('fx:dawn_gather', 0.35); } if (t > 0.95 && t < 1.32) { h.tip(k.p, 0); const a = rnd(TAU), r = 1.2; k.spark(k.p.x + Math.sin(a) * r, k.p.y + rnd(0.5, -0.5), k.p.z + Math.cos(a) * r, -Math.sin(a) * 4, 0, -Math.cos(a) * 4, '#fff2b8', 0.28, 0.1); }
    if (this.at(1.33)) this.skyward();
  }
  private aim(y: number, sp: number, r: number) { const { k } = this, h = k.hero, e = k.g.enemies.nearest(h.pos.x, h.pos.z, r); if (!e) return 0; const a = Math.atan2(e.x - h.pos.x, e.z - h.pos.z); if (Math.abs(wrap(a - h.yaw)) > 0.4) return 0; h.yaw = a; return clamp((e.y + 0.6 - y) / Math.max(1, Math.hypot(e.x - h.pos.x, e.z - h.pos.z)), -0.7, 0.7) * sp; }
  private loose(size: 1 | 2) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, y = h.visY + 0.98, big = size > 1, sp = big ? 36 : 30, vy = this.aim(y, sp, 16), sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), x = p.x + sx * 0.9, z = p.z + sz * 0.9; h.charge = 0; this.pull = 0; h.play('shoot', (big ? 0.34 : 0.24) / k.haste);
    this.dart(big ? 1 : 0, x, y, z, sx * sp, vy, sz * sp, big ? 0.62 : 0.52, big ? MUL.great : MUL.light, big ? 0.95 : 0.5, big ? 3.4 : 1.5); g.sfx(big ? 'fx:dawn_great' : 'fx:dawn_shot', big ? 1.1 : 0.85); h.push.x -= sx * (big ? 7 : 1.6); h.push.z -= sz * (big ? 7 : 1.6);
    k.v.star(x, y, z, big ? 2.1 : 0.95, big ? 0.3 : 0.18, this.P, big ? 10 : 6); if (big) { k.v.wave(p.x, h.visY, p.z, 0.4, 3, 1, 0.36, this.P); k.v.lance(p.x, y, p.z, h.yaw, 0.6, 11, 1.7, 0.4, this.P); g.shake(0.32); g.flash?.(0.1); } else { k.v.lance(p.x, y, p.z, h.yaw, 0.8, 3.4, 0.7, 0.2, this.P); g.shake(0.05); }
  }
  /** Two from each side: outwards first, then after whoever is near. */
  private shard(i: number) {
    const { k } = this, h = k.hero, p = h.pos, s = i % 2 ? 1 : -1, a = h.yaw + s * (1.15 + (i >> 1) * 0.55), x = p.x + Math.sin(a) * 0.9, y = h.visY + 1.1 + (i >> 1) * 0.4, z = p.z + Math.cos(a) * 0.9, q = this.dart(2, x, y, z, Math.sin(a) * 15, 2, Math.cos(a) * 15, 1.5, MUL.shard, 0.45, 0.8); q.to = this.near(i, 12); k.v.star(x, y, z, 0.7, 0.18, this.P, 5); k.g.sfx('fx:dawn_shot', 0.3);
  }
  /** the i-th nearest foe, starting over when there are fewer; null when the hero is alone */
  private near(i: number, r: number): Unit | null { const p = this.k.hero.pos, all: { u: Unit; d: number }[] = []; for (const u of this.k.foes) { const d = Math.hypot(u.pos.x - p.x, u.pos.z - p.z); if (!u.dead && !u.hidden && d < r) all.push({ u, d }); } const b = this.k.chief; if (b && !b.dead && !b.hidden && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < r + 3) all.push({ u: b, d: 0 }); if (!all.length) return null; all.sort((a, c) => a.d - c.d); return all[i % all.length].u; }

  private skyward() {
    const { k } = this, g = k.g, p = k.hero.pos; k.hero.tip(k.p, 0); const x = k.p.x, y = k.p.y + 0.6, z = k.p.z; this.dart(3, x, y, z, 0, 40, 0, 0.55, 0, 0, 2.2); g.sfx('fx:dawn_sky', 1); g.shake(0.24); k.v.star(x, y, z, 1.6, 0.26, this.P, 9); k.v.wave(p.x, p.y, p.z, 0.3, 2.6, 0.9, 0.36, this.P); k.v.beam(x, y, z, x, y + 15, z, 0.75, 0.32, this.P); this.skyX = x; this.skyY = y + 11; this.skyZ = z; k.after(0.5, () => { this.sky = 1.3; });
    k.after(0.82, () => { const n = 9; for (let i = 0; i < n; i++) k.after(0.01 + i * 0.075, () => this.fall(i)); });
  }
  /** One arrow of the rain: marked in gold, then it is there. */
  private fall(i: number) {
    const { k } = this, p = k.hero.pos, u = this.near(i, 10); let x: number, z: number, y = p.y; if (u) { const s = u.pos, e = i ? 0.45 : 0; x = s.x + rnd(e, -e); z = s.z + rnd(e, -e); } else { const a = rnd(TAU), r = rnd(5.5, 2); x = p.x + Math.sin(a) * r; z = p.z + Math.cos(a) * r; } const f = k.floor(x, z); if (f === f) y = f; const T = 0.32, h = 13;
    k.fx.mark('circle', x, y, z, 0, 0.95, 0, T, MARK); const q = this.dart(4, x + 1.6, y + h, z - 0.8, -1.6 / T, -h / T, 0.8 / T, T, MUL.rain, 1.15, 1.8); q.ty = y;
  }
  private land(q: Dart) {
    const { k } = this, g = k.g, y = q.ty, n = k.hit(q.x, y, q.z, 0, 1.15, -1, q.dmg, 3, null, undefined, 0.1, false, 0.1, true); k.beasts(q.x, y, q.z, 1.15, q.dmg); g.shake(n ? 0.1 : 0.06); g.sfx('fx:dawn_land', 0.55, q.x, q.z);
    k.v.pillar(q.x, y, q.z, 0.42, 3.6, 0.3, this.P); k.v.wave(q.x, y, q.z, 0.2, 1.5, 0.55, 0.28, this.P); k.v.star(q.x, y + 0.3, q.z, 0.9, 0.18, this.P, 6); this.rise.add(this.stuck, q.x, y - 0.25, q.z, rnd(TAU), 0.12, 1.25, 1.1, 0, 0.55); for (let i = 0; i < 5; i++) { const a = rnd(TAU); k.spark(q.x, y + 0.2, q.z, Math.sin(a) * 3, rnd(4, 1), Math.cos(a) * 3, GOLD[i % 4], 0.5, 0.1, 9); }
  }
  protected drop() { this.halo.visible = this.halo2.visible = false; this.pull = 0; }

  private fly(q: Dart, dt: number) {
    const { k } = this, g = k.g; q.t += dt; q.life -= dt; q.beast -= dt;
    if (q.kind === 2) { if (q.to && (q.to.dead || q.to.hidden)) q.to = this.near(0, 12); if (q.to && q.t > 0.14) { const s = q.to.pos, dx = s.x - q.x, dz = s.z - q.z, dy = q.to.pos.y + 0.8 - q.y, d = Math.hypot(dx, dy, dz) || 1, turn = Math.min(1, dt * (5 + q.t * 16)), sp = 17 + q.t * 10; q.vx += ((dx / d) * sp - q.vx) * turn; q.vy += ((dy / d) * sp - q.vy) * turn; q.vz += ((dz / d) * sp - q.vz) * turn; } else if (!q.to) q.vy += (0 - q.vy) * Math.min(1, dt * 4); }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const l = Math.hypot(q.vx, q.vz) || 1;
    if (q.kind === 4) { if (q.life <= 0) { q.on = false; q.x = q.ox - 1.6; q.z = q.oz + 0.8; this.land(q); } return; } if (q.kind === 3) { if (q.life <= 0) q.on = false; return; }
    const n = k.hit(q.x, q.y - 0.7, q.z, Math.atan2(q.vx / l, q.vz / l), q.r, -1, q.dmg, q.kind === 1 ? 11 : 4, null, q.skip, q.kind === 1 ? 0.4 : 0, q.kind === 1, 0.1, true); if (n) { g.hitStop(q.kind === 1 ? 0.08 : 0.03); g.sfx('arrow', 0.5, q.x, q.z); k.v.star(q.x, q.y, q.z, q.kind === 1 ? 1.9 : 0.9, 0.2, this.P, 7); if (q.kind === 1) g.shake(0.2); if (q.kind === 2) { this.puff(q); return; } }
    else if (q.beast <= 0 && k.beasts(q.x, q.y - 0.7, q.z, q.r + 0.1, q.dmg)) q.beast = 0.25;
    if (q.kind === 1) for (let i = 0; i < 2; i++) { const a = rnd(TAU); k.spark(q.x, q.y, q.z, Math.sin(a) * 2.4, rnd(2.4, -1), Math.cos(a) * 2.4, GOLD[Math.floor(rnd(3.99))], 0.6, 0.13, 3); } else if (Math.random() < 0.6) k.spark(q.x - q.vx * 0.02, q.y, q.z - q.vz * 0.02, rnd(0.6, -0.6), rnd(0.8, -0.2), rnd(0.6, -0.6), GOLD[Math.floor(rnd(3.99))], 0.4, 0.08);
    if (q.life <= 0 || (k.solid(q.x, q.y, q.z) && q.t > 0.03)) this.puff(q);
  }
  private puff(q: Dart) { const { k } = this; q.on = false; if (q.kind < 2) { const l = Math.min(1, 6 / (Math.hypot(q.x - q.ox, q.y - q.oy, q.z - q.oz) || 1)); k.v.beam(q.x - (q.x - q.ox) * l, q.y - (q.y - q.oy) * l, q.z - (q.z - q.oz) * l, q.x, q.y, q.z, 0.16 * q.size, 0.12, this.P); } k.v.star(q.x, q.y, q.z, 0.5 + q.size * 0.35, 0.2, this.P, 6); }

  ground(dt: number, held: boolean) {
    const { k } = this, h = k.hero; this.rise.update(dt); this.arrow.begin(); this.tail.begin();
    for (const q of this.darts) { if (!q.on) continue; this.fly(q, dt); if (!q.on) continue; const l = Math.hypot(q.vx, q.vz), yaw = Math.atan2(q.vx, q.vz), pitch = -Math.atan2(q.vy, l), sp = Math.hypot(l, q.vy) || 1, len = Math.min(q.t * sp, q.kind === 2 ? 1.6 : 2 + q.size * 1.3), s = Math.min(q.size, 0.45 + Math.hypot(q.x - q.ox, q.y - q.oy, q.z - q.oz) / 1.6), w = 0.09 * s; this.arrow.put(q.x, q.y, q.z, yaw, pitch, q.kind === 1 ? q.t * 14 : 0, s); if (len > 0.3) { const b = 1.05 * s / sp; this.tail.put(q.x - q.vx * b, q.y - q.vy * b, q.z - q.vz * b, yaw, pitch, 0, w, w, len); } }
    if (this.on && this.pull > 0.05) { h.tip(k.p, 0); const sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), s = (this.great ? 0.8 + this.pull * 0.9 : 0.85) * smooth(this.pull * 3), o = 0.85 - this.pull * 0.35 + (this.great ? 0.5 : 0); this.arrow.put(k.p.x + sx * o, k.p.y, k.p.z + sz * o, h.yaw, 0, 0, s); }
    this.arrow.end(); this.tail.end();
    // the sun that opens over the field while the rain falls
    if (this.sky > 0) { this.sky -= dt; const m = this.halo2, a = Math.min(1, (1.3 - this.sky) * 5) * smooth(this.sky * 4); if (!this.on || this.t > 0.9 || !this.great) { m.visible = this.sky > 0 && a > 0.02; m.position.set(this.skyX, this.skyY - 4.2, this.skyZ); m.rotation.set(Math.PI / 2, 0, this.sky * 2.5); m.scale.setScalar(1.8 * a + 0.01); } }
    if (!held) return; if ((this.emit -= dt) > 0 || !h.root.visible || h.swimming) return; this.emit = 0.14; h.tip(k.p, rnd(0.7, -0.7)); k.spark(k.p.x, k.p.y, k.p.z, rnd(0.4, -0.4), rnd(0.9, 0.3), rnd(0.4, -0.4), Math.random() < 0.5 ? '#fff2b8' : '#ffd36b', 0.7, 0.07);
  }
}
