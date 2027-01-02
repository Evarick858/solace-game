// World data: terrain, caves, block storage, props, player edits. Buildings come from structures.ts. No rendering in here.
import { WILD_IN } from './crops';
import type { CropId } from './crops';
import type { ItemId, Structure } from './api';
import { Planner, Site } from './structures';
import { growElder, sunk, type Elder } from './elder';
import { Evening } from './evening';

export const CS = 16; // chunk size
export const H = 48; // world height
export const SEA = 12; // cells whose ground is below this are under water
export const WATER_Y = SEA - 0.22;

export const B = {
  air: 0, grass: 1, dirt: 2, stone: 3, sand: 4, snow: 5, forest: 6, plank: 7, copper: 8, iron: 9, bedrock: 10,
  coal: 11, obsidian: 12, diamond: 13, stone_brick: 14, mossy_brick: 15, thatch: 16, glass: 17, log: 18, leaves: 19, path: 20, farmland: 21,
  dark_brick: 22, basalt: 23, lava: 24, roof_red: 25, roof_blue: 26, wool: 27, gold: 28,
  // 3.0: the lantern-keepers' own materials
  petal_grass: 29, plaster_cream: 30, plaster_rose: 31, plaster_sage: 32, plaster_sky: 33, roof_teal: 34, roof_plum: 35, roof_amber: 36, slate: 37, marble: 38, paver: 39, timber: 40, hedge: 41, amber_lamp: 42, stained_glass: 43,
  // 4.0
  lush_turf: 44, mud: 45, gold_turf: 46, myco_turf: 47, prism_rock: 48, ash_sand: 49, ice: 50, bamboo_wall: 51, crystal_block: 52, shroom_block: 53, shroom_stem: 54, palm_log: 55,
  // 4.2: the Hollow Keep
  gloom_stone: 56, gloom_floor: 57, rust_iron: 58, old_bone: 59, blood_cloth: 60, ember_vein: 61,
  // 5.1
  wet_soil: 62,
  // 5.4
  elder_wood: 63, rope_bridge: 64,
  // 6.2: The Unburied
  grave_turf: 65, grave_soil: 66,
} as const;
/** What a broken block gives. Bedrock is missing on purpose: it never breaks. */
export const BLOCK_DROP: Record<number, ItemId> = {
  [B.grass]: 'soil', [B.dirt]: 'soil', [B.forest]: 'soil', [B.path]: 'soil', [B.farmland]: 'soil', [B.wet_soil]: 'soil', [B.sand]: 'sand', [B.snow]: 'snow', [B.stone]: 'stone', [B.basalt]: 'stone', [B.lava]: 'coal',
  [B.plank]: 'plank', [B.log]: 'wood', [B.leaves]: 'fiber', [B.copper]: 'copper', [B.iron]: 'iron', [B.coal]: 'coal', [B.obsidian]: 'obsidian', [B.diamond]: 'diamond',
  [B.stone_brick]: 'stone_brick', [B.mossy_brick]: 'stone_brick', [B.dark_brick]: 'stone_brick', [B.thatch]: 'thatch', [B.glass]: 'glass', [B.roof_red]: 'roof_red', [B.roof_blue]: 'roof_blue', [B.wool]: 'wool', [B.gold]: 'coin',
  [B.petal_grass]: 'soil', [B.plaster_cream]: 'plaster_cream', [B.plaster_rose]: 'plaster_rose', [B.plaster_sage]: 'plaster_sage', [B.plaster_sky]: 'plaster_sky', [B.roof_teal]: 'roof_teal', [B.roof_plum]: 'roof_plum', [B.roof_amber]: 'roof_amber',
  [B.slate]: 'slate', [B.marble]: 'marble', [B.paver]: 'paver', [B.timber]: 'timber', [B.hedge]: 'hedge', [B.amber_lamp]: 'amber_lamp', [B.stained_glass]: 'stained_glass',
  [B.grave_turf]: 'soil', [B.grave_soil]: 'soil',
  [B.lush_turf]: 'soil', [B.mud]: 'mud', [B.gold_turf]: 'soil', [B.myco_turf]: 'soil', [B.prism_rock]: 'stone', [B.ash_sand]: 'ash_sand', [B.ice]: 'ice', [B.bamboo_wall]: 'bamboo_wall', [B.crystal_block]: 'crystal_block', [B.shroom_block]: 'shroom_block', [B.shroom_stem]: 'shroom_stem', [B.palm_log]: 'wood',
  [B.gloom_stone]: 'stone_brick', [B.gloom_floor]: 'stone_brick', [B.rust_iron]: 'iron', [B.old_bone]: 'bone', [B.blood_cloth]: 'wool', [B.ember_vein]: 'coal', [B.elder_wood]: 'elder_wood', [B.rope_bridge]: 'rope_bridge',
};
/** Hits needed with a copper pick. */
export const BLOCK_HARD: Record<number, number> = {
  [B.grass]: 1, [B.dirt]: 1, [B.forest]: 1, [B.path]: 1, [B.farmland]: 1, [B.wet_soil]: 1, [B.sand]: 1, [B.snow]: 1, [B.leaves]: 1, [B.thatch]: 1, [B.glass]: 1, [B.wool]: 1,
  [B.plank]: 2, [B.log]: 2, [B.roof_red]: 2, [B.roof_blue]: 2, [B.stone]: 2, [B.coal]: 2, [B.copper]: 3, [B.iron]: 3, [B.stone_brick]: 3, [B.mossy_brick]: 3, [B.basalt]: 3, [B.gold]: 3, [B.dark_brick]: 4, [B.lava]: 4, [B.diamond]: 5, [B.obsidian]: 6,
  [B.petal_grass]: 1, [B.hedge]: 1, [B.amber_lamp]: 1, [B.stained_glass]: 1, [B.plaster_cream]: 2, [B.plaster_rose]: 2, [B.plaster_sage]: 2, [B.plaster_sky]: 2, [B.roof_teal]: 2, [B.roof_plum]: 2, [B.roof_amber]: 2, [B.timber]: 2, [B.paver]: 2, [B.slate]: 3, [B.marble]: 3,
  [B.grave_turf]: 1, [B.grave_soil]: 1,
  [B.lush_turf]: 1, [B.mud]: 1, [B.gold_turf]: 1, [B.myco_turf]: 1, [B.prism_rock]: 3, [B.ash_sand]: 1, [B.ice]: 1, [B.bamboo_wall]: 1, [B.crystal_block]: 3, [B.shroom_block]: 1, [B.shroom_stem]: 1, [B.palm_log]: 2,
  [B.gloom_stone]: 4, [B.gloom_floor]: 3, [B.rust_iron]: 4, [B.old_bone]: 2, [B.blood_cloth]: 1, [B.ember_vein]: 4, [B.elder_wood]: 2, [B.rope_bridge]: 1,
};
/** Minimum pick tier; 0 = anything will do. */
export const BLOCK_TIER: Record<number, number> = {
  [B.grass]: 0, [B.dirt]: 0, [B.forest]: 0, [B.path]: 0, [B.farmland]: 0, [B.wet_soil]: 0, [B.sand]: 0, [B.snow]: 0, [B.leaves]: 0, [B.thatch]: 0, [B.glass]: 0, [B.wool]: 0, [B.plank]: 0, [B.log]: 0, [B.roof_red]: 0, [B.roof_blue]: 0,
  [B.stone]: 1, [B.coal]: 1, [B.copper]: 1, [B.iron]: 1, [B.stone_brick]: 1, [B.mossy_brick]: 1, [B.basalt]: 1, [B.gold]: 1, [B.dark_brick]: 2, [B.lava]: 2, [B.obsidian]: 3, [B.diamond]: 3, [B.bedrock]: 99,
  [B.petal_grass]: 0, [B.hedge]: 0, [B.amber_lamp]: 0, [B.stained_glass]: 0, [B.plaster_cream]: 0, [B.plaster_rose]: 0, [B.plaster_sage]: 0, [B.plaster_sky]: 0, [B.roof_teal]: 0, [B.roof_plum]: 0, [B.roof_amber]: 0, [B.timber]: 0, [B.paver]: 0, [B.slate]: 1, [B.marble]: 1,
  [B.grave_turf]: 0, [B.grave_soil]: 0,
  [B.lush_turf]: 0, [B.mud]: 0, [B.gold_turf]: 0, [B.myco_turf]: 0, [B.prism_rock]: 1, [B.ash_sand]: 0, [B.ice]: 0, [B.bamboo_wall]: 0, [B.crystal_block]: 1, [B.shroom_block]: 0, [B.shroom_stem]: 0, [B.palm_log]: 0,
  [B.gloom_stone]: 2, [B.gloom_floor]: 1, [B.rust_iron]: 2, [B.old_bone]: 0, [B.blood_cloth]: 0, [B.ember_vein]: 2, [B.elder_wood]: 0, [B.rope_bridge]: 0,
};

export type Biome = 'meadow' | 'forest' | 'desert' | 'snow' | 'blossom'
  /* 4.0 */ | 'jungle' | 'marsh' | 'savanna' | 'glowwood' | 'crystal' | 'ash'
  /* 6.2: one place only, see World.grave */ | 'grave';
export const BIOME_NAME: Record<Biome, string> = { meadow: 'Silent Meadow', forest: 'Hushing Woods', desert: 'Amber Dunes', snow: 'Frostfell', blossom: 'Blossom Vale', jungle: 'The Tanglewild', marsh: 'Candle Fen', savanna: 'Lion\'s Gold', glowwood: 'Underlight Grove', crystal: 'The Shardlands', ash: 'Cinder Reach', grave: 'The Unburied' };
export type PropType = 'oak' | 'pine' | 'snowpine' | 'cactus' | 'rock' | 'bush' | 'tuft' | 'flower' | 'drygrass'
  | 'beacon' | 'chest' | 'table' | 'forge' | 'campfire' | 'torch' | 'lantern' | 'fence' | 'altar' | 'bed' | 'sign' | 'crystal' | 'mushroom' | 'glowshroom' | 'deadtree' | 'bones' | 'crate' | 'barrel' | 'reeds' | 'tallgrass' | 'wheat'
  | 'birch' | 'autumn' | 'boulder' | 'lily'
  // 3.0: Blossom Vale
  | 'blossom' | 'willow' | 'lanternflower' | 'pool'
  // 3.0: things people make, and can place
  | 'chair' | 'stool' | 'roundtable' | 'shelf' | 'rug' | 'flowerpot' | 'planter' | 'banner' | 'lamppost' | 'stringpost' | 'bench' | 'easel' | 'statue' | 'haystack' | 'potrack' | 'windchime'
  // 3.0: the garden
  | 'sprout' | `${'stalk' | 'ripe' | 'wild'}_${CropId}`
  // 5.1: the homestead
  | 'gate' | 'gate_open' | 'nestbox' | 'stove' | 'stove_lit' | 'larder'
  // 4.0: things people make
  | 'beehive' | 'trough' | 'hide_rug' | 'crystal_lamp' | 'silk_net' | 'skull_post'
  // 4.0: trees of the new lands, then small plants and odd stones (models in plants.ts)
  | 'palm' | 'junglegiant' | 'mangotree' | 'bamboo' | 'banyan' | 'thorntree' | 'bottletree' | 'mangrove' | 'candletree' | 'gianthood' | 'tallcap' | 'squatcap' | 'podtree' | 'moontree' | 'crystaltree' | 'glasswillow' | 'chartree' | 'honeytree'
  | 'emberbloom' | 'fern' | 'bigleaf' | 'orchid' | 'cattail' | 'candlelily' | 'reedfire' | 'goldgrass' | 'aloe' | 'thistle' | 'glowpatch' | 'puffball' | 'singbell' | 'shards' | 'frostbush' | 'pumpkinvine' | 'trufflemound' | 'emberfern' | 'ashbones' | 'geode' | 'tarbubble' | 'antspire' | 'bogstump' | 'cinderrock'
  // 5.4: the sea, the elders, and ways up
  | 'well' | 'fountain' | 'handcart' | 'woodpile' | 'laundry' | 'rosearch' | 'scarecrow' | 'birdhouse' | 'letterbox' | 'picnic' | 'topiary' | 'flowerbox' // 5.6: villages, and yours
  | 'lonedoor' | 'evelamp' | 'yesterbloom' // 6.0
  | 'gravestone' | 'crypt' | 'bonewood' | 'spiderlily' | 'gravecandle' | 'opengrave' | 'gravelamp' // 6.2: The Unburied
  | 'helm' | 'mainmast' | 'rail' | 'rail_bend' | 'rail_slope' | 'pulley' | 'sealamp'
  | 'canopy' | 'parasol' | 'kelp' | 'coral' | 'ladder' | 'rope_ladder' | 'sapling' | 'elder_sapling'
  // 3.0: the lantern-keepers' villages
  | 'lanterntree' | 'finial' | 'windsail' | 'awning' | 'oven' | 'niche';
