// Skyreach, the staff that grows. Long Thrust, Whirl, Sky Crush; and wherever it passes, winter comes out of the ground.
import * as THREE from 'three';
import { Arm, Rise, Swarm, TAU, clamp, fast, rnd, smooth, wrap, type Kit } from './extreme-core';
import { itemMat, type Box } from './actors';
import { partGeo } from './extreme-parts';

const SPIKE: Box[] = [[-0.5, 0, -0.5, 1, 0.26, 1, '#26588a'], [-0.4, 0.22, -0.4, 0.8, 0.26, 0.8, '#58b0e0'], [-0.27, 0.46, -0.3, 0.56, 0.24, 0.56, '*#6cc4ee'], [-0.16, 0.68, -0.17, 0.34, 0.2, 0.34, '*#b4ecff'], [-0.07, 0.86, -0.08, 0.16, 0.16, 0.16, '*#ffffff'], [0.3, 0.1, 0.12, 0.3, 0.34, 0.3, '#3f86bc'], [0.38, 0.4, 0.2, 0.15, 0.18, 0.15, '*#b4ecff']];
/** the glacier that stays where the sky fell */
const SPIRE: Box[] = [[-0.5, 0, -0.5, 1, 0.16, 1, '#1b426c'], [-0.36, 0.1, -0.36, 0.74, 0.3, 0.72, '#26588a'], [-0.27, 0.36, -0.27, 0.54, 0.24, 0.54, '#3f8cc4'], [-0.2, 0.56, -0.2, 0.4, 0.2, 0.4, '*#58b0e0'], [-0.13, 0.73, -0.13, 0.26, 0.15, 0.26, '*#8fdcf8'], [-0.06, 0.86, -0.06, 0.12, 0.14, 0.12, '*#ffffff'], [-0.3, 0.14, 0.34, 0.22, 0.34, 0.2, '#58b0e0'], [-0.25, 0.46, 0.38, 0.12, 0.14, 0.12, '*#d8f8ff'], [0.3, 0.08, -0.12, 0.26, 0.42, 0.26, '#3f8cc4'], [0.37, 0.48, -0.06, 0.14, 0.14, 0.14, '*#d8f8ff'], [-0.52, 0.06, -0.3, 0.24, 0.28, 0.24, '#58b0e0'], [-0.46, 0.32, -0.24, 0.12, 0.12, 0.12, '*#ffffff'], [-0.05, 0.2, 0.352, 0.1, 0.3, 0.03, '*#d8f8ff'], [0.12, 0.42, 0.262, 0.07, 0.2, 0.03, '*#ffffff']];
const ICE = ['#c8f4ff', '#6cc8f6', '#ffffff', '#26588a'], CLAW = 0.5;

/** x weapon damage, see heatstrike */ const MUL = { thrust: 1.85, whirl: 1.42, crush: 4 };

/** The staff while it is longer than any hand could hold. */
class Staff {
  readonly root = new THREE.Group(); private shaft: THREE.Mesh; private a: THREE.Mesh; private b: THREE.Mesh;
  constructor(scene: THREE.Scene) { const c = partGeo('skyreach_claw'); this.shaft = new THREE.Mesh(partGeo('skyreach_shaft'), itemMat); this.a = new THREE.Mesh(c, itemMat); this.b = new THREE.Mesh(c, itemMat); this.b.rotation.y = Math.PI; for (const m of [this.shaft, this.a, this.b]) { m.castShadow = true; m.frustumCulled = false; this.root.add(m); } this.root.rotation.order = 'YXZ'; this.root.visible = false; scene.add(this.root); }
  /** from..to along its own direction, seen from the hand; pitch > 0 looks up */
  set(x: number, y: number, z: number, yaw: number, pitch: number, from: number, to: number, thick: number) { this.root.visible = true; this.root.position.set(x, y, z); this.root.rotation.set(-pitch, yaw, 0); const c = thick * 1.15; this.shaft.position.z = from; this.shaft.scale.set(thick, thick, Math.max(0.1, to - from)); this.a.position.z = to; this.b.position.z = from; this.a.scale.setScalar(c); this.b.scale.setScalar(c); }
  hide() { this.root.visible = false; }
}

export class Skyreach extends Arm {
  private staff: Staff; private spike: Swarm; private spire: Swarm; private rise: Rise; private move: 'thrust' | 'whirl' | 'crush' = 'thrust'; private skip = new Set<object>(); private next = 0; private far = 8; private spun = 0; private aimX = 0; private aimZ = 0; private D = 5; private emit = 0;
  constructor(k: Kit) { super(k, 'skyreach'); const s = k.g.scene; this.staff = new Staff(s); this.spike = new Swarm(s, SPIKE, 80); this.spire = new Swarm(s, SPIRE, 4); this.rise = new Rise([this.spike, this.spire], 100); }

