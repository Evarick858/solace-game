// Every item, every recipe, and the rules for moving stacks around. No DOM and no three.js in here.
import { B, BIOME_NAME } from './world';
import { CORE_COLOR, TIER_KEY } from './api';
import { CROPS, CROP_IDS, CropId, DISHES, DISH_IDS, NEW } from './crops';
import { SETS, SET_IDS, SLOTS4, nothingOn, pieceDef, pieceId } from './armor';
import type { CoreId, Inventory, ItemDef, ItemId, Recipe, SetId, Stack, Station, Tier, WeaponClass } from './api';

export const SLOTS = 40, HOTBAR = 8;
export const CLASSES: WeaponClass[] = ['sword', 'dagger', 'axe', 'spear', 'bow', 'pick', 'hoe', 'sickle'];
/** Looked up by name because world.ts may gain these ids later. */
const blk = (name: string): number | undefined => (B as Record<string, number>)[name];

const defs = {} as Record<ItemId, ItemDef>;
const def = (id: ItemId, name: string, kind: ItemDef['kind'], desc: string, more: Partial<ItemDef> = {}) => { defs[id] = { id, name, desc, kind, stack: 99, ...more }; };

/* ---------- materials ---------- */
def('wood', 'Wood', 'material', 'Smells like a good idea.');
def('stone', 'Stone', 'material', 'Older than you. Heavier, too.');
def('soil', 'Soil', 'block', 'A small piece of home.', { block: B.dirt });
def('sand', 'Sand', 'block', 'Already in your boots.', { block: B.sand });
def('snow', 'Snow', 'block', 'Keeps well, if nobody hugs it.', { block: B.snow });
def('coal', 'Coal', 'material', 'Sleeping fire. Wake it gently.');
def('copper', 'Copper ore', 'material', 'Warm orange, eager to please.');
def('iron', 'Iron ore', 'material', 'Honest metal. No jokes about it.');
def('obsidian', 'Obsidian', 'material', 'Night that forgot how to flow.');
def('diamond', 'Diamond', 'material', 'Very patient coal.');
def('gel', 'Slime gel', 'material', 'It wobbles when you laugh.');
def('bone', 'Bone', 'material', 'The owner has stopped asking for it.');
def('fiber', 'Fiber', 'material', 'Grass with ambition.');
def('wool', 'Wool', 'material', 'Freely given. Mostly.');
def('shadow_dust', 'Shadow dust', 'material', 'What the Dark leaves when it runs.');
def('light_shard', 'Light shard', 'material', 'Hums softly. Lumi hums back.');
def('dragon_scale', 'Dragon scale', 'material', 'Still hot. Still a little angry.');
def('warden_link', 'Warden\'s link', 'material', 'One link of a very long chain. It pulls, gently. For Ashura.');
def('drowned_pearl', 'Drowned pearl', 'material', 'Hold it to your ear. No, do not. For Skyreach.');
def('dragon_heart', 'Dragon\'s heart', 'material', 'It has not been told. For Heatstrike.');
def('first_light', 'First light', 'material', 'What was left when the Dark let go. For Dawnpiercer.');
def('coin', 'Coin', 'material', 'Old kings on one side, a goose on the other.', { stack: 999 });

/* ---------- food: heal is counted in half hearts ---------- */
def('berries', 'Berries', 'food', 'Sweet, and only slightly squashed.', { heal: 1, stack: 30 });
def('apple', 'Apple', 'food', 'Crisp as a clear morning.', { heal: 2, stack: 30 });
def('mushroom', 'Mushroom', 'food', 'Probably the friendly kind.', { heal: 1, stack: 30 });
def('cooked_mushroom', 'Toasted mushroom', 'food', 'Butter would help. There is no butter.', { heal: 3, stack: 30 });
def('berry_pie', 'Berry pie', 'food', 'Too big for one. You will manage.', { heal: 6, stack: 10 });
def('moon_stew', 'Moon stew', 'food', 'Glows faintly. So will you.', { heal: 8, stack: 10 });
def('lumi_tea', 'Lumi tea', 'food', 'Light, steeped for three minutes.', { heal: 12, stack: 10 });
def('fish_minnow', 'Minnow', 'food', 'Barely a fish. More of a suggestion.', { heal: 1, stack: 30 });
def('fish_perch', 'Striped perch', 'food', 'Dressed for prison. Innocent.', { heal: 1, stack: 30 });
def('fish_koi', 'Meadow koi', 'food', 'Somebody\'s wish, still swimming.', { heal: 1, stack: 30 });
def('fish_sandeel', 'Sand eel', 'food', 'Thinks the river is wet desert.', { heal: 1, stack: 30 });
def('fish_icefin', 'Icefin', 'food', 'Comes with its own ice.', { heal: 1, stack: 30 });
def('fish_ghost', 'Ghost carp', 'food', 'Got away once. That was the problem.', { heal: 1, stack: 30 });
def('fish_ember', 'Ember snapper', 'food', 'Arrives half cooked. Bites anyway.', { heal: 1, stack: 30 });
def('fish_moon', 'Moonfish', 'food', 'The moon will want this back.', { heal: 1, stack: 30 });
def('grilled_fish', 'Grilled fish', 'food', 'Crisp outside, smug inside.', { heal: 5, stack: 20 });
def('star_soup', 'Star soup', 'food', 'Make a wish. Mind the bones.', { heal: 16, stack: 10 });

/* ---------- building ---------- */
def('plank', 'Planks', 'block', 'A wall, a floor, a very short bridge.', { block: B.plank });
def('stone_brick', 'Stone brick', 'block', 'Stone with manners.', { block: blk('stone_brick') });
def('thatch', 'Thatch', 'block', 'A roof that rustles in the rain.', { block: blk('thatch') });
def('glass', 'Glass', 'block', 'Sand that learned to let light in.', { block: blk('glass') });
def('torch', 'Torch', 'block', 'A small argument against the night.', { prop: 'torch' });
def('lantern', 'Lantern', 'block', 'Light with a coat on. Wind cannot touch it.', { prop: 'lantern' });
def('campfire', 'Campfire', 'block', 'Cook here. Sit here. Stay a while.', { prop: 'campfire', stack: 20 });
def('table', 'Workbench', 'block', 'Where wood becomes a plan.', { prop: 'table', stack: 20 });
def('forge', 'Forge', 'block', 'Hungry for coal, generous with steel.', { prop: 'forge', stack: 20 });
def('chest', 'Chest', 'block', 'Remembers everything you forget.', { prop: 'chest', stack: 20 });
def('bed', 'Bed', 'block', 'Sleep through the night, anywhere with a floor.', { prop: 'bed', stack: 5 });
def('fence', 'Fence', 'block', 'Sheep respect it. Slimes do not.', { prop: 'fence' });

