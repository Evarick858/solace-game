// The main quest, Lumi's voice, and the ending. g.save.quest is the step; everything else is remembered in g.save.flags.
import * as THREE from 'three';
import { FRIENDS } from './npcs';
import { clearSide } from './prologue';
import type { Rites } from './rites';
import { CS, H, inAbyss, inEve } from './world';
import type { BossId, Game, GameEvent, Line, Structure, StructureKind } from './api';

type Mood = 'calm' | 'happy' | 'sad' | 'wow';
type Target = { x: number; z: number } | null;
/** One thing to learn on the way: it gets a tick once it was done, and never holds the story up. */
interface Tip { text: () => string; ok: () => boolean }
interface Step { title: string; text: string; tips?: Tip[]; where?: () => Target; done: () => boolean; enter?: () => Promise<void> | void }

/* =============================== what Lumi says =============================== */
/** Short remarks, by moment. Each pool is shuffled, so nothing repeats until all of it was heard. */
export const REMARKS: Record<string, string[]> = {
  night: ['The sun is going. Stay close.', 'Night. Everything with teeth has just woken up.', 'Dark soon. Two torches is a plan. One torch is a hope.', 'Here comes the night. I will glow a bit louder.'],
  dawn: ['Morning. We are still here.', 'There is the sun. We earned that one.', 'Good light today. I should know.', 'Up already? Your hair is doing something new.'],
  cave: ['It is very dark in here. On purpose, I think.', 'Echo! ...It said "echo" back. Rude.', 'Caves are just houses that nobody finished.', 'If you hear dripping, it is water. If you hear breathing, it is not water.', 'Look for freckles in the rock. Orange is copper. Pale is iron.'],
  hurt: ['You are bleeding. Eat something.', 'Fall back. Get some food in you first.', 'Hey. Stay with me.', 'There is no shame in running.', 'That is a lot of blood. Be careful.'],
  meadow: ['I used to watch this grass move from above. I think.', 'Flowers. The Dark did not know what to do with them either.'],
  forest: ['So many trees. I feel watched, but in a nice way.', 'I promise not to touch anything dry.'],
  blossom: ['They kept this orchard for three hundred years. It is still trying.', 'It is almost too quiet here.'],
  desert: ['Sand. It gets in everything. I do not even have an inside, and it is in there.', 'There is water under the old stones, if you dig where it is green.'],
  snow: ['Snow keeps tracks. Ours too.', 'Keep moving. The cold is patient.'],
  rain: ['Rain goes "tss" on me. I am trying to be calm about it.', 'I do not like rain. It is like being told "shh" a thousand times.', 'Hold a leaf over me? No? I will hiss, then.', 'The frogs are very pleased with themselves.'],
  sheep: ['They got through all of this by eating grass and minding their own business.', 'You pet it. It said "meh". That is the best word it has.', 'Soft. I touched it. I also singed it. Do not tell it.'],
  wool: ['It looks thinner now. And offended.', 'It will grow back. I told it so. It was not listening.'],
  cat: ['The cat looked at me for a full minute. I think I am a toy.', 'Cats sit near me because I am warm. I tell myself it is friendship.'],
  dog: ['He is a good dog. I asked. He agreed.', 'He tried to fetch me. I went along with it.'],
  build: ['Put a window in. I like to see who is coming.', 'Build it to last. Somebody will need it after us.', 'You hum when you build. Did you know?'],
  house: ['A roof of our own. I did not think I would care about that. I do.', 'Leave a lantern in the window. Somebody may be looking for one.'],
  idle: ['Are we resting, or are we stuck?', 'I counted your blinks. You are at ninety.', 'This is nice. Do not move. Or do. I am not your boss.', 'I can wait. I waited for you once for a very long time.', 'If you are thinking, think louder. I like to join in.', 'My turn to stand guard. ...Boo. Just checking.'],
  swim: ['I will just stay up here, thanks.', 'Water. My oldest enemy. You go ahead, I will cheer.', 'Kick with your feet! Not that I have tried it.'],
  copper: ['Copper. Brannoc will want to see that.'], iron: ['Iron. Now we can talk about the Keep.'], diamond: ['A diamond. It is showing off, and I respect that.'], obsidian: ['It is like a piece of night that you can drop on your foot.'],
  light_shard: ['A shard! It hums my note. Hold it a second longer. ...Okay.'], shadow_dust: ['What is left of it, when it dies. Keep that away from me.'], dragon_scale: ['It is still warm. So am I. I am not jealous of a scale.'], bone: ['A bone. Somebody in the village would wag about that.'],
  kills: ['You are getting good at this. I am not sure how I feel about it.', 'Cleaner than the last one.', 'That one looked surprised.', 'And stay down! ...I say that from behind you, but I mean it.'],
  danger: ['Something is close. I cannot tell from where.', 'I do not like the way that one is walking.', 'Something is coming. I can feel my edges.'],
  day: ['Today feels like a day for finding something odd.', 'Do we have a plan? I like it when we pretend to have a plan.', 'You talk in your sleep. Last night you said "mind the rail".'],
  gloom: ['The Dark is thick here. It feels like walking into a held breath.', 'No birds. I did not notice birds until there were none.', 'My light stops just there. See? It has an edge. I hate that.', 'Something looked at us. I looked back. We both pretended it was nothing.'],
  healed: ['Listen. Crickets.', 'This place is alive because of us. Let that sink in for a moment.', 'Remember how this looked before? No? Good. That is the point.'],
  craft: ['Good hands. Somebody taught you that.', 'It is a bit crooked. That is how we will know it is ours.', 'I helped. I provided the lighting.'],
  ambient: ['If I had hands I would hold something. A small cup, I think.', 'What does an apple taste like? Do not say "like an apple" again.', 'I tried to whistle. It came out as a spark.', 'You walk in circles when you think. I have the map to prove it.', 'I named that rock Gerald. We may never see Gerald again.', 'When people say "light as a feather", nobody means me. I checked.', 'Do you think slimes have a favourite slime?', 'A moth followed us for an hour. I let him down gently.', 'I like your shadow. I make it, you know. It is my best work.', 'The wind just went through me. Very bad manners.', 'I am not lost. I am with you, and you are lost.', 'Left boot. Right boot. Left boot. You have a very good rhythm.'],
  after: ['No Dark anywhere. I keep looking for it, like a missing tooth.', 'We could just walk today. In no direction. Like rich people.', 'I dreamed I was in the tower. Then I heard you snore, and I was home.', 'The tall one is still burning. I waved at it. It is nice to visit a thing you used to be.', 'You sang just now. Badly. Do not stop.'],
};
/** Hints about who she is, told in order between one adventure and the next. */
export const HINTS = [
  'Funny. I never need wood. A fire should need wood. Shouldn\'t it?',
  'I do not like high places. I used to live in one. I think. It had a rail.',
  'Do you smell that? Somebody burnt their supper. I love that smell. I do not know why I love that smell.',
  'Beacons have keepers, you know. Mostly they sweep. The good ones talk to the fire.',
  'There is a tall hill, far off, that I keep not looking at. Do not look at it either.',
  'If I ever did something bad, but for a good reason, would you want to know?',
  'You were in the sea a long time. I held on to your collar. I am stronger than I look.',
  'One of these towers will be harder than the others. I will tell you when I am braver.',
];
const BEACON_LINES = ['Another one! From up there it must look like somebody is sewing the hills together.', 'Hello, you. Welcome back. ...I say it to all of them. They like it.', 'That is what the world looked like. I had started to think I made it up.', 'Did you see the birds? They were just waiting for somebody to say "go".'];
const MEMORY: Record<number, string[]> = {
  2: ['It worked! It worked again! ...Oh.', 'When it caught, I remembered something. Stairs. Two hundred of them. Why would I know that?'],
  3: ['Another memory. Somebody who smelled of burnt porridge. They used to sing to me.', 'Very badly. I think it was my favourite thing in the world.'],
  4: ['Somebody said good night to me, once. Every single night, for years.', 'I used to pretend to be asleep, so they would say it twice.'],
  5: ['I remember falling. ...No. I remember watching somebody fall.', 'Can we walk for a bit? You do not have to say anything. Just walk where I can see you.'],
  6: ['They are answering each other now. One flash, then the next. Like people calling over a fence.', 'There is one that does not answer. I know which. Not yet. Please.'],
};
const BOSS_START: Record<string, string> = { dark: 'That is it. That is ALL of it. It is not a monster, it is just... the gap. Stay close to me!', warden: 'He is still on guard. He does not know there is nobody left to guard!', widow: 'She is crying and swinging a sword. That is two reasons to be careful.', dragon: 'It smells of burnt towers. It has been EATING the lights!' };
const BOSS_DEAD: Partial<Record<BossId | string, string[]>> = {
  warden: ['He put his sword down so carefully. Like somebody going off shift.', 'He stayed at his post and it ate him. I keep thinking: is it so bad, to leave a post?', '...Never mind. Look at your face. You WON. Do the arms thing.'],
  widow: ['She said a name at the end. Not ours. She was waiting for someone the sea took.', 'She waited, and it turned her to salt. If the sea took somebody of mine, I would not wait.', 'I would jump in after them. ...I am fairly sure I would.'],
  dragon: ['It is over. All the light it swallowed is going home. Look up. No, higher.'],
};

