// Three small wishes a day, written by Lumi. Progress is counted from the journal's own numbers.
import type { Game, ItemId } from './api';
import { hash } from './world';

export interface Wish { text: string; icon: string; goal: number; now: number; done: boolean; pay: [ItemId, number] }
interface Kind { key: string; icon: string; goal: [number, number]; text: (n: number) => string; pay: [ItemId, number]; ok?: (g: Game) => boolean }
const met = (id: string) => (g: Game) => (g.save.log['kill:' + id] ?? 0) > 0;
const K: Kind[] = [
  { key: 'kills', icon: 'sword', goal: [8, 14], text: n => `Turn back ${n} creatures. Politely, if possible.`, pay: ['coin', 22] }, { key: 'kill:slime', icon: 'gel', goal: [4, 7], text: n => `Pop ${n} slimes. I like the sound.`, pay: ['coin', 16] }, { key: 'kill:shade', icon: 'shadow_dust', goal: [4, 6], text: n => `Chase off ${n} shades. They pulled a face at me.`, pay: ['light_shard', 2], ok: met('shade') }, { key: 'kill:spider', icon: 'fiber', goal: [3, 5], text: n => `Fewer spiders, please. ${n} fewer.`, pay: ['coin', 20], ok: met('spider') },
  { key: 'elites', icon: 'skull', goal: [1, 1], text: () => 'Beat one creature with its name in gold.', pay: ['light_shard', 3], ok: g => g.save.lit.length > 1 }, { key: 'fish', icon: 'rod', goal: [2, 4], text: n => `Catch ${n} fish. We can put them back. Or not.`, pay: ['coin', 24], ok: g => g.count('rod') > 0 }, { key: 'harvest', icon: 'sunroot', goal: [3, 5], text: n => `Pick ${n} ripe things from a garden.`, pay: ['coin', 26], ok: g => g.save.crops.length > 0 },
  { key: 'got:wood', icon: 'wood', goal: [14, 24], text: n => `Gather ${n} wood. For the fire. For me.`, pay: ['coin', 14] }, { key: 'got:stone', icon: 'stone', goal: [14, 24], text: n => `Gather ${n} stone. I will not ask why.`, pay: ['coin', 16] }, { key: 'crafts', icon: 'hammer', goal: [5, 9], text: n => `Make ${n} things with your hands.`, pay: ['coin', 14] }, { key: 'placed', icon: 'plank', goal: [20, 40], text: n => `Build something. ${n} pieces at least.`, pay: ['coin', 18] },
  { key: 'pets', icon: 'heart', goal: [2, 4], text: n => `Pet ${n} animals and tell me which is softest.`, pay: ['berry_pie', 1] }, { key: 'perfect', icon: 'dodge', goal: [2, 4], text: n => `Dodge at the very last moment, ${n} times.`, pay: ['light_shard', 2] }, { key: 'power', icon: 'pow_flare', goal: [2, 4], text: n => `Let me use my powers ${n} times. I have been practising.`, pay: ['light_shard', 1], ok: g => g.save.lit.length > 0 },
  { key: 'hunts', icon: 'meat', goal: [2, 4], text: n => `Hunt ${n} animals for the pot. Say thank you after.`, pay: ['coin', 20] }, { key: 'tamed', icon: 'heart', goal: [1, 1], text: () => 'Make one animal your friend. Find out what it likes to eat.', pay: ['honey_cake', 1] }, { key: 'got:egg', icon: 'egg', goal: [2, 3], text: n => `Find ${n} eggs. Ask the hens nicely.`, pay: ['coin', 14] },
  { key: 'got:feather', icon: 'feather', goal: [3, 5], text: n => `Bring ${n} feathers. I want to know what flying weighs.`, pay: ['coin', 18] }, { key: 'got:silk', icon: 'silk', goal: [3, 5], text: n => `Take ${n} spools of silk from the spiders. They have more.`, pay: ['light_shard', 2], ok: met('spider') }, { key: 'cooked', icon: 'steak', goal: [2, 4], text: n => `Cook ${n} proper meals.`, pay: ['coin', 18] },
  { key: 'dreams', icon: 'moon', goal: [1, 1], text: () => 'Fall asleep by a fire and see what is down there.', pay: ['light_shard', 3], ok: g => g.save.lit.length > 1 }, { key: 'stars_found', icon: 'star', goal: [1, 1], text: () => 'Find a fallen star.', pay: ['core_storm', 1], ok: g => g.save.lit.length > 1 },
];
export class Wishes {
  private wait = 0; constructor(private g: Game) {
    g.on(e => { if (g.dreaming) return; if (e.k === 'gain') g.log('got:' + e.id, e.n); else if (e.k === 'place') g.log('placed'); else if (e.k === 'craft' && g.def(e.id).kind === 'food') g.log('cooked'); });
  }
  private today(): { k: Kind; goal: number; base: string; done: string }[] {
    const g = this.g, f = g.save.flags; if (f.wishday !== g.day) { f.wishday = g.day; const l = K.map((k, i) => ({ i, k, r: hash(i, g.day, g.save.seed + 31) })).filter(q => !q.k.ok || q.k.ok(g)).sort((a, b) => a.r - b.r).slice(0, 3); l.forEach((q, n) => { f['wish' + n] = q.i; f['wishb' + n] = g.save.log[q.k.key] ?? 0; f['wishd' + n] = 0; }); }
    return [0, 1, 2].filter(n => K[f['wish' + n]]).map(n => { const k = K[f['wish' + n]]; return { k, goal: k.goal[0] + Math.floor(hash(n, g.day, g.save.seed + 32) * (k.goal[1] - k.goal[0] + 1)), base: 'wishb' + n, done: 'wishd' + n }; });
  }
  list(): Wish[] { const g = this.g, f = g.save.flags; return this.today().map(q => ({ text: q.k.text(q.goal), icon: q.k.icon, goal: q.goal, now: f[q.done] ? q.goal : Math.min(q.goal, (g.save.log[q.k.key] ?? 0) - f[q.base]), done: !!f[q.done], pay: q.k.pay })); }
  update(dt: number) {
    if ((this.wait -= dt) > 0 || this.g.ui.open || this.g.creative || this.g.dreaming || !this.g.save.flags.lumi) return; this.wait = 1; const g = this.g, f = g.save.flags; let all = true, fresh = false;
    for (const q of this.today()) { if (f[q.done]) continue; if ((g.save.log[q.k.key] ?? 0) - f[q.base] >= q.goal) { f[q.done] = 1; fresh = true; g.log('wishes'); g.sfx('quest', 0.8); g.ui.deed('A wish came true', q.k.icon, q.k.pay); g.give(q.k.pay[0], q.k.pay[1], true); g.xp(35); this.wait = 4.5; } else all = false; }
    if (fresh && all) setTimeout(() => { g.give('light_shard', 3); g.xp(60); g.say('Lumi: All THREE? In one day? I am going to need a longer list.', 5); }, 2600);
  }
}
