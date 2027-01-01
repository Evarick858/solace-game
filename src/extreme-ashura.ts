// Ashura, twin daggers on chains. Right half circle, left half circle, Fury; and when Wrath is full, the one who looks out of the blades steps out: ASHURA MODE.
import * as THREE from 'three';
import { Arm, Swarm, TAU, clamp, fast, rnd, smooth, type Kit } from './extreme-core';
import { bodyMat, boxGeo, itemMat, type Box, type Unit } from './actors';
import { heldModel } from './weapon-models';
import { partGeo } from './extreme-parts';

/** a blade of nothing but anger, along +z, one block long */
const GHOST: Box[] = [[-0.05, -0.05, -0.34, 0.1, 0.1, 0.3, '#6e0a18'], [-0.2, -0.05, -0.06, 0.4, 0.1, 0.1, '*#d6222c'], [-0.13, -0.035, 0.04, 0.26, 0.07, 0.34, '*#d6222c'], [-0.1, -0.04, 0.36, 0.24, 0.08, 0.24, '*#f0482e'], [-0.02, -0.035, 0.58, 0.18, 0.07, 0.16, '*#ff7a4a'], [0.06, -0.03, 0.72, 0.1, 0.06, 0.12, '*#ffd0a0'], [-0.03, -0.05, 0.08, 0.06, 0.1, 0.46, '*#fff0d8'], [-0.2, -0.03, 0.12, 0.08, 0.06, 0.1, '*#ff7a4a']];
const R0 = '#3a060e', R1 = '#6e0a18', R2 = '#a81424', R3 = '*#e8303a', HOT = '*#ff7a4a', EYE = '*#fff0a8';
const m2 = (x: number, y: number, z: number, w: number, h: number, d: number, c: string): Box[] => [[x, y, z, w, h, d, c], [-x - w, y, z, w, h, d, c]];
/** the demon: 0 is where its body ends in smoke, it looks along +z */
const TORSO: Box[] = [[-0.14, -0.1, -0.12, 0.28, 0.4, 0.24, R0], [-0.26, 0.24, -0.18, 0.52, 0.36, 0.36, R0], [-0.4, 0.55, -0.24, 0.8, 0.36, 0.48, R1], [-0.62, 0.86, -0.3, 1.24, 0.5, 0.56, R1], [-0.78, 1.18, -0.28, 1.56, 0.32, 0.5, R2], [-0.3, 1.42, -0.2, 0.6, 0.16, 0.4, R1], ...m2(0.1, 0.94, 0.25, 0.4, 0.26, 0.06, R2), ...m2(0.08, 0.66, 0.23, 0.24, 0.1, 0.04, R3), ...m2(0.08, 0.48, 0.17, 0.18, 0.08, 0.04, R3), [-0.05, 0.4, 0.24, 0.1, 0.74, 0.08, HOT], ...m2(0.66, 1.42, -0.16, 0.18, 0.26, 0.2, R0), ...m2(0.74, 1.64, -0.12, 0.1, 0.2, 0.12, R3)];
const HEAD: Box[] = [[-0.36, 0.0, -0.3, 0.72, 0.62, 0.62, '#c41f30'], [-0.42, 0.34, -0.26, 0.84, 0.22, 0.56, '#d6323a'], [-0.3, -0.16, -0.12, 0.6, 0.2, 0.46, R0], [-0.24, 0.0, 0.3, 0.48, 0.14, 0.05, HOT], ...m2(0.13, -0.08, 0.32, 0.08, 0.22, 0.06, '#fff0d8'), ...m2(0.02, 0.02, 0.33, 0.06, 0.1, 0.05, '#fff0d8'), ...m2(0.09, 0.26, 0.3, 0.2, 0.1, 0.06, EYE), ...m2(0.24, 0.32, 0.3, 0.1, 0.1, 0.06, EYE), ...m2(0.04, 0.38, 0.31, 0.18, 0.08, 0.07, R0), ...m2(0.18, 0.44, 0.31, 0.2, 0.08, 0.07, R0), [-0.06, 0.46, 0.31, 0.12, 0.12, 0.05, R3],
  ...m2(0.36, 0.42, -0.1, 0.26, 0.24, 0.24, '#8a1018'), ...m2(0.54, 0.5, -0.08, 0.26, 0.32, 0.22, '*#e8b080'), ...m2(0.66, 0.76, -0.05, 0.2, 0.34, 0.18, '*#ffd8a8'), ...m2(0.62, 1.06, -0.02, 0.14, 0.26, 0.12, '*#ffd0a0'), ...m2(0.52, 1.28, 0, 0.12, 0.18, 0.1, EYE), [-0.1, 0.6, -0.24, 0.2, 0.3, 0.3, R3], ...m2(0.12, 0.6, -0.22, 0.12, 0.2, 0.24, R2), [-0.05, 0.88, -0.2, 0.1, 0.18, 0.18, HOT]];