/** What to do inside a lair, shown only while the hero stands in one; and what Lumi says when its map is bought. */
export const LAIR_TEXT: Partial<Record<StructureKind, { title: string; text: string; lumi: string[] }>> = {
  keep: { title: 'The Hollow Warden', text: 'Fight through the halls and break the two seals, then face the Warden.', lumi: ['There is a castle on this one, with a bell in it. The bell rings, and nobody pulls the rope.', 'We should go and see. By "we" I mean you hit things and I say "careful".'] },
  galleon: { title: 'The Salt Widow', text: 'Go in through the jaws and ring the three bells, and she will come.', lumi: ['I can taste salt on the paper. There is a ship out there, and there is no sea under it.', 'Somebody is still aboard. She sounds sad. She also sounds sharp.'] },
  nest: { title: 'The Ash Dragon', text: 'Cross the river of fire and break the three ember eggs. It will notice.', lumi: ['You know how some beacons had nothing left inside, not even ash? I know where it went.', 'It has wings. I do not want to say the word. It starts with "dra" and ends with "gon".'] },
};
/** Steps of save.quest after the lessons. */ const FREE = 7, TOWER = 8, DONE = 9;

/* =============================== the story =============================== */
export class Story {
  private steps: Step[]; private shown = ''; private tick = 0; private busy = false; private queue: { run: () => Promise<void>; wait: number }[] = []; private bag = new Map<string, number[]>(); private cool = new Map<string, number>(); private now = 0;
  private quiet = 12; private ambient = 60; private hintIn = 100; private idle = 0; private stepT = 0; private slimeT = 0; private lumiAt: THREE.Vector3 | null = null; private targetT = 0;
  private was = { night: false, rain: false, under: false, biome: '', swim: false, low: false, dark: 0 }; private blocks = 0; private yaw0: number | null = null; private aim: Target = null; private ready = false;

