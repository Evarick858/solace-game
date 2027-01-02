// What Lumi can do when she has gathered enough light. Flare is hers from the first beacon on; the other three are stars in the sky.
import * as THREE from 'three';
import type { Enemies } from './enemies';
import type { HeroCombat } from './weapons';
import type { Stars } from './stars';
import type { Game } from './api';
import { Cloud } from './ambience';
import { ITEMS } from './items';
import { H } from './world';

export type PowerId = 'flare' | 'lance' | 'fall' | 'hearth';
export const POWER: Record<PowerId, { name: string; icon: string; star: string | null; cost: number }> = { flare: { name: 'Flare', icon: 'pow_flare', star: null, cost: 1 }, lance: { name: 'Lance', icon: 'pow_lance', star: 'lance', cost: 0.8 }, fall: { name: 'Starfall', icon: 'pow_fall', star: 'fall', cost: 1 }, hearth: { name: 'Hearthglow', icon: 'pow_hearth', star: 'hglow', cost: 1 } };
const c = (h: string) => new THREE.Color(h), GOLD = c('#ffce5c'), PALE = c('#fff6d8'), SKY = c('#8fe3ff'), BLUE = c('#3f9fe8'), WARM = c('#ff9a4a');
interface Bolt { x: number; y: number; z: number; t: number; dmg: number }

export class Powers {
  /** 0..1 */ light = 0.5; /** places that stay bright for a while: game.ts turns them into lamps */ glows: { x: number; y: number; z: number; r: number; t: number }[] = [];
  private add: Cloud; private halo: Cloud; private beam: { x: number; y: number; z: number; yaw: number; t: number; len: number; hit: boolean; dmg: number } | null = null; private bolts: Bolt[] = []; private ring: { x: number; y: number; z: number; t: number; tick: number; dmg: number } | null = null; private flare: { t: number; x: number; y: number; z: number; dmg: number; done: boolean } | null = null; private t = 0; private told = false; private own = false;
  constructor(private g: Game, private E: Enemies, private combat: HeroCombat, private stars: Stars) {
    this.add = new Cloud(g.scene, 'add', 260); this.halo = new Cloud(g.scene, 'halo', 60);
    g.on(e => { if (e.k === 'hit' && !this.own) this.fill(0.022 + Math.min(0.03, e.dmg * 0.0012)); else if (e.k === 'kill') this.fill(e.elite ? 0.3 : e.id === 'undead' ? 0.015 : 0.07); });
  }
  get known(): PowerId[] { return (Object.keys(POWER) as PowerId[]).filter(k => k === 'flare' ? this.g.save.lit.length > 0 : this.stars.has(POWER[k].star!)); }
  get now(): PowerId | null { const k = this.known; return k.includes(this.g.save.power as PowerId) ? (this.g.save.power as PowerId) : k[0] ?? null; }
  get cost() { const p = this.now; return p ? POWER[p].cost * (this.stars.has('twin') ? 0.7 : 1) : 1; }
  fill(n: number) { const was = this.light >= this.cost; this.light = Math.min(1, this.light + n * this.g.stats.charge); if (!was && this.light >= this.cost && this.now) { this.g.sfx('lumi', 0.5); if (!this.told && !this.g.save.flags['l:power']) { this.told = true; this.g.save.flags['l:power'] = 1; this.g.say(`Lumi: I am FULL. ${document.body.classList.contains('touch') ? 'Tap my picture' : 'Press R'} and stand back. Or do not, it does not hurt you.`, 6); } } }
  next() { const k = this.known; if (k.length < 2) return; const i = k.indexOf(this.now!); this.g.save.power = k[(i + 1) % k.length]; this.g.sfx('equip', 0.6); this.g.ui.toast(`Lumi: ${POWER[this.now!].name}`); }
  private strength() { let d = 3; for (const s of this.g.save.inv.slots) if (s) d = Math.max(d, ITEMS[s.id].dmg ?? 0); return d * this.g.stats.power * (1 + (this.stars.level - 1) * 0.02); }

