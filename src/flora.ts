// What wild plants, trees and odd rocks give, and how they behave when hit. Read by game.ts; the shapes live in plants.ts, where they grow is decided in world.ts (wild and wildNew).
import type { ItemId } from './api';
import { CROPS, CROP_IDS, NEW } from './crops';
export interface Plant { /** needs an axe, falls with a crash */ tree?: boolean; /** needs a pick */ rock?: boolean; /** item, least, most, chance (1 when left out) */ gives: [ItemId, number, number, number?][]; /** F picks this without breaking it; grows back after so many days */ pick?: { label: string; gives: [ItemId, number, number]; days: number }; /** colours of the bits that fly off */ bits?: string[] }
export const FLORA: Record<string, Plant> = {
  /* ---------- 6.0, Yesterday ---------- */
  yesterbloom: { gives: [['yesterlight', 1, 2]], pick: { label: 'Take the light', gives: ['yesterlight', 1, 2], days: 1 }, bits: ['#ffce5c', '#fff3c0', '#f0983c'] },
  /* ---------- 5.4 ---------- */
  canopy: { gives: [['fiber', 2, 4], ['elder_seed', 1, 1, 0.14], ['apple', 1, 1, 0.3]], bits: ['#56a078', '#a3cf8c', '#2f7468'] },
  parasol: { tree: true, gives: [['wood', 3, 5], ['sapling', 1, 1, 0.5]], bits: ['#56a078', '#a3cf8c', '#8d7468'] },
  kelp: { gives: [['fiber', 2, 3]], bits: ['#6f9a52', '#3f6f4a'] },
  coral: { gives: [['shell', 1, 1, 0.5], ['sand', 1, 2]], bits: ['#e2788a', '#ffd79a', '#d3bcf4'] },
  /* ---------- 6.2, The Unburied ---------- */
  gravestone: { rock: true, gives: [['stone', 1, 3], ['coin', 1, 3, 0.2]], bits: ['#a2a89c', '#757c76', '#6f8c58'] },
  crypt: { rock: true, gives: [['stone', 8, 12], ['coin', 6, 14], ['bone', 1, 3], ['light_shard', 1, 1, 0.5]], bits: ['#949a92', '#4b4657', '#b4b9aa'] },
  bonewood: { tree: true, gives: [['wood', 3, 5], ['bone', 1, 1, 0.35]], bits: ['#dcd6c6', '#b5ad9f'] },
  spiderlily: { gives: [['fiber', 1, 1], ['shadow_dust', 1, 1, 0.08]], bits: ['#d21f3c', '#ff5a6c'] },
  gravecandle: { gives: [['resin', 1, 1, 0.6]], bits: ['#efe6d2', '#8ff5e6'] },
  opengrave: { gives: [['bone', 1, 2], ['coin', 1, 4, 0.4]], bits: ['#5b4750', '#6c5660', '#8a6a54'] },
  gravelamp: { rock: true, gives: [['iron', 1, 1, 0.5], ['resin', 1, 1, 0.5]], bits: ['#4b4657', '#8ff5e6'] },
  /* ---------- The Tanglewild ---------- */
  palm: { tree: true, gives: [['wood', 2, 3], ['palm_log', 1, 1], ['coconut', 1, 2]], pick: { label: 'Shake down a coconut', gives: ['coconut', 1, 1], days: 3 }, bits: ['#7ed070', '#3aa562', '#d3a87c'] },
  junglegiant: { tree: true, gives: [['wood', 9, 12], ['fiber', 3, 5], ['resin', 1, 2, 0.6]], bits: ['#57b95f', '#1f7a56', '#96d868', '#7d5f58'] },
  mangotree: { tree: true, gives: [['wood', 3, 4], ['mango', 2, 4]], pick: { label: 'Pick mangoes', gives: ['mango', 1, 3], days: 3 }, bits: ['#ffb03c', '#4aa552', '#1f6a4a'] },
  bamboo: { tree: true, gives: [['bamboo', 3, 5]], bits: ['#9cc858', '#eaf0a0', '#5f9f50'] },
  banyan: { tree: true, gives: [['wood', 8, 10], ['fiber', 2, 4], ['resin', 1, 2, 0.5]], bits: ['#62a86a', '#2a6e58', '#8a6f68'] },
  fern: { gives: [['fiber', 1, 1, 0.6]], bits: ['#56bd62', '#9be070'] },
  bigleaf: { gives: [['fiber', 1, 2]], bits: ['#3fb06a', '#a8ea84'] },
  orchid: { gives: [['fiber', 1, 1], ['light_shard', 1, 1, 0.06]], bits: ['#ff8ad0', '#f0e0ff'] },
  /* ---------- Candle Fen ---------- */
  mangrove: { tree: true, gives: [['wood', 3, 5], ['shell', 1, 1, 0.25]], bits: ['#86aa62', '#3c6a4e', '#7c6a66'] },
  candletree: { tree: true, gives: [['wood', 2, 3], ['resin', 1, 2], ['coal', 1, 1]], bits: ['#fff3dc', '#ffb648', '#d3bba4'] },
  bogstump: { tree: true, gives: [['wood', 1, 2], ['mushroom', 1, 2], ['resin', 1, 1, 0.3]], bits: ['#93b45c', '#7d6664'] },
  cattail: { gives: [['fiber', 1, 2]], bits: ['#a8b45c', '#8a4f3c'] },
  candlelily: { gives: [['resin', 1, 1, 0.5], ['fiber', 1, 1]], bits: ['#fff3e0', '#ffb648'] },
  reedfire: { gives: [['fiber', 1, 1], ['stardust', 1, 1, 0.12]], bits: ['#6fe8ff', '#8fffb0'] },
  /* ---------- Lion's Gold ---------- */
  thorntree: { tree: true, gives: [['wood', 3, 4], ['resin', 1, 1, 0.4]], bits: ['#a3ae4c', '#d3cc62', '#8f6a58'] },
  bottletree: { tree: true, gives: [['wood', 5, 7], ['fiber', 1, 3]], bits: ['#dcaa8c', '#8ab05a', '#ff8fa0'] },
  antspire: { rock: true, gives: [['mud', 2, 3], ['coin', 1, 4, 0.35], ['resin', 1, 1, 0.3]], bits: ['#c9805a', '#e09c6c'] },
  goldgrass: { gives: [['fiber', 1, 1, 0.6]], bits: ['#f6dc7c', '#cf9640'] },
  aloe: { gives: [['fiber', 1, 2], ['gel', 1, 1, 0.5]], bits: ['#6fb8a0', '#ff8a4a'] },
  thistle: { gives: [['fiber', 1, 2]], bits: ['#9a62d8', '#8fb47c'] },
  /* ---------- Underlight Grove ---------- */
  gianthood: { tree: true, gives: [['shroom_block', 3, 5], ['shroom_stem', 2, 3], ['spore', 1, 2, 0.6]], bits: ['#6652bc', '#8ff6f0', '#e6dcec'] },
  tallcap: { tree: true, gives: [['glowcap', 1, 3], ['shroom_stem', 1, 1], ['spore', 1, 1, 0.4]], pick: { label: 'Pick a glowcap', gives: ['glowcap', 1, 1], days: 2 }, bits: ['#9fe8ff', '#8478e0'] },
  squatcap: { tree: true, gives: [['mushroom', 2, 3], ['spore', 1, 2], ['shroom_block', 1, 1]], bits: ['#c066a4', '#ffe0f0'] },
  podtree: { tree: true, gives: [['wood', 3, 4], ['stardust', 1, 1, 0.4], ['resin', 1, 2]], bits: ['#ffb45a', '#7ff0d8', '#3d5a96'] },
  moontree: { tree: true, gives: [['wood', 3, 4], ['starfruit', 1, 2], ['stardust', 1, 2, 0.6]], pick: { label: 'Pick a starfruit', gives: ['starfruit', 1, 1], days: 5 }, bits: ['#ffe07a', '#e4e4f6', '#6f82cc'] },
  glowpatch: { gives: [['glowcap', 1, 2]], pick: { label: 'Pick glowcaps', gives: ['glowcap', 1, 1], days: 2 }, bits: ['#7fe8ff', '#f4ffff'] },
  puffball: { gives: [['spore', 1, 2]], bits: ['#c8a8ff', '#fff0ff', '#f0e6f4'] },
  singbell: { gives: [['fiber', 1, 1], ['stardust', 1, 1, 0.15]], bits: ['#86d0f0', '#ffe08a'] },
  /* ---------- The Shardlands ---------- */
  crystaltree: { rock: true, gives: [['crystal_shard', 3, 5], ['stone', 1, 2]], bits: ['#c8a4ff', '#9fd8ff', '#ffb0e8'] },
  glasswillow: { tree: true, gives: [['wood', 2, 3], ['crystal_shard', 1, 2], ['glass', 1, 2]], bits: ['#a8ecff', '#ffd0f0', '#dfe6f8'] },
  shards: { rock: true, gives: [['crystal_shard', 1, 2]], bits: ['#d8b8ff', '#8fd8ff'] },
  geode: { rock: true, gives: [['crystal_shard', 1, 3], ['stone', 2, 3], ['diamond', 1, 1, 0.08]], bits: ['#7c84a8', '#f0d0ff'] },
  frostbush: { gives: [['frostberry', 1, 3], ['seed_frostberry', 1, 1, 0.35]], pick: { label: 'Pick frostberries', gives: ['frostberry', 1, 3], days: 2 }, bits: ['#6fc8ff', '#f0f6ff'] },
  /* ---------- Cinder Reach ---------- */
  chartree: { tree: true, gives: [['coal', 1, 3], ['resin', 1, 2, 0.6], ['wood', 1, 1]], bits: ['#3c3440', '#ff7a2a', '#ffc45a'] },
  emberbloom: { gives: [['resin', 1, 1], ['emberpepper', 1, 1, 0.3], ['seed_emberpepper', 1, 1, 0.15]], bits: ['#ff9a3a', '#f04a2c'] },
  emberfern: { gives: [['fiber', 1, 1, 0.6], ['coal', 1, 1, 0.15]], bits: ['#ff7a2e', '#4a3e4a'] },
  ashbones: { rock: true, gives: [['bone', 2, 4], ['horn', 1, 1, 0.25], ['coal', 1, 1, 0.4]], bits: ['#d8ccc4', '#a89a9c'] },
  cinderrock: { rock: true, gives: [['stone', 3, 5], ['coal', 1, 2], ['obsidian', 1, 1, 0.12]], bits: ['#4a4152', '#8a7c8c', '#ff7a2e'] },
  tarbubble: { gives: [['coal', 1, 1], ['resin', 1, 1, 0.4]], bits: ['#2c2434', '#4c4060'] },
  /* ---------- new guests in the old lands ---------- */
  honeytree: { tree: true, gives: [['wood', 3, 4], ['honey', 2, 3]], pick: { label: 'Take some honey', gives: ['honey', 1, 2], days: 3 }, bits: ['#ffc65a', '#d98f3c', '#5fa862'] },
  pumpkinvine: { gives: [['pumpkin', 1, 1], ['seed_pumpkin', 1, 2, 0.5]], pick: { label: 'Pick a pumpkin', gives: ['pumpkin', 1, 1], days: 4 }, bits: ['#ff9a3c', '#5fa04e'] },
  trufflemound: { gives: [['truffle', 1, 2]], bits: ['#6a4650', '#3a2c38'] },
};
/* ---------- 6.13, wild crops: where every seed comes from ---------- */
for (const id of CROP_IDS) { const q = NEW[id], seed = `seed_${id}` as ItemId; FLORA['wild_' + id] = { gives: [[seed, 1, 2], [id, 1, 1, 0.6]], pick: { label: `Gather wild ${CROPS[id].name}`, gives: [seed, 1, 2], days: 3 }, bits: q ? [q.a, q.b, q.l[1]] : ['#8fbf6a', '#ffce5c', '#e9d6ab'] }; }
