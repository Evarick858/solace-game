// What every piece of armour IS: its set, its place on the body, its colours, what it costs and what a set does.
// The worn models (armor-models.ts), the icons (armor-icons.ts), the items and the bag all read from here, so they can never disagree.
import type { ArmorId, ItemId, SetId, SlotId, Station, Stats, Tier, Worn } from './api';

export const SLOTS4: SlotId[] = ['head', 'chest', 'legs', 'feet'];
export const SLOT_NAME: Record<SlotId, string> = { head: 'Helmet', chest: 'Chestplate', legs: 'Leggings', feet: 'Boots' };
/** The chest keeps the old id of the whole suit, so older bags, shops and saves still mean something. */
const PRE: Record<SlotId, string> = { head: 'helm_', chest: 'armor_', legs: 'legs_', feet: 'boots_' };
/** share of the set's protection */ const SHARE: Record<SlotId, number> = { head: 0.2, chest: 0.4, legs: 0.25, feet: 0.15 };

export interface ArmorSet {
  name: string; tier: Tier; /** share of damage the whole set removes */ def: number; /** one name and one line per piece: head, chest, legs, feet */ names: [string, string, string, string]; desc: [string, string, string, string];
  /** the main material, dark to light: outline shade, shadow, body, light, highlight */ metal: readonly [string, string, string, string, string];
  /** edges, buckles, crests: shadow, body, light */ trim: readonly [string, string, string]; /** straps, lining, padding: shadow, body, light */ cloth: readonly [string, string, string];
  /** gems, runes, embers */ glow: string; /** worn with the chestplate: cloth, hem, length */ cape?: readonly [string, string, number];
  at: Station | null; cost: Partial<Record<ItemId, [number, number, number, number]>>; /** a second way to make it */ or?: Partial<Record<ItemId, [number, number, number, number]>>;
  /** keeps the cold out with two pieces */ warm?: boolean; two: [string, (s: Stats) => void]; four: [string, (s: Stats) => void];
}
export const SETS: Record<SetId, ArmorSet> = {
  leather: { name: 'Leather', tier: 1, def: 0.12, names: ['Leather cap', 'Padded coat', 'Leather trousers', 'Wanderer boots'], desc: ['A feather for luck, a cap for rain.', 'Wool inside, courage outside.', 'Already broken in, by somebody braver.', 'They know the way. Mostly.'],
    metal: ['#3e2618', '#6b442a', '#9c683f', '#c99260', '#ebc394'], trim: ['#a8741e', '#e0a63a', '#ffdc7a'], cloth: ['#b8a890', '#ded0b8', '#f8eedc'], glow: '#e2483d', at: 'table', cost: { wool: [2, 3, 2, 1], fiber: [2, 3, 2, 2] }, or: { hide: [2, 3, 2, 2], fiber: [1, 2, 1, 1] },
    two: ['3% faster on your feet', s => { s.speed += 0.03; }], four: ['The dash comes back a quarter sooner', s => { s.speed += 0.03; s.rollCost *= 0.8; }] },
  copper: { name: 'Copper', tier: 2, def: 0.2, names: ['Copper helm', 'Copper mail', 'Copper greaves', 'Copper boots'], desc: ['Slightly green around the ears.', 'Jingles when you are being sneaky.', 'Jingles in a lower key.', 'The percussion section.'],
    metal: ['#5e2a1a', '#9c4f33', '#d97f4c', '#ffb585', '#ffe2c8'], trim: ['#2a6a5a', '#4fa38a', '#9fe0c4'], cloth: ['#43291f', '#643f2d', '#8a5a40'], glow: '#4fa38a', at: 'forge', cost: { copper: [3, 4, 3, 2], wool: [0, 1, 1, 0], coal: [1, 1, 1, 1] },
    two: ['Loot comes to you from further away', s => { s.magnet += 0.8; }], four: ['25% luckier with rare finds', s => { s.magnet += 0.8; s.luck *= 1.25; }] },
  fur: { name: 'Fur', tier: 2, def: 0.24, warm: true, names: ['Fur hood', 'Fur coat', 'Fur trousers', 'Snow boots'], desc: ['Comes with ears. Nobody asked.', 'Warm enough to argue with a blizzard.', 'Winter gives up at the knee.', 'Leave the footprints of something larger.'],
    metal: ['#3a2820', '#5a4034', '#8a6a50', '#b8946f', '#dcbf9c'], trim: ['#cdb9a0', '#f2e6d4', '#ffffff'], cloth: ['#2f4a5a', '#4a7288', '#7aa8bc'], glow: '#e8a85a', cape: ['#6e5442', '#f2e6d4', 0.6], at: 'table', cost: { hide: [2, 4, 3, 2], wool: [2, 2, 2, 1], horn: [0, 1, 0, 0] },
    two: ['The cold cannot reach you', () => {}], four: ['Stamina returns 25% faster', s => { s.breath *= 1.25; }] },
  bone: { name: 'Bone', tier: 2, def: 0.23, names: ['Skull helm', 'Ribcage plate', 'Bone greaves', 'Bone boots'], desc: ['Somebody else was using it before.', 'Ribs over your ribs. Belt and braces.', 'Knees, now with extra knees.', 'Clack. Clack. Clack.'],
    metal: ['#5a5040', '#a0947c', '#ddd2b8', '#f6eeda', '#ffffff'], trim: ['#4a1620', '#8a2a34', '#c8505a'], cloth: ['#241a20', '#3e2c34', '#5e444e'], glow: '#ff5a4a', at: 'table', cost: { bone: [4, 6, 5, 3], hide: [1, 1, 1, 1] },
    two: ['4% more critical hits', s => { s.crit += 0.04; }], four: ['Every kill heals half a heart', s => { s.crit += 0.04; s.leech += 1; }] },
  iron: { name: 'Iron', tier: 3, def: 0.3, names: ['Iron helm', 'Iron plate', 'Iron greaves', 'Iron boots'], desc: ['The plume is not optional.', 'Plain, solid, dependable.', 'You could fall down stairs in these. You will.', 'Announces you, politely, from afar.'],
    metal: ['#3c465c', '#76829a', '#b9c4d4', '#e6edf6', '#ffffff'], trim: ['#a8741e', '#e0a63a', '#ffdc7a'], cloth: ['#26407a', '#4a78b0', '#7fb2ea'], glow: '#6fa4e0', at: 'forge', cost: { iron: [3, 4, 3, 2], wool: [1, 1, 1, 0], coal: [1, 1, 1, 1] },
    two: ['3% less damage taken', s => { s.guard += 0.03; }], four: ['8% less damage taken', s => { s.guard += 0.08; }] },
  shell: { name: 'Tidal', tier: 3, def: 0.34, names: ['Shell crown', 'Tidal plate', 'Tidal greaves', 'Tidal boots'], desc: ['Hold it to your ear. It holds you back.', 'The sea made it. A crab wore it in.', 'Barnacles removed. Mostly.', 'They never quite dry.'],
    metal: ['#7a3a44', '#c06a6a', '#f0a898', '#ffd2c2', '#fff2ea'], trim: ['#1f6a72', '#3aa8a4', '#8ae8d8'], cloth: ['#123a4a', '#1f5c6e', '#3a8a9a'], glow: '#f4fbff', at: 'forge', cost: { shell: [3, 5, 4, 2], copper: [1, 2, 1, 1], silk: [0, 1, 1, 0] },
    two: ['The dash comes back 15% sooner', s => { s.breath *= 1.15; }], four: ['30% luckier, and the dash comes back sooner', s => { s.breath *= 1.15; s.luck *= 1.3; s.rollCost *= 0.88; }] },
  obsidian: { name: 'Obsidian', tier: 4, def: 0.4, names: ['Obsidian helm', 'Obsidian plate', 'Obsidian greaves', 'Obsidian boots'], desc: ['Three horns. One for each bad idea.', 'The Dark mistakes you for a friend.', 'Sharp at the knee, so mind the furniture.', 'Leave no footprints, only scratches.'],
    metal: ['#0f0a1c', '#251a48', '#443080', '#7a5bd6', '#c4a8ff'], trim: ['#3a2a6a', '#6a4cc4', '#a88bff'], cloth: ['#1a121e', '#32222e', '#4e3444'], glow: '#b48cff', at: 'forge', cost: { obsidian: [3, 4, 3, 2], iron: [1, 1, 1, 1], shadow_dust: [2, 3, 2, 1] },
    two: ['5% more critical hits', s => { s.crit += 0.05; }], four: ['Critical hits do 35% more', s => { s.crit += 0.05; s.critDmg += 0.35; }] },
  spirit: { name: 'Spirit', tier: 4, def: 0.42, names: ['Spirit mask', 'Spirit robe', 'Spirit wraps', 'Spirit steps'], desc: ['It smiles when you are not looking.', 'Sewn from moonlight by somebody patient.', 'Nearly there. In both senses.', 'You only touch the ground out of habit.'],
    metal: ['#24506e', '#4a90b8', '#8fd8ff', '#c8f0ff', '#ffffff'], trim: ['#8a94b4', '#c8d0e8', '#ffffff'], cloth: ['#1c2850', '#34488a', '#5a74c4'], glow: '#a8f4ff', cape: ['#34488a', '#a8f4ff', 0.56], at: 'forge', cost: { moonfluff: [2, 3, 2, 1], shadow_dust: [3, 5, 4, 2], light_shard: [1, 1, 1, 1] },
    two: ["Lumi's light fills 15% faster", s => { s.charge *= 1.15; }], four: ['Attack 10% faster', s => { s.charge *= 1.15; s.haste += 0.1; }] },
  royal: { name: 'Dawnguard', tier: 4, def: 0.46, names: ['Dawnguard helm', 'Dawnguard plate', 'Dawnguard greaves', 'Dawnguard boots'], desc: ['Wings for somebody who never ran away.', 'Made for a brother. Worn by whoever is stubborn enough.', 'Polished every year, for nobody.', 'They still remember how to march.'],
    metal: ['#5a6684', '#a8b2cc', '#e9edf6', '#ffffff', '#ffffff'], trim: ['#b0781e', '#f0b43a', '#ffe28a'], cloth: ['#1c3468', '#2f5cb0', '#6a9cf0'], glow: '#ffd866', cape: ['#2f5cb0', '#ffd866', 0.7], at: null, cost: {},
    two: ["Lumi's bubble grows", s => { s.glow += 1; }], four: ["Lumi's powers are 30% stronger", s => { s.glow += 1; s.power *= 1.3; }] },
  diamond: { name: 'Diamond', tier: 5, def: 0.52, names: ['Diamond helm', 'Diamond plate', 'Diamond greaves', 'Diamond boots'], desc: ['Bright ideas only.', 'Very patient coal, tailored.', 'Every step, a small argument with the light.', 'Try not to dance. You will want to.'],
    metal: ['#14587a', '#2a9cbc', '#6fe8f0', '#c2fbff', '#ffffff'], trim: ['#b0781e', '#f0b43a', '#ffe28a'], cloth: ['#17264a', '#26407a', '#4468b0'], glow: '#ff8ad8', at: 'forge', cost: { diamond: [2, 4, 3, 2], iron: [2, 3, 2, 1], light_shard: [0, 1, 0, 0] },
    two: ['20% better at gathering', s => { s.gather *= 1.2; }], four: ['10% more damage', s => { s.gather *= 1.2; s.dmg *= 1.1; }] },
  dragon: { name: 'Dragonscale', tier: 5, def: 0.54, warm: true, names: ['Dragonscale helm', 'Dragonscale', 'Dragonscale greaves', 'Dragonscale boots'], desc: ['The horns are real. So was the owner.', 'Warm all winter. Worn by one person, ever.', 'Fireproof. We asked the last owner.', 'The claws are decorative. Probably.'],
    metal: ['#4a121c', '#82202c', '#bc343a', '#f0684a', '#ffb088'], trim: ['#a8641e', '#f0a040', '#ffdc8a'], cloth: ['#2a1418', '#4a2228', '#703a3c'], glow: '#ffb84a', cape: ['#a02c38', '#ffb84a', 0.68], at: 'forge', cost: { dragon_scale: [1, 2, 2, 1], diamond: [1, 1, 1, 0], wool: [1, 1, 1, 1] },
    two: ['The cold cannot reach you', () => {}], four: ['15% more damage', s => { s.dmg *= 1.15; }] },
  crystal: { name: 'Crystal', tier: 5, def: 0.56, names: ['Crystal crown', 'Crystal plate', 'Crystal greaves', 'Crystal boots'], desc: ['Heavy is the head. Sparkly, too.', 'Chimes softly when you are in trouble.', 'Grown, not forged. Water twice a week.', 'Every puddle becomes a rainbow.'],
    metal: ['#2c3480', '#5468cc', '#8ea6f8', '#cfe0ff', '#ffffff'], trim: ['#6a4ab8', '#a07ae8', '#d8b8ff'], cloth: ['#241c54', '#3e3288', '#6454b8'], glow: '#a9f0ff', cape: ['#5a4fb0', '#a9f0ff', 0.66], at: 'forge', cost: { crystal_shard: [3, 5, 4, 2], diamond: [1, 1, 1, 0], silk: [1, 2, 2, 1], frost_heart: [0, 1, 0, 0] },
    two: ['4% less damage taken', s => { s.guard += 0.04; }], four: ['Attack 6% faster, breathe 25% easier', s => { s.guard += 0.04; s.haste += 0.06; s.breath *= 1.25; }] },
};
export const SET_IDS = Object.keys(SETS) as SetId[];
export const pieceId = (set: SetId, slot: SlotId) => (PRE[slot] + set) as ArmorId;
const PIECE = new Map<string, { set: SetId; slot: SlotId }>(); for (const set of SET_IDS) for (const slot of SLOTS4) PIECE.set(pieceId(set, slot), { set, slot });
/** Which set and which part of the body; null for anything that is not armour. */
export const pieceOf = (id: string | null | undefined) => (id ? PIECE.get(id) ?? null : null);
export const pieceDef = (set: SetId, slot: SlotId) => Math.round(SETS[set].def * SHARE[slot] * 1000) / 1000;
export const nothingOn = (): Worn => ({ head: null, chest: null, legs: null, feet: null });
/** How many pieces of each set are on. */
export function setCount(w: Worn): Map<SetId, number> { const m = new Map<SetId, number>(); for (const s of SLOTS4) { const p = pieceOf(w[s]); if (p) m.set(p.set, (m.get(p.set) ?? 0) + 1); } return m; }
export const wornDef = (w: Worn) => SLOTS4.reduce((n, s) => { const p = pieceOf(w[s]); return n + (p ? pieceDef(p.set, s) : 0); }, 0);
export const keepsWarm = (w: Worn) => { for (const [s, n] of setCount(w)) if (n > 1 && SETS[s].warm) return true; return false; };
/** four already contains what two gives */
export function wear(w: Worn, s: Stats) { for (const [k, n] of setCount(w)) if (n > 3) SETS[k].four[1](s); else if (n > 1) SETS[k].two[1](s); }
