import type { CropId, DishId } from './crops';
import type * as THREE from 'three';
import type { World, Biome } from './world';
import type { PixelView } from './pixel';
import type { Hero, Lumi, Bits } from './actors';
import type { SeasonId } from './seasons';

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;
export const TIER_KEY = ['', 'stone', 'copper', 'iron', 'obsidian', 'diamond'] as const;
export const TIER_COLOR = ['', '#9aa0b0', '#e8955f', '#dfe6ee', '#7a5bd6', '#6fe8f0', '#ff5a3c'] as const;
export type WeaponClass = 'sword' | 'dagger' | 'axe' | 'spear' | 'bow' | 'pick' | 'hoe' | 'sickle';
export type CoreId = 'ember' | 'frost' | 'storm' | 'soul';
export const CORE_COLOR: Record<CoreId, string> = { ember: '#ff8a3c', frost: '#8fe3ff', storm: '#ffe95c', soul: '#c08bff' };
export type MaterialId = 'fertilizer' | 'wood' | 'stone' | 'puffwheat' | 'soil' | 'sand' | 'snow' | 'coal' | 'copper' | 'iron' | 'obsidian' | 'diamond' | 'gel' | 'bone' | 'fiber' | 'wool' | 'shadow_dust' | 'light_shard' | 'dragon_scale' | 'coin'
  | 'hide' | 'feather' | 'horn' | 'shell' | 'moonfluff' | 'stardust' | 'dragon_heart' | 'drowned_pearl' | 'warden_link' | 'yesterlight' | 'first_light' | 'silk' | 'stinger' | 'frost_heart' | 'stone_heart' | 'wing' | 'resin' | 'crystal_shard' | 'bamboo' | 'spore';
export type FoodId = 'berries' | 'apple' | 'mushroom' | 'cooked_mushroom' | 'berry_pie' | 'moon_stew' | 'lumi_tea' | 'sunroot' | 'emberpepper' | 'moonmelon' | 'flatbread' | 'ember_curry' | 'sun_salad' | 'moon_tart'
  | 'meat' | 'poultry' | 'egg' | 'milk' | 'honey' | 'truffle' | 'coconut' | 'mango' | 'starfruit' | 'frostberry' | 'pumpkin' | 'glowcap'
  | 'steak' | 'roast_poultry' | 'omelette' | 'hunter_stew' | 'cheese' | 'honey_cake' | 'fruit_bowl' | 'gel_jelly' | 'truffle_roast' | 'glow_soup' | 'pumpkin_pie' | 'frost_sorbet' | 'crab_claws'
  | CropId | DishId
  | 'frostkale' | 'kale_soup' | 'porridge' | 'miners_pie' | 'fish_chowder' | 'berry_jam' | 'smoked_meat';
export type FishId = 'fish_minnow' | 'fish_perch' | 'fish_koi' | 'fish_sandeel' | 'fish_icefin' | 'fish_ghost' | 'fish_ember' | 'fish_moon' | 'fish_tide' | 'fish_lamp' | 'fish_king';
export type BlockItemId = 'plank' | 'stone_brick' | 'thatch' | 'glass' | 'lantern' | 'torch' | 'campfire' | 'table' | 'forge' | 'chest' | 'fence' | 'bed'
  | 'plaster_cream' | 'plaster_rose' | 'plaster_sage' | 'plaster_sky' | 'roof_red' | 'roof_blue' | 'roof_teal' | 'roof_plum' | 'roof_amber' | 'slate' | 'marble' | 'paver' | 'timber' | 'hedge' | 'amber_lamp' | 'stained_glass'
  | 'turf' | 'forest_turf' | 'petal_turf' | 'rock_block' | 'basalt' | 'dark_brick' | 'mossy_brick' | 'gold_block' | 'log' | 'leaves' | 'wool_block' | 'path' | 'farmland' | 'lava' | 'coal_ore' | 'copper_ore' | 'iron_ore' | 'obsidian_ore' | 'diamond_ore'
  | `seed_${CropId}`
  | 'gate' | 'nestbox' | 'stove' | 'larder'
  | 'grave_turf' | 'grave_soil' | 'lush_turf' | 'mud' | 'gold_turf' | 'myco_turf' | 'prism_rock' | 'ash_sand' | 'ice' | 'bamboo_wall' | 'crystal_block' | 'shroom_block' | 'shroom_stem' | 'palm_log'
  | 'rail' | 'pulley' | 'sealamp' | 'lone_door' | 'evelamp'
  | 'well' | 'fountain' | 'handcart' | 'woodpile' | 'laundry' | 'rosearch' | 'scarecrow' | 'birdhouse' | 'letterbox' | 'picnic' | 'topiary' | 'flowerbox'
  | 'elder_wood' | 'rope_bridge' | 'ladder' | 'rope_ladder' | 'sapling' | 'elder_seed'
  | 'beehive' | 'trough' | 'hide_rug' | 'crystal_lamp' | 'silk_net' | 'skull_post'
  | 'chair' | 'stool' | 'roundtable' | 'shelf' | 'rug' | 'flowerpot' | 'planter' | 'banner' | 'lamppost' | 'stringpost' | 'bench' | 'easel' | 'statue' | 'haystack' | 'potrack' | 'windchime';
