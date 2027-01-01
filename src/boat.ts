// Rafts and sailing boats: launched from the hand, boarded with F, steered like walking but with the weight of a hull. They stay where you leave them.
import * as THREE from 'three';
import type { Game, ItemId, SaveState } from './api';
import { Box, bodyMat, boxGeo } from './actors';
import { SEA, WATER_Y, clamp } from './world';

export type Craft = 'raft' | 'sailboat';
export interface Boat { k: Craft; x: number; z: number; yaw: number }
const W1 = '#a5784e', W2 = '#8a6040', W3 = '#c59a68', DARK = '#5d4032', ROPE = '#e0cb96', CLOTH = '#efe2c8', CLOTH2 = '#d9c6a2', RED = '#b4503e', IRON = '#4c475c';
const RAFT: Box[] = [...[-0.84, -0.5, -0.16, 0.18, 0.52].flatMap((x, i): Box[] => [[x, -0.14, -1.2 + (i % 2) * 0.1, 0.32, 0.28, 2.34, i & 1 ? W2 : W1], [x + 0.04, 0.13, -1.16 + (i % 2) * 0.1, 0.24, 0.05, 2.24, i & 1 ? W1 : W3]]), ...[-0.84, 0.66].flatMap((z): Box[] => [[-0.9, 0.14, z, 1.8, 0.1, 0.16, DARK], [-0.72, 0.2, z - 0.03, 0.1, 0.07, 0.22, ROPE], [0.62, 0.2, z - 0.03, 0.1, 0.07, 0.22, ROPE]]), [0.62, 0.16, 0.98, 0.1, 0.72, 0.1, DARK], [0.56, 0.84, 0.92, 0.22, 0.06, 0.22, IRON], [0.59, 0.66, 0.95, 0.16, 0.2, 0.16, '*#ffc25a']];
const HULL: Box[] = [[-0.66, -0.24, -1.7, 1.32, 0.26, 3, W2], [-0.5, -0.24, 1.3, 1, 0.3, 0.5, W2], [-0.3, -0.2, 1.8, 0.6, 0.34, 0.4, W2], [-0.64, 0.02, -1.66, 1.28, 0.07, 3, W3], [-0.44, 0.02, 1.3, 0.88, 0.07, 0.56, W3], ...[-1, 1].flatMap((s): Box[] => [[s > 0 ? 0.6 : -0.74, -0.06, -1.74, 0.14, 0.46, 3.08, W1], [s > 0 ? 0.58 : -0.76, 0.34, -1.76, 0.18, 0.08, 3.12, DARK], [s > 0 ? 0.42 : -0.56, -0.04, 1.3, 0.14, 0.5, 0.56, W1], [s > 0 ? 0.2 : -0.36, 0, 1.82, 0.16, 0.54, 0.42, W1]]),
  [-0.68, -0.06, -1.8, 1.36, 0.56, 0.14, W1], [-0.1, -0.1, 2.16, 0.2, 0.9, 0.16, DARK], [-0.58, 0.22, -0.34, 1.16, 0.08, 0.3, W1], [-0.07, -0.3, -2.0, 0.14, 0.9, 0.22, DARK], [-0.05, 0.56, -1.9, 0.1, 0.08, 0.6, W3], [-0.08, 0.05, 0.36, 0.16, 3.5, 0.16, DARK], [-0.11, 0.05, 0.33, 0.22, 0.24, 0.22, IRON], [0.2, 0.09, 0.9, 0.34, 0.28, 0.34, W1], [0.18, 0.2, 0.88, 0.38, 0.06, 0.38, IRON], [-0.5, 0.09, 0.8, 0.3, 0.12, 0.3, ROPE], [-0.12, 0.8, 2.13, 0.24, 0.06, 0.24, IRON], [-0.09, 0.56, 2.15, 0.18, 0.24, 0.18, '*#ffc25a']];
