// The stag: comes running when you whistle, carries you, and bounds off again when you are done.
import * as THREE from 'three';
import type { Game } from './api';
import { Box, bodyMat, boxGeo } from './actors';
import { saddleOf } from './fauna';
import { Balance, STEEDS } from './steeds';
import type { Animal, Wildlife } from './wildlife';
import { B, H, SEA, SOLID_PROP, WATER_Y, clamp } from './world';

const TAU = Math.PI * 2, SIZE = 1.24, SEAT = 1.2, MIDDLE = 1.05, rnd = (a: number, b: number) => a + Math.random() * (b - a);
const two = (x: number, y: number, z: number, w: number, h: number, d: number, c: string): Box[] => [[x, y, z, w, h, d, c], [-x - w, y, z, w, h, d, c]];
const COAT = '#cdb697', LIGHT = '#f3e7d0', DARK = '#a3876b', LEG = '#6e5648', HOOF = '#2f2733', HORN = '#dcbf8a', HORN2 = '#b08d5e', MOSS = '#6fae4c', MOSS2 = '#8fca5c', GLOW = '*#8fdcc4', TIP = '*#58bd92', RED = '#d8573f', RED2 = '#c04633', GOLD = '#ffce5c', INK = '#231c2b';
/* all parts hang from the middle of the body, 1.05 above the ground */
const BODY: Box[] = [[-0.25, -0.24, -0.72, 0.5, 0.5, 0.58, COAT], [-0.23, -0.2, -0.16, 0.46, 0.45, 0.44, COAT], [-0.26, -0.26, 0.24, 0.52, 0.54, 0.42, COAT], [-0.19, -0.3, -0.6, 0.38, 0.08, 1.16, LIGHT], [-0.08, 0.255, -0.7, 0.16, 0.04, 0.44, DARK], [-0.1, 0.27, 0.3, 0.2, 0.04, 0.3, DARK], [-0.16, -0.14, -0.77, 0.32, 0.32, 0.07, LIGHT],
  [-0.18, -0.3, 0.63, 0.36, 0.44, 0.1, LIGHT], [-0.12, -0.38, 0.5, 0.24, 0.12, 0.2, LIGHT], ...two(0.245, 0.06, -0.62, 0.02, 0.08, 0.08, GLOW), ...two(0.245, -0.08, -0.5, 0.02, 0.07, 0.07, GLOW), ...two(0.245, 0.1, -0.42, 0.02, 0.06, 0.06, GLOW), ...two(0.255, -0.04, 0.4, 0.02, 0.08, 0.08, GLOW), ...two(0.255, 0.1, 0.52, 0.02, 0.06, 0.06, GLOW),
  [-0.29, 0.2, -0.34, 0.58, 0.1, 0.6, RED], ...two(0.255, -0.16, -0.34, 0.06, 0.4, 0.6, RED), ...two(0.265, -0.22, -0.35, 0.06, 0.07, 0.62, GOLD), ...two(0.27, -0.03, -0.35, 0.055, 0.05, 0.62, RED2), ...two(0.275, 0.03, -0.09, 0.055, 0.1, 0.1, GOLD), [-0.18, 0.29, -0.28, 0.36, 0.07, 0.46, '#6b4631'], [-0.17, 0.33, -0.34, 0.34, 0.12, 0.09, '#8a5a3a'], [-0.27, -0.29, 0.12, 0.54, 0.06, 0.07, '#6b4631']];
