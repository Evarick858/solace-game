// The contract every module is built against. Types only, plus tiny shared helpers. Do not add behaviour here.
import type { CropId, DishId } from './crops';
import type * as THREE from 'three';
import type { World, Biome } from './world';
import type { PixelView } from './pixel';
import type { Hero, Lumi, Bits } from './actors';
import type { SeasonId } from './seasons';

/* ---------- items ---------- */
export type Tier = 1 | 2 | 3 | 4 | 5 | 6; // stone, copper, iron, obsidian, diamond, extreme
export const TIER_KEY = ['', 'stone', 'copper', 'iron', 'obsidian', 'diamond'] as const;
export const TIER_COLOR = ['', '#9aa0b0', '#e8955f', '#dfe6ee', '#7a5bd6', '#6fe8f0', '#ff5a3c'] as const;
export type WeaponClass = 'sword' | 'dagger' | 'axe' | 'spear' | 'bow' | 'pick' | 'hoe' | 'sickle';
export type CoreId = 'ember' | 'frost' | 'storm' | 'soul';
export const CORE_COLOR: Record<CoreId, string> = { ember: '#ff8a3c', frost: '#8fe3ff', storm: '#ffe95c', soul: '#c08bff' };
/** Item ids. Gear is `${WeaponClass}_${tierKey}` (sword_copper, pick_diamond...) plus two legends (shadowbane, widow_cutlass) and four Extreme weapons (heatstrike, skyreach, ashura, dawnpiercer). */
export type MaterialId = 'fertilizer' | 'wood' | 'stone' | 'puffwheat' | 'soil' | 'sand' | 'snow' | 'coal' | 'copper' | 'iron' | 'obsidian' | 'diamond' | 'gel' | 'bone' | 'fiber' | 'wool' | 'shadow_dust' | 'light_shard' | 'dragon_scale' | 'coin'
  /* 4.0, from animals */ | 'hide' | 'feather' | 'horn' | 'shell' | 'moonfluff' | 'stardust' /* from monsters */ | 'dragon_heart' | 'drowned_pearl' | 'warden_link' | 'yesterlight' /* 6.0, from Yesterday */ | 'first_light' /* what the four lords leave, for the Extreme weapons */ | 'silk' | 'stinger' | 'frost_heart' | 'stone_heart' | 'wing' /* from plants and rocks */ | 'resin' | 'crystal_shard' | 'bamboo' | 'spore';
export type FoodId = 'berries' | 'apple' | 'mushroom' | 'cooked_mushroom' | 'berry_pie' | 'moon_stew' | 'lumi_tea' | 'sunroot' | 'emberpepper' | 'moonmelon' | 'flatbread' | 'ember_curry' | 'sun_salad' | 'moon_tart'
  /* 4.0, raw */ | 'meat' | 'poultry' | 'egg' | 'milk' | 'honey' | 'truffle' | 'coconut' | 'mango' | 'starfruit' | 'frostberry' | 'pumpkin' | 'glowcap'
  /* cooked */ | 'steak' | 'roast_poultry' | 'omelette' | 'hunter_stew' | 'cheese' | 'honey_cake' | 'fruit_bowl' | 'gel_jelly' | 'truffle_roast' | 'glow_soup' | 'pumpkin_pie' | 'frost_sorbet' | 'crab_claws'
  /* 6.13 */ | CropId | DishId
  /* 5.1 */ | 'frostkale' | 'kale_soup' | 'porridge' | 'miners_pie' | 'fish_chowder' | 'berry_jam' | 'smoked_meat';
