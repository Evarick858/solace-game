// Ashura, two blades on two chains. 6.5: four moves in a fixed order, all at the height of a chest, where the foes are.
// 1 both blades come round from behind, each on its own side. 2 one full turn. 3 the second turn, wider and faster. 4 like the first, but the blades meet in front: an explosion throws them all the way back round, they meet behind, another one, and it begins again.
// Hold the button with a full bar: All Six. Four burning arms of chain grow out of the back and stand like a fan; they take hold of everybody around, one pull, six cuts, silence, and one turn of all six.
import * as THREE from 'three';
import { Arm, PACE, Swarm, TAU, clamp, fast, rnd, smooth, type Kit } from './extreme-core';
import { bodyMat, itemMat, type Box, type Unit } from './actors';
import { heldModel } from './weapon-models';
import { partGeo } from './extreme-parts';
import { Embers, FireLine } from './extreme-ult';

type V3 = THREE.Vector3; type Move = 'sweep' | 'spin' | 'storm' | 'clash' | 'home' | 'six'; type Held = Unit & { drop?(): void; go?(s: string): void; n?: number };
/** x weapon damage, see heatstrike */ const MUL = { sweep: 1.5, spin: 0.75, storm: 0.55, clash: 0.6, boom: 6, back: 2, hook: 0.5, cut: 1.5, end: 9 }, /** All Six on what does not let itself be dragged */ HEAVY = 1.5, /** and when there are only a few to share it: n = how many hang on the chains */ few = (n: number) => 1 + 1.1 * clamp(1 - (n - 1) / 6);
const LIT = ['#d98aff', '#9a30f0', '#fbeaff'], DARK = ['#2c2440', '#48405c', '#9a30f0'], DEEP = ['#14042c', '#4a12a0', '#a02cf4', '#dc7cff', '#fff0ff'] as const, THREAD: Box[] = [[-0.5, -0.5, -0.5, 1, 1, 1, '*#b43cff']];
const LINK: Box[] = [[-0.09, -0.03, -0.13, 0.05, 0.06, 0.26, '*#9a30f0'], [0.04, -0.03, -0.13, 0.05, 0.06, 0.26, '*#9a30f0'], [-0.09, -0.03, -0.13, 0.18, 0.06, 0.05, '*#4a12a0'], [-0.09, -0.03, 0.08, 0.18, 0.06, 0.05, '*#4a12a0']];
const NODES = 14, TAIL = 60, ORDER: Move[] = ['sweep', 'spin', 'storm', 'clash'];
/** how hard the chains burn in each move: it grows through the combo */ const BURN: Record<Move, number> = { sweep: 0.72, spin: 0.9, storm: 1.12, clash: 1.25, home: 0.5, six: 1 };
/** seconds of each move */ const LEN: Record<Move, number> = { sweep: 0.5, spin: 0.58, storm: 0.84, clash: 1.02, home: 0.16, six: 3.95 };
/** the moments of the fourth move: blades drawn back, meet in front, fly off again, meet behind */ const BACK = 0.14, MEET = 0.4, OFF = 0.46, AGAIN = 0.8;
/** the moments of All Six: fan, out, round, pull, pulled, the six cuts, silence, the turn, everything falls apart */ const FAN = 0.3, OUT = 0.72, ROUND = 0.88, SHUT = 1.12, PULL = 1.2, NEAR = 1.52, CUTS = [1.66, 1.9, 2.1, 2.26, 2.39, 2.5], STILL = 2.62, TURN = 3.04, FALL = 3.36;
/** how far All Six reaches */ const FAR = 10.5;

/* ================= the trail of a blade ================= */
/** A ribbon through the places the blade has really been: white at the edge, then violet fire, then the dark that comes after it. */
class Ribbon {
  private geo = new THREE.BufferGeometry(); private pos = new Float32Array(TAIL * 4 * 18); private col = new Float32Array(TAIL * 4 * 18); private mesh: THREE.Mesh; private list: { a: V3; b: V3; t: number; cut: boolean }[] = []; private tone: THREE.Color[];
  constructor(scene: THREE.Scene, pal: readonly string[], private life = 0.2) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage)); this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.tone = [pal[1], pal[2], pal[3], pal[4]].map((c, i) => new THREE.Color(c).multiplyScalar([1, 1.25, 1.35, 1.6][i])); for (let i = 0; i < TAIL + 1; i++) this.list.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 9, cut: true });
  }
  /** inner and outer edge at this moment; cut = not joined to what came before */
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cut = false) { const q = this.list.pop()!; q.a.set(ax, ay, az); q.b.set(bx, by, bz); q.t = 0; q.cut = cut; this.list.unshift(q); }
  update(dt: number) {
    let n = 0; const P = this.pos, C = this.col, L = this.list; for (const q of L) q.t += dt;
    for (let i = 0; i < TAIL; i++) { const p = L[i], q = L[i + 1]; if (q.t > this.life || p.cut) { if (q.t > this.life) break; continue; } const u = p.t / this.life, v = q.t / this.life;
      for (let k = 0; k < 4; k++) { // four bands from the inside out; the inner ones burn away first, so the tail ends in a point
        const e0 = [0, 0.34, 0.62, 0.84][k], e1 = [0.34, 0.62, 0.84, 1][k], s0 = Math.max(e0, u * 0.94), s1 = Math.max(e0, v * 0.94); if (s0 >= e1 && s1 >= e1) continue; const A = Math.min(s0, e1), B = Math.min(s1, e1), c = this.tone[Math.max(0, k - (v > 0.66 ? 1 : 0))];
        const put = (o: { a: V3; b: V3 }, e: number) => { P[n * 3] = o.a.x + (o.b.x - o.a.x) * e; P[n * 3 + 1] = o.a.y + (o.b.y - o.a.y) * e; P[n * 3 + 2] = o.a.z + (o.b.z - o.a.z) * e; C[n * 3] = c.r; C[n * 3 + 1] = c.g; C[n * 3 + 2] = c.b; n++; }; put(p, A); put(p, e1); put(q, e1); put(p, A); put(q, e1); put(q, B); } }
    this.mesh.visible = n > 0; this.geo.setDrawRange(0, n); if (n) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; }
  }
  clear() { for (const q of this.list) q.t = 9; }
}