const NECK: Box[] = [[-0.15, -0.16, -0.12, 0.3, 0.38, 0.34, COAT], [-0.125, 0.16, -0.02, 0.25, 0.3, 0.29, COAT], [-0.11, 0.4, 0.06, 0.22, 0.26, 0.25, COAT], [-0.12, -0.14, 0.2, 0.24, 0.34, 0.08, LIGHT], [-0.09, 0.16, 0.25, 0.18, 0.26, 0.06, LIGHT], [-0.07, 0.06, -0.15, 0.14, 0.22, 0.12, MOSS], [-0.06, 0.26, -0.08, 0.12, 0.22, 0.1, MOSS2], [-0.05, 0.46, -0.0, 0.1, 0.16, 0.09, MOSS], [-0.165, 0.02, -0.08, 0.33, 0.09, 0.38, RED], [-0.05, -0.08, 0.28, 0.1, 0.11, 0.06, GOLD]];
const HEAD: Box[] = [[-0.14, -0.1, -0.08, 0.28, 0.29, 0.3, COAT], [-0.1, -0.1, 0.2, 0.2, 0.18, 0.22, LIGHT], [-0.06, 0.02, 0.41, 0.12, 0.08, 0.04, INK], [-0.05, 0.08, 0.2, 0.1, 0.11, 0.05, DARK], [-0.035, 0.12, 0.22, 0.07, 0.07, 0.05, GLOW], ...two(0.13, 0.04, 0.09, 0.03, 0.1, 0.09, INK), ...two(0.145, 0.1, 0.13, 0.025, 0.04, 0.04, '#ffffff'), ...two(0.13, 0.09, -0.04, 0.2, 0.09, 0.08, DARK), ...two(0.16, 0.1, 0.0, 0.13, 0.05, 0.05, '#e9b8a0'), ...two(0.115, -0.05, -0.02, 0.04, 0.05, 0.36, '#6b4631'),
  ...two(0.05, 0.18, -0.03, 0.11, 0.2, 0.11, HORN2), ...two(0.09, 0.34, -0.08, 0.27, 0.11, 0.12, HORN), ...two(0.31, 0.36, -0.12, 0.12, 0.36, 0.12, HORN), ...two(0.35, 0.66, -0.2, 0.26, 0.11, 0.12, HORN), ...two(0.53, 0.68, -0.22, 0.11, 0.28, 0.11, HORN), ...two(0.32, 0.72, -0.2, 0.11, 0.34, 0.11, HORN2), ...two(0.14, 0.38, 0.0, 0.11, 0.1, 0.28, HORN), ...two(0.14, 0.4, 0.19, 0.11, 0.24, 0.11, HORN), ...two(0.42, 0.46, -0.1, 0.16, 0.1, 0.11, HORN2), ...two(0.5, 0.5, -0.1, 0.1, 0.14, 0.1, HORN2),
  ...two(0.13, 0.43, -0.12, 0.17, 0.08, 0.16, MOSS), ...two(0.29, 0.52, -0.14, 0.15, 0.11, 0.16, MOSS2), ...two(0.38, 0.75, -0.22, 0.14, 0.06, 0.15, MOSS), ...two(0.4, 0.26, -0.1, 0.06, 0.14, 0.06, MOSS2), ...two(0.52, 0.94, -0.23, 0.13, 0.13, 0.13, TIP), ...two(0.31, 1.04, -0.21, 0.13, 0.13, 0.13, TIP), ...two(0.13, 0.62, 0.18, 0.13, 0.13, 0.13, TIP), ...two(0.49, 0.62, -0.11, 0.12, 0.1, 0.12, TIP)];
const TAIL: Box[] = [[-0.07, -0.16, -0.12, 0.14, 0.2, 0.13, LIGHT], [-0.06, 0.0, -0.13, 0.12, 0.05, 0.12, DARK]];
const thigh = (w: number): Box[] => [[-w / 2, -0.26, -0.13, w, 0.36, 0.27, COAT], [-w / 2 + 0.02, -0.46, -0.08, w - 0.04, 0.22, 0.17, DARK]], SHIN: Box[] = [[-0.06, -0.38, -0.06, 0.12, 0.42, 0.12, LEG], [-0.065, -0.3, -0.065, 0.13, 0.05, 0.13, GLOW], [-0.08, -0.5, -0.07, 0.16, 0.13, 0.18, HOOF]];
/** front left, front right, back left, back right: when each foot falls, trotting and galloping (share of a stride) */
const TROT = [0, 0.5, 0.5, 0], RUN = [0.46, 0.6, 0, 0.13];
const DUST: Record<number, string[]> = { [B.sand]: ['#f5dfa6', '#e2c281'], [B.snow]: ['#ffffff', '#d3e2f2'], [B.grass]: ['#8fc455', '#cbbf9a', '#a8a08a'], [B.forest]: ['#6fae4c', '#a8a08a'], [B.grave_turf]: ['#9aa88a', '#5b4750'], [B.lush_turf]: ['#5fbf6e', '#7a4a4a'], [B.gold_turf]: ['#f0d070', '#c98f4a'], [B.myco_turf]: ['#7a7ae0', '#9ff0e0'], [B.ash_sand]: ['#9a8f92', '#5c525a'], [B.ice]: ['#ffffff', '#a9def0'], [B.mud]: ['#8a7660', '#50423c'] }, DUST0 = ['#cbbf9a', '#a8a08a'], SPRAY = ['#bfeaf0', '#7fc4d6', '#eafcff'], MOTES = ['#9ff5e0', '#e4fff8', '#a8e05f'];