/** Caught with the rod. */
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
/** Armour comes in sets of four pieces; what each set is stands in armor.ts. */
export type SetId = 'leather' | 'copper' | 'fur' | 'bone' | 'iron' | 'shell' | 'obsidian' | 'spirit' | 'royal' | 'diamond' | 'dragon' | 'crystal';
export type SlotId = 'head' | 'chest' | 'legs' | 'feet';
export type ArmorId = `${'helm' | 'armor' | 'legs' | 'boots'}_${SetId}`;
export type Worn = Record<SlotId, ArmorId | null>;
export type ItemId = MaterialId | FoodId | BlockItemId | ArmorId | `core_${CoreId}` | `${WeaponClass}_${'stone' | 'copper' | 'iron' | 'obsidian' | 'diamond'}` | 'bucket' | 'bucket_water' | 'saddle_leather' | 'saddle_iron' | 'saddle_light' | 'shadowbane' | 'widow_cutlass' | 'heatstrike' | 'skyreach' | 'ashura' | 'dawnpiercer' | 'glider' | 'arrow' | 'rod' | 'whistle' | 'watering_can' | 'raft' | 'sailboat' | 'houseboat' | 'lightcart' | 'wagon_seat' | 'wagon_chest' | 'wagon_pen' | 'bottle_map' | 'map_keep' | 'map_galleon' | 'map_nest' | 'map_far' | 'map_door' | 'map_grave' | 'map_scrap' | 'dream_candle' | FishId | 'grilled_fish' | 'star_soup';
export interface ItemDef { id: ItemId; name: string; desc: string; kind: 'material' | 'food' | 'block' | 'armor' | 'core' | 'weapon' | 'gear'; stack: number; tier?: Tier; weapon?: WeaponClass; dmg?: number; heal?: number; def?: number; block?: number; prop?: string; core?: CoreId }
export interface Stack { id: ItemId; n: number; core?: CoreId | null }
export type Station = 'hand' | 'table' | 'forge' | 'campfire';
export interface Recipe { out: ItemId; n: number; cost: Partial<Record<ItemId, number>>; at: Station }
export interface Inventory { slots: (Stack | null)[]; sel: number; worn: Worn; /** the helmet is on but not shown */ bare?: boolean; /** before 4.8: one whole suit */ armor?: ArmorId | null } // 40 slots; 0-7 are the hotbar

/* ---------- places ---------- */
export type StructureKind = 'beacon' | 'village' | 'camp' | 'ruin' | 'keep' | 'nest' | 'galleon' | 'greattree' | 'cavemouth'
  /* 4.0 */ | 'hotspring' | 'oasis' | 'moonshrine' | 'jungletemple' | 'stilts' | 'observatory' | 'fairyring' | 'crystalspire' | 'caravan' | 'treehouse' | 'wreck' | 'giantbones' /* 5.0 */ | 'kingdom' | 'abyss' /* 6.0, only in Yesterday */ | 'evening' | 'evebeacon' | 'threshold';
/** x,y,z = the centre at floor level; r = radius of the footprint. */
export interface Structure { id: string; kind: StructureKind; name: string; x: number; y: number; z: number; r: number; biome: Biome; tier: number; spots: { type: string; x: number; y: number; z: number }[] }
/** Props the hero can use. */
export type UsePropType = 'beacon' | 'chest' | 'table' | 'forge' | 'campfire' | 'altar' | 'bed';

/* ---------- fighting ---------- */
export interface Hit { x: number; y: number; z: number; dirX: number; dirZ: number; reach: number; /** cos of half angle: 1 = needle, 0 = half circle, -1 = all round */ arc: number; dmg: number; kb: number; core?: CoreId | null; stun?: number }
export type EnemyId = 'slime' | 'shade' | 'skeleton' | 'spider' | 'bandit' | 'golem' | 'wisp' | 'orc' | 'scorpion' | 'frostling' | 'bat' | 'mimic' | 'husk' | 'seer' | 'bellback'
  /* 6.2 */ | 'undead' | 'undead_knight' | 'undead_giant';
export type BossId = 'warden' | 'widow' | 'dragon' | 'dark';

/* ---------- sound ---------- */
export type Sfx = `fx:${string}` /* bosses and weapons */ | `beast:${string}` /* one animal's own voice */ | `foe:${string}` /* one enemy's own voice */ | 'swing' | 'heavy' | 'hit' | 'crit' | 'hurt' | 'die' | 'chop' | 'fell' | 'mine' | 'break' | 'place' | 'pickup' | 'eat' | 'jump' | 'land' | 'dash' | 'splash' | 'step_grass' | 'step_stone' | 'step_sand' | 'step_snow' | 'step_wood' | 'open' | 'close' | 'click' | 'craft' | 'equip' | 'deny' | 'bow' | 'arrow' | 'fire' | 'ice' | 'zap' | 'soul' | 'chest' | 'talk' | 'lumi' | 'beacon_charge' | 'beacon_lit' | 'levelup' | 'quest' | 'boss_roar' | 'boss_slam' | 'boss_die' | 'thunder' | 'enemy_growl' | 'enemy_die' | 'sheep' | 'bird' | 'coin' | 'parry' | 'star' | 'power' | 'meteor' | 'cast' | 'bite' | 'reel' | 'gallop' | 'whistle' | 'horn';