const LIMB: Box[] = [[-0.15, -0.16, -0.14, 0.62, 0.3, 0.28, R1], [0.4, -0.13, -0.12, 0.2, 0.26, 0.24, R3], [0.52, -0.12, -0.12, 0.6, 0.24, 0.24, R2], [1.06, -0.16, -0.15, 0.24, 0.32, 0.3, R0], [0.7, -0.14, -0.13, 0.1, 0.28, 0.26, HOT]];
const RED = ['#ff7a4a', '#d6222c', '#ffd0a0', '#6e0a18'], RINGS = [[1.45, 5, 8.2, 1.45], [2.65, 8, -6.2, 1.05], [3.9, 11, 5, 0.7]] as const; // radius, blades, speed, height

/** x weapon damage, see heatstrike */ const MUL = { swing: 1.65, slam: 1.42, shock: 1.45, storm: 0.44, burst: 4.2 };

class Demon {
  readonly root = new THREE.Group(); readonly mat = bodyMat(); private head: THREE.Mesh; private arms: THREE.Group[] = [];
  constructor(scene: THREE.Scene) {
    const add = (b: Box[], to: THREE.Object3D) => { const m = new THREE.Mesh(boxGeo(b), this.mat); m.frustumCulled = false; to.add(m); return m; }; add(TORSO, this.root); this.head = add(HEAD, this.root); this.head.position.set(0, 1.62, 0.06); const limb = boxGeo(LIMB), blade = boxGeo(GHOST);
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(), s = i % 2 ? 1 : -1, a = new THREE.Mesh(limb, this.mat), b = new THREE.Mesh(blade, this.mat); a.frustumCulled = b.frustumCulled = false; b.position.set(1.2, 0, 0); b.rotation.set(-Math.PI / 2 + 0.3, 0, 0); b.scale.setScalar(1.7); g.add(a, b); g.rotation.order = 'ZYX'; g.userData.s = s; g.position.set(0.62 * s, 1.28 - Math.floor(i / 2) * 0.24, -0.06 - Math.floor(i / 2) * 0.08); this.root.add(g); this.arms.push(g); }
    this.root.visible = false; scene.add(this.root);
  }
  /** k: 0 hidden .. 1 whole; up: raised for the last blow */
  pose(x: number, y: number, z: number, yaw: number, k: number, t: number, up: number) { const r = this.root; r.visible = k > 0.02; if (!r.visible) return; r.position.set(x, y + 0.95 + Math.sin(t * 5) * 0.08 + k * 0.45, z); r.rotation.y = yaw + Math.sin(t * 2.3) * 0.08; r.scale.setScalar((0.7 + 0.3 * k) * 1.42); this.mat.u.uFade.value = k > 0.97 ? 1 : k * 0.94; this.head.rotation.set(0.12 + Math.sin(t * 9) * 0.06, Math.sin(t * 3.1) * 0.16, 0);
    this.arms.forEach((a, i) => { const s = a.userData.s as number, j = i >> 1, w = Math.sin(t * 8.5 + i * 1.9), rest = [0.85, 0.2, -0.42][j] + w * 0.32, lift = [1.25, 0.95, 0.6][j], q = rest + (lift - rest) * up; a.rotation.set(0, s > 0 ? -0.35 + w * 0.3 : Math.PI + 0.35 - w * 0.3, s > 0 ? q : -q); }); }
}

