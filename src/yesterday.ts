// Going through a door with no house into Yesterday, and coming back: the clock of that evening, where each door leads, and being thrown home when the dark arrives.
// The land is in world.ts (inEve), what stands on it in evening.ts, what moves in evening-life.ts. Nothing changed in there is kept: it is always the same evening.
import type { Enemies } from './enemies';
import type { Game, ItemId } from './api';
import { EveningLife } from './evening-life';
import { EVE, EVE_R, H, SEA, World, clamp, fromEve, inEve, toEve } from './world';
import { uniforms } from './pixel';

type Use = { label: string; go: () => void } | null; type V3 = [number, number, number];
/** seconds of light, and then how long the dark takes to come in from the horizon */ export const LIGHT = 420, FALL = 180;
/** how far from the hero the last lamps burn when the dark first shows */ const RIM = 430;
export interface Threshold { /** put the hero somewhere and show it */ go(x: number, y: number, z: number): void; /** a dry, free spot beside a place at about its height, or null */ by(x: number, y: number, z: number): V3 | null; light(): void; store(): void; /** bring along what lies on the ground in there */ sweep(): void }

export class Yesterday {
  /** where the hero really stands while in there: the only place that is ever saved */ back: { x: number; y: number; z: number } | null = null; /** seconds since stepping through */ t = 0; readonly life: EveningLife; /** doors in there that stand for one out here, by cell; anything else the hero put up himself */ private twin = new Map<string, V3>(); private busy = false; private was = false; private quiet = false; private said = 0; private tick = 0;
  constructor(private g: Game, private E: Enemies, private h: Threshold) { this.life = new EveningLife(g, { keepsake: (_id: string, x: number, y: number, z: number) => this.keepsake(x, y, z) }); }
  get on() { const p = this.g.hero.pos; return inEve(p.x, p.z); }
  /** how far from the hero the lamps still burn */ get front() { return this.t < LIGHT ? Infinity : Math.max(0, RIM * (1 - (this.t - LIGHT) / FALL)); }
  /** 0 = the evening as it was, 1 = gone */ get dusk() { return clamp((this.t - LIGHT) / FALL, 0, 1); }