/* ================= a chain with weight ================= */
/** Pinned to the hand at one end and to the blade at the other; everything between lags behind, swings through and cracks. */
class Chain {
  readonly p: V3[] = []; private o: V3[] = [];
  constructor() { for (let i = 0; i < NODES; i++) { this.p.push(new THREE.Vector3()); this.o.push(new THREE.Vector3()); } }
  reset(a: V3) { for (let i = 0; i < NODES; i++) { this.p[i].copy(a); this.o[i].copy(a); } }
  /** slack 1 = drawn tight */
  step(a: V3, b: V3, dt: number, slack: number) {
    const { p, o } = this, N = NODES - 1, D = a.distanceTo(b), L = (D * slack) / N, k = Math.min(1, dt * 60), damp = 0.9 ** k; for (let i = 1; i < N; i++) { const q = p[i], w = o[i], x = q.x, y = q.y, z = q.z; q.x += (q.x - w.x) * damp; q.y += (q.y - w.y) * damp - 7 * dt * dt; q.z += (q.z - w.z) * damp; w.set(x, y, z); }
    p[0].copy(a); p[N].copy(b); for (let n = 0; n < 7; n++) { for (let i = 0; i < N; i++) { const u = p[i], v = p[i + 1], dx = v.x - u.x, dy = v.y - u.y, dz = v.z - u.z, d = Math.hypot(dx, dy, dz) || 0.001, f = (d - L) / d * 0.5; if (i) { u.x += dx * f; u.y += dy * f; u.z += dz * f; } if (i < N - 1) { v.x -= dx * f; v.y -= dy * f; v.z -= dz * f; } } p[0].copy(a); p[N].copy(b); }
  }
}