/* ---------- the hero's looks (looks.ts owns the lists of allowed values) ---------- */
export interface Look {
  skin: string; hair: string; hairColor: string; eyes: string; eyeColor: string; /** freckles, blush, scar, beard... */ face: string;
  top: string; topColor: string; trimColor: string; legs: string; legsColor: string; shoes: string; shoesColor: string; /** scarf, cape, satchel... */ back: string; backColor: string; hat: string; hatColor: string;
}

/* ---------- worlds ---------- */
export type Mode = 'story' | 'creative';
/** One card on the title screen. */
export interface WorldInfo { id: string; name: string; mode: Mode; day: number; level: number; lit: number; place: string; /** ms since 1970 */ played: number; look: Look | null }
export type TitleChoice = { k: 'play'; id: string } | { k: 'new'; name: string; mode: Mode; look: Look; /** empty = random */ seed: string; /** creative only: a wide flat meadow */ flat: boolean } | { k: 'delete'; id: string } | /** write it into a file for the server */ { k: 'file'; id: string } | { k: 'join'; ticket: import('./party').Ticket };
/** What the building bar shows. Only while building (a block or tool in hand) or in creative. */
export type Brush = 'single' | 'paint' | 'line' | 'box' | 'pick';
export interface BuildState { creative: boolean; brush: Brush; flying: boolean; canUndo: boolean; canRedo: boolean; /** hint under the cursor: "Out of reach", "12 blocks"... */ note: string }

/* ---------- save ---------- */
export interface Chart { k: 'keep' | 'galleon' | 'nest' | 'far' | 'door' | 'grave'; x: number; z: number; r: number; id: string; name: string; note: string; icon: string }
export interface SaveState {
  /** 6.0: maps bought from the map seller and not walked out yet: what, middle and radius of the circle on the map, and the place itself */ charts?: Chart[];
  /** 6.12: tilled ground with nothing on it yet (x, height of what would grow there, z, last day it was wet), open holes water can run through, and water carried there in a bucket */ soil?: [number, number, number, number][]; ditch?: [number, number, number][]; pond?: [number, number, number][]; /** 6.12: this garden is from before there were hoes, so what already grew goes on as it always did */ oldcrops?: string[];
  /** 5.5 */ ship?: import('./ship').ShipSave; trains?: import('./rails').Train[]; /** the X of the map being followed */ treasure?: { x: number; z: number };
  /** 5.4 */ boats?: { k: 'raft' | 'sailboat'; x: number; z: number; yaw: number }[]; /** when each sapling was planted */ sprouts?: Record<string, number>;
  /** 5.3: bodies that still hold what was carried */ graves?: { k: string; x: number; y: number; z: number; left: number; worn: Worn; who?: string; look?: Look }[];
  v: 1; seed: number; time: number; day: number; hero: { x: number; y: number; z: number; hp: number }; inv: Inventory;
  lit: string[]; /** beacon structure ids that burn */ bosses: BossId[]; quest: number; flags: Record<string, number>;
  edits: [number, number, number, number][]; props: [string, number, number, number, number][]; gone: [number, number][]; opened: string[]; chests: Record<string, (Stack | null)[]>; seen: string[]; bonds: Record<string, number>;
  /** added in 2.0; missing in older saves, game.ts fills them in */ xp: number; stars: string[]; log: Record<string, number>; power: string;
  /** added in 3.0 */ mode: Mode; name: string; look: Look; flat?: boolean; /** planted things: kind, x, y, z, minutes grown */ crops: [string, number, number, number, number, /** day it was watered, -1 = not lately */ number?, /** 1 = fertilized */ number?][];
  /** added in 4.0. 1 = a world from before 4.0: new lands and places only start far from home */ gen: number; /** tamed animals: kind, variant, x, y, z, day of the last gift, name */ herd: [string, number, number, number, number, number, string, /** 6.14: 1 = saddled, 2 = has also been ridden in; + 10 x the number of its saddlebag */ number?][];
}

