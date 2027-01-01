// What every lord of the Dark shares: phases, choosing a move, roaring, dying. Each lord has a file of its own and is a small state machine on top of Unit.
import * as THREE from 'three';
import { B, H, clamp, lerp } from './world';
import { Box, Unit } from './actors';
import { Mark } from './weapons';
import type { Enemies } from './enemies';
import type { BossId, Game, Hit, ItemId } from './api';

export const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const out3 = (u: number) => 1 - (1 - clamp(u, 0, 1)) ** 3;
export type J = THREE.Group;

export abstract class Boss extends Unit {
  title = ''; sub = ''; state = 'intro'; st = 0; t = 0; cd = 1; last = ''; done = 0; phase = 1; gone = false; airborne = false; burnDmg = 1; burnT = 0; home = new THREE.Vector3(); aim = 0; n = 0; introTime = 2.2; protected g: Game; protected timers: { t: number; f: () => void }[] = []; private boom = 0; /** shares of health at which the next phase begins */ protected steps = [0.66, 0.33]; protected loot: [ItemId, number][] = []; protected glow = ['#d9b8ff', '#a45cff', '#3a1470'];
  constructor(public id: BossId, protected E: Enemies, x: number, y: number, z: number) { super(); this.g = E.g; this.home.set(x, y, z); this.kbMul = 0.04; this.place(x, y, z); this.mat.u.uFade.value = 0; }
  protected go(s: string) { this.state = s; this.st = 0; this.n = 0; }
  protected later(t: number, f: () => void) { this.timers.push({ t, f }); }
  protected mark(...a: Parameters<Enemies['fx']['mark']>): Mark { return this.E.fx.mark(...a); }
  protected get dist() { const h = this.g.hero.pos; return Math.hypot(h.x - this.pos.x, h.z - this.pos.z); }
  protected get bearing() { const h = this.g.hero.pos; return Math.atan2(h.x - this.pos.x, h.z - this.pos.z); }
  protected floor(x: number, z: number, y = this.home.y) { return this.g.world.floorAt(x, Math.min(H, y + 2.6), z); }
  /** Pick the next move, never the same one twice in a row. */
  protected choose(list: [string, number][]): string { const l = list.filter(q => q[0] !== this.last && q[1] > 0), sum = l.reduce((s, q) => s + q[1], 0); let k = rnd(sum); for (const q of l) { k -= q[1]; if (k <= 0) return (this.last = q[0]); } return (this.last = (l[0] || list[0])[0]); }
  protected roar(power = 0.6) { const p = this.pos; this.cry('roar'); this.g.shake(power); this.E.fx.ring(p.x, p.y + 0.3, p.z, 0.5, 8, 1.6, 0.8, this.glow); this.E.fx.ring(p.x, p.y + 0.3, p.z, 0.2, 5, 1, 0.6, this.glow); }
  struck() {
    if (this.dead) return; const low = this.max * (this.steps[this.phase - 1] ?? 0); if (this.phase <= this.steps.length && this.hp < low) { this.hp = Math.max(this.hp, low - this.max * 0.03); this.phase++; this.enrage(); return; } /* no blow is big enough to skip a phase */ if (this.hp > 0) return;
    this.dead = true; this.hp = 0; this.st = 0; this.n = 0; this.hidden = false; this.timers = []; this.E.fx.clearMarks(); this.E.fx.clearShots(); this.E.calm(); for (const f of this.E.foes) if (!f.dying) { f.drop(); f.fading = 0.5; }
    this.g.hitStop(0.9); this.g.shake(0.7); this.g.ui.bossBar(this.title, 0); this.E.fx.slash(this.pos.x, this.pos.y + 1.2, this.pos.z, this.bearing, TAU * 0.98, 1, 5, 1, 0.5, this.glow, 0.2);
  }
  /** the name of each phase after the first, shown when it begins */ protected names: [string, string][] = [];
  /** thick pixel effects, see vfx.ts */ protected get v() { return this.E.fx.v; }
  /** a sound of its own: fx:<boss>_<move> */ protected cry(move: string, vol = 1) { this.g.sfx(`fx:${this.id}_${move}`, vol, this.pos.x, this.pos.z); }
  protected enrage() { this.roar(0.7); this.E.fx.word('!', this.pos.x, this.visY + this.h + 0.6, this.pos.z, '#ff5a4a', 2); }
  /** Rises, shakes, bursts into light. */
  private perish(dt: number) {
    const p = this.pos, u = this.st / 2.6, b = this.g.bits; this.boom -= dt; this.mat.u.uFlash.value = u > 0.88 ? 1 : Math.sin(this.st * 22 + u * u * 40) > 0.55 ? 0.3 + u * 0.35 : 0; this.collapse(Math.min(1, u), dt);
    if (this.boom <= 0) { this.boom = 0.22 - u * 0.12; const x = p.x + rnd(1.5, -1.5) * this.r, y = this.visY + rnd(this.h), z = p.z + rnd(1.5, -1.5) * this.r; b.sparkle?.(x, y, z, ['#ffffff', ...this.glow], 9, 5, -2); this.g.shake(0.15 + u * 0.25); this.g.sfx('fx:crumble', 0.4, x, z); }
    for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(3.5, 2); b.spark?.(p.x + Math.cos(a) * r, this.visY + rnd(2.5), p.z + Math.sin(a) * r, -Math.cos(a) * r * 2, 1.5, -Math.sin(a) * r * 2, this.glow[i], 0.45, 0.12); }
    if (this.st < 2.6) return; this.gone = true; const c = this.visY + this.h * 0.4; this.g.hitStop(0.3); this.g.shake(0.9); this.g.sfx('boss_die'); for (let i = 0; i < 4; i++) this.E.fx.ring(p.x, p.y + 0.2 + i * 0.5, p.z, 0.3, 9 - i * 1.6, 2, 0.6 + i * 0.12, ['#ffffff', this.glow[0], this.glow[1]]); b.sparkle?.(p.x, c, p.z, ['#ffffff', '#ffce5c', this.glow[0], this.glow[1]], 90, 9, 3); b.burst(p.x, c, p.z, ['#fff6e0', this.glow[1], '#ffce5c'], 50, 7);
    for (const [id, n] of this.loot) { const y = this.floor(p.x, p.z, p.y) + 1; if (id === 'coin') for (let i = 0; i < 6; i++) this.g.drop(p.x + rnd(1, -1), y, p.z + rnd(1, -1), 'coin', Math.ceil(n / 6)); else this.g.drop(p.x + rnd(0.6, -0.6), y, p.z + rnd(0.6, -0.6), id, n); }
  }
  /** Told which part was struck, after the damage is done. */
  touched(_orb: number, _dmg: number) { /* most bosses do not care */ }
  protected abstract collapse(u: number, dt: number): void;
  protected abstract act(dt: number): void;
  protected abstract pose(dt: number): void;
  protected begin() { this.go('chase'); this.cd = 0.4; }
  update(dt: number) {
    this.st += dt; this.t += dt; const u = this.mat.u;
    if (this.dead) { this.perish(dt); return; }
    u.uFlash.value = this.flash > 0 ? 0.45 : 0; const T = u.uTint.value; if (this.frost > 0.4) T.set(0.5, 0.85, 1.3, 0.3); else if (this.burn > 0) T.set(1.4, 0.55, 0.2, 0.2); else T.w = 0;
    if (this.state === 'intro') { u.uFade.value = Math.min(1, this.st / 0.9); this.yaw = this.bearing; if (!this.n && this.st > 0.9) { this.n = 1; this.roar(0.8); this.g.ui.banner(this.title, this.sub); } if (this.st > this.introTime) this.begin(); this.pose(dt); return; }
    for (const q of this.timers) if ((q.t -= dt) <= 0) q.f(); if (this.timers.length) this.timers = this.timers.filter(q => q.t > 0);
    this.act(dt); if (!this.dead) this.pose(dt);
  }
  cleanup() { this.timers = []; this.mat.dispose(); this.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
}

