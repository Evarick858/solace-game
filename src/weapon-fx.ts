// What a blow looks like. The weapon speaks its own colour (arms.ts), its class gives the movement, its tier the character, and a core only adds a small accent.
import * as THREE from 'three';
import { themeOf, weaponClass, weaponTier } from './arms';
import { boxGeo } from './actors';
import { CORE_COLOR } from './api';
import { PALS, type Vfx, type Vx } from './vfx';
import type { CoreId, Game, Stack, WeaponClass } from './api';
import type { Shot, Step } from './weapons';

const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
/** what the ground gives off when something heavy lands on it */ const EARTH = ['#8a7a64', '#6f6a78', '#5d5348'], DUST = ['#6f6250', '#8d7d66', '#b5a486', '#d3c4a4', '#eee3c8'];
/** The accent of a core: always the core's own colour, always small. */
const ACCENT: Record<CoreId, readonly string[]> = { ember: PALS.fire, frost: PALS.frost, storm: PALS.storm, soul: PALS.void };
export type Matter = 'wood' | 'rock' | 'soft';
const CHIPS: Record<Matter, readonly string[]> = { wood: ['#e0b880', '#b98a5a', '#7a5136'], rock: ['#a3a7b5', '#8c909f', '#666b7d'], soft: ['#8cc156', '#5da04b'] };

/** Everything the effects want to know about the thing in the hand. */
export interface Style { id: string; cls: WeaponClass; tier: number; core: CoreId | null; /** as in arms.ts, dark to light */ P: readonly string[]; /** the blade's path */ blade: readonly string[]; /** the echo behind it */ dark: readonly string[]; /** afterimage, light only */ pale: readonly string[]; glow: string; /** x thickness and x small things, by tier */ w: number; n: number; prism: number; rag: number; crumble: number }
const styles = new Map<string, Style>();
export function styleOf(s: Stack): Style {
  const key = s.id + (s.core || ''); let q = styles.get(key); if (q) return q;
  const P = themeOf(s.id).fx, t = Math.max(1, Math.min(5, weaponTier(s.id))), i = t - 1, shade = s.id === 'shadowbane', legend = shade || s.id === 'widow_cutlass', [a, b, c, d, e] = P;
  q = { id: s.id, cls: weaponClass(s.id) || 'sword', tier: legend ? 0 : t, core: s.core || null, P, blade: shade ? [c, a, b, d, e] : t === 1 ? [a, b, b, c, d] : P, dark: shade ? [c, a, a, b, c] : [a, a, a, b, c], pale: [b, c, d, e, e], glow: themeOf(s.id).glow,
    w: [0.72, 0.84, 0.94, 1.04, 1.1][i], n: [0.5, 0.75, 1, 1.25, 1.5][i], prism: t === 5 && !legend ? 1 : 0, rag: legend ? 0.8 : [1, 0.75, 0.3, 0.7, 0.35][i], crumble: t === 1 ? 0.42 : 0 };
  styles.set(key, q); return q;
}