/** The animal itself, posed from its speed. */
class Stag {
  root = new THREE.Group(); body = new THREE.Group(); mat = bodyMat(); /** where the back is compared to standing still */ bob = 0; pitch = 0; private neck = new THREE.Group(); private head = new THREE.Group(); private tail = new THREE.Group(); private hips: THREE.Group[] = []; private knees: THREE.Group[] = []; ph = 0; private run = 0; private go = 0; private air = 0; private ear = 0;
  constructor() {
    const put = (o: THREE.Group, b: Box[]) => { const m = new THREE.Mesh(boxGeo(b), this.mat); m.castShadow = m.receiveShadow = true; o.add(m); };
    put(this.body, BODY); put(this.neck, NECK); put(this.head, HEAD); put(this.tail, TAIL); this.neck.position.set(0, 0.16, 0.5); this.head.position.set(0, 0.62, 0.2); this.tail.position.set(0, 0.14, -0.72); this.neck.add(this.head); this.body.add(this.neck, this.tail);
    for (let i = 0; i < 4; i++) { const hip = new THREE.Group(), knee = new THREE.Group(), s = i % 2 ? -1 : 1; put(hip, thigh(i < 2 ? 0.17 : 0.2)); put(knee, SHIN); hip.position.set(s * 0.16, -0.09, i < 2 ? 0.43 : -0.5); knee.position.y = -0.46; hip.add(knee); this.body.add(hip); this.hips.push(hip); this.knees.push(knee); }
    this.body.position.y = MIDDLE; this.root.add(this.body); this.root.scale.setScalar(SIZE);
  }
  /** v = speed over ground, air = in the middle of a jump, vy = rising or falling */
  pose(dt: number, t: number, v: number, air: boolean, vy: number) {
    const e = Math.min(1, dt * 9); this.run += (clamp((v - 3.4) / 2.6, 0, 1) - this.run) * e; this.go += (clamp(v / 1.6, 0, 1) - this.go) * Math.min(1, dt * 12); this.air += ((air ? 1 : 0) - this.air) * Math.min(1, dt * 14); this.ph = (this.ph + dt * (v / (2.2 + this.run * 2.0))) % 1;
    const r = this.run, g = this.go * (1 - this.air), A = 0.42 + r * 0.42, K = 0.75 + r * 0.75, u = this.ph * TAU, J = this.air;
    for (let i = 0; i < 4; i++) {
      const a = (this.ph - (TROT[i] + (RUN[i] - TROT[i]) * r)) * TAU, front = i < 2, s = Math.sin(a), hip = -Math.cos(a) * A * g + (front ? -0.1 : 0.12) * r * g, knee = Math.max(0, -s) * K * g; // stance: front to back. swing: folded, back to front
      this.hips[i].rotation.x = hip + J * (front ? -1.15 + (i % 2) * 0.25 : 0.85 - (i % 2) * 0.2); this.knees[i].rotation.x = knee * (front ? 1.15 : 0.95) + J * (front ? 1.5 : 0.35);
    }
    const lope = Math.sin(u - 0.6), breath = Math.sin(t * 1.9) * 0.012; this.bob = (r * lope * 0.085 + (1 - r) * Math.abs(Math.sin(u)) * 0.045 - r * 0.05) * g + breath * (1 - g); this.pitch = r * Math.sin(u + 0.7) * 0.085 * g + J * clamp(-vy * 0.055, -0.34, 0.3);
    this.body.position.y = MIDDLE + this.bob; this.body.rotation.x = this.pitch;
    this.neck.rotation.x = 0.12 * (1 - r) + r * 0.42 - this.pitch * 1.3 + Math.sin(u + 1.4) * 0.09 * r * g + Math.sin(t * 1.1) * 0.03 * (1 - g); this.head.rotation.x = -0.1 - r * 0.3 - this.pitch * 0.3 + Math.sin(t * 1.3) * 0.03; this.ear = Math.sin(t * 0.7) > 0.55 ? 1 : 0; this.head.rotation.y = (1 - g) * Math.sin(t * 0.55) * 0.3; this.head.rotation.z = (1 - g) * this.ear * Math.sin(t * 9) * 0.04; this.tail.rotation.x = 0.25 + r * 0.75 + Math.sin(t * (4 + r * 9)) * 0.14;
  }
  /** World position of an antler tip, for motes of light. */
  horn(out: THREE.Vector3, side: number) { return this.head.localToWorld(out.set(side * 0.56, 1.1, -0.18)); }
}