  cast(): boolean {
    const g = this.g, p = this.now, h = g.hero; if (!p) { g.sfx('deny', 0.5); return false; } if (this.light < this.cost || this.beam || this.flare) { g.sfx('deny', 0.5); return false; }
    this.light -= this.cost; const D = this.strength(), x = h.pos.x, y = h.visY, z = h.pos.z; g.sfx('power'); g.save.flags['did:power'] = 1; g.log('power:' + p); g.log('power');
    if (p === 'flare') { this.flare = { t: 0, x, y, z, dmg: D * 2.4, done: false }; h.inv = Math.max(h.inv, 0.55); }
    else if (p === 'lance') { const e = this.E.aimAt(x, z, 11); let yaw = h.yaw; if (e) { const a = Math.atan2(e.x - x, e.z - z), d = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (Math.abs(d) < 1 || this.E.auto || this.E.focus) yaw = a; } h.yaw = yaw; this.beam = { x, y: y + 0.8, z, yaw, t: 0, len: 13, hit: false, dmg: D * 4.2 }; }
    else if (p === 'fall') { for (let i = 0; i < 10; i++) this.bolts.push({ x: 0, y: -1, z: 0, t: -0.15 - i * 0.14, dmg: D * 1.5 }); }
    else { this.ring = { x, y: h.pos.y, z, t: 0, tick: 0, dmg: D * 0.45 }; this.glows.push({ x, y: y + 1, z, r: 9, t: 6.5 }); g.heal(2); }
    return true;
  }
  private boom(x: number, y: number, z: number, r: number, dmg: number, kb: number, stun: number) { return this.blow({ x, y, z, dirX: 0, dirZ: 1, reach: r, arc: -1, dmg, kb, stun, shot: true }); }
  /** hits by the powers themselves do not fill the meter again */
  private blow(h: object) { this.own = true; try { return this.E.strike(h as never); } finally { this.own = false; } }