export type SetId = 'leather' | 'copper' | 'fur' | 'bone' | 'iron' | 'shell' | 'obsidian' | 'spirit' | 'royal' | 'diamond' | 'dragon' | 'crystal';
export type SlotId = 'head' | 'chest' | 'legs' | 'feet';
export type ArmorId = `${'helm' | 'armor' | 'legs' | 'boots'}_${SetId}`;
export type Worn = Record<SlotId, ArmorId | null>;
export type ItemId = MaterialId | FoodId | BlockItemId | ArmorId | `core_${CoreId}` | `${WeaponClass}_${'stone' | 'copper' | 'iron' | 'obsidian' | 'diamond'}` | 'bucket' | 'bucket_water' | 'saddle_leather' | 'saddle_iron' | 'saddle_light' | 'shadowbane' | 'widow_cutlass' | 'heatstrike' | 'skyreach' | 'ashura' | 'dawnpiercer' | 'glider' | 'arrow' | 'rod' | 'whistle' | 'watering_can' | 'raft' | 'sailboat' | 'houseboat' | 'lightcart' | 'wagon_seat' | 'wagon_chest' | 'wagon_pen' | 'bottle_map' | 'map_keep' | 'map_galleon' | 'map_nest' | 'map_far' | 'map_door' | 'map_grave' | 'map_scrap' | 'dream_candle' | FishId | 'grilled_fish' | 'star_soup';
export interface ItemDef { id: ItemId; name: string; desc: string; kind: 'material' | 'food' | 'block' | 'armor' | 'core' | 'weapon' | 'gear'; stack: number; tier?: Tier; weapon?: WeaponClass; dmg?: number; heal?: number; def?: number; block?: number; prop?: string; core?: CoreId }
export interface Stack { id: ItemId; n: number; core?: CoreId | null }
export type Station = 'hand' | 'table' | 'forge' | 'campfire';
export interface Recipe { out: ItemId; n: number; cost: Partial<Record<ItemId, number>>; at: Station }
export interface Inventory { slots: (Stack | null)[]; sel: number; worn: Worn; bare?: boolean; armor?: ArmorId | null }

export type StructureKind = 'beacon' | 'village' | 'camp' | 'ruin' | 'keep' | 'nest' | 'galleon' | 'greattree' | 'cavemouth'
  | 'hotspring' | 'oasis' | 'moonshrine' | 'jungletemple' | 'stilts' | 'observatory' | 'fairyring' | 'crystalspire' | 'caravan' | 'treehouse' | 'wreck' | 'giantbones' | 'kingdom' | 'abyss' | 'evening' | 'evebeacon' | 'threshold';
export interface Structure { id: string; kind: StructureKind; name: string; x: number; y: number; z: number; r: number; biome: Biome; tier: number; spots: { type: string; x: number; y: number; z: number }[] }
export type UsePropType = 'beacon' | 'chest' | 'table' | 'forge' | 'campfire' | 'altar' | 'bed';

export interface Hit { x: number; y: number; z: number; dirX: number; dirZ: number; reach: number; arc: number; dmg: number; kb: number; core?: CoreId | null; stun?: number }
export type EnemyId = 'slime' | 'shade' | 'skeleton' | 'spider' | 'bandit' | 'golem' | 'wisp' | 'orc' | 'scorpion' | 'frostling' | 'bat' | 'mimic' | 'husk' | 'seer' | 'bellback'
  | 'undead' | 'undead_knight' | 'undead_giant';
export type BossId = 'warden' | 'widow' | 'dragon' | 'dark';