  /* ---------- doors ---------- */
  /** the door within reach of the hero */
  private door() { const w = this.g.world, p = this.g.hero.pos, X = Math.floor(p.x), Z = Math.floor(p.z); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = w.propAt(X + i, Z + j, p.y); if (q?.type === 'lonedoor' && Math.abs(q.y - p.y) < 1.6 && Math.hypot(q.x + 0.5 - p.x, q.z + 0.5 - p.z) < 1.9) return q; } return null; }
  find(): Use {
    if (this.busy) return null; const g = this.g, d = this.door(); if (d) { if (!this.on) { g.save.flags['l:door'] ||= 1; return { label: 'Open the door', go: () => void this.enter(d) }; } return { label: 'Go back to today', go: () => void this.leave(d) }; } return this.on ? this.life.find() : null;
  }
  private async enter(d: { x: number; y: number; z: number }) {
    const g = this.g, w = g.world; if (g.enemies.boss || this.E.nearest(g.hero.pos.x, g.hero.pos.z, 8)) { g.sfx('deny', 0.6); g.say('Lumi: Not with that thing right behind us. It would follow.', 3); return; }
    const rest = (g.save.flags.evening ?? 0) / 1000 - (g.day + g.time); if (rest > 0 && !g.creative) { g.sfx('deny', 0.6); g.say('Lumi: It is pitch black in there. Give it a few hours. Yesterday has to start over.', 4); return; }
    this.busy = true; try {
      const p = g.hero.pos; this.back = { x: p.x, y: p.y, z: p.z }; g.sfx('open', 0.8); g.sfx('beacon_charge', 0.4); g.hero.inv = 3; await g.ui.fade(1, 0.9, '#ffe2a8'); this.clean(); this.t = 0; this.said = 0;
      const [ex, ez] = toEve(d.x, d.z), at = this.ground(Math.floor(ex), Math.floor(ez)); this.twins(); this.stand(at, [d.x, d.y, d.z]);
      const s = this.h.by(at[0] + 0.5, at[1], at[2] + 0.5) ?? [at[0] + 0.5, at[1], at[2] + 1.6]; this.E.clear(); this.h.go(...s); g.view.yaw = g.view.yawTo = Math.PI / 4; this.h.light(); this.h.store(); await g.ui.fade(0, 1.4, '#ffe2a8'); g.ui.banner('Yesterday', 'Every lamp is lit'); g.log('yesterdays');
      if (!g.save.flags['l:eve']) { g.save.flags['l:eve'] = 1; setTimeout(() => { if (this.on) g.say('Lumi: ...Oh. It is all still burning. Look at them. Look at ALL of them. Where is everybody?', 7); }, 2600); setTimeout(() => { if (this.on && !g.ui.open) g.say('Lumi: One step in here is four steps out there. I can feel it pulling. And the little gold flowers, those we should take.', 7); }, 14000); }
    } catch (e) { console.error(e); await g.ui.fade(0, 0.5); } finally { this.busy = false; }
  }
  /** Level ground for a door near a cell: wading is fine, standing inside a wall is not. */
  private ground(x: number, z: number): V3 {
    const w = this.g.world; for (let r = 0; r < 26; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const X = x + i, Z = z + j, y = w.floorAt(X + 0.5, H, Z + 0.5), h = w.landHeight(X, Z); if (w.propAt(X, Z, y)?.type === 'lonedoor') return [X, y, Z]; if (y !== h || y < SEA || w.get(X, y, Z)) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.abs(w.floorAt(X + a + 0.5, H, Z + b + 0.5) - y) <= 1)) return [X, y, Z]; }
    return [x, Math.max(SEA, w.floorAt(x + 0.5, H, z + 0.5)), z];
  }
  private stand([x, y, z]: V3, real: V3) { const w = this.g.world; if (w.propAt(x, z, y)?.type !== 'lonedoor') w.addProp('lonedoor', x, y, z, 0); this.twin.set(x + ',' + z, real); }
  /** Every door somebody put up out there stands in here too. */
  private twins() { const w = this.g.world; for (const q of [...w.addedProps]) if (q[0] === 'lonedoor' && !inEve(q[1], q[3])) { const [x, z] = toEve(q[1], q[3]); this.stand(this.ground(Math.floor(x), Math.floor(z)), [q[1], q[2], q[3]]); } }
  /** The evening puts everything back in its place. Also called when a save is loaded. */
  clean(keepDoor = '') {
    const w = this.g.world, s = this.g.save; for (const q of [...w.addedProps]) if (inEve(q[1], q[3])) { const c = q[1] + ',' + q[3]; if (q[0] === 'lonedoor' && this.twin.size && !this.twin.has(c) && c !== keepDoor && !this.g.creative) this.g.give('lone_door', 1); const p = w.propAt(q[1], q[3], q[2]); if (p && p.type === q[0]) w.removeProp(p); else w.addedProps.splice(w.addedProps.indexOf(q), 1); }
    w.unedit(inEve); this.twin.clear(); for (const k of [...w.goneProps]) { const [x, z] = k.split(',').map(Number); if (inEve(x, z)) w.goneProps.delete(k); } for (const k of [...w.chunks.keys()]) { const [x, z] = k.split(',').map(Number); if (inEve(x * 16, z * 16)) w.forget(x, z); }
    for (const k of Object.keys(s.flags)) if (k.startsWith('pick:')) { const [x, z] = k.slice(5).split(',').map(Number); if (inEve(x, z) && s.flags[k] < this.g.day) delete s.flags[k]; } // what was picked today stays picked until tomorrow
  }

  /** Where a door in there comes out today. */
  private async leave(d: { x: number; y: number; z: number }) {
    const g = this.g, w = g.world, b = this.back, [X, Z] = fromEve(d.x, d.z); let to: V3 | null = null, add: V3 | null = null;
    // the same door, seen from today: the one we came through, a wild one, or one of our own
    const own = this.twin.get(d.x + ',' + d.z); if (own) to = b && Math.hypot(own[0] - b.x, own[2] - b.z) < 4 ? [b.x, b.y, b.z] : this.h.by(own[0] + 0.5, own[1], own[2] + 0.5) ?? [own[0] + 0.5, own[1], own[2] + 1.5];
    if (!to) { const l = [...w.doors(X - 130, Z - 130, X + 130, Z + 130).map(q => [q.x, q.y, q.z] as V3), ...w.addedProps.filter(q => q[0] === 'lonedoor' && !inEve(q[1], q[3])).map(q => [q[1], q[2], q[3]] as V3)].map(q => { const [x, z] = toEve(q[0], q[2]); return [Math.hypot(x - d.x, z - d.z), q] as const; }).filter(q => q[0] < 14).sort((p, q) => p[0] - q[0])[0]; if (l) to = this.h.by(l[1][0] + 0.5, l[1][1], l[1][2] + 0.5) ?? [l[1][0] + 0.5, l[1][1], l[1][2] + 1.5]; }
    if (!to) { const q = this.land(X, Z); if (!q) { g.sfx('deny'); g.say('Lumi: There is only water on the other side of this one. Somewhere else, please.', 4); return; } add = q; }
    this.busy = true; try {
      g.sfx('open', 0.8); g.sfx('beacon_charge', 0.4); g.hero.inv = 4; await g.ui.fade(1, 0.8, '#ffe2a8'); this.life.clear(); this.h.sweep(); this.clean(d.x + ',' + d.z); if (add) { w.addProp('lonedoor', ...add, 0); to = this.h.by(add[0] + 0.5, add[1], add[2] + 0.5) ?? [add[0] + 0.5, add[1], add[2] + 1.5]; }
      this.home(to!); await g.ui.fade(0, 1, '#ffe2a8'); const far = b ? Math.round(Math.hypot(to![0] - b.x, to![2] - b.z) / 10) * 10 : 0; g.ui.banner('Today', far > 60 ? `${far} steps from where we went in` : ''); if (add) g.say('Lumi: The door came with us. It stands here now, too. We can use it again.', 5);
    } catch (e) { console.error(e); await g.ui.fade(0, 0.5); } finally { this.busy = false; }
  }
  /** Dry, level, natural ground near a spot out there. */
  private land(X: number, Z: number): V3 | null { const w = this.g.world; for (let r = 0; r < 190; r += r < 24 ? 3 : 8) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * 6.283 + r, x = Math.round(X + Math.sin(a) * r), z = Math.round(Z + Math.cos(a) * r), h = w.genHeight(x, z); if (h <= SEA || w.sea(x, z) > 0.3 && h < SEA + 2 || w.landHeight(x, z) !== h || w.structures(x, z, 8).length || [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2]].some(([i, j]) => Math.abs(w.genHeight(x + i, z + j) - h) > 1)) continue; const y = w.floorAt(x + 0.5, H, z + 0.5); if (Math.abs(y - h) < 2 && !(w.propAt(x, z, y) && w.propAt(x, z, y)!.y === y && /tree|oak|pine|rock|boulder/.test(w.propAt(x, z, y)!.type))) return [x, y, z]; } return null; }
  private home(to: V3) { const g = this.g; this.back = null; this.h.go(...to); g.hero.inv = 2.5; this.h.light(); this.h.store(); }
  /** The dark has come all the way in. */
  private async thrown() {
    const g = this.g, b = this.back; this.busy = true; try {
      g.shake(0.9); g.sfx('fx:dark_roar', 0.5); g.sfx('soul'); g.hero.inv = 9; g.say('Lumi: The door, the door, the DOOR', 2.5); await g.ui.fade(1, 1.1, '#05040b'); this.life.clear(); this.h.sweep(); this.clean(); g.save.flags.evening = Math.round((g.day + g.time + 0.2) * 1000); const s = g.world.findSpawn(); this.home(b ? [b.x, b.y, b.z] : s);
      await new Promise(r => setTimeout(r, 600)); await g.ui.fade(0, 1.3, '#05040b'); g.ui.banner('Today', 'Yesterday is over. Again'); setTimeout(() => { if (!g.ui.open) g.say(g.save.flags['l:thrown'] ? 'Lumi: I counted this time. They go out in the same order. Every time.' : 'Lumi: ...So that is how it looked. From down here. I never saw it from down here.', 6); g.save.flags['l:thrown'] = 1; }, 2400);
    } catch (e) { console.error(e); await g.ui.fade(0, 0.5); } finally { this.busy = false; }
  }
  /** Something happened to the hero in there (falling, fire): game.ts moves him, this only lets go. */
  drop() { this.life.clear(); this.back = null; this.h.sweep(); this.clean(); }

  /* ---------- small gifts ---------- */
  private keepsake(x: number, y: number, z: number) {
    const g = this.g, f = g.save.flags, drop = (id: ItemId, n: number) => g.drop(x + Math.random() * 0.6 - 0.3, y + 0.9, z + Math.random() * 0.6 - 0.3, id, n);
    if (!g.save.bosses.includes('dragon') && !g.count('map_scrap') && !g.count('map_nest') && !g.save.seen.includes('nest') && !g.save.charts?.some(c => c.k === 'nest')) { f.scrap = 1; g.give('map_scrap', 1); g.say('Lumi: The corner of a map. Burnt, but the other way round. As if it was going to be. Tally should see this.', 7); drop('yesterlight', 2); return; }
    const l: [ItemId, number][][] = [[['yesterlight', 4]], [['honey_cake', 1], ['yesterlight', 2]], [['stardust', 2]], [['moonfluff', 3]], [['dream_candle', 1]], [['coin', 24]], [['crystal_shard', 5]], [['light_shard', 3]], [['diamond', 1], ['yesterlight', 1]], [['elder_seed', 1]]]; for (const [id, n] of l[Math.floor(Math.random() * l.length)]) drop(id, n);
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g, on = this.on; if (on !== this.was) { this.was = on; if (on) { this.quiet = this.E.quiet; this.E.quiet = true; } else { if (this.E.quiet) this.E.quiet = this.quiet; this.life.clear(); } } if (!on) { if (this.back && !this.busy) { this.home([this.back.x, this.back.y, this.back.z]); this.clean(); } return; }
    { const p = g.hero.pos, R = EVE_R - 14; p.x = clamp(p.x, EVE.x - R, EVE.x + R); p.z = clamp(p.z, EVE.z - R, EVE.z + R); } // the evening has an edge, and nobody steps over it
    if (!this.busy) this.t += dt; const left = LIGHT + FALL - this.t, tell = (n: number, s: string) => { if (this.said < n) { this.said = n; g.say('Lumi: ' + s, 6); g.sfx('lumi', 0.5); } };
    if (this.t > LIGHT - 60) tell(1, 'The light is getting long. I do not like how long.'); if (this.t > LIGHT + 4) tell(2, 'The far ones. Look. They are going out. Find a door.'); if (left < 50) tell(3, 'Almost here. Any door. Please, any door.');
    this.life.update(dt, this.front); if (left <= 0 && !this.busy && !g.ui.open) void this.thrown(); if ((this.tick -= dt) < 0) { this.tick = 0.25; this.h.light(); }
  }
  /** the healed circle around the hero in there */ lit() { uniforms.uLit.value[0].set(this.g.hero.pos.x, this.g.hero.pos.z, this.front === Infinity ? 1e6 : Math.max(2, this.front), 0); }
  /** steps from here to the closest door, and where: for the little map */
  nearDoor(): { x: number; z: number } | null { const w: World = this.g.world, p = this.g.hero.pos, R = EVE_R - 2, X = (v: number) => clamp(v, EVE.x - R, EVE.x + R), Z = (v: number) => clamp(v, EVE.z - R, EVE.z + R); let b: { x: number; z: number } | null = null, bd = 1e9; for (const d of [...w.doors(X(p.x - 360), Z(p.z - 360), X(p.x + 360), Z(p.z + 360)), ...w.addedProps.filter(q => q[0] === 'lonedoor' && inEve(q[1], q[3])).map(q => ({ x: q[1], z: q[3] }))]) { const e = Math.hypot(d.x - p.x, d.z - p.z); if (e < bd) { bd = e; b = { x: d.x + 0.5, z: d.z + 0.5 }; } } return b; }
}