export interface Prop { type: PropType; x: number; y: number; z: number; rot: number; tint: number; hp: number; shake: number; /** string-lantern posts: the way to the tops of other posts */ links?: [number, number, number][] }
/** what a wild crop may push aside, and what it grows in */ const SOFT_GREEN = new Set<PropType>(['tuft', 'tallgrass', 'drygrass', 'fern']), SOILS = new Set<number>([B.grass, B.forest, B.petal_grass, B.sand, B.snow, B.dirt, B.lush_turf, B.mud, B.gold_turf, B.myco_turf, B.prism_rock, B.ash_sand, B.basalt, B.grave_turf, B.grave_soil]);
export const SOLID_PROP: Partial<Record<PropType, number>> = {
  gravestone: 0.34, crypt: 1.25, bonewood: 0.3, gravelamp: 0.16,
  oak: 0.32, pine: 0.3, snowpine: 0.3, cactus: 0.32, rock: 0.42, birch: 0.26, autumn: 0.32, deadtree: 0.26, boulder: 0.75, beacon: 0.85, chest: 0.42, table: 0.46, forge: 0.5, campfire: 0.36, fence: 0.4, altar: 0.5, bed: 0.46, sign: 0.14, crystal: 0.34, crate: 0.42, barrel: 0.36,
  blossom: 0.34, willow: 0.36, chair: 0.28, stool: 0.24, roundtable: 0.46, shelf: 0.44, flowerpot: 0.24, planter: 0.42, banner: 0.14, lamppost: 0.16, stringpost: 0.15, bench: 0.42, easel: 0.3, statue: 0.4, haystack: 0.46, potrack: 0.4, windchime: 0.14, lanterntree: 0.62, windsail: 0.3, oven: 0.5,
  palm: 0.26, junglegiant: 0.72, mangotree: 0.34, bamboo: 0.42, banyan: 0.62, thorntree: 0.3, bottletree: 0.56, mangrove: 0.5, candletree: 0.36, gianthood: 0.4, tallcap: 0.24, squatcap: 0.4, podtree: 0.32, moontree: 0.34, crystaltree: 0.36, glasswillow: 0.32, chartree: 0.32, honeytree: 0.32, shards: 0.36, frostbush: 0.36, geode: 0.46, antspire: 0.42, bogstump: 0.4, ashbones: 0.44, pumpkinvine: 0.32, cinderrock: 0.6,
  well: 0.5, fountain: 0.9, handcart: 0.46, woodpile: 0.46, scarecrow: 0.2, birdhouse: 0.16, letterbox: 0.16, picnic: 0.5, topiary: 0.34, flowerbox: 0.3,
  evelamp: 0.26, helm: 0.3, mainmast: 0.26, pulley: 0.24, sealamp: 0.42, parasol: 0.3, gate: 0.46, nestbox: 0.4, stove: 0.44, stove_lit: 0.44, larder: 0.46, beehive: 0.38, trough: 0.46, crystal_lamp: 0.24, silk_net: 0.2, skull_post: 0.16,
};
export const PROP_HP: Partial<Record<PropType, number>> = {
  gravestone: 2, crypt: 9, bonewood: 3, spiderlily: 1, gravecandle: 1, opengrave: 2, gravelamp: 3,
  palm: 3, junglegiant: 7, mangotree: 3, bamboo: 2, banyan: 6, thorntree: 3, bottletree: 5, mangrove: 3, candletree: 3, gianthood: 3, tallcap: 2, squatcap: 2, podtree: 3, moontree: 4, crystaltree: 4, glasswillow: 3, chartree: 3, honeytree: 3, shards: 2, frostbush: 1, geode: 4, antspire: 3, bogstump: 2, ashbones: 2, pumpkinvine: 1, cinderrock: 5,
  well: 4, fountain: 4, handcart: 2, woodpile: 2, laundry: 2, rosearch: 2, scarecrow: 2, birdhouse: 2, letterbox: 2, picnic: 2, topiary: 2, flowerbox: 2,
  lonedoor: 3, evelamp: 3, yesterbloom: 1, helm: 9, mainmast: 9, rail: 1, rail_bend: 1, rail_slope: 1, pulley: 2, sealamp: 3, canopy: 2, parasol: 3, kelp: 1, coral: 1, ladder: 1, rope_ladder: 1, sapling: 1, elder_sapling: 1, gate: 2, gate_open: 2, nestbox: 2, stove: 3, stove_lit: 3, larder: 3, beehive: 2, trough: 2, hide_rug: 1, crystal_lamp: 2, silk_net: 1, skull_post: 2, ripe_pumpkin: 1, oak: 3, pine: 3, snowpine: 3, birch: 3, autumn: 3, cactus: 2, deadtree: 2, rock: 3, boulder: 5, crystal: 3, beacon: 999, altar: 999, chest: 3, table: 3, forge: 4, campfire: 2, bed: 3, fence: 2, crate: 2, barrel: 2, sign: 2,
  ripe_moonmelon: 1, blossom: 3, willow: 3, chair: 2, stool: 2, roundtable: 3, shelf: 3, rug: 1, flowerpot: 1, planter: 2, banner: 2, lamppost: 2, stringpost: 2, bench: 2, easel: 2, statue: 4, haystack: 2, potrack: 2, windchime: 2, lanterntree: 999, finial: 999, windsail: 999, awning: 999, oven: 999, niche: 999 };
/** Props that shine, for the light map: radius, height of the flame. */
export const PROP_LIGHT: Partial<Record<PropType, [number, number]>> = {
  gravecandle: [3.4, 0.4], gravelamp: [6.5, 1.8], crypt: [3.2, 1],
  lonedoor: [7, 1.2], evelamp: [14, 1.5], yesterbloom: [2.6, 0.5], sealamp: [11, 2.5], stove_lit: [8.5, 0.7], candletree: [4.8, 2.2], candlelily: [3, 0.4], reedfire: [3, 1.2], gianthood: [4.5, 2], tallcap: [3.4, 1.4], glowpatch: [2.2, 0.3], podtree: [5, 1.8], moontree: [4.5, 1.9], singbell: [2.2, 0.7], crystaltree: [3.2, 1.8], glasswillow: [2.6, 1.4], shards: [2, 0.4], geode: [1.8, 0.4], chartree: [2.6, 1], emberbloom: [3.2, 0.9], emberfern: [1.8, 0.4], crystal_lamp: [7.5, 1.1], ripe_frostberry: [1.8, 0.4], torch: [5.5, 0.8], lantern: [7, 1], campfire: [7, 0.5], forge: [4, 0.6], crystal: [3.5, 0.6], glowshroom: [2.6, 0.4], lamppost: [8, 2.1], stringpost: [6, 2.1], lanternflower: [2.8, 0.6], ripe_moonmelon: [2.6, 0.3], ripe_emberpepper: [1.8, 0.4], lanterntree: [10, 2.6], oven: [4, 0.6], niche: [4.5, 0.6] };
const NEW_LAND = new Set<Biome>(['jungle', 'marsh', 'savanna', 'glowwood', 'crystal', 'ash', 'grave']);
/** Props that survive the ground being dug away under them. */
const KEEP = new Set<PropType>(['lonedoor', 'beacon', 'altar', 'chest', 'finial', 'windsail', 'awning', 'canopy']);

export interface Chunk { cx: number; cz: number; blocks: Uint8Array; ground: Uint8Array; props: Prop[]; dirty: boolean; propsDirty: boolean }

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function hash(x: number, z: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// 256 gradient directions, so noise needs no sin/cos
const GX = new Float64Array(256), GZ = new Float64Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 128 * Math.PI); GZ[i] = Math.sin(i / 128 * Math.PI); }

/** The middle of region 0,0: always gentle, dry meadow, so every seed starts well. */
export const HOME = 42; /** in a gen 1 world nothing new appears closer to home than this */ export const NEW_FAR = 300;
const RINGS = [600, 1500, 2500, 3500];
export interface Door { x: number; y: number; z: number; rot: number }
/** Centre of the Deep Dream, far outside anything a person could walk to. */
export const DREAM = { x: 9000, z: 9000 };
export const inDream = (x: number, z: number) => Math.abs(x - DREAM.x) < 200 && Math.abs(z - DREAM.z) < 200;
/** Where abyss.ts stands, in the opposite corner: nothing but that one building. */
export const PIT = { x: -9000, z: -9000 };
export const inAbyss = (x: number, z: number) => Math.abs(x - PIT.x) < 200 && Math.abs(z - PIT.z) < 200;
/** 6.0: Yesterday, the world on the evening before the beacons went out. Four steps out here are one step in there; its middle answers to HOME. */
export const EVE = { x: 9000, z: -9000 }, EVE_R = 1200, EVE_K = 4;
export const inEve = (x: number, z: number) => Math.abs(x - EVE.x) < EVE_R && Math.abs(z - EVE.z) < EVE_R;
/** The same spot in Yesterday, and back. */
export const toEve = (x: number, z: number): [number, number] => [EVE.x + clamp((x - HOME) / EVE_K, 40 - EVE_R, EVE_R - 40), EVE.z + clamp((z - HOME) / EVE_K, 40 - EVE_R, EVE_R - 40)];
export const fromEve = (x: number, z: number): [number, number] => [HOME + (x - EVE.x) * EVE_K, HOME + (z - EVE.z) * EVE_K];
type Edit = [number, number, number, number]; type Added = [string, number, number, number, number];

/** One change of the world: a block, a thing put down (type, place, turn), a thing taken away (1 = somebody had put it there, 0 = it grew there). */
export type WorldOp = ['e', number, number, number, number] | ['a', string, number, number, number, number] | ['r', string, number, number, number, 0 | 1];
/** what a fence holds hands with */ export const FENCY = new Set<string>(['fence', 'gate', 'gate_open']);
/** east, west, south, north, then the corners */ export const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;
export class World {
  chunks = new Map<string, Chunk>();
  /** Player changes since the seed: everything a save file needs. */
  edits = new Map<string, Edit>(); addedProps: Added[] = []; /** "x,z" of natural props that are gone */ goneProps = new Set<string>();
  private editsBy = new Map<string, Edit[]>(); private last: Chunk | null = null; private spawn: [number, number, number] | null = null;
  /** creative: one wide meadow, no hills, caves or buildings */ flat = false; /** 1 = made before 4.0: new lands and places keep far away from what the player already knows (see NEW_FAR) */ gen = 2;
  readonly plan: Planner; /** what stands in Yesterday */ readonly eve: Evening;
  constructor(public seed: number) { this.plan = new Planner(this); this.eve = new Evening(this); }

  /** Lands are twice as long and twice as wide from 4.4 on (gen 4): climate and the slow swell of the ground are read at half pace. */
  private get k() { return this.gen < 4 ? 1 : 0.5; }