/** the sail hangs from a gaff, and turns around the mast; five strips so it can belly out */
const SAIL: Box[] = [[-0.05, 0.62, -1.9, 0.1, 0.1, 2, W3], [-0.045, 2.96, -1.42, 0.09, 0.09, 1.5, W3], ...[0, 1, 2, 3, 4].map((k): Box => [0.03 + Math.sin((k + 0.5) / 5 * Math.PI) * 0.2, 0.72 + k * 0.45, -1.82 + k * 0.1, 0.05, 0.46, 1.8 - k * 0.1, k === 2 ? RED : k & 1 ? CLOTH2 : CLOTH]), [0.05, 0.9, -1.1, 0.24, 1.7, 0.04, CLOTH2]];
const FLAG: Box[] = [[-0.02, 0, -0.5, 0.04, 0.16, 0.5, RED], [-0.02, 0.03, -0.72, 0.04, 0.1, 0.24, RED]];
const SIZE: Record<Craft, { l: number; w: number; deck: number; max: number; turn: number; acc: number; stand: number }> = { raft: { l: 1.15, w: 0.8, deck: 0.2, max: 4.4, turn: 1.9, acc: 1.3, stand: -0.1 }, sailboat: { l: 2.1, w: 0.7, deck: 0.1, max: 9.4, turn: 1.25, acc: 0.75, stand: -1.05 } };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), FOAM = ['#ffffff', '#cdeef2', '#8fcbdb'];

class Model { root = new THREE.Group(); sail: THREE.Group | null = null; flag: THREE.Group | null = null; mat = bodyMat();
  constructor(k: Craft) { const put = (o: THREE.Group, b: Box[]) => { const m = new THREE.Mesh(boxGeo(b), this.mat); m.castShadow = m.receiveShadow = true; o.add(m); }; put(this.root, k === 'raft' ? RAFT : HULL); if (k === 'sailboat') { this.sail = new THREE.Group(); put(this.sail, SAIL); this.sail.position.set(0, 0, 0.44); this.flag = new THREE.Group(); put(this.flag, FLAG); this.flag.position.set(0, 3.5, 0.44); this.root.add(this.sail, this.flag); } } }

