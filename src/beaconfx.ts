// Beacons: the living flame and its column of light, the smouldering dead ones, and the big moment when one is lit.
import * as THREE from 'three';
import type { Game, Structure } from './api';
import { Birds, Cloud, rnd } from './ambience';
import { H, WATER_Y, clamp, smooth } from './world';
import { uniforms } from './pixel';

const TAU = Math.PI * 2, FLAME = 1.9, CHARGE = 2.3, BURST = 2.62, DONE = 6; // seconds: sparks gather, everything holds its breath, light
const col = (h: string) => new THREE.Color(h), GOLD = col('#ffc24d'), PALE = col('#fff3c8'), HOT = col('#ffffff'), ORANGE = col('#ff8a3a'), DEEP = col('#c4552a'), SKY = col('#9fe4ff'), COAL = col('#3a2550'), GLOOM = col('#170c2c'), GLOOM2 = col('#2b1647'), VIOLET = col('#9a5cff'), SMOKE = col('#2a2140');
const PETAL = ['#ff7a95', '#ffd65c', '#ffffff', '#b48cff', '#7fc8ff'].map(col), STEM = col('#5fae48'), LANT = [col('#ffc65e'), col('#fff2c4')], CAP = col('#a8502a');

/* light column: two nested square shafts, brightest at the base, with bands of light climbing up */
const shaft = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), idx = shaft.index!; shaft.setIndex([...Array.from(idx.array).slice(0, 12), ...Array.from(idx.array).slice(24)]); // no top or bottom
const shaftMat = (k: number) => new THREE.ShaderMaterial({
  uniforms: { uTime: uniforms.uTime, uNight: uniforms.uNight, uK: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float vY;varying vec3 vN;void main(){vY=position.y;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float uTime,uNight,uK;varying float vY;varying vec3 vN;void main(){float y=floor(vY*150.)/150.;float f=pow(1.-y,1.7)*(.82+.18*sin(y*60.-uTime*3.2)*sin(y*23.-uTime*1.7));f*=.25+.75*smoothstep(.02,.09,y);gl_FragColor=vec4(mix(vec3(1.,.66,.26),vec3(1.,.9,.62),y)*f*uK*(.62+uNight*.55)*(abs(vN.x)>.5?.82:1.),1.);}`,
});
/** one flat blade of light, fading to nothing at its tip */
function rayGeo() { const g = new THREE.BufferGeometry(), p: number[] = [], c: number[] = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, w = i % 2 ? 0.05 : 0.085, L = i % 2 ? 2.3 : 3.6; for (const [r, d, k] of [[0.3, -w * 0.5, 0.75], [0.3, w * 0.5, 0.75], [L, w * 1.5, 0], [0.3, -w * 0.5, 0.75], [L, w * 1.5, 0], [L, -w * 1.5, 0]]) { p.push(Math.sin(a + d) * r, 0, Math.cos(a + d) * r); c.push(k, k * 0.72, k * 0.32); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }

interface Beacon { s: Structure; lit: boolean; grow: number; /** 0..1, eases after lighting */ boost: number; root: THREE.Group; inner: THREE.Mesh; outer: THREE.Mesh; rays: THREE.Mesh; seed: number; chill: number }
interface Show { b: Beacon; t: number; boom: boolean; wave: number; done: () => void; ended: boolean; sparks: { a: number; r: number; y: number; w: number; d: number }[]; blooms: { x: number; y: number; z: number; r: number; t: number; c: number; s: number }[]; lamps: { x: number; y: number; z: number; v: number; d: number; a: number }[]; ring: Float32Array; shook: number }
interface Puff { x: number; y: number; z: number; t: number; s: number }

export class BeaconFx {
  private all = new Map<string, Beacon>(); private shows: Show[] = []; private glow: Cloud; private add: Cloud; private halo: Cloud; private mist: Cloud; private clouds: Cloud[]; private solid: Cloud; private birds = new Birds(); private light = new THREE.PointLight('#ffb65c', 0, 15, 1.3); private rayG = rayGeo(); private t = 0; private puffs: Puff[] = []; private puffT = 0;
  private matIn = shaftMat(0.75); private matOut = shaftMat(0.34); private matRay = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  constructor(private g: Game) { const s = g.scene; this.glow = new Cloud(s, 'glow', 420); this.add = new Cloud(s, 'add', 420); this.halo = new Cloud(s, 'halo', 60); this.mist = new Cloud(s, 'mist', 30); this.solid = new Cloud(s, 'solid', 340); this.clouds = [this.glow, this.add, this.halo, this.mist, this.solid]; s.add(this.light); }

  private get(s: Structure): Beacon {
    let b = this.all.get(s.id); if (b) return b; const root = new THREE.Group(), m = (g: THREE.BufferGeometry, k: THREE.Material) => { const q = new THREE.Mesh(g, k); q.renderOrder = 4; root.add(q); return q; };
    b = { s, lit: false, grow: 0, boost: 0, root, inner: m(shaft, this.matIn), outer: m(shaft, this.matOut), rays: m(this.rayG, this.matRay), seed: Math.random() * 9, chill: 1 }; root.position.set(s.x, s.y + FLAME, s.z); root.visible = false; this.g.scene.add(root); this.all.set(s.id, b); return b;
  }
  /** Safe to call as often as you like. */
  setLit(s: Structure, on: boolean) { const b = this.get(s); if (this.shows.some(q => q.b === b && !q.ended)) return; if (b.lit !== on) { b.lit = on; b.grow = 0; } }

  /** The spectacle. Needs update(dt) to keep running; resolves after about six seconds. */
  ignite(s: Structure): Promise<void> {
    const b = this.get(s), g = this.g; if (this.shows.some(q => q.b === b && !q.ended)) return Promise.resolve(); g.sfx('beacon_charge'); b.lit = false;
    return new Promise(done => {
      const sparks = Array.from({ length: 120 }, (_, i) => ({ a: Math.random() * TAU, r: rnd(7, 17), y: rnd(-0.5, 6), w: rnd(2.2, 4.2) * (i % 9 ? 1 : -1), d: rnd(0, 0.95) }));
      this.shows.push({ b, t: 0, boom: false, wave: 0, done, ended: false, sparks, blooms: [], lamps: [], ring: new Float32Array(168).fill(s.y), shook: 0 });
    });
  }
  private top(x: number, z: number) { const w = this.g.world; return w.isWater(Math.floor(x), Math.floor(z)) ? WATER_Y : w.floorAt(x, H, z); }

  update(dt: number) {
    const g = this.g, h = g.hero.pos; if (!(dt >= 0)) return; this.t += dt; for (const c of this.clouds) c.begin();
    let best: Beacon | null = null, bd = 34;
    for (const b of this.all.values()) {
      const d = Math.hypot(b.s.x - h.x, b.s.z - h.z), far = d > 46; if (d > 150) { g.scene.remove(b.root); this.all.delete(b.s.id); continue; }
      b.root.visible = b.lit && !far && !(g.underground > 0.5); if (far) continue; if (b.lit) { b.grow = Math.min(1, b.grow + dt * 1.6); b.boost = Math.max(0, b.boost - dt * 0.75); this.flame(b); if (d < bd) { bd = d; best = b; } } else if (!this.shows.some(q => q.b === b)) this.dead(b, dt, 1);
    }
    const show = this.shows.find(q => !q.ended && !q.boom); if (show) { const p = clamp(show.t / CHARGE, 0, 1); this.light.position.set(show.b.s.x, show.b.s.y + FLAME + 0.6, show.b.s.z); this.light.color.copy(SKY); this.light.intensity = show.t < CHARGE ? p * p * 26 : 2; this.light.distance = 14; }
    else if (best) { const s = best.s; this.light.position.set(s.x, s.y + FLAME + 0.7, s.z); this.light.color.copy(GOLD); this.light.distance = 15 + best.boost * 16; this.light.intensity = (8 + g.night * 22) * best.grow * (1 + Math.sin(this.t * 11) * 0.05 + Math.sin(this.t * 17) * 0.04) + best.boost * 90; } else this.light.intensity = 0;
    for (let i = this.shows.length - 1; i >= 0; i--) if (this.run(this.shows[i], dt)) this.shows.splice(i, 1);
    this.smoke(dt); if (this.birds.l.length) this.birds.update(dt, this.solid, h.y); for (const c of this.clouds) c.end();
  }

  /* ---------- a burning beacon ---------- */
  private flame(b: Beacon) {
    const t = this.t + b.seed, { x, y, z } = b.s, Y = y + FLAME, e = b.grow, over = e < 1 ? 1 + Math.sin(e * Math.PI) * 0.6 : 1, k = b.boost, fl = (n: number) => 1 + Math.sin(t * 9 + n * 2.1) * 0.13 + Math.sin(t * 15.3 + n) * 0.08;
    const wide = 1 + k * k * 5; b.inner.scale.set(0.42 * wide * e, 34 * Math.min(1, e * 2.5), 0.42 * wide * e); b.outer.scale.set(1.35 * wide * e, 30 * Math.min(1, e * 2.5), 1.35 * wide * e); b.inner.rotation.y = 0.4; b.outer.rotation.y = t * 0.25; b.rays.rotation.y = -t * 0.45; b.rays.position.y = 0.45; b.rays.scale.setScalar((0.9 + 0.1 * Math.sin(t * 2)) * over * (1 + k * 2));
    // blocky fire: stacked boxes that sway more toward the tip
    const S = over * (1 + k * 0.7), tier = (h: number, w: number, d: number, c: THREE.Color, n: number, kk = 1) => { const q = Math.sin(t * 6 + n) * 0.05 * h; this.glow.add(x + q, Y + h * S, z - q * 0.7, w * fl(n) * S, d * S, w * fl(n + 3) * S, c, kk, t * 0.5 + n * 0.35); };
    tier(0.1, 0.78, 0.3, ORANGE, 1); tier(0.34, 0.68, 0.34, ORANGE, 2); tier(0.42, 0.52, 0.5, GOLD, 3, 1.1); tier(0.72, 0.42, 0.34, GOLD, 4, 1.1); tier(0.5, 0.3, 0.62, PALE, 5, 1.3); tier(1.0, 0.24, 0.3, ORANGE, 6); tier(1.24, 0.13, 0.2, DEEP, 7, 1.2);
    for (let i = 0; i < 3; i++) this.halo.add(x, Y + 0.5, z, 1.7 + i * 1.3, 1.7 + i * 1.3, 1.7 + i * 1.3, GOLD, 0.15 * fl(i) * e);
    for (let i = 0; i < 9; i++) { const u = (t * 0.55 + i * 0.37) % 1, a = i * 2.4 + t * 0.6, r = 0.3 + u * 0.35; const s = 0.13 * (1 - u); this.glow.add(x + Math.sin(a) * r, Y + 0.7 + u * 2.6, z + Math.cos(a) * r, s, s, s, i % 3 ? GOLD : PALE, 1.1, a); } // embers going up
    for (let i = 0; i < 10; i++) { const o = i % 2 ? 1 : -1, a = t * (0.9 + (i % 3) * 0.17) * o + (i / 10) * TAU, r = 1.15 + (i % 3) * 0.28, q = Y + 0.45 + Math.sin(a * 1.5 + i) * 0.55, s = 0.075 + (i % 3) * 0.02; this.glow.add(x + Math.sin(a) * r * e, q, z + Math.cos(a) * r * e, s, s, s, i % 4 ? PALE : SKY, 1.2, a); this.halo.add(x + Math.sin(a - 0.1 * o) * r * e, q, z + Math.cos(a - 0.1 * o) * r * e, 0.34, 0.34, 0.34, GOLD, 0.4); }
  }

  /* ---------- a dead one ---------- */
  private dead(b: Beacon, dt: number, k: number) {
    const t = this.t + b.seed, { x, y, z } = b.s, Y = y + FLAME, beat = 0.5 + 0.5 * Math.sin(t * 1.7) ** 3; b.chill = k; if (k <= 0.01) return;
    // one last coal, breathing
    this.glow.add(x, Y + 0.02, z, 0.42, 0.16, 0.42, COAL, 1, 0.4); this.glow.add(x + 0.05, Y + 0.1, z, 0.2, 0.12, 0.2, VIOLET, 0.5 + beat * 0.9, 0.9); this.glow.add(x - 0.12, Y + 0.08, z + 0.1, 0.1, 0.09, 0.1, ORANGE, 0.4 + beat * 0.8); for (let i = 0; i < 2; i++) this.halo.add(x, Y + 0.12, z, 1.1 + i * 1.2, 1.1 + i * 1.2, 1.1 + i * 1.2, VIOLET, (0.14 + beat * 0.16) * k);
    // arms of the Dark that grow out of the ground, wrap the pillar and feel for the coal
    for (let j = 0; j < 6; j++) { const a0 = (j / 6) * TAU + b.seed, n = 13, tall = FLAME * (j % 2 ? 1.25 : 0.85) * k; for (let i = 0; i < n; i++) { const u = i / (n - 1), a = a0 + u * 2.1 + Math.sin(t * 0.8 + j + u * 2) * 0.28 * u, r = 1.75 - u * (j % 2 ? 1.0 : 0.3) + Math.sin(t * 1.3 + j * 2 + u * 5) * 0.12 * u, s = (0.38 - u * 0.27) * (0.4 + 0.6 * k), tip = i > n - 3; this.solid.add(x + Math.sin(a) * r, y + u * tall + Math.sin(t * 1.1 + j) * 0.1 * u, z + Math.cos(a) * r, s, tall / n + 0.12, s, tip ? VIOLET : i % 3 ? GLOOM : GLOOM2, tip ? 0.55 + beat * 0.6 : 1, a + u); } }
    if ((this.puffT -= dt) < 0 && this.puffs.length < 24) { this.puffT = 0.34; this.puffs.push({ x: x + rnd(-0.1, 0.1), y: Y + 0.2, z: z + rnd(-0.1, 0.1), t: 0, s: rnd(0.2, 0.36) }); }
  }
  private smoke(dt: number) { for (let i = this.puffs.length - 1; i >= 0; i--) { const p = this.puffs[i]; p.t += dt / 3.6; if (p.t >= 1) { this.puffs.splice(i, 1); continue; } const s = p.s * (0.6 + p.t * 1.7) * Math.min(1, (1 - p.t) * 2.2); this.mist.add(p.x + Math.sin(p.t * 7 + i) * 0.16 * p.t + p.t * 0.7, p.y + p.t * 3, p.z, s, s, s, SMOKE, 1, p.t * 2); } }

  /* ---------- the moment ---------- */
  private run(q: Show, dt: number): boolean {
    const g = this.g, b = q.b, { x, y, z } = b.s, Y = y + FLAME + 0.35; q.t += dt; const t = q.t;
    if (!q.boom) {
      const p = clamp(t / CHARGE, 0, 1), quiet = t > CHARGE; this.dead(b, quiet ? 0 : dt, quiet ? 0.0 : 1 - smooth(0.25, 0.95, p));
      if (!quiet) for (const s of q.sparks) { // spiral in, faster and faster
        const u = clamp((t - s.d) / (CHARGE - 0.05 - s.d), 0, 1); if (u <= 0 || u >= 1) continue; const e = u * u * u, r = s.r * (1 - e) + 0.12, a = s.a + s.w * e * 2.2 + t * 0.3, sy = (y + s.y + 0.6) * (1 - e) + Y * e, k = 0.08 + 0.09 * Math.sin(u * Math.PI), c = s.w < 0 ? SKY : u > 0.6 ? PALE : GOLD;
        this.glow.add(x + Math.sin(a) * r, sy, z + Math.cos(a) * r, k, k, k, c, 1.2, a); const a2 = a - 0.07 - e * 0.2, r2 = r + 0.25 + e * 0.5; this.add.add(x + Math.sin(a2) * r2, sy, z + Math.cos(a2) * r2, k * 0.8, k * 0.8, k * 2 + e * 0.7, c, 0.55, a);
      }
      const core = quiet ? 0.1 + 0.03 * Math.sin(t * 60) : 0.12 + p * p * 0.62 + Math.sin(t * 34) * 0.05 * p; this.glow.add(x, Y, z, core, core, core, HOT, 1.4, t * 5, t * 3); if (!quiet) for (let i = 1; i < 4; i++) this.halo.add(x, Y, z, core * (1 + i * 1.5), core * (1 + i * 1.5), core * (1 + i * 1.5), i > 1 ? SKY : PALE, 0.32 * p);
      if (!quiet && p > 0.35 && t - q.shook > 0.12) { q.shook = t; g.shake(p * 0.16); }
      if (t >= BURST) this.burst(q); return false;
    }
    const u = t - BURST; // after the burst
    // the front follows the game's own healing wave when there is one
    const w = uniforms.uWave.value; q.wave = Math.abs(w.x - x) < 0.5 && Math.abs(w.y - z) < 0.5 && w.z > q.wave ? w.z : q.wave + dt * (9 + 11 * Math.min(1, q.wave / 30));
    if (q.wave < 34) this.ringOf(q, x, y, z, u); this.garden(q, dt); this.lanterns(q, dt);
    if (u < 0.5) { const k = 1 - u * 2, s = 1 + u * 9; for (let i = 0; i < 3; i++) this.halo.add(x, Y, z, s * 1.3 + i, s * 1.3 + i, s * 1.3 + i, PALE, 0.55 * k * k); }
    if (!q.ended && t >= DONE) { q.ended = true; q.done(); }
    return t > 17;
  }
  private burst(q: Show) {
    const g = this.g, { x, y, z } = q.b.s; q.boom = true; q.b.lit = true; q.b.grow = 0.15; q.b.boost = 1; q.b.root.visible = true; g.sfx('beacon_lit'); g.shake(0.6);
    g.bits.burst(x, y + FLAME, z, ['#ffce5c', '#fff3c8', '#ff8a3a', '#9fe4ff'], 40, 7); this.birds.launch(x, y + 2, z, 14); this.puffs.length = 0;
    for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 1.9 + Math.sqrt(i / 46) * 10.5, X = Math.floor(x + Math.sin(a) * r) + rnd(0.2, 0.8), Z = Math.floor(z + Math.cos(a) * r) + rnd(0.2, 0.8), w = g.world; if (w.isWater(Math.floor(X), Math.floor(Z)) || w.propAt(Math.floor(X), Math.floor(Z))) continue; q.blooms.push({ x: X, y: w.floorAt(X, H, Z), z: Z, r: Math.hypot(X - x, Z - z), t: -1, c: i % 5, s: rnd(0.85, 1.35) }); }
    for (let i = 0; i < 16; i++) { const a = i * 2.399 + 0.5, r = rnd(3, 11), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; q.lamps.push({ x: X, y: this.top(X, Z) + 0.3, z: Z, v: rnd(0.75, 1.25), d: 0.55 + r * 0.09 + rnd(0, 0.7), a: Math.random() * TAU }); }
  }
  /** blades of light and hopping sparks racing over the ground */
  private ringOf(q: Show, x: number, y: number, z: number, u: number) {
    const n = 168, r = q.wave, k = smooth(34, 20, r) * Math.min(1, u * 5), beat = Math.floor(this.t * 60) & 3; for (let i = 0; i < n; i++) {
      const j = Math.sin(i * 78.233) * 0.5 + 0.5, a = ((i + j) / n) * TAU, R = r - j * 1.3, X = x + Math.sin(a) * R, Z = z + Math.cos(a) * R; if ((i & 3) === beat) q.ring[i] = this.top(X, Z); const Y = r < 2 ? y : q.ring[i], h = (0.5 + 1.1 * Math.abs(Math.sin(i * 2.7 + this.t * 9))) * (0.5 + 0.5 * k), w = 0.09 + 0.07 * j;
      this.add.add(X, Y + h / 2, Z, w, h, w, i % 3 ? GOLD : PALE, 0.75 * k, a); this.add.add(X, Y + h * 0.3, Z, w * 3, h * 0.6, w, ORANGE, 0.28 * k, a); if (i % 4 === 0) { const s = 0.14 * k; this.glow.add(X, Y + 0.2 + h * 1.25, Z, s, s, s, PALE, 1.2, a); }
    }
  }
  /** flowers that pop up behind the wave, stay a while and sink back */
  private garden(q: Show, dt: number) {
    const g = this.g; for (const f of q.blooms) {
      if (f.t < 0) { if (q.wave < f.r) continue; f.t = 0; if (f.c < 2) g.bits.burst(f.x, f.y + 0.2, f.z, ['#8cc156', '#5fae48', '#ffd65c'], 3, 2.2); } f.t += dt; if (f.t > 9) continue;
      const p = Math.min(1, f.t * 2.6), e = (p < 1 ? 1 - Math.cos(p * 4.7) * (1 - p) : 1) * Math.min(1, (9 - f.t) * 1.2) * f.s, h = 0.42 * e, sw = Math.sin(this.t * 2 + f.x) * 0.04, c = PETAL[f.c], X = f.x + sw, t = 0.13 * e;
      this.solid.add(f.x + sw / 2, f.y + h / 2, f.z, 0.07 * e, h, 0.07 * e, STEM); this.solid.add(f.x + 0.09 * e, f.y + h * 0.35, f.z, 0.14 * e, 0.05, 0.09 * e, STEM); this.solid.add(X, f.y + h + 0.03, f.z, t * 2.6, 0.09 * e, t, c); this.solid.add(X, f.y + h + 0.03, f.z, t, 0.09 * e, t * 2.6, c); this.solid.add(X, f.y + h + 0.08 * e, f.z, t * 0.9, 0.08 * e, t * 0.9, f.c === 1 ? ORANGE : GOLD);
    }
  }
  private lanterns(q: Show, dt: number) {
    const u = q.t - BURST; for (const l of q.lamps) {
      const a = u - l.d; if (a < 0) continue; l.y += l.v * dt * Math.min(1, a) * (1 + a * 0.06); l.x += Math.sin(this.t * 0.7 + l.a) * 0.22 * dt; l.z += Math.cos(this.t * 0.6 + l.a) * 0.22 * dt; const s = Math.min(1, a * 2.2) * clamp((14.3 - u) / 2.5, 0, 1); if (s <= 0) continue; const r = Math.sin(this.t * 1.3 + l.a) * 0.12, f = 1 + Math.sin(this.t * 8 + l.a * 3) * 0.1;
      this.glow.add(l.x, l.y, l.z, 0.36 * s, 0.42 * s, 0.36 * s, LANT[0], f, l.a, 0, r); this.glow.add(l.x, l.y - 0.05 * s, l.z, 0.37 * s, 0.26 * s, 0.37 * s, LANT[1], 1.2 * f, l.a, 0, r); this.glow.add(l.x, l.y + 0.23 * s, l.z, 0.38 * s, 0.06 * s, 0.38 * s, CAP, 1, l.a, 0, r); this.glow.add(l.x, l.y - 0.24 * s, l.z, 0.24 * s, 0.05 * s, 0.24 * s, CAP, 1, l.a, 0, r); this.halo.add(l.x, l.y, l.z, 1.3 * s, 1.3 * s, 1.3 * s, ORANGE, 0.22 * f);
    }
  }
}