  /** From 4.7 on (gen 5) a land covers about eight times the ground: only the climate is read slower, hills, rivers and places keep the pace of gen 4. */
  private get kb() { return this.gen < 5 ? this.k : this.gen < 6 ? 0.14 : 0.098; }
  /** From 5.0 on (gen 6) lands cover twice the ground again: every distance that belongs to them grows by this. */
  private get w6() { return this.gen < 6 ? 1 : 1.43; }
  /** Slow climate alone draws long, smooth borders; gen 5 bends them. Shared by everything that asks for the land at a spot. */
  private bx = 0; private bz = 0;
  private bend(x: number, z: number) { if (this.gen < 5) { this.bx = x; this.bz = z; } else { this.bx = x + this.noise(x * 0.016, z * 0.016, 21) * 38 + this.noise(x * 0.055, z * 0.055, 23) * 9; this.bz = z + this.noise(x * 0.016, z * 0.016, 22) * 38 + this.noise(x * 0.055, z * 0.055, 24) * 9; } }
  /** gen 5: distance from home as the lands see it. Wobbles, so the home meadow has bays and tongues instead of a round edge. */
  private away(x: number, z: number) { return Math.hypot(this.bx - HOME, this.bz - HOME) / (1 + this.noise(x * 0.0055, z * 0.0055, 26) * 0.6) / this.w6; }
  /** gen 5: how much of a marsh lies here, 0..1. The ground sinks with it. */
  private bog(x: number, z: number) { const k = this.kb, f = this.noise(x * k * 0.0058, z * k * 0.0058, 4); return f > -0.07 ? 0 : smooth(-0.07, -0.1, f) * smooth(0.0, -0.04, this.noise(x * k * 0.009, z * k * 0.009, 25)); }

  noise(x: number, z: number, s: number): number { // gradient noise, about -0.7..0.7
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, sd = this.seed + s;
    const a = (hash(xi, zi, sd) * 256) | 0, b = (hash(xi + 1, zi, sd) * 256) | 0, c = (hash(xi, zi + 1, sd) * 256) | 0, d = (hash(xi + 1, zi + 1, sd) * 256) | 0;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const n0 = GX[a] * xf + GZ[a] * zf, n1 = GX[b] * (xf - 1) + GZ[b] * zf, n2 = GX[c] * xf + GZ[c] * (zf - 1), n3 = GX[d] * (xf - 1) + GZ[d] * (zf - 1);
    const p = n0 + (n1 - n0) * u, q = n2 + (n3 - n2) * u;
    return p + (q - p) * v;
  }
  /** 1 around the starting place, fading to 0 further out */
  private home(x: number, z: number) { const d = Math.hypot(x - HOME, z - HOME); return d > 78 ? 0 : smooth(78, 44, d); }

  /** The five lands of 3.0, exactly as they always were. Buildings choose their ground by this, so nothing old ever moves. */
  baseBiome(x: number, z: number): Biome {
    if (this.flat) return 'meadow';
    const k = this.kb, wide = this.gen > 4, jitter = (hash(x, z, 77) - 0.5) * (wide ? 0.008 : 0.018), far = wide ? (this.bend(x, z), this.away(x, z)) : 0, o = wide ? (far > 235 ? 0 : smooth(235, 130, far)) : this.home(x, z), om = wide ? (far > 150 ? 0 : smooth(150, 70, far)) : o; if (!wide) this.bend(x, z); const X = this.bx, Z = this.bz;
    const t = lerp(this.noise(X * k * 0.0062, Z * k * 0.0062, 1), 0, o) + jitter, m = lerp(this.noise(X * k * 0.0085, Z * k * 0.0085, 2), -0.12, om) + jitter;
    if (t < -0.17) return 'snow'; if (t > 0.2) return 'desert';
    if (o <= 0 && this.noise(X * k * 0.0078, Z * k * 0.0078, 3) + jitter > 0.17) return 'blossom'; // carved out of meadow and forest, never near home
    return m > 0.02 ? 'forest' : 'meadow';
  }
  /** Is this far enough out for things that came with 4.0? */
  fresh(x: number, z: number) { return !this.flat && (x - HOME) ** 2 + (z - HOME) ** 2 > (this.gen === 1 ? NEW_FAR : 80) ** 2; }
  private hearts: [number, number, number, Biome][] | null = null; private heartGen = 0;
  /** One generous patch of every new land at a fair distance on every seed: x, z, radius, land. The rest grows wherever the climate suits it. */
  newLands(): [number, number, number, Biome][] {
    if (this.hearts && this.heartGen === this.gen) return this.hearts; const out: [number, number, number, Biome][] = [], far = this.gen === 1 ? NEW_FAR + 90 : this.gen < 4 ? 170   : this.gen < 5 ? 290 : 560 * this.w6, wide = this.gen < 4 ? 110 : this.gen < 5 ? 190 : 340 * this.w6, k = this.gen < 5 ? this.k : 0.25 / this.w6, c5 = this.kb; this.heartGen = this.gen;
    for (const [i, b] of ([...['jungle', 'glowwood', 'savanna', 'marsh', 'crystal', 'ash'], ...(this.gen > 11 ? ['snow', 'desert', 'blossom'] : [])] as Biome[]).entries()) {
      let best: [number, number, number] = [0, 0, 1e9];
      for (let n = 0; n < (this.gen < 5 ? 90 : 160); n++) {
        const a = hash(n, i, this.seed + 851) * 6.2832, d = (i > 5 ? 1500 : far) + hash(n, i, this.seed + 852) * (i > 5 ? 700 : wide), x = Math.round(HOME + Math.cos(a) * d), z = Math.round(HOME + Math.sin(a) * d); let c = 0;
        for (const o of out) c += Math.max(0, 155 / k - Math.hypot(o[0] - x, o[1] - z)) * (this.gen < 5 ? 0.03 * k : 0.04);
        for (const [p, q, w] of [[0, 0, 2], [34, 0, 1], [-34, 0, 1], [0, 34, 1], [0, -34, 1]]) {
          const X = x + p / k, Z = z + q / k, t = this.noise(X * c5 * 0.0062, Z * c5 * 0.0062, 1), m = this.noise(X * c5 * 0.0085, Z * c5 * 0.0085, 2), h = this.genHeight(X, Z) - SEA;
          c += w * (b === 'jungle' ? Math.max(0, 0.14 - t) * 6 + Math.max(0, 0.08 - m) * 4 + (h < 1 ? 0.7 : 0) : b === 'savanna' ? Math.abs(t - 0.17) * 6 + Math.max(0, m) * 3 + (h < 1 ? 1 : h > 9 ? 0.6 : 0) : b === 'marsh' ? Math.abs(h) * 0.35 + Math.max(0, Math.abs(t) - 0.12) * 5 + Math.max(0, -m) * 2 : b === 'glowwood' ? Math.max(0, 0.08 - m) * 7 + Math.max(0, Math.abs(t) - 0.12) * 7 + (h < 1 ? 1 : h > 10 ? 0.5 : 0) : b === 'crystal' ? Math.max(0, t + 0.14) * 7 + (h < 1 ? 1 : 0) - Math.min(h, 14) * 0.03 : b === 'snow' ? Math.max(0, t + 0.19) * 7 + (h < 1 ? 1 : 0) : b === 'blossom' ? Math.abs(t) * 5 + (h < 1 ? 1 : 0) : b === 'desert' ? Math.max(0, 0.22 - t) * 7 + (h < 1 ? 1 : h > 9 ? 0.5 : 0) : Math.max(0, 0.22 - t) * 7 + (h < 1 ? 1 : 0) - Math.min(h, 14) * 0.03) + this.sea(X, Z) * 2 * w;
        }
        if (c < best[2]) best = [x, z, c];
      }
      out.push([best[0], best[1], (58 + hash(i, 5, this.seed + 853) * 16) / k, b]);
    }
    return (this.hearts = out);
  }

  /** 6.2: where the dead get up. One land to a world: middle and radius. game.ts keeps it in the save (flags graveX, graveZ, graveR), so it never moves. */ grave: [number, number, number] | null = null;
  /** Looks for a good place for it: open country, dry and fairly level, far from towns, lords and the sea. taken() says how much of a spot the player already knows (0 nothing, 1 a little, 99 somebody lives there). */
  findGrave(taken: (x: number, z: number, r: number) => number = () => 0): [number, number, number] | null {
    if (this.flat) return null; const big = this.gen > 5, R = big ? 235 : this.gen > 4 ? 170 : 105, near = this.gen === 1 ? NEW_FAR + 150 : big ? 640 : this.gen > 4 ? 480 : 300; let pool: [number, number, number][] = [];
    for (let n = 0; n < 420; n++) {
      const a = hash(n, 41, this.seed + 980) * 6.2832, d = near + hash(n, 42, this.seed + 980) * (n < 300 ? 260 : 900), x = Math.round(HOME + Math.cos(a) * d), z = Math.round(HOME + Math.sin(a) * d); let c = (d - near) * 0.004, lo = 99, hi = 0;
      for (let k = 0; k < 19; k++) { const q = Math.sqrt(k / 19) * R, X = Math.round(x + Math.cos(k * 2.4) * q), Z = Math.round(z + Math.sin(k * 2.4) * q), h = this.genHeight(X, Z); lo = Math.min(lo, h); hi = Math.max(hi, h); c += (h <= SEA ? 1.5 : 0) + this.sea(X, Z) * 6 + Math.max(0, h - SEA - 8) * 0.12; const b = this.land(X, Z); c += b === 'meadow' || b === 'forest' ? 0 : 0.35; } c += Math.max(0, hi - lo - 6) * 0.15;
      pool.push([x, z, c]);
    }
    pool = pool.map(([x, z, c]) => [x, z, c + taken(x, z, R) * 4] as [number, number, number]).sort((a, b) => a[2] - b[2]).slice(0, 10);
    const lords = this.plan.landmarks(); let best: [number, number, number] | null = null, low = 1e9;
    for (const [x, z, c0] of pool) { let c = c0; for (const s of lords) if (Math.hypot(s.x - x, s.z - z) < R + s.r + 60) c += 30; for (const s of this.structures(x, z, R)) { const d = Math.hypot(s.x - x, s.z - z) / R; if (d < 1.1) c += s.kind === 'village' || s.kind === 'kingdom' ? 7 : s.kind === 'beacon' ? 0.5 : 0; } if (c < low) { low = c; best = [x, z, R]; } }
    return best && low < 60 ? best : null;
  }
  /** is this the land of the unburied? A ragged edge, like every border here. */
  private unburied(x: number, z: number): boolean { const G = this.grave; if (!G) return false; const d = Math.hypot(x - G[0], z - G[1]); if (d > G[2] * 1.45 || inEve(x, z)) return false; return d < G[2] * (1 + this.noise(x * 0.0085, z * 0.0085, 91) * 0.5 + this.noise(x * 0.04, z * 0.04, 92) * 0.09 + (hash(x, z, 79) - 0.5) * 0.022); }
  /** The land at a spot. */
  biome(x: number, z: number): Biome { return this.unburied(x, z) ? 'grave' : this.land(x, z); }
  /** The land as it was before anybody was buried in it. Buildings choose their ground by this, so none of them moves. */
  land(x: number, z: number): Biome {
    if (inAbyss(x, z)) return 'ash'; if (inEve(x, z)) { const [X, Z] = fromEve(x, z); return this.land(Math.round(X), Math.round(Z)); } const old = this.baseBiome(x, z); if (!this.fresh(x, z)) return old; if (this.gen > 4 && this.away(x, z) < 215) return old;
    const wide = this.gen > 4, k = this.kb, j = (hash(x, z, 78) - 0.5) * (wide ? 0.009 : 0.02); this.bend(x, z); const X = this.bx, Z = this.bz;
    for (const L of this.newLands()) { const d = Math.hypot(X - L[0], Z - L[1]); if (d < L[2] * 1.5 && d < L[2] * (1 + this.noise(X * k * 0.021, Z * k * 0.021, 5) * 0.62 + j * 1.6)) return L[3]; }
    const t = this.noise(X * k * 0.0062, Z * k * 0.0062, 1) + j, m = this.noise(X * k * 0.0085, Z * k * 0.0085, 2) + j, f = this.noise(X * k * 0.0058, Z * k * 0.0058, 4) + j; // f: where the odd lands lie
    if (t > 0.2) return f > 0.17 ? 'ash' : m > 0.1 ? 'jungle' : t < 0.25 ? 'savanna' : old;
    if (t < -0.13) return f > 0.16 ? 'crystal' : old;
    if (old === 'blossom') return old;
    if (t > 0.09) return m > 0.04 ? 'jungle' : m < -0.03 ? 'savanna' : old;
    if (old === 'forest' && f > 0.15) return 'glowwood';
    if (wide) return m > -0.16 && this.bog(X, Z) > 0.5 ? 'marsh' : old;
    if (f < -0.085 && m > -0.16 && this.noise(X * k * 0.009, Z * k * 0.009, 10) < -0.02) return 'marsh'; // the same slow swell that makes the land low there
    return old;
  }

