// What makes the lairs dangerous, and what keeps every lord asleep until each room before the arena has been beaten. Data comes from the LairPlans; everything done is kept in save.flags as rite:<lair id>:<name>.
import type { Enemies, EliteId, Foe } from './enemies';
import type { BossId, EnemyId, Game, ItemId, Structure } from './api';
import { B } from './world';
import { KEEP } from './lairs';
import { GALLEON } from './galleon';
import { NEST } from './nest';
import { ABYSS } from './abyss';
import { Shroud } from './shroud';

export type Spot = Structure['spots'][number]; export type Use = { label: string; go: () => void } | null;
/** A mini-boss with a name, a bar and loot. Felling it sets the flag of the same name. */
export interface Champ { id: EnemyId; elite: EliteId; name: string; hp: number; call: string; fall: string; after: string; escort: EnemyId[]; loot: [ItemId, number] }
/** Something to press F at. Sets the flag of the same name and wakes a few guards. */
export interface Lever { label: string; wake: EnemyId[]; toast?: string; say?: string; /** how near one must stand, 1.9 */ reach?: number; /** clears every block marked with the spot crumble:<this> */ crumble?: string }
/** Things to touch in the right order, 1..n; a mistake puts them all out. Sets the flag of the same name. */
export interface Order { n: number; label: string; step: string; wrong: string; right: string; wake: EnemyId[] }
/** A room that shuts itself with walls of darkness until every wave is dead. Sets the flag of the same name. */
export interface Hall { /** flags that must be set before it can happen */ after?: string[]; title: string; sub: string; waves: EnemyId[][]; done: string; /** one foe of the last wave wears a crown */ elite?: EliteId; loot?: [ItemId, number][] }
/**
 * Spots a building may place with Stamp.spot(type, u, h, v):
 *  door (where to come in; people who fall wake up here), boss, sign, chest
 *  gate:<name>       one per block of a portcullis (use gate() from lairs.ts); cleared when all flags in gates[name] are set
 *  champ:<name>, lever:<name>, order:<name>:<1..n>, crumble:<name> (one per block)
 *  hall:<name>:<hu>:<hv>   middle of a self-locking room and its half sizes along u and v (up to the inside of its walls)
 *  in:<name>[:k]     where the foes of that hall appear (3 or more is nice; without any they come in a ring)
 *  vent:<0..2>       fire from the floor, three beats in turn;  guard:<id,id>  wakes when the hero is near;  whisper:<key>
 */
export interface LairPlan {
  boss: BossId; radius: number; /** half size, for square lairs */ square?: number; tone: 'fire' | 'sea' | 'void'; /** 0..1 how much daylight it swallows */ dread: number; /** radius around the boss spot that the darkness closes during the fight */ arena: number;
  /** flags that must be set before the lord wakes, in the order one meets them */ need: string[]; gates: Record<string, string[]>; champs: Record<string, Champ>; levers: Record<string, Lever>; orders: Record<string, Order>; halls: Record<string, Hall>;
  whispers: Record<string, string>; /** Lumi on the first visit */ lumi: string; /** banner when the last thing is done */ ready: [string, string];
  /** extra machinery of this lair only, called every frame while the hero is inside and the lord lives */ tick?(r: Rites, s: Structure, dt: number): void; /** extra things to press F at */ use?(r: Rites, s: Structure): Use;
}
export const PLANS: Partial<Record<Structure['kind'], LairPlan>> = { keep: KEEP, galleon: GALLEON, nest: NEST, abyss: ABYSS };

export class Rites {
  /** 0..1: how much of the daylight a place swallows */ dread = 0; /** 0..1: torches ducking */ snuff = 0; /** the lair the hero is in */ at: Structure | null = null; /** walls of darkness */ shroud: Shroud;
  /** seconds since the start */ t = 0; private slow = 0; private beat = -1; private champ: { foe: Foe; key: string; s: Structure } | null = null; private rest = new Map<string, number>(); private soot = 0; private bar = false;
  private hall: { key: string; s: Structure; q: Spot; wave: number; foes: Foe[]; wait: number } | null = null;
  constructor(public g: Game, public E: Enemies) { this.shroud = new Shroud(g); }