interface Late { t: number; f: () => void }
export class WeaponFx {
  private late: Late[] = []; private v = new THREE.Vector3(); private own = 0; private gem = 0; private pulse = 0; private flip = 1;
  private line: Vx | null = null; private lineGen = 0; private ghost: Ghost | null = null;
  constructor(private g: Game, private vfx: Vfx) {}
  after(t: number, f: () => void) { this.late.push({ t, f }); }
  update(dt: number) { if (this.late.length) { let w = 0; for (const l of this.late) { if ((l.t -= dt) <= 0) l.f(); else this.late[w++] = l; } this.late.length = w; } this.ghost?.update(dt); }
  private spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: string, life = 0.35, size = 0.07, grav = 0) { this.g.bits.spark?.(x, y, z, vx, vy, vz, c, life, size, grav); }

  /* ---------- tiers ---------- */
  /** What the metal leaves behind at the spot (x, y, z) while it moves along (dx, dz). k: 1 a normal blow, 2 a heavy one */
  private temper(S: Style, x: number, y: number, z: number, dx: number, dz: number, k = 1) {
    const v = this.vfx, P = S.P, n = S.n * k;
    if (S.tier === 1) { v.shards(x, y, z, dx, dz, Math.round(3 * k), 2.6, [P[1], P[2], P[3]], 0.085, { up: 0.6 }); if (k > 1) v.smoke(x, y - 0.5, z, 1, 0.2, 0.24, 0.35, DUST, 0.4); } // crumbs
    else if (S.tier === 2) for (let i = 0; i < 6 * k; i++) { const a = rnd(0.7, -0.7), s = rnd(6, 2.5), c = Math.cos(a), q = Math.sin(a); this.spark(x, y, z, (dx * c + dz * q) * s, rnd(3.4, 0.5), (dz * c - dx * q) * s, P[2 + (i % 3 ? 0 : 1)], rnd(0.42, 0.2), rnd(0.085, 0.05), 11); } // warm sparks that fall
    else if (S.tier === 3) { v.star(x, y, z, 0.42 + 0.16 * k, 0.2, P, 4, true); v.cut(x - dx * 0.5, y, z - dz * 0.5, x + dx * 0.7, y + 0.06, z + dz * 0.7, 0.11, 0.18, S.pale, false, 0, true); } // one clean glint
    else if (S.tier === 4) v.shards(x, y, z, dx, dz, Math.round(4 * n), 4.4, [P[1], P[2], P[3]], 0.085, { long: 2.3, hot: 0.4, glow: P[2], up: 0.7 }); // glassy splinters
    else if (S.tier === 5) { for (let i = 0; i < 6 * k; i++) this.spark(x + rnd(0.5, -0.5), y + rnd(0.4, -0.3), z + rnd(0.5, -0.5), dx * rnd(2) + rnd(0.6, -0.6), rnd(1.4, 0.2), dz * rnd(2) + rnd(0.6, -0.6), i % 3 === 0 ? S.glow : P[3 + (i & 1)], rnd(0.6, 0.3), rnd(0.085, 0.045), 1.5); v.star(x, y, z, 0.34 + 0.16 * k, 0.22, P, 4, true); } // glitter that hangs in the air
    else if (S.id === 'shadowbane') { v.shards(x, y, z, dx, dz, 3 * k, 3.4, [P[0], P[1], P[0]], 0.09, { long: 2.4, hot: 0.35, glow: P[2], up: 0.5 }); for (let i = 0; i < 4 * k; i++) this.spark(x + rnd(0.5, -0.5), y + rnd(0.3, -0.4), z + rnd(0.5, -0.5), 0, rnd(1.7, 0.6), 0, P[2 + (i & 1)], rnd(0.55, 0.3), 0.075, -1); }
    else for (let i = 0; i < 7 * k; i++) { const s = rnd(4, 1.5); this.spark(x, y, z, dx * s + rnd(1, -1), rnd(3, 1), dz * s + rnd(1, -1), P[2 + (i % 3)], rnd(0.5, 0.3), rnd(0.1, 0.06), 9); } // spray
  }

  /* ---------- cores ---------- */
  private accent(S: Style, x: number, y: number, z: number, dx: number, dz: number, big: boolean) {
    if (!S.core) return; const v = this.vfx, A = ACCENT[S.core], C = CORE_COLOR[S.core], n = big ? 3 : 2;
    if (S.core === 'ember') for (let i = 0; i < n + 1; i++) { const s = (i - n / 2) * 0.62, X = x - dz * s, Z = z + dx * s, k = rnd(0.62, 0.36); this.after(i * 0.025, () => v.cut(X, y - 0.1, Z, X + rnd(0.2, -0.2), y + k, Z + rnd(0.2, -0.2), 0.34, 0.3, A, false, 0, true, rnd(0.6, -0.6))); this.spark(X, y + 0.2, Z, rnd(0.8, -0.8), rnd(2.2, 1.2), rnd(0.8, -0.8), A[2 + (i & 1)], 0.55, 0.095, -1); } // licks of flame
    else if (S.core === 'frost') { v.shards(x, y + 0.15, z, dx, dz, n + 2, 3, [A[3], A[2], A[4]], 0.14, { long: 1.8, hot: 0.45, glow: A[2], spread: 1.3 }); for (let i = 0; i < n; i++) this.spark(x + rnd(0.6, -0.6), y + rnd(0.3), z + rnd(0.6, -0.6), 0, -0.5, 0, A[3], 0.5, 0.08); if (big) v.decal('frost', x, y - 0.75, z, 0.75, 1.3, A); }
    else if (S.core === 'storm') { const a = Math.atan2(dx, dz) + 1.57, l = big ? 1 : 0.75, w = big ? 0.27 : 0.21; let X = x - Math.sin(a) * l, Y = y + 0.35, Z = z - Math.cos(a) * l; for (let i = 1; i < 5; i++) { const q = (i / 2 - 1) * l, u = i === 4 ? 0 : i & 1 ? 0.3 : -0.3, nx = x + Math.sin(a) * q + dx * u, ny = y + 0.25 + u * 0.5, nz = z + Math.cos(a) * q + dz * u; v.cut(X, Y, Z, nx, ny, nz, w, 0.27, A, false, 0, true); X = nx; Y = ny; Z = nz; } this.spark(X, Y, Z, rnd(2, -2), 1.5, rnd(2, -2), A[3], 0.2, 0.08); } // one thin zigzag
    else { const a = rnd(TAU); for (let i = 0; i < n * 3; i++) { const q = a + i * 0.8, r = 0.08 * i; this.spark(x + Math.sin(q) * r, y - 0.2 + i * 0.09, z + Math.cos(q) * r, -Math.sin(q) * 0.5, 1.1, -Math.cos(q) * 0.5, i > n * 3 - 3 ? A[3] : C, 0.35 + i * 0.05, 0.13 - i * 0.008, -0.6); } }
  }

  /* ---------- classes ---------- */
  /** Just before a heavy tool comes down: the blade draws its path over the hero's head and reaches the ground with the blow. work: chopping wood, not fighting */
  fall(S: Style, st: Step, x: number, y: number, z: number, yaw: number, charged: boolean, work: boolean) {
    const R = st.reach, W = (S.cls === 'axe' ? (work ? 0.6 : 1.55) : work ? 0.32 : 0.6) * S.w * (charged ? 1.35 : st.mul > 1.5 ? 1.2 : 1), out = work ? 1.45 : Math.min(R, 2.3) + 0.15, up = y + 0.35;
    this.vfx.crest(x, up, z, yaw, 2.5, out - W, out, -1, charged ? 0.4 : 0.33, S.blade, 0.86, 0.3, S.rag, S.prism, S.crumble);
    if (S.tier === 4 || S.tier === 0) this.after(0.05, () => this.vfx.crest(x, up - 0.05, z, yaw + 0.1, 2.3, out - W * 0.8, out + 0.12, -1, 0.34, S.dark, 0.78, 0.25, 1));
    if (S.tier === 5) this.after(0.07, () => this.vfx.crest(x, up, z, yaw, 2.4, out + 0.06, out + 0.24, -1, 0.3, S.pale, 0.86, 0.1, 0, 1));
  }
  /** The moment a blow lands. tick: 1 for the first turn of a spin. worked: it struck a tree or a rock, so the ground stays whole. */
  blow(S: Style, st: Step, x: number, y: number, z: number, yaw: number, charged: boolean, tick: number, worked: boolean) {
    const v = this.vfx, sx = Math.sin(yaw), sz = Math.cos(yaw), R = st.reach, w = S.w, act = st.act, big = charged || !!st.heavy, last = st.mul > 1.4; let ax = x + sx * R * 0.72, az = z + sz * R * 0.72;
    if (act === 'spin' || act === 'spin2') { // two blades of light chase each other
      const a = yaw - 0.6 + tick * 2.1, W = 1.25 * w, out = R + 0.35; for (let i = 0; i < 2; i++) v.crest(x, y + 0.05 - i * 0.12, z, a + i * Math.PI, TAU * 0.56, out - W, out, 1, 0.4, S.blade, 0.07, 0.4, S.rag, S.prism, S.crumble);
      this.trail(S, x, y, z, a, TAU * 0.5, out, 1); for (let i = 0; i < 3; i++) { const q = a + i * 2.1; this.temper(S, x + Math.sin(q) * R * 0.85, y, z + Math.cos(q) * R * 0.85, Math.cos(q), -Math.sin(q), 1); }
      if (tick <= 1) { v.wave(x, y - 0.75, z, 0.7, R + 0.5, 0.5 + 0.12 * S.n, 0.32, S.P); v.shards(x, y - 0.6, z, sx, sz, 8, 4.5, EARTH, 0.11, { spread: 3.14 }); }
    } else if (act === 'slash0' || act === 'slash1') {
      const d = act === 'slash0' ? 1 : -1, W = 1.4 * w, out = R + 0.3; v.crest(x, y, z, yaw, 2.9, out - W, out, d, 0.31, S.blade, 0.2 * d, 0.35, S.rag, S.prism, S.crumble); this.trail(S, x, y, z, yaw, 2.7, out, d); const q = yaw + d * 0.75; this.after(0.07, () => this.temper(S, x + Math.sin(q) * out * 0.92, y + 0.05, z + Math.cos(q) * out * 0.92, Math.cos(q) * d, -Math.sin(q) * d));
    } else if (act === 'sweep') { // the shaft swings wide, only the point cuts
      const W = 0.72 * w, out = R + 0.4; v.crest(x, y, z, yaw, 4, out - W, out, -1, 0.38, S.blade, 0.06, 0.25, S.rag, S.prism, S.crumble); this.trail(S, x, y, z, yaw, 3.7, out, -1);
      this.after(0.08, () => { this.temper(S, x + sx * out, y, z + sz * out, -sz, sx, 2); v.shards(x + sx * R, y - 0.6, z + sz * R, -sz, sx, 5, 3.6, EARTH, 0.1); });
    } else if (act === 'thrust') { // one long line, all the weight in the point
      const f = 0.45, l = R + 0.15, W = (charged ? 1.05 : 0.66) * w, tx = x + sx * l, tz = z + sz * l; v.cut(x + sx * f, y, z + sz * f, tx, y + 0.04, tz, W, charged ? 0.42 : 0.27, S.blade, true, S.prism);
      for (const s of charged ? [-0.42, 0.42] : [-0.2, 0.2]) this.after(0.03, () => v.cut(x + sx * 1 + sz * s, y + 0.05, z + sz * 1 - sx * s, x + sx * (l - 0.9) + sz * s * 0.6, y + 0.05, z + sz * (l - 0.9) - sx * s * 0.6, charged ? 0.2 : 0.1, 0.22, S.tier === 4 || S.tier === 0 ? S.dark : S.pale, true, 0, !charged)); // wind along the shaft
      v.star(tx, y + 0.05, tz, (charged ? 0.95 : 0.46) * (0.7 + 0.3 * w), charged ? 0.26 : 0.2, S.P, charged ? 8 : 4, !charged); if (!charged) for (const s of [-1, 1]) v.cut(tx + sx * 0.12, y, tz + sz * 0.12, tx - sx * 0.55 + sz * s * 0.42 * w, y, tz - sz * 0.55 - sx * s * 0.42 * w, 0.17 * w, 0.22, S.blade); this.temper(S, tx, y, tz, sx, sz, charged ? 2 : 1); ax = tx; az = tz;
      if (charged) for (let i = 1; i < 4; i++) this.after(i * 0.03, () => { const q = (l * i) / 4; for (const s of [-1, 1]) v.cut(x + sx * q, y, z + sz * q, x + sx * (q - 0.7) + sz * s * 0.75, y + 0.1, z + sz * (q - 0.7) - sx * s * 0.75, 0.24, 0.26, S.blade); }); // it splits the air into arrowheads
    } else if (act === 'stab0' || act === 'stab1') { // paper cuts, crossing
      const d = act === 'stab0' ? 1 : -1, slit = (q: number, s: number, len: number, wide: number, pal: readonly string[], secs: number, prism = 0) => { const cx = x + sx * q, cz = z + sz * q, A = 0.8 * len, B = 0.62 * len; v.cut(cx - sz * s * A - sx * B, y + 0.35 * len, cz + sx * s * A - sz * B, cx + sz * s * A + sx * B, y - 0.35 * len, cz - sx * s * A + sz * B, wide * 1.45, secs, pal, false, prism, false, 0.3 * s); };
      if (charged) { v.cut(x, y, z, x + sx * (R + 0.4), y, z + sz * (R + 0.4), 0.6 * w, 0.34, S.blade, true, S.prism); for (let i = 0; i < 4; i++) this.after(i * 0.04, () => { const q = 1 + i * 1.12; for (const e of [-1, 1]) { slit(q, e, 0.62 + i * 0.1, 0.26 * w, S.blade, 0.24, S.prism); if (S.tier !== 5) slit(q - 0.3, e, 0.6, 0.16, S.dark, 0.34); } }); this.temper(S, x + sx * R * 0.9, y, z + sz * R * 0.9, sx, sz, 2); }
      else {
        slit(1.2, d, last ? 1.05 : 0.8, (last ? 0.46 : 0.36) * w, S.blade, 0.2, S.prism); if (last) { slit(1.2, -d, 1.05, 0.46 * w, S.blade, 0.24, S.prism); v.star(x + sx * 1.2, y, z + sz * 1.2, 0.62 * w, 0.2, S.P, 4, true); }
        if (S.tier !== 1) this.after(0.05, () => slit(0.85, d, 0.72, 0.24 * w, S.tier === 5 ? S.pale : S.dark, 0.26, S.prism)); // the hand was here a moment ago
        if (last || this.flip > 0 || S.tier === 2) this.temper(S, x + sx * 1.25, y, z + sz * 1.25, sz * d, -sx * d, last ? 2 : 1); this.flip = -this.flip;
      }
      ax = x + sx * 1.2; az = z + sz * 1.2;
    } else if (act === 'chop') { // all of it goes down into the ground
      const q = Math.min(R, 2.1) * 0.82, tx = x + sx * q, tz = z + sz * q; ax = tx; az = tz;
      if (!worked) { v.decal('crack', tx, y - 0.75, tz, (last ? 1.5 : 1) * (0.8 + 0.2 * w), last ? 1.7 : 1.1, S.dark, yaw, 1); v.shards(tx, y - 0.6, tz, sx, sz, Math.round((last ? 9 : 5) * (0.6 + 0.4 * S.n)), last ? 5.2 : 4, EARTH, 0.13, { spread: 2.2, up: 1.2 }); v.smoke(tx, y - 0.7, tz, last ? 3 : 2, 0.45, 0.26, 0.4, DUST, 0.5); v.star(tx, y - 0.5, tz, (last ? 0.95 : 0.6) * w, 0.18, S.P, 6); this.temper(S, tx, y - 0.45, tz, sx, sz, last ? 2 : 1); if (last) v.wave(tx, y - 0.75, tz, 0.3, 1.8, 0.6, 0.3, S.P); }
    } else if (act === 'pick') { const tx = x + sx * 1.25, tz = z + sz * 1.25; ax = tx; az = tz; if (!worked) { v.star(tx, y - 0.4, tz, 0.4 * (0.7 + 0.3 * w), 0.14, S.P, 4, true); this.temper(S, tx, y - 0.4, tz, -sx, -sz); v.shards(tx, y - 0.5, tz, -sx, -sz, 4, 3.2, EARTH, 0.1, { up: 1.3 }); } }
    else if (act === 'slam') this.slam(S, x + sx * 0.9, y, z + sz * 0.9, R, yaw);
    this.after(0.04, () => this.accent(S, ax + sx * 0.2, y + 0.15, az + sz * 0.2, sx, sz, big && tick <= 1));
  }
  /** Echoes along a crescent, by tier: a dark one that comes late, or a crisp thin line that stays. */
  private trail(S: Style, x: number, y: number, z: number, yaw: number, span: number, out: number, d: number) {
    const v = this.vfx, w = S.w; if (S.tier === 4 || S.tier === 0) this.after(0.06, () => v.crest(x, y - 0.1, z, yaw - 0.14 * d, span * 0.92, out - 1.05 * w, out - 0.05, d, 0.34, S.dark, 0.26 * d, 0.2, 1)); else if (S.tier === 5) this.after(0.08, () => v.crest(x, y + 0.03, z, yaw, span, out + 0.05, out + 0.25, d, 0.32, S.pale, 0.2 * d, 0.05, 0, 1));
  }
  /** The leap that ends in the ground: axe and pick, fully charged. */
  private slam(S: Style, x: number, y: number, z: number, R: number, yaw: number) {
    const v = this.vfx, f = y - 0.75, r = R * (S.cls === 'axe' ? 0.62 : 0.55); v.star(x, f + 0.5, z, r * 0.8, 0.24, S.P, 9); v.wave(x, f, z, r * 0.25, R * 0.95, 0.5 + 0.12 * S.n, 0.42, S.P); this.after(0.07, () => v.wave(x, f, z, r * 0.2, R * 0.62, 0.34, 0.34, S.dark));
    v.decal('crack', x, f, z, r * 1.15, 1.7, S.P, yaw, 0.35); v.shards(x, f + 0.15, z, 0, 1, Math.round(12 + 5 * S.n), 6, EARTH, 0.17, { spread: 3.14, up: 1.35 }); v.shards(x, f + 0.2, z, 0, 1, Math.round(5 * S.n), 5, [S.P[1], S.P[2], S.P[3]], 0.11, { spread: 3.14, up: 1.5, long: 1.8, hot: 0.4, glow: S.P[2] }); v.smoke(x, f, z, 4, r * 0.7, 0.36, 0.55, DUST, 0.7);
    for (let i = 0; i < 5; i++) { const a = yaw + (i / 5) * TAU + rnd(0.3), c = Math.sin(a), q = Math.cos(a); v.cut(x + c * 0.4, f + 0.15, z + q * 0.4, x + c * r, f + 0.75 + rnd(0.35), z + q * r, 0.26 * S.w, 0.28, S.blade, true, S.prism); } this.temper(S, x, f + 0.4, z, Math.sin(yaw), Math.cos(yaw), 2);
  }

  /* ---------- tools at work ---------- */
  /** An axe in a tree, a pick in a rock: (x, y, z) is the middle of what was struck. swing: nobody drew the blow yet. */
  work(S: Style | null, x: number, y: number, z: number, m: Matter, broke: boolean, cols: readonly string[] | undefined, swing: boolean) {
    const v = this.vfx, h = this.g.hero.pos, dx = h.x - x, dz = h.z - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, r = Math.min(0.5, l * 0.45), X = x + ux * r, Z = z + uz * r, c = cols ?? CHIPS[m], tool = !!S && (S.cls === 'axe' || S.cls === 'pick');
    if (m === 'soft') { v.shards(X, y, Z, ux, uz, 4, 2.4, c, 0.09, { spread: 1.6 }); return; }
    v.shards(X, y, Z, ux, uz, (tool ? 6 + Math.round(S!.n * 3) : 4) + (broke ? 9 : 0), broke ? 5 : 3.8, c, m === 'wood' ? 0.13 : 0.16, { long: m === 'wood' ? 2.2 : 1.1, spread: broke ? 2.8 : 1.5, up: 1.3 });
    if (!S) return; const w = S.w;
    if (swing && tool) { const yaw = Math.atan2(-ux, -uz), W = (S.cls === 'axe' ? 0.6 : 0.34) * w; v.crest(h.x, y + 0.1, h.z, yaw, 1.7, l - r - W, l - r + 0.1, -1, 0.2, S.blade, 1.05, 0.2, S.rag, S.prism, S.crumble); }
    if (!tool) return; v.star(X, y, Z, (broke ? 0.85 : 0.52) * (0.65 + 0.35 * w), broke ? 0.2 : 0.16, S.P, S.cls === 'pick' ? 4 : 5, !broke); const side = this.flip = -this.flip;
    if (S.cls === 'axe') v.cut(X - uz * 0.5, y + 0.3 * side, Z + ux * 0.5, X + uz * 0.5, y - 0.3 * side, Z - ux * 0.5, 0.2 * w, 0.2, S.blade, false, S.prism); // the bite
    else for (let i = 0; i < 3 + S.n * 3; i++) { const a = rnd(1.1, -1.1), s = rnd(5, 2.5), q = Math.cos(a), k = Math.sin(a); this.spark(X, y, Z, (ux * q + uz * k) * s, rnd(3.5, 0.5), (uz * q - ux * k) * s, S.P[2 + (i % 3)], rnd(0.35, 0.18), 0.06, 12); } // steel on stone
    this.temper(S, X, y, Z, ux, uz, broke ? 2 : 1); if (broke) v.wave(x, y - 0.6, z, 0.3, 1.2, 0.5, 0.26, S.P);
  }

  /* ---------- the bow ---------- */
  /** Every frame while the string is drawn; k 0..1, ready = fully charged and more. */
  draw(S: Style, dt: number, k: number, ready: boolean) {
    const h = this.g.hero, v = this.vfx; h.tip(this.v); const sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), x = this.v.x, y = this.v.y + 0.2, z = this.v.z;
    if (!this.line || this.line.gen !== this.lineGen || !this.line.held) { this.line = v.cut(x, y, z, x, y, z, 0.1, 0, S.blade, true, S.prism, true); this.lineGen = this.line.gen; }
    const len = 0.35 + 0.75 * k; this.line.aim(x, y, z, x + sx * len, y, z + sz * len); this.line.m.material.uniforms.uA.value.w = (0.14 + 0.26 * k) * (ready ? 1.25 + 0.25 * Math.sin(this.g.t * 26) : 1); // the light gathers along the arrow
    this.pulse -= dt; if (this.pulse > 0) return; this.pulse = ready ? 0.05 : 0.09 - 0.045 * k; const a = rnd(TAU), r = 0.55 + 0.35 * k, u = Math.cos(a) * r, w = Math.sin(a) * r, t = 0.2; // sparks are pulled in from a ring around the arrow
    this.spark(x + sx * (len + 0.35) + sz * u, y + w, z + sz * (len + 0.35) - sx * u, (-sx * 0.35 - sz * u) / t, -w / t, (-sz * 0.35 + sx * u) / t, ready ? S.P[3] : S.P[2], t, 0.05 + 0.03 * S.w);
    if (ready && Math.random() < 0.2) v.star(x + sx * len, y, z + sz * len, 0.3 + 0.1 * S.w, 0.14, S.P, 4, true);
  }
  /** The string is not drawn any more, whatever the reason. */
  slack() { if (!this.line) return; if (this.line.gen === this.lineGen && this.line.held) this.line.end(); this.line = null; }
  loose(S: Style, x: number, y: number, z: number, yaw: number, power: number, full: boolean) {
    this.slack(); const v = this.vfx, sx = Math.sin(yaw), sz = Math.cos(yaw), w = S.w, k = 0.5 + 0.5 * power; v.star(x + sx * 0.25, y, z + sz * 0.25, (full ? 0.95 : 0.5 * k) * (0.75 + 0.25 * w), full ? 0.22 : 0.16, S.P, full ? 8 : 5, true);
    for (const s of [-1, 1]) { v.cut(x + sx * 0.3, y, z + sz * 0.3, x - sx * 0.35 + sz * s * 0.6 * k, y + 0.25 * s, z - sz * 0.35 - sx * s * 0.6 * k, 0.2 * k * w, 0.2, S.blade); if (full) v.cut(x + sx * 1.3, y, z + sz * 1.3, x + sx * 0.5 + sz * s * 0.65, y + 0.1, z + sz * 0.5 - sx * s * 0.65, 0.24 * w, 0.26, S.blade); } // the limbs snap forward
    if (full) v.cut(x, y, z, x + sx * 3.4, y, z + sz * 3.4, 0.42 * w, 0.24, S.blade, true, S.prism); this.temper(S, x + sx * 0.4, y, z + sz * 0.4, sx, sz, full ? 2 : 1);
  }
  /** Ties a trail of light to an arrow. */
  tail(S: Style, s: Shot) { s.trail = this.vfx.cut(s.x, s.y, s.z, s.x, s.y, s.z, (s.pierce ? 0.42 : 0.27) * S.w, 0, S.blade, true, S.prism, !s.pierce); s.trailGen = s.trail.gen; }
  /** Every frame of an arrow's flight. */
  flight(S: Style, s: Shot, dt: number) {
    const q = s.trail, t = Math.min(s.age, s.pierce ? 0.13 : 0.085); if (q && q.gen === s.trailGen) q.aim(s.x - s.vx * t, s.y - s.vy * t, s.z - s.vz * t, s.x + s.vx * 0.012, s.y, s.z + s.vz * 0.012);
    if (Math.random() < dt * (s.pierce ? 34 : 8 * S.n)) this.spark(s.x, s.y, s.z, rnd(0.7, -0.7), rnd(0.7, -0.4), rnd(0.7, -0.7), S.P[2 + (Math.random() < 0.4 ? 1 : 0)], 0.35, s.pierce ? 0.085 : 0.055, S.tier === 1 ? 8 : 1);
    if (S.core && Math.random() < dt * 14) this.spark(s.x, s.y, s.z, rnd(0.5, -0.5), S.core === 'frost' ? -0.8 : 0.8, rnd(0.5, -0.5), CORE_COLOR[S.core], 0.35, 0.065);
  }
  struck(S: Style, s: Shot, foe: boolean) {
    const v = this.vfx, l = Math.hypot(s.vx, s.vz) || 1, dx = s.vx / l, dz = s.vz / l, x = s.x, y = s.y, z = s.z, w = S.w, f = s.pierce ? 1.5 : 1; v.star(x, y, z, 0.55 * w * f, 0.19, S.P, s.pierce ? 8 : 6, true);
    for (const a of [-0.55, 0.5]) v.cut(x, y, z, x + (foe ? 1 : -1) * (dx - dz * a) * 0.8 * f, y + 0.28 * a, z + (foe ? 1 : -1) * (dz + dx * a) * 0.8 * f, 0.18 * w * f, 0.2, S.blade, true); this.temper(S, x, y, z, foe ? dx : -dx, foe ? dz : -dz, s.pierce ? 2 : 1); if (!foe) v.shards(x, y, z, -dx, -dz, 3, 2.6, CHIPS.wood, 0.07, { long: 2 }); this.accent(S, x, y, z, dx, dz, s.pierce);
  }

  /* ---------- winding up, resting ---------- */
  /** Light runs into the blade while a finisher is held back. */
  gather(S: Style, dt: number, k: number, ready: boolean) {
    this.pulse -= dt; if (this.pulse > 0) return; this.pulse = 0.055 - 0.03 * k; const h = this.g.hero; h.tip(this.v, S.cls === 'spear' ? 1.3 : S.cls === 'dagger' ? 0.45 : 0.75); const a = rnd(TAU), r = 0.5 + 0.55 * k, t = 0.24, c = Math.cos(a) * r, s = Math.sin(a) * r, u = rnd(0.8, -0.4) * r;
    this.spark(this.v.x + c, this.v.y + u, this.v.z + s, -c / t, -u / t, -s / t, ready ? S.P[3] : S.P[2], t, 0.05 + 0.03 * S.w); if (ready && Math.random() < 0.16) this.vfx.star(this.v.x, this.v.y, this.v.z, 0.3 + 0.12 * S.w, 0.14, S.P, 4, true);
  }
  /** Now it is ready. */
  flare(S: Style) { const h = this.g.hero, v = this.vfx; h.tip(this.v, S.cls === 'spear' ? 1.3 : 0.8); const { x, y, z } = this.v; v.star(x, y, z, 0.6 + 0.2 * S.w, 0.26, S.P, 8); v.wave(h.pos.x, h.visY, h.pos.z, 1.3, 0.45, 0.22, 0.26, S.P); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; this.spark(x, y, z, Math.cos(a) * 2.4, Math.sin(a) * 1.6 + 0.4, Math.sin(a) * 2.4, S.P[2 + (i % 3)], 0.32, 0.07); } }
  /** What a weapon sheds at rest: great ones in their own colour, and a core its own small spark. veil: Shadowbane waits for its first blow */
  rest(S: Style, dt: number, busy: boolean, veil: boolean) {
    const k = busy ? 4 : 1; this.own -= dt * k; this.gem -= dt * k; const at = () => { this.g.hero.tip(this.v, S.cls === 'spear' ? rnd(1.3, 0.8) : rnd(S.cls === 'dagger' ? 0.55 : 0.95, 0.25)); if (S.cls === 'bow') this.v.y += rnd(0.7, -0.3); return this.v; };
    if (S.tier !== 1 && S.tier !== 2 && S.tier !== 3 && this.own <= 0) {
      const p = at(); this.own = veil ? 0.035 : S.tier === 4 ? 0.4 : S.tier === 5 ? 0.2 : 0.13;
      if (S.id === 'shadowbane') this.spark(p.x, p.y, p.z, rnd(0.4, -0.4), rnd(1.1, 0.5), rnd(0.4, -0.4), Math.random() < (veil ? 0.6 : 0.4) ? S.P[3] : S.P[2], 0.5, veil ? 0.1 : 0.07); else if (S.id === 'widow_cutlass') this.spark(p.x, p.y, p.z, rnd(0.3, -0.3), 0, rnd(0.3, -0.3), S.P[2 + (Math.random() < 0.5 ? 1 : 0)], 0.5, 0.07, 5); // it drips
      else this.spark(p.x, p.y, p.z, rnd(0.2, -0.2), rnd(0.4, -0.1), rnd(0.2, -0.2), S.tier === 5 && Math.random() < 0.35 ? S.glow : S.P[S.tier === 5 ? 4 : 3], 0.4, 0.055);
    }
    if (S.core && this.gem <= 0) { const p = at(); this.gem = 0.2; this.spark(p.x, p.y, p.z, rnd(0.5, -0.5), S.core === 'frost' ? -0.5 : 0.8, rnd(0.5, -0.5), CORE_COLOR[S.core], S.core === 'storm' ? 0.16 : 0.4, 0.07, S.core === 'ember' ? -2 : 0); }
  }

  /* ---------- the legends ---------- */
  /** Shadowbane strikes twice: the second blow is made of the first one's shadow. */
  echo(S: Style, x: number, y: number, z: number, yaw: number, R: number, spin: boolean) {
    const v = this.vfx, P = S.P, pal = [P[0], P[1], P[2], P[3], P[4]], span = spin ? TAU * 0.9 : 3.1, out = R + 0.75; v.crest(x, y + 0.12, z, yaw, span, out - 0.62, out, -1, 0.44, pal, -0.24, 0.35, 0.9); v.crest(x, y + 0.02, z, yaw + 0.12, span * 0.9, out - 1.25, out - 0.5, -1, 0.38, S.dark, -0.24, 0.25, 1);
    for (let i = 0; i < 8; i++) { const a = yaw + (i / 7 - 0.5) * span, r = out * rnd(0.95, 0.75); this.spark(x + Math.sin(a) * r, y - 0.2, z + Math.cos(a) * r, 0, rnd(2, 0.8), 0, P[2 + (i & 1)], rnd(0.6, 0.35), 0.085, -1); }
  }
  /** The Widow's wave: a crescent of sea that runs away from the hero, a darker swell under it. */
  surf(s: Shot, P: readonly string[], yaw: number) {
    const v = this.vfx, dx = Math.sin(yaw), dz = Math.cos(yaw), q = v.crest(s.x - dx * 1.7, s.y, s.z - dz * 1.7, yaw, 2.1, 0.95, 2.15, 1, 1, P, 0.05, 0.75, 0.7), w = v.crest(s.x - dx * 2.1, s.y - 0.35, s.z - dz * 2.1, yaw, 2.3, 0.9, 2, -1, 0.95, [P[0], P[0], P[1], P[2], P[3]], 0, 0.4, 0.9);
    q.vx = w.vx = s.vx; q.vz = w.vz = s.vz; s.trail = q; s.trailGen = q.gen;
  }
  /** Out of a roll: a black cross with a violet heart. */
  ambush(S: Style, x: number, y: number, z: number, yaw: number) {
    const v = this.vfx, P = S.P, ux = Math.cos(yaw), uz = -Math.sin(yaw), l = 1.5, fx = Math.sin(yaw) * 0.8, fz = Math.cos(yaw) * 0.8, cross = (pal: readonly string[], w: number, k: number, secs: number) => { for (const s of [-1, 1]) v.cut(x - (ux * s * l + fx) * k, y + 0.6 * k, z - (uz * s * l + fz) * k, x + (ux * s * l + fx) * k, y - 0.5 * k, z + (uz * s * l + fz) * k, w, secs, pal, false, 0, false, 0.5 * s); };
    cross([P[0], P[0], P[1], P[2], P[4]], 1.1, 1, 0.42); this.after(0.07, () => cross(S.dark, 0.6, 1.2, 0.4)); v.star(x, y, z, 1.15, 0.24, P, 8); v.wave(x, y - 0.75, z, 0.4, 1.9, 0.5, 0.4, P); v.shards(x, y, z, 0, 1, 12, 5, [P[0], P[1], P[0], P[2]], 0.13, { spread: 3.14, long: 2.4, hot: 0.5, glow: P[2], up: 0.9 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; this.spark(x + Math.sin(a) * 1.5, y - 0.3, z + Math.cos(a) * 1.5, -Math.sin(a) * 2.6, 1.6, -Math.cos(a) * 2.6, P[2 + (i & 1)], 0.5, 0.1, -1); } // the light falls back in
  }
  /** The Salt Widow's Captain steps out of the water, slashes once and sinks. onCut at the moment of his blow. */
  captain(S: Style, x: number, y: number, z: number, yaw: number, onCut: () => void) {
    this.ghost ??= new Ghost(this.g, S.P); this.ghost.call(x, y, z, yaw); const v = this.vfx, P = S.P; v.decal('pool', x, y, z, 0.75, 0.95, P); v.wave(x, y, z, 0.2, 0.9, 0.4, 0.3, P); for (let i = 0; i < 8; i++) this.spark(x + rnd(0.4, -0.4), y + 0.1, z + rnd(0.4, -0.4), rnd(1.4, -1.4), rnd(4, 2), rnd(1.4, -1.4), P[2 + (i % 3)], 0.5, 0.08, 10);
    this.after(0.26, () => { v.crest(x, y + 0.85, z, yaw, 2.9, 1.35, 2.4, -1, 0.36, P, -0.22, 0.4, 0.9); const sx = Math.sin(yaw), sz = Math.cos(yaw); this.temper(S, x + sx * 1.9, y + 0.8, z + sz * 1.9, -sz, sx, 2); onCut(); });
  }
}