def('puffwheat', 'Puffwheat', 'material', 'Bread, if you are patient.');
def('sunroot', 'Sunroot', 'food', 'Tastes like ten in the morning.', { heal: 3, stack: 30 });
def('emberpepper', 'Ember pepper', 'food', 'Bite it. It bites back.', { heal: 2, stack: 30 });
def('moonmelon', 'Moon melon', 'food', 'Best eaten at midnight. Or now.', { heal: 5, stack: 20 });
def('flatbread', 'Campfire flatbread', 'food', 'Slightly burnt. That is the good part.', { heal: 5, stack: 20 });
def('ember_curry', 'Ember curry', 'food', 'Hit a quarter harder for two minutes. Sweat a little.', { heal: 8, stack: 10 });
def('sun_salad', 'Sunroot salad', 'food', 'Run faster for two minutes. Nobody knows why.', { heal: 7, stack: 10 });
def('moon_tart', 'Moon tart', 'food', 'Take less damage for two minutes. Share it anyway.', { heal: 10, stack: 10 });
def('seed_puffwheat', 'Puffwheat seeds', 'block', 'Plant in soft ground. Wait. Try not to stare.', { prop: 'sprout' });
def('seed_sunroot', 'Sunroot seeds', 'block', 'Likes the light. So does everybody.', { prop: 'sprout' });
def('seed_emberpepper', 'Ember pepper seeds', 'block', 'Warm in the pocket. Plant soon.', { prop: 'sprout' });
def('seed_moonmelon', 'Moon melon seeds', 'block', 'Slow, round and worth it.', { prop: 'sprout' });
/* 4.0: from animals, monsters, plants and far lands */
def('hide', 'Hide', 'material', 'Warm, sturdy, and past caring.');
def('feather', 'Feather', 'material', 'Tickles. Also flies, with help.');
def('horn', 'Horn', 'material', 'Do not blow. It is not that kind.');
def('shell', 'Shell', 'material', 'Hold it to your ear. It is gossiping.');
def('moonfluff', 'Moonfluff', 'material', 'Weighs less than nothing. Hold on to it.');
def('stardust', 'Stardust', 'material', 'Everything is made of it. This is the spare.');
def('silk', 'Spider silk', 'material', 'Stronger than rope, and much ruder.');
def('stinger', 'Stinger', 'material', 'Point it away from yourself.');
def('frost_heart', 'Frost heart', 'material', 'Still beating, very slowly.');
def('stone_heart', 'Stone heart', 'material', 'Softer than it lets on.');
def('wing', 'Leather wing', 'material', 'One of a pair.');
def('resin', 'Resin', 'material', 'A tree\'s idea of patience.');
def('crystal_shard', 'Crystal shard', 'material', 'Rings when you tell it the truth.');
def('bamboo', 'Bamboo', 'material', 'Grew while you were reading this.');
def('spore', 'Spores', 'material', 'Do not sneeze.');
def('meat', 'Raw meat', 'food', 'Better after a fire.', { heal: 2, stack: 30 });
def('poultry', 'Raw poultry', 'food', 'A bird that ran out of luck.', { heal: 2, stack: 30 });
def('egg', 'Egg', 'food', 'Whole, for now.', { heal: 1, stack: 30 });
def('milk', 'Milk', 'food', 'Still warm. Thank the cow.', { heal: 3, stack: 20 });
def('honey', 'Honey', 'food', 'The bees counted it. Twice.', { heal: 3, stack: 30 });
def('truffle', 'Truffle', 'food', 'Smells expensive.', { heal: 3, stack: 30 });
def('coconut', 'Coconut', 'food', 'Nature\'s least helpful cup.', { heal: 3, stack: 20 });
def('mango', 'Mango', 'food', 'Eat it over a sink.', { heal: 3, stack: 30 });
def('starfruit', 'Starfruit', 'food', 'Cut it sideways and make a wish.', { heal: 5, stack: 20 });
def('frostberry', 'Frostberry', 'food', 'Bites back, politely.', { heal: 2, stack: 30 });
def('pumpkin', 'Pumpkin', 'food', 'Smiling on the inside.', { heal: 3, stack: 20 });
def('glowcap', 'Glowcap', 'food', 'Your tongue will shine for an hour.', { heal: 2, stack: 30 });
def('steak', 'Grilled steak', 'food', 'Pink in the middle, loud at the edges.', { heal: 8, stack: 20 });
def('roast_poultry', 'Roast poultry', 'food', 'Crackles when you look at it.', { heal: 7, stack: 20 });
def('omelette', 'Omelette', 'food', 'Two eggs who made it work.', { heal: 6, stack: 20 });
def('hunter_stew', 'Hunter stew', 'food', 'A whole day in one bowl. Harder to hurt for two minutes.', { heal: 12, stack: 10 });
def('cheese', 'Cheese', 'food', 'Milk with ambitions.', { heal: 6, stack: 20 });
def('honey_cake', 'Honey cake', 'food', 'Sticky, golden, gone. Quick feet for two minutes.', { heal: 9, stack: 10 });
def('fruit_bowl', 'Fruit bowl', 'food', 'A holiday, in slices.', { heal: 8, stack: 10 });
def('gel_jelly', 'Slime jelly', 'food', 'It was angry this morning. Now it is dessert.', { heal: 4, stack: 20 });
def('truffle_roast', 'Truffle roast', 'food', 'For kings, or for Tuesday. Heavier hits for two minutes.', { heal: 14, stack: 10 });
def('glow_soup', 'Glowcap soup', 'food', 'Lumi leans closer to smell it. Her light fills faster.', { heal: 9, stack: 10 });
def('pumpkin_pie', 'Pumpkin pie', 'food', 'Autumn, with a crust.', { heal: 10, stack: 10 });
def('frost_sorbet', 'Frostberry sorbet', 'food', 'Cold as a good idea.', { heal: 7, stack: 10 });
def('crab_claws', 'Buttered claws', 'food', 'Mind the pinch.', { heal: 7, stack: 20 });
def('frostkale', 'Frostkale', 'food', 'Sweeter for every night it froze.', { heal: 3, stack: 30 });
def('kale_soup', 'Frostkale soup', 'food', 'Holds the heat all the way down. No cold gets in for four minutes.', { heal: 9, stack: 10 });
def('porridge', 'Milk porridge', 'food', 'Plain, hot, and up before you are. Dodges come back sooner.', { heal: 8, stack: 10 });
def('miners_pie', 'Miner\'s pie', 'food', 'Made to be eaten with dirty hands. Rock and wood give way faster.', { heal: 11, stack: 10 });
def('fish_chowder', 'River chowder', 'food', 'Everybody\'s grandmother made it better. Rare finds come easier.', { heal: 11, stack: 10 });
def('berry_jam', 'Berry jam', 'food', 'Summer, with a lid on. Made to keep.', { heal: 5, stack: 30 });
def('smoked_meat', 'Smoked meat', 'food', 'Hung over a slow fire for winter.', { heal: 6, stack: 30 });
def('seed_frostkale', 'Frostkale seeds', 'block', 'Sow when everything else gives up.', { prop: 'sprout' });
def('seed_pumpkin', 'Pumpkin seeds', 'block', 'Plant them before autumn thinks of it.', { prop: 'sprout' });
def('seed_frostberry', 'Frostberry seeds', 'block', 'The only seeds that like the cold.', { prop: 'sprout' });
/* 3.0: more to build with */
const wallOf = (id: ItemId, name: string, desc: string, key = id as string) => def(id, name, 'block', desc, { block: blk(key) });
wallOf('plaster_cream', 'Cream plaster', 'Smooth as a promise. Drier, too.'); wallOf('plaster_rose', 'Rose plaster', 'For walls that have just had good news.'); wallOf('plaster_sage', 'Sage plaster', 'Calm. The wall will not raise its voice.'); wallOf('plaster_sky', 'Sky plaster', 'A nice day, applied with a trowel.');
wallOf('roof_red', 'Coral roof tiles', 'They lie down into a slope by themselves. Very polite.'); wallOf('roof_blue', 'Indigo roof tiles', 'Rain slides off and apologises.'); wallOf('roof_teal', 'Teal roof tiles', 'Fish scales, minus the fish.'); wallOf('roof_plum', 'Plum roof tiles', 'Not edible. We checked.'); wallOf('roof_amber', 'Amber roof tiles', 'Looks like evening all day long.');
wallOf('slate', 'Slate', 'Splits neatly, like a good argument.'); wallOf('marble', 'Marble', 'Stone that went to a better school.'); wallOf('paver', 'Fan paving', 'Makes any walk feel like an occasion.'); wallOf('timber', 'Carved timber', 'Holds the roof up. Shows off a little.'); wallOf('hedge', 'Hedge', 'A wall that needs a haircut.');
wallOf('amber_lamp', 'Amber lamp', 'Somebody put a sunset in a box.'); wallOf('stained_glass', 'Stained glass', 'The same light, telling a better story.');
wallOf('turf', 'Meadow turf', 'Soft side up.', 'grass'); wallOf('forest_turf', 'Forest turf', 'Comes with its own quiet.', 'forest'); wallOf('petal_turf', 'Petal turf', 'Spring, by the square.', 'petal_grass'); wallOf('rock_block', 'Rock', 'It was here first.', 'stone'); wallOf('basalt', 'Basalt', 'Lava, after a long think.'); wallOf('dark_brick', 'Dark brick', 'Castles buy it in bulk.'); wallOf('mossy_brick', 'Mossy brick', 'Pre-aged for your convenience.');
wallOf('gold_block', 'Gold block', 'Subtle.', 'gold'); wallOf('log', 'Log', 'A tree, lying about it.'); wallOf('leaves', 'Leaves', 'Rustles when it is being watched.'); wallOf('wool_block', 'Wool cloth', 'A tent, waiting to happen.', 'wool'); wallOf('path', 'Stepping stones', 'One foot, then the other. You know the rest.'); wallOf('farmland', 'Raised bed', 'For vegetables. Not for you.'); wallOf('lava', 'Lava', 'Decorative. Mostly. From over there.');
wallOf('coal_ore', 'Coal seam', 'A night sky for moles.', 'coal'); wallOf('copper_ore', 'Copper vein', 'Orange, with ambitions of green.', 'copper'); wallOf('iron_ore', 'Iron plates', 'The mountain keeps its books here.', 'iron'); wallOf('obsidian_ore', 'Obsidian blades', 'Please do not run near it.', 'obsidian'); wallOf('diamond_ore', 'Diamond spray', 'The rock is showing off.', 'diamond');
const made = (id: ItemId, name: string, desc: string, stack = 20) => def(id, name, 'block', desc, { prop: id, stack });
wallOf('grave_turf', 'Grave turf', 'Somebody is under it. Statistically.', 'grave_turf'); wallOf('grave_soil', 'Grave soil', 'Loose. It should not be this loose.', 'grave_soil');
wallOf('lush_turf', 'Tangle turf', 'Something is still growing in it.', 'lush_turf'); wallOf('mud', 'Fen mud', 'Has eaten better boots than yours.', 'mud'); wallOf('gold_turf', 'Savanna turf', 'Sunbathing, permanently.', 'gold_turf'); wallOf('myco_turf', 'Glowing turf', 'Hums if you lie on it.', 'myco_turf'); wallOf('prism_rock', 'Prism rock', 'Seven colours, one opinion.', 'prism_rock'); wallOf('ash_sand', 'Ash', 'What the mountain said last.', 'ash_sand'); wallOf('ice', 'Ice', 'Water, thinking hard.', 'ice'); wallOf('bamboo_wall', 'Bamboo wall', 'Lets the breeze in and the crabs out.', 'bamboo_wall'); wallOf('crystal_block', 'Crystal block', 'A lamp that never learned to go out.', 'crystal_block'); wallOf('shroom_block', 'Mushroom cap', 'Springy. Go on, jump.', 'shroom_block'); wallOf('shroom_stem', 'Mushroom stem', 'Not wood. Do not tell it.', 'shroom_stem'); wallOf('palm_log', 'Palm log', 'Leans even when it is straight.', 'palm_log');
made('beehive', 'Beehive', 'Rent is paid in honey.'); made('trough', 'Feeding trough', 'Animals near it never go hungry.'); made('hide_rug', 'Hide rug', 'Warm toes, guaranteed.'); made('crystal_lamp', 'Crystal lamp', 'Cold light, warm company.'); made('silk_net', 'Silk curtain', 'Pretty, now that nobody lives in it.'); made('skull_post', 'Skull post', 'Monsters read it as: not today.');
made('gate', 'Fence gate', 'Keeps them in. You, it lets through.'); made('nestbox', 'Nest box', 'Hens and ducks nearby leave their eggs here each day.'); made('stove', 'Iron stove', 'Burns firewood. Warms a room, cooks supper, and keeps crops beside it growing in winter.'); made('larder', 'Larder', 'Sixteen shelves. Sleep near a stocked one and breakfast is taken care of.');
made('chair', 'Chair', 'Sit. The world can wait.'); made('stool', 'Stool', 'A chair without opinions.'); made('roundtable', 'Round table', 'No head, so nobody can sit at it.'); made('shelf', 'Bookshelf', 'Nineteen books and one empty gap. Somebody knows.'); made('rug', 'Rug', 'It really ties the clearing together.'); made('flowerpot', 'Flower pot', 'A meadow on a short leash.', 99); made('planter', 'Planter', 'Vegetables, sharing a room.'); made('banner', 'Banner', 'Says something grand. Nobody can read it.');
made('well', 'Well', 'Cold, deep, and full of other people\'s coins.'); made('fountain', 'Fountain', 'The water goes round and round. So do the people.'); made('handcart', 'Handcart', 'Somebody was going to unload it tomorrow.'); made('woodpile', 'Woodpile', 'A winter, stacked.'); made('laundry', 'Washing line', 'Proof that somebody lives here.'); made('rosearch', 'Rose arch', 'Walk through it slowly.'); made('scarecrow', 'Scarecrow', 'The crows are on first-name terms with it.'); made('birdhouse', 'Birdhouse', 'One room, good view, no stairs.'); made('letterbox', 'Letterbox', 'Empty, but hopeful.'); made('picnic', 'Picnic table', 'Food tastes better with a wasp nearby.'); made('topiary', 'Clipped tree', 'It took nine years and one wrong snip.'); made('flowerbox', 'Flower box', 'For under a window.'); 
made('lamppost', 'Lamp post', 'Leans in, to hear you better.'); made('stringpost', 'String-lantern post', 'Put another within seven steps and a string of lights finds its way across.', 99); made('bench', 'Garden bench', 'Built for two and a long silence.'); made('easel', 'Painting stand', 'The mountain is finished. The sky keeps moving.'); made('statue', 'Keeper statue', 'Has held that light for ninety years. Never complains.'); made('haystack', 'Haystack', 'Contains no needles. Go on, look.'); made('potrack', 'Pot rack', 'Clanks reassuringly.'); made('windchime', 'Wind chime', 'The wind\'s only instrument. It practises at night.');

