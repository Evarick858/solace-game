// Going down into Where You Were Not, and coming up: the fall from the last beacon, the way back, falling off the edge, and everything in the rooms that moves.
// The building and the rules are in abyss.ts. Nothing here ever reaches the save except the rites' own flags: store() writes `back`, the place beside the beacon.
import * as THREE from 'three';
import { Box, Hero, bodyMat, boxGeo, part } from './actors';
import { PIT, inAbyss } from './world';
import { FACES, FALL, HEART, KEEPER_HP, PIT_Y, READS, ROOMS, SCENES, V3, moving, zone } from './abyss';
import { randomLook } from './looks';
import type { Enemies, Foe } from './enemies';
import type { Game, Structure } from './api';
import type { Rites, Use } from './rites';

const VOID = ['#a48cff', '#5a3fd0', '#ffffff'], FELL = ['Lumi: I have you! I have your COLLAR! ...Up. Up you come.', 'Lumi: It let go of you. I do not think it wanted to.', 'Lumi: Down is not a direction here. It is an opinion. A bad one.', 'Lumi: You fell. Again. I am not going to make the joke.'];
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** set by game.ts */
export interface Ground { /** put the hero somewhere and show it */ go(x: number, y: number, z: number): void; /** the hero is flying (creative) */ aloft(): boolean; /** bring along what lies on the ground */ sweep(): void; dry(x: number, z: number): [number, number, number] }

export class Abyss {
  /** where the hero really stands while down there: the only place that is ever saved */ back: { x: number; y: number; z: number } | null = null; from: Structure | null = null; private busy = false;
  private was = false; private hush = false; private safe = new THREE.Vector3(); private look = 0; private fallT = 0; private lost = 0; private said = 0; private t = 0;
  private stage = new THREE.Group(); private folk: { h: Hero; n: number; u: number; v: number; k: number }[] = []; private pale: Hero[] = []; private twin: Hero | null = null; private twinOf: Foe | null = null; private twinSt = ''; private lunge = 5; private tide: THREE.Mesh | null = null; private tideT = 0; private blades: THREE.Mesh[] = []; private spin = 0; private spinV = 0; private rainT = 0; private eyes: THREE.Group | null = null; private stare = 9; private gaze = 0; private thread: THREE.Mesh | null = null; private soft = bodyMat();
  constructor(private g: Game, private E: Enemies, private R: Rites, private ground: Ground) { moving.tick = (s, dt) => this.tick(s, dt); }
  get on() { const p = this.g.hero.pos; return inAbyss(p.x, p.z); }
  get site(): Structure { return this.g.world.beaconFor(PIT.x, PIT.z); }
  /** middle of a cell of the plan */
  private at(u: number, h: number, v: number): V3 { return [PIT.x + u + 0.5, PIT_Y + h, PIT.z + v + 0.5]; }
  private uv(x: number, z: number): [number, number] { return [x - PIT.x - 0.5, z - PIT.z - 0.5]; }
  private far(): number { let k = 0; while (k < ROOMS.length - 1 && ROOMS[k + 1].need.every(f => this.R.has(this.site, f))) k++; return k; }