  /** 0..1: how far up on a tableland (worlds made since 5.1). Two steps, each a good climb. */
  upland(x: number, z: number): number { const n = this.noise(x * 0.0034 + 40, z * 0.0034 - 17, 43) + this.noise(x * 0.019, z * 0.019, 44) * 0.055; return n < 0.16 ? 0 : (smooth(0.16, 0.235, n) * 0.62 + smooth(0.33, 0.385, n) * 0.38) * (1 - smooth(-0.16, 0.02, this.lakeN(x, z) - 0.33)); }
  private lakeN(x: number, z: number) { return this.noise(x * 0.0046 - 23, z * 0.0046 + 61, 41) + this.noise(x * 0.026, z * 0.026, 42) * 0.06; }
  /** 0..1: how far out on a lake. */
  lake(x: number, z: number): number { return clamp((this.lakeN(x, z) - 0.315) / 0.13, 0, 1); }

  /** 0..1: how far out at sea (worlds made since 5.4). One sea always lies within a good walk of home, wider than several lands; more of them further out. */
  sea(x: number, z: number): number {
    if (this.gen < 8 || this.flat || inEve(x, z)) return 0; const far = Math.hypot(x - HOME, z - HOME); if (far < 330) return 0;
    const big = this.gen > 9, a = hash(3, 9, this.seed + 950) * 6.2832, r = (big ? 1240 : 560) + hash(4, 9, this.seed + 951) * 120, c = (big ? 560 : 500) + r, d = Math.hypot(x - HOME - Math.cos(a) * c, z - HOME - Math.sin(a) * c);
    const q = big ? 0.00042 : 0.00105; let n = Math.max((r - d) / 260, (this.noise(x * q + 31, z * q - 12, 51) - (big ? 0.16 : 0.1)) * (big ? 9 : 5)); if (n < -0.9) return 0;
    n += this.noise(x * 0.0065, z * 0.0065, 52) * 0.8 + this.noise(x * 0.027, z * 0.027, 53) * 0.16; return clamp(n, 0, 1) * smooth(330, 470, far);
  }
  /** Islands: sandy shoals, and now and then one with hills on it. */
  private isle(x: number, z: number) { return smooth(0.12, 0.36, this.noise(x * 0.0125, z * 0.0125, 54) + this.noise(x * 0.05, z * 0.05, 55) * 0.1); }

  private elderAt = new Map<string, Elder | null>();
  /** The elder of one 210 x 210 square, if it has one. The square of home always does. */
  private elderOf(i: number, j: number): Elder | null {
    const k = i + ',' + j; let e = this.elderAt.get(k); if (e !== undefined) return e; e = null; const home = i === 0 && j === 0, r = (q: number) => hash(i * 17 + q, j * 31, this.seed + 960);
    if (home || r(0) < 0.5) for (let q = 1; q < (home ? 90 : 7) && !e; q++) {
      const a = r(q) * 6.2832, d = 66 + r(q + 200) * 110, x = home ? Math.round(HOME + Math.cos(a) * d) : i * 210 + 20 + Math.floor(r(q) * 170), z = home ? Math.round(HOME + Math.sin(a) * d) : j * 210 + 20 + Math.floor(r(q + 200) * 170), h = this.genHeight(x, z); if (!home && Math.hypot(x - HOME, z - HOME) < 190) continue;
      if (h <= SEA + 1 || h > 24) continue; const b = this.biome(x, z); if (b !== 'meadow' && b !== 'forest' && b !== 'blossom' && b !== 'jungle' && b !== 'savanna') continue;
      if ([[4, 0], [-4, 0], [0, 4], [0, -4]].some(([u, v]) => Math.abs(this.genHeight(x + u, z + v) - h) > 2)) continue; if (this.plan.near(x - 20, z - 20, x + 20, z + 20).some(s => Math.hypot(s.x - x, s.z - z) < s.pad.r + 15)) continue;
      e = growElder(x, h, z, this.seed);
    }
    this.elderAt.set(k, e); return e;
  }
  private sunkAt = new Map<string, ReturnType<typeof sunk> | null>();
  /** Wrecks on the shoals (worlds made since 5.5): at most one to 150 x 150 of sea. */
  wrecks(x0: number, z0: number, x1: number, z1: number): ReturnType<typeof sunk>[] {
    if (this.gen < 9 || this.flat || inDream(x0, z0) || inAbyss(x0, z0) || inEve(x0, z0)) return []; const out: ReturnType<typeof sunk>[] = [], R = 10;
    for (let j = Math.floor((z0 - R) / 150); j <= Math.floor((z1 + R) / 150); j++) for (let i = Math.floor((x0 - R) / 150); i <= Math.floor((x1 + R) / 150); i++) {
      const k = i + ',' + j; let e = this.sunkAt.get(k); if (e === undefined) { e = null; const r = (q: number) => hash(i * 19 + q, j * 23, this.seed + 965); if (r(0) < 0.7) for (let q = 1; q < 9 && !e; q++) { const x = i * 150 + 12 + Math.floor(r(q) * 126), z = j * 150 + 12 + Math.floor(r(q + 50) * 126); if (this.sea(x, z) < 0.75 || [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].some(([u, v]) => this.genHeight(x + u, z + v) > SEA - 3) || this.plan.near(x - 16, z - 16, x + 16, z + 16).length) continue; e = sunk(x, z, this.seed); } this.sunkAt.set(k, e); }
      if (e && e.x > x0 - R && e.x < x1 + R && e.z > z0 - R && e.z < z1 + R) out.push(e);
    } return out;
  }
  private doorAt = new Map<string, Door | null>();
  /** The door of one 900 x 900 square (worlds made since 6.0): on open, level ground, away from everything. */
  private doorOf(i: number, j: number): Door | null {
    const k = i + ',' + j; let d = this.doorAt.get(k); if (d !== undefined) return d; d = null; const r = (q: number) => hash(i * 29 + q, j * 37, this.seed + 970);
    for (let q = 1; q < 60 && !d; q++) {
      const x = i * 900 + 40 + Math.floor(r(q) * 820), z = j * 900 + 40 + Math.floor(r(q + 100) * 820), h = this.genHeight(x, z); if (h <= SEA + 1 || h > SEA + 12 || Math.hypot(x - HOME, z - HOME) < 330 || this.sea(x, z) > 0) continue;
      if ([[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]].some(([u, v]) => this.genHeight(x + u, z + v) !== h) || this.plan.near(x - 24, z - 24, x + 24, z + 24).length) continue; d = { x, y: h, z, rot: Math.floor(r(q + 200) * 4) };
    }
    this.doorAt.set(k, d); return d;
  }
  /** Doors with no house inside a box. In Yesterday the same doors stand four times closer together. */
  doors(x0: number, z0: number, x1: number, z1: number): Door[] {
    if (this.gen < 11 || this.flat || inDream(x0, z0) || inAbyss(x0, z0)) return []; const eve = inEve(x0, z0), out: Door[] = [], [a, b] = eve ? fromEve(x0, z0) : [x0, z0], [c, e] = eve ? fromEve(x1, z1) : [x1, z1];
    for (let j = Math.floor(b / 900); j <= Math.floor(e / 900); j++) for (let i = Math.floor(a / 900); i <= Math.floor(c / 900); i++) { let d = this.doorOf(i, j); if (!d) continue; if (eve) { if (Math.max(Math.abs(d.x - HOME), Math.abs(d.z - HOME)) / EVE_K > EVE_R - 45) continue; const [x, z] = toEve(d.x, d.z), X = Math.floor(x), Z = Math.floor(z); d = { x: X, y: Math.max(SEA, this.landHeight(X, Z)), z: Z, rot: d.rot }; } if (d.x >= x0 && d.x <= x1 && d.z >= z0 && d.z <= z1) out.push(d); } return out;
  }
  /** Takes a block out as if it had never been put there. Only for cells where nature has air. */
  lift(x: number, y: number, z: number) { this.set(x, y, z, 0); const k = x + ',' + y + ',' + z, e = this.edits.get(k); if (!e) return; this.edits.delete(k); const c = Math.floor(x / CS) + ',' + Math.floor(z / CS), l = this.editsBy.get(c); if (l) { const i = l.indexOf(e); if (i >= 0) l.splice(i, 1); if (!l.length) this.editsBy.delete(c); } }

  /** Elders whose branches may reach into this box. */
  elders(x0: number, z0: number, x1: number, z1: number): Elder[] {
    if (this.gen < 8 || this.flat || inDream(x0, z0) || inAbyss(x0, z0) || inEve(x0, z0)) return []; const out: Elder[] = [], R = 18, near = (e: Elder | null) => { if (e && !out.includes(e) && e.x > x0 - R && e.x < x1 + R && e.z > z0 - R && e.z < z1 + R) out.push(e); };
    near(this.elderOf(0, 0)); for (let j = Math.floor((z0 - R) / 210); j <= Math.floor((z1 + R) / 210); j++) for (let i = Math.floor((x0 - R) / 210); i <= Math.floor((x1 + R) / 210); i++) near(this.elderOf(i, j)); return out;
  }

  /** Natural ground height, before buildings flatten anything. */
  genHeight(x: number, z: number): number {
    if (inEve(x, z)) return this.eveHeight(x, z); if (this.flat) return SEA + 3;
    const k = this.k, mid = this.noise(x * 0.028, z * 0.028, 11), fine = this.noise(x * 0.07, z * 0.07, 12) * 0.9, o = this.home(x, z);
    let swell = this.noise(x * k * 0.009, z * k * 0.009, 10); if (this.gen > 4) { this.bend(x, z); const w = this.bog(this.bx, this.bz); if (w > 0) swell = lerp(swell, Math.min(swell, -0.24), w); }
    let h = SEA + 2.6 + swell * 7 + mid * 3.4 + fine;
    const mask = smooth(0.1, 0.42, this.noise(x * 0.008, z * 0.008, 13));
    const up = this.gen > 6 ? this.upland(x, z) : 0; if (up > 0) h = lerp(h, SEA + 3.4 + mid * 1.5 + fine, smooth(0, 1, up)) + Math.round(up * 9) * 1.35; // a tableland: level on top, and steep at the rim
    if (mask > 0) h += (up > 0 ? 0.6 : 1) * mask * (7 + Math.max(0, 1 - Math.abs(this.noise(x * 0.022, z * 0.022, 14)) * 2.4) * 13);
    const river = Math.abs(this.noise(x * 0.0075, z * 0.0075, 15) + this.noise(x * 0.03, z * 0.03, 16) * 0.12);
    if (river < 0.075) h = lerp(SEA - 2.2, h, smooth(0.012, 0.075, river));
    if (this.gen > 6) { const L = this.lake(x, z); if (L > 0) { const isle = smooth(0.3, 0.46, this.noise(x * 0.031, z * 0.031, 46)) * smooth(0.5, 0.9, L); h = lerp(h, SEA - 1.4 - L * 5 + isle * 8.5, smooth(0, 0.55, L)); } }
    if (this.gen > 7) { const S = this.sea(x, z); if (S > 0) { const I = this.isle(x, z) * smooth(0.45, 0.8, S); h = lerp(h, SEA - 1.5 - S * 6 + mid * 1.2 + I * (10 + Math.max(0, this.noise(x * 0.019, z * 0.019, 56)) * 14), smooth(0, 0.3, S)); } }
    if (o > 0) h = lerp(h, SEA + 2.9 + mid * 2.4 + fine, o);
    return clamp(Math.floor(h), 2, H - 7);
  }