  constructor(private g: Game) {
    const f = (k: string) => this.g.save.flags[k] ?? 0, boss = (b: BossId) => this.g.save.bosses.includes(b), place = (k: StructureKind) => () => { const s = this.landmark(k); return s && this.rites ? this.rites.goal(s) : s; };
    const touch = () => document.body.classList.contains('touch'), tip = (keys: string, tap: string, ok: () => boolean): Tip => ({ text: () => (touch() ? tap : keys), ok });
    this.steps = [
      { title: 'A small light', text: 'Reach the light.', tips: [tip('Walk with W A S D', 'Walk with the stick on the left', () => !!f('did:walk')), tip('Turn the view with , and . or the right mouse button', 'Drag to turn the view', () => !!f('did:turn'))], where: () => this.lumiAt && { x: this.lumiAt.x, z: this.lumiAt.z }, done: () => !!f('lumi') },
      { title: 'Something to burn', text: 'Gather 5 wood.', tips: [tip('Hold the axe: number keys or the wheel', 'Tap the axe in the bar below', () => this.holds(/^axe_/) || f('wood') > 0), tip('Strike a tree until it falls', 'Strike a tree until it falls', () => f('wood') >= 5), tip('Axe for wood, pickaxe for stone. The wrong tool takes far longer', 'Axe for wood, pickaxe for stone. The wrong tool takes far longer', () => f('wood') >= 5)], where: () => this.tree(), done: () => f('wood') >= 5 },
      { title: 'Work with your hands', text: 'Craft a workbench or a torch.', tips: [tip('Press E to open your bag', 'Tap the bag', () => !!f('did:bag')), tip('Press C, or Craft in the bag', 'Tap Craft in the bag', () => f('crafted') > 0)], done: () => f('crafted') > 0 },
      { title: 'Not alone', text: 'Kill what is coming.', tips: [tip('Hold the sword and strike', 'Hold the sword and strike', () => f('kills') > 0), tip('Shift to dodge. One dodge, then it has to recover', 'Dodge with the roll button. One dodge, then it has to recover', () => !!f('did:roll'))], done: () => f('kills') > 0, enter: async () => { this.slime(); await this.lumi(['Quiet. Something is moving in the grass.', 'Sword out. Strike, give ground, strike again. You only get one dodge before you need your breath back, so do not waste it.']); } },
      { title: 'Firstlight', text: 'Light the dead beacon.', tips: [tip('Carry 5 wood', 'Carry 5 wood', () => this.g.count('wood') >= 5), tip('Press F at the beacon', 'Tap the button at the beacon', () => this.g.save.lit.length > 0), tip('Hitting enemies fills my light. Q lets it go', 'Hitting enemies fills my light. Tap me to let it go', () => !!f('did:power'))], where: () => this.homeBeacon(), done: () => this.g.save.lit.length > 0, enter: () => this.lumi(['Good. You have done that before, even if you do not remember.', 'There is a beacon near here. It has been cold for a long time. Five wood would be enough to wake it.']) },
      { title: 'They are coming home', text: 'Find Brannoc, the smith, in the village.', tips: [tip('M opens the map', 'Tap the small map to open the map', () => !!f('did:map')), tip('Press F to talk', 'Tap the button to talk', () => !!f('met:brannoc'))], where: () => this.brannoc(), done: () => !!f('met:brannoc') || this.copper() },
      { title: 'Better than stone', text: 'Make or buy any copper gear.', tips: [tip('Mine copper, the rock with orange veins, with a pickaxe', 'Mine copper, the rock with orange veins, with a pickaxe', () => this.g.count('copper') > 0 || this.copper()), tip('Each tier cuts faster: stone, copper, iron, obsidian, diamond', 'Each tier cuts faster: stone, copper, iron, obsidian, diamond', () => this.copper())], done: () => this.copper(), enter: async () => { if (!this.has(/^pick_/)) this.g.give('pick_stone'); await this.lumi(['He talks loudly so that nobody asks how he is. I like him.', 'Stone tools will not carry you far. Look for orange veins in the rock, usually near a cave, and use the pickaxe. An axe will only blunt itself.']); } },
      // from here on nobody tells you where to go: the three great places are known only to whoever sells their maps (peddler.ts)
      { title: 'Free', text: '', done: () => boss('warden') && boss('widow') && boss('dragon'), enter: async () => { const n = 2 - (this.g.count('light_shard') ?? 0); if (n > 0) this.g.give('light_shard', n); await this.lumi(['That will hold an edge. Good. ...And that is everything I know how to teach.', 'So. No more lists from me. There are more cold beacons out there, and each one wants 5 wood and 2 light shards. I kept these two for you.', 'And if you ever want to know where the big trouble lives, ask somebody who sells maps. There is one who comes through the village. She smells of rain.', 'Otherwise? We could just walk. In a direction. I like directions.'], 'happy'); } },
      { title: 'The tall one', text: 'Climb the last hill with Lumi. Bring 5 wood, 2 light shards, and all you have learned. If the light goes down, go down after it.', where: () => { const t = this.last(), p = this.g.hero.pos; return this.rites && inAbyss(p.x, p.z) ? this.rites.goal(this.g.world.beaconFor(p.x, p.z)) : t; }, done: () => !!f('lastlit'), enter: () => this.reveal() },
      { title: 'Home', text: 'Nothing is chasing you. Go anywhere you like.', done: () => false },
    ];
    g.on(e => this.hear(e));
  }