type State = 'none' | 'call' | 'come' | 'ride' | 'leave';
export class Mount {
  riding = false; private st: State = 'none'; private t = 0; private stag: Stag | null = null; private pos = new THREE.Vector3(); private yaw = 0; private vy = 0; private hop = 0; private hp = 0; private roof = 0; private step = 0; private far = 0; private v = 0; private drop = 0; private v3 = new THREE.Vector3(); private mote = 0;
  /** a tame animal under the saddle instead of the stag */ beast: Animal | null = null; /** -1..1, what the player pushes against the tilt; read by game.ts every frame */ push = 0; private hold: Balance | null = null; private rush = 0; private rest = 0; private paws = 0; private dir = 0; private axis = new THREE.Vector3(); private gait = 0;
  constructor(private g: Game, private wild: Wildlife, private can: { /** everything a charge runs into: trees for the elephant, rock for the Mosshorn. True if something broke */ crash(x: number, y: number, z: number, dx: number, dz: number, what: 'tree' | 'rock'): boolean }) { wild.onRide = a => this.board(a); }
  /** x walking speed while riding */
  get speed() { return !this.riding ? 1 : this.beast ? STEEDS[this.beast.id].speed * (this.rush > 0 ? (this.beast.id === 'horse' ? 1.5 : 1.7) : 1) : 1.75; }
  /** it is trying to throw the rider: no steering now */ get bucking() { return !!this.hold; }
  /** what the attack button would do */ get verb() { return this.beast ? STEEDS[this.beast.id].verb : null; }