  /** Yesterday rolls gently and nothing in it is deep: where the sea lies now, there was only a wide mirror to wade through. */
  private eveHeight(x: number, z: number): number {
    const [X, Z] = fromEve(x, z), wet = this.flat ? 0 : this.sea(X, Z), pool = this.noise(x * 0.017, z * 0.017, 72); let h = SEA + 2.9 + this.noise(x * 0.011, z * 0.011, 70) * 5.5 + this.noise(x * 0.034, z * 0.034, 71) * 2.2;
    if (pool > 0.3) h = lerp(h, SEA - 0.5, smooth(0.3, 0.4, pool)); if (wet > 0) h = lerp(h, SEA - 0.5 + Math.max(0, this.noise(x * 0.05, z * 0.05, 73) - 0.28) * 14, smooth(0.05, 0.4, wet)); return clamp(Math.floor(h), SEA - 1, SEA + 9);
  }

  /** Ground height including flattened building sites. Needs no chunks. */
  landHeight(x: number, z: number, sites: Site[] = this.plan.near(x, z, x, z)): number {
    if (this.flat && !inEve(x, z)) return SEA + 3;
    const nat = this.genHeight(x, z); let h = nat;
    for (const s of sites) { const dx = x - s.x, dz = z - s.z, d = Math.sqrt(dx * dx + dz * dz) - s.pad.r; if (d <= 0) return clamp(Math.floor(s.pad.h(dx, dz, nat, d)), 2, H - 7); }
    for (const s of sites) { const dx = x - s.x, dz = z - s.z, d = Math.sqrt(dx * dx + dz * dz) - s.pad.r; if (d <= s.pad.blend) h = Math.floor(s.pad.h(dx, dz, h, d)); }
    return clamp(h, 2, H - 7);
  }

  /**
   * The deep caves under a column: winding tunnels and rooms with a gently rolling floor, always 3+ high.
   * Returns floor | ceiling << 8, or 0 for solid rock. g = ground height there.
   */
  cave(x: number, z: number, g: number): number {
    if (g <= SEA || inEve(x, z)) return 0;
    const a = 1 - Math.abs(this.noise(x * 0.021, z * 0.021, 30)) / 0.055, b = 1 - Math.abs(this.noise(x * 0.026, z * 0.026, 31)) / 0.05, r = (this.noise(x * 0.036, z * 0.036, 32) - 0.24) / 0.1;
    const w = Math.max(a, b, r); if (w <= 0) return 0;
    const f = clamp(Math.round(4.6 + this.noise(x * 0.024, z * 0.024, 33) * 5), 2, 8), top = Math.min(f + 3 + Math.min(3, Math.floor(w * 3)), g - 2);
    return top - f < 3 ? 0 : f | (top << 8);
  }
  /** Mountain tunnels higher up; they come out in the open on steep slopes. */
  private highCave(x: number, z: number, g: number): number {
    if (g < SEA + 3 || inEve(x, z)) return 0;
    const a = 1 - Math.abs(this.noise(x * 0.024, z * 0.024, 36)) / 0.065; if (a <= 0) return 0;
    const f = SEA + 3 + Math.round(this.noise(x * 0.02, z * 0.02, 35) * 3.4); if (g <= f) return 0;
    if (g < f + 6) { // thin cover: only cut it open where a real mountain stands behind
      let best = 0; for (let k = 0; k < 4; k++) best = Math.max(best, this.genHeight(x + [6, -6, 0, 0][k], z + [0, 0, 6, -6][k])); if (best < f + 7) return 0;
      return f | (Math.min(g, f + 4) << 8);
    }
    return f | ((f + 3 + (a > 0.5 ? 1 : 0)) << 8);
  }

  chunk(cx: number, cz: number): Chunk {
    const l = this.last; if (l && l.cx === cx && l.cz === cz) return l;
    const k = cx + ',' + cz;
    let c = this.chunks.get(k);
    if (!c) { c = this.generate(cx, cz); this.chunks.set(k, c); }
    return (this.last = c);
  }

  /** What a natural column is made of: its top, what lies under it, and what that means for things that grow. */
  private sk = { top: 0, under: 0, crust: 0, shore: false, high: false, inside: false, bare: false };
  skin(x: number, z: number, h: number, b: Biome, sites: Site[]) {
    const shore = h <= SEA, high = h > SEA + (this.gen > 6 ? 20 : 15), o = this.sk;
    let top: number = shore ? B.sand : high ? (b === 'desert' ? B.sand : B.snow) : b === 'desert' ? B.sand : b === 'snow' ? B.snow : b === 'forest' ? B.forest : b === 'blossom' ? B.petal_grass : B.grass, inside = false, bare = false; const t4 = NEW_LAND.has(b) ? this.newTop(x, z, h, b, shore, high) : 0; if (t4) { top = t4; bare = t4 === B.lava; } if (h <= SEA + 1 && this.gen > 7 && this.sea(x, z) > 0.12) { top = B.sand; bare = false; }
    for (const s of sites) { const dx = x - s.x, dz = z - s.z, d2 = dx * dx + dz * dz; if (d2 <= (s.pad.r + 3) ** 2) inside = true; if (s.pad.top && d2 <= (s.pad.r + s.pad.blend) ** 2) { const t = s.pad.top(dx, dz, h); if (t) { top = t; bare = t !== B.forest; } } }
    const rocky = h > SEA + 8 && !inside; // hills are stone under a thin skin, and bare where steep
    if (rocky && b !== 'desert' && Math.max(Math.abs(h - this.genHeight(x - 2, z)), Math.abs(h - this.genHeight(x + 2, z)), Math.abs(h - this.genHeight(x, z - 2)), Math.abs(h - this.genHeight(x, z + 2))) > 3) { top = b === 'ash' ? B.basalt : b === 'crystal' ? B.prism_rock : B.stone; bare = true; }
    const under = b === 'grave' && !inside && h < SEA + 14 ? B.grave_soil : b === 'ash' && !inside ? B.basalt : b === 'crystal' && !inside ? B.prism_rock : rocky && b !== 'desert' ? B.stone : top === B.sand ? B.sand : top === B.basalt || top === B.lava || top === B.obsidian ? B.basalt : top === B.stone || top === B.mossy_brick ? B.stone : B.dirt;
    o.top = top; o.under = under; o.crust = under === B.basalt ? SEA - 1 : h - 3; o.shore = shore; o.high = high; o.inside = inside; o.bare = bare; return o;
  }
  /** A tree or boulder on a natural column, without building the chunk. Same rolls as the real thing, so nothing moves when you get there. */
  growth(x: number, z: number, h: number, b: Biome, s: { shore: boolean; high: boolean; inside: boolean; bare: boolean }): Prop | null {
    if (s.bare || s.inside || h < SEA || !NEW_LAND.has(b) && hash(x, z, this.seed + 20) > 0.15) return null; const p = this.wild(x, z, h, b, s.shore, s.high, false); return p && !this.goneProps.has(x + ',' + z) ? p : null;
  }
  editsIn(cx: number, cz: number): Edit[] | undefined { return this.editsBy.get(cx + ',' + cz); }