  /** The light is swallowed, and so is everybody near it. */
  async fall(s: Structure, still: () => boolean): Promise<void> {
    if (this.busy) return; this.busy = true; const g = this.g; try {
      await wait(1500); if (!still()) return; const p = g.hero.pos; g.sfx('fx:dark_roar', 0.8); g.sfx('soul'); g.shake(0.9); this.E.fx.ring(s.x, s.y + 0.4, s.z, 11, 0.3, 1.6, 1.1, ['#ffffff', '#a48cff', '#1b0f3a']); g.bits.sparkle(p.x, p.y + 1, p.z, VOID, 40, 6); await wait(700); if (!still()) return;
      await g.ui.fade(1, 1.1, '#05020c'); if (!still()) { await g.ui.fade(0, 0.5, '#05020c'); return; }
      this.down(s); g.sfx('beacon_charge', 0.5); await wait(500); await g.ui.fade(0, 1.5, '#05020c'); if (!g.creative) g.save.flags['l:abyss'] = 1; g.ui.banner(this.site.name, 'The light went in. So did you');
    } finally { this.busy = false; }
  }
  /** Straight to the landing. Also used by the creative catalogue. */
  down(s: Structure | null) { const g = this.g, p = g.hero.pos; if (!this.on) this.back = { x: p.x, y: p.y, z: p.z }; this.from = s; this.E.clear(); const d = this.at(...ROOMS[0].door); this.ground.go(...d); this.safe.set(...d); g.hero.inv = 2; g.view.yaw = g.view.yawTo = 0.4; g.ui.bossBar(null); }
  private home(): V3 { const b = this.back, s = this.from; return s ? this.ground.dry(s.x, s.z) : b ? [b.x, b.y, b.z] : this.g.world.findSpawn(); }
  private async up() {
    if (this.busy) return; this.busy = true; const g = this.g; try { g.sfx('lumi'); g.hero.inv = 5; await g.ui.fade(1, 0.8, '#fff6e0'); this.E.clear(); this.ground.sweep(); this.ground.go(...this.home()); await g.ui.fade(0, 1, '#fff6e0'); if (!g.creative) g.say('Lumi: Air! ...It is still down there, holding our light. It will wait. It is very good at waiting.', 5); } finally { this.busy = false; }
  }
  /** The Dark is gone: the way out is up, and it is short. Resolves with the beacon to light. */
  async rise(): Promise<Structure | null> {
    const g = this.g, s = this.from; this.busy = true; try { g.hero.inv = 14; await wait(4200); g.sfx('beacon_charge'); g.shake(0.6); const p = g.hero.pos; g.bits.sparkle(p.x, p.y + 1, p.z, ['#ffffff', '#ffe9a8', '#ffce5c'], 60, 7, -4); await g.ui.fade(1, 1.2, '#fff6e0'); this.ground.sweep(); this.E.clear(); this.E.dismiss(); this.ground.go(...this.home()); g.hero.inv = 9; await g.ui.fade(0, 1.1, '#fff6e0'); return s; } finally { this.busy = false; }
  }