  /* ---------- small tools ---------- */
  private flag(k: string) { return this.g.save.flags[k] ?? 0; }
  private set(k: string, v = 1) { this.g.save.flags[k] = v; }
  private lumi(lines: string[], mood: Mood = 'calm'): Promise<void> { return this.ask(lines, undefined, mood).then(() => {}); }
  private ask(lines: string[], choices?: string[], mood: Mood = 'calm'): Promise<number> { this.g.sfx('lumi', 0.6); return this.g.ui.talk(lines.map((text, i): Line => ({ who: 'Lumi', portrait: mood === 'calm' ? 'lumi' : 'lumi_' + mood, text, choices: i === lines.length - 1 ? choices : undefined }))); }
  private near(x: number, z: number, kind: StructureKind, radii: number[], ok: (s: Structure) => boolean = () => true): Structure | null {
    try { for (const r of radii) { let b: Structure | null = null, bd = 1e9; for (const s of this.g.world.structures?.(x, z, r) ?? []) { const d = Math.hypot(s.x - x, s.z - z); if (s.kind === kind && d < bd && ok(s)) { bd = d; b = s; } } if (b) return b; } } catch { /* the world may not know places yet */ } return null;
  }
  /** set by game.ts: knows what is still to do inside a lair */ rites: Rites | null = null;
  private spawn(): { x: number; z: number } { const s = this.g.world.findSpawn(); return { x: s[0], z: s[2] }; }
  private homeBeacon(): Structure | null { const s = this.spawn(); return this.near(s.x, s.z, 'beacon', [60, 120, 240], q => !this.g.save.lit.includes(q.id)); }
  private landmark(k: StructureKind): Structure | null { return this.g.world.landmarks().find(s => s.kind === k) ?? null; }
  private brannoc(): Target { const b = this.g.npcs?.list().find(n => n.id === 'brannoc'); if (b) return { x: b.x, z: b.z }; const s = this.spawn(); return this.near(s.x, s.z, 'village', [90, 200, 400]); }
  /** The tower Lumi left: the dark beacon closest to the dragon's nest. Chosen once, then remembered. */
  private last(): Target {
    if (this.flag('lastset') && !this.flag('ended') && !this.flag('lastlit') && !this.g.world.structures(this.flag('lastX'), this.flag('lastZ'), 6).some(q => q.kind === 'beacon')) this.set('lastset', 0); // the hills have moved since
    if (!this.flag('lastset')) { const n = this.landmark('nest') ?? { x: this.g.hero.pos.x, z: this.g.hero.pos.z }, s = this.near(n.x, n.z, 'beacon', [140, 280, 560, 1100], q => !this.g.save.lit.includes(q.id)); if (!s) return null; this.set('lastset'); this.set('lastX', s.x); this.set('lastZ', s.z); }
    return { x: this.flag('lastX'), z: this.flag('lastZ') };
  }
  isLast(s: Structure) { return this.g.save.quest >= TOWER && !!this.last() && Math.hypot(s.x - this.flag('lastX'), s.z - this.flag('lastZ')) < 3; }
  private tree(): Target {
    const p = this.g.hero.pos; let b: Target = null, bd = 1e9; try { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of this.g.world.chunk(Math.floor(p.x / CS) + i, Math.floor(p.z / CS) + j).props) if (/^(oak|birch|pine|autumn|snowpine)$/.test(q.type)) { const d = Math.hypot(q.x + 0.5 - p.x, q.z + 0.5 - p.z); if (d < bd) { bd = d; b = { x: q.x + 0.5, z: q.z + 0.5 }; } } } catch { /* no trees, no arrow */ } return b;
  }
  private holds(re: RegExp) { const q = this.g.hero.stack; return !!q && re.test(q.id); }
  private has(re: RegExp) { return (this.g.save.inv?.slots ?? []).some(s => !!s && re.test(s.id)) || Object.values(this.g.save.inv?.worn ?? {}).some(s => !!s && re.test(s)); }
  private copper() { return !!this.flag('copper') || this.has(/^(sword|dagger|axe|spear|bow|pick|helm|armor|legs|boots)_(copper|iron|obsidian|diamond|dragon)$/); }
  private slime() { const p = this.g.hero.pos, w = this.g.world; for (let k = 0; k < 12; k++) { const a = this.g.hero.yaw + k * 0.55, x = p.x + Math.sin(a) * 7, z = p.z + Math.cos(a) * 7; if (w.isWater(Math.floor(x), Math.floor(z)) || Math.abs(w.floorAt(x, p.y + 4, z) - p.y) > 2) continue; this.g.enemies.spawn('slime', x, z); return; } this.g.enemies.spawn('slime', p.x + 5, p.z); }

  /** Scenes wait their turn: never over an open window, a fight in the air, or each other. */
  private later(run: () => Promise<void> | void, wait = 0.6) { this.queue.push({ run: async () => { await run(); }, wait }); }
  private async play(run: () => Promise<void>) { this.busy = true; try { await run(); } catch (e) { console.error('story scene failed', e); } finally { this.busy = false; this.quiet = Math.max(this.quiet, 14); } }

  /* ---------- beginning ---------- */
  async start(isNew: boolean): Promise<void> {
    const g = this.g; g.ended = !!this.flag('ended'); if (!this.flag('q6')) { const q = g.save.quest; if (!isNew) g.save.quest = q < 7 ? q : q < 11 ? FREE : q === 11 ? TOWER : DONE; this.set('q6'); } // before 6.0 the three lords were quests
    if (!isNew && !this.flag('lumi') && g.save.quest === 0) { this.ready = true; this.show(); this.later(() => this.meet(), 1.2); return; } // closed the game before ever meeting her
    if (!isNew) { this.ready = true; this.show(); if (this.flag('lastset') && !this.flag('ended')) { const id = g.save.lit.find(q => { const s = this.g.world.structures(this.flag('lastX'), this.flag('lastZ'), 6).find(o => o.id === q); return !!s; }); if (id && g.save.quest >= TOWER) { const s = this.g.world.structures(this.flag('lastX'), this.flag('lastZ'), 6).find(o => o.id === id)!; this.later(() => this.ending(s), 1.5); return; } } /* the end was interrupted: tell it again */ this.later(() => { g.say(`Lumi: ${g.save.flags.ended ? 'You are back! I kept your side warm.' : this.deal('back', ['There you are. I counted to a very big number.', 'You are back! Quick, before the sun does something.', 'I guarded everything. Mostly I guarded this rock.'])}`, 4); }); return; }
    g.save.quest = 0; const p = g.hero.pos, w = g.world, b = this.homeBeacon() ?? { x: p.x, z: p.z + 10 }, a0 = Math.atan2(b.x - p.x, b.z - p.z);
    for (let k = 0; k < 16 && !this.lumiAt; k++) { const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.35, x = p.x + Math.sin(a) * 6.5, z = p.z + Math.cos(a) * 6.5, y = w.floorAt(x, p.y + 3, z); if (!w.isWater(Math.floor(x), Math.floor(z)) && Math.abs(y - p.y) <= 1) this.lumiAt = new THREE.Vector3(x, y + 1.1, z); }
    this.lumiAt ??= new THREE.Vector3(p.x + 4, p.y + 1.1, p.z); g.lumi.root.position.copy(this.lumiAt);
    g.hero.lie?.(true); g.give('axe_stone', 1, true); g.give('sword_stone', 1, true); g.give('berries', 3, true); g.save.flags.begun = 1;
    { const L = this.lumiAt, tall: [number, number, number][] = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const q of w.chunk(Math.floor(L.x / CS) + i, Math.floor(L.z / CS) + j).props) if (/oak|birch|pine|autumn|tree|palm|willow|cherry|blossom/.test(q.type)) tall.push([q.x + 0.5, q.y, q.z + 0.5]);
      await g.ui.prologue(L, clearSide(L, (x, y, z) => w.floorAt(x, y + 6, z) > y - 0.1 || tall.some(q => { const d = Math.hypot(q[0] - x, q[2] - z), h = y - q[1]; return h < 7.5 && d < (h < 2 ? 0.8 : 2.3); }))); }
    g.hero.lie?.(false); this.ready = true; this.show();
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    const g = this.g; if (!this.ready) return; this.now += dt; this.stepT += dt; this.quiet -= dt; if (g.save.quest < FREE) { const L = (k: string, on: boolean) => { if (on && !this.flag(k)) this.set(k); }; L('did:walk', g.hero.speed > 1); L('did:roll', g.hero.rolling > 0); if (this.yaw0 === null) this.yaw0 = g.view.yaw; L('did:turn', Math.abs(g.view.yaw - this.yaw0) > 0.3); }
    if (this.lumiAt) {
      const L = this.lumiAt, p = g.hero.pos, d = Math.hypot(p.x - L.x, p.z - L.z); g.lumi.root.position.set(L.x, L.y + Math.sin(this.now * 2.4) * 0.14, L.z);
      if ((d < 2.4 || this.stepT > 45 || g.save.quest > 0) && !this.busy) { this.lumiAt = null; if (g.save.quest === 0) this.later(() => this.meet(), 0); }
    }
    if (this.queue.length && !this.busy && !g.ui.open && g.hp > 0) { const q = this.queue[0]; if ((q.wait -= dt) <= 0) { this.queue.shift(); void this.play(q.run); } }
    if ((this.tick -= dt) <= 0) { this.tick = 0.5; if (!this.busy) { this.check(); if (!inAbyss(this.g.hero.pos.x, this.g.hero.pos.z) && !inEve(this.g.hero.pos.x, this.g.hero.pos.z)) this.watch(0.5); } }
  }
  private async meet() {
    this.set('lumi'); const g = this.g; g.bits.burst(g.lumi.root.position.x, g.lumi.root.position.y, g.lumi.root.position.z, ['#d8f7ff', '#8fd8ff', '#ffffff'], 16, 3); await this.lumi(['You are awake. Good. I had started to think I was talking to myself.', 'I am Lumi. The sea gave you back last night. It does not usually do that.', 'You will want a fire before dark. There are trees, and you still have your axe.'], 'calm');
    this.check();
  }

  /** Move on when a step is done. Steps finished out of order are skipped without a word. */
  private check() {
    const g = this.g, was = g.save.quest; while (g.save.quest < this.steps.length - 1 && this.steps[g.save.quest].done()) g.save.quest++;
    this.here(); if (g.save.quest !== was) { this.stepT = 0; g.sfx('quest', 0.7); const s = this.steps[g.save.quest]; if (s.enter) this.later(s.enter, g.save.quest === TOWER ? 1.5 : 0.8); this.show(true); }
    else if ((this.targetT -= 0.5) <= 0) this.show(true); else if (this.steps[g.save.quest].tips) this.show(false);
    if (g.save.quest === 3 && !this.queue.length && (this.slimeT += 0.5) > 14) { this.slimeT = 0; if (!g.enemies.nearest(g.hero.pos.x, g.hero.pos.z, 14)) this.slime(); }
  }
  /** Inside a lair its own rules stand where the quest would. */ private lair: Step | null = null;
  /** the evening behind the doors (yesterday.ts) */ eve: { on: boolean; dusk: number; nearDoor(): { x: number; z: number } | null } | null = null;
  private here() { if (this.eve?.on) { const late = this.eve.dusk > 0, title = late ? 'The lamps are going out' : 'Yesterday'; if (this.lair?.title !== title) { this.lair = { title, text: late ? 'Find a door before the dark finds you.' : 'Look around. Every door in here leads back to today.', where: () => (late ? this.eve!.nearDoor() as never : null), done: () => false }; this.aim = null; this.show(true); } return; }
    const s = this.g.creative ? null : this.rites?.at ?? null, q = s && !inAbyss(s.x, s.z) && !this.rites!.over(s) ? LAIR_TEXT[s.kind] : undefined; if ((this.lair?.title ?? '') === (q?.title ?? '')) return; this.lair = s && q ? { title: q.title, text: q.text, where: () => this.rites!.goal(s), done: () => false } : null; this.aim = null; this.show(true); }
  private show(find = this.aim === null) {
    this.targetT = this.g.save.quest === 5 || this.lair ? 1.5 : 6; const s = this.lair ?? this.steps[this.g.save.quest]; if (!s) return; if (find || !this.shown) { const t = s.where?.() ?? null; if (!t || !this.aim || Math.hypot(t.x - this.aim.x, t.z - this.aim.z) > 5) this.aim = t && { x: t.x, z: t.z }; }
    const tips = s.tips?.map(q => ({ text: q.text(), ok: q.ok() })), key = s.title + (this.aim ? Math.round(this.aim.x) + ',' + Math.round(this.aim.z) : '') + (tips?.map(q => (q.ok ? 1 : 0)).join('') ?? ''); if (key === this.shown) return; const quiet = this.shown.startsWith(s.title); this.shown = key; if (!this.lair && (this.g.save.quest === DONE || this.g.save.quest === FREE)) this.g.ui.quest(null); else this.g.ui.quest(s.title, s.text, this.aim, tips, quiet);
  }

  /* ---------- what happens in the world ---------- */
  private hear(e: GameEvent) {
    if (this.g.dreaming) return; const g = this.g, up = (k: string, n = 1) => this.set(k, this.flag(k) + n);
    if (e.k === 'gain') { if (e.id === 'wood') up('wood', e.n); if (['copper', 'iron', 'diamond', 'obsidian', 'light_shard', 'shadow_dust', 'dragon_scale', 'bone'].includes(e.id) && this.ready && !this.flag('l:' + e.id)) { if (this.remark(e.id)) this.set('l:' + e.id); } if (e.id === 'wool') this.remark('wool', 240); if (/_copper$/.test(e.id)) this.set('copper'); }
    else if (e.k === 'craft') { up('crafted'); if (/_copper$/.test(e.id)) this.set('copper'); if (Math.random() < 0.4) this.remark('craft', 200); }
    else if (e.k === 'kill') { up('kills'); if (this.flag('kills') > 1 && Math.random() < 0.25) this.remark('kills', 150); }
    else if (e.k === 'boss') { if (e.state === 'start') { g.say('Lumi: ' + BOSS_START[e.id], 5); this.quiet = 20; } else if (!this.flag('scene:' + e.id)) { this.set('scene:' + e.id); if (BOSS_DEAD[e.id]) this.later(() => this.lumi(BOSS_DEAD[e.id]!, e.id === 'dragon' ? 'wow' : 'sad'), 3.5); } }
    else if (e.k === 'place') { if (/^(plank|stone_brick|thatch|glass|soil)$/.test(e.id)) { this.blocks++; if (this.blocks === 8) this.remark('build', 300); if (this.blocks >= 20 && !this.flag('house')) { const p = g.hero.pos; if (g.underground < 0.3 && (g.world.ceilingAt?.(p.x, p.y, p.z) ?? H) < H && this.remark('house', 0, true)) this.set('house'); } } }
    else if (e.k === 'talk') { if (e.npc.startsWith('cat')) this.remark('cat', 200); else if (e.npc === 'dog') this.remark('dog', 200); }
    else if (e.k === 'day') { if (Math.random() < 0.5) this.remark('day', 300); }
  }
  /** Lumi says something from a pool, unless she spoke a moment ago. Others may call this too: story.remark('sheep'). */
  remark(key: string, cool = 90, now = false): boolean {
    const pool = REMARKS[key], g = this.g; if (!pool || !this.ready || this.busy || g.ui.open || g.save.quest < 1 || this.lumiAt || inAbyss(g.hero.pos.x, g.hero.pos.z) || inEve(g.hero.pos.x, g.hero.pos.z) || (this.quiet > 0 && !now) || (this.cool.get(key) ?? -1e9) > this.now) return false;
    this.cool.set(key, this.now + cool); this.quiet = 38; const s = this.deal(key, pool); g.say('Lumi: ' + s, 2.5 + s.length * 0.045); g.sfx('lumi', 0.35); return true;
  }
  private deal<T>(key: string, a: readonly T[]): T {
    let q = this.bag.get(key); if (!q || !q.length) { q = a.map((_, i) => i); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } this.bag.set(key, q); } return a[Math.min(a.length - 1, q.pop()!)];
  }
  private watch(dt: number) {
    const g = this.g, w = this.was, p = g.hero.pos, night = g.night > 0.5, rain = g.rain > 0.4, under = g.underground > 0.6, low = g.hp > 0 && g.hp <= g.maxHp * 0.3, dark = g.dark(p.x, p.z);
    const biome = g.world.biome(Math.floor(p.x), Math.floor(p.z)), fighting = g.danger > 0.5 || !!g.enemies.boss;
    if (g.save.lit.length > 1 && g.save.quest >= FREE && !this.flag('sawcity') && !fighting && this.quiet <= 0) { const c = this.landmark('kingdom'); this.set('sawcity'); if (c && !g.save.seen.includes(c.id)) { g.save.seen.push(c.id); this.quiet = 40; g.say(`Lumi: Wait. Look, far away. Lights! Dozens! We did not light those. ...I put it on your map. It is called ${c.name}.`, 8); g.sfx('star', 0.6); g.ui.toast(`On your map: ${c.name}`); } }
    if (low && !w.low) this.remark('hurt', 60, true); w.low = low;
    if (fighting) { if (!g.enemies.boss) this.remark('danger', 420); this.idle = 0; return; }
    if (night !== w.night) { this.remark(night ? 'night' : 'dawn', 200, night); w.night = night; }
    if (under !== w.under) { if (under) this.remark('cave', 240); w.under = under; }
    if (rain !== w.rain) { if (rain) this.remark('rain', 300); w.rain = rain; }
    if (g.hero.swimming !== w.swim) { if (g.hero.swimming) this.remark('swim', 400); w.swim = g.hero.swimming; }
    if (biome !== w.biome) { if (w.biome && !under) this.remark(biome, 500); w.biome = biome; }
    if (Math.abs(dark - w.dark) > 0.6) { if (this.stepT > 20) this.remark(dark > 0.5 ? 'gloom' : 'healed', 300); w.dark = dark; }
    this.idle = g.hero.speed < 0.1 ? this.idle + dt : 0; if (this.idle > 28 && this.remark('idle', 260)) this.idle = 0;
    // hints first, small talk otherwise
    this.hintIn -= dt; this.ambient -= dt; const h = this.flag('hints');
    if (this.hintIn <= 0 && this.quiet <= 0 && g.save.quest >= 4 && g.save.quest < TOWER && h < HINTS.length && !this.queue.length) { this.hintIn = 170; this.ambient = Math.max(this.ambient, 80); this.quiet = 30; this.set('hints', h + 1); g.say('Lumi: ' + HINTS[h], 6.5); g.sfx('lumi', 0.35); }
    else if (this.ambient <= 0 && this.quiet <= 0) { this.ambient = 140 + Math.random() * 110; this.remark(g.save.flags.ended ? 'after' : 'ambient', 0); }
  }

  /* ---------- beacons, the truth, and the end ---------- */
  async onBeacon(s: Structure): Promise<void> {
    for (let k = 0; k < 100 && this.busy; k++) await new Promise(r => setTimeout(r, 100));
    await this.play(async () => {
      const g = this.g, n = g.save.lit.length; if (this.isLast(s) && !this.flag('ended')) { await this.ending(s); return; }
      if (n <= 1) await this.lumi(['It is burning. ...Look at the grass. I had forgotten it was that green.', 'As far as that light reaches, the Dark has no claim. That is how we take it back. One hill at a time.', 'Wait. Listen. Voices. They saw it. They are walking home.'], 'wow');
      else if (MEMORY[n] && !this.flag('mem' + n)) { this.set('mem' + n); await this.lumi(MEMORY[n], n === 5 || n === 6 ? 'sad' : 'calm'); } else await this.lumi([this.deal('beacon', BEACON_LINES)], 'happy');
    }); this.check();
  }
  /** Just before the last hill: who Lumi is, and why the tower went dark. */
  private async reveal() {
    const c = await this.ask(['There is one tower left. The tall one. ...I have to tell you something, and I have to say it fast.', 'It is mine. I was its flame. And you were its keeper.', 'You burnt the porridge. You sang to me on the stairs. You said good night twice.', 'Then a storm broke the rail, and you fell in the sea. And I jumped after you.', 'A flame is not meant to leave its tower. It went dark behind me. That is how the Dark got in.', 'Everybody says the sea did it. It was me. The whole world went out, because I wanted you back.'], ['You came back for me', 'Why did you not tell me?', '(Hold her closer)'], 'sad');
    await this.lumi([['I would do it again. That is the part I am ashamed of.', 'I kept thinking: today I will say it. Then you would laugh at something. So, not today.', '...You still hold me the same way. Like I might go out.'][c] ?? 'I would do it again. That is the part I am ashamed of.', 'The tower needs its own flame back. I think you know what that means.', 'Come on, keeper. Two hundred stairs. You can carry me. You always did.'], 'sad');
  }
  private glide(to: THREE.Vector3, secs: number): Promise<void> { // moves Lumi by hand, even while the game is paused
    const L = this.g.lumi.root.position, a = L.clone(), t0 = performance.now(); return new Promise(done => { const f = () => { const u = Math.min(1, (performance.now() - t0) / (secs * 1000)), e = u * u * (3 - 2 * u); L.lerpVectors(a, to, e); L.y += Math.sin(u * Math.PI) * 1.2; if (u < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); setTimeout(done, secs * 1000 + 400); });
  }
  private async ending(s: Structure) {
    const g = this.g, ui = g.ui, n = g.save.lit.length;
    const c = await this.ask(['It caught. ...But look at it shake. It is only borrowed fire. It will not hold.', 'It needs the one that belongs here.', 'Do not make that face. I know the way up. You showed me, every evening.'], ['Stay with me', 'I will come every night'], 'sad');
    await this.lumi([c === 1 ? 'You had better. Bring porridge. Burn it a little.' : 'I am staying. I am just staying up there.', 'Sing something, will you? So I know which way is down.'], 'sad');
    g.sfx('beacon_charge', 0.8); await this.glide(new THREE.Vector3(s.x, s.y + 4.5, s.z), 3.2); g.bits.burst(s.x, s.y + 4, s.z, ['#ffffff', '#d8f7ff', '#ffe9a8'], 40, 6); g.lumi.root.visible = false; g.sfx('beacon_lit'); g.shake(0.5);
    await ui.fade(1, 1.6, '#fff6e0'); g.ended = true;
    await ui.cards(['The tower took her back without a sound.', `Then every hill answered. ${n} fires, one after another, in one long line.`, 'The Dark went looking for a gap. There was none.', 'You sat on the stairs, and you sang. Badly.', 'You sang until it was morning.']);
    g.time = 0.27; g.lumi.root.visible = true; g.lumi.root.position.set(g.hero.pos.x, g.hero.pos.y + 6, g.hero.pos.z); await ui.fade(0, 1.4, '#fff6e0'); await this.glide(new THREE.Vector3(g.hero.pos.x, g.hero.pos.y + 1.9, g.hero.pos.z), 0.7); g.sfx('land'); g.bits.burst(g.hero.pos.x, g.hero.pos.y + 1.8, g.hero.pos.z, ['#d8f7ff', '#8fd8ff'], 14, 2.5); g.hero.cheer?.(2);
    await this.ask(['Ow. That rail is STILL broken.', 'They each sent a spark down the line. Every fire you lit. The tower is full. It told me to go home.', 'I asked where that was. It said you would know.', '...So. What is for supper?'], ['Porridge'], 'happy');
    await this.lumi(['Burnt?', '...Good.'], 'happy');
    this.set('ended'); this.set('lastlit'); this.set('endday', g.day); await ui.cards(this.credits(n)); setTimeout(() => g.say('Lumi: The fires still dream, you know. A dream candle, a beacon, and a quiet night. Then we could go and look. As deep as you like.', 7), 2500); g.save.quest = this.steps.length - 1; this.shown = ''; this.show(true); this.quiet = 30;
  }
  private credits(n: number): string[] {
    const g = this.g, f = g.save.flags, some = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`, pals = FRIENDS.filter(q => (g.save.bonds[q.id] ?? 0) >= 2).map(q => q.name), met = FRIENDS.filter(q => f['met:' + q.id]).map(q => q.name), who = pals.length ? pals : met;
    const list = who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1] : who[0], out = ['SOLACE', `It took you ${some(Math.max(1, g.day), 'day', 'days')} and ${some(n, 'beacon', 'beacons')}.`];
    if (list) out.push(pals.length ? `${list} set a place for you at the table.` : `${list} still ${who.length > 1 ? 'talk' : 'talks'} about the stranger with the light.`);
    if (f.favours) out.push(`You did ${some(f.favours, 'favour', 'favours')} nobody made you do.`); if (f.pets) out.push(`You stopped to pet somebody ${some(f.pets, 'time', 'times')}. They noticed.`); if (f.house) out.push('You built a house, and put a light in it.');
    if (g.save.log['dream:best']) out.push(`You went ${some(g.save.log['dream:best'], 'floor', 'floors')} down into the dream, and came back up.`);
    out.push('The Warden, the Widow and the Dragon can rest now.', 'Thank you for keeping the light.', 'She says good night. ...She says it twice.'); return out;
  }
}
