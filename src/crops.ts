// Everything a garden can hold (6.13): what grows, where it grows wild, and what the kitchen makes of it. Data only; farm.ts grows it, cropshapes.ts draws it, world.ts scatters it.
export type CropId = 'puffwheat' | 'sunroot' | 'emberpepper' | 'moonmelon' | 'pumpkin' | 'frostberry' | 'frostkale'
  | 'rice' | 'corn' | 'carrot' | 'potato' | 'tomato' | 'onion' | 'cabbage' | 'strawberry' | 'eggplant' | 'sugarcane' | 'cotton' | 'grape' | 'pineapple' | 'coffee'
  | 'starbean' | 'crystalbeet' | 'ghostradish' | 'cinderbulb' | 'sleepbell';
export type DishId = 'sugar' | 'steamed_rice' | 'nasi_goreng' | 'rice_ball' | 'roast_corn' | 'popcorn' | 'baked_potato' | 'tomato_soup' | 'cabbage_rolls' | 'garden_stew' | 'strawberry_cake' | 'grape_juice' | 'pineapple_skewer' | 'coffee_cup' | 'star_dumplings' | 'crystal_borscht' | 'ghost_pickles' | 'cinder_noodles' | 'sleepbell_milk';
type Season = 'spring' | 'summer' | 'autumn' | 'winter' | 'starveil';
type Land = 'meadow' | 'forest' | 'desert' | 'snow' | 'blossom' | 'jungle' | 'marsh' | 'savanna' | 'glowwood' | 'crystal' | 'ash' | 'grave';
/** Two days of the game from seed to harvest, in seconds of light. */
export const GROW = 1080;
export interface Crop { name: string; yields: number; /** its seasons: one more per plant */ best: Season[]; /** where it grows by itself */ wild: Land[] }
export const CROPS: Record<CropId, Crop> = {
  puffwheat: { name: 'puffwheat', yields: 4, best: ['spring', 'summer'], wild: ['meadow'] },
  sunroot: { name: 'sunroot', yields: 3, best: ['spring'], wild: ['meadow', 'savanna'] },
  emberpepper: { name: 'ember pepper', yields: 3, best: ['summer'], wild: ['desert', 'ash'] },
  moonmelon: { name: 'moon melon', yields: 2, best: ['summer'], wild: ['blossom'] },
  pumpkin: { name: 'pumpkin', yields: 2, best: ['autumn'], wild: ['forest'] },
  frostberry: { name: 'frostberry', yields: 4, best: ['winter'], wild: ['snow'] },
  frostkale: { name: 'frostkale', yields: 3, best: ['autumn', 'winter'], wild: ['snow'] },
  rice: { name: 'rice', yields: 4, best: ['spring', 'summer'], wild: ['marsh'] },
  corn: { name: 'corn', yields: 3, best: ['summer'], wild: ['meadow', 'savanna'] },
  carrot: { name: 'carrot', yields: 3, best: ['spring', 'autumn'], wild: ['meadow'] },
  potato: { name: 'potato', yields: 4, best: ['autumn'], wild: ['forest'] },
  tomato: { name: 'tomato', yields: 3, best: ['summer'], wild: ['savanna'] },
  onion: { name: 'onion', yields: 3, best: ['spring'], wild: ['desert', 'forest'] },
  cabbage: { name: 'cabbage', yields: 2, best: ['autumn'], wild: ['meadow'] },
  strawberry: { name: 'strawberry', yields: 4, best: ['spring'], wild: ['blossom', 'forest'] },
  eggplant: { name: 'eggplant', yields: 2, best: ['summer'], wild: ['jungle'] },
  sugarcane: { name: 'sugar cane', yields: 3, best: ['summer'], wild: ['marsh', 'jungle'] },
  cotton: { name: 'cotton', yields: 3, best: ['summer', 'autumn'], wild: ['savanna', 'desert'] },
  grape: { name: 'grapes', yields: 3, best: ['autumn'], wild: ['blossom'] },
  pineapple: { name: 'pineapple', yields: 1, best: ['summer'], wild: ['jungle'] },
  coffee: { name: 'coffee', yields: 3, best: ['spring', 'autumn'], wild: ['jungle'] },
  starbean: { name: 'starbeans', yields: 3, best: ['starveil', 'spring'], wild: ['crystal'] },
  crystalbeet: { name: 'crystal beet', yields: 2, best: ['winter', 'starveil'], wild: ['crystal'] },
  ghostradish: { name: 'ghost radish', yields: 3, best: ['autumn', 'starveil'], wild: ['glowwood', 'grave'] },
  cinderbulb: { name: 'cinderbulb', yields: 2, best: ['summer'], wild: ['ash'] },
  sleepbell: { name: 'sleepbell', yields: 2, best: ['starveil', 'autumn'], wild: ['glowwood', 'marsh'] },
};
export const CROP_IDS = Object.keys(CROPS) as CropId[];
/** How long the first seven took before 6.13, to carry half-grown gardens over. */
export const OLD_SECS: Partial<Record<CropId, number>> = { puffwheat: 260, sunroot: 340, emberpepper: 430, moonmelon: 560, pumpkin: 480, frostberry: 300, frostkale: 320 };
/** What grows wild in a land. */
export const WILD_IN: Record<string, CropId[]> = {};
for (const id of CROP_IDS) for (const b of CROPS[id].wild) (WILD_IN[b] ??= []).push(id);