  /* ---------- somebody from the herd ---------- */
  private board(a: Animal) {
    const g = this.g, h = g.hero, p = h.pos; if (!a.rec || a.baby || this.riding || g.hp <= 0) return; if (this.st !== 'none') this.gone();
    if (g.world.ceilingAt(p.x, p.y, p.z) < p.y + this.seat(a) + 1.2) { g.sfx('deny', 0.6); g.say('Lumi: You would fit. Your head would not. Outside first.', 3.5); return; }
    this.beast = a; this.riding = true; a.ridden = true; a.rk = 0; this.hop = this.roof = this.rush = this.rest = 0; h.cancel(); h.riding = 0.06; h.yaw = a.yaw; this.drop = 0; g.sfx('jump', 0.5); g.sfx('equip', 0.5); this.hold = a.rec.sad === 2 ? null : new Balance(STEEDS[a.id]); this.dir = a.yaw; if (this.hold) { g.sfx(a.k.sfx, a.k.vol + 0.25, a.x, a.z); a.sq = 1; }
    else if (!g.save.flags['l:steed']) { g.save.flags['l:steed'] = 1; g.say('Lumi: Your attack button does something else up here. Try it. The same button that got us up gets us down.', 5); }
  }
  private seat(a: Animal) { return Math.max(0.3, saddleOf(a.id, a.v).y * a.size - 0.53); }
  private unboard(quiet: boolean, flung = false) {
    const g = this.g, h = g.hero, a = this.beast!; this.beast = null; this.riding = false; this.hold?.end(); this.hold = null; this.rush = 0; this.drop = h.riding; h.rideLean = h.rideBob = 0; h.root.quaternion.identity(); this.wild.settleHere(a); if (!quiet) g.sfx('jump', 0.4);
    if (flung) { const s = this.axis.x, c = this.axis.z; h.push.set(s * 7, 0, c * 7); h.vy = 4.5; h.grounded = false; g.sfx('land', 0.8); g.shake(0.25); if (g.hp > 2) g.hurtHero(1, h.pos.x - s, h.pos.z - c, 7); this.wild.thrown(a); }
  }
  /** The attack button from up here. */
  act(): void {
    const g = this.g, h = g.hero, a = this.beast; if (!a || this.hold || this.rest > 0 || this.hop < 1) return; const q = STEEDS[a.id]; if (g.stamina < q.cost) { g.sfx('deny', 0.4); return; } if (!g.creative) g.stamina -= q.cost;
    g.sfx(a.k.sfx, a.k.vol + 0.15, a.x, a.z); a.sq = 0.5; if (a.id === 'bear') { this.maul(); return; } this.rush = a.id === 'horse' ? 1.8 : 0.75; this.rest = a.id === 'horse' ? 2.2 : 1.3; this.paws = 0; this.dir = h.yaw; g.sfx('dash', 0.5);
  }
  private maul() { const g = this.g, a = this.beast!, s = Math.sin(a.yaw), c = Math.cos(a.yaw); this.rest = 0.8; a.lunge = 0.2; g.sfx('bite', 0.6, a.x, a.z); g.bits.burst(a.x + s * 1.3, a.y + 0.8, a.z + c * 1.3, ['#ffffff', '#ffd0a3'], 8, 2.6); g.enemies.strike({ x: a.x, y: a.y, z: a.z, dirX: s, dirZ: c, reach: 2.7, arc: -0.1, dmg: 7 * (g.stats?.dmg ?? 1), kb: 5 }); this.wild.hitCircle(a.x + s * 1.4, a.z + c * 1.4, 0.8, 7); }
  private carry(dt: number) {
    const g = this.g, h = g.hero, p = h.pos, a = this.beast!, seat = this.seat(a); this.rest -= dt; if (a.gone || !a.rec) { this.unboard(true); return; }
    this.hop = Math.min(1, this.hop + dt / 0.36); a.rk = this.hop; const u = this.hop, k = u * u * (3 - 2 * u); a.lunge = Math.max(0, a.lunge - dt); h.riding = Math.max(0.06, seat * k + Math.sin(u * Math.PI) * 0.55);
    this.roof = g.world.ceilingAt(p.x, p.y, p.z) < p.y + seat + 1 ? this.roof + dt : 0; if (g.hp <= 0 || h.swimming || this.roof > 0.5 || h.rolling > 0 || g.dreaming) { const low = this.roof > 0.5; this.unboard(g.hp <= 0); if (low) g.say('Lumi: Duck! ...Or get off. That also works.', 2.5); return; }
    if (this.hold) { // the first ride
      const b = this.hold, R = g.view.right, was = b.jolt, r = g.ui.open || u < 1 ? 'on' : b.step(dt, this.push); if (b.jolt > was) { a.sq = 0.8; g.sfx('land', 0.55, a.x, a.z); g.shake(0.1); g.bits.burst(a.x, a.y + 0.1, a.z, ['#cbbf9a', '#a8a08a'], 8, 2.4); if (Math.random() < 0.45) g.sfx(a.k.sfx, a.k.vol + 0.1, a.x, a.z); this.dir += b.side * (0.5 + Math.random() * 0.7); }
      const j = b.jolt, up = Math.sin((1 - j) * Math.PI) * (j > 0 ? 0.5 : 0); a.hop = up; a.tiltX = Math.sin(g.t * 9) * 0.1 + (j > 0 ? Math.cos((1 - j) * Math.PI) * 0.26 : 0); a.tiltZ = Math.sin(g.t * 7) * 0.07; h.yaw = this.dir; h.rideBob = up; h.rideLean = -a.tiltX * 0.8; h.root.quaternion.setFromAxisAngle(this.axis.set(-R.z, 0, R.x).normalize(), b.x * 0.55); b.draw(a.rec.name);
      if (r === 'held') { b.end(); this.hold = null; h.root.quaternion.identity(); a.hop = a.tiltX = a.tiltZ = 0; this.wild.broken(a); } else if (r === 'thrown') { this.axis.set(R.x * Math.sign(b.x), 0, R.z * Math.sign(b.x)).normalize(); this.unboard(true, true); } return;
    }
    const v = h.speed, air = !h.grounded; this.gait += dt * (4 + Math.min(9, v) * 1.5); const bob = v > 0.3 && !air ? Math.abs(Math.sin(this.gait)) * 0.06 * (a.id === 'elephant' ? 0.7 : 1.2) : 0; a.hop = bob; h.rideBob = bob; a.tiltX = air ? clamp(-h.vy * 0.03, -0.25, 0.25) : this.rush > 0 && a.id !== 'horse' ? 0.1 : 0; h.rideLean = clamp((v - 4) * 0.04, 0, 0.22) + (air ? 0.1 : 0);
    this.far += v * dt; if (this.far >= 10) { this.far -= 10; g.log?.('ride:m', 10); }
    if (!air && v > 1.5 && (this.step -= dt * v) <= 0) { this.step = a.id === 'horse' ? 2.1 : 2.6; g.sfx(a.id === 'horse' ? 'gallop' : 'step_grass', a.id === 'horse' ? 0.4 : 0.7, a.x, a.z); if (v > 5) g.bits.burst(a.x, a.y + 0.1, a.z, DUST[g.world.get(Math.floor(a.x), Math.floor(a.y - 0.5), Math.floor(a.z))] ?? DUST0, 4, 1.5); }
    if (this.rush > 0) { this.rush -= dt; if (a.id !== 'horse') { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); h.push.set(s * 7, 0, c * 7); if ((this.paws -= dt) <= 0) { this.paws = 0.09; if (this.can.crash(p.x, p.y, p.z, s, c, a.id === 'elephant' ? 'tree' : 'rock')) { g.shake(0.16); a.sq = 0.4; } g.enemies.strike({ x: p.x, y: p.y, z: p.z, dirX: s, dirZ: c, reach: 2.2, arc: 0.1, dmg: a.id === 'elephant' ? 2 : 2.5, kb: 9 }); } } }
    else if (a.id === 'bear' && this.rest <= 0 && !g.ui.open) { const e = g.enemies.nearest(p.x, p.z, 2.5); if (e && Math.abs(e.y - p.y) < 2) { a.yaw = Math.atan2(e.x - p.x, e.z - p.z); this.maul(); this.rest = 1.2; } } // it does not wait to be asked
  }

  /** The whistle: come here, or thank you, that will be all. */
  toggle(): void {
    const g = this.g; if (this.hold) return; if (this.riding) { this.dismount(); return; } if (this.st === 'call' || this.st === 'come') return;
    const no = this.refuse(); if (no) { g.sfx('deny', 0.6); g.say('Lumi: ' + no, 3.5); return; }
    g.sfx('whistle'); const h = g.hero, p = h.pos; for (let i = 0; i < 7; i++) g.bits.spark(p.x + Math.sin(h.yaw) * 0.4, h.visY + 1.25, p.z + Math.cos(h.yaw) * 0.4, Math.sin(h.yaw + rnd(-0.7, 0.7)) * 2.4, rnd(0.6, 1.8), Math.cos(h.yaw + rnd(-0.7, 0.7)) * 2.4, MOTES[i % 3], 0.6, 0.09);
    if (h.riding > 0) h.riding = 0; this.drop = 0; this.st = 'call'; this.t = 0;
  }
  private refuse(): string | null {
    const g = this.g, p = g.hero.pos; if (g.hp <= 0) return 'Rest first.'; if (g.underground > 0.5) return 'Antlers and ceilings do not mix. Outside, maybe.'; if (g.hero.swimming) return 'He is a stag, not a boat.'; if (g.enemies.boss) return 'He heard that roar. He is not coming.';
    if (g.world.ceilingAt(p.x, p.y, p.z) < H) return 'Not indoors. He has opinions about furniture.';
    for (const s of g.world.structures(p.x, p.z, 24)) { const id = ({ keep: 'warden', galleon: 'widow', nest: 'dragon' } as Record<string, 'warden' | 'widow' | 'dragon'>)[s.kind]; if (id && !g.save.bosses.includes(id) && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 3) return 'Something big lives here. He can smell it. So can I.'; } return null;
  }
  /** Get off. The stag bounds away and fades. quiet = no sound. */
  dismount(quiet = false): void {
    if (this.beast) { this.unboard(quiet); return; }
    if (this.st === 'call') { this.st = 'none'; return; } if (this.st === 'come') { this.leave(this.yaw + 2.4); return; } if (!this.riding) return;
    const g = this.g, h = g.hero; this.riding = false; this.drop = h.riding; h.rideLean = 0; this.leave(h.yaw + (Math.random() < 0.5 ? 0.6 : -0.6)); if (!quiet) { g.sfx('jump', 0.4); g.sfx('gallop', 0.6); g.bits.burst(this.pos.x, this.pos.y + 0.1, this.pos.z, this.dust(), 9, 2); }
  }
  private leave(yaw: number) { this.st = 'leave'; this.t = 0; this.yaw = yaw; this.vy = 5.2; }
  private gone() { if (this.stag) this.g.scene.remove(this.stag.root); this.st = 'none'; }
  private dust() { const p = this.pos, w = this.g.world; return p.y < WATER_Y + 0.05 && w.isWater(Math.floor(p.x), Math.floor(p.z)) ? SPRAY : DUST[w.get(Math.floor(p.x), Math.floor(p.y - 0.5), Math.floor(p.z))] ?? DUST0; }
  /** What he would stand on: the ground, or the water, which he crosses because nobody told him not to. */
  private ground(x: number, z: number, y: number) { const w = this.g.world, f = w.floorAt(x, y + 2.3, z); return f < SEA && w.isWater(Math.floor(x), Math.floor(z)) ? WATER_Y - 0.12 : f; }

  /** Pick the clearest way in, starting just outside the picture. */
  private appear() {
    const g = this.g, p = g.hero.pos, v = Math.max(8, g.view.dist) * 0.42, w = Math.max(6, v * innerWidth / innerHeight), h = Math.max(8, v / 0.6), R = g.view.right; let best = 1e9, bx = p.x, bz = p.z + 14; const off = Math.random() * TAU;
    for (let i = 0; i < 16; i++) {
      const a = off + (i / 16) * TAU, sx = Math.sin(a), sz = Math.cos(a), across = Math.abs(sx * R.x + sz * R.z), along = Math.sqrt(Math.max(0, 1 - across * across)), r = clamp(Math.min(w / Math.max(0.01, across), h / Math.max(0.01, along)) + 2, 9, 19); let bad = Math.random() * 1.5, y = p.y;
      for (let d = 1; d <= r; d++) { const x = p.x + sx * d, z = p.z + sz * d, f = this.ground(x, z, Math.min(H - 4, y + 3)), q = g.world.propAt(Math.floor(x), Math.floor(z)); bad += Math.abs(f - y) > 1.1 ? 4 * Math.abs(f - y) : 0; if (f < SEA) bad += 0.6; if (q && SOLID_PROP[q.type]) bad += 2.5; y = f; }
      if (bad < best) { best = bad; bx = p.x + sx * r; bz = p.z + sz * r; }
    }
    this.stag ??= new Stag(); this.pos.set(bx, this.ground(bx, bz, Math.min(H - 4, p.y + 6)), bz); this.yaw = Math.atan2(p.x - bx, p.z - bz); this.vy = 0; this.v = 13; this.stag.mat.u.uFade.value = 0; g.scene.add(this.stag.root); this.st = 'come'; this.t = 0;
  }

  /** Every frame, after hero.animate, also while a window is open. */
  update(dt: number): void {
    const g = this.g, h = g.hero, p = h.pos; if (this.drop > 0) { this.drop = Math.max(0, this.drop - dt * 4.4); if (!this.riding) { h.riding = this.drop; h.rideBob = 0; } } if (this.beast) { this.carry(dt); return; } if (this.st === 'none') return; this.t += dt;
    if (this.st === 'call') { if (this.t > 0.42) { if (this.refuse()) this.st = 'none'; else this.appear(); } return; }
    const s = this.stag!, q = this.pos, hurt = g.hp < this.hp; this.hp = g.hp; let air = false, vy = 0;
    if (this.st === 'come') {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); s.mat.u.uFade.value = Math.min(1, this.t * 3.2); this.v = clamp(d * 4.2, 3, 13); const m = Math.min(d, this.v * dt); if (d > 0.01) { q.x += (dx / d) * m; q.z += (dz / d) * m; if (d > 0.5) this.turn(Math.atan2(dx, dz), dt * 9); } air = this.walkY(dt); vy = this.vy;
      if (this.refuse()) { this.leave(this.yaw + 2.4); return; } if (d > 40 || this.t > 7) { q.set(p.x, p.y, p.z); }
      if (d < 1.25 && Math.abs(q.y - p.y) < 2.2 && h.grounded && !g.ui.open && h.rolling <= 0) this.mountUp();
    } else if (this.st === 'ride') {
      const nx = h.root.position.x, nz = h.root.position.z; this.hop = Math.min(1, this.hop + dt / 0.36); const u = this.hop, k = u * u * (3 - 2 * u); this.v = h.speed; q.x += (nx - q.x) * (u < 1 ? k : 1); q.z += (nz - q.z) * (u < 1 ? k : 1); q.y += (h.root.position.y - q.y) * (u < 1 ? k : 1); this.yaw = h.body.rotation.y; air = !h.grounded; vy = h.vy;
      h.riding = Math.max(0.06, SEAT * k + Math.sin(u * Math.PI) * 0.55); this.far += h.speed * dt; if (this.far >= 10) { this.far -= 10; g.log?.('ride:m', 10); }
      this.roof = g.world.ceilingAt(p.x, p.y, p.z) < p.y + 5 ? this.roof + dt : 0; const scene = g.ui.open && !!document.querySelector('#ui .dlg,#ui .cards,#ui .title:not(.bye)');
      if (hurt || h.swimming || g.hp <= 0 || g.underground > 0.5 || g.enemies.boss || this.roof > 0.45 || h.inv > 3 || h.rolling > 0 || scene) { this.dismount(g.hp <= 0 || scene); }
    } else { // leaving
      this.v = 11; q.x += Math.sin(this.yaw) * this.v * dt; q.z += Math.cos(this.yaw) * this.v * dt; air = this.walkY(dt); vy = this.vy; const f = clamp((1.35 - this.t) / 0.7, 0, 1); s.mat.u.uFade.value = f; if (f < 1 && Math.random() < dt * 60) g.bits.spark(q.x + rnd(-0.5, 0.5), q.y + rnd(0.5, 2.2), q.z + rnd(-0.5, 0.5), 0, rnd(0.5, 1.4), 0, MOTES[Math.floor(Math.random() * 3)], 0.7, 0.1); if (f <= 0) { this.gone(); return; }
    }
    const a = s.ph; s.pose(dt, g.t, this.v, air, vy); s.root.position.copy(q); s.root.rotation.y = this.yaw; s.mat.u.uTint.value.set(0.5, 0.86, 0.82, 0.24 * g.night); /* a little moonlight of his own */ if (this.riding) { h.rideBob = s.bob * SIZE * Math.min(1, this.hop); h.rideLean = clamp((this.v - 4) * 0.045, 0, 0.2) + s.pitch * 0.6 + (air ? 0.12 : 0); }
    if (!air && this.v > 1.5) { // hooves: back pair, then front pair
      const beat = Math.floor(s.ph * 2 + 0.7), was = Math.floor(a * 2 + 0.7); if (beat !== was) { const wet = this.dust(), far = this.st === 'ride' ? 1 : 0.7; g.sfx('gallop', (this.v > 4 ? 0.42 : 0.24) * far, q.x, q.z); if (this.v > 4) { const b = beat % 2 ? -0.55 : 0.4; g.bits.burst(q.x + Math.sin(this.yaw) * b, q.y + 0.55, q.z + Math.cos(this.yaw) * b, wet, wet === SPRAY ? 5 : 3, 1.3); if (wet === SPRAY) g.sfx('splash', 0.16, q.x, q.z); } }
    }
    if ((this.mote -= dt) < 0) { this.mote = this.v > 4 ? 0.09 : 0.3; const v = s.horn(this.v3, Math.random() < 0.5 ? 1 : -1); g.bits.spark(v.x, v.y, v.z, rnd(-0.2, 0.2), rnd(0.1, 0.5), rnd(-0.2, 0.2), MOTES[Math.random() < 0.6 ? 0 : 1], 0.7, 0.07); }
  }
  private turn(to: number, k: number) { const d = to - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }
  /** Fall, land, and leap whatever is in the way. Returns true while off the ground. */
  private walkY(dt: number): boolean {
    const q = this.pos, f = this.ground(q.x, q.z, q.y), ahead = this.ground(q.x + Math.sin(this.yaw) * 1.3, q.z + Math.cos(this.yaw) * 1.3, q.y), on = q.y <= f + 0.02 && this.vy <= 0; if (on && ahead > q.y + 0.4 && ahead < q.y + 3) this.vy = 5.4 + (ahead - q.y) * 1.5; else if (!on) this.vy -= 21 * dt; else this.vy = 0;
    q.y += this.vy * dt; if (q.y < f) { q.y += (f - q.y) * Math.min(1, dt * 18); if (this.vy < 0) { this.vy = 0; } } return q.y > f + 0.12;
  }
  private mountUp() {
    const g = this.g, h = g.hero; this.st = 'ride'; this.riding = true; this.t = this.hop = this.roof = 0; this.hp = g.hp; h.cancel(); if (h.speed < 0.5) h.yaw = this.yaw; h.riding = 0.06; g.sfx('jump', 0.5); g.sfx('equip', 0.5); g.bits.sparkle(this.pos.x, this.pos.y + 1.7, this.pos.z, MOTES, 14, 2.4);
    if (!g.save.flags.stag) { g.save.flags.stag = 1; g.say('Lumi: He says hello. Well. He breathed on me. Same thing.', 4.5); g.xp?.(10); }
  }
}
