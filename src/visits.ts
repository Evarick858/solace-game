// What the far places are good for: soaking, wishing, star gazing, stepping through rings, trading, and four cold fire bowls. places.ts builds them, this file makes them work.
import type { EnemyId, Game, ItemId, Offer, Structure } from './api';
import type { Stars } from './stars';
import type { Powers } from './powers';
import { PLACE_USE } from './places';
import { hash } from './world';

export interface VisitHooks { stars: Stars; powers: Powers; go(x: number, y: number, z: number): void; sleep(): void; open(x: number, y: number, z: number): void; fade(f: () => void): Promise<void> }
type Use = { label: string; go: () => void } | null;
const SELL: Record<string, Offer[][]> = {
  caravan: [[{ give: { coin: 12 }, get: 'mango', n: 3 }, { give: { coin: 26 }, get: 'silk', n: 4 }, { give: { hide: 4 }, get: 'coin', n: 16 }], [{ give: { horn: 2 }, get: 'coin', n: 15 }, { give: { coin: 40 }, get: 'core_ember', n: 1 }, { give: { feather: 6 }, get: 'coin', n: 12 }], [{ give: { coin: 60 }, get: 'diamond', n: 1 }, { give: { shell: 2 }, get: 'coin', n: 9 }, { give: { coin: 14 }, get: 'honey_cake', n: 1 }]],
  stilts: [[{ give: { coin: 8 }, get: 'glowcap', n: 3 }, { give: { fish_perch: 2 }, get: 'coin', n: 8 }, { give: { coin: 24 }, get: 'frost_heart', n: 1 }], [{ give: { spore: 4 }, get: 'coin', n: 10 }, { give: { coin: 10 }, get: 'crab_claws', n: 2 }, { give: { bamboo: 6 }, get: 'coin', n: 9 }], [{ give: { coin: 45 }, get: 'light_shard', n: 4 }, { give: { silk: 3 }, get: 'coin', n: 12 }, { give: { coin: 16 }, get: 'crystal_lamp', n: 2 }]],
};
const BLESSED: [string, string][] = [['bless_moon', 'The moon looks pleased. So does Lumi.'], ['bless_fox', 'Something quick and silver runs through your boots.'], ['bless_stone', 'You feel as if you had been here for a thousand years.']];