export type Sfx = `fx:${string}` | `beast:${string}` | `foe:${string}` | 'swing' | 'heavy' | 'hit' | 'crit' | 'hurt' | 'die' | 'chop' | 'fell' | 'mine' | 'break' | 'place' | 'pickup' | 'eat' | 'jump' | 'land' | 'dash' | 'splash' | 'step_grass' | 'step_stone' | 'step_sand' | 'step_snow' | 'step_wood' | 'open' | 'close' | 'click' | 'craft' | 'equip' | 'deny' | 'bow' | 'arrow' | 'fire' | 'ice' | 'zap' | 'soul' | 'chest' | 'talk' | 'lumi' | 'beacon_charge' | 'beacon_lit' | 'levelup' | 'quest' | 'boss_roar' | 'boss_slam' | 'boss_die' | 'thunder' | 'enemy_growl' | 'enemy_die' | 'sheep' | 'bird' | 'coin' | 'parry' | 'star' | 'power' | 'meteor' | 'cast' | 'bite' | 'reel' | 'gallop' | 'whistle' | 'horn';

export interface Look {
  skin: string; hair: string; hairColor: string; eyes: string; eyeColor: string; face: string;
  top: string; topColor: string; trimColor: string; legs: string; legsColor: string; shoes: string; shoesColor: string; back: string; backColor: string; hat: string; hatColor: string;
}

export type Mode = 'story' | 'creative';
export interface WorldInfo { id: string; name: string; mode: Mode; day: number; level: number; lit: number; place: string; played: number; look: Look | null }
export type TitleChoice = { k: 'play'; id: string } | { k: 'new'; name: string; mode: Mode; look: Look; seed: string; flat: boolean } | { k: 'delete'; id: string } | { k: 'file'; id: string } | { k: 'join'; ticket: import('./party').Ticket };
export type Brush = 'single' | 'paint' | 'line' | 'box' | 'pick';
export interface BuildState { creative: boolean; brush: Brush; flying: boolean; canUndo: boolean; canRedo: boolean; note: string }

export interface Chart { k: 'keep' | 'galleon' | 'nest' | 'far' | 'door' | 'grave'; x: number; z: number; r: number; id: string; name: string; note: string; icon: string }
export interface SaveState {
  charts?: Chart[];
  soil?: [number, number, number, number][]; ditch?: [number, number, number][]; pond?: [number, number, number][]; oldcrops?: string[];
  ship?: import('./ship').ShipSave; trains?: import('./rails').Train[]; treasure?: { x: number; z: number };
  boats?: { k: 'raft' | 'sailboat'; x: number; z: number; yaw: number }[]; sprouts?: Record<string, number>;
  graves?: { k: string; x: number; y: number; z: number; left: number; worn: Worn; who?: string; look?: Look }[];
  v: 1; seed: number; time: number; day: number; hero: { x: number; y: number; z: number; hp: number }; inv: Inventory;
  lit: string[]; bosses: BossId[]; quest: number; flags: Record<string, number>;
  edits: [number, number, number, number][]; props: [string, number, number, number, number][]; gone: [number, number][]; opened: string[]; chests: Record<string, (Stack | null)[]>; seen: string[]; bonds: Record<string, number>;
  xp: number; stars: string[]; log: Record<string, number>; power: string;
  mode: Mode; name: string; look: Look; flat?: boolean; crops: [string, number, number, number, number, number?, number?][];
  gen: number; herd: [string, number, number, number, number, number, string, number?][];
}

export interface Stats {
  dmg: number; crit: number; critDmg: number; haste: number; speed: number;
  rollCost: number; breath: number; guard: number; leech: number;
  magnet: number; luck: number; gather: number; glow: number; power: number; charge: number; arrow: number;
}