  update(dt: number) {
    const g = this.g, h = g.hero, L = g.lumi.root.position, fx = this.combat.fx; this.t += dt; this.add.begin(); this.halo.begin();
    if (g.save.lit.length) this.fill(dt * (g.dark(h.pos.x, h.pos.z) < 0.3 ? 0.006 : 0.003));
    for (const q of this.glows) q.t -= dt; if (this.glows.some(q => q.t <= 0)) this.glows = this.glows.filter(q => q.t > 0);
    const f = this.flare;
    if (f) { // she climbs, holds her breath, and is briefly the sun
      f.t += dt; const up = Math.min(1, f.t / 0.28); L.set(h.pos.x, h.visY + 1.6 + up * 0.9, h.pos.z); if (!f.done) { const k = 1 - up; for (let i = 0; i < 8; i++) { const a = i * 0.785 + this.t * 9; this.add.add(L.x + Math.cos(a) * k * 2.4, L.y + k, L.z + Math.sin(a) * k * 2.4, 0.12, 0.12, 0.12, PALE, 1.4); } }
      if (up >= 1 && !f.done) { f.done = true; const x = h.pos.x, y = h.pos.y, z = h.pos.z; this.boom(x, y, z, 6.2, f.dmg, 15, 1.4); for (const s of this.E.fx.shots) if (!s.good && s.kind !== 'blade') s.life = 0; fx.ring(x, y + 0.2, z, 0.4, 8.5, 2.2, 0.55, ['#ffffff', '#ffe9a8', '#ffb04a']); fx.ring(x, y + 1, z, 0.2, 6, 1.4, 0.4, ['#ffffff', '#c4f2ff', '#5cb4ee']); g.bits.sparkle(x, y + 1, z, ['#ffffff', '#ffce5c', '#8fe3ff'], 46, 9); g.shake(0.45); g.hitStop(0.06); g.flash(0.55); this.glows.push({ x, y: y + 1, z, r: 13, t: 9 }); }
      if (f.done) { const u = (f.t - 0.28) / 0.5, k = Math.max(0, 1 - u); this.halo.add(f.x, f.y + 1, f.z, 13 * (0.5 + u), 7, 13 * (0.5 + u), GOLD, k * 0.7); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.2; this.add.add(f.x + Math.sin(a) * (1 + u * 4), f.y + 0.6, f.z + Math.cos(a) * (1 + u * 4), 0.16 * k + 0.02, 0.16, 3.2 * k, i % 2 ? PALE : GOLD, k * 1.3, a); } if (u >= 1) this.flare = null; }
    }
    const b = this.beam;
    if (b) {
      b.t += dt; const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), u = Math.min(1, b.t / 0.16); L.set(b.x + sx * b.len * u, b.y, b.z + sz * b.len * u);
      if (!b.hit) { b.hit = true; this.blow({ x: b.x, y: b.y - 0.8, z: b.z, dirX: sx, dirZ: sz, reach: b.len, arc: 0.999, wide: 1.1, dmg: b.dmg, kb: 9, stun: 0.6, shot: true }); fx.streak(b.x, b.y, b.z, b.yaw, 0.2, b.len, 2.4, 0.5, ['#ffffff', '#c4f2ff', '#4fa8f0']); g.shake(0.3); g.hitStop(0.05); h.push.set(-sx * 4, 0, -sz * 4); this.glows.push({ x: b.x + sx * 6, y: b.y, z: b.z + sz * 6, r: 8, t: 3 }); for (let i = 0; i < 26; i++) { const k = Math.random() * b.len; g.bits.spark(b.x + sx * k, b.y, b.z + sz * k, (Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5, i % 2 ? '#ffffff' : '#8fe3ff', 0.6, 0.11, 3); } }
      const k = Math.max(0, 1 - b.t / 0.55), l = b.len * u, mx = b.x + sx * l / 2, mz = b.z + sz * l / 2, w = k * (1 + Math.sin(b.t * 70) * 0.12); this.add.add(mx, b.y, mz, 1.3 * w, 0.5 * w, l, BLUE, 0.5, b.yaw); this.add.add(mx, b.y, mz, 0.7 * w, 0.36 * w, l, SKY, 0.9, b.yaw); this.add.add(mx, b.y, mz, 0.28 * w, 0.22 * w, l, PALE, 1.8, b.yaw); if (b.t > 0.6) this.beam = null;
    }
    for (const q of this.bolts) {
      const was = q.t; q.t += dt; if (q.t < 0) continue; if (was < 0) { const e = this.pickFoe(q), a = Math.random() * 6.28, r = Math.random() * 5; q.x = e ? e.x + (Math.random() - 0.5) * 0.6 : h.pos.x + Math.cos(a) * r; q.z = e ? e.z + (Math.random() - 0.5) * 0.6 : h.pos.z + Math.sin(a) * r; q.y = g.world.floorAt(q.x, Math.min(H, h.pos.y + 3), q.z); }
      const u = q.t / 0.34; if (u < 1) { const y = q.y + (1 - u) * 13, ox = (1 - u) * -4; this.add.add(q.x + ox, y, q.z, 0.34, 0.5, 0.34, PALE, 2, 0, 0, 0.3); this.add.add(q.x + ox * 1.12, y + 1.1, q.z, 0.24, 2.4, 0.24, SKY, 0.9, 0, 0, 0.3); this.halo.add(q.x, q.y + 0.1, q.z, 1.8 * u, 0.5, 1.8 * u, SKY, 0.4); }
      else if (was / 0.34 < 1) { this.boom(q.x, q.y, q.z, 1.7, q.dmg, 5, 0.3); fx.ring(q.x, q.y + 0.15, q.z, 0.2, 2.2, 0.7, 0.35, ['#ffffff', '#c4f2ff', '#5cb4ee']); g.bits.sparkle(q.x, q.y + 0.4, q.z, ['#ffffff', '#8fe3ff', '#ffe9a8'], 9, 5); g.sfx('ice', 0.45, q.x, q.z); g.shake(0.12); }
    }
    if (this.bolts.length) this.bolts = this.bolts.filter(q => q.t < 0.4);
    const r = this.ring;
    if (r) {
      r.t += dt; const k = Math.min(1, r.t * 3, (6.5 - r.t) * 1.5); L.set(r.x, r.y + 1.9 + Math.sin(this.t * 3) * 0.1, r.z); for (let i = 0; i < 30; i++) { const a = i * 0.2094 + this.t * 0.35, q = 4.1 + Math.sin(i * 2.4 + this.t * 2) * 0.12; this.add.add(r.x + Math.sin(a) * q, g.world.floorAt(r.x + Math.sin(a) * q, r.y + 2.2, r.z + Math.cos(a) * q) + 0.12 + (i % 3) * 0.06, r.z + Math.cos(a) * q, 0.5, 0.12, 0.1, i % 3 ? WARM : GOLD, k * 1.1, a); } this.halo.add(r.x, r.y + 0.6, r.z, 9, 3, 9, WARM, 0.22 * k);
      if (Math.random() < dt * 16) { const a = Math.random() * 6.28, q = Math.random() * 4; g.bits.spark(r.x + Math.cos(a) * q, r.y + 0.1, r.z + Math.sin(a) * q, 0, 1.6, 0, Math.random() < 0.5 ? '#ffce5c' : '#ff9a4a', 0.9, 0.09, -0.5); }
      if ((r.tick -= dt) <= 0) { r.tick = 0.8; this.boom(r.x, r.y, r.z, 4.1, r.dmg, 2, 0); if (Math.hypot(h.pos.x - r.x, h.pos.z - r.z) < 4.3 && g.hp < g.maxHp) { g.heal(1); fx.word('1', h.pos.x, h.pos.y + 1.9, h.pos.z, '#8ff0a0'); } } if (r.t > 6.5) this.ring = null;
    }
    if (this.now && this.light >= this.cost && Math.random() < dt * 7) g.bits.spark(L.x + (Math.random() - 0.5) * 0.7, L.y + (Math.random() - 0.5) * 0.5, L.z + (Math.random() - 0.5) * 0.7, 0, 0.8, 0, '#ffce5c', 0.6, 0.08);
    this.add.end(); this.halo.end();
  }
  private pickFoe(q: Bolt): { x: number; z: number } | null { const h = this.g.hero.pos, l: { x: number; z: number }[] = []; for (const f of this.E.foes) if (!f.dead && !f.dying && !f.hidden && Math.hypot(f.pos.x - h.x, f.pos.z - h.z) < 10) l.push(f.pos); const b = this.E.boss; if (b) l.push(b, b); return l.length ? l[Math.floor(Math.random() * l.length)] : null; }
}