  plan(s: Structure | null = this.at): LairPlan | null { return (s && PLANS[s.kind]) || null; }
  private key(s: Structure, k: string) { return `rite:${s.id}:${k}`; }
  has(s: Structure, k: string) { return !!this.g.save.flags[this.key(s, k)]; }
  set(s: Structure, k: string, v = 1) { this.g.save.flags[this.key(s, k)] = v; }
  /** The lord is dead: the place is only a ruin now. */
  over(s: Structure) { const p = this.plan(s); return !!p && this.g.save.bosses.includes(p.boss); }
  left(s: Structure) { return (this.plan(s)?.need ?? []).filter(k => !this.has(s, k)); }
  ready(s: Structure) { return !this.left(s).length; }
  /** the hero fell: every sealed room opens and starts over */ fail() { this.hall = null; this.shroud.drop(); this.g.ui.bossBar(null); }
  /** true while a room or a lord holds the hero: no digging, no building, no leaving */ get locked() { return this.shroud.on; }

  /** Lair walls may not be dug through or built over while their lord lives, and nothing at all may be changed in a sealed fight. */
  ward(x: number, y: number, z: number): string | null {
    if (this.g.creative) return null; if (this.shroud.on) return 'Lumi: The dark is holding everything in place. Including us.';
    const s = this.at, p = this.plan(s); if (!s || !p || this.over(s) || Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z) > p.radius || y < s.y - 1 && s.kind === 'keep') return s && p && !this.over(s) && y < s.y ? 'Lumi: The ground itself says no.' : null;
    if (this.g.world.get(x, y, z) === B.mossy_brick && s.kind === 'keep') return null; return y < s.y ? 'Lumi: The ground itself says no.' : 'Lumi: This place holds on to its stones. We have to do it properly.';
  }
  /** Where to go next, for the quest arrow. */
  goal(s: Structure): { x: number; z: number } {
    const p = this.g.hero.pos, k = this.left(s), pl = this.plan(s); if (Math.hypot(p.x - s.x, p.z - s.z) > (pl?.radius ?? s.r)) return s.spots.find(q => q.type === 'door') ?? s; if (!k.length || !pl) return s.spots.find(q => q.type === 'boss') ?? s;
    const first = k[0], name = (q: Spot) => q.type.split(':'), l = s.spots.filter(q => { const [t, n, i] = name(q); return n === first && t !== 'in' && (t === 'champ' || t === 'lever' || t === 'hall' || t === 'order' && !this.has(s, n + i)); }); let b: Spot | null = null, bd = 1e9; for (const q of l) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } } return b ?? s.spots.find(q => q.type === 'boss') ?? s;
  }

  /* ---------- things to press F at ---------- */
  find(): Use {
    const s = this.at, P = this.plan(s), p = this.g.hero.pos; if (!s || !P || this.over(s) || this.g.creative) return null;
    for (const q of s.spots) {
      const [k, n, i] = q.type.split(':'); if (k !== 'lever' && k !== 'order' || Math.abs(q.y - p.y) > 2) continue; const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (k === 'order' && P.orders[n] && d < 1.9 && !this.has(s, n) && !this.has(s, n + i)) return { label: P.orders[n].label, go: () => this.touch(s, q, n, +i) };
      if (k === 'lever' && P.levers[n] && d < (P.levers[n].reach ?? 1.9) && !this.has(s, n)) return { label: P.levers[n].label, go: () => this.pull(s, q, n) };
    }
    return P.use?.(this, s) ?? null;
  }
  /** Foes out of thin air, around a spot. */
  wake(ids: EnemyId[], q: Spot, r = 4) { ids.forEach((id, i) => { const a = i / ids.length * 6.283 + 0.7; let x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r; if (this.g.world.get(Math.floor(x), Math.floor(q.y), Math.floor(z))) { x = q.x; z = q.z + 1.5; } this.E.spawn(id, x, z, q.y); this.g.bits.sparkle(x, q.y + 0.6, z, ['#ff7a3c', '#c04aff', '#2a1a48'], 10, 3); }); }
  /** Clear all blocks marked <kind>:<name>. */
  open(s: Structure, name: string, loud = true, kind = 'gate') {
    const w = this.g.world; let n = 0; for (const q of s.spots) { if (q.type !== kind + ':' + name) continue; const x = Math.floor(q.x), y = Math.floor(q.y), z = Math.floor(q.z); if (!w.get(x, y, z)) continue; w.set(x, y, z, 0); if (loud && n++ % 2 === 0) this.g.bits.burst(q.x, q.y + 0.5, q.z, ['#4b362d', '#ff8a3c', '#2b2a2f'], 6, 3.5); }
    if (loud && n) { this.g.shake(0.5); this.g.sfx('boss_slam', 0.9); this.g.sfx('break'); }
  }
  /** A flag is won: experience, and the banner when it was the last one. */
  won(s: Structure, name: string, xp = 40) { this.set(s, name); this.g.xp(xp); if (!this.left(s).length) { const [a, b] = this.plan(s)!.ready; setTimeout(() => { this.g.ui.banner(a, b); this.g.sfx('quest'); }, 2600); } }
  private touch(s: Structure, q: Spot, name: string, n: number) {
    const g = this.g, w = g.world, O = this.plan(s)!.orders[name]; let next = 1; while (this.has(s, name + next)) next++; w.addProp('torch', Math.floor(q.x), q.y, Math.floor(q.z)); g.bits.burst(q.x, q.y + 0.6, q.z, ['#ffb454', '#fff0b0', '#ff7a3c'], 16, 3); g.sfx('beacon_charge', 0.6);
    if (n !== next) { g.say(O.wrong, 4); g.sfx('soul', 0.8); g.shake(0.3); this.snuff = 1; for (const b of s.spots) if (b.type.startsWith(`order:${name}:`)) { const t = w.propAt(Math.floor(b.x), Math.floor(b.z), b.y); if (t?.type === 'torch') w.removeProp(t); g.bits.burst(b.x, b.y + 0.5, b.z, ['#3a3546', '#6b6a80'], 10, 2); delete g.save.flags[this.key(s, name + b.type.split(':')[2])]; } this.wake(O.wake, q, 3); return; }
    this.set(s, name + n); if (n < O.n) { g.ui.toast(`${n} of ${O.n} ${O.step}`); return; } this.won(s, name); g.say(O.right, 5);
  }
  private pull(s: Structure, q: Spot, name: string) {
    const g = this.g, L = this.plan(s)!.levers[name]; g.sfx('mine'); g.sfx('open'); g.sfx('soul', 0.5); g.shake(0.35); this.snuff = 1; g.bits.burst(q.x, q.y + 1.5, q.z, ['#4b362d', '#8b98a5', '#ffb454'], 18, 4); this.E.fx.ring(q.x, q.y + 0.3, q.z, 0.4, 5, 1.2, 0.6, ['#ffffff', '#ffb84a', '#c8321e']); if (L.crumble) this.open(s, L.crumble, true, 'crumble'); this.wake(L.wake, q, 3.5); if (L.toast) g.ui.toast(L.toast); if (L.say) g.say(L.say, 5); this.won(s, name, 30);
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g; this.t += dt; this.snuff = Math.max(0, this.snuff - dt * 0.45); const s = this.at, P = this.plan(s), on = !!s && !!P && !g.creative && !this.over(s);
    const to = s && P ? P.dread * (this.over(s) ? 0.45 : 1) * (g.enemies.boss ? 0.6 : 1) : 0; this.dread += (to - this.dread) * Math.min(1, dt * 1.2); if (this.dread < 0.004) this.dread = 0;
    if (P && (this.soot -= dt) <= 0) { this.soot = 0.09; const p = g.hero.pos, a = Math.random() * 6.283, r = 3 + Math.random() * 9; g.bits.spark?.(p.x + Math.sin(a) * r, p.y + Math.random() * 3, p.z + Math.cos(a) * r, 0.3, P.tone === 'fire' ? 0.9 : 0.35, 0, P.tone === 'sea' ? '#4df0c8' : P.tone === 'void' ? '#a48cff' : Math.random() < 0.7 ? '#ff7a3c' : '#ffce5c', 1.4, 0.06); }
    if (on) { this.vents(s!); P!.tick?.(this, s!, dt); } this.duel(); this.fight(dt); if ((this.slow -= dt) > 0) return; this.slow = 0.25; this.where(); if (this.at && !g.creative) this.tend(this.at);
  }
  private where() {
    const p = this.g.hero.pos, was = this.at; this.at = null; for (const s of this.g.world.structures(p.x, p.z, 4)) { const P = PLANS[s.kind]; if (P && (P.square ? Math.max(Math.abs(s.x - p.x), Math.abs(s.z - p.z)) < P.square : Math.hypot(s.x - p.x, s.z - p.z) < P.radius)) { this.at = s; break; } }
    const s = this.at; if (s && s !== was && !this.over(s) && !this.g.creative && !this.has(s, 'met')) { this.set(s, 'met'); setTimeout(() => { if (!this.g.ui.open) this.g.say('Lumi: ' + this.plan(s)!.lumi, 6.5); }, 3800); }
  }
  /** Floors that breathe: three beats, one after the other, each with a fair warning. */
  private vents(s: Structure) {
    const g = this.g, b = Math.floor(this.t / 1.35) % 3; if (b === this.beat || g.enemies.boss) return; this.beat = b; const p = g.hero.pos;
    for (const q of s.spots) { if (q.type !== 'vent:' + b || Math.hypot(q.x - p.x, q.z - p.z) > 17 || Math.abs(q.y - p.y) > 5) continue; const R = 1.75;
      this.E.fx.mark('circle', q.x, q.y, q.z, 0, R, 0, 0.9, '#ff5a2a'); this.E.after(0.9, () => { for (let i = 0; i < 3; i++) g.bits.burst(q.x, q.y + 0.3 + i, q.z, ['#ff9a3c', '#ffd45e', '#c8321e'], 9, 3.5 + i); this.E.fx.ring(q.x, q.y + 0.15, q.z, 0.3, R + 0.4, 1.4, 0.3, ['#ffffff', '#ff9a3c', '#c8321e']); g.sfx('fire', 0.5, q.x, q.z); this.E.circle(q.x, q.z, R, 2, 7, q.y); }); }
  }
  /** Doors that should be open, guards, champions, sealed rooms and voices near the hero. */
  private tend(s: Structure) {
    const g = this.g, p = g.hero.pos, w = g.world, done = this.over(s), P = this.plan(s)!;
    for (const [n, flags] of Object.entries(P.gates)) if (done || flags.every(f => this.has(s, f))) { const q = s.spots.find(c => c.type === 'gate:' + n && w.get(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z))); if (q) this.open(s, n, !done && Math.hypot(q.x - p.x, q.z - p.z) < 60); } // whatever was earned stays open, also after loading
    if (done || g.hp <= 0 || g.enemies.boss) return;
    for (const q of s.spots) {
      const [k, n, a, b] = q.type.split(':'); if (k !== 'guard' && k !== 'champ' && k !== 'whisper' && k !== 'hall') continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (Math.abs(q.y - p.y) > 4) continue;
      if (k === 'whisper' && d < 4 && !this.has(s, 'w' + n) && P.whispers[n]) { this.set(s, 'w' + n); this.snuff = 1; g.sfx('enemy_growl', 0.5); g.sfx('soul', 0.35); g.shake(0.12); g.ui.say(P.whispers[n], 5); }
      if (k === 'guard' && d < 10 && !this.hall && this.t > (this.rest.get(q.type + q.x + q.z) ?? 0) && this.E.count < 7) { this.rest.set(q.type + q.x + q.z, this.t + 300); (n.split(',') as EnemyId[]).forEach((id, i) => this.E.spawn(id, q.x + (i - 0.5) * 1.3, q.z, q.y)); }
      if (k === 'champ' && d < 9 && P.champs[n] && !this.has(s, n) && !this.champ && !this.hall) this.call(s, q, n);
      if (k === 'hall' && P.halls[n] && !this.has(s, n) && (P.halls[n].after ?? []).every(f => this.has(s, f)) && !this.hall && !this.champ) { const [hx, hz] = this.half(s, +a, +b); if (Math.abs(p.x - q.x) < hx - 1.6 && Math.abs(p.z - q.z) < hz - 1.6) this.seal(s, q, n, hx, hz); }
    }
  }
  /** half sizes along u and v, as half sizes along x and z */
  private half(s: Structure, u: number, v: number): [number, number] { return this.g.world.plan.rotOf(s) & 1 ? [v, u] : [u, v]; }
  private seal(s: Structure, q: Spot, key: string, hx: number, hz: number) {
    const g = this.g, H = this.plan(s)!.halls[key]; this.hall = { key, s, q, wave: -1, foes: [], wait: 1.6 }; this.E.clear(); this.shroud.rect(q.x, q.y, q.z, hx, hz); this.snuff = 1; g.shake(0.4); g.sfx('close'); g.sfx('boss_roar', 0.4); g.ui.banner(H.title, H.sub);
  }
  private fight(dt: number) {
    const h = this.hall, g = this.g; if (!h) return; const H = this.plan(h.s)!.halls[h.key];
    if (g.hp <= 0 || g.dreaming) { this.hall = null; this.shroud.drop(); g.ui.bossBar(null); return; }
    const alive = h.foes.filter(f => !f.dead && !f.fading && this.E.foes.includes(f)).length, wait = h.foes.length > 0 && alive === 0 || h.wave < 0; g.ui.bossBar(`${H.title} (${Math.max(1, h.wave + 1)} of ${H.waves.length})`, h.foes.length ? alive / h.foes.length : 1);
    if (!wait) return; if ((h.wait -= dt) > 0) return; h.wait = 1.4; h.wave++;
    if (h.wave >= H.waves.length) { this.hall = null; this.shroud.drop(); g.ui.bossBar(null); g.sfx('levelup'); g.shake(0.3); g.flash(0.25); g.ui.banner(H.done, ''); g.heal(3); g.drop(h.q.x, h.q.y + 1, h.q.z, 'coin', 12 + h.s.tier * 4); for (const [i, n] of H.loot ?? []) g.drop(h.q.x, h.q.y + 1, h.q.z, i, n); this.won(h.s, h.key, 70); return; }
    const at = h.s.spots.filter(q => q.type === 'in:' + h.key || q.type.startsWith('in:' + h.key + ':')); g.sfx('enemy_growl', 0.7); g.sfx('soul', 0.4);
    h.foes = H.waves[h.wave].map((id, i, l) => { let x: number, z: number, y = h.q.y; if (at.length) { const q = at[(i + h.wave) % at.length]; x = q.x + (i >= at.length ? 1.2 : 0); z = q.z; y = q.y; } else { const a = i / l.length * 6.283 + h.wave; x = h.q.x + Math.sin(a) * 4; z = h.q.z + Math.cos(a) * 4; } g.bits.sparkle(x, y + 0.6, z, ['#c04aff', '#2a1a48', '#ff7a3c'], 14, 3); return this.E.make(id, x, y, z, true, 1, h.s.tier, H.elite && h.wave === H.waves.length - 1 && i === 0 ? H.elite : null); });
  }
  private call(s: Structure, q: Spot, key: string) {
    const g = this.g, c = this.plan(s)!.champs[key], foe = this.E.make(c.id, q.x, q.y, q.z, true, 1, s.tier, c.elite); foe.max = foe.hp = c.hp; this.champ = { foe, key, s }; this.snuff = 1; g.shake(0.5); g.sfx('boss_roar', 0.7); g.sfx('horn', 0.5); g.ui.banner(c.name, c.call); this.wake(c.escort, q, 4);
  }
  private duel() {
    const c = this.champ, g = this.g; if (!c) { if (this.bar) { this.bar = false; if (!g.enemies.boss) g.ui.bossBar(null); } return; } const d = this.plan(c.s)!.champs[c.key], f = c.foe;
    if (f.dead) { this.champ = null; g.sfx('levelup'); g.sfx('boss_die', 0.5); g.shake(0.5); g.flash(0.3); const p = f.pos; g.drop(p.x, p.y + 1, p.z, 'light_shard', 3); g.drop(p.x, p.y + 1, p.z, 'coin', 20 + c.s.tier * 6); g.drop(p.x, p.y + 1, p.z, d.loot[0], d.loot[1]); g.heal(4); this.won(c.s, c.key, 120); g.ui.banner(d.fall, this.ready(c.s) ? '' : d.after); return; }
    if (!this.E.foes.includes(f) || f.fading) { this.champ = null; return; }
    if (!g.enemies.boss) { this.bar = true; g.ui.bossBar(d.name, Math.max(0, f.hp / f.max)); }
  }
}