export class Boats {
  aboard: Boat | null = null; private v = 0; private shown = new Map<Boat, Model>(); private wake = 0; private heel = 0; private knock = 0; private gust = 0;
  constructor(private g: Game, private blocked: (x: number, y: number, z: number) => boolean) {}
  get list(): Boat[] { return ((this.g.save as SaveState).boats ??= []); }
  /** Where the wind blows to. It wanders over the day, and never quite drops. */
  get wind() { const t = this.g.day * 1.7 + this.g.time * 2.4; return Math.sin(t) * 1.9 + Math.sin(t * 0.37 + 2) * 2.3; }
  private wet(x: number, z: number) { const w = this.g.world, X = Math.floor(x), Z = Math.floor(z); return w.isWater(X, Z) && !w.get(X, SEA - 1, Z) && !w.get(X, SEA, Z) && !w.get(X, SEA + 1, Z); }
  private fits(k: Craft, x: number, z: number, yaw: number) { const q = SIZE[k], s = Math.sin(yaw), c = Math.cos(yaw); for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of a === 1 ? [0] : [-1, 1]) { const f = a * q.l, r = b * q.w; if (!this.wet(x + s * f + c * r, z + c * f - s * r)) return false; } return true; }

  /** Set a boat from the bag on the water in front of you. */
  launch(k: Craft): boolean {
    const g = this.g, h = g.hero, p = h.pos; if (this.aboard) return false;
    for (const d of [1.8, 2.4, 3, 3.6, 4.4]) for (const t of [0, 0.5, -0.5]) for (const r of [0, Math.PI / 2]) { const a = h.yaw + t, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, yaw = h.yaw + r; if (Math.abs(p.y - WATER_Y) > 3.2 || !this.fits(k, x, z, yaw)) continue; if (this.list.some(b => Math.hypot(b.x - x, b.z - z) < 3)) continue;
      this.list.push({ k, x, z, yaw }); if (!g.creative) g.take(k, 1); g.sfx('splash'); g.bits.burst(x, WATER_Y + 0.1, z, FOAM, 22, 3); if (!g.save.flags['l:boat']) { g.save.flags['l:boat'] = 1; g.say(k === 'raft' ? 'Lumi: It floats! I had a speech ready for if it did not.' : 'Lumi: A real boat. I am the lamp at the front. This is not up for discussion.', 5); } return true; }
    g.sfx('deny', 0.6); g.say('Lumi: It wants open water, a boat and a half wide.', 3); return false;
  }
  near(): { label: string; go: () => void } | null {
    const g = this.g, p = g.hero.pos; if (this.aboard) { const s = this.shore(); return { label: s ? 'Step ashore' : 'Jump in', go: () => this.leave() }; }
    let best: Boat | null = null, bd = 3; for (const b of this.list) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd && Math.abs(p.y - WATER_Y) < 3.5) { bd = d; best = b; } } if (!best) return null; const b = best;
    if (/^axe_/.test(g.held()?.id ?? '')) return { label: 'Take the boat apart', go: () => { this.list.splice(this.list.indexOf(b), 1); g.drop(p.x, p.y + 1, p.z, b.k as ItemId, 1); g.sfx('break'); g.bits.burst(b.x, WATER_Y + 0.3, b.z, [W1, W2, W3], 16, 3); } };
    return { label: b.k === 'raft' ? 'Board the raft' : 'Board the boat', go: () => this.board(b) };
  }
  board(b: Boat) { const g = this.g, h = g.hero; this.aboard = b; this.v = 0; h.cancel(); h.swimming = h.gliding = false; h.grounded = true; h.vy = 0; h.push.set(0, 0, 0); h.yaw = b.yaw; g.sfx('equip', 0.6); this.seat(); if (!g.save.flags['l:sail'] && b.k === 'sailboat') { g.save.flags['l:sail'] = 1; g.say('Lumi: The little flag shows where the wind goes. Go with it and we fly. Go against it and we... do not.', 6); } }
  /** Dry ground within reach of a long step. */
  private shore(): [number, number, number] | null {
    const b = this.aboard; if (!b) return null; const w = this.g.world; let best: [number, number, number] | null = null, bd = 1e9;
    for (let r = 1; r <= SIZE[b.k].l + 2.2; r += 0.5) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, y = w.floorAt(x, WATER_Y + 2.3, z); if (y < SEA || this.blocked(x, y, z)) continue; const turn = Math.abs(wrap(a - b.yaw)), c = r + turn * 0.3; if (c < bd) { bd = c; best = [x, y, z]; } } return best;
  }
  /** off: no step, the hero has been put somewhere else already */
  leave(off = false) {
    const b = this.aboard, h = this.g.hero; if (!b) return; const s = off ? null : this.shore(); this.aboard = null; this.v = 0; if (off) return;
    if (s) { h.pos.set(...s); h.grounded = true; this.g.sfx('jump', 0.4); } else { const r = SIZE[b.k].w + 0.7; h.pos.set(b.x + Math.cos(b.yaw) * r, WATER_Y - 0.5, b.z - Math.sin(b.yaw) * r); h.grounded = false; this.g.sfx('splash'); this.g.bits.burst(h.pos.x, WATER_Y, h.pos.z, FOAM, 14, 3); } h.vy = 0;
  }
  private bob(b: Boat) { const t = this.g.t, deep = 1 + this.g.rain; return Math.sin(t * 1.3 + b.x * 0.3) * 0.045 * deep + Math.sin(t * 2.1 + b.z * 0.4) * 0.02 * deep; }
  private seat() { const b = this.aboard!, q = SIZE[b.k], h = this.g.hero; h.pos.set(b.x + Math.sin(b.yaw) * q.stand, WATER_Y + q.deck + this.bob(b), b.z + Math.cos(b.yaw) * q.stand); }

  /** Instead of walking. dx, dz: where the player pushes, seen from the camera. */
  drive(dt: number, dx: number, dz: number) {
    const b = this.aboard!, g = this.g, h = g.hero, q = SIZE[b.k], l = Math.min(1, Math.hypot(dx, dz)); this.knock = Math.max(0, this.knock - dt); let turn = 0;
    if (l > 0.1) { const d = wrap(Math.atan2(dx, dz) - b.yaw), grip = b.k === 'raft' ? 1 : 0.5 + 0.5 * Math.min(1, Math.abs(this.v) / 3); turn = clamp(d * 2.6, -q.turn, q.turn) * grip; const yaw = b.yaw + turn * dt; if (this.fits(b.k, b.x, b.z, yaw)) b.yaw = yaw; else turn = 0; }
    this.gust = b.k === 'raft' ? 1 : clamp(0.74 + 0.42 * Math.cos(this.wind - b.yaw), 0.4, 1.16); const push = l > 0.1 ? Math.max(0.12, Math.cos(wrap(Math.atan2(dx, dz) - b.yaw))) : 0, aim = q.max * this.gust * l * push * (g.stats.speed > 1 ? 1 + (g.stats.speed - 1) * 0.4 : 1); this.v += (aim - this.v) * Math.min(1, dt * (aim > this.v ? q.acc : 0.55));
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.x + s * this.v * dt, z = b.z + c * this.v * dt;
    if (this.fits(b.k, x, z, b.yaw)) { b.x = x; b.z = z; } else if (this.fits(b.k, x, b.z, b.yaw)) { b.x = x; this.v *= 1 - dt * 2; } else if (this.fits(b.k, b.x, z, b.yaw)) { b.z = z; this.v *= 1 - dt * 2; } else { if (this.v > 1.5 && !this.knock) { this.knock = 0.6; g.sfx('land', 0.6); g.shake(0.1); } this.v *= -0.2; }
    this.heel += (clamp(-turn * 0.1 * (this.v / q.max), -0.14, 0.14) - this.heel) * Math.min(1, dt * 3); h.speed = 0; h.vy = 0; h.grounded = true; h.swimming = false; if (l > 0.1) h.yaw += wrap(b.yaw - h.yaw) * Math.min(1, dt * 6); this.seat();
    if (this.v > 0.8 && (this.wake -= dt * (0.6 + this.v * 0.16)) < 0) { this.wake = 0.1; for (const e of [-1, 1]) g.bits.spark(b.x - s * q.l + c * q.w * e, WATER_Y + 0.05, b.z - c * q.l - s * q.w * e, c * e * 0.9 - s * 0.4, 0.5, -s * e * 0.9 - c * 0.4, FOAM[Math.floor(Math.random() * 3)], 0.7, 0.12); if (Math.random() < 0.14) g.sfx('splash', 0.1, b.x, b.z); }
  }
  /** Every frame, also while a window is open. */
  update(dt: number) {
    const g = this.g, p = g.hero.pos; for (const b of this.list) {
      const far = Math.hypot(b.x - p.x, b.z - p.z) > 76; let m = this.shown.get(b); if (far) { if (m) { g.scene.remove(m.root); this.shown.delete(b); } continue; } if (!m) { m = new Model(b.k); g.scene.add(m.root); this.shown.set(b, m); }
      const mine = b === this.aboard, t = g.t; m.root.position.set(b.x, WATER_Y + this.bob(b) + 0.02, b.z); m.root.rotation.set(Math.sin(t * 1.1 + b.x) * 0.018 - (mine ? this.v * 0.006 : 0), b.yaw, Math.sin(t * 0.9 + b.z) * 0.022 + (mine ? this.heel : 0), 'YXZ');
      if (m.sail && m.flag) { const w = wrap(this.wind - b.yaw); m.flag.rotation.y = w + Math.PI + Math.sin(t * 5) * 0.16; const trim = clamp(w * 0.42, -0.95, 0.95) + Math.sin(t * 1.7) * 0.02; m.sail.rotation.y += (trim - m.sail.rotation.y) * Math.min(1, dt * 2); m.sail.scale.x = (w > 0 ? 1 : -1) * (mine && this.v > 0.5 ? 1 : 0.45); }
    }
    for (const [b, m] of this.shown) if (!this.list.includes(b)) { g.scene.remove(m.root); this.shown.delete(b); }
  }
  /** Lumi rides at the bow. */
  lamp(out: THREE.Vector3) { const b = this.aboard; if (!b) return false; const l = b.k === 'raft' ? 1 : 2.2; out.set(b.x + Math.sin(b.yaw) * l, WATER_Y + (b.k === 'raft' ? 1.35 : 1.3) + this.bob(b) + Math.sin(this.g.t * 2) * 0.05, b.z + Math.cos(b.yaw) * l); return true; }
}
