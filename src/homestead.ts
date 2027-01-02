// Living off the land (5.1): the watering can, a full stomach, nest boxes and troughs, the stove, the larder and the winter they are for.
// Nothing in here can kill. Being hungry or cold only takes small comforts away again.
import type { Game, ItemId } from './api';
import type { Farm } from './farm';
import { ITEMS } from './items';
import { seasonAt } from './seasons';
import { isMeal, Stars } from './stars';
import type { Wildlife } from './wildlife';
import { clamp, Prop } from './world';

const CAN = 12, HAY = 24, /** days a stove can be stoked ahead */ STOKE = 3, /** wood for one load, and the days it burns */ LOAD = 4, BURN = 0.8, DAY = 540;
/** What fills a trough, and how many portions one piece makes. */
const FODDER: [ItemId, number][] = [['puffwheat', 2], ['frostkale', 3], ['sunroot', 2], ['pumpkin', 4], ['apple', 1], ['corn', 3], ['cabbage', 4], ['carrot', 2], ['potato', 2], ['rice', 2]];
export type HomeUse = { label: string; go: () => void } | null;
/** How much of a stomach one portion fills, in percent. */
export const filling = (id: ItemId) => Math.min(70, (isMeal(id) ? 22 : 6) + (ITEMS[id].heal ?? 1) * 5);

export class Homestead {
  private wait = 0; private banked = 0; private stoves: [number, number, number][] = []; private told = 0;
  constructor(private g: Game, private farm: Farm, private herd: Wildlife, private stars: Stars) {
    farm.warm = (x, z) => this.stoves.some(s => Math.hypot(s[0] - x, s[2] - z) < 7.5);
    herd.well = (x, z) => this.near('trough', x, z, 9).some(t => this.f['hayday:' + t] === g.day);
    stars.belly = s => { if (g.creative) return; if (this.full >= 60) { s.speed += 0.05; s.breath *= 1.2; s.gather += 0.1; } else if (this.full < 20) s.breath *= 0.8; };
    g.on(e => { if (e.k === 'day') this.morning(); else if (e.k === 'season' && e.id === 'starveil') this.thaw(); });
  }
  private get f() { return this.g.save.flags; }
  private get now() { return this.g.day + this.g.time; }
  private near(type: string, x: number, z: number, r: number): string[] { const o: string[] = []; for (const p of this.g.world.addedProps) if (p[0] === type && Math.hypot(p[1] + 0.5 - x, p[3] + 0.5 - z) < r) o.push(`${p[1]},${p[2]},${p[3]}`); return o; }