/* ---------- armour: four pieces to a set, see armor.ts. def is the share of damage a piece removes ---------- */
for (const set of SET_IDS) SLOTS4.forEach((slot, i) => { const q = SETS[set]; def(pieceId(set, slot), q.names[i], 'armor', q.desc[i], { def: pieceDef(set, slot), stack: 1, tier: q.tier }); });

/* ---------- cores ---------- */
const coreText: Record<CoreId, [string, string]> = {
  ember: ['Ember core', 'Set it in a weapon: foes catch fire.'], frost: ['Frost core', 'Set it in a weapon: foes slow and shiver.'],
  storm: ['Storm core', 'Set it in a weapon: lightning jumps between foes.'], soul: ['Soul core', 'Set it in a weapon: a little life comes back to you.'],
};
for (const c of Object.keys(CORE_COLOR) as CoreId[]) def(`core_${c}`, coreText[c][0], 'core', coreText[c][1], { core: c, stack: 20 });

/* ---------- weapons and tools ---------- */
const CLASS_NAME: Record<WeaponClass, string> = { sword: 'sword', dagger: 'dagger', axe: 'axe', spear: 'spear', bow: 'bow', pick: 'pickaxe', hoe: 'hoe', sickle: 'sickle' };
const CLASS_MULT: Record<WeaponClass, number> = { sword: 1, dagger: 0.6, axe: 1.4, spear: 0.95, bow: 1.1, pick: 0.6, hoe: 0.5, sickle: 0.6 };
const gearText: Record<WeaponClass, [string, string, string, string, string]> = {
  sword: ['More of a sharp opinion than a sword.', 'Bright, quick, a little proud.', 'Does exactly what a sword should.', 'Drinks the light, then swings.', 'Leaves a rainbow, briefly.'],
  dagger: ['Good for apples and emergencies.', 'Small enough to be a secret.', 'Two quick words in a long talk.', 'You feel it before you see it.', 'So thin it cuts the quiet.'],
  axe: ['Trees are not impressed. Yet.', 'Trees are starting to worry.', 'Trees have held a meeting.', 'Trees would like to surrender.', 'There used to be a forest here.'],
  spear: ['A pointy stick with a point.', 'Keeps trouble at arm\'s length.', 'Two arm\'s lengths, even.', 'Hooks on the way out. Sorry.', 'Three points, all of them excellent.'],
  bow: ['It bends. That is the main thing.', 'Sings one low, happy note.', 'Pulls hard, flies straight.', 'Arrows leave without a sound.', 'Strung with a single ray of light.'],
  pick: ['Rock against rock. Rock wins.', 'Bites through copper like stale bread.', 'Goes deep and asks for more.', 'The mountain steps aside.', 'Knock, and the world opens.'],
  hoe: ['Turns grass into plans.', 'The ground sits up and listens.', 'Three furrows at a stroke.', 'The worms have been informed.', 'A whole bed in one breath.'],
  sickle: ['Cuts what is ripe, three rows of it.', 'Reaches a little further.', 'Five rows wide, and polite about it.', 'The field lies down by itself.', 'A harvest in a single sweep.'],
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
for (const w of CLASSES) for (let t = 1; t <= 5; t++) {
  const k = TIER_KEY[t] as 'stone'; // any of the five keys has the same shape
  const name = w === 'bow' && t === 1 ? 'Twig bow' : `${cap(k)} ${CLASS_NAME[w]}`;
  def(`${w}_${k}`, name, 'weapon', gearText[w][t - 1], { stack: 1, tier: t as Tier, weapon: w, dmg: Math.round(2.7 * 1.45 ** (t - 2) * CLASS_MULT[w] * 10) / 10 });
}
def('shadowbane', 'Shadowbane', 'weapon', 'Black as the door it guarded. It hums when you roll.', { stack: 1, tier: 5, weapon: 'sword', dmg: 8.8 });
def('widow_cutlass', 'Widow\'s cutlass', 'weapon', 'Salt never dries on this blade.', { stack: 1, tier: 5, weapon: 'sword', dmg: 10 });
def('heatstrike', 'Heatstrike', 'weapon', 'The dragon\'s heart still beats in it. Every blow makes it angrier.', { stack: 1, tier: 6, weapon: 'axe', dmg: 12 });
def('skyreach', 'Skyreach', 'weapon', 'A staff as long as it needs to be, and colder than that.', { stack: 1, tier: 6, weapon: 'spear', dmg: 8.8 });
def('ashura', 'Ashura', 'weapon', 'Two blades, one chain, no patience.', { stack: 1, tier: 6, weapon: 'dagger', dmg: 6.4 });
def('dawnpiercer', 'Dawnpiercer', 'weapon', 'It needs no arrows. It has the morning.', { stack: 1, tier: 6, weapon: 'bow', dmg: 9.6 });
def('arrow', 'Arrow', 'gear', 'Goes away. Sometimes comes back.');
def('glider', 'Glider', 'gear', 'Jump, hold on, think happy thoughts.', { stack: 1 });
def('rod', 'Fishing rod', 'gear', 'A stick with patience tied to the end.', { stack: 1 });
def('whistle', 'Stag whistle', 'gear', 'Silent to you. Not to someone with antlers.', { stack: 1 });
def('houseboat', 'Ship\'s keel', 'gear', 'A whole deck to build a home on. Use it at the edge of deep, open water.', { stack: 1 });
def('lightcart', 'Light cart', 'gear', 'Lumi sits in the lamp and thinks of going forward. Use it beside rails.', { stack: 1 });
def('wagon_seat', 'Passenger wagon', 'gear', 'A roof, two benches, a view. Use it near a light cart.', { stack: 1 });
def('wagon_chest', 'Cargo wagon', 'gear', 'A chest that goes places. Use it near a light cart.', { stack: 1 });
def('wagon_pen', 'Animal wagon', 'gear', 'Straw, rails and one passenger with a name. Use it near a light cart.', { stack: 1 });
def('bottle_map', 'Map in a bottle', 'gear', 'The sea kept it dry. Use it to read where the X is.', { stack: 10 });
// 6.0: dreams, doors and maps
def('dream_candle', 'Dream candle', 'gear', 'Light it by a beacon or a bed, after dark. It burns for one dream.', { stack: 10 });
def('yesterlight', 'Yesterlight', 'material', 'Still warm from an evening that is over.');
def('lone_door', 'Door with no house', 'block', 'Put it anywhere. It opens on yesterday, and every step there is four steps here.', { prop: 'lonedoor', stack: 5 });
def('evelamp', 'Evening lamp', 'block', 'Lights half a field. Monsters read it as: somebody is home.', { prop: 'evelamp', stack: 20 });
def('map_keep', 'Map: the Hollow Keep', 'gear', 'A circle, and inside the circle a castle. The rest is walking.', { stack: 1 });
def('map_galleon', 'Map: the Drowned Galleon', 'gear', 'The ink tastes of salt. Do not ask how she knows.', { stack: 1 });
def('map_nest', 'Map: the Dragon Nest', 'gear', 'Scorched along one edge. That is how you know it is accurate.', { stack: 1 });
def('map_far', 'Map: somewhere odd', 'gear', 'One strange place nobody has told you about yet.', { stack: 1 });
def('map_grave', 'Map: the unburied', 'gear', 'Drawn with a black edge. She would not hold it for long.', { stack: 1 });
def('map_door', 'Map: a door with no house', 'gear', 'It just stands there, in a field, closed. Politely.', { stack: 1 });
def('map_scrap', 'Burnt corner of a map', 'gear', 'The last piece of something. Somebody will know what.', { stack: 5 });
def('rail', 'Crystal rail', 'block', 'Joins its neighbours by itself: corners, and one step up or down.', { prop: 'rail' });
def('pulley', 'Pulley', 'block', 'Put it at an edge. It carries you up and down.', { prop: 'pulley', stack: 20 });
def('sealamp', 'Little lighthouse', 'block', 'You can see it from far out, and on the map.', { prop: 'sealamp', stack: 20 });
def('fish_tide', 'Tidefin', 'food', 'Fast, blue, and very sure of itself.', { heal: 2, stack: 30 });
def('fish_lamp', 'Lampfish', 'food', 'Carries its own light. Lumi waves at it.', { heal: 2, stack: 30 });
def('fish_king', 'King of the Long Water', 'food', 'Older than the boats. It let you win.', { heal: 6, stack: 30 });
def('raft', 'Raft', 'gear', 'Five logs that agreed on a direction. Use it at the edge of water.', { stack: 1 });
def('sailboat', 'Sailing boat', 'gear', 'Fast with the wind, patient against it. Use it at the edge of water.', { stack: 1 });
def('ladder', 'Ladder', 'block', 'Hold it against a wall and it climbs. Use it again to make it longer.', { prop: 'ladder' });
def('rope_ladder', 'Rope ladder', 'block', 'Stand at an edge and let it roll all the way down.', { prop: 'rope_ladder', stack: 20 });
def('rope_bridge', 'Rope bridge', 'block', 'Built one step ahead of your feet. Do not look down. I looked.', { block: B.rope_bridge });
def('elder_wood', 'Elder wood', 'block', 'Warm to the touch, and older than the village.', { block: B.elder_wood });
def('sapling', 'Sapling', 'block', 'Plant it in soil. Two nights, and it is a tree.', { prop: 'sapling' });
def('elder_seed', 'Elder seed', 'block', 'Plant it with room all around. Four nights, and you can live in it.', { prop: 'elder_sapling', stack: 20 });
def('watering_can', 'Watering can', 'gear', 'Fill it at any water. Wets tilled ground until morning.', { stack: 1 });
def('bucket', 'Bucket', 'gear', 'Scoops water out of a lake, a river or a ditch.', { stack: 1 });
def('bucket_water', 'Bucket of water', 'gear', 'Pour it into a hole for a small pond, or over a garden bed.', { stack: 1 });

/* 6.13: twenty more crops and what the kitchen makes of them; the tables are in crops.ts */
for (const id of CROP_IDS) { const q = NEW[id]; if (!q) continue; const name = CROPS[id].name[0].toUpperCase() + CROPS[id].name.slice(1); def(id, name, q.food ? 'food' : 'material', q.desc, q.food ? { heal: q.heal, stack: 30 } : {}); def(`seed_${id}`, name + ' seeds', 'block', q.seed, { prop: 'sprout' }); }
for (const id of DISH_IDS) { const q = DISHES[id]; def(id, q.name, 'food', q.desc, { heal: q.heal, stack: q.stack ?? 10 }); }
def('saddle_leather', 'Leather saddle', 'gear', 'Fits a horse. The horse will have to agree.', { stack: 1 });
def('saddle_iron', 'Iron saddle', 'gear', 'For backs as wide as a table: a bear, or an elephant.', { stack: 1 });
def('saddle_light', 'Saddle of light', 'gear', 'Weighs nothing. Only a Mosshorn has earned it.', { stack: 1 });
def('fertilizer', 'Fertilizer', 'material', 'Thank the cow. Hold it beside young crops: ready sooner, and one more from each.');
const YEAR: Record<string, string> = { spring: 'Bloomtide', summer: 'High Sun', autumn: 'Amberfall', winter: 'the Long White', starveil: 'Starveil' };
for (const id of CROP_IDS) defs[`seed_${id}` as ItemId].desc += ` Gives more in ${CROPS[id].best.map(b => YEAR[b]).join(' and ')}. Grows wild in ${CROPS[id].wild.map(b => BIOME_NAME[b]).join(' and ')}.`;
export const ITEMS: Record<ItemId, ItemDef> = defs;

/* ---------- recipes ---------- */
const r = (at: Station, out: ItemId, n: number, cost: Recipe['cost']): Recipe => ({ at, out, n, cost });
/** Ingot count per class, so a dagger is cheap and an axe is not. */
const METAL: Record<WeaponClass, number> = { sword: 3, dagger: 2, axe: 4, spear: 2, bow: 2, pick: 3, hoe: 2, sickle: 2 };
const HAFT: Record<WeaponClass, number> = { sword: 1, dagger: 1, axe: 2, spear: 3, bow: 3, pick: 2, hoe: 3, sickle: 1 };
const gear = (at: Station, tier: 'stone' | 'copper' | 'iron' | 'obsidian' | 'diamond', extra: Recipe['cost'], more = 0) =>
  (['pick', 'axe', 'hoe', 'sickle', 'sword', 'spear', 'dagger', 'bow'] as WeaponClass[]).map(w =>
    r(at, `${w}_${tier}`, 1, { ...(w === 'bow' && tier === 'stone' ? {} : { [tier]: METAL[w] + more }), wood: HAFT[w], ...(w === 'bow' ? { fiber: 3 } : {}), ...extra }));

/** Four recipes a set, sometimes with a second way to make them. */
const suit = (set: SetId): Recipe[] => { const q = SETS[set]; return q.at ? [q.cost, q.or].flatMap(c => (c ? SLOTS4.map((slot, i) => r(q.at!, pieceId(set, slot), 1, Object.fromEntries(Object.entries(c).filter(([, n]) => n![i]).map(([k, n]) => [k, n![i]])))) : [])) : []; };

export const RECIPES: Recipe[] = [
  r('hand', 'plank', 2, { wood: 1 }), r('hand', 'torch', 2, { wood: 1, fiber: 1 }), r('hand', 'table', 1, { wood: 4 }), r('hand', 'campfire', 1, { wood: 3, stone: 2 }),
  ...gear('hand', 'stone', {}), r('hand', 'thatch', 2, { fiber: 3 }), r('hand', 'rod', 1, { wood: 3, fiber: 4 }),

  r('table', 'light_shard', 1, { shadow_dust: 4 }), ...gear('table', 'copper', {}), r('table', 'arrow', 6, { wood: 1, stone: 1 }), r('table', 'forge', 1, { stone: 12, copper: 3, coal: 2 }), r('table', 'chest', 1, { plank: 6 }), r('table', 'bed', 1, { wool: 3, plank: 4 }),
  r('table', 'fence', 3, { plank: 2 }), r('table', 'stone_brick', 2, { stone: 2 }), r('table', 'lantern', 1, { copper: 1, coal: 1, gel: 1 }),
  r('table', 'glider', 1, { wool: 5, wood: 6, fiber: 6 }), r('table', 'whistle', 1, { bone: 2, wool: 2, light_shard: 1 }), r('table', 'saddle_leather', 1, { hide: 5, wool: 2, fiber: 4 }), r('forge', 'saddle_iron', 1, { saddle_leather: 1, iron: 6, hide: 2 }), r('forge', 'saddle_light', 1, { saddle_iron: 1, light_shard: 5, stardust: 2 }),

  r('hand', 'turf', 1, { soil: 1, fiber: 1 }), r('hand', 'hedge', 2, { fiber: 4, wood: 1 }), r('hand', 'path', 2, { soil: 2, stone: 1 }), r('hand', 'haystack', 1, { fiber: 8 }),
  r('table', 'plaster_cream', 4, { sand: 2, soil: 1, fiber: 1 }), r('table', 'plaster_rose', 4, { sand: 2, soil: 1, berries: 1 }), r('table', 'plaster_sage', 4, { sand: 2, soil: 1, fiber: 2 }), r('table', 'plaster_sky', 4, { sand: 2, soil: 1, gel: 1 }),
  r('table', 'timber', 2, { plank: 2, copper: 1 }), r('table', 'slate', 2, { stone: 3 }), r('table', 'paver', 4, { stone: 2, sand: 2 }), r('table', 'wool_block', 1, { wool: 1 }), r('table', 'farmland', 2, { soil: 2, wood: 1 }), r('table', 'dark_brick', 4, { stone_brick: 4, coal: 1 }), r('table', 'mossy_brick', 2, { stone_brick: 2, fiber: 1 }),
  r('table', 'chair', 1, { plank: 2, fiber: 1 }), r('table', 'stool', 1, { plank: 1, wool: 1 }), r('table', 'roundtable', 1, { plank: 4 }), r('table', 'shelf', 1, { plank: 5, fiber: 3 }), r('table', 'rug', 1, { wool: 3 }), r('table', 'bench', 1, { plank: 4, stone: 1 }), r('table', 'planter', 1, { plank: 2, soil: 2, fiber: 2 }), r('table', 'banner', 1, { wool: 2, wood: 2 }),
  r('table', 'well', 1, { stone: 12, wood: 4, fiber: 2 }), r('table', 'fountain', 1, { stone: 20, copper: 3, light_shard: 1 }), r('table', 'handcart', 1, { plank: 5, wood: 2, iron: 1 }), r('table', 'woodpile', 1, { wood: 6 }), r('table', 'laundry', 1, { wood: 2, fiber: 2, wool: 2 }), r('table', 'rosearch', 1, { wood: 4, fiber: 4, berries: 1 }), r('table', 'scarecrow', 1, { wood: 2, fiber: 4, wool: 1 }), r('table', 'birdhouse', 1, { plank: 2, wood: 1 }), r('table', 'letterbox', 1, { plank: 1, wood: 1, copper: 1 }), r('table', 'picnic', 1, { plank: 6 }), r('table', 'topiary', 1, { soil: 2, leaves: 4, wood: 1 }), r('table', 'flowerbox', 1, { plank: 2, soil: 1, fiber: 1 }),
  r('table', 'easel', 1, { wood: 3, wool: 1, berries: 1 }), r('table', 'lamppost', 1, { copper: 2, coal: 1, gel: 1 }), r('table', 'stringpost', 2, { wood: 3, fiber: 3, coal: 1, gel: 1 }), r('table', 'windchime', 1, { copper: 1, fiber: 2, bone: 1 }), r('table', 'statue', 1, { stone: 8, light_shard: 1 }),
  r('forge', 'roof_red', 4, { soil: 3, coal: 1 }), r('forge', 'roof_amber', 4, { soil: 3, copper: 1 }), r('forge', 'roof_teal', 4, { soil: 3, sand: 1, copper: 1 }), r('forge', 'roof_plum', 4, { soil: 3, berries: 1, coal: 1 }), r('forge', 'roof_blue', 4, { soil: 3, gel: 1, coal: 1 }),
  r('forge', 'marble', 2, { stone: 4, sand: 1 }), r('forge', 'amber_lamp', 1, { glass: 1, coal: 1, gel: 1 }), r('forge', 'stained_glass', 4, { glass: 4, copper: 1, berries: 1 }), r('forge', 'flowerpot', 2, { soil: 2, fiber: 1 }), r('forge', 'potrack', 1, { copper: 2, wood: 2 }),

  ...gear('forge', 'iron', { coal: 1 }), ...gear('forge', 'obsidian', { iron: 1, shadow_dust: 2 }), ...gear('forge', 'diamond', { iron: 2, light_shard: 1 }),
  r('forge', 'glass', 4, { sand: 4, coal: 1 }),
  ...SET_IDS.flatMap(suit),
  // Extreme weapons: each needs what one of the four lords leaves behind
  r('forge', 'ashura', 1, { warden_link: 1, obsidian: 10, diamond: 3, iron: 8, shadow_dust: 10 }), r('forge', 'skyreach', 1, { drowned_pearl: 1, core_frost: 1, diamond: 3, iron: 12 }),
  r('forge', 'heatstrike', 1, { dragon_heart: 1, core_ember: 1, obsidian: 10, iron: 10, coal: 12 }), r('forge', 'dawnpiercer', 1, { first_light: 1, diamond: 5, light_shard: 6, fiber: 8 }),
  r('forge', 'core_ember', 1, { light_shard: 1, coal: 8, gel: 3 }), r('forge', 'core_frost', 1, { light_shard: 1, snow: 12, diamond: 1 }),
  r('forge', 'core_storm', 1, { light_shard: 1, copper: 8, iron: 4 }), r('forge', 'core_soul', 1, { light_shard: 2, bone: 6, shadow_dust: 6 }),

  r('table', 'houseboat', 1, { plank: 60, elder_wood: 12, fiber: 20, wool: 10, iron: 6 }), r('table', 'rail', 12, { stone: 8, light_shard: 1, wood: 2 }), r('forge', 'lightcart', 1, { iron: 6, plank: 8, light_shard: 4 }), r('table', 'wagon_seat', 1, { plank: 12, wool: 4, iron: 3 }), r('table', 'wagon_chest', 1, { plank: 14, iron: 3 }), r('table', 'wagon_pen', 1, { wood: 14, fiber: 6, iron: 3 }), r('table', 'pulley', 1, { wood: 6, fiber: 8, iron: 2 }), r('table', 'sealamp', 1, { stone_brick: 8, glass: 4, light_shard: 2 }),
  r('campfire', 'dream_candle', 1, { honey: 2, stardust: 1, light_shard: 1 }), r('table', 'lone_door', 1, { plank: 10, yesterlight: 6, light_shard: 2 }), r('forge', 'evelamp', 1, { glass: 2, copper: 2, yesterlight: 4 }),
  r('hand', 'raft', 1, { wood: 10, fiber: 6 }), r('table', 'sailboat', 1, { plank: 18, wool: 6, fiber: 8, copper: 3 }), r('hand', 'ladder', 4, { wood: 3 }), r('table', 'rope_ladder', 1, { fiber: 8, wood: 2 }), r('table', 'rope_bridge', 6, { fiber: 4, plank: 3 }), r('hand', 'plank', 3, { elder_wood: 1 }), r('hand', 'sapling', 1, { apple: 1, soil: 1 }), r('hand', 'elder_seed', 1, { sapling: 3, light_shard: 2 }),
  r('table', 'watering_can', 1, { copper: 3, wood: 1 }), r('table', 'bucket', 1, { plank: 3, copper: 1 }), r('table', 'gate', 1, { wood: 3, fiber: 1 }), r('table', 'nestbox', 1, { plank: 3, fiber: 4 }), r('table', 'larder', 1, { plank: 8, copper: 2 }), r('forge', 'stove', 1, { iron: 5, stone: 8 }), r('hand', 'seed_frostkale', 2, { frostkale: 1 }), r('hand', 'seed_frostkale', 2, { seed_puffwheat: 2, snow: 1 }),
  r('campfire', 'kale_soup', 1, { frostkale: 2, onion: 1 }), r('campfire', 'porridge', 1, { milk: 1, puffwheat: 2 }), r('campfire', 'miners_pie', 1, { meat: 1, potato: 2, puffwheat: 2 }), r('campfire', 'fish_chowder', 1, { fish_perch: 1, milk: 1, potato: 1 }), r('campfire', 'fish_chowder', 1, { fish_minnow: 2, milk: 1, corn: 1 }), r('campfire', 'berry_jam', 2, { berries: 5, honey: 1 }), r('campfire', 'berry_jam', 2, { strawberry: 3, sugar: 1 }), r('campfire', 'smoked_meat', 2, { meat: 2, wood: 2 }),
  r('campfire', 'steak', 1, { meat: 1 }), r('campfire', 'roast_poultry', 1, { poultry: 1 }), r('campfire', 'omelette', 1, { egg: 2 }), r('campfire', 'hunter_stew', 1, { meat: 2, potato: 1, carrot: 1, mushroom: 1 }), r('campfire', 'cheese', 1, { milk: 2 }), r('campfire', 'honey_cake', 1, { honey: 2, puffwheat: 3, egg: 1 }), r('hand', 'fruit_bowl', 1, { mango: 1, coconut: 1, berries: 2 }), r('hand', 'fruit_bowl', 1, { grape: 2, strawberry: 2, apple: 1 }), r('campfire', 'gel_jelly', 1, { gel: 2, berries: 2 }), r('campfire', 'truffle_roast', 1, { meat: 2, truffle: 1, honey: 1 }), r('campfire', 'glow_soup', 1, { glowcap: 3, milk: 1 }), r('campfire', 'pumpkin_pie', 1, { pumpkin: 1, puffwheat: 2, sugar: 1 }), r('campfire', 'frost_sorbet', 1, { frostberry: 3, snow: 2, honey: 1 }),
  r('hand', 'seed_pumpkin', 2, { pumpkin: 1 }), r('hand', 'seed_frostberry', 1, { frostberry: 2 }), r('hand', 'arrow', 8, { feather: 2, wood: 1, stone: 1 }), r('table', 'arrow', 10, { stinger: 1, feather: 1, wood: 1 }), r('table', 'glider', 1, { wing: 4, hide: 2, wood: 4 }), r('table', 'rod', 1, { bamboo: 3, silk: 2 }),
  r('table', 'bamboo_wall', 2, { bamboo: 2 }), r('forge', 'crystal_block', 1, { crystal_shard: 3 }), r('table', 'shroom_block', 2, { glowcap: 1, spore: 1, fiber: 1 }), r('hand', 'ice', 1, { snow: 4 }), r('table', 'beehive', 1, { plank: 4, honey: 2, resin: 1 }), r('table', 'trough', 1, { plank: 3, puffwheat: 2 }), r('table', 'hide_rug', 1, { hide: 3 }), r('table', 'crystal_lamp', 1, { crystal_shard: 2, copper: 1 }), r('table', 'silk_net', 2, { silk: 3, wood: 1 }), r('table', 'skull_post', 1, { bone: 5, wood: 2, light_shard: 1 }),
  r('forge', 'core_frost', 1, { frost_heart: 2, light_shard: 1 }), r('forge', 'core_storm', 1, { stone_heart: 2, light_shard: 1 }), r('forge', 'core_soul', 1, { stardust: 2, moonfluff: 2, light_shard: 1 }), r('table', 'light_shard', 2, { stardust: 1 }),
  r('campfire', 'flatbread', 1, { puffwheat: 3 }), r('campfire', 'sun_salad', 1, { sunroot: 2, berries: 2, apple: 1 }), r('campfire', 'ember_curry', 1, { emberpepper: 2, rice: 1, onion: 1 }), ...DISH_IDS.flatMap(id => DISHES[id].from.map(([n, cost]) => r(DISHES[id].raw ? 'hand' : 'campfire', id, n, cost))), r('hand', 'wool', 1, { cotton: 2 }), r('hand', 'fertilizer', 1, { fiber: 8, soil: 1 }),
  ...CROP_IDS.filter((id): id is Exclude<CropId, 'pumpkin' | 'frostberry' | 'frostkale'> => !/^(pumpkin|frostberry|frostkale)$/.test(id)).map(id => r('hand', `seed_${id}`, 1, { [id]: 1 })),
  r('campfire', 'moon_tart', 1, { moonmelon: 1, puffwheat: 3, berries: 2 }),
  r('campfire', 'cooked_mushroom', 1, { mushroom: 1 }), r('campfire', 'berry_pie', 1, { berries: 4, apple: 1 }), r('campfire', 'moon_stew', 1, { mushroom: 3, apple: 1, gel: 1 }),
  r('campfire', 'lumi_tea', 1, { light_shard: 1, berries: 3, fiber: 2 }),
  ...(['fish_minnow', 'fish_perch', 'fish_sandeel'] as const).map(f => r('campfire', 'grilled_fish', 1, { [f]: 1 })),
  ...(['fish_lamp', 'fish_king'] as const).map(f => r('campfire', 'star_soup', f === 'fish_king' ? 4 : 1, { [f]: 1, mushroom: 1, berries: 2 })),
  ...(['fish_moon', 'fish_ghost'] as const).map(f => r('campfire', 'star_soup', 1, { [f]: 1, mushroom: 1, berries: 2 })),
];

/* ---------- the catalogue ---------- */
/** Every prop a person can put down and pick up again. */
export const PLACEABLE_PROPS: Set<string> = new Set([...Object.values(ITEMS).filter(d => d.prop).map(d => d.prop!), 'gate_open', 'stove_lit', 'rail_bend', 'rail_slope']);
const gearOf = (cs: WeaponClass[]) => cs.flatMap(w => [1, 2, 3, 4, 5].map(t => `${w}_${TIER_KEY[t]}` as ItemId));
/** Every item in the game, grouped for the creative catalogue. */
export const CATEGORY: Record<string, ItemId[]> = {
  Nature: ['sapling', 'elder_seed', 'lush_turf', 'mud', 'gold_turf', 'myco_turf', 'prism_rock', 'ash_sand', 'grave_turf', 'grave_soil', 'ice', 'shroom_block', 'shroom_stem', 'palm_log', 'turf', 'forest_turf', 'petal_turf', 'soil', 'sand', 'snow', 'rock_block', 'basalt', 'lava', 'log', 'leaves', 'hedge', 'path', 'farmland', 'coal_ore', 'copper_ore', 'iron_ore', 'obsidian_ore', 'diamond_ore'],
  Building: ['bamboo_wall', 'crystal_block', 'plank', 'timber', 'stone_brick', 'mossy_brick', 'dark_brick', 'slate', 'marble', 'paver', 'plaster_cream', 'plaster_rose', 'plaster_sage', 'plaster_sky', 'wool_block', 'gold_block', 'elder_wood', 'ladder', 'rope_ladder', 'rope_bridge', 'rail', 'pulley', 'sealamp', 'lone_door', 'fence', 'gate'],
  'Roofs and glass': ['thatch', 'roof_red', 'roof_amber', 'roof_teal', 'roof_blue', 'roof_plum', 'glass', 'stained_glass'],
  Light: ['evelamp', 'crystal_lamp', 'torch', 'lantern', 'lamppost', 'stringpost', 'amber_lamp', 'campfire'],
  'Village and garden': ['well', 'fountain', 'handcart', 'woodpile', 'laundry', 'rosearch', 'scarecrow', 'birdhouse', 'letterbox', 'picnic', 'topiary', 'flowerbox'],
  Furniture: ['stove', 'larder', 'nestbox', 'beehive', 'trough', 'hide_rug', 'silk_net', 'skull_post', 'table', 'forge', 'chest', 'bed', 'chair', 'stool', 'bench', 'roundtable', 'shelf', 'rug', 'potrack', 'easel', 'flowerpot', 'planter', 'banner', 'windchime', 'statue', 'haystack'],
  Tools: [...gearOf(['pick', 'axe', 'hoe', 'sickle']), 'watering_can', 'bucket', 'bucket_water', 'rod', 'glider', 'whistle', 'saddle_leather', 'saddle_iron', 'saddle_light', 'raft', 'sailboat', 'houseboat', 'lightcart', 'wagon_seat', 'wagon_chest', 'wagon_pen', 'bottle_map', 'dream_candle', 'map_keep', 'map_galleon', 'map_nest', 'map_far', 'map_door', 'map_grave', 'map_scrap'],
  Weapons: [...gearOf(['sword', 'dagger', 'spear', 'bow']), 'shadowbane', 'widow_cutlass', 'heatstrike', 'skyreach', 'ashura', 'dawnpiercer', 'arrow', 'core_ember', 'core_frost', 'core_storm', 'core_soul'],
  Armour: SET_IDS.flatMap(set => SLOTS4.map(slot => pieceId(set, slot))),
  Garden: ['fertilizer', ...CROP_IDS.map(id => `seed_${id}` as ItemId), ...CROP_IDS.filter(id => !/^(pumpkin|frostberry)$/.test(id))],
  Food: [...DISH_IDS, 'meat', 'poultry', 'egg', 'milk', 'honey', 'truffle', 'coconut', 'mango', 'starfruit', 'frostberry', 'pumpkin', 'glowcap', 'steak', 'roast_poultry', 'omelette', 'hunter_stew', 'cheese', 'honey_cake', 'fruit_bowl', 'gel_jelly', 'truffle_roast', 'glow_soup', 'pumpkin_pie', 'frost_sorbet', 'crab_claws', 'kale_soup', 'porridge', 'miners_pie', 'fish_chowder', 'berry_jam', 'smoked_meat', 'flatbread', 'ember_curry', 'sun_salad', 'moon_tart', 'berries', 'apple', 'mushroom', 'cooked_mushroom', 'berry_pie', 'moon_stew', 'lumi_tea', 'grilled_fish', 'star_soup', 'fish_minnow', 'fish_perch', 'fish_koi', 'fish_sandeel', 'fish_icefin', 'fish_ghost', 'fish_ember', 'fish_moon'],
  Materials: ['hide', 'feather', 'horn', 'shell', 'moonfluff', 'stardust', 'silk', 'stinger', 'frost_heart', 'stone_heart', 'wing', 'resin', 'crystal_shard', 'bamboo', 'spore', 'wood', 'stone', 'coal', 'copper', 'iron', 'obsidian', 'diamond', 'gel', 'bone', 'fiber', 'wool', 'shadow_dust', 'light_shard', 'dragon_scale', 'dragon_heart', 'drowned_pearl', 'warden_link', 'first_light', 'yesterlight', 'coin'],
};

/* ---------- inventory ---------- */
export const newInventory = (): Inventory => ({ slots: Array.from({ length: SLOTS }, () => null), sel: 0, worn: nothingOn() });

/** Things you hold go to the hotbar first, raw materials to the bag first. */
const prefersHotbar = (id: ItemId) => { const d = ITEMS[id]; return d.kind === 'weapon' || id === 'rod' || id === 'whistle' || id === 'raft' || id === 'sailboat' || id === 'houseboat' || id === 'lightcart' || id.startsWith('wagon_') || (d.kind === 'food' && !id.startsWith('fish_')) || (d.kind === 'block' && id !== 'soil' && id !== 'sand' && id !== 'snow'); };

/** Put n items into any row of slots. Returns what did not fit. */
export function addToSlots(slots: (Stack | null)[], id: ItemId, n = 1, core: CoreId | null = null, from = 0): number {
  const max = ITEMS[id]?.stack ?? 99;
  if (!core) for (const s of slots) if (n > 0 && s && s.id === id && !s.core && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; }
  for (let i = 0; i < slots.length && n > 0; i++) {
    const j = (i + from) % slots.length; if (slots[j]) continue;
    const k = Math.min(n, max); slots[j] = core ? { id, n: k, core } : { id, n: k }; n -= k;
  }
  return n;
}
/** Returns the leftover that did not fit. */
export const addItem = (inv: Inventory, id: ItemId, n = 1, core: CoreId | null = null): number => addToSlots(inv.slots, id, n, core, prefersHotbar(id) ? 0 : HOTBAR);
export function countItem(inv: Inventory, id: ItemId): number { let n = 0; for (const s of inv.slots) if (s && s.id === id) n += s.n; return n; }
/** All or nothing. Plain copies go before ones with a core, bag before hotbar. */
export function takeItem(inv: Inventory, id: ItemId, n = 1): boolean {
  if (countItem(inv, id) < n) return false;
  for (const cored of [false, true]) for (let i = inv.slots.length - 1; i >= 0 && n > 0; i--) {
    const s = inv.slots[i]; if (!s || s.id !== id || !!s.core !== cored) continue;
    const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) inv.slots[i] = null;
  }
  return true;
}
export const costOf = (c: Partial<Record<ItemId, number>>) => Object.entries(c) as [ItemId, number][];
export const canPay = (inv: Inventory, cost: Partial<Record<ItemId, number>>) => costOf(cost).every(([id, n]) => countItem(inv, id) >= n);
/** Pay and receive in one step; nothing changes if the bag cannot hold the result. */
export function exchange(inv: Inventory, cost: Partial<Record<ItemId, number>>, out: ItemId, n: number): 'ok' | 'poor' | 'full' {
  if (!canPay(inv, cost)) return 'poor';
  const before = inv.slots.map(s => s && { ...s });
  for (const [id, k] of costOf(cost)) takeItem(inv, id, k);
  if (addItem(inv, out, n) > 0) { inv.slots.splice(0, inv.slots.length, ...before); return 'full'; }
  return 'ok';
}
export const canCraft = (inv: Inventory, rec: Recipe) => canPay(inv, rec.cost);
export const craft = (inv: Inventory, rec: Recipe): boolean => exchange(inv, rec.cost, rec.out, rec.n) === 'ok';
/** What a station offers: its own recipes plus what you can always do by hand. */
export const recipesAt = (at: Station) => RECIPES.filter(q => q.at === at || q.at === 'hand');