export class Visits {
  constructor(private g: Game, private h: VisitHooks) {}
  signs(kind: string): string[] | null { return (PLACE_USE as Record<string, { signs: string[] }>)[kind]?.signs ?? null; }
  private spot(s: Structure, type: string, r = 1.9) { const p = this.g.hero.pos; return s.spots.find(q => q.type === type && Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < 2.5) ?? null; }
  private near(): Structure | null { const p = this.g.hero.pos; for (const s of this.g.world.structures(p.x, p.z, 26)) if (s.kind in PLACE_USE && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 3) return s; return null; }
  /** First steps into a new place: Lumi has something to say, and somebody may already be there. */
  arrive(s: Structure) {
    const u = (PLACE_USE as Record<string, { hint: string }>)[s.kind], g = this.g; if (!u) return; setTimeout(() => { if (!g.ui.open) g.say(u.hint, 6); }, 1800); if (g.creative) return;
    if (['jungletemple', 'giantbones', 'crystalspire', 'wreck'].includes(s.kind)) { const pool: EnemyId[] = s.kind === 'jungletemple' ? ['orc', 'spider', 'seer'] : s.kind === 'giantbones' ? ['skeleton', 'husk', 'skeleton'] : s.kind === 'wreck' ? ['bandit', 'bandit', 'spider'] : ['golem', 'wisp', 'frostling']; const at = s.spots.filter(q => q.type === 'enemy').slice(0, 4); at.forEach((q, i) => g.enemies.spawn(pool[i % pool.length], q.x, q.z, q.y)); }
  }
  find(): Use {
    const g = this.g, s = this.near(); if (!s) return null; const f = g.save.flags;
    if (s.kind === 'jungletemple') { const b = this.spot(s, 'brazier', 2.4); if (b && g.world.propAt(Math.floor(b.x), Math.floor(b.z), b.y)?.type !== 'torch') return { label: 'Light the fire bowl', go: () => this.light(s, b) }; }
    const u = (PLACE_USE as Record<string, { use?: { label: string; spot: string; effect: string } }>)[s.kind]?.use; if (!u || u.effect === 'relic' || u.effect === 'loot' || !this.spot(s, u.spot)) return null;
    if (u.effect === 'wish' && f['wish:' + s.id] === g.day) return null; if (u.effect === 'stars' && g.night < 0.5) return null; return { label: u.label, go: () => void this.use(s, u.effect) };
  }
  private light(s: Structure, b: { x: number; y: number; z: number }) {
    const g = this.g, w = g.world; w.addProp('torch', Math.floor(b.x), b.y, Math.floor(b.z)); g.sfx('fire', 0.8); g.bits.burst(b.x, b.y + 0.6, b.z, ['#ffb454', '#fff0b0', '#ff7a3c'], 16, 3);
    const l = s.spots.filter(q => q.type === 'brazier'), n = l.filter(q => w.propAt(Math.floor(q.x), Math.floor(q.z), q.y)?.type === 'torch').length; if (n < l.length) { g.ui.toast(`${n} of ${l.length} fires`); return; }
    g.shake(0.4); g.sfx('boss_slam', 0.8); for (const q of s.spots) if (q.type === 'gate') { w.set(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 0); g.bits.burst(q.x, q.y + 0.5, q.z, ['#8593b4', '#b4c0d6'], 5, 2); } g.say('Lumi: He is OPEN. Something behind the fires moved. Go and see! I am right behind you. Slightly further behind.', 5.5); g.log('temples');
  }
  private async use(s: Structure, effect: string) {
    const g = this.g, f = g.save.flags, p = g.hero.pos, H = this.h;
    if (effect === 'heal') { g.heal(g.maxHp); g.stamina = 1; H.stars.eat('soaked'); g.bits.sparkle(p.x, p.y + 0.8, p.z, ['#ffffff', '#bfeaf0', '#ffe6da'], 22, 2.4); g.sfx('splash', 0.6); }
    else if (effect === 'fruit') { g.heal(6); H.stars.eat('oasis_water'); g.sfx('eat'); }
    else if (effect === 'charge') { H.powers.light = 1; H.stars.eat('spire_light'); g.flash(0.35); g.sfx('lumi'); g.say('Lumi: I am so BRIGHT. Look at me. Do not look at me. Ow.', 3.5); }
    else if (effect === 'rest') H.sleep();
    else if (effect === 'trade') { const l = SELL[s.kind] ?? SELL.caravan, k = Math.floor(hash(g.day, s.x | 0, 71) * l.length); g.ui.trade(s.kind === 'stilts' ? 'the Post' : 'the caravan', [...l[k], ...l[(k + 1) % l.length]]); }
    else if (effect === 'wish') {
      const pay: ItemId | null = g.count('stardust') ? 'stardust' : g.count('light_shard') ? 'light_shard' : null; if (!pay && !g.creative) { g.say('Lumi: She likes things that shine. Stardust, or a light shard.', 4); return; } if (pay && !g.creative) g.take(pay, 1);
      f['wish:' + s.id] = g.day; const [id, line] = BLESSED[Math.floor(Math.random() * 3)]; H.stars.eat(id); g.xp(pay === 'stardust' ? 60 : 25); g.flash(0.3); g.sfx('star'); g.bits.sparkle(p.x, p.y + 1, p.z, ['#e6eaff', '#ffe08a'], 26, 3); g.say('Lumi: ' + line, 4.5); if (pay === 'stardust') g.give('moonfluff', 2);
    } else if (effect === 'stars') {
      const seen = g.save.seen, l = g.world.structures(s.x, s.z, g.save.gen < 6 ? 420 : 1100).filter(q => !['beacon', 'keep', 'galleon', 'nest'].includes(q.kind) && !seen.includes(q.id)).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)).slice(0, 4); const first = f['gaze:' + s.id] !== g.day; f['gaze:' + s.id] = g.day;
      if (!first) { g.say('Lumi: Still there. All of them. I counted along.', 3); return; } g.xp(45); g.sfx('star'); for (const q of l) seen.push(q.id); g.say(l.length ? `Lumi: From up here you can see everything! I marked ${l.length} places on the map.` : 'Lumi: We know everything down there already. So I looked up instead.', 5);
    } else if (effect === 'travel') {
      const key = (id: string) => 'ring:' + id; f[key(s.id)] = 1; const other = g.world.structures(s.x, s.z, g.save.gen < 6 ? 1400 : 4500).filter(q => q.kind === 'fairyring' && q.id !== s.id && f[key(q.id)]).slice(0, 4);
      if (!other.length) { const far = g.world.structures(s.x, s.z, g.save.gen < 6 ? 900 : 3000).filter(q => q.kind === 'fairyring' && q.id !== s.id).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; if (far) { if (!g.save.seen.includes(far.id)) g.save.seen.push(far.id); g.say(`Lumi: It hums, but it does not know where to put us. There is another ring: ${far.name}. I put it on the map.`, 6); } return; }
      const i = other.length === 1 ? 0 : await g.ui.choose('Where to?', 'The ring remembers', other.map(q => ({ icon: 'fairyring', name: q.name, text: `${Math.round(Math.hypot(q.x - s.x, q.z - s.z))} steps from here` })), 'Stay'); const to = other[i]; if (!to) return; const at = to.spots.find(q => q.type === 'ring') ?? to; g.sfx('lumi'); await H.fade(() => H.go(at.x, at.y, at.z)); g.bits.sparkle(at.x, at.y + 0.8, at.z, ['#c8a0ff', '#9ff0e0', '#ffffff'], 30, 3);
    }
  }
}