/* ---------- what the stars change about the hero ---------- */
/** Every number is already final: multiply or add it, never keep a copy. */
export interface Stats {
  /** x weapon damage */ dmg: number; /** + chance 0..1 */ crit: number; /** + critical multiplier */ critDmg: number; /** x attack speed */ haste: number; /** x walking speed */ speed: number;
  /** x stamina cost of a roll */ rollCost: number; /** x stamina recovery */ breath: number; /** share of damage ignored, on top of armour */ guard: number; /** half hearts healed per kill */ leech: number;
  /** pick-up radius */ magnet: number; /** x rare drop chance */ luck: number; /** x tree and rock damage */ gather: number; /** + radius of Lumi's safe bubble */ glow: number; /** x damage of Lumi's powers */ power: number; /** x light gained per hit */ charge: number; /** x arrow damage */ arrow: number;
}

/* ---------- the game object handed to every module ---------- */
export interface Line { who: string; text: string; portrait?: string; choices?: string[] }
export interface Offer { give: Partial<Record<ItemId, number>>; get: ItemId; n: number }
export interface Game {
  scene: THREE.Scene; world: World; view: PixelView; hero: Hero; lumi: Lumi; bits: Bits;
  /** the season now, and how much of each is in the air (sums to 1) */ season: SeasonId; seasons: Record<SeasonId, number>; /** what the sky is doing */ weather: WeatherId; /** 0..1 how strongly */ gale: number;
  t: number; time: number; day: number; night: number; /** 0..1 */ rain: number; underground: number; danger: number;
  save: SaveState; hp: number; maxHp: number; stamina: number; /** 0..1 */ paused: boolean; ended: boolean;
  stats: Stats; /** count something for the journal: 'kill:slime', 'fish:fish_koi', 'ride:m' */ log(key: string, n?: number): void; /** experience; may trigger a level up */ xp(n: number): void;
  held(): Stack | null; def(id: ItemId): ItemDef; count(id: ItemId): number; give(id: ItemId, n?: number, quiet?: boolean): void; take(id: ItemId, n: number): boolean;
  /** 0 = healed land, 1 = swallowed by the dark */ dark(x: number, z: number): number;
  hurtHero(dmg: number, fromX: number, fromZ: number, kb?: number): void; heal(n: number): void;
  /** Trees, rocks, digging, placing: called by HeroCombat when a swing lands without hitting an enemy. */ useOnWorld(): void;
  drop(x: number, y: number, z: number, id: ItemId, n?: number): void;
  say(text: string, secs?: number): void; sfx(n: Sfx, vol?: number, x?: number, z?: number): void; shake(amount: number): void; /** whole screen lights up, 0..1 */ flash(amount: number): void; /** true inside the Deep Dream: nothing there touches the real world */ dreaming: boolean; /** 0..1 while the Long Night lasts */ siege: number; hitStop(secs: number): void;
  emit(e: GameEvent): void; on(f: (e: GameEvent) => void): void;
  /** nothing runs out, nothing hurts, the hero can fly */ creative: boolean;
  ui: UIApi; enemies: EnemiesApi; sound: SoundApi; npcs: NpcsApi;
}
/** Kinds of weather. rain and storm also set g.rain; snowfall and blizzard only in cold places or winter. */
export type WeatherId = 'clear' | 'rain' | 'storm' | 'fog' | 'wind' | 'snowfall' | 'blizzard' | 'hail' | 'sandstorm' | 'heat' | 'petals' | 'spores' | 'ashfall' | 'aurora' | 'starshower' | 'rainbow';
export type GameEvent = { k: 'hunt'; id: string } | { k: 'tame'; id: string } | { k: 'season'; id: SeasonId } | { k: 'kill'; id: EnemyId | BossId; x: number; z: number; elite?: boolean; tier?: number } | { k: 'fish'; id: FishId } | { k: 'hit'; dmg: number } | { k: 'beacon'; s: Structure } | { k: 'craft'; id: ItemId } | { k: 'gain'; id: ItemId; n: number } | { k: 'boss'; id: BossId; state: 'start' | 'dead' } | { k: 'talk'; npc: string } | { k: 'place'; id: ItemId } | { k: 'day'; n: number };