export class Ashura extends Arm {
  private wrath = 0; get fuel() { return this.wrath; } set fuel(v: number) { this.wrath = v; } private soul = 0; private emit = 0; private move: Move = 'sweep'; /** clock of the move under way, and a frame ago */ private b = 0; private b0 = 0; private more = false; private c = 0; private meet = 3; private turn = 0;
  private blades: THREE.Mesh[] = []; private links: Swarm; private links2: Swarm; private blades2: Swarm; private threads: Swarm; private ribbons: Ribbon[] = []; private chains: Chain[] = []; private tip: V3[] = []; private start: V3[] = []; private hands: V3[] = []; private q3 = new THREE.Vector3(); private out = false; private skip: [Set<object>, Set<object>] = [new Set(), new Set()]; private felt = false;
  /** All Six */ private caught: { u: Held; x: number; z: number; X: number; Z: number; soft: boolean }[] = []; private base = new THREE.Vector3(); private to = new THREE.Vector3(); private heap = new THREE.Vector3(); private done = true; private red = 0; private embers: Embers; private fire: FireLine[] = []; /** how hard it burns now */ private blaze = 0; private marked = new Set<object>(); /** the burning ground behind each blade, newest first */ private path: { x: number; y: number; z: number; h: number; l: number; t: number; top: number; cut: boolean }[][] = [[], []]; private walls: FireLine[] = [];
  private bar: { k: number; color: string; name: string; full: boolean; hold?: number } = { k: 0, color: '#9a30f0', name: 'Wrath', full: false };
  constructor(k: Kit) {
    super(k, 'ashura'); const s = k.g.scene, src = heldModel({ id: 'ashura', n: 1 }) as THREE.Mesh; this.size = src.scale.x * 2.1; for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(src.geometry, itemMat); m.castShadow = true; m.frustumCulled = false; m.rotation.order = 'YXZ'; m.visible = false; m.scale.setScalar(this.size); s.add(m); this.blades.push(m); }
    for (let i = 0; i < 6; i++) { this.ribbons.push(new Ribbon(s, i < 2 ? this.P : DEEP, 0.17)); this.chains.push(new Chain()); this.tip.push(new THREE.Vector3()); this.start.push(new THREE.Vector3()); this.hands.push(new THREE.Vector3()); }
    const red = bodyMat(); red.u.uTint.value.set(0.52, 0.04, 1.05, 0.9); this.blades2 = new Swarm(s, src.geometry, 4, red, false); this.links = new Swarm(s, partGeo('ashura_link'), 90); this.links2 = new Swarm(s, LINK, 170, undefined, false); this.threads = new Swarm(s, THREAD, 90, undefined, false); this.gauge = this.bar; this.hue = 3;
    this.embers = new Embers(s, 420, [['#f0c8ff', 1.5], ['#b044ff', 1.5], ['#8a24ea', 1.3], ['#5c14b4', 1.1], ['#34107a', 1], ['#180830', 1]]); for (let i = 0; i < 2; i++) this.walls.push(new FireLine(s, 40, ['#2c0a6a', '#7a1ae0', '#b848ff', '#f0ccff'])); for (let i = 0; i < 6; i++) this.fire.push(new FireLine(s, NODES, ['#2c0a6a', '#7a1ae0', '#b848ff', '#f6dcff']));
  } private size: number;

  /* ---------- the button ---------- */
  step(dt: number, want: boolean): boolean { if (want && this.on && this.b > 0.2 && this.move !== 'six') this.more = true; const began = super.step(dt, want); return began || (want && this.on); }
  protected begin() {
    const { k } = this, h = k.hero; for (let i = 0; i < 2; i++) { this.hand(i); this.tip[i].copy(this.hands[i]); this.start[i].copy(this.hands[i]); this.chains[i].reset(this.hands[i]); this.ribbons[i].clear(); this.fire[i].reset(); } this.blaze = 0.2; this.dur = 1e9; this.out = true; h.hideHeld = h.hideOff = true;
    if (this.ask) { this.ask = false; this.six(); return; } this.go(ORDER[this.n++ % 4]);
  }
  /** passed T in this frame */ private hit(T: number) { return this.b0 < T && this.b >= T; }
  private go(m: Move) {
    const { k } = this, h = k.hero, g = k.g; this.move = m; this.b = 0; this.b0 = -1; this.more = false; this.felt = false; this.turn = 0; this.marked.clear(); this.skip[0].clear(); this.skip[1].clear(); this.start[0].copy(this.tip[0]); this.start[1].copy(this.tip[1]); this.slowMul = m === 'home' ? 1 : 0.95; if (m === 'home') return;
    const d = k.assist(6.5, 3.3); this.c = h.yaw; this.meet = d ? clamp(d, 1.9, 4.2) : 3.4; h.play(m === 'sweep' ? 'asSweep' : m === 'spin' ? 'asSpin' : m === 'storm' ? 'asStorm' : 'asClash', LEN[m] / k.haste); g.sfx('fx:ashura_chain', m === 'storm' ? 0.9 : 0.65);
  }
  protected run(dt: number) {
    const s = dt * this.k.haste; this.b0 = this.b; this.b += s; if (this.move === 'six') { this.all(dt); return; } if (this.move === 'home') { const u = smooth(this.b / LEN.home); for (let i = 0; i < 2; i++) this.tip[i].lerpVectors(this.start[i], this.hand(i), u); this.draw(dt, 1.12, 2); if (u >= 1) this.dur = 0; return; }
    this.beat(dt); this.draw(dt, 1.06, 2); if (this.b >= LEN[this.move]) { if (this.more) this.go(ORDER[this.n++ % 4]); else this.go('home'); }
  }
  private hand(i: number) { return i ? this.k.hero.tipL(this.hands[1], 0) : this.k.hero.tip(this.hands[0], 0); }

  /* ---------- the four moves ---------- */
  /** where blade i is at b seconds: angle from straight ahead (+ = his left), distance, height */
  private way(i: number, b: number, o: { a: number; r: number; y: number }) {
    const S = i ? 1 : -1; switch (this.move) {
      case 'sweep': { const u = clamp((b - 0.1) / 0.34), e = u * u * (2.2 - 1.2 * u); o.a = S * (2.8 - 2.72 * e); o.r = 2.3 + 1.9 * Math.sin(Math.PI * (0.06 + 0.66 * e)); o.y = 1.02 - 0.12 * e; break; }
      case 'spin': { const u = clamp(b / 0.56), e = 0.35 * u + 0.65 * smooth(u); o.a = i ? 0.08 + (Math.PI * 3 - 0.08) * e : -0.08 + (TAU + 0.08) * e; o.r = 3.7 + 0.5 * Math.sin(Math.PI * u); o.y = i ? 0.78 : 1.06; break; }
      case 'storm': { const u = clamp(b / 0.82), e = 0.55 * u + 0.45 * u * u; o.a = (i ? Math.PI * 3 : TAU) + Math.PI * 3.5 * e; o.r = 4.1 + 1.5 * Math.sin(Math.PI * clamp(u * 1.15)) - 0.5 * clamp((u - 0.85) / 0.15); o.y = i ? 1.15 : 0.72; break; }
      default: { const m = this.meet, near = 0.16 / m; if (b < BACK) { const u = smooth(b / BACK); o.a = S * (Math.PI / 2 + 1.3 * u); o.r = 4.4 - 1.9 * u; } else if (b < MEET) { const u = (b - BACK) / (MEET - BACK), e = u * u * (1.6 - 0.6 * u); o.a = S * (2.87 - (2.87 - near) * e); o.r = 2.5 + 2 * Math.sin(Math.PI * e) * (1 - e) + (m - 2.5) * e; } else if (b < OFF) { o.a = S * (near + 0.02 * Math.sin(b * 160)); o.r = m; } else if (b < AGAIN) { const u = (b - OFF) / (AGAIN - OFF), e = 0.5 * fast(u) + 0.5 * u; o.a = S * (near + (Math.PI - 0.06 - near) * e); o.r = m + (3 - m) * e + 1.3 * Math.sin(Math.PI * e); } else { const u = fast((b - AGAIN) / (LEN.clash - AGAIN)); o.a = S * (Math.PI - 0.06 - 0.28 * u); o.r = 3 - 0.5 * u; } o.y = 0.95; } }
    return o;
  }
  private w = { a: 0, r: 0, y: 0 };
  private beat(dt: number) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, m = this.move, still = m === 'clash' && ((this.b > MEET && this.b < OFF) || this.b > AGAIN); if (m === 'storm') { const n = Math.floor((this.b / LEN.storm) * 1.75); if (n > this.turn) { this.turn = n; this.skip[0].clear(); this.skip[1].clear(); g.sfx('fx:ashura_chain', 0.8); } } if (m === 'clash' && this.hit(OFF)) { this.skip[0].clear(); this.skip[1].clear(); }
    for (let i = 0; i < 2; i++) {
      const H = this.hand(i), T = this.tip[i], o = this.w, N = 8; for (let j = 1; j <= N; j++) { const b = Math.max(0, this.b0) + (this.b - Math.max(0, this.b0)) * (j / N), q = smooth(b / 0.1); this.way(i, b, o); this.q3.set(p.x + Math.sin(this.c + o.a) * o.r, Math.max(p.y + 0.4, h.visY + o.y), p.z + Math.cos(this.c + o.a) * o.r); if (q < 1) this.q3.lerpVectors(this.start[i], this.q3, q); T.copy(this.q3); if (!still) this.streak(i, T, H); }
      const dx = T.x - p.x, dz = T.z - p.z, r = Math.hypot(dx, dz), live = m === 'sweep' ? this.b > 0.13 : m === 'clash' ? this.b > BACK && !still : true;
      if (live && r > 0.5) { const n = k.hit(p.x, p.y, p.z, Math.atan2(dx, dz), r + 0.5, 0.78, k.power() * MUL[m === 'home' || m === 'six' ? 'sweep' : m], m === 'storm' ? 2.5 : 1.2, null, this.skip[i], 0.12); if (n) { if (!this.felt) { this.felt = true; this.wrathUp(0.028); g.hitStop(0.025); g.shake(m === 'storm' ? 0.14 : 0.09); } k.spark(T.x, T.y, T.z, rnd(3, -3), rnd(2.5), rnd(3, -3), LIT[0], 0.3, 0.12); this.reap(this.skip[i]); } }
      if (live && !still) this.scorch(i, T, m); if (live) for (const o of this.skip[i]) if (!this.marked.has(o)) { this.marked.add(o); this.brand(o as Unit); }
      if (Math.random() < dt * (20 + 30 * this.wrath)) k.spark(T.x, T.y, T.z, rnd(1, -1), rnd(1), rnd(1, -1), LIT[Math.floor(rnd(2.99))], 0.35, 0.1);
    }
    if (this.hit(LEN[m] * 0.5)) { const t = this.tip[0], q = this.tip[1]; k.beasts(t.x, p.y, t.z, 1.7, k.power() * 1.5); k.beasts(q.x, p.y, q.z, 1.7, k.power() * 1.5); } if (m === 'spin' && this.hit(0.12)) k.v.wave(p.x, p.y, p.z, 1, 4.6, 0.55, 0.42, DEEP); if (m === 'storm') { if (this.hit(0.04)) k.v.wave(p.x, p.y, p.z, 0.6, 3.6, 1.1, 0.4, DEEP); if (this.hit(0.34)) { k.v.wave(p.x, p.y, p.z, 1, 6, 1.5, 0.5, DEEP); g.shake(0.2); } if (this.hit(0.72)) k.v.wave(p.x, p.y, p.z, 1.4, 6.6, 0.7, 0.45, this.P); }
    if (m !== 'clash') return; if (this.hit(MEET)) this.boom(this.meet, 0, MUL.boom, 1); if (this.hit(OFF)) g.sfx('fx:ashura_chain', 1); if (this.hit(AGAIN)) this.boom(3, Math.PI, MUL.back, 0.85);
    if (this.b > MEET && this.b < OFF) { const t = this.tip[0]; for (let i = 0; i < 2; i++) k.spark(t.x, t.y, t.z, rnd(6, -6), rnd(6, 1), rnd(6, -6), LIT[i * 2], 0.35, 0.12, 8); }
  }
  /** Where a blade has passed the ground goes on burning for a moment: a low wall of fire along its way. */
  private scorch(i: number, T: V3, m: Move) { const L = this.path[i], q = L[0], d = q ? Math.hypot(T.x - q.x, T.z - q.z) : 9; if (d < 0.3) return; const f = this.k.floor(T.x, T.z), cut = d > 5; if (f !== f) return; const top = m === 'storm' ? 1.5 : m === 'clash' ? 1.25 : m === 'spin' ? 1.05 : 0.8; if (!cut && q) { const n = Math.min(4, Math.ceil(d / 0.5)); for (let e = 1; e <= n; e++) { const a = e / n; L.unshift({ x: q.x + (T.x - q.x) * a, y: q.y + (f - q.y) * a - 0.05, z: q.z + (T.z - q.z) * a, h: 0, l: q.l + d * a, t: 0, top, cut: false }); } } else L.unshift({ x: T.x, y: f - 0.05, z: T.z, h: 0, l: 0, t: 0, top, cut: true }); if (L.length > 40) L.length = 40; if (Math.random() < 0.35) this.embers.add(T.x, f + 0.2, T.z, rnd(0.6, -0.6), rnd(1.8, 0.6), rnd(0.6, -0.6), rnd(0.6, 0.3), rnd(0.15, 0.07), 4); }
  private burn(dt: number) { for (let i = 0; i < 2; i++) { const L = this.path[i]; for (const q of L) { q.t += dt; const u = q.t / 0.62; q.h = q.cut ? 0 : q.top * Math.min(1, q.t * 14) * clamp(1 - u) ** 0.8; if (q.h < 0.15 && u > 0.3) q.h = 0; } while (L.length && L[L.length - 1].t > 0.62) L.pop(); this.walls[i].stand(L, 0.95); } }
  /** A blow leaves its mark: a slit of light through the body, and the body catches fire. */
  private brand(u: Unit) { const o = u.orbs?.[0]; if (!o) return; const { k } = this, y = o.y + Math.min(1.3, o.h * 0.5), a = this.c + rnd(0.5, -0.5), w = 0.75 + o.r, t = rnd(0.75, -0.75), C = Math.cos(a), S = Math.sin(a); if (this.marked.size < 9) { k.v.cut(o.x - C * w, y - t, o.z + S * w, o.x + C * w, y + t, o.z - S * w, 0.2, 0.2, DEEP); k.v.star(o.x, y, o.z, 0.85 + o.r * 0.5, 0.15, DEEP, 7); } for (let i = 0; i < 6; i++) { const b = rnd(TAU), v = rnd(3.2, 0.8); this.embers.add(o.x + Math.sin(b) * o.r * 0.6, o.y + rnd(o.h * 0.9, 0.1), o.z + Math.cos(b) * o.r * 0.6, Math.sin(b) * v, rnd(2.6, 0.4), Math.cos(b) * v, rnd(0.55, 0.25), rnd(0.17, 0.08)); } }
  /** Steel on steel, and the air between them catches fire. */
  private boom(r: number, a: number, mul: number, s: number) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, x = p.x + Math.sin(this.c + a) * r, z = p.z + Math.cos(this.c + a) * r, f = k.floor(x, z), y = f === f ? f : p.y, Y = h.visY + 0.95, hit = new Set<object>(), n = k.hit(x, y, z, this.c + a, 2.5 * s, -1, k.power() * mul, 6, null, hit, 0.5, true); k.beasts(x, y, z, 2.4 * s, k.power() * mul); if (n) { this.wrathUp(0.014); this.reap(hit); } g.hitStop(n ? 0.08 : 0.035); g.shake(0.34 * s); g.sfx('fx:ashura_slam', 0.9 * s, x, z);
    k.v.star(x, Y, z, 2.7 * s, 0.22, DEEP, 12); k.v.blast(x, Y, z, 1.9 * s, 0.46, DEEP, 0.3, 0.9); k.v.pillar(x, y, z, 0.85 * s, 5.5 * s, 0.4, DEEP); k.v.wave(x, y, z, 0.4, 3.9 * s, 1.2, 0.38, DEEP); k.after(0.07, () => k.v.wave(x, y, z, 0.3, 2.6 * s, 0.6, 0.36, this.P)); k.v.decal('crack', x, y, z, 2.9 * s, 1.8, DEEP); k.g.flash?.(0.06); for (let i = 0; i < 30; i++) { const q = (i / 30) * TAU + rnd(0.2), v = rnd(8.5, 3) * s; this.embers.add(x + Math.sin(q) * 0.5, y + rnd(0.9, 0.1), z + Math.cos(q) * 0.5, Math.sin(q) * v, rnd(3.4, 0.3), Math.cos(q) * v, rnd(0.8, 0.35), rnd(0.26, 0.11), 3.5); } k.v.debris(x, Y, z, 10, 6, DARK, 0.14, 0.7, 1); for (let i = 0; i < 18; i++) { const q = rnd(TAU), v = rnd(9, 3); k.spark(x, Y, z, Math.sin(q) * v, rnd(6, -1), Math.cos(q) * v, LIT[i % 3], rnd(0.6, 0.25), 0.13, 7); }
  }
  /** one more bit of trail: from a little inside the blade to just past its point, along the chain */
  private streak(i: number, T: V3, H: V3, cut = false, w = 1) { const dx = T.x - H.x, dy = T.y - H.y, dz = T.z - H.z, d = Math.hypot(dx, dy, dz) || 1, a = -Math.min(0.75, d * 0.5) * w / d, b = (0.75 * w) / d; this.ribbons[i].add(T.x + dx * a, T.y + dy * a, T.z + dz * a, T.x + dx * b, T.y + dy * b, T.z + dz * b, cut); }

  /* ---------- chains and blades on the picture ---------- */
  private draw(dt: number, slack: number, count: number) {
    this.blaze += (BURN[this.move] * (1 + 0.15 * this.wrath) - this.blaze) * Math.min(1, dt * 9);
    this.links.begin(); this.links2.begin(); this.blades2.begin(); for (let i = 0; i < count; i++) {
      const H = this.hands[i], T = this.tip[i], c = this.chains[i], sub = dt > 0.02 ? 2 : 1, L = i < 2 ? this.links : this.links2; for (let j = 0; j < sub; j++) c.step(H, T, dt / sub, slack); const P = c.p; let len = 0; for (let j = 1; j < NODES; j++) len += P[j].distanceTo(P[j - 1]);
      const n = Math.min(42, Math.max(1, Math.ceil(len / 0.25))), gap = len / n; let j = 0, left = 0, seg = P[0].distanceTo(P[1]) || 0.001; // links at even steps along the bent line
      for (let q = 0; q < n; q++) { let at = (q + 0.5) * gap - left; while (at > seg && j < NODES - 2) { at -= seg; left += seg; j++; seg = P[j].distanceTo(P[j + 1]) || 0.001; } const a = P[j], b = P[j + 1], f = at / seg, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; L.put(a.x + dx * f, a.y + dy * f, a.z + dz * f, Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)), q % 2 ? Math.PI / 2 : 0, 2.2, 2.2, 1.8); }
      /* it burns: a sheet of flame on every link, and whatever is torn off by the wind */ const six = this.move === 'six', rate = (six ? 0.32 : 1) * this.blaze * dt; this.fire[i].update(P, dt, this.blaze * (i < 2 ? 1 : clamp(this.red * 1.5)), (x, y, z, vx, vy, vz, v) => { if (Math.random() < rate * (0.8 + Math.min(20, v) * 0.28)) this.embers.add(x + rnd(0.1, -0.1), y + rnd(0.14, -0.05), z + rnd(0.1, -0.1), vx * 0.16 + rnd(0.9, -0.9), rnd(1.9, 0.5), vz * 0.16 + rnd(0.9, -0.9), rnd(0.5, 0.22), rnd(0.15, 0.07)); });
      const a = P[NODES - 3], dx = T.x - a.x, dy = T.y - a.y, dz = T.z - a.z, yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz)), roll = (i % 2 ? 1 : -1) * 0.5; if (i < 2) { const m = this.blades[i]; m.visible = true; m.position.copy(T); m.rotation.set(pitch, yaw, roll); } else this.blades2.put(T.x, T.y, T.z, yaw, pitch, roll, this.size * 1.1 * clamp(this.red * 1.5));
    } this.links.end(); this.links2.end(); this.blades2.end();
  }

  /* ---------- All Six ---------- */
  private six() {
    const { k } = this, h = k.hero, g = k.g; this.move = 'six'; this.b = 0; this.b0 = -1; this.n = 0; this.more = false; this.wrath = 0; this.done = false; this.caught = []; this.red = 0; this.slowMul = 0; this.guard = 0.4; k.assist(9, 3.3); this.c = h.yaw; this.base.copy(h.pos); this.to.copy(h.pos); for (let i = 2; i < 6; i++) { this.back(i); this.tip[i].copy(this.hands[i]); this.start[i].copy(this.hands[i]); this.chains[i].reset(this.hands[i]); this.ribbons[i].clear(); }
    h.play('asFan', OUT / k.haste); g.sfx('fx:ashura_ready', 1);
  }
  /** where the four burning chains leave his back */ private back(i: number) { const h = this.k.hero, p = h.pos, s = i % 2 ? 1 : -1, S = Math.sin(this.c), C = Math.cos(this.c), up = i > 3; return this.hands[i].set(p.x - S * 0.22 + C * s * 0.24, h.visY + (up ? 1.3 : 0.95), p.z - C * 0.22 - S * s * 0.24); }
  /** the place of blade i in the fan that stands behind him */ private fan(i: number, out: V3, size = 1) { const h = this.k.hero, p = h.pos, s = i % 2 ? 1 : -1, a = [1.75, 1.05, 0.36][i >> 1] * s, r = (2.5 + 0.06 * Math.sin(this.b * 21 + i * 2)) * size, S = Math.sin(this.c), C = Math.cos(this.c), x = Math.sin(a) * r; return out.set(p.x - S * 0.7 + C * x, h.visY + 1.15 + Math.cos(a) * r, p.z - C * 0.7 - S * x); }
  /** sin and cos of a place round him */ private ring(a: number, r: number, y: number, out: V3) { const h = this.k.hero, p = h.pos; return out.set(p.x + Math.sin(this.c + a) * r, Math.max(p.y + 0.35, h.visY + y), p.z + Math.cos(this.c + a) * r); }
  private all(dt: number) {
    const { k } = this, h = k.hero, g = k.g, b = this.b, q = this.q3, p = h.pos; h.yaw = this.c; this.red = b > FALL ? clamp(1 - (b - FALL) / 0.3) : smooth(b / FAN); this.mood = b < FALL ? smooth(b / 0.35) : 0; h.hideHeld = h.hideOff = true;
    if (this.hit(0.06)) { k.v.pillar(p.x, p.y, p.z, 0.8, 4.5, 0.5, DEEP); k.v.wave(p.x, p.y, p.z, 0.3, 2.6, 0.7, 0.4, DEEP); g.shake(0.25); }
    if (this.hit(OUT)) { g.sfx('fx:ashura_slam', 1); g.sfx('fx:ashura_chain', 1); g.shake(0.4); h.play('asSpread', (PULL - OUT) / k.haste); k.v.star(p.x, h.visY + 1.1, p.z, 2, 0.2, DEEP, 12); }
    if (this.hit(SHUT)) this.grab(); if (this.hit(PULL)) { h.play('asYank', 0.44 / k.haste); g.sfx('fx:ashura_slam', 0.9); g.sfx('fx:ashura_chain', 1); g.hitStop(0.07); g.shake(0.5); k.v.wave(this.heap.x, this.heap.y, this.heap.z, FAR * 0.8, 1, 0.8, 0.34, DEEP); } if (b > PULL) this.haul(dt);
    CUTS.forEach((T, j) => { if (this.hit(T)) this.slash(j); }); if (this.hit(STILL)) { h.play('asHush', 0.46 / k.haste); g.sfx('fx:ashura_ready', 0.7); } if (this.hit(TURN)) { h.play('asOnce', 0.5 / k.haste); g.sfx('fx:ashura_chain', 1); g.sfx('fx:ashura_slam', 0.7); g.shake(0.3); } if (this.hit(TURN + 0.1)) { k.v.arc(p.x, h.visY + 1, p.z, this.c, TAU - 0.01, 2.2, 6.6, 1, 0.3, DEEP); } if (this.hit(FALL)) this.end();
    for (let i = 0; i < 6; i++) { const T = this.tip[i], H = i < 2 ? this.hand(i) : this.back(i), N = b > OUT ? 7 : 1, from = Math.max(0, this.b0), d = (b - from) / N; for (let n = 1; n <= N; n++) { const w = this.fly(i, from + d * n, d); if (w) this.streak(i, T, H, false, w); } if (Math.random() < dt * 22) k.spark(T.x, T.y, T.z, rnd(1, -1), rnd(1.4), rnd(1, -1), LIT[Math.floor(rnd(2.99))], 0.4, 0.11); }
    this.draw(dt, b > ROUND && b < NEAR ? 1.01 : 1.08, 6); this.thread(); if (b > LEN.six) this.dur = 0;
  }
  /** moves blade i to where it is at b seconds; gives the width of the trail it leaves */
  private fly(i: number, b: number, dt: number): number {
      const q = this.q3, T = this.tip[i], S = i % 2 ? 1 : -1, j = i >> 1; let trail = 0;
      if (b < OUT) { this.fan(i, q, 0.3 + 0.7 * fast((b - 0.04) / FAN) + 0.12 * smooth((b - OUT + 0.2) / 0.2) * -1); T.lerpVectors(this.start[i], q, smooth(b / (FAN * 0.8))); }
      else if (b < SHUT) { const u = fast((b - OUT) / (ROUND - OUT)), e = smooth((b - ROUND) / (SHUT - ROUND)); this.ring(S * (0.04 + (j + e) * (Math.PI / 3)), 1.6 + (FAR - 1.9) * u, 0.55, q); T.lerp(q, clamp((b - OUT) / 0.06)); trail = b > ROUND - 0.02 ? 1.5 : 0.8; }
      else if (b < PULL) this.ring(S * (0.04 + (j + 1) * (Math.PI / 3)), FAR - 0.3, 0.55, T);
      else { const at = CUTS[i]; this.fan(i, q);
        if (b < NEAR) { const u = smooth((b - PULL) / (NEAR - PULL)); this.ring(S * (0.04 + (j + 1) * (Math.PI / 3)), FAR - 0.3, 0.55, T); T.lerp(q, u); trail = 1; }
        else if (b >= at - 0.1 && b < at + 0.2) { const u = clamp((b - at + 0.1) / 0.18), e = smooth(u), a = S * (1.9 - 3.5 * e), hi = [0.5, 1.2, 2.1][j]; this.ring(a, 3 + 1.1 * Math.sin(Math.PI * e), hi + (0.5 - hi) * e + (j === 0 ? 1.4 * e : 0), T); if (u >= 1) T.lerp(q, smooth((b - at - 0.08) / 0.12)); trail = u < 1 ? 1.6 : 0; }
        else if (b < TURN) { T.lerp(q, clamp(dt * 14)); }
        else { const u = clamp((b - TURN) / 0.26), e = 0.3 * u + 0.7 * smooth(u), off = S * [1.75, 1.05, 0.36][j]; this.ring(off + TAU * 1.15 * e, 2.5 + 3.6 * fast(u) - 4.6 * smooth((b - FALL - 0.1) / 0.3), 0.7 + 0.12 * (i % 3), q); T.lerp(q, clamp((b - TURN) / 0.05)); trail = b < FALL - 0.02 ? 1.8 : 0; } }
      return trail;
  }
  /** The ring is shut: everybody inside hangs on a thread. Where to they will be pulled, and whether it is he who has to move. */
  private grab() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, l = k.near(p.x, p.z, FAR).filter(u => Math.abs(u.pos.y - p.y) < 5); l.sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z)); const big = k.chief && l.includes(k.chief) ? k.chief : l.find(u => u.kbMul < 0.3), S = Math.sin(this.c), C = Math.cos(this.c); this.base.copy(p); this.to.copy(p); this.heap.set(p.x + S * 2.4, p.y, p.z + C * 2.4);
    if (big) { const o = big.orbs[0], dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1, far = Math.max(0, d - big.r - 1.7); this.c = Math.atan2(dx, dz); let y = p.y; for (let r = 0.4; r <= far; r += 0.4) { const x = p.x + (dx / d) * r, z = p.z + (dz / d) * r, f = k.floor(x, z, y); if (!(f === f) || Math.abs(f - y) > 1.05 || k.solid(x, f + 0.5, z) || k.solid(x, f + 1.4, z)) break; y = f; this.to.set(x, f, z); } this.heap.set(this.to.x + (dx / d) * 2.2, y, this.to.z + (dz / d) * 2.2); }
    let i = 0; this.caught = l.map(u => { const soft = u !== k.chief && u.kbMul >= 0.3, a = i * 2.4, r = 0.4 * Math.sqrt(i); let X = this.heap.x + Math.sin(a) * r, Z = this.heap.z + Math.cos(a) * r; if (soft) { i++; const f = k.floor(X, Z); if (!(f === f) || k.solid(X, f + 0.5, Z)) { X = this.to.x + Math.sin(this.c + a) * 1.2; Z = this.to.z + Math.cos(this.c + a) * 1.2; } } return { u: u as Held, x: u.pos.x, z: u.pos.z, X, Z, soft }; });
    this.caught.forEach((q, n) => { const u = q.u; k.sap(u, k.power() * MUL.hook, '#d29aff', true); if (q.soft) { u.drop?.(); u.go?.('hunt'); u.n = 0; } if (n < 16) { const o = u.orbs[0]; k.v.star(o.x, o.y + o.h * 0.5, o.z, 0.7, 0.16, DEEP, 6); } }); if (l.length) { g.hitStop(0.06); g.sfx('hit', 0.8); g.shake(0.25); }
  }
  /** One pull. What is light comes; what is heavy stays, and he comes to it. Then they are held there. */
  private haul(dt: number) {
    const { k } = this, h = k.hero, p = h.pos, b = this.b, e = fast((b - PULL) / (NEAR - PULL)); { const X = this.base.x + (this.to.x - this.base.x) * e, Z = this.base.z + (this.to.z - this.base.z) * e, dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (b < NEAR + 0.15 && d > 0.05) { const v = Math.min(22, d / Math.max(dt, 0.008)); h.push.set((dx / d) * v, 0, (dz / d) * v); } else if (b < NEAR + 0.3) h.push.set(0, 0, 0); }
    if (b > FALL) return; for (const q of this.caught) { const u = q.u; if (u.dead || !q.soft) continue; u.stun = Math.max(u.stun, 0.3); u.vx = u.vz = u.kx = u.kz = 0; u.hidden = false; const x = q.x + (q.X - q.x) * e, z = q.z + (q.Z - q.z) * e, f = k.floor(x, z, u.pos.y); u.pos.x = x; u.pos.z = z; if (f === f && f > u.pos.y) u.pos.y = f; if (e < 1 && Math.random() < dt * 6) k.spark(x, u.pos.y + 0.2, z, rnd(1, -1), rnd(2, 0.5), rnd(1, -1), '#8a7a72', 0.4, 0.12, 6); }
  }
  private slash(j: number) {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, s = j % 2 ? 1 : -1, H = this.heap, S = Math.sin(this.c), C = Math.cos(this.c), L = 3.1, tilt = [0.5, 0.9, 1.5, 0.3, 1.9, 1.1][j], y = p.y + 1; h.play(s > 0 ? 'asCutL' : 'asCutR', ((CUTS[j + 1] ?? STILL + 0.05) - CUTS[j] + 0.1) / k.haste); let n = 0;
    k.v.cut(H.x + C * s * L, y + tilt, H.z - S * s * L, H.x - C * s * L, y + 0.5 - tilt * 0.6, H.z + S * s * L, 0.42, 0.26, DEEP, false, 0, false, s * 0.35); k.v.arc(p.x, p.y + 1, p.z, this.c, 2.5, 1.2, 4.3, s > 0 ? -1 : 1, 0.2, DEEP, s * (0.25 + 0.1 * j));
    this.caught.forEach((q, i) => { const u = q.u; if (u.dead || (q.soft && i > 9 && i % 6 !== j)) return; n++; k.sap(u, k.power() * MUL.cut * Math.max(q.soft ? 1 : HEAVY, few(this.caught.length)), '#e2b0ff', true); u.flash = 0.1; const o = u.orbs[0]; if (i < 10) g.bits.burst(o.x, o.y + 0.9, o.z, LIT, 4, 3.2); }); k.beasts(H.x, p.y, H.z, 2.8, k.power()); g.hitStop(n ? 0.045 : 0.01); g.shake(0.18 + 0.05 * j); g.sfx('fx:ashura_chain', 0.9); if (n) { g.sfx('hit', 0.9); this.k.v.star(H.x, y, H.z, 1.3 + 0.15 * j, 0.14, DEEP, 9); }
  }
  /** One turn of all six, and for a moment nothing happens. Then it does. */
  private end() {
    const { k } = this, h = k.hero, g = k.g, p = h.pos, l = k.near(p.x, p.z, 6.8).filter(u => Math.abs(u.pos.y - p.y) < 5), S = Math.sin(this.c), C = Math.cos(this.c), dead = new Set<object>(l); this.done = true; for (const q of this.caught) if (!q.u.dead) { q.u.stun = Math.min(q.u.stun, 0.6); if (!dead.has(q.u)) { dead.add(q.u); l.push(q.u); } }
    l.forEach((u, i) => { const o = u.orbs[0], dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; if (i < 18) { const y = o.y + Math.min(1.4, o.h * 0.5), w = 0.9 + o.r * 1.4, a = rnd(0.4, -0.4); k.v.cut(o.x + C * w, y + a, o.z - S * w, o.x - C * w, y - a, o.z + S * w, 0.24, 0.34, DEEP); } k.sap(u, k.power() * MUL.end * Math.max(u !== k.chief && u.kbMul >= 0.3 ? 1 : HEAVY, few(l.length)), '#ffffff'); if (!u.dead && u.kbMul >= 0.3) { u.kx = (dx / d) * 11; u.kz = (dz / d) * 11; } });
    k.beasts(p.x, p.y, p.z, 6, k.power() * 3); this.reap(dead); g.hitStop(l.length ? 0.17 : 0.05); g.shake(l.length ? 0.85 : 0.4); g.flash?.(0.18); g.sfx('fx:ashura_burst', 1.2); k.v.wave(p.x, p.y, p.z, 1, 8.5, 1.7, 0.55, DEEP); k.v.wave(p.x, p.y, p.z, 0.5, 6, 0.8, 0.7, DEEP); k.v.decal('crack', p.x, p.y, p.z, 5, 3, DEEP); k.v.debris(p.x, h.visY + 1, p.z, 26, 9, DARK, 0.16, 0.8, 0.9);
    for (let i = 0; i < 40; i++) { const a = rnd(TAU), v = rnd(13, 4); k.spark(p.x, h.visY + 0.9, p.z, Math.sin(a) * v, rnd(5, -0.5), Math.cos(a) * v, LIT[i % 3], rnd(0.9, 0.35), 0.14, 5); } for (let i = 2; i < 6; i++) for (const q of this.chains[i].p) k.spark(q.x, q.y, q.z, rnd(1, -1), rnd(1.5, -0.5), rnd(1, -1), LIT[1], rnd(0.8, 0.3), 0.13, 3);
  }
  /** the threads from his fists to everybody who is caught */
  private thread() { const S = this.threads, b = this.b; S.begin(); if (b > SHUT && b < NEAR + 0.08) { const w = 0.07 * (1 - smooth((b - NEAR) / 0.08)); this.caught.forEach((q, i) => { if (q.u.dead) return; const A = this.hands[i % 6], o = q.u.orbs[0], X = o.x, Y = o.y + Math.min(1.1, o.h * 0.6), Z = o.z, dx = X - A.x, dy = Y - A.y, dz = Z - A.z, l = Math.hypot(dx, dy, dz) || 0.01; S.put((X + A.x) / 2, (Y + A.y) / 2, (Z + A.z) / 2, Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)), 0.78, w, w, l); }); } S.end(); }

  /* ---------- wrath ---------- */
  private wrathUp(by: number) { const was = this.wrath, g = this.k.g; this.wrath = Math.min(1, was + by * PACE); if (this.wrath >= 1 && was < 1) { const p = this.k.hero.pos; g.sfx('fx:ashura_ready', 0.9); this.k.v.wave(p.x, p.y, p.z, 0.4, 1.9, 0.7, 0.3, this.P); } }
  private reap(l: Set<object>) { if (this.soul > 0) return; let n = 0; for (const o of l) if ((o as Unit).dead) n++; if (!n) return; this.soul = 2.5; const p = this.k.hero.pos; this.k.g.heal(n > 1 ? 2 : 1); this.k.g.sfx('soul', 0.4); for (let i = 0; i < 10; i++) { const a = rnd(TAU); this.k.spark(p.x + Math.sin(a) * 1.5, p.y + rnd(1.5), p.z + Math.cos(a) * 1.5, -Math.sin(a) * 4, 0.6, -Math.cos(a) * 4, '#c77dff', 0.36, 0.11); } }
  protected drop() {
    this.out = false; for (const m of this.blades) m.visible = false; for (const s of [this.links, this.links2, this.blades2, this.threads]) { s.begin(); s.end(); } for (const f of this.fire) f.reset(); this.mood = 0; if (this.move === 'six') { if (!this.done) this.wrath = Math.max(this.wrath, 0.4); /* broken off before the end: some of it stays */ this.done = true; for (const q of this.caught) q.u.stun = Math.min(q.u.stun, 0.5); this.caught = []; this.move = 'home'; }
  }

  ground(dt: number, held: boolean) {
    const b = this.bar, { k } = this, h = k.hero, six = this.on && this.move === 'six'; this.soul = Math.max(0, this.soul - dt); for (const r of this.ribbons) r.update(dt); this.embers.update(dt); this.burn(dt);
    b.k = six ? clamp(1 - this.b / FALL) : this.wrath; b.full = !six && this.wrath >= 1; b.name = six ? 'All Six' : b.full ? 'Hold: All Six' : 'Wrath'; b.color = b.full || six ? '#b44dff' : this.wrath > 0.5 ? '#9a30f0' : '#6a1fc0';
    if (!held || this.on) return; const u = h.hotMat.u.uTint.value; u.set(0.8, 0.2, 1.7, clamp(this.wrath * 0.4 + (b.full ? 0.15 + Math.sin(k.g.t * 11) * 0.12 : 0))); if ((this.emit -= dt * (1 + this.wrath * 4)) > 0 || !h.root.visible || h.swimming) return; this.emit = 0.16; const v = Math.random() < 0.5 ? h.tip(k.p, rnd(0.8, 0.3)) : h.tipL(k.p, rnd(0.8, 0.3)); this.embers.add(v.x, v.y, v.z, rnd(0.2, -0.2), rnd(0.7, 0.2), rnd(0.2, -0.2), rnd(0.6, 0.35), rnd(0.12, 0.06), 2.6);
  }
}