  protected begin() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos; this.move = (['thrust', 'whirl', 'crush'] as const)[this.n % 3]; this.n++; this.skip.clear(); this.next = 0; this.spun = 0; const m = this.move;
    if (m === 'thrust') { k.assist(9, 0.8); this.dur = 0.46; this.slowMul = 0.4; h.play('skThrust', this.dur / k.haste); g.sfx('fx:sky_thrust', 0.9); this.far = 8; const sx = Math.sin(h.yaw), sz = Math.cos(h.yaw); for (let d = 0.8; d < 8; d += 0.5) if (k.solid(p.x + sx * d, h.visY + 0.95, p.z + sz * d)) { this.far = Math.max(1.6, d); break; } }
    else if (m === 'whirl') { k.assist(5.5); this.dur = 0.74; this.slowMul = 0.9; h.play('skWhirl', this.dur / k.haste); g.sfx('fx:sky_whirl', 0.9); }
    else { // the nearest foe ahead, up to 7 blocks away
      const e = g.enemies.nearest(p.x, p.z, 8.5); this.D = 5.5; const own = h.steer !== null; if (own) h.yaw = h.steer!; if (e) { const a = Math.atan2(e.x - p.x, e.z - p.z), d = Math.hypot(e.x - p.x, e.z - p.z); if (Math.abs(wrap(a - h.yaw)) < (own ? 0.35 : 1.3) || (!own && d < 2)) { h.yaw = a; this.D = clamp(d, 2.6, 7); } }
      this.dur = 1; this.slowMul = 0.25; this.aimX = p.x + Math.sin(h.yaw) * this.D; this.aimZ = p.z + Math.cos(h.yaw) * this.D; h.play('skCrush', this.dur / k.haste); g.sfx('fx:sky_thrust', 0.6);
    }
    h.hideHeld = true; this.pose();
  }
  protected run() {
    const { k } = this, h = k.hero, m = this.move; this.pose(); if (m === 'thrust') this.thrust(); else if (m === 'whirl') this.whirl(); else this.crush(); if (this.t > this.dur - 0.05) { this.staff.hide(); h.hideHeld = false; }
  }
  /** Where the staff is at this instant. */
  private pose() {
    const h = this.k.hero, p = h.pos, y = h.visY + 0.88, u = this.t / this.dur, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw);
    if (this.move === 'thrust') { const to = this.reach(), back = 1.1 - 0.3 * smooth(u * 3); this.staff.set(p.x + sx * 0.25 - sz * 0.18, y, p.z + sz * 0.25 + sx * 0.18, h.yaw, 0, -back + (u < 0.28 ? -0.5 * smooth(u * 4) : 0), to, 1.35 + 1.15 * smooth((u - 0.24) * 9) * (1 - smooth((u - 0.7) * 4))); }
    else if (this.move === 'whirl') { const L = 1.3 + 3.2 * fast(u * 5) * (1 - smooth((u - 0.86) * 7.5)), a = this.angle(); this.staff.set(p.x, y + 0.12, p.z, a, -0.03, -1.5, Math.max(1.1, L - CLAW), 2.1); }
    else { const up = fast((u - 0.1) / 0.42), full = Math.hypot(this.D, 0.9) - CLAW, L = 1.2 + (Math.max(5.8, full) - 1.2) * up, fall = clamp((u - 0.54) / 0.12) ** 2.4, down = -Math.atan2(0.75, this.D), pitch = Math.PI / 2 + (down - Math.PI / 2) * fall, end = 1 - smooth((u - 0.82) / 0.13); this.staff.set(p.x + sx * 0.2, y + 0.2 * (1 - fall), p.z + sz * 0.2, h.yaw, u < 0.1 ? 1.2 * smooth(u * 10) : pitch, -0.7, 1.2 + ((u < 0.66 ? L + (full - L) * fall : full) - 1.2) * end, 1.3 + 1.9 * up * end); }
  }
  private reach() { const u = this.t / this.dur, out = fast((u - 0.27) / 0.16); return 1 + (this.far - CLAW - 1) * out * (1 - smooth((u - 0.66) / 0.3)); }
  private angle() { return this.yaw + TAU * 2 * smooth((this.t / this.dur - 0.12) / 0.74) - 0.5; }
  private ice(x: number, z: number, y: number, yaw: number, lean: number, w: number, high: number, late: number, hold: number) { const f = this.k.floor(x, z, y); if (f === f) this.rise.add(this.spike, x, f, z, yaw, lean, w, high, late, hold); }

  private thrust() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), y = h.visY + 0.88, u = this.t / this.dur;
    if (this.at(this.dur * 0.27)) { k.v.lance(p.x, y, p.z, h.yaw, 0.6, this.far + 0.3, 1.35, 0.34, this.P); k.v.wave(p.x + sx * 0.9, y - 0.7, p.z + sz * 0.9, 0.2, 1.7, 0.7, 0.26, this.P); g.shake(0.12); }
    if (u < 0.27 || u > 0.68) return; const to = this.reach() + CLAW, far = to / 8, n = k.hit(p.x, p.y, p.z, h.yaw, to, 0.99995, k.power() * MUL.thrust * (1 + 0.35 * clamp(far)), 5, 'frost', this.skip, 0.12, false, 0.55); if (n) { g.hitStop(0.045); g.shake(0.12); }
    while (this.next + 1.1 < to && this.next < 7) { const d = (this.next += 0.62) + 0.5, X = p.x + sx * d, Z = p.z + sz * d, i = Math.round(d / 0.62), s = i % 2 ? 1 : -1, o = rnd(0.62, 0.4); this.ice(X + sz * o * s, Z - sx * o * s, p.y, h.yaw - (Math.PI / 2) * s + rnd(0.4, -0.4), -rnd(0.5, 0.2), rnd(0.42, 0.3), rnd(1.0, 0.6) + d * 0.09, 0.03, 0.75 + d * 0.03); this.ice(X - sz * (o + 0.25) * s, Z + sx * (o + 0.25) * s, p.y, rnd(6), -0.35, 0.24, rnd(0.6, 0.35), 0.07, 0.6); if (i % 4 === 1) { const f = k.floor(X, Z); if (f === f) k.v.decal('frost', X, f, Z, 1.3, 1.5, this.P); } if (i % 3 === 0) k.beasts(X, p.y, Z, 0.9, k.power() * MUL.thrust); }
    if (this.at(this.dur * 0.43)) { const X = p.x + sx * this.far, Z = p.z + sz * this.far; k.v.star(X, y, Z, 1.5, 0.26, this.P, 8); k.v.debris(X, y - 0.2, Z, 12, 5, ICE, 0.17); k.v.wave(X, y - 0.9, Z, 0.2, 1.8, 0.8, 0.3, this.P); g.sfx('fx:sky_ice', 0.7, X, Z); }
  }

  private whirl() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, y = h.visY + 0.95, a = this.angle(), run = smooth((this.t / this.dur - 0.12) / 0.74) * 2, turn = Math.floor(run); if (this.t < this.dur * 0.12 || run >= 2) return;
    if (this.at(this.dur * 0.14)) { k.v.arc(p.x, y, p.z, a + 2.4, TAU * 0.96, 2.6, 4.75, 1, 0.52, this.P, 0.04, 0.5); k.v.arc(p.x, y - 0.25, p.z, a + 1.2, TAU * 0.8, 1.2, 2.5, 1, 0.46, [this.P[0], this.P[0], this.P[1], this.P[2], this.P[3]], -0.06, 0.3); g.shake(0.15); }
    if (this.at(this.dur * 0.42)) { k.v.arc(p.x, y + 0.1, p.z, a + 2.4, TAU * 0.96, 2.4, 4.85, 1, 0.42, this.P, -0.05, 0.6); k.v.wave(p.x, p.y, p.z, 2.2, 5, 0.9, 0.4, this.P); g.sfx('fx:sky_whirl', 0.6); }
    if (this.spun !== turn + 1) { this.spun = turn + 1; this.skip.clear(); k.beasts(p.x, p.y, p.z, 4.4, k.power() * MUL.whirl); }
    const n = k.hit(p.x, p.y, p.z, a - 0.2, 4.5, 0.8, k.power() * MUL.whirl, turn ? 9 : 3, 'frost', this.skip, 0.1, turn > 0); if (n) { g.hitStop(0.035); g.shake(0.1); }
    while (this.next < run * 16) { const i = this.next++, b = this.yaw - 0.5 + (i / 16) * TAU; if (i >= 16 && i % 2) { const X = p.x + Math.sin(b) * 4, Z = p.z + Math.cos(b) * 4, f = k.floor(X, Z); if (f === f) k.v.decal('frost', X, f, Z, 1.25, 2.2, this.P); } if (i < 16) { if (i % 2) this.ice(p.x + Math.sin(b) * 3, p.z + Math.cos(b) * 3, p.y, b, 0.3, 0.26, rnd(0.55, 0.35), 0, 0.9); } else this.ice(p.x + Math.sin(b) * 4.25, p.z + Math.cos(b) * 4.25, p.y, b, 0.5, rnd(0.62, 0.45), rnd(1.6, 1), 0, 1.3); if (i % 2) k.spark(p.x + Math.sin(b) * 4.3, y, p.z + Math.cos(b) * 4.3, Math.cos(b) * 3, 1, -Math.sin(b) * 3, i % 4 > 1 ? '#ffffff' : '#b4ecff', 0.6, 0.1, 4); }
  }

  private crush() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, X = this.aimX, Z = this.aimZ, u = this.t / this.dur, y = h.visY, L = Math.hypot(this.D, 1);
    if (u < 0.52 && u > 0.1 && Math.random() < 0.7) { const q = rnd(6, 1); k.spark(p.x + rnd(0.7, -0.7), y + q, p.z + rnd(0.7, -0.7), 0, -1.5, 0, Math.random() < 0.5 ? '#ffffff' : '#b4ecff', 0.6, 0.1); }
    if (this.at(this.dur * 0.12)) { k.v.wave(p.x, y, p.z, 0.3, 1.9, 0.8, 0.34, this.P); k.v.pillar(p.x, y, p.z, 0.5, 7.5, 0.42, this.P); }
    if (this.at(this.dur * 0.36)) { const f = k.floor(X, Z); k.v.star(p.x, y + 7, p.z, 1.1, 0.24, this.P, 8); if (f === f) k.v.decal('sigil', X, f, Z, 1.9, 0.5, this.P); }
    if (this.at(this.dur * 0.565)) k.v.arc(p.x, y + 0.9, p.z, h.yaw, Math.PI, L - 2.6, L + 0.5, 1, 0.34, this.P, -Math.PI / 2, 0.7);
    if (this.at(this.dur * 0.66)) {
      const f = k.floor(X, Z), Y = f === f ? f : p.y, dmg = k.power() * MUL.crush; for (const q of k.foes) if (Math.hypot(q.pos.x - X, q.pos.z - Z) < 2.6 + q.r) q.frost = Math.max(q.frost, 1.6); // one blow is enough to freeze
      const n = k.hit(X, Y, Z, h.yaw, 2.6, -1, dmg, 6, 'frost', undefined, 0.5, true); k.beasts(X, Y, Z, 2.6, dmg); g.hitStop(n ? 0.12 : 0.05); g.shake(0.6); g.sfx('fx:sky_crush', 1.1, X, Z);
      k.v.blast(X, Y + 0.4, Z, 1.9, 0.34, this.P, 0.2, 0.7); k.v.wave(X, Y, Z, 0.5, 3.6, 1.4, 0.42, this.P); k.after(0.08, () => k.v.wave(X, Y, Z, 0.3, 2.5, 0.8, 0.4, this.P)); k.v.decal('crack', X, Y, Z, 3.4, 2.4, this.P); k.v.decal('frost', X, Y, Z, 3, 3.4, this.P); k.v.debris(X, Y + 0.3, Z, 28, 8, ICE, 0.24, 0, 1.2);
      this.rise.add(this.spire, X + Math.sin(h.yaw) * 0.5, Y, Z + Math.cos(h.yaw) * 0.5, h.yaw, 0, 2.1, 4.2, 0.05, 1.5); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + rnd(0.2), r = i % 2 ? 2.2 : 1.55; this.ice(X + Math.sin(a) * r, Z + Math.cos(a) * r, Y, a, rnd(0.65, 0.35), rnd(0.6, 0.4), rnd(1.7, 1) * (i % 2 ? 0.75 : 1), 0.04 + r * 0.03, 1.2 + rnd(0.4)); } k.after(1.55, () => { k.v.debris(X, Y + 1.4, Z, 14, 3.5, ICE, 0.2); g.sfx('fx:sky_ice', 0.35, X, Z); });
    }
  }
  protected drop() { this.staff.hide(); }

  ground(dt: number, held: boolean) {
    this.rise.update(dt); if (!held || this.on) return; const { k } = this, h = k.hero; if ((this.emit -= dt) > 0 || !h.root.visible || h.swimming) return; this.emit = 0.16; h.tip(k.p, rnd(1.5, 0.7)); k.spark(k.p.x, k.p.y, k.p.z, rnd(0.4, -0.4), -0.5, rnd(0.4, -0.4), Math.random() < 0.5 ? '#ffffff' : '#a6e8ff', 0.8, 0.07);
  }
}