  private generate(cx: number, cz: number): Chunk {
    if (inDream(cx * CS, cz * CS)) return { cx, cz, blocks: new Uint8Array(CS * CS * H), ground: new Uint8Array(CS * CS).fill(SEA), props: [], dirty: true, propsDirty: true }; // empty sky: dream.ts builds in it
    const blocks = new Uint8Array(CS * CS * H), ground = new Uint8Array(CS * CS), X0 = cx * CS, Z0 = cz * CS, seed = this.seed, spawn = this.findSpawn();
    const pit = inAbyss(X0, Z0), sites = pit ? [this.plan.abyss()] : inEve(X0, Z0) ? this.eve.near(X0, Z0, X0 + CS - 1, Z0 + CS - 1) : this.flat ? [] : this.plan.near(X0, Z0, X0 + CS - 1, Z0 + CS - 1), set = new Map<number, Prop>(); // one prop per column keeps lookups simple
    if (pit) ground.fill(SEA); else for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
      const x = X0 + i, z = Z0 + j, h = this.landHeight(x, z, sites), b = this.biome(x, z), at = j * CS + i;
      ground[at] = h;
      const { top, under, crust, shore, high, inside, bare } = this.skin(x, z, h, b, sites);
      for (let y = 0; y < h; y++) {
        let id: number = y === 0 ? B.bedrock : y === h - 1 ? top : y >= crust ? under : B.stone;
        if (id === B.stone) id = this.ore(x, y, z);
        blocks[y * 256 + at] = id;
      }
      if (h === SEA - 1 && b === 'snow' && !inside && this.sea(x, z) < 0.2 && this.fresh(x, z) && this.frozen(x, z)) blocks[h * 256 + at] = B.ice; // a frozen rim; the water is still there below
      const c = this.cave(x, z, h), e = inside ? 0 : this.highCave(x, z, h);
      let deep: Prop | null = null;
      if (c) {
        const f = c & 255, t = c >> 8, q = hash(x, z, seed + 50); for (let y = f; y < t; y++) blocks[y * 256 + at] = 0;
        if (q < 0.055) deep = this.prop(q < 0.011 ? 'crystal' : q < 0.028 ? 'glowshroom' : q < 0.038 ? 'mushroom' : q < 0.044 ? 'bones' : 'rock', x, f, z);
      }
      if (e) {
        const f = e & 255, t = e >> 8, q = hash(x, z, seed + 51); for (let y = f; y < t; y++) blocks[y * 256 + at] = 0;
        if (t >= h) { ground[at] = f; if (deep) set.set(at, deep); continue; }
        if (!deep && q < 0.03) deep = this.prop(q < 0.014 ? 'crystal' : 'glowshroom', x, f, z);
      }
      const p = deep || bare || (Math.abs(x - spawn[0]) <= 3 && Math.abs(z - spawn[2]) <= 3) ? deep : this.wild(x, z, h, b, shore, high, inside);
      if (p) set.set(at, p);
    }
    const k = cx + ',' + cz, leaves: Prop[] = [];
    if (!pit) for (const e of this.elders(X0, Z0, X0 + CS - 1, Z0 + CS - 1)) {
      for (const [x, y, z, id] of e.cells) { if (x < X0 || z < Z0 || x >= X0 + CS || z >= Z0 + CS) continue; const at = (z - Z0) * CS + x - X0, old = set.get(at); blocks[y * 256 + at] = id; if (old && y >= Math.floor(old.y) - 1 && y <= old.y + 1) set.delete(at); }
      for (const [t, x, y, z, rot] of e.crowns) if (x >= X0 && z >= Z0 && x < X0 + CS && z < Z0 + CS) leaves.push(this.make(t, x, y, z, rot));
      for (const [at, p] of [...set]) if (SOLID_PROP[p.type] && Math.hypot(p.x - e.x, p.z - e.z) < 12 && p.y > SEA) set.delete(at); // nothing tall grows in its shade
    }
    if (!pit) for (const e of this.wrecks(X0, Z0, X0 + CS - 1, Z0 + CS - 1)) { for (const [x, y, z, id] of e.cells) if (x >= X0 && z >= Z0 && x < X0 + CS && z < Z0 + CS) { blocks[y * 256 + (z - Z0) * CS + x - X0] = id; set.delete((z - Z0) * CS + x - X0); } const [x, y, z] = e.chest; if (x >= X0 && z >= Z0 && x < X0 + CS && z < Z0 + CS) leaves.push(this.make('chest', x, y, z, e.rot)); }
    for (const d of pit ? [] : this.doors(X0 - 3, Z0 - 3, X0 + CS + 2, Z0 + CS + 2)) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { // a few flagstones, nothing tall around it, and a little of the light that leaks out
      const x = d.x + i - X0, z = d.z + j - Z0, q = Math.hypot(i, j), at = z * CS + x; if (x < 0 || z < 0 || x >= CS || z >= CS || q > 3.3) continue; const old = set.get(at); if (old && SOLID_PROP[old.type]) set.delete(at); const g = ground[at]; if (g !== d.y && !(d.y === SEA && g < SEA)) continue;
      if (q < 1.6 && hash(d.x + i, d.z + j, seed + 971) < 0.8 || q === 0) { if (g >= SEA) blocks[(g - 1) * 256 + at] = B.paver; set.delete(at); } if (!i && !j) { if (g < SEA) { for (let y = g; y < SEA; y++) blocks[y * 256 + at] = B.paver; ground[at] = SEA; } set.set(at, this.make('lonedoor', d.x, d.y, d.z, d.rot)); } else if (g >= SEA && q > 2 && hash(d.x + i, d.z + j, seed + 972) < 0.14) set.set(at, this.make('yesterbloom', d.x + i, d.y, d.z + j, 0));
    }
    for (const s of sites) {
      const part = this.plan.stamp(s).parts.get(k); if (!part) continue;
      for (let q = 0; q < part.cells.length; q += 2) {
        const i = part.cells[q], old = set.get(i & 255), y = i >> 8; blocks[i] = part.cells[q + 1];
        if (old && (y === Math.floor(old.y) || y === old.y - 1)) set.delete(i & 255);
      }
      for (const p of part.props) { const q = this.make(p.type, p.x, p.y, p.z, p.rot); if (p.links) q.links = p.links; set.set((p.z - Z0) * CS + p.x - X0, q); }
      for (let q = 0; q < part.dry.length; q += 2) ground[part.dry[q]] = part.dry[q + 1];
    }
    if (!pit && !inEve(X0, Z0)) this.garden(X0, Z0, blocks, ground, set, sites);
    if (this.goneProps.size) for (const [at, p] of [...set]) if (this.goneProps.has(p.x + ',' + p.z)) set.delete(at);
    for (const e of this.editsBy.get(k) ?? []) blocks[(e[1] * CS + e[2] - Z0) * CS + e[0] - X0] = e[3];
    const props = [...set.values(), ...leaves.filter(p => !this.goneProps.has(p.x + ',' + p.z))];
    for (const a of this.addedProps) if (Math.floor(a[1] / CS) === cx && Math.floor(a[3] / CS) === cz) { const p = this.make(a[0] as PropType, a[1], a[2], a[3], a[4]); if (p.type === 'stringpost') p.links = this.linksOf(p.x, p.y, p.z); props.push(p); }
    return { cx, cz, blocks, ground, props, dirty: true, propsDirty: true };
  }

  /** What kind of crop grows wild in this spot, if any: a loose patch in two of every three squares of 26 blocks. */
  wildCrop(x: number, z: number, b: Biome): CropId | null {
    const l = WILD_IN[b]; if (!l) return null; const G = 26, a = Math.floor(x / G), c = Math.floor(z / G), s = this.seed + 1300; if (hash(a, c, s) > 0.66) return null;
    const dx = x - a * G - 4 - hash(a, c, s + 1) * (G - 8), dz = z - c * G - 4 - hash(a, c, s + 2) * (G - 8); if (dx * dx + dz * dz > 9 || hash(x, z, s + 3) > 0.34) return null; return l[Math.floor(hash(a, c, s + 4) * l.length)];
  }
  /** Wild crops (6.13), also in older worlds: only on untouched natural ground, never where somebody has built or dug. */
  private garden(X0: number, Z0: number, blocks: Uint8Array, ground: Uint8Array, set: Map<number, Prop>, sites: Site[]) {
    let mine: [number, number][] | null = null;
    for (let at = 0; at < 256; at++) {
      const x = X0 + (at & 15), z = Z0 + (at >> 4), id = this.wildCrop(x, z, this.biome(x, z)); if (!id) continue; const old = set.get(at); if (old && !SOFT_GREEN.has(old.type)) continue;
      const y = ground[at]; if (y <= SEA || y > SEA + 22 || blocks[y * 256 + at] || !SOILS.has(blocks[(y - 1) * 256 + at]) || sites.some(s => (x - s.x) ** 2 + (z - s.z) ** 2 <= (s.pad.r + 3) ** 2)) continue;
      if (!mine) { mine = []; const r = this.gen > 12 ? 0 : 1; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) for (const e of this.editsBy.get((X0 / CS + i) + ',' + (Z0 / CS + j)) ?? []) mine.push([e[0], e[2]]); for (const a of this.addedProps) if (Math.abs(a[1] - X0 - 8) < 16 && Math.abs(a[3] - Z0 - 8) < 16) mine.push([a[1], a[3]]); }
      const far = this.gen > 12 ? 0 : 5; if (mine.some(q => Math.abs(q[0] - x) <= far && Math.abs(q[1] - z) <= far)) continue; set.set(at, this.prop(`wild_${id}`, x, y, z));
    }
  }

  /** Stone or something better: small clusters, richer with depth. */
  private ore(x: number, y: number, z: number): number {
    const c = hash((x >> 1) * 3 + (y >> 1) * 131, (z >> 1) * 5 - (y >> 1) * 71, this.seed + 40); if (c > 0.17) return B.stone;
    if (hash(x + y * 57, z - y * 13, this.seed + 41) > 0.62) return B.stone;
    const d = clamp((SEA + 4 - y) / 14, 0, 1), k = c / (0.07 + d * 0.1); // d: 0 near the surface, 1 at the bottom
    if (k > 1) return B.stone;
    if (y <= 5 && k < 0.09) return B.diamond;
    if (y <= 6 && k < 0.24) return B.obsidian;
    return k < 0.44 ? (y < SEA + 2 ? B.iron : B.coal) : k < 0.72 ? B.copper : B.coal;
  }

  private make(type: PropType, x: number, y: number, z: number, rot: number): Prop { return { type, x, y, z, rot: rot & 3, tint: hash(x, z, 23), hp: PROP_HP[type] ?? 1, shake: 0 }; }
  private prop(type: PropType, x: number, y: number, z: number) { return this.make(type, x, y, z, Math.floor(hash(x, z, this.seed + 21) * 4)); }

  /** Ice reaches a few steps out from the bank, and thins into floes. */
  private frozen(x: number, z: number): boolean { let near = 9; for (let k = 1; k < 5 && near > 8; k++) for (const [i, j] of [[k, 0], [-k, 0], [0, k], [0, -k]]) if (this.genHeight(x + i, z + j) >= SEA) near = k; return near < 2 || (near < 5 && hash(x, z, this.seed + 61) > near * 0.2); }
  /** Pools and patches only lie where the land is level. */
  private level(x: number, z: number, h: number) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.genHeight(x + i, z + j) !== h) return false; return true; }
  /** The skin of the new lands. */
  private newTop(x: number, z: number, h: number, b: Biome, shore: boolean, high: boolean): number {
    const n = this.noise(x * 0.075, z * 0.075, 62), j = (hash(x, z, this.seed + 63) - 0.5) * 0.1;
    if (b === 'jungle') return h < SEA - 1 ? B.mud : shore ? (n > 0 ? B.sand : B.mud) : n + j < -0.3 ? B.mud : B.lush_turf;
    if (b === 'marsh') return shore ? B.mud : n + j > (h > SEA + 1 ? 0.16 : -0.06) ? B.mud : B.lush_turf;
    if (b === 'savanna') return shore ? B.sand : n + j < -0.34 ? B.dirt : B.gold_turf;
    if (b === 'glowwood') return shore ? B.mud : B.myco_turf;
    if (b === 'crystal') return shore ? B.prism_rock : high || n + j > 0.17 ? B.snow : B.prism_rock;
    if (b === 'grave') { if (shore) return B.mud; const v = Math.abs(this.noise(x * 0.018, z * 0.018, 66)); if (v < 0.021 && h < SEA + 14) return j > (v < 0.012 ? -0.034 : 0.012) ? B.mossy_brick : B.grave_soil; /* old roads, mostly still there */ return this.plot(x, z) > 1 || n + j > 0.3 ? B.grave_soil : B.grave_turf; }
    if (shore) return B.ash_sand; const v = Math.abs(this.noise(x * 0.045, z * 0.045, 64)); // ash: slow rivers of fire on the flats, a dark crust beside them
    if (v < 0.05 && h > SEA && h < SEA + 9 && this.level(x, z, h)) return v < 0.028 ? B.lava : B.basalt;
    return n + j > 0.24 ? B.basalt : B.ash_sand;
  }

  /** The rows in The Unburied: 1 = a stone stands here, 2 = the long bed in front of it, 0 = neither. Rows come in yards, with open ground between them. */
  plot(x: number, z: number): number {
    const i = Math.floor(x / 3), k = Math.floor(z / 4), u = x - i * 3, v = z - k * 4; if (u !== 1 || v > 2) return 0; if (this.noise(i * 0.17, k * 0.23, 67) < 0.04 || hash(i, k, this.seed + 981) < 0.2) return 0;
    const h = this.genHeight(i * 3 + 1, k * 4); return h > SEA + 14 || this.genHeight(i * 3 + 1, k * 4 + 1) !== h || Math.abs(this.noise(x * 0.018, z * 0.018, 66)) < 0.028 ? 0 : v ? 2 : 1;
  }
  /** What grows (or lies) on a natural column. tame = on or beside a building site: no trees or boulders. */
  private wild(x: number, z: number, y: number, b: Biome, shore: boolean, high: boolean, tame: boolean): Prop | null {
    const r = hash(x, z, this.seed + 20), q = hash(x, z, this.seed + 21), s = hash(x, z, this.seed + 24); if (y >= SEA && !tame && inEve(x, z) && hash(x, z, this.seed + 973) < 0.005) return this.prop('yesterbloom', x, y, z);
    if (this.gen > 7 && y <= SEA + 2) { const S = this.sea(x, z); if (S > 0.12) { // the sea has gardens of its own, and its islands have palms
      if (y < SEA) { if (y > SEA - 3) return null; const n = this.noise(x * 0.06, z * 0.06, 57); return n > 0.12 && s < 0.2 ? this.prop('kelp', x, y, z) : n < -0.14 && s < 0.16 ? this.prop('coral', x, y, z) : null; }
      if (!tame && b !== 'snow' && b !== 'crystal' && b !== 'ash' && b !== 'grave' && y > SEA - 1) { const g = this.grove(x, z, 5, 0.5); if (g >= 0) return this.prop('palm', x, y, z); } if (y <= SEA + 1) return s > 0.985 && !tame ? this.prop(q < 0.5 ? 'rock' : 'boulder', x, y, z) : null;
    } }
    if (NEW_LAND.has(b)) { const p = this.wildNew(x, z, y, b, shore, high, q, s); return p && tame && SOLID_PROP[p.type] ? null : p; } const fresh = this.fresh(x, z);
    if (y < SEA) { // shallows
      if (b === 'desert' || b === 'snow' || y < SEA - 2) return null;
      const n = this.noise(x * 0.09, z * 0.09, 26);
      return y === SEA - 1 && n > 0.12 && s < (b === 'blossom' ? 0.2 : 0.4) ? this.prop('reeds', x, y, z) : (b === 'blossom' ? n < 0.08 && s < 0.22 : n < -0.12 && s < 0.13) ? this.prop('lily', x, WATER_Y, z) : null;
    }
    const patch = b === 'meadow' || b === 'forest' || b === 'blossom' ? this.noise(x * 0.021, z * 0.021, 27) : 0; // groves
    const density = b === 'forest' ? 0.11 : b === 'snow' ? 0.04 : b === 'desert' ? 0.014 : b === 'blossom' ? 0.03 + Math.max(0, patch) * 0.12 : patch > 0.3 ? 0.06 : 0.014;
    if (!shore && !high && r < density) {
      if (tame) return null;
      // keep trees apart: only the lowest roll in the neighbourhood wins
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && hash(x + dx, z + dz, this.seed + 20) < r) return null;
      return this.prop(b === 'desert' ? (q < 0.12 ? 'deadtree' : 'cactus') : fresh && b !== 'snow' && q > 0.72 && q < 0.75 ? 'honeytree' : fresh && b === 'blossom' && q > 0.985 ? 'moontree' : b === 'snow' ? (q < 0.07 ? 'deadtree' : 'snowpine') : b === 'blossom' ? (y <= SEA + 2 && q < 0.6 || q < 0.1 ? 'willow' : 'blossom') : patch < -0.24 ? 'birch' : patch > 0.28 ? 'autumn' : b === 'forest' && q < 0.55 ? 'pine' : q > 0.95 ? 'birch' : this.gen > 7 && q > 0.6 ? 'parasol' : 'oak', x, y, z);
    }
    if (s < (high ? 0.05 : 0.012)) return tame ? null : this.prop(q < (high ? 0.3 : 0.16) ? 'boulder' : 'rock', x, y, z);
    if (high) return null;
    if (shore) return b !== 'desert' && b !== 'snow' && s > 0.9 && this.noise(x * 0.09, z * 0.09, 26) > 0.05 && Math.min(this.genHeight(x + 2, z), this.genHeight(x - 2, z), this.genHeight(x, z + 2), this.genHeight(x, z - 2)) < SEA ? this.prop('reeds', x, y, z) : null;
    if (b === 'desert') return s > 0.96 ? this.prop('drygrass', x, y, z) : s > 0.957 && !tame ? this.prop('bones', x, y, z) : fresh && s > 0.95 && !tame ? this.prop('aloe', x, y, z) : null;
    if (b === 'snow') return fresh && s > 0.988 && !tame ? this.prop('frostbush', x, y, z) : null;
    if (b === 'blossom') { // still pools on level ground, lantern flowers in drifts, petals everywhere else
      if (s < 0.024 && !tame) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (this.genHeight(x + dx, z + dz) !== y) return null; return this.prop('pool', x, y, z); }
      const n = this.noise(x * 0.14, z * 0.14, 28); if (n > 0.2 && s > 0.7) return this.prop('lanternflower', x, y, z); if (s > 0.93) return this.prop(q < 0.6 ? 'flower' : 'lanternflower', x, y, z); if (s > 0.74) return this.prop(n < -0.24 && !tame ? 'tallgrass' : 'tuft', x, y, z); return null;
    }
    if (s > 0.985) return tame ? null : this.prop('bush', x, y, z);
    if (fresh && !tame) { if (b === 'meadow' && s > 0.981 && patch > -0.1) return this.prop('pumpkinvine', x, y, z); if (b === 'forest' && s > 0.95 && s < 0.9535) return this.prop('trufflemound', x, y, z); if (b === 'meadow' && s > 0.935 && s < 0.94) return this.prop('thistle', x, y, z); }
    if (s > 0.94 && b === 'meadow') return this.prop('flower', x, y, z);
    if (s > 0.955 && b === 'forest') return this.prop('mushroom', x, y, z);
    if (s > 0.6) { const n = this.noise(x * 0.12, z * 0.12, 25); if (n > 0.26 && !tame) return this.prop('tallgrass', x, y, z); if (n > -0.1) return this.prop('tuft', x, y, z); }
    return null;
  }

  /** Trees on a loose grid: at most one in every G x G cells, so there is always a way through. Returns a roll 0..1, or -1 when nothing stands here. */
  private grove(x: number, z: number, G: number, fill: number): number {
    const a = Math.floor(x / G), c = Math.floor(z / G), sd = this.seed + 66 + G; if (x - a * G !== Math.floor(hash(a, c, sd) * (G - 1)) || z - c * G !== Math.floor(hash(a, c, sd + 20) * (G - 1))) return -1;
    return hash(a, c, sd + 40) < fill ? hash(a, c, sd + 60) : -1;
  }
  /** What grows in the lands of 4.0. q, s: two rolls of this column. */
  private wildNew(x: number, z: number, y: number, b: Biome, shore: boolean, high: boolean, q: number, s: number): Prop | null {
    const P = (t: PropType) => this.prop(t, x, y, z), pick = (v: number, ...l: [number, PropType][]) => { for (const [k, t] of l) if ((v -= k) < 0) return P(t); return null; }, n = this.noise(x * 0.055, z * 0.055, 65);
    if (y < SEA) {
      if (y < SEA - 2 || b === 'crystal' || b === 'ash') return null; if (b === 'grave') return s > 0.93 && y === SEA - 1 ? P('reeds') : null; const edge = y === SEA - 1;
      if (b === 'marsh') { if (edge) { const g = this.grove(x, z, 5, 0.6); if (g >= 0) return P(g < 0.8 ? 'mangrove' : 'bogstump'); if (s < 0.3) return pick(q, [0.42, 'cattail'], [0.26, 'reeds'], [0.2, 'reedfire']); } return s > 0.88 ? this.prop(q < 0.6 ? 'candlelily' : 'lily', x, WATER_Y, z) : null; }
      return edge && n > 0.04 && s < 0.34 ? P(b === 'jungle' && q < 0.5 ? 'cattail' : b === 'glowwood' && q < 0.4 ? 'reedfire' : 'reeds') : s > 0.93 ? this.prop(b === 'glowwood' ? 'candlelily' : 'lily', x, WATER_Y, z) : null;
    }
    if (b !== 'grave' && !shore && s < (high ? 0.03 : 0.006)) return P(b === 'ash' ? 'cinderrock' : b === 'crystal' ? 'geode' : q < 0.3 ? 'boulder' : 'rock');
    if (b === 'jungle') {
      if (shore) { const g = this.grove(x, z, 4, 0.5); return g >= 0 ? P('palm') : s > 0.9 ? P('cattail') : null; }
      if (n > 0.24) { const g = this.grove(x, z, 3, 0.55); if (g >= 0) return P('bamboo'); return s > 0.92 ? P('fern') : null; } // a bamboo thicket
      const g = this.grove(x, z, 4, 0.8); if (g >= 0) return pick(g, [0.26, 'junglegiant'], [0.28, 'palm'], [0.2, 'mangotree'], [0.14, 'banyan'], [0.12, 'bamboo']);
      if (s > 0.85) return pick(q, [0.38, 'fern'], [0.22, 'bigleaf'], [0.13, 'orchid'], [0.27, 'tallgrass']); return n < -0.05 && s > 0.7 ? P('tuft') : null;
    }
    if (b === 'marsh') {
      const g = this.grove(x, z, 5, 0.62); if (g >= 0) return pick(g, [0.42, 'mangrove'], [0.36, 'candletree'], [0.22, 'bogstump']);
      if (s > (n > 0 ? 0.72 : 0.88)) return pick(q, [0.34, 'cattail'], [0.14, 'reedfire'], [0.3, 'tallgrass'], [0.1, 'mushroom'], [0.12, 'fern']); return null;
    }
    if (b === 'savanna') {
      const g = this.grove(x, z, 6, 0.72); if (g >= 0) return shore ? P('palm') : pick(g, [0.58, 'thorntree'], [0.16, 'bottletree'], [0.26, 'antspire']); if (shore) return null;
      if (n > 0.1 ? s > 0.66 : s > 0.95) return P('goldgrass'); return s < 0.03 ? pick(q, [0.3, 'aloe'], [0.2, 'thistle'], [0.4, 'drygrass'], [0.1, 'bones']) : null;
    }
    if (b === 'glowwood') {
      if (shore) return null; const g = this.grove(x, z, 4, 0.72); if (g >= 0) return n > 0.14 ? P(g < 0.7 ? 'gianthood' : 'tallcap') : pick(g, [0.26, 'gianthood'], [0.3, 'podtree'], [0.22, 'tallcap'], [0.12, 'squatcap'], [0.1, 'moontree']);
      return s > 0.88 ? pick(q, [0.36, 'glowpatch'], [0.18, 'puffball'], [0.24, 'singbell'], [0.22, 'fern']) : null;
    }
    if (b === 'crystal') {
      if (shore) return s > 0.97 ? P('shards') : null; const g = this.grove(x, z, 5, 0.74); if (g >= 0) return pick(g, [0.36, 'crystaltree'], [0.26, 'glasswillow'], [0.24, 'shards'], [0.14, 'geode']); return s > 0.982 ? P(q < 0.55 ? 'shards' : 'frostbush') : null;
    }
    if (b === 'grave') {
      if (shore) return null; const row = this.plot(x, z); if (row === 1) { const p = P('gravestone'); p.rot = 0; return p; } if (row === 2) return s > 0.9 ? P('spiderlily') : null;
      const road = Math.abs(this.noise(x * 0.018, z * 0.018, 66)); if (road < 0.021) return null; if (road < 0.03) { const g = this.grove(x, z, 8, 0.8); return g >= 0 ? P('gravelamp') : null; } // lamps along the old roads
      if (high) return null; const big = this.grove(x, z, 26, 0.75); if (big >= 0 && this.level(x, z, y)) { const p = P('crypt'); p.rot = 0; return p; }
      const g = this.grove(x, z, 7, 0.62); if (g >= 0) return pick(g, [0.5, 'bonewood'], [0.14, 'opengrave'], [0.14, 'gravecandle'], [0.1, 'bones'], [0.06, 'ashbones'], [0.06, 'gravestone']);
      const red = this.noise(x * 0.045, z * 0.045, 68); if (red > 0.2 && s > 0.86 - (red - 0.2) * 1.1) return P('spiderlily'); // drifts of them, the only colour here
      return s > 0.965 ? P('drygrass') : s > 0.955 && n < 0 ? P('gravecandle') : null;
    }
    if (shore) return null; const g = this.grove(x, z, 6, 0.74); if (g >= 0) return pick(g, [0.52, 'chartree'], [0.16, 'emberbloom'], [0.1, 'ashbones'], [0.04, 'geode'], [0.18, 'cinderrock']);
    return s > 0.93 ? pick(q, [0.7, 'emberfern'], [0.18, 'emberbloom'], [0.12, 'tarbubble']) : null;
  }

  get(x: number, y: number, z: number): number {
    if (y < 0) return B.bedrock;
    if (y >= H) return B.air;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    return this.chunk(cx, cz).blocks[(y * CS + (z - cz * CS)) * CS + (x - cx * CS)];
  }

  /** Forget what was dug or built wherever the test says so. */ unedit(where: (x: number, z: number) => boolean) { for (const [k, e] of [...this.edits]) if (where(e[0], e[2])) this.edits.delete(k); for (const k of [...this.editsBy.keys()]) { const [x, z] = k.split(',').map(Number); if (where(x * CS + 8, z * CS + 8)) this.editsBy.delete(k); } }
  /** Build one chunk anew the next time it is asked for. */ forget(cx: number, cz: number) { this.chunks.delete(cx + ',' + cz); this.last = null; }
  /** Forget chunks far from here; edits and gone props bring them back exactly as they were. */
  trim(cx: number, cz: number, far = 9) { for (const [k, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > far) this.chunks.delete(k); this.last = null; }
  /** 7.0: told about every change, so that it can be passed on to other players; silent while a change of theirs is carried out */ onOp: ((o: WorldOp) => void) | null = null; private hush = false;
  private tell(o: WorldOp) { if (!this.hush) this.onOp?.(o); }
  /** A change somebody else made. Chunks that are not here only learn about it. */
  carry(o: WorldOp) {
    this.hush = true; try {
      const X = o[0] === 'e' ? o[1] : o[2], Z = o[0] === 'e' ? o[3] : o[4], ck = Math.floor(X / CS) + ',' + Math.floor(Z / CS), here = this.chunks.has(ck);
      if (o[0] === 'e') { if (here) { this.set(o[1], o[2], o[3], o[4], true); return; } const k = o[1] + ',' + o[2] + ',' + o[3], e = this.edits.get(k); if (e) e[3] = o[4]; else { const q: Edit = [o[1], o[2], o[3], o[4]], l = this.editsBy.get(ck); this.edits.set(k, q); if (l) l.push(q); else this.editsBy.set(ck, [q]); } return; }
      const [, type, x, y, z] = o, at = this.addedProps.findIndex(a => a[1] === x && a[2] === y && a[3] === z && (o[0] === 'a' || a[0] === type));
      if (o[0] === 'a') { if (at >= 0 && this.addedProps[at][0] === type && this.addedProps[at][4] === o[5]) return; if (here) this.addProp(type as PropType, x, y, z, o[5]); else { if (at >= 0) this.addedProps.splice(at, 1); this.addedProps.push([type, x, y, z, o[5]] as never); } return; }
      const p = here ? this.chunks.get(ck)!.props.find(q => q.x === x && q.y === y && q.z === z && q.type === type) : undefined; if (p) this.removeProp(p); else if (at >= 0) this.addedProps.splice(at, 1); if (!o[5]) this.goneProps.add(x + ',' + z);
    } finally { this.hush = false; }
  }
  /** Told about a placed prop that lost the ground under it. */ onLost: ((p: Prop) => void) | null = null;
  /** `keep`: only the ground changes its kind, what grows on it stays */
  set(x: number, y: number, z: number, id: number, keep = false) {
    if (y < 1 || y >= H) return;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), i = x - cx * CS, j = z - cz * CS, c = this.chunk(cx, cz);
    const k = x + ',' + y + ',' + z, ck = cx + ',' + cz; let e = this.edits.get(k);
    if (e) e[3] = id; else { e = [x, y, z, id]; this.edits.set(k, e); const l = this.editsBy.get(ck); if (l) l.push(e); else this.editsBy.set(ck, [e]); }
    c.blocks[(y * CS + j) * CS + i] = id; this.tell(['e', x, y, z, id]);
    // neighbours share faces and corner shading, so they are redrawn too
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = this.chunks.get(Math.floor((x + dx) / CS) + ',' + Math.floor((z + dz) / CS));
      if (n) n.dirty = true;
    }
    this.refence(x, y, z); if (keep) return;
    // small plants standing on or in this cell disappear
    for (const p of c.props) if (p.x === x && p.z === z && (p.y === y || p.y === y + 1) && !KEEP.has(p.type)) { const own = this.addedProps.some(a => a[1] === p.x && a[2] === p.y && a[3] === p.z && a[0] === p.type); this.removeProp(p); if (own) this.onLost?.(p); break; }
  }

  groundOf(x: number, z: number): number {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    return this.chunk(cx, cz).ground[(z - cz * CS) * CS + (x - cx * CS)];
  }
  isWater(x: number, z: number) { return this.groundOf(x, z) < SEA; }

  /** Top surface under a point, looking down from y. */
  floorAt(x: number, y: number, z: number): number {
    const bx = Math.floor(x), bz = Math.floor(z);
    for (let k = Math.min(H - 1, Math.floor(y + 0.01) - 1); k >= 0; k--) if (this.get(bx, k, bz)) return k + 1;
    return 0;
  }

  /** Height of the lowest block above a standing figure, or H under open sky. */
  ceilingAt(x: number, y: number, z: number): number {
    const bx = Math.floor(x), bz = Math.floor(z);
    for (let k = Math.floor(y + 0.05) + 2; k < H; k++) if (this.get(bx, k, bz)) return k;
    return H;
  }

  /** The prop in a column. With y, the one nearest to that height (cave and surface can share a column once the player builds). */
  propAt(x: number, z: number, y?: number): Prop | undefined {
    let best: Prop | undefined;
    for (const p of this.chunk(Math.floor(x / CS), Math.floor(z / CS)).props) if (p.x === x && p.z === z) { if (y === undefined) return p; if (!best || Math.abs(p.y - y) < Math.abs(best.y - y)) best = p; }
    return best;
  }
  addProp(type: PropType, x: number, y: number, z: number, rot = 0): Prop {
    const c = this.chunk(Math.floor(x / CS), Math.floor(z / CS)), p = this.make(type, x, y, z, rot);
    for (const q of c.props) if (q.x === x && q.z === z && Math.abs(q.y - y) < 1) { this.removeProp(q); break; }
    c.props.push(p); c.propsDirty = true; this.addedProps.push([type, x, y, z, rot & 3]); this.tell(['a', type, x, y, z, rot & 3]); if (FENCY.has(type)) this.refence(x, y, z); if (type === 'stringpost') this.relink(x, z);
    return p;
  }
  removeProp(p: Prop) {
    const c = this.chunk(Math.floor(p.x / CS), Math.floor(p.z / CS)), n = c.props.length;
    c.props = c.props.filter(q => q !== p); if (c.props.length === n) return; c.propsDirty = true; if (FENCY.has(p.type)) this.refence(p.x, p.y, p.z);
    const i = this.addedProps.findIndex(a => a[1] === p.x && a[2] === p.y && a[3] === p.z && a[0] === p.type);
    if (i >= 0) this.addedProps.splice(i, 1); else this.goneProps.add(p.x + ',' + p.z); this.tell(['r', p.type, p.x, p.y, p.z, i >= 0 ? 1 : 0]); if (p.type === 'stringpost') this.relink(p.x, p.z);
  }
  /** the fences next to a change are drawn anew */
  private refence(x: number, y: number, z: number) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = this.chunks.get(Math.floor((x + i) / CS) + ',' + Math.floor((z + j) / CS)); if (n && !n.propsDirty && n.props.some(p => p.type === 'fence' && Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 2 && Math.abs(p.y - y) < 2)) n.propsDirty = true; } }
  /** Where a fence reaches out to. Eight ways, two bits each: 0 nothing, 1 level, 2 one step up, 3 one step down. */
  fenceJoin(p: Prop): number {
    let m = 0, n = 0; const at = (i: number, j: number): number => { const X = p.x + i, Z = p.z + j; for (const [d, v] of [[0, 1], [1, 2], [-1, 3]]) { const q = this.propAt(X, Z, p.y + d); if (q && q.y === p.y + d && FENCY.has(q.type)) return v; } return 0; };
    for (let k = 0; k < 4; k++) { const v = at(WAYS[k][0], WAYS[k][1]); if (v) { m |= v << (k * 2); n++; } }
    for (let k = 4; k < 8; k++) { const [i, j] = WAYS[k]; if (at(i, 0) || at(0, j)) continue; const v = at(i, j); if (v) { m |= v << (k * 2); n++; } } // across a corner, when nothing else closes it
    if (n < 2) for (let k = 0; k < 4 && n < 2; k++) { if ((m >> (k * 2)) & 3) continue; const id = this.get(p.x + WAYS[k][0], p.y, p.z + WAYS[k][1]); if (id && (!n || (m >> ((k ^ 1) * 2)) & 3)) { m |= 1 << (k * 2); n++; } } // the end of a row leans on a wall
    return m;
  }
  /** Strings of lanterns hang by themselves between posts up to 7 cells apart: each post reaches for its two nearest neighbours further along. */
  private linksOf(x: number, y: number, z: number): [number, number, number][] {
    const l: [number, number, number][] = []; for (const a of this.addedProps) { if (a[0] !== 'stringpost') continue; const dx = a[1] - x, dz = a[3] - z, d = Math.hypot(dx, dz); if (d > 1.5 && d < 7.6 && Math.abs(a[2] - y) < 4 && (dx > 0 || (dx === 0 && dz > 0))) l.push([dx, a[2] - y, dz]); }
    return l.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])).slice(0, 2);
  }
  private relink(x: number, z: number) {
    for (const a of this.addedProps) if (a[0] === 'stringpost' && Math.hypot(a[1] - x, a[3] - z) < 8) { const c = this.chunks.get(Math.floor(a[1] / CS) + ',' + Math.floor(a[3] / CS)), p = c?.props.find(q => q.type === 'stringpost' && q.x === a[1] && q.y === a[2] && q.z === a[3]); if (c && p) { p.links = this.linksOf(p.x, p.y, p.z); c.propsDirty = true; } }
  }
  /** Bring back saved changes. Best called before the first chunk exists; loaded chunks are rebuilt. */
  restore(edits: Edit[] = [], props: Added[] = [], gone: [number, number][] = []) {
    this.edits.clear(); this.editsBy.clear(); this.goneProps.clear();
    for (const q of edits) { const e: Edit = [q[0], q[1], q[2], q[3]], ck = Math.floor(e[0] / CS) + ',' + Math.floor(e[2] / CS), l = this.editsBy.get(ck); this.edits.set(e[0] + ',' + e[1] + ',' + e[2], e); if (l) l.push(e); else this.editsBy.set(ck, [e]); }
    this.addedProps = props.map(a => [...a] as Added);
    for (const g of gone) this.goneProps.add(g[0] + ',' + g[1]);
    for (const c of this.chunks.values()) Object.assign(c, this.generate(c.cx, c.cz)); // same chunk objects: the renderer holds on to them
  }

  /** How far out a spot lies, in five rings: what walks there and what is buried there get better with each. The rings grew with the worlds. */
  zone(x: number, z: number): number { const d = Math.hypot(x - HOME, z - HOME), R = this.gen > 10 ? RINGS : null; if (!R) return clamp(1 + Math.floor(d / (this.gen < 6 ? 85 : 190)), 1, 5); let t = 1; for (const r of R) if (d >= r) t++; return t; }
  /** Buildings whose footprint is within radius, nearest first. Cheap: needs no chunks. */
  structures(x: number, z: number, radius: number): Structure[] { return inEve(x, z) ? this.eve.around(x, z, radius) : inDream(x, z) || this.flat ? [] : inAbyss(x, z) ? [this.plan.abyss().s] : this.plan.around(x, z, radius); }
  beaconFor(x: number, z: number): Structure { if (inEve(x, z)) [x, z] = fromEve(x, z); return inAbyss(x, z) ? this.plan.abyss().s : this.plan.beacon(x, z); }
  /** Hollow Keep, Drowned Galleon, Dragon Nest, in that order. */
  landmarks(): Structure[] { return this.plan.landmarks(); }
  touchProp(p: Prop) { this.chunk(Math.floor(p.x / CS), Math.floor(p.z / CS)).propsDirty = true; }

  /** A dry, open meadow cell to start on, near the middle of region 0,0. */
  findSpawn(): [number, number, number] {
    if (!this.spawn) {
      let best: [number, number, number] = [HOME + 0.5, this.genHeight(HOME, HOME), HOME + 0.5], cost = 1e9;
      for (let r = 0; r < 10; r += 2) for (let a = 0; a < 8; a++) {
        const x = HOME + Math.round(Math.cos(a / 8 * 6.283) * r), z = HOME + Math.round(Math.sin(a / 8 * 6.283) * r), h = this.genHeight(x, z); if (h <= SEA) continue;
        let c = r * 0.2; for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) c += Math.abs(this.genHeight(x + i, z + j) - h);
        if (c < cost) { cost = c; best = [x + 0.5, h, z + 0.5]; }
      }
      this.spawn = best;
    }
    return [...this.spawn];
  }
}
