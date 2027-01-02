// What the crown of Highmere asks, one errand after another, and what it calls you afterwards.
import type { Game, ItemId } from './api';
import { hash } from './world';

interface Duty { name: string; ask: string[]; n: number; /** counts since the errand was given; plain numbers count from the beginning of time */ since: boolean; count(g: Game): number; unit: string; done: string[]; pay: Partial<Record<ItemId, number>> }
const log = (g: Game, k: string) => g.save.log[k] ?? 0, rite = (g: Game, k: string) => (g.save.flags['rite:keep:' + k] || g.save.bosses.includes('warden') ? 1 : 0);
export const RANKS = ['Guest of the town', 'Squire of Highmere', 'Lantern-Knight', 'Knight of the Long Wall', 'Shield of Highmere', 'Warden of the Light'];
const DUTIES: Duty[] = [
  { name: 'Things in the turnips', n: 12, since: true, count: g => log(g, 'kills'), unit: 'creatures turned back', ask: ['The farms outside the wall are complaining. Something is eating the turnips, and then the farmers.', 'Turn back 12 of the creatures out there. Any dozen will do. I am not a fussy mayor.'], done: ['Twelve! Our last champion managed four, and one of those was a scarecrow.', 'Kneel. No, lower. There is a draught. Rise, Squire of Highmere.'], pay: { coin: 60, berry_pie: 2 } },
  { name: 'The big ones', n: 2, since: true, count: g => log(g, 'elites'), unit: 'crowned beasts felled', ask: ['Some of them have started to wear crowns. Crowns! I take that personally.', 'Find 2 of the great ones, the ones that glow, and take them down a size.'], done: ['I have hung the crowns in the pantry. The cook is delighted.', 'You carried a light into a dark place and came back with it. That is all a knight is. So: Lantern-Knight.'], pay: { coin: 90, core_frost: 1, light_shard: 3 } },
  { name: 'My brother\'s house', n: 2, since: false, count: g => rite(g, 'sorrow') + rite(g, 'iron'), unit: 'seals broken in the Hollow Keep', ask: ['There is a keep out there that used to answer our horn. My brother kept its gate. He was always the stubborn one.', 'Two seals hold what is left of him. Break them both. I do not know the way any more. Tally might, she has stood outside it.'], done: ['Then the doors are open, and somebody can finally tell him he may go.', 'This was made for him. He never came home to wear it. It should be out there, in the light, on somebody stubborn.'], pay: { helm_royal: 1, armor_royal: 1, legs_royal: 1, boots_royal: 1, coin: 80 } },
  { name: 'A line of fires', n: 5, since: false, count: g => g.save.lit.length, unit: 'beacons burning', ask: ['From the bell tower I used to count the beacons at night, instead of sheep. I have not slept well in years.', 'Give me 5 to count. Then I shall sleep, and you shall have a proper title.'], done: ['One, two, three, four, five. I was asleep before "four". Best night of my whole term.', 'Shield of Highmere. It is mostly a hat and some shouting. You will be marvellous.'], pay: { coin: 140, diamond: 3, core_storm: 1 } },
  { name: 'Three quiet thrones', n: 3, since: false, count: g => g.save.bosses.filter(b => b !== 'dark').length, unit: 'lords of the Dark laid to rest', ask: ['A warden, a widow and a dragon. Three thrones, and nobody well on any of them.', 'I will not order this one. I am only asking. Let them rest.'], done: ['The bells rang by themselves this morning. All of them. Nobody complained.', 'There is a title we have not used since the first beacon. Warden of the Light. I had to look up how to say it.'], pay: { coin: 260, diamond: 6, core_soul: 2, stardust: 4 } },
];
const BOUNTY: Duty[] = [
  { name: 'Today\'s bounty', n: 15, since: true, count: g => log(g, 'kills'), unit: 'creatures turned back', ask: ['More turnip trouble. 15 of them this time. They tell their friends.'], done: ['The turnips send their regards. So does the treasury.'], pay: { coin: 70, light_shard: 1 } },
  { name: 'Today\'s bounty', n: 2, since: true, count: g => log(g, 'elites'), unit: 'crowned beasts felled', ask: ['The pantry has room for 2 more crowns.'], done: ['Splendid. The cook wears one on Sundays.'], pay: { coin: 95, diamond: 1 } },
  { name: 'Today\'s bounty', n: 3, since: true, count: g => log(g, 'fish'), unit: 'fish caught', ask: ['The town cat has filed a petition. 3 fish. She used capital letters.'], done: ['Petition granted. She has forgiven me for the bath.'], pay: { coin: 60, honey_cake: 2 } },
];
export const rank = (g: Game) => RANKS[Math.min(RANKS.length - 1, g.save.flags.royal ?? 0)];
const now = (g: Game): Duty => { const k = g.save.flags.royal ?? 0; return DUTIES[k] ?? BOUNTY[Math.floor(hash(g.save.flags['royal:day'] || g.day, 3, 911) * BOUNTY.length)]; };
const got = (g: Game, d: Duty) => Math.max(0, d.count(g) - (d.since ? g.save.flags['royal:base'] ?? 0 : 0));
/** What the button says, or null when there is nothing to do today. */
export function dutyLabel(g: Game): string | null {
  const f = g.save.flags, d = now(g); if (f['royal:on']) return got(g, d) >= d.n ? `Report: ${d.name.toLowerCase()}` : `${d.name} (${Math.min(d.n, got(g, d))} of ${d.n})`;
  if ((f.royal ?? 0) >= DUTIES.length && f['royal:last'] === g.day + 1) return null; return (f.royal ?? 0) >= DUTIES.length ? 'Any bounty today?' : 'How can I serve the city?';
}
export async function duty(g: Game, say: (t: string[], choices?: string[]) => Promise<number>, pay: (i: Partial<Record<ItemId, number>>) => void): Promise<void> {
  const f = g.save.flags; if (!f['royal:on']) f['royal:day'] = g.day; const d = now(g);
  if (!f['royal:on']) { if ((await say(d.ask, ['I will do it', 'Not today'])) !== 0) return; f['royal:on'] = 1; f['royal:base'] = d.since ? d.count(g) : 0; g.sfx('quest'); await say([got(g, d) >= d.n ? 'You have done it already? Before I asked? I shall have to start asking faster.' : 'The town thanks you. One at a time. It takes a while.']); if (got(g, d) < d.n) return; }
  if (got(g, d) < d.n) { await say([`So far: ${got(g, d)} of ${d.n} ${d.unit}. I am keeping a list. It is a short list.`]); return; }
  f['royal:on'] = 0; f['royal:last'] = g.day + 1; const k = f.royal ?? 0; await say(d.done); pay(d.pay); f.favours = (f.favours ?? 0) + 1; g.xp(k < DUTIES.length ? 90 + k * 60 : 60); g.log('royal'); g.sfx('levelup'); g.hero.cheer(1.6);
  if (k < DUTIES.length) { f.royal = k + 1; g.ui.banner(RANKS[k + 1], 'The city of Highmere will remember'); }
}