export interface Line { who: string; text: string; portrait?: string; choices?: string[] }
export interface Offer { give: Partial<Record<ItemId, number>>; get: ItemId; n: number }
export interface Game {
  scene: THREE.Scene; world: World; view: PixelView; hero: Hero; lumi: Lumi; bits: Bits;
  season: SeasonId; seasons: Record<SeasonId, number>; weather: WeatherId; gale: number;
  t: number; time: number; day: number; night: number; rain: number; underground: number; danger: number;
  save: SaveState; hp: number; maxHp: number; stamina: number; paused: boolean; ended: boolean;
  stats: Stats; log(key: string, n?: number): void; xp(n: number): void;
  held(): Stack | null; def(id: ItemId): ItemDef; count(id: ItemId): number; give(id: ItemId, n?: number, quiet?: boolean): void; take(id: ItemId, n: number): boolean;
  dark(x: number, z: number): number;
  hurtHero(dmg: number, fromX: number, fromZ: number, kb?: number): void; heal(n: number): void;
  useOnWorld(): void;
  drop(x: number, y: number, z: number, id: ItemId, n?: number): void;
  say(text: string, secs?: number): void; sfx(n: Sfx, vol?: number, x?: number, z?: number): void; shake(amount: number): void; flash(amount: number): void; dreaming: boolean; siege: number; hitStop(secs: number): void;
  emit(e: GameEvent): void; on(f: (e: GameEvent) => void): void;
  creative: boolean;
  ui: UIApi; enemies: EnemiesApi; sound: SoundApi; npcs: NpcsApi;
}
export type WeatherId = 'clear' | 'rain' | 'storm' | 'fog' | 'wind' | 'snowfall' | 'blizzard' | 'hail' | 'sandstorm' | 'heat' | 'petals' | 'spores' | 'ashfall' | 'aurora' | 'starshower' | 'rainbow';
export type GameEvent = { k: 'hunt'; id: string } | { k: 'tame'; id: string } | { k: 'season'; id: SeasonId } | { k: 'kill'; id: EnemyId | BossId; x: number; z: number; elite?: boolean; tier?: number } | { k: 'fish'; id: FishId } | { k: 'hit'; dmg: number } | { k: 'beacon'; s: Structure } | { k: 'craft'; id: ItemId } | { k: 'gain'; id: ItemId; n: number } | { k: 'boss'; id: BossId; state: 'start' | 'dead' } | { k: 'talk'; npc: string } | { k: 'place'; id: ItemId } | { k: 'day'; n: number };

export interface UIApi {
  open: boolean;
  update(dt: number): void; refresh(): void; closeAll(): void;
  bag(): void; craft(at: Station): void; map(): void; chest(id: string, title?: string): void; bodies: () => { x: number; z: number }[]; boats: () => { x: number; z: number; icon?: string }[]; ways: () => { x: number; z: number; icon: string }[]; trade(who: string, offers: Offer[]): void; socket(): void; pauseMenu(): void;
  talk(lines: Line[]): Promise<number>;
  toast(text: string, icon?: ItemId): void; banner(title: string, sub?: string): void; say(text: string, secs?: number): void; quest(title: string | null, text?: string, target?: { x: number; z: number } | null, tips?: { text: string; ok: boolean }[], quiet?: boolean): void;
  bossBar(name: string | null, frac?: number): void;
  window(kind: string, title: string, cls: string, keys: string[], ...body: (Node | string)[]): { el: HTMLElement; refresh?: () => void; close?: () => void };
  dreamAt: string | null; icon(id: string, scale?: number): HTMLElement;
  deed(name: string, icon: string, pay: [ItemId, number]): void;
  ping(at: { x: number; z: number; label: string; icon?: string } | null): void;
  meter(power: { icon: string; frac: number; cost: string } | null, level: number, xp: number, points: number): void;
  choose(title: string, sub: string, cards: { icon: string; name: string; text: string; tone?: string }[], out?: string): Promise<number>; prompt(text: string | null): void; hurt(): void;
  title(worlds: WorldInfo[]): Promise<TitleChoice>;
  catalog(): void;
  build(s: BuildState | null): void;
  photo(on: boolean): void;
  fade(to: 0 | 1, secs: number, color?: string): Promise<void>; prologue(lumi: THREE.Vector3, yaw: number): Promise<void>; cards(lines: string[]): Promise<void>;
}
export interface EnemiesApi { quiet: boolean; update(dt: number): void; strike(h: Hit): number; spawn(id: EnemyId, x: number, z: number, y?: number): void; startBoss(id: BossId, x: number, y: number, z: number): void; boss: { id: BossId; hp: number; max: number; x: number; y: number; z: number } | null; nearest(x: number, z: number, r: number): { x: number; y: number; z: number } | null; aimAt(x: number, z: number, r: number): { x: number; y: number; z: number } | null; clear(): void; count: number }
export interface Reel { readonly awake: boolean; play(from: number): void; pause(): void; time(): number | null; stop(secs: number): void }
export interface SoundApi { resume(): void; reel(name: string): Promise<Reel | null>; hush(secs: number): void; sfx(n: Sfx, vol?: number, pan?: number, far?: number): void; update(dt: number, s: { night: number; dark: number; biome: Biome; danger: number; boss: boolean; underground: number; rain: number; title: boolean; dream?: boolean; siege?: boolean; season?: SeasonId; weather?: WeatherId; gale?: number }): void; sleep(on: boolean): void; music: number; effects: number }
export interface NpcInfo { id: string; name: string; x: number; y: number; z: number }
export interface NpcsApi { update(dt: number): void; nearest(x: number, z: number, r: number): NpcInfo | null; talk(id: string): Promise<void>; list(): NpcInfo[] }