  /** Things to press F at that are not part of the rites. */
  find(): Use {
    if (!this.on || this.busy || this.E.boss) return null; const p = this.g.hero.pos, near = (u: number, h: number, v: number, r = 2.2) => { const [x, y, z] = this.at(u, h, v); return Math.abs(y - p.y) < 2 && Math.hypot(x - p.x, z - p.z) < r; };
    if (near(0, 0, 102)) return { label: 'Go back up', go: () => void this.up() };
    const k = this.far(); if (k && !this.g.creative && near(4, 0, 96)) return { label: 'Follow the lights we left', go: () => { const d = this.at(...ROOMS[k].door); this.E.clear(); this.g.sfx('lumi'); this.g.flash(0.6); this.ground.go(...d); this.safe.set(...d); this.g.bits.sparkle(d[0], d[1] + 1, d[2], VOID, 30, 5); } };
    for (const r of READS) if (near(...r.at)) return { label: 'Read', go: () => { this.g.sfx('click'); void this.g.ui.talk([{ who: r.who, text: r.text }]); } }; return null;
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g, on = this.on; if (on !== this.was) { this.was = on; if (on) { this.hush = this.E.quiet; this.E.quiet = true; if (!this.safe.x || !inAbyss(this.safe.x, this.safe.z)) this.safe.set(...this.at(...ROOMS[0].door)); this.build(); g.scene.add(this.stage); } else { this.E.quiet = this.hush; g.scene.remove(this.stage); this.lose(); } }
    if (!on) return; this.t += dt; this.fallT -= dt; const p = g.hero.pos, [u, v] = this.uv(p.x, p.z), k = zone(u, v);
    if ((this.look -= dt) <= 0) { this.look = 0.25; if (g.hero.grounded && !g.hero.swimming && p.y > FALL && this.may(k) && this.firm(p.x, p.y, p.z)) this.safe.copy(p); }
    if (p.y < FALL && this.fallT <= 0 && !this.busy && !this.ground.aloft() && g.hp > 0) { this.fallT = 0.6; if (!g.creative) { g.hp = Math.max(1, g.hp - 2); g.ui.hurt(); g.log('falls:abyss'); g.say(FELL[this.said++ % FELL.length], 3.5); } g.flash(0.35); g.sfx('soul'); g.sfx('hurt', 0.6); this.put(); g.ui.refresh(); }
    else if (!g.creative && !this.may(k) && !this.busy && !g.save.bosses.includes('dark')) { if (this.lost <= 0) { g.say('Lumi: The dark folded. We were there, and now we are here. It wants us to do it properly.', 4.5); this.lost = 8; } g.sfx('soul'); this.put(); }
    this.lost -= dt; for (const f of this.E.foes) if (!f.dying && !f.fading && f.pos.y < FALL) { const [a, b] = this.uv(f.pos.x, f.pos.z), q = this.at(...ROOMS[zone(a, b)].at); f.pos.set(q[0] + Math.random() * 3 - 1.5, q[1] + 2.5, q[2] + Math.random() * 3 - 1.5); f.vx = f.vy = f.vz = f.kx = f.kz = 0; }
    if (Math.random() < dt * 26) { const a = Math.random() * 6.283, r = 5 + Math.random() * 20; g.bits.spark(p.x + Math.sin(a) * r, PIT_Y - 9 + Math.random() * 8, p.z + Math.cos(a) * r, 0, 1.6 + Math.random() * 1.8, 0, Math.random() < 0.75 ? '#7a5cf0' : '#d8ccff', 3.6, 0.08 + Math.random() * 0.1); }
    this.act(dt, u, v); this.watch(dt);
  }
  private may(k: number) { return ROOMS[k].need.every(f => this.R.has(this.site, f)); }
  private put() { const s = this.safe; this.ground.go(s.x, s.y, s.z); this.g.hero.inv = Math.max(this.g.hero.inv, 1.3); this.E.fx.ring(s.x, s.y + 0.2, s.z, 2.6, 0.3, 0.8, 0.5, ['#ffffff', '#a48cff', '#2a1a48']); this.g.bits.sparkle(s.x, s.y + 0.8, s.z, VOID, 18, 4); }
  /** solid ground on every side, out of reach of the blade */
  private firm(x: number, y: number, z: number) { const w = this.g.world; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const f = w.floorAt(x + i, y + 2, z + j); if (f < y - 1.1) return false; } return true; }

  /* ---------- people who are not there ---------- */
  private ghost(look = randomLook(), r = 0.13, g = 0.08, b = 0.3, a = 0.94, fade = 1) { const h = new Hero(look, false); h.mat.u.uTint.value.set(r, g, b, a); h.mat.u.uFade.value = fade; h.root.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = fade === 1; }); return h; }
  private lit(h: Hero, c = '*#e8dcff') { const e = part([[-0.17, 1.22, 0.29, 0.1, 0.13, 0.04, c], [0.07, 1.22, 0.29, 0.1, 0.13, 0.04, c]] as Box[], this.soft); e.castShadow = false; h.body.add(e); return e; }
  private build() {
    if (this.thread) return; const S = this.stage, look = this.g.save.look;
    for (const [u, v, n] of FACES) { const h = this.ghost(n === 3 ? { ...randomLook(), back: 'scarf', backColor: look.backColor } : undefined); this.lit(h); h.pos.set(...this.at(u, 0, v)); h.visY = h.pos.y; S.add(h.root); this.folk.push({ h, n, u, v, k: 1 }); }
    for (const [, , u, v, a] of SCENES) { const h = this.ghost(look, 0.95, 0.9, 1.5, 0.72, 0.9); const [x, y, z] = this.at(u - 0.5, 2, v - 0.5); h.pos.set(x, y, z); h.visY = y; h.yaw = a; S.add(h.root); this.pale.push(h); }
    this.tide = new THREE.Mesh(boxGeo(Array.from({ length: 22 }, (_, i) => { const x = -4.5 + i * 0.41, k = Math.abs(Math.sin(i * 5.1)); return [[x, -1.4, -0.5 - k * 0.5, 0.42, 2.6 + k * 1.2, 1 + k * 0.6, i % 3 ? '#140c2e' : '#22134a'], [x + 0.05, 1.1 + k * 1.2, 0.3, 0.3, 0.16, 0.34, i % 2 ? '*#8f7bff' : '*#d8ccff']] as Box[]; }).flat()), this.soft); this.tide.visible = false; S.add(this.tide);
    for (let i = 0; i < 2; i++) { const b: Box[] = []; for (let k = 0; k < 12; k++) { const z = 1.6 + k; b.push([-0.24, 0.02, z, 0.48, 0.42, 1, '#120a28'], [-0.3, 0.12, z + 0.1, 0.08, 0.14, 0.8, '*#a48cff'], [0.22, 0.12, z + 0.1, 0.08, 0.14, 0.8, '*#a48cff'], [-0.1, 0.4, z + (k & 1) * 0.3, 0.2, 0.12, 0.5, '*#5a3fd0']); } const m = new THREE.Mesh(boxGeo(b), this.soft); m.position.set(...this.at(HEART[0], 0, HEART[1])); m.visible = false; S.add(m); this.blades.push(m); }
    this.eyes = new THREE.Group(); for (const s of [-1, 1]) { const b: Box[] = []; for (let k = -5; k <= 5; k++) { const h = 0.35 + 1.15 * Math.sqrt(Math.max(0, 1 - (k / 5.6) ** 2)), y = s * k * 0.13; b.push([s * 5 + k * 0.62 - 0.31, y - h, 0, 0.63, h * 2, 0.2, Math.abs(k) > 3 ? '#c98a3a' : '#ffe9a8']); if (Math.abs(k) < 1) b.push([s * 5 - 0.24, y - h * 0.9, 0.12, 0.48, h * 1.8, 0.2, '#0a0514']); } this.eyes.add(new THREE.Mesh(boxGeo(b), new THREE.MeshBasicMaterial({ vertexColors: true }))); } this.eyes.visible = false; S.add(this.eyes);
    this.thread = part([[-0.12, 0, -0.12, 0.24, 34, 0.24, '*#fff6e0'], [-0.3, 0, -0.3, 0.6, 0.12, 0.6, '*#ffce5c']] as Box[], this.soft); this.thread.castShadow = false; this.thread.position.set(...this.at(0, 0, 103)); S.add(this.thread);
  }
  private act(dt: number, u: number, v: number) {
    const g = this.g, p = g.hero.pos, s = this.site; this.thread!.scale.set(1 + Math.sin(this.t * 2) * 0.2, 1, 1 + Math.sin(this.t * 2) * 0.2);
    if (v > 48) for (const f of this.folk) { // they all look the other way, until you are close
      const q = f.h.pos, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), gone = f.n > 0 && this.R.has(s, 'face' + f.n) || !f.n && d < 1.7 || g.save.bosses.includes('dark'); if (gone && f.k === 1) { g.bits.sparkle(q.x, q.y + 0.9, q.z, VOID, 26, 4); g.sfx('soul', 0.4); f.k = 0.99; } if (f.k < 1) f.k = Math.max(0, f.k - dt * 1.6);
      f.h.mat.u.uFade.value = f.k; f.h.root.visible = f.k > 0; if (f.k <= 0) continue; const to = Math.atan2(dx, dz) + (d < 3.4 && f.n ? 0 : Math.PI), e = to - f.h.yaw; f.h.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 2.6); f.h.animate(dt, this.t * 0.35 + f.u); f.h.body.children[1].visible = f.k === 1 && d < 3.4; if (f.k <= 0) f.h.root.visible = false;
    }
    if (u > 8 && v > -14 && v < 26) this.pale.forEach((h, i) => { if (i === 1 && Math.sin(this.t * 0.7) > 0.96) h.cheer(1.6); h.animate(dt, this.t + i * 3); const near = Math.hypot(p.x - h.pos.x, p.z - h.pos.z); h.mat.u.uFade.value = 0.82 + 0.18 * Math.min(1, near / 7) + Math.sin(this.t * 1.7 + i) * 0.05; });
  }
  /** Now and then the dark below opens its eyes. */
  private watch(dt: number) {
    const g = this.g, e = this.eyes!, p = g.hero.pos, F = g.view.view, l = Math.hypot(F.x, F.z) || 1; if ((this.stare -= dt) < 0) { this.stare = 26 + Math.random() * 22; this.gaze = 5; g.sfx('enemy_growl', 0.25); } if (this.R.snuff > 0.95 && this.gaze <= 0) this.gaze = 3.2; if (g.enemies.boss) this.gaze = 0; this.gaze = Math.max(0, this.gaze - dt);
    const to = this.gaze > 0.2 ? (this.t % 2.7 < 0.14 ? 0.04 : 1) : 0, y = e.scale.y + (to - e.scale.y) * Math.min(1, dt * 9); e.scale.set(1.25, y, 1); e.visible = y > 0.03 && g.view.pitch > 0.35; if (this.gaze <= 0 && y < 0.05) { e.position.set(p.x + F.x / l * 34, PIT_Y - 13, p.z + F.z / l * 34); } e.rotation.y = Math.atan2(-F.x, -F.z); e.rotation.x = -0.5;
  }

  /* ---------- what the rooms do. Called by the rites while the Dark lives ---------- */
  tick(s: Structure, dt: number) {
    if (!this.thread) return; const g = this.g, p = g.hero.pos, [u, v] = this.uv(p.x, p.z), k = zone(u, v), alive = g.hp > 0 && !this.busy; this.flood(s, dt, k === 1 && v < 50 && v > 24 && alive, u, v); this.blade(s, dt, k === 2 && alive, u, v); this.keeper(dt);
    if (k === 6 && v < -43 && v > -63 && alive && !this.R.has(s, 'lamp') && (this.rainT -= dt) <= 0) { // the sky over the last stair is coming down in pieces
      this.rainT = 1.15; const on = Math.random() < 0.45, x = p.x + (on ? 0 : Math.random() * 6 - 3), z = p.z + (on ? 0 : Math.random() * 8 - 5.5), y = g.world.floorAt(x, p.y + 4, z); if (y > FALL + 4) { this.E.fx.mark('circle', x, y, z, 0, 1.3, 0, 1, '#a45cff'); const o = this.E.fx.shoot('orb', x, y + 14, z, 0, -14, 0, 1, 0, false, { r: 0 }); o.m.scale.setScalar(2); this.E.after(1, () => { this.E.fx.ring(x, y + 0.12, z, 0.2, 1.8, 0.8, 0.3, VOID); g.bits.burst(x, y + 0.3, z, ['#33296a', '#6a58c0', '#a48cff'], 10, 4); g.sfx('hit', 0.4, x, z); this.E.circle(x, z, 1.3, 2, 7, y); }); }
    }
  }
  /** Every few seconds the whole corridor fills. Only the niches stay dry. */
  private flood(s: Structure, dt: number, on: boolean, u: number, v: number) {
    const m = this.tide!, g = this.g; if (this.R.has(s, 'memory')) on = false; if (!on && this.tideT <= 0) return; const was = this.tideT; this.tideT += dt; const T = this.tideT, W = 1.5, V = 7.6, z = 22 + (T - W) * V, [x, y] = this.at(0, -3, 0);
    if (was <= 0) { this.E.fx.mark('line', x, y, PIT.z + 24, 0, 27, 9, W, '#7a4cff'); g.sfx('soul', 0.6); g.sfx('splash', 0.7); }
    m.visible = T > W && z < 51; if (m.visible) { const h = z > 45 ? z - 45 : z < 29 ? Math.max(0, 27 - z) : 0; m.position.set(x, y + h * 0.7, PIT.z + z + 0.5); m.scale.y = Math.min(1, (T - W) * 3, (51 - z) * 0.6) * (1 + Math.sin(T * 17) * 0.06) + 0.01; for (let i = 0; i < 2; i++) g.bits.spark(x + Math.random() * 9 - 4.5, y + 1 + h, m.position.z + 0.4, 0, 2.5, 3, Math.random() < 0.5 ? '#8f7bff' : '#d8ccff', 0.5, 0.11, 6); if (Math.floor(T * 5) !== Math.floor(was * 5)) g.shake(0.07);
      if (on && Math.abs(z - v) < 0.9 && Math.abs(u) < 4.7 && g.hero.pos.y < y + h + 2) this.E.hitHero(2, g.hero.pos.x, m.position.z - 1, 13, undefined); }
    if (z > 51 && T > W + 5.4) this.tideT = 0;
  }
  /** Two arms of night turn round the burnt heart, low enough to jump. The pale stones stand just above them. */
  private blade(s: Structure, dt: number, on: boolean, u: number, v: number) {
    const left = 3 - [1, 2, 3].filter(n => this.R.has(s, 'ember' + n)).length, to = on && left ? 0.52 + left * 0.1 : 0, g = this.g; this.spinV += (to - this.spinV) * Math.min(1, dt * 0.9); const live = this.spinV > 0.06; for (const m of this.blades) m.visible = live; if (!live) return; this.spin += this.spinV * dt; const k = Math.min(1, this.spinV * 3); if (Math.floor(this.spin / 1.5708) !== Math.floor((this.spin - this.spinV * dt) / 1.5708)) g.sfx('swing', 0.5, ...[PIT.x, PIT.z + 6] as [number, number]);
    const du = u - HEART[0], dv = v - HEART[1], y = PIT_Y, py = g.hero.pos.y; this.blades.forEach((m, i) => { const a = this.spin + i * Math.PI, S = Math.sin(a), C = Math.cos(a), al = du * S + dv * C, ac = du * C - dv * S; m.rotation.y = a; m.scale.set(k, k * (1 + Math.sin(this.t * 25 + i) * 0.1), 1); if (Math.random() < dt * 14) { const r = 2 + Math.random() * 11; g.bits.spark(m.position.x + S * r, y + 0.5, m.position.z + C * r, 0, 1.2, 0, '#a48cff', 0.5, 0.09); }
      if (k > 0.8 && al > 1.6 && al < 13.6 && Math.abs(ac) < 0.52 && py < y + 0.6) this.E.hitHero(2, g.hero.pos.x - C * 0.5, g.hero.pos.z + S * 0.5, 9, y); });
  }
  /** The champion wears the hero's own body, in the dark's colours, and has a trick the bandits never learnt. */
  private keeper(dt: number) {
    const g = this.g, E = this.E, f = this.twinOf && E.foes.includes(this.twinOf) ? this.twinOf : E.foes.find(q => q.id === 'bandit' && q.elite === 'swift' && q.max === KEEPER_HP) ?? null; if (!f) { this.lose(); return; }
    if (!this.twin) { this.twin = this.ghost(g.save.look, 0.1, 0.05, 0.26, 0.9); this.lit(this.twin, '*#ffce5c'); this.twin.setArmor(g.save.inv.worn); this.twin.equip({ id: 'sword_obsidian', n: 1 }); this.stage.add(this.twin.root); } if (f !== this.twinOf) { this.twinOf = f; this.lunge = 4; }
    const h = this.twin; for (const j of Object.values(f.p)) if (j !== f.p.halo) j.visible = false; h.pos.copy(f.pos); h.yaw = f.yaw; h.speed = Math.hypot(f.vx, f.vz); h.grounded = f.grounded; if (f.state !== this.twinSt) { if (f.state === 'wind') h.play(f.n % 2 ? 'slash1' : 'slash0', 0.72); this.twinSt = f.state; } h.animate(dt, this.t); h.root.visible = !f.dead && !f.fading; h.mat.u.uFlash.value = f.flash > 0 ? 0.7 : 0; if (f.dead || f.fading) return;
    if (Math.random() < dt * 16) g.bits.spark(f.pos.x + Math.random() - 0.5, f.pos.y + Math.random() * 1.4, f.pos.z + Math.random() - 0.5, 0, 1.2, 0, Math.random() < 0.7 ? '#5a3fd0' : '#ffce5c', 0.6, 0.09);
    if ((this.lunge -= dt) > 0 || f.state === 'wind' || f.state === 'cut' || f.stun > 0 || g.hp <= 0) return; const p = g.hero.pos, dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz); if (d < 3) return; const half = f.hp < f.max / 2; this.lunge = half ? 3.4 : 5.2; // one long step, straight through you
    const a = Math.atan2(dx, dz), S = Math.sin(a), C = Math.cos(a), x0 = f.pos.x, y0 = f.pos.y, z0 = f.pos.z; let L = 2; while (L < Math.min(9, d + 2.5) && Math.abs(g.world.floorAt(x0 + S * (L + 0.8), y0 + 1.2, z0 + C * (L + 0.8)) - y0) < 0.6) L += 0.5; f.hold = 0; f.wait = Math.max(f.wait, 1.5); f.aim = a; h.play('stab0', 1.1); E.fx.mark('line', x0, y0, z0, a, L, 1.5, 0.85, '#a45cff'); g.sfx('cast', 0.6, x0, z0);
    E.after(0.85, () => { if (f.dead || f.fading || !E.foes.includes(f)) return; E.line(x0, z0, a, L, 1.5, f.dmg, 9, y0); for (let i = 0; i < L; i++) g.bits.sparkle(x0 + S * i, y0 + 0.8, z0 + C * i, VOID, 4, 2); f.place(x0 + S * L, y0, z0 + C * L); g.sfx('dash'); g.sfx('swing'); if (half) for (const s of [-1, 1]) E.fx.shoot('blade', f.pos.x, y0 + 0.2, f.pos.z, Math.sin(a + 1.57 * s) * 6, 0, Math.cos(a + 1.57 * s) * 6, 1, 3, false); });
  }
  private lose() { this.twinOf = null; if (!this.twin) return; const p = this.twin.pos; this.g.bits.sparkle(p.x, p.y + 0.9, p.z, VOID, 40, 5); this.stage.remove(this.twin.root); this.twin.dispose(); this.twin = null; }
}