export type Shape = 'root' | 'bulb' | 'tall' | 'grain' | 'cane' | 'bush' | 'low' | 'head' | 'vine' | 'crown' | 'bell';
/** a: the fruit, b: its lit side, l: leaves dark and light, glow: how much it shines */
export interface Looks { shape: Shape; a: string; b: string; l: [string, string]; glow?: number; food: boolean; heal?: number; desc: string; seed: string }
export const NEW: Partial<Record<CropId, Looks>> = {
  rice: { shape: 'grain', a: '#e6cf86', b: '#fbf0c4', l: ['#5f9a4c', '#9cc860'], food: false, desc: 'Small, white and never alone.', seed: 'Likes wet feet.' },
  corn: { shape: 'tall', a: '#f5bd3c', b: '#ffe488', l: ['#4b8a45', '#85bb58'], food: true, heal: 2, desc: 'All ears.', seed: 'Plant in company. It gossips.' },
  carrot: { shape: 'root', a: '#f08330', b: '#ffae62', l: ['#3f8a46', '#7cc05a'], food: true, heal: 3, desc: 'Ask a rabbit.', seed: 'Most of it happens where you cannot see.' },
  potato: { shape: 'bulb', a: '#c89a5c', b: '#e6c288', l: ['#477d45', '#78ad5a'], food: true, heal: 1, desc: 'Plain, loyal, and good at everything.', seed: 'It already has eyes. It is waiting.' },
  tomato: { shape: 'bush', a: '#dc3f34', b: '#ff8163', l: ['#3d7d44', '#70ad52'], food: true, heal: 3, desc: 'A fruit, if you want an argument.', seed: 'Give it a stick and some sun.' },
  onion: { shape: 'bulb', a: '#c56f7d', b: '#eeb3ac', l: ['#58964f', '#93c466'], food: true, heal: 1, desc: 'It is not sad. You are.', seed: 'Thin, black and patient.' },
  cabbage: { shape: 'head', a: '#9cc76a', b: '#d6eba0', l: ['#4f8f4a', '#86b85a'], food: true, heal: 3, desc: 'A whole book of leaves. No plot.', seed: 'Needs room to think.' },
  strawberry: { shape: 'low', a: '#dd3448', b: '#ff7f7c', l: ['#3f8a46', '#7cbc58'], food: true, heal: 2, desc: 'Wears its seeds on the outside. Very confident.', seed: 'Keep an eye on the birds.' },
  eggplant: { shape: 'bush', a: '#5b3a86', b: '#9a6fca', l: ['#4b7f4c', '#7aa95c'], food: true, heal: 2, desc: 'Has nothing to do with eggs. Nobody has told it.', seed: 'Likes it warm and a little damp.' },
  sugarcane: { shape: 'cane', a: '#b9c46a', b: '#e4e9a4', l: ['#4f9650', '#90c862'], food: false, desc: 'Sweet all the way through.', seed: 'Push it in and step back.' },
  cotton: { shape: 'bush', a: '#f4f1ea', b: '#ffffff', l: ['#6d7d48', '#9aa962'], food: false, desc: 'A very small cloud with a very hard middle.', seed: 'Wool, without the sheep.' },
  grape: { shape: 'vine', a: '#75408f', b: '#b07ad0', l: ['#4f8a48', '#8cba5c'], food: true, heal: 3, desc: 'One is never one.', seed: 'Brings its own fence.' },
  pineapple: { shape: 'crown', a: '#e0a034', b: '#ffd36a', l: ['#3f8a5a', '#78bd70'], food: true, heal: 5, desc: 'Dressed for a fight. Sweet about it.', seed: 'Worth the scratches.' },
  coffee: { shape: 'bush', a: '#b8383a', b: '#ef7660', l: ['#2f6b45', '#549a5c'], food: false, desc: 'Red now. Brown later. Awake forever.', seed: 'It is already impatient.' },
  starbean: { shape: 'vine', a: '#ffe27a', b: '#fff8cf', l: ['#4a78a8', '#86b8dc'], glow: 1.6, food: true, heal: 3, desc: 'Five in a pod. Each one remembers a different night.', seed: 'Hums when it is dark.' },
  crystalbeet: { shape: 'bulb', a: '#a06ae6', b: '#e0c0ff', l: ['#5b6fb4', '#a4b8f0'], glow: 1.35, food: true, heal: 4, desc: 'Crunches. Should it crunch like that?', seed: 'Rings if you drop it.' },
  ghostradish: { shape: 'root', a: '#d8eef0', b: '#ffffff', l: ['#4f8f96', '#8fd6cc'], glow: 1.25, food: true, heal: 3, desc: 'You can almost see through it. It can see through you.', seed: 'Sometimes the packet is empty. Plant it anyway.' },
  cinderbulb: { shape: 'bulb', a: '#e2552c', b: '#ffb04e', l: ['#5a4650', '#8f6a62'], glow: 1.5, food: true, heal: 3, desc: 'Peel it with gloves.', seed: 'Warm. Do not keep near paper.' },
  sleepbell: { shape: 'bell', a: '#6f7ee0', b: '#c0caff', l: ['#466f74', '#7ba79c'], glow: 1.25, food: false, desc: 'Rings so quietly that you yawn instead of hearing it.', seed: 'Plant it and do not wait up.' },
};
export type Vessel = 'bowl' | 'plate' | 'cup' | 'stick' | 'cake' | 'pile';
export interface Dish { name: string; desc: string; heal: number; v: Vessel; c: [string, string, string]; /** [how many, what goes in] */ from: [number, Record<string, number>][]; stack?: number; raw?: boolean }
export const DISHES: Record<DishId, Dish> = {
  sugar: { name: 'Sugar', desc: 'The reason for most cakes.', heal: 1, v: 'pile', c: ['#ffffff', '#e8edf6', '#c6d0e2'], from: [[2, { sugarcane: 1 }]], stack: 99, raw: true },
  steamed_rice: { name: 'Steamed rice', desc: 'Goes with everything. Argues with nothing.', heal: 5, v: 'bowl', c: ['#ffffff', '#f1ead8', '#ffffff'], from: [[1, { rice: 2 }]], stack: 20 },
  nasi_goreng: { name: 'Nasi goreng', desc: 'Yesterday\'s rice, today\'s best idea. Hits harder.', heal: 12, v: 'plate', c: ['#d98a3c', '#ffe27a', '#7cbc58'], from: [[1, { rice: 2, egg: 1, onion: 1, emberpepper: 1 }]] },
  rice_ball: { name: 'Travel rice', desc: 'Wrapped in a leaf, made for a pocket. Walks faster than you.', heal: 8, v: 'pile', c: ['#ffffff', '#e9e4d6', '#3f8a46'], from: [[2, { rice: 2, fish_minnow: 1 }], [2, { rice: 2, fish_perch: 1 }]], stack: 20 },
  roast_corn: { name: 'Roast corn', desc: 'Turn it once. Burn your fingers once.', heal: 5, v: 'stick', c: ['#f5bd3c', '#a8662a', '#ffe488'], from: [[1, { corn: 1 }]], stack: 20 },
  popcorn: { name: 'Popcorn', desc: 'Stand back. Then stand closer.', heal: 4, v: 'cup', c: ['#fff6d6', '#dc3f34', '#ffe488'], from: [[2, { corn: 1, sugar: 1 }]], stack: 30 },
  baked_potato: { name: 'Baked potato', desc: 'Too hot. Still too hot. Gone.', heal: 6, v: 'pile', c: ['#c89a5c', '#8a5f3c', '#ffe9a0'], from: [[1, { potato: 1 }]], stack: 20 },
  tomato_soup: { name: 'Tomato soup', desc: 'For rain, for winter, for no reason.', heal: 9, v: 'bowl', c: ['#dc3f34', '#ff8163', '#7cbc58'], from: [[1, { tomato: 2, onion: 1 }]] },
  cabbage_rolls: { name: 'Cabbage rolls', desc: 'Meat, tucked in for the night.', heal: 11, v: 'plate', c: ['#9cc76a', '#d6eba0', '#c8503f'], from: [[1, { cabbage: 1, meat: 1, rice: 1 }]] },
  garden_stew: { name: 'Garden stew', desc: 'Everything that was ripe, and it all gets along.', heal: 13, v: 'bowl', c: ['#a8582e', '#f08330', '#7cbc58'], from: [[2, { eggplant: 1, tomato: 1, carrot: 1, potato: 1 }]] },
  strawberry_cake: { name: 'Strawberry cake', desc: 'Nobody has ever cut it evenly.', heal: 12, v: 'cake', c: ['#fff6ec', '#f0c88a', '#dd3448'], from: [[1, { strawberry: 3, puffwheat: 2, sugar: 2, egg: 1 }]] },
  grape_juice: { name: 'Grape juice', desc: 'You may use your feet. Do not tell anybody.', heal: 6, v: 'cup', c: ['#75408f', '#e6ddf0', '#b07ad0'], from: [[2, { grape: 3 }]] },
  pineapple_skewer: { name: 'Pineapple skewers', desc: 'Sweet, salt and smoke, in that order.', heal: 12, v: 'stick', c: ['#ffd36a', '#a85a34', '#e0a034'], from: [[2, { pineapple: 1, meat: 2 }], [2, { pineapple: 1, poultry: 2 }]] },
  coffee_cup: { name: 'Coffee', desc: 'You can hear colours. They are also in a hurry.', heal: 3, v: 'cup', c: ['#4b2e28', '#f1e8d2', '#8a5a3c'], from: [[1, { coffee: 2 }], [2, { coffee: 2, milk: 1, sugar: 1 }]] },
  star_dumplings: { name: 'Star dumplings', desc: 'Each one has a small light inside. Chew politely.', heal: 12, v: 'plate', c: ['#fff3d0', '#ffe27a', '#86b8dc'], from: [[1, { starbean: 3, puffwheat: 1, cabbage: 1 }]] },
  crystal_borscht: { name: 'Crystal borscht', desc: 'Purple to the last spoon, and then so are you.', heal: 12, v: 'bowl', c: ['#a06ae6', '#e0c0ff', '#ffffff'], from: [[1, { crystalbeet: 2, potato: 1, milk: 1 }]] },
  ghost_pickles: { name: 'Ghost pickles', desc: 'The jar was full a minute ago.', heal: 7, v: 'cup', c: ['#d8eef0', '#9fd8d0', '#ffffff'], from: [[2, { ghostradish: 2, onion: 1 }]], stack: 20 },
  cinder_noodles: { name: 'Cinder noodles', desc: 'Eat them before they eat the bowl. No cold gets in.', heal: 13, v: 'bowl', c: ['#e2552c', '#ffd98a', '#7cbc58'], from: [[1, { cinderbulb: 1, puffwheat: 2, egg: 1 }]] },
  sleepbell_milk: { name: 'Sleepbell milk', desc: 'A lullaby you can drink. You mend, and wake light.', heal: 14, v: 'cup', c: ['#c0caff', '#f1e8d2', '#6f7ee0'], from: [[1, { sleepbell: 1, milk: 1, honey: 1 }]] },
};
export const DISH_IDS = Object.keys(DISHES) as DishId[];