  /* ---------- a full stomach ---------- */
  /** 0..100 */
  get full() { return this.f.full ?? 70; }
  get mood(): 'well' | 'fine' | 'hungry' { return this.full >= 60 ? 'well' : this.full < 20 ? 'hungry' : 'fine'; }
  /** x how long a heart takes to come back */ get mend() { return this.g.creative ? 1 : this.mood === 'well' ? 0.7 : this.mood === 'hungry' ? 1.6 : 1; }
  get wants() { return !this.g.creative && this.full < 90; }
  ate(id: ItemId) { const was = this.mood; this.f.full = clamp(this.full + filling(id), 0, 100); if (this.mood !== was) this.stars.apply(); }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g; if (!g.creative && !g.dreaming) { const was = this.mood; this.f.full = clamp(this.full - (dt / (DAY * 1.7)) * 100 * (g.season === 'winter' ? 1.5 : 1), 0, 100); if (this.mood !== was) { this.stars.apply(); if (this.mood === 'hungry' && !this.f['l:hungry'] && this.f.lumi) { this.f['l:hungry'] = 1; g.say('Lumi: Your stomach is louder than the wolves. It will not hurt you, but you heal and breathe better fed.', 6); } } }
    this.banked = this.byStove(g.hero.pos.x, g.hero.pos.z) ? 100 : Math.max(0, this.banked - dt); if ((this.wait -= dt) > 0) return; this.wait = 1.5;
    const w = g.world; this.stoves = []; for (const p of [...w.addedProps]) { if (p[0] !== 'stove_lit') continue; const k = `fuel:${p[1]},${p[2]},${p[3]}`; if ((this.f[k] ?? 0) > this.now || g.creative) this.stoves.push([p[1], p[2], p[3]]); else { delete this.f[k]; w.addProp('stove' as never, p[1], p[2], p[3], p[4]); this.relight(); } }
    if (this.stoves.length) for (const s of this.stoves) if (Math.hypot(s[0] - g.hero.pos.x, s[2] - g.hero.pos.z) < 26) g.bits.spark?.(s[0] + 0.5, s[1] + 2.1, s[2] + 0.5, (Math.random() - 0.5) * 0.3, 0.9, 0, '#cfc6d8');
  }
  private byStove(x: number, z: number) { return this.stoves.some(s => Math.hypot(s[0] + 0.5 - x, s[2] + 0.5 - z) < 9); }
  /** Close to a burning stove, or not long gone from one. */
  get warm() { return this.banked > 0; }
  /** set by game.ts: the light map is out of date */ relight: () => void = () => {};

  /* ---------- the year ---------- */
  private stock(): { wood: number; food: number } { // what is in the bag and in every larder and chest near home
    const g = this.g, out = { wood: 0, food: 0 }, add = (l: ({ id: ItemId; n: number } | null)[]) => { for (const q of l) if (q) { if (q.id === 'wood') out.wood += q.n; else if (isMeal(q.id) || (ITEMS[q.id].heal ?? 0) >= 4) out.food += q.n; } }; add(g.save.inv.slots as never); for (const l of Object.values(g.save.chests)) add(l as never); return out;
  }
  private morning() {
    const g = this.g, f = this.f, at = seasonAt(g.day), h = g.hero.pos; if (g.creative) return;
    for (const t of this.near('trough', h.x, h.z, 1e9)) { const n = f['hay:' + t] ?? 0, [x, , z] = t.split(',').map(Number), eaters = this.herd.around(x, z, 9).length; if (n > 0 && eaters) { f['hay:' + t] = Math.max(0, n - eaters); f['hayday:' + t] = g.day; const dung = Math.min(n, eaters); f['dung:' + t] = Math.min(12, (f['dung:' + t] ?? 0) + dung); } }
    this.herd.fatten();
    if (at.s.id === 'winter') { f['w:days'] = (f['w:days'] ?? 0) + 1; if (this.full >= 20) f['w:fed'] = (f['w:fed'] ?? 0) + 1; }
    if (this.full < 65) this.breakfast();
    if (!f.lumi) return; const s = this.stock(), say = (t: string) => setTimeout(() => g.say('Lumi: ' + t, 7), 5200);
    if (at.s.id === 'autumn' && at.left === 3) say(`The Long White is three days off. We have ${s.food} good ${s.food === 1 ? 'meal' : 'meals'} and ${s.wood} wood put by. I would like ten and forty.`);
    else if (at.s.id === 'autumn' && at.left === 1) say(s.food >= 10 && s.wood >= 40 ? 'Snow tomorrow. The larder is full and the wood is dry. Let it come.' : `Snow tomorrow. ${s.food < 10 ? 'Cook something that keeps' : 'The food is fine'}, ${s.wood < 40 ? 'and bring in more wood' : 'and the wood will last'}.`);
  }
  /** A stocked larder near the bed feeds you in the morning. */
  private breakfast() {
    const g = this.g, h = g.hero.pos; for (const k of this.near('larder', h.x, h.z, 14)) { const l = g.save.chests[k]; if (!l) continue; let b = -1; l.forEach((q, i) => { if (q && ITEMS[q.id].kind === 'food' && (b < 0 || filling(q.id) > filling(l[b]!.id))) b = i; }); if (b < 0) continue; const q = l[b]!; if (--q.n <= 0) l[b] = null; this.ate(q.id); this.stars.eat(q.id, true); g.ui.toast(`From the larder: ${ITEMS[q.id].name}`, q.id); return; }
  }
  private thaw() {
    const g = this.g, f = this.f, fed = f['w:fed'] ?? 0, days = f['w:days'] ?? 0; f['w:fed'] = f['w:days'] = 0; if (g.creative || days < 3 || fed < 3) return;
    g.give('stardust', 3); g.give('seed_moonmelon', 3); g.xp(60); g.log('winters'); g.say('Lumi: That was the whole winter, and you were never once hungry. The sky noticed. So did I.', 6);
  }

  /* ---------- watering ---------- */
  private get water() { return this.g.creative ? CAN : this.f.can ?? 0; }
  private shore() { const w = this.g.world, q = this.g.hero.pos; if (this.farm.source(q.x, q.y, q.z)) return true; const p = q, X = Math.floor(p.x), Z = Math.floor(p.z); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (w.isWater(X + i, Z + j) && Math.abs(p.y - 12) < 3) return true; return false; }
  private can(held: boolean): HomeUse {
    const g = this.g; if (!g.count('watering_can')) return null; const p = g.hero.pos;
    if (this.water < CAN && this.shore() && (held || (this.water < 4 && g.save.crops.length))) return { label: 'Fill the can', go: () => { this.f.can = CAN; g.sfx('splash', 0.5); g.ui.toast(`Watering can: ${CAN} of ${CAN}`, 'watering_can'); } };
    const dry = this.farm.thirsty(p.x, p.z, p.y, 2.6); if (!dry.length || (this.water <= 0 && !held)) return null;
    if (this.water <= 0) return { label: 'Water the crops', go: () => g.say('Lumi: The can is empty. Any river, lake or ditch will do.', 3) };
    return { label: 'Water the crops', go: () => { const l = dry.slice(0, this.water); for (const c of l) { this.farm.soak(c); g.bits.burst(c[1] + 0.5, c[2] + 0.55, c[3] + 0.5, ['#8fd0f0', '#d8f2ff', '#5aa8dc'], 7, 1.7); } if (!g.creative) this.f.can = this.water - l.length; g.sfx('splash', 0.35); g.log('watered'); if (!this.f['l:water']) { this.f['l:water'] = 1; g.say('Lumi: Dark soil is wet soil, and crops only grow in wet soil. This lasts until tomorrow. Rain does it for free, and a ditch does it for good.', 5); } } };
  }
  /** The can was used like a tool. */
  swing(): boolean { const u = this.can(true); if (!u) { this.g.say(this.water > 0 ? 'Lumi: Stand closer to something thirsty.' : 'Lumi: The can is empty. Any river, lake or ditch will do.', 2.5); return false; } u.go(); return true; }

  /* ---------- what F does ---------- */
  find(p: Prop | null): HomeUse {
    const g = this.g, f = this.f, t = p?.type as string | undefined; if (p && t) {
      const k = `${p.x},${p.y},${p.z}`;
      if (t === 'gate' || t === 'gate_open') return { label: t === 'gate' ? 'Open the gate' : 'Close the gate', go: () => { g.world.addProp((t === 'gate' ? 'gate_open' : 'gate') as never, p.x, p.y, p.z, p.rot); g.sfx('equip', 0.5); } };
      if (t === 'stove' || t === 'stove_lit') {
        const left = (f['fuel:' + k] ?? 0) - this.now, can = (g.creative || g.count('wood') >= LOAD) && left < STOKE - BURN; if (can && left < 0.5) return { label: left > 0 ? 'Add firewood' : 'Light the stove', go: () => this.stoke(p, k) };
        return t === 'stove_lit' ? { label: 'Cook', go: () => g.ui.craft('campfire') } : { label: 'Light the stove', go: () => g.say(`Lumi: It wants ${LOAD} wood.`, 2.5) };
      }
      if (t === 'nestbox') { const birds = this.herd.around(p.x, p.z, 10).filter(r => r.born === 0 && (r.id === 'chicken' || r.id === 'duck' || r.id === 'goose')), n = Math.min(8, birds.length * (this.herd.well(p.x, p.z) ? 2 : 1)); if (n && f['nest:' + k] !== g.day) return { label: n > 1 ? `Collect ${n} eggs` : 'Collect an egg', go: () => { f['nest:' + k] = g.day; g.drop(p.x + 0.5, p.y + 0.9, p.z + 0.5, 'egg', n); g.sfx('pickup'); g.log('gifts'); } }; }
      if (t === 'trough' && f['dung:' + k] > 0) { const n = f['dung:' + k]; return { label: n > 1 ? `Collect ${n} fertilizer` : 'Collect fertilizer', go: () => { delete f['dung:' + k]; g.drop(p.x + 0.5, p.y + 0.9, p.z + 0.5, 'fertilizer', n); g.sfx('pickup'); if (!f['l:dungheap']) { f['l:dungheap'] = 1; g.say('Lumi: Fed animals leave something behind. Crops love it. Hold it next to them. At arm\'s length.', 5); } } }; }
      if (t === 'trough') { const n = f['hay:' + k] ?? 0, q = FODDER.find(([id]) => g.count(id) > 0); if (q && n <= HAY - 4) return { label: 'Fill the trough', go: () => { const m = Math.min(g.count(q[0]), Math.ceil((HAY - n) / q[1])); g.take(q[0], m); f['hay:' + k] = Math.min(HAY, n + m * q[1]); g.sfx('eat', 0.4); g.ui.toast(`Trough: ${f['hay:' + k]} portions`, q[0]); if (!f['l:hay']) { f['l:hay'] = 1; g.say('Lumi: They eat from it each morning. Fed ones give double, and the small ones grow up sooner.', 5); } } }; }
    }
    return null;
  }
  /** Watering comes after the harvest, so it is asked separately. */
  tend(): HomeUse { const g = this.g, p = g.hero.pos; if (g.held()?.id === 'fertilizer' && this.farm.hungry(p.x, p.z, p.y, 2.6).length) return { label: 'Fertilize', go: () => this.farm.feed() }; return this.can(this.g.held()?.id === 'watering_can'); }
  private stoke(p: Prop, k: string) {
    const g = this.g; if (!g.creative) g.take('wood', LOAD); this.f['fuel:' + k] = Math.min(this.now + STOKE, Math.max(this.now, this.f['fuel:' + k] ?? 0) + BURN); if ((p.type as string) !== 'stove_lit') g.world.addProp('stove_lit' as never, p.x, p.y, p.z, p.rot); this.wait = 0; g.sfx('fire', 0.6); this.relight();
    g.ui.toast(`Burns for ${Math.max(1, Math.round((this.f['fuel:' + k] - this.now) * 24))} hours`, 'wood'); if (!this.f['l:stove']) { this.f['l:stove'] = 1; g.say('Lumi: Good. Nobody freezes near this, and crops beside it will not know it is winter.', 5); }
  }
}