export interface UIApi {
  /** true while a window, dialogue or the title is open: the game pauses and ignores input */ open: boolean;
  update(dt: number): void; refresh(): void; closeAll(): void;
  bag(): void; craft(at: Station): void; map(): void; chest(id: string, title?: string): void; bodies: () => { x: number; z: number }[]; boats: () => { x: number; z: number; icon?: string }[]; /** 6.0: places with a mark on the rim of the little map, however far */ ways: () => { x: number; z: number; icon: string }[]; trade(who: string, offers: Offer[]): void; socket(): void; pauseMenu(): void;
  talk(lines: Line[]): Promise<number>; /** index of the last choice */
  toast(text: string, icon?: ItemId): void; banner(title: string, sub?: string): void; say(text: string, secs?: number): void; quest(title: string | null, text?: string, target?: { x: number; z: number } | null, tips?: { text: string; ok: boolean }[], quiet?: boolean): void;
  bossBar(name: string | null, frac?: number): void;
  /** open a window of your own; same frame, keys and focus rules as the built-in ones */ window(kind: string, title: string, cls: string, keys: string[], ...body: (Node | string)[]): { el: HTMLElement; refresh?: () => void; close?: () => void };
  dreamAt: string | null; icon(id: string, scale?: number): HTMLElement;
  /** a small celebration in the corner */ deed(name: string, icon: string, pay: [ItemId, number]): void;
  /** a second marker on the minimap and an arrow at the screen edge */ ping(at: { x: number; z: number; label: string; icon?: string } | null): void;
  /** Lumi's meter, the level bar and the free star points */ meter(power: { icon: string; frac: number; cost: string } | null, level: number, xp: number, points: number): void;
  /** choose one of several cards; resolves with its index */ choose(title: string, sub: string, cards: { icon: string; name: string; text: string; tone?: string }[], out?: string): Promise<number>; prompt(text: string | null): void; hurt(): void;
  /** the title screen: world cards, the new-world form (which opens the character editor) and settings. Called again after a delete. */ title(worlds: WorldInfo[]): Promise<TitleChoice>;
  /** creative: every item by category, with search; also a palette of weather, time and creatures */ catalog(): void;
  /** the building bar next to the hotbar; null hides it */ build(s: BuildState | null): void;
  /** hides the whole HUD and shows only a shutter and a close button */ photo(on: boolean): void;
  fade(to: 0 | 1, secs: number, color?: string): Promise<void>; /** the film before a new story */ prologue(lumi: THREE.Vector3, yaw: number): Promise<void>; cards(lines: string[]): Promise<void>; /** cinematic text on black */
}
export interface EnemiesApi { /** nobody comes */ quiet: boolean; update(dt: number): void; /** returns how many were hit */ strike(h: Hit): number; spawn(id: EnemyId, x: number, z: number, y?: number): void; startBoss(id: BossId, x: number, y: number, z: number): void; boss: { id: BossId; hp: number; max: number; x: number; y: number; z: number } | null; nearest(x: number, z: number, r: number): { x: number; y: number; z: number } | null; /** like nearest, but a locked foe comes first */ aimAt(x: number, z: number, r: number): { x: number; y: number; z: number } | null; clear(): void; count: number }
/** One long recording that a film keeps time by. */
export interface Reel { /** may it be heard yet? browsers wait for the first touch */ readonly awake: boolean; play(from: number): void; pause(): void; /** seconds into it, or null while it does not run */ time(): number | null; stop(secs: number): void }
export interface SoundApi { resume(): void; /** null: music is off, or there is no such recording */ reel(name: string): Promise<Reel | null>; /** no piece of music for so long */ hush(secs: number): void; sfx(n: Sfx, vol?: number, pan?: number, far?: number): void; update(dt: number, s: { night: number; dark: number; biome: Biome; danger: number; boss: boolean; underground: number; rain: number; title: boolean; dream?: boolean; siege?: boolean; /** 4.0: colours the music and brings its own sounds */ season?: SeasonId; weather?: WeatherId; gale?: number }): void; sleep(on: boolean): void; music: number; effects: number }
export interface NpcInfo { id: string; name: string; x: number; y: number; z: number }
export interface NpcsApi { update(dt: number): void; nearest(x: number, z: number, r: number): NpcInfo | null; talk(id: string): Promise<void>; /** heads for the map */ list(): NpcInfo[] }