/** One ghost is enough; he is called again and again. Body, and an arm with a cutlass that swings. */
class Ghost {
  private root = new THREE.Group(); private arm = new THREE.Group(); private mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 }); private t = 9; private y = 0; private sx = 0; private sz = 0; private x = 0; private z = 0;
  constructor(g: Game, P: readonly string[]) {
    const [a, b, c, d, e] = P, body = new THREE.Mesh(boxGeo([
      [-0.2, 0, -0.1, 0.16, 0.42, 0.2, a], [0.05, 0, -0.1, 0.14, 0.42, 0.2, a], [-0.28, 0.36, -0.17, 0.56, 0.3, 0.34, b], [-0.25, 0.6, -0.16, 0.5, 0.42, 0.32, b], [-0.06, 0.4, 0.13, 0.12, 0.6, 0.06, d], [-0.28, 0.62, -0.18, 0.56, 0.08, 0.37, a], // boots, coat, shirt, belt
      [-0.36, 0.86, -0.16, 0.18, 0.12, 0.32, c], [0.18, 0.86, -0.16, 0.18, 0.12, 0.32, c], [0.26, 0.5, -0.09, 0.14, 0.44, 0.18, b], // epaulettes, left arm
      [-0.2, 1.02, -0.17, 0.4, 0.34, 0.34, c], [-0.17, 0.9, 0.12, 0.34, 0.24, 0.1, d], [-0.12, 1.2, 0.17, 0.08, 0.07, 0.02, e], [0.05, 1.2, 0.17, 0.08, 0.07, 0.02, e], // head, beard, eyes
      [-0.4, 1.34, -0.24, 0.8, 0.09, 0.5, a], [-0.24, 1.42, -0.16, 0.48, 0.16, 0.32, a], [-0.34, 1.42, 0.16, 0.68, 0.12, 0.08, b], [-0.06, 1.44, 0.24, 0.12, 0.1, 0.03, e], // tricorn
    ]), this.mat), arm = new THREE.Mesh(boxGeo([[-0.08, -0.08, 0, 0.16, 0.16, 0.42, b], [-0.1, -0.1, 0.36, 0.2, 0.2, 0.1, d], [-0.04, -0.12, 0.44, 0.08, 0.24, 0.07, d], [-0.03, -0.06, 0.5, 0.06, 0.12, 0.5, e], [-0.03, -0.02, 0.95, 0.06, 0.14, 0.24, d], [-0.03, 0.05, 1.14, 0.06, 0.12, 0.12, c]]), this.mat);
    this.arm.position.set(-0.3, 0.88, 0); this.arm.add(arm); this.root.add(body, this.arm); this.root.visible = false; this.root.scale.setScalar(1.12); g.scene.add(this.root);
  }
  call(x: number, y: number, z: number, yaw: number) { this.t = 0; this.x = x; this.y = y; this.z = z; this.sx = Math.sin(yaw); this.sz = Math.cos(yaw); this.root.rotation.y = yaw; this.root.visible = true; this.update(0); }
  update(dt: number) {
    if (!this.root.visible) return; const t = (this.t += dt); if (t > 0.85) { this.root.visible = false; return; }
    const up = Math.min(1, t / 0.16), out = Math.max(0, (t - 0.55) / 0.3), cut = Math.min(1, Math.max(0, (t - 0.2) / 0.13)), k = cut * 0.35; // rise, lunge, sink
    this.mat.opacity = Math.min(0.72, up) * (1 - out); this.root.position.set(this.x + this.sx * k, this.y - 0.9 * (1 - up) - 0.5 * out * out, this.z + this.sz * k); this.arm.rotation.set(-0.25 + cut * 0.35, -1.7 + cut * 3, 0, 'YXZ');
  }
}