export class Ashura extends Arm {
  private wrath = 0; private cold = 0; private move: 'right' | 'left' | 'fury' | 'mode' = 'right'; private skip = new Set<object>(); private blades: THREE.Mesh[] = []; private links: Swarm; private ghosts: Swarm; private demon: Demon; private slams = 0; private tick = 0; private spin = 0; private open = 0; private soul = 0; private emit = 0; private swirl = 0; private bar = { k: 0, color: '#d6222c', name: 'Wrath', full: false };
  constructor(k: Kit) {
    super(k, 'ashura'); const s = k.g.scene, src = heldModel({ id: 'ashura', n: 1 }) as THREE.Mesh; for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(src.geometry, itemMat); m.castShadow = true; m.frustumCulled = false; m.rotation.order = 'YXZ'; m.visible = false; m.scale.setScalar(src.scale.x * 1.75); s.add(m); this.blades.push(m); }
    this.links = new Swarm(s, partGeo('ashura_link'), 64); this.ghosts = new Swarm(s, GHOST, 34, undefined, false); this.demon = new Demon(s); this.gauge = this.bar;
  }
  protected begin() {
    const { k } = this, h = k.hero, g = k.g, i = this.n % 3; this.move = i === 0 ? 'right' : i === 1 ? 'left' : this.wrath >= 1 ? 'mode' : 'fury'; this.n++; this.skip.clear(); this.slams = 0; this.tick = 0; k.assist(5.5, 1.3); const m = this.move;
    if (m === 'right' || m === 'left') { this.dur = 0.29; this.slowMul = 1.1; h.play(m === 'right' ? 'asRight' : 'asLeft', this.dur / k.haste); g.sfx('fx:ashura_chain', 0.85); if (m === 'right') h.hideHeld = true; else h.hideOff = true; const e = g.enemies.nearest(h.pos.x, h.pos.z, 5); if (e && Math.hypot(e.x - h.pos.x, e.z - h.pos.z) > 2) { h.push.x += Math.sin(h.yaw) * 4; h.push.z += Math.cos(h.yaw) * 4; } }
    else if (m === 'fury') { this.dur = 0.9; this.slowMul = 0.8; h.play('asFury', this.dur / k.haste); h.hideHeld = h.hideOff = true; g.sfx('fx:ashura_chain', 1); }
    else { this.dur = 3; this.slowMul = 0.9; this.guard = 0.5; this.open = 0; this.spin = 0; h.play('asMode', this.dur / k.haste); const p = h.pos; k.fx.word('ASHURA', p.x, p.y + 2.6, p.z, '#ff5a3a', 1.5); g.sfx('fx:ashura_mode', 1.1); k.v.decal('sigil', p.x, p.y, p.z, 4.2, 1.1, this.P); }
  }
  protected run(dt: number) { if (this.move === 'mode') this.mode(dt); else if (this.move === 'fury') this.fury(); else this.swing(this.move === 'right' ? 1 : -1); }

  /** a dagger at the end of its chain, from hand 0 (right) or 1 (left); the chain bends by `bend` blocks to the side */
  private throw(i: number, x: number, y: number, z: number, yaw: number, pitch: number, bend: number, sag: number, size = 1) {
    const { k } = this, m = this.blades[i], a = i ? k.hero.tipL(k.q, 0) : k.hero.tip(k.p, 0), dx = x - a.x, dy = y - a.y, dz = z - a.z, D = Math.hypot(dx, dy, dz) || 0.01, n = Math.min(30, Math.ceil(D / 0.2)), nx = dz / D, nz = -dx / D; m.visible = true; m.position.set(x, y, z); m.rotation.set(-pitch, yaw, 0); m.scale.setScalar(2.1 * size); let ox = a.x, oy = a.y, oz = a.z;
    for (let j = 1; j <= n; j++) { const u = j / n, b = u * (1 - u) * 4, X = a.x + dx * u + nx * bend * b, Y = a.y + dy * u - sag * b + Math.sin(u * 14 + this.t * 40) * 0.05 * b, Z = a.z + dz * u + nz * bend * b, l = Math.hypot(X - ox, Z - oz); this.links.put((X + ox) / 2, (Y + oy) / 2, (Z + oz) / 2, Math.atan2(X - ox, Z - oz), -Math.atan2(Y - oy, l), j % 2 ? Math.PI / 2 : 0, 1.9, 1.9, 1.55); ox = X; oy = Y; oz = Z; }
  }
  private wrathUp(n: number, by: number) { if (!n) return; const was = this.wrath; this.wrath = Math.min(1, was + by); this.cold = 4; if (this.wrath >= 1 && was < 1) { const p = this.k.hero.pos; this.k.fx.word('WRATH!', p.x, p.y + 2.3, p.z, '#ff5a3a', 1.2); this.k.g.sfx('fx:ashura_ready', 0.9); this.k.v.wave(p.x, p.y, p.z, 0.4, 2.2, 1, 0.35, this.P); } }

  private swing(s: number) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, u = this.t / this.dur, w = smooth((u - 0.06) / 0.62), a = h.yaw - s * (3.3 - 4.0 * w), out = fast(u * 5) * (1 - smooth((u - 0.74) / 0.24)), r = 0.7 + 2.5 * out, y = h.visY + 1.45 - 0.75 * w, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
    this.links.begin(); this.throw(s > 0 ? 0 : 1, x, y, z, a + s * 0.95, -0.1, -s * 0.55 * out, 0.12); this.links.end();
    if (this.at(this.dur * 0.1)) { k.v.arc(p.x, h.visY + 1.05, p.z, h.yaw - s * 1.25, 3.9, 1.7, 3.75, s, 0.3, this.P, 0.16 * s, 0.5); k.v.arc(p.x, h.visY + 0.8, p.z, h.yaw - s * 1.45, 3.3, 0.9, 2.3, s, 0.26, [this.P[0], this.P[0], this.P[1], this.P[2], this.P[3]], 0.22 * s, 0.3); }
    if (u > 0.08 && u < 0.76) { const before = this.skip.size, n = k.hit(p.x, p.y, p.z, a, 3.2 + 0.25, 0.86, k.power() * MUL.swing, s < 0 ? 0 : 2, null, this.skip); if (n) { g.hitStop(0.035); g.shake(0.09); if (!before) this.wrathUp(n, 0.09); if (s < 0) this.pull(1.3); } if (Math.random() < 0.6) k.spark(x, y, z, rnd(1, -1), rnd(1.5), rnd(1, -1), RED[Math.random() < 0.5 ? 0 : 1], 0.35, 0.1); }
    if (this.at(this.dur * 0.4)) { const X = p.x + Math.sin(a) * 2.2, Z = p.z + Math.cos(a) * 2.2; k.beasts(X, p.y, Z, 1.5, k.power() * MUL.swing); }
    if (u > 0.93) this.away();
  }
  /** Light foes come along when the chain comes home. */
  private pull(to: number) { const p = this.k.hero.pos; for (const o of this.skip) { const q = o as Unit; if (!q.pos || q.kbMul < 0.5 || q.dead) continue; const dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz), v = Math.min(15, Math.max(0, d - to) * 6.2); if (d > 0.1) { q.kx = (dx / d) * v; q.kz = (dz / d) * v; } } }
  private reap() { let n = 0; for (const o of this.skip) if ((o as Unit).dead) n++; if (n && this.soul <= 0) { this.soul = 2; const p = this.k.hero.pos; this.k.g.heal(n > 1 ? 2 : 1); this.k.g.sfx('soul', 0.4); for (let i = 0; i < 10; i++) { const a = rnd(TAU); this.k.spark(p.x + Math.sin(a) * 1.5, p.y + rnd(1.5), p.z + Math.cos(a) * 1.5, -Math.sin(a) * 4, 0.6, -Math.cos(a) * 4, '#ff5a6a', 0.36, 0.11); } } }

  private fury() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, y = h.visY, u = this.t / this.dur; this.links.begin();
    for (let i = 0; i < 4; i++) { // both daggers come down on opposite sides, a quarter turn further each time
      const T = 0.18 + i * 0.18, f = (u - T + 0.09) / 0.09; if (u > T + 0.09 || f < 0) continue; const A = this.yaw + i * (Math.PI / 4) + Math.PI / 2, q = clamp(f), e = q * q;
      for (let j = 0; j < 2; j++) { const a = A + j * Math.PI, r = 0.8 + 1.9 * smooth(q), Y = y + 3.1 - 2.9 * e; this.throw(j, p.x + Math.sin(a) * r, Y, p.z + Math.cos(a) * r, a, -0.3 - 1 * e, 0.2, -0.5 * (1 - e), 1.25); }
      if (this.slams === i && u >= T) {
        this.slams++; this.skip.clear(); const n = k.hit(p.x, p.y, p.z, h.yaw, 3.4, -1, k.power() * MUL.slam, 1, null, this.skip, 0.12); this.reap(); if (n) { g.hitStop(0.04); this.wrathUp(n, 0.045); } if (i % 2) k.beasts(p.x, p.y, p.z, 3.2, k.power() * MUL.slam); g.shake(0.2); g.sfx('fx:ashura_slam', 0.8);
        for (let j = 0; j < 2; j++) { const a = A + j * Math.PI, X = p.x + Math.sin(a) * 2.7, Z = p.z + Math.cos(a) * 2.7, F = k.floor(X, Z); if (F !== F) continue; k.v.arc(p.x, y + 0.6, p.z, a, 2.1, 1.9, 3.3, 1, 0.24, this.P, -Math.PI / 2, 0.5); k.v.pillar(X, F, Z, 0.42, 1.9, 0.3, this.P); k.v.decal('crack', X, F, Z, 1.25, 1.2, this.P); k.v.debris(X, F, Z, 5, 5, ['#54434a', '#2a2024', '#d6222c'], 0.17, 0.4, 1.2); }
      }
    }
    this.links.end(); if (u < 0.09 || u > 0.8) this.away();
    if (this.at(this.dur * 0.76)) { this.skip.clear(); const n = k.hit(p.x, p.y, p.z, h.yaw, 4, -1, k.power() * MUL.shock, 10, null, this.skip, 0.3, true); this.reap(); if (n) { g.hitStop(0.07); this.wrathUp(n, 0.05); } g.shake(0.36); g.sfx('fx:ashura_burst', 0.7); k.v.wave(p.x, y, p.z, 0.5, 4.6, 1.3, 0.4, this.P); k.v.arc(p.x, y + 0.5, p.z, h.yaw, TAU * 0.95, 1.6, 4, 1, 0.34, this.P, 0, 0.5); k.v.debris(p.x, y, p.z, 14, 8, ['#54434a', '#2a2024', '#d6222c'], 0.18, 0.4); k.v.smoke(p.x, y, p.z, 5, 2.4, 0.4, 0.5, ['#0c0204', '#2a060c', '#4a0c14', '#7a1620', '#c42a30'], 1); }
  }

  /** 0.35 s of breath, 2.4 s of storm, the burst. */
  private mode(dt: number) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, y = h.visY, t = this.t, going = t > 0.3 && t < 2.62; this.open += ((t < 0.2 ? 0.25 : t < 2.4 ? 1 : 0.35) - this.open) * Math.min(1, dt * (t < 2.4 ? 9 : 14)); this.spin += dt * (0.6 + this.open) * k.haste;
    this.ghosts.begin(); if (t < 2.7) for (const [R, n, v, H] of RINGS) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.spin * v, r = Math.max(0.5, R * this.open * (1 + 0.05 * Math.sin(t * 11 + i * 2))), s = Math.sign(v); this.ghosts.put(p.x + Math.sin(a) * r, y + H + Math.sin(t * 7 + i * 1.7) * 0.18, p.z + Math.cos(a) * r, a + (Math.PI / 2) * s + 0.35 * s, 0.05, s * 0.5, (1.05 + R * 0.17) * Math.min(1, t * 6)); } this.ghosts.end();
    if (going) {
      if ((this.swirl -= dt) <= 0) { this.swirl = 0.15; const R = RINGS[Math.floor(rnd(2.99))], d = Math.sign(R[2]); k.v.arc(p.x, y + R[3] - 0.1, p.z, rnd(TAU), TAU * rnd(0.8, 0.5), R[0] - 0.55, R[0] + 0.35, d, 0.3, this.P, rnd(0.08, -0.08), 0.35); if (Math.random() < 0.5) k.v.smoke(p.x, y, p.z, 1, 3.4, 0.5, 0.5, ['#0c0204', '#2a060c', '#4a0c14', '#7a1620', '#c42a30'], 2); }
      const a = rnd(TAU), r = rnd(4.6, 3.2); k.spark(p.x + Math.sin(a) * r, y + rnd(0.6), p.z + Math.cos(a) * r, -Math.sin(a) * r * 1.4 + Math.cos(a) * 5, rnd(3, 1), -Math.cos(a) * r * 1.4 - Math.sin(a) * 5, RED[Math.floor(rnd(2.99))], 0.5, 0.12);
      if ((this.tick -= dt * k.haste) <= 0) { this.tick += 0.12; this.slams++; this.skip.clear(); const n = k.hit(p.x, p.y, p.z, h.yaw, 4, -1, k.power() * MUL.storm, 0, null, this.skip, 0, false, 0.1, this.slams % 3 > 0); for (const q of k.foes) { if (q.dead || q.kbMul < 0.3) continue; const dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz); if (d > 5.6 || d < 1.5) continue; q.kx = (dx / d) * 4.5 + (dz / d) * 3; q.kz = (dz / d) * 4.5 - (dx / d) * 3; } if (n && this.slams % 4 === 0) { this.reap(); g.shake(0.1); } if (this.slams % 5 === 0) k.beasts(p.x, p.y, p.z, 3.9, k.power() * 0.6); }
    }
    if (this.at(0.32)) { k.v.wave(p.x, y, p.z, 0.4, 4.4, 1.5, 0.45, this.P); g.shake(0.4); g.flash?.(0.12); k.v.pillar(p.x, y, p.z, 1, 5.5, 0.45, this.P); }
    if (this.at(2.62)) { this.wrath = 0; this.guard = 1; this.skip.clear(); const dmg = k.power() * MUL.burst, n = k.hit(p.x, p.y, p.z, h.yaw, 5, -1, dmg, 16, null, this.skip, 0.6, true); this.reap(); k.beasts(p.x, p.y, p.z, 4.8, dmg); g.hitStop(n ? 0.12 : 0.05); g.shake(0.7); g.flash?.(0.15); g.sfx('fx:ashura_burst', 1.2); k.v.wave(p.x, y, p.z, 0.6, 6.2, 2, 0.5, this.P); k.v.blast(p.x, y + 0.7, p.z, 2.3, 0.36, this.P, 0.6, 0.7); k.v.decal('crack', p.x, y, p.z, 5, 3, this.P); k.v.debris(p.x, y + 0.4, p.z, 30, 10, ['#54434a', '#2a2024', '#d6222c'], 0.24, 0.7); for (let i = 0; i < 8; i++) k.v.lance(p.x, y + 0.7, p.z, (i / 8) * TAU, 1.2, 4.4, 0.95, 0.36, this.P); }
    const c = (g.view as unknown as { yaw?: number })?.yaw ?? h.yaw; this.demon.pose(p.x - Math.sin(c) * 1.5, y, p.z - Math.cos(c) * 1.5, c, smooth(t / 0.35) * (1 - smooth((t - 2.66) / 0.3)), t, smooth((t - 2.2) / 0.25) * (1 - smooth((t - 2.6) / 0.06)));
  }
  private away() { for (const m of this.blades) m.visible = false; this.links.begin(); this.links.end(); const h = this.k.hero; if (this.move !== 'fury' || this.t > this.dur * 0.8) h.hideHeld = h.hideOff = false; }
  protected drop() { for (const m of this.blades) m.visible = false; this.links.begin(); this.links.end(); this.ghosts.begin(); this.ghosts.end(); this.demon.root.visible = false; }

  ground(dt: number, held: boolean) {
    this.soul = Math.max(0, this.soul - dt); if (!this.on) { if (this.cold > 0) this.cold -= dt; else this.wrath = Math.max(0, this.wrath - dt * 0.1); } const b = this.bar, { k } = this, h = k.hero; b.k = this.wrath; b.full = this.wrath >= 1; b.name = b.full ? 'Ashura' : 'Wrath'; b.color = b.full ? '#ff5a3a' : this.wrath > 0.5 ? '#e8303a' : '#a81424';
    if (!held) return; const u = h.hotMat.u.uTint.value; u.set(1.6, 0.18, 0.12, clamp(this.wrath * 0.4 + (b.full ? 0.15 + Math.sin(k.g.t * 11) * 0.12 : 0))); if ((this.emit -= dt * (1 + this.wrath * 4)) > 0 || !h.root.visible || h.swimming) return; this.emit = 0.3; const v = Math.random() < 0.5 ? h.tip(k.p, rnd(0.8, 0.3)) : h.tipL(k.p, rnd(0.8, 0.3)); k.spark(v.x, v.y, v.z, 0, 1, 0, Math.random() < 0.3 ? '#ff7a4a' : '#d6222c', 0.5, 0.09, -1);
  }
}
