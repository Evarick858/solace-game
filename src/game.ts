// The conductor: owns the Game object, input, movement, tools on the world, light and dark, saving and the main loop.
import { curtain, intro, showIntro } from './intro';
import { catOff, catOn, reload } from './loading';
import * as THREE from 'three';
import * as W from './world';
import { B, BIOME_NAME, CS, Chunk, H, PROP_LIGHT, Prop, SOLID_PROP, WATER_Y, World, clamp, lerp, smooth } from './world';
import { Remains } from './remains';
import { Boats } from './boat';
import { Grove } from './grove';
import { Ship } from './ship';
import { Rails } from './rails';
import { Deep } from './deep';
import { meshChunk, meshProps, meshWater, propHigh } from './mesh';
import { FarLand } from './far';
import { LAMP_MAX, LIT_MAX, PixelView, darkness, uniforms, waterMaterial, worldMaterial } from './pixel';
import { CaveSight } from './cavesight';
import { Bits, Hero, Lumi, setNear, type Act, type Unit } from './actors';
import { LockMark } from './lockmark';
import { HeroCombat, heldModel, itemMesh } from './weapons';
import { Enemies } from './enemies';
import { ITEMS, PLACEABLE_PROPS, addItem, countItem, newInventory, takeItem } from './items';
import { UI, ZOOM_MAX } from './ui';
import { isExtreme, weaponClass } from './arms'; import { Sound, type SoundState } from './sound'; import { film, prepare } from './prologue';
import { Ambience } from './ambience';
import { Wildlife } from './wildlife';
import { BeaconFx } from './beaconfx';
import { Npcs } from './npcs';
import { Story } from './story';
import { Rites } from './rites';
import { Abyss } from './descent';
import { Yesterday } from './yesterday';
import { Peddler } from './peddler';
import { BenchScreen } from './bench-ui';
import { Trails } from './trails';
import { NEUTRAL, Stars, need } from './stars';
import { SLOTS4, keepsWarm, pieceId, pieceOf, wornDef } from './armor';
import { POWER, Powers } from './powers';
import { Events } from './events';
import { Dream } from './dream';
import { Journal } from './journal';
import { Fishing } from './fishing';
import { Mount } from './mount';
import { STEEDS } from './steeds';
import { LEAN, Build } from './build';
import { CropId, Farm, isCrop } from './farm';
import { isMeal } from './stars';
import { Homestead } from './homestead';
import { FLORA } from './flora';
import { Party, knock, walkIn, type Ticket, type Welcome } from './party';
import { adopt, known, mine, shared } from './share';
import { WILD_IN } from './crops';
import { Visits } from './visits';
import { weatherEffect } from './weather';
import { FAUNA } from './fauna';
import { SeasonId, blend, dayTilt, seasonAt } from './seasons';
import { Wishes } from './wishes';
import { DEFAULT_LOOK, fixLook, openEditor } from './looks';
import type { Brush, EnemyId, BossId, Game, GameEvent, ItemId, Look, Mode, SaveState, Sfx, Stack, Structure, WorldInfo, Worn } from './api';

const $ = (id: string) => document.getElementById(id)!;
const KEY = 'solace-remake-1', DAY = 540; // seconds per day
/** chunks drawn around the hero: a setting */
let RADIUS = 3; /** by the option for it: how far the coarse land reaches, how far the horizon behind it, and where all is haze */ const REACH: Record<number, [number, number, number]> = { 2: [130, 0, 92], 3: [215, 0, 176], 4: [215, 440, 340], 5: [260, 620, 510], 6: [340, 880, 740] };
/** slow device: steps taken off the view, and how long it has been slow or quick */ let cutBack = 0, nearBack = 0, slowT = 0, quickT = 0, pace = 16, retry = 2; const reachNow = () => REACH[Math.max(2, ui.options.range - cutBack)] ?? REACH[3]; const R = 0.27, HEAL_R = 132;

/* ---------- save ---------- */
// Every world has its own save; a small index feeds the cards on the title screen. World 'w0' is the single save from before 3.0.
const INDEX = 'solace-worlds', keyOf = (id: string) => (id === 'w0' ? KEY : 'solace-w-' + id);
function readSave(id: string): SaveState | null { try { return grown(JSON.parse(localStorage.getItem(keyOf(id)) || 'null')); } catch { return null; } }
function readWorlds(): WorldInfo[] {
  let l: WorldInfo[] = []; try { const q = JSON.parse(localStorage.getItem(INDEX) || '[]'); if (Array.isArray(q)) l = q.filter(w => w && typeof w.id === 'string' && localStorage.getItem(keyOf(w.id))); } catch { /* broken index: start again from what is there */ }
  if (!l.some(w => w.id === 'w0')) { const s = readSave('w0'); if (s) l.push(infoOf('w0', s, 1)); } return l.sort((a, b) => b.played - a.played);
}
const infoOf = (id: string, s: SaveState, played = Date.now(), where = ''): WorldInfo => ({ id, name: s.name, mode: s.mode, day: s.day, level: s.log.level || 1, lit: s.lit.length, place: where, played, look: s.look });
/** Saves from before 2.0 learn the new fields, and get experience for what they already did. */
function grown(s: SaveState | null): SaveState | null {
  if (!s || s.v !== 1 || !s.inv || !s.hero) return null; const f = s.flags ?? (s.flags = {}); s.log ??= { kills: f.kills ?? 0, crafts: f.crafted ?? 0, pets: f.pets ?? 0 }; s.stars ??= []; s.power ??= 'flare'; s.xp ??= Math.round(s.lit.length * 70 + s.bosses.length * 260 + (f.kills ?? 0) * 6);
  s.mode ??= 'story'; s.name ||= 'First light'; s.look = fixLook(s.look); s.crops ??= []; s.gen ??= 1; s.herd ??= []; suits(s); return s;
}
/** Before 4.8 armour was one whole suit. Whoever owned a suit owns all four pieces of it now: worn ones are put on, the rest is handed over as soon as there is room. */
function suits(s: SaveState) {
  if (s.inv.worn) return; const w: Worn = s.inv.worn = { head: null, chest: null, legs: null, feet: null }, p = pieceOf(s.inv.armor); if (p) for (const q of SLOTS4) w[q] = pieceId(p.set, q); delete s.inv.armor;
  for (const l of [s.inv.slots, ...Object.values(s.chests ?? {})]) for (const q of l) { const a = pieceOf(q?.id); if (a && a.slot === 'chest') for (const z of ['head', 'legs', 'feet'] as const) { const k = 'owed:' + pieceId(a.set, z); s.flags[k] = (s.flags[k] ?? 0) + q!.n; } }
}
interface Fresh { name: string; mode: Mode; look: Look; seed: string; flat: boolean; id: string }
function freshSave(seed: number, o?: Fresh): SaveState {
  return { v: 1, seed, time: 0.3, day: 1, hero: { x: 0, y: 0, z: 0, hp: 10 }, inv: newInventory(), lit: [], bosses: [], quest: 0, flags: {}, edits: [], props: [], gone: [], opened: [], chests: {}, seen: [], bonds: {}, xp: 0, stars: [], log: {}, power: 'flare', mode: o?.mode ?? 'story', name: o?.name || 'First light', look: fixLook(o?.look ?? DEFAULT_LOOK), flat: !!o?.flat, crops: [], gen: (import.meta.env.DEV && Number(url.get('gen'))) || 13, herd: [] };
}
/** 7.0.1: a world of one's own as a file that the server can open (server.js, fix). Land, chests, gardens and beacons go along, and the player's own bag for whoever the owner gives it to. */
function toFile(s: SaveState) {
  const h = s.hero, w = { solace: 1, name: s.name, mode: s.mode, seed: s.seed, gen: s.gen, flat: !!s.flat, time: s.time, day: s.day, edits: s.edits, props: s.props.map((q: any) => [q[0], q[1], q[2], q[3], (q[4] ?? 0) & 3]), gone: [...s.gone], doc: shared(s), heir: { me: { ...mine(s), flags: { ...(mine(s).flags as object), begun: 1 } }, at: [h.x, h.y, h.z, 0] } };
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(w)], { type: 'application/json' })); a.download = `Solace ${s.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'world'}.json`; a.href = u; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000);
}
type Go = { play: string } | { fresh: Fresh } | { join: Ticket }; let go: Go | null = null; try { go = JSON.parse(sessionStorage.getItem('solace-go') || 'null'); sessionStorage.removeItem('solace-go'); } catch { /* no session storage */ }
const url = new URLSearchParams(location.search), urlSeed = Number(url.get('seed')); if (import.meta.env.DEV && url.get('go')) go ??= { fresh: { name: 'Test', mode: url.get('go') as Mode, look: DEFAULT_LOOK, seed: String(urlSeed), flat: !!url.get('flat'), id: 'test' } };
if (!go) curtain();
const seedOf = (s: string) => { if (!s) return 1 + Math.floor(Math.random() * 99999); const n = Number(s); if (Number.isInteger(n) && n > 0 && n < 1e9) return n; let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return 1 + (h % 99999); };
/** a guest in the world of a server (party.ts): nothing of it is saved here */ const guest = go && 'join' in go ? go.join : null; let party: Party | null = null, /** how fast the server's clock runs */ clockRate = 1;
if (guest) catOn(true); const entry = guest ? await walkIn(guest) : null;
if (typeof entry === 'string') { try { sessionStorage.setItem('solace-say', entry); } catch { /* then without a word */ } location.reload(); await new Promise(() => {}); }
const host = entry && typeof entry !== 'string' ? entry : null; if (guest && host) guest.land = host.first.land;
/** the world as the server has it, with this player's own bag and progress in it */
function guestSave(w: Welcome): SaveState {
  const base = freshSave(w.land.seed, { name: w.land.name, mode: w.mode, look: guest!.look, seed: '', flat: false, id: '' }), me = w.me ?? {}, s = { ...base, ...me, flags: { kills: 1, ...(me.flags ?? {}) }, chests: { ...(me.chests ?? {}) }, v: 1, seed: w.land.seed, gen: w.land.gen, flat: w.land.flat, name: w.land.name, mode: w.mode, time: w.land.time, day: w.land.day, look: fixLook(guest!.look), edits: w.edits, props: w.props, gone: w.gone, herd: [] } as SaveState;
  if (Array.isArray(s.inv?.slots) && s.inv.worn) { s.inv.slots = known(s.inv.slots); for (const k of Object.keys(s.inv.worn) as (keyof Worn)[]) if (s.inv.worn[k] && !Object.hasOwn(ITEMS, s.inv.worn[k]!)) s.inv.worn[k] = null as never; } else s.inv = base.inv;
  adopt(s, w.doc); return grown(s) ?? base;
}
const fresh = go && 'fresh' in go ? go.fresh : null, worldId = guest ? '' : go && 'play' in go ? go.play : fresh ? fresh.id : urlSeed ? '' : readWorlds()[0]?.id ?? '', old = host ? null : worldId && !fresh ? readSave(worldId) : null;
/** with others: whoever has not got the first tools yet begins at the beginning */ const loaded = !!old || (!!host?.first.me && ((host.first.mode === 'creative' && (host.first.me.inv?.slots ?? []).some(Boolean)) || !!host.first.me.flags?.begun)), save: SaveState = old ?? (host ? guestSave(host.first) : freshSave(fresh ? seedOf(fresh.seed) : urlSeed || seedOf(''), fresh ?? undefined)), creative = save.mode === 'creative';

/* ---------- scene ---------- */
const world = new World(save.seed); world.flat = !!save.flat; world.gen = save.gen; { // 6.2: where the unburied are. Found once, then written down; in a world that is already known it keeps out of places the player has walked or built in.
  const f = save.flags; if (!world.flat && !f.graveR) { const cell = CS * 5, seen = new Set(Object.keys(f).filter(k => k.startsWith('map:')).map(k => k.slice(4))), works = [...save.edits.map(e => [e[0], e[2]]), ...save.props.map(p => [p[1], p[3]])] as [number, number][];
    const G = world.findGrave((x, z, r) => { if (works.some(w => Math.hypot(w[0] - x, w[1] - z) < r * 1.35)) return 99; let n = 0, all = 0; for (let a = Math.floor((x - r) / cell); a <= Math.floor((x + r) / cell); a++) for (let b = Math.floor((z - r) / cell); b <= Math.floor((z + r) / cell); b++) { all++; if (seen.has(a + ',' + b)) n++; } return n / all * 6; });
    if (G) [f.graveX, f.graveZ, f.graveR] = G; } if (f.graveR) world.grave = [f.graveX, f.graveZ, f.graveR]; }
if (loaded || host) world.restore(save.edits as never, save.props as never, save.gone as never);
const view = new PixelView($('game') as HTMLCanvasElement), scene = new THREE.Scene(); scene.background = new THREE.Color('#05040b');
const sun = new THREE.DirectionalLight('#fff', 3), sky = new THREE.HemisphereLight('#fff', '#888', 1);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target, sky);
const hero = new Hero(), lumi = new Lumi(), bits = new Bits(); scene.add(hero.root, lumi.root, bits.mesh); hero.setLook(save.look);
const spawn = world.findSpawn(), focus = new THREE.Vector3();
let boats: Boats | undefined, ship: Ship | undefined, rails: Rails | undefined, sea: Deep | undefined;
function place(x: number, y: number, z: number) { hero.pos.set(x, y, z); hero.visY = y; hero.vy = 0; focus.copy(hero.pos); lumi.root.position.set(x - 1, y + 2, z); boats?.leave(true); ship?.leave(); rails?.off(true); sea?.stop(); }
place(...(loaded ? [save.hero.x, save.hero.y, save.hero.z] as [number, number, number] : spawn));

/* ---------- the Game object ---------- */
const listeners: ((e: GameEvent) => void)[] = [];
let fullAt = -99, shake = 0, stop = 0, flash = 0, heroDark = 0, rage = 0, lens = 0;
const g = {
  scene, world, view, hero, lumi, bits, t: 0, time: save.time, day: save.day, night: 0, rain: 0, underground: 0, danger: 0, save, hp: save.hero.hp, maxHp: 10, stamina: 1, paused: false, ended: false, stats: { ...NEUTRAL }, dreaming: false, siege: 0, creative, season: seasonAt(save.day).s.id, seasons: blend(save.day, save.time), weather: 'clear', gale: 0,
  log(k: string, n = 1) { save.log[k] = (save.log[k] ?? 0) + n; }, xp(n: number) { stars.gain(n); }, flash(a: number) { flash = Math.max(flash, a); },
  held: () => save.inv.slots[save.inv.sel], def: (id: ItemId) => ITEMS[id], count: (id: ItemId) => (creative ? 999 : countItem(save.inv, id)),
  give(id: ItemId, n = 1, quiet = false) {
    const left = addItem(save.inv, id, n); if (left > 0) { drop(hero.pos.x, hero.pos.y + 1, hero.pos.z, id, left, -4); if (g.t - fullAt > 6) { fullAt = g.t; ui.toast('Your bag is full'); } }
    if (!quiet && n > left) { ui.toast(`+${n - left} ${ITEMS[id].name}`, id); g.sfx(id === 'coin' ? 'coin' : 'pickup', 0.6); }
    if (n > left) g.emit({ k: 'gain', id, n: n - left }); changed();
  },
  take(id: ItemId, n: number) { if (creative) return true; const ok = countItem(save.inv, id) >= n && takeItem(save.inv, id, n) !== (false as never); if (ok) changed(); return ok; },
  dark: (x: number, z: number) => darkness(x, z),
  hurtHero(dmg: number, fx: number, fz: number, kb = 8) {
    if (hero.inv > 0 || ui.open || g.hp <= 0 || god || creative) return; if (dream.shield()) { hero.inv = 0.6; return; }
    const def = wornDef(save.inv.worn); dmg = Math.max(0.25, Math.round(dmg * combat.extreme.guard * (1 - def) * (1 - g.stats.guard) * 4) / 4);
    g.hp = Math.max(0, g.hp - dmg); hero.inv = 0.9; hurtFx = 1; shake = Math.max(shake, 0.3); stop = 0.07;
    const dx = hero.pos.x - fx, dz = hero.pos.z - fz, d = Math.hypot(dx, dz) || 1; hero.push.set((dx / d) * kb, 0, (dz / d) * kb); g.sfx('hurt'); ui.hurt(); ui.refresh(); lastHurt = g.t;
    if (g.hp <= 0 && !g.dreaming && stars.has('today') && save.flags.today !== g.day) { save.flags.today = g.day; g.hp = 6; hero.inv = 2.2; flash = 0.8; g.sfx('beacon_lit', 0.6); bits.sparkle(hero.pos.x, hero.pos.y + 1, hero.pos.z, ['#ffffff', '#ffce5c'], 50, 8); g.say('Lumi: Not today. NOT today.', 3.5); ui.refresh(); }
    if (g.hp <= 0) void die();
  },
  heal(n: number) { g.hp = Math.min(g.maxHp, g.hp + n); ui.refresh(); },
  useOnWorld, drop, say: (s: string, d = 4) => ui.say(s, d),
  sfx(n: Sfx, v = 1, x?: number, z?: number) { if (film.on) return; /* the film is silent */
    let pan = 0, far = 0; if (x !== undefined && z !== undefined) { const dx = x - hero.pos.x, dz = z - hero.pos.z, d = Math.hypot(dx, dz); if (d > 26) return; v *= 1 - d / 28; far = clamp((d - 3) / 23, 0, 1); pan = clamp((dx * Math.cos(view.yaw) - dz * Math.sin(view.yaw)) / 14, -1, 1); }
    sound.sfx(n, v, pan, far);
  },
  shake(a: number) { if (ui.options.shake) shake = Math.max(shake, a); }, hitStop(s: number) { stop = Math.max(stop, s); },
  emit(e: GameEvent) { for (const f of listeners) f(e); }, on(f: (e: GameEvent) => void) { listeners.push(f); },
} as unknown as Game;
const sound = g.sound = new Sound(), ui = new UI(g); g.ui = ui; ui.bench = new BenchScreen(view);
const enemies = g.enemies = new Enemies(g), npcs = g.npcs = new Npcs(g), combat = new HeroCombat(g), ambience = new Ambience(g), wildlife = new Wildlife(g), beacons = new BeaconFx(g), story = new Story(g), rites = new Rites(g, enemies);
const matWater = waterMaterial();
const stars = new Stars(g), powers = new Powers(g, enemies, combat, stars), events = new Events(g, enemies), dream = new Dream(g, enemies, stars, powers), wishes = new Wishes(g), journal = new Journal(g, enemies, wishes), fishing = new Fishing(g), mount = new Mount(g, wildlife, { crash: (x, y, z, dx, dz, what) => crash(x, y, z, dx, dz, what) }), farm = new Farm(g, matWater), home = new Homestead(g, farm, wildlife, stars);
boats = new Boats(g, blocked); const grove = new Grove(g, () => { lightMap(); }); ui.boats = () => [...boats!.list, ...(ship?.s ? [{ x: ship.s.x, z: ship.s.z, icon: 'houseboat' }] : []), ...(save.trains ?? []).map(t => ({ x: t.x, z: t.z, icon: 'lightcart' })), ...(sea?.marks() ?? []).map(q => ({ x: q.x, z: q.z, icon: 'sealamp' })), ...(save.treasure ? [{ ...save.treasure, icon: 'bottle_map' }] : []), ...(tally() ? [{ x: tally()!.x, z: tally()!.z, icon: 'map_far' }] : [])]; ui.ways = () => { if (eve.on) { const d = eve.nearDoor(); return d ? [{ ...d, icon: 'lone_door' }] : []; } const p = hero.pos; return (save.charts ?? []).filter(c => Math.hypot(c.x - p.x, c.z - p.z) > c.r).map(c => ({ x: c.x, z: c.z, icon: c.icon })); }; const tally = () => peddler.info(); const remains = new Remains(g); ui.bodies = () => remains.marks();
const abyss = new Abyss(g, enemies, rites, { go: (x, y, z) => { seat = null; hero.seated = false; fishing.cancel(); mount.dismount(true); place(x, y, z); hero.push.set(0, 0, 0); stream(5); lightMap(); }, aloft: () => flying, dry: (x, z) => freeSpot(x, z), sweep: () => { for (const l of loot) if (W.inAbyss(l.m.position.x, l.m.position.z)) { scene.remove(l.m); g.give(l.id, l.n); } loot = loot.filter(l => !W.inAbyss(l.m.position.x, l.m.position.z)); } });
/** Yesterday, behind the doors with no house; and who sells the way to them */
const eve = new Yesterday(g, enemies, { go: (x, y, z) => { seat = null; hero.seated = false; fishing.cancel(); mount.dismount(true); place(x, y, z); hero.push.set(0, 0, 0); stream(5); lightMap(); }, by: (x, y, z) => standBy(x, y, z), light: () => lightMap(), store: () => store(), sweep: () => { for (const l of loot) if (W.inEve(l.m.position.x, l.m.position.z)) { scene.remove(l.m); g.give(l.id, l.n); l.n = 0; } loot = loot.filter(l => l.n > 0); } }), peddler = new Peddler(g), trails = new Trails(g, { chart: () => { const c = (save.charts ?? []).filter(q => q.r > 0).sort((a, b) => Math.hypot(a.x - hero.pos.x, a.z - hero.pos.z) - Math.hypot(b.x - hero.pos.x, b.z - hero.pos.z))[0]; return c ? { x: c.x, z: c.z, r: c.r, kind: c.k } : null; }, give: (id, n) => { g.give(id, n); } }); story.eve = eve;
const cheat = { time: g.time, freeze: false, weather: 'clear', monsters: false, elite: false, season: '' as SeasonId | '' }; let flying = false;
story.rites = rites; let hurtFx = 0, lastHurt = -99, god = false, wornKey = '', dying = false, playing = false;
/** The bag changed in any way: the hero, the numbers and the screen follow. Everybody who touches slots or armour ends up here. */
function changed() { hero.equip(g.held()); hero.setArmor(save.inv.worn, save.inv.bare); const w = SLOTS4.map(s => save.inv.worn[s]).join(); if (w !== wornKey) { wornKey = w; stars.apply(); } ui.refresh(); }
ui.onBag = () => changed();
function hearts() { g.maxHp = Math.min(40, Math.min(24, 10 + save.lit.length * 2 + (save.flags.heart || 0) * 2) + stars.rank('heart') * 2 + dream.hearts); if (g.hp > g.maxHp) g.hp = g.maxHp; }

function store() {
  if (!playing || dying) return;
  const out = rites.locked && !dream.active ? rites.at?.spots.find(q => q.type === 'door') : null /* closing the game is not an escape: a fight you leave starts over at the door */, p = dream.active ? dream.back : abyss.on ? abyss.back ?? { x: spawn[0], y: spawn[1], z: spawn[2] } : eve.on ? eve.back ?? { x: spawn[0], y: spawn[1], z: spawn[2] } : out ? new THREE.Vector3(out.x + 0.5, out.y, out.z + 0.5) : hero.pos; save.time = before?.time ?? g.time; save.day = g.day; save.hero = { x: p.x, y: p.y, z: p.z, hp: Math.max(1, g.hp) };
  save.edits = [...world.edits.values()] as never; save.props = [...world.addedProps.values()].map((q: any) => (Array.isArray(q) ? q : [q.type, q.x, q.y, q.z, q.rot])) as never;
  save.gone = [...world.goneProps].map((k: any) => (typeof k === 'string' ? k.split(',').map(Number) : k)) as never;
  if (!worldId) return; try { localStorage.setItem(keyOf(worldId), JSON.stringify(save)); const l = readWorlds().filter(w => w.id !== worldId); l.unshift(infoOf(worldId, save, Date.now(), place0)); localStorage.setItem(INDEX, JSON.stringify(l)); } catch { ui.toast('Could not save: storage is full'); }
}

/* ---------- chunks on screen ---------- */
interface View3D { c: Chunk; land: THREE.Mesh; props: THREE.Mesh; water: THREE.Mesh | null }
const shown = new Map<string, View3D>(), matLand = worldMaterial(true), matProp = worldMaterial(false);
const far = new FarLand(world, scene), horizon = new FarLand(world, scene, far);
function stream(budget: number) {
  const pcx = Math.floor(focus.x / CS), pcz = Math.floor(focus.z / CS), want: [number, number, number][] = [];
  for (let z = -RADIUS; z <= RADIUS; z++) for (let x = -RADIUS; x <= RADIUS; x++) want.push([x * x + z * z, pcx + x, pcz + z]);
  want.sort((a, b) => a[0] - b[0]);
  for (const [, x, z] of want) {
    const k = x + ',' + z; let v = shown.get(k);
    if (v && !v.c.dirty && !v.c.propsDirty) continue;
    if (!v) {
      if (budget-- <= 0) break;
      const c = world.chunk(x, z), wg = meshWater(world, c);
      v = { c, land: new THREE.Mesh(undefined, matLand), props: new THREE.Mesh(undefined, matProp), water: wg ? new THREE.Mesh(wg, matWater) : null };
      for (const m of [v.land, v.props]) { m.castShadow = m.receiveShadow = true; scene.add(m); } if (v.water) scene.add(v.water);
      shown.set(k, v); c.dirty = c.propsDirty = true; far.near(x, z, true);
    }
    if (v.c.dirty) { v.land.geometry.dispose(); v.land.geometry = meshChunk(world, v.c); v.c.dirty = false; }
    if (v.c.propsDirty) { v.props.geometry.dispose(); v.props.geometry = meshProps(v.c.props, world); v.c.propsDirty = false; }
  }
  for (const [k, v] of shown) if (Math.max(Math.abs(v.c.cx - pcx), Math.abs(v.c.cz - pcz)) > RADIUS + 1) { for (const m of [v.land, v.props, v.water]) if (m) { scene.remove(m); m.geometry.dispose(); } shown.delete(k); far.near(v.c.cx, v.c.cz, false); }
}

/** is all the land around the hero there? */
const landed = () => { const x0 = Math.floor(focus.x / CS), z0 = Math.floor(focus.z / CS); for (let z = -RADIUS; z <= RADIUS; z++) for (let x = -RADIUS; x <= RADIUS; x++) if (!shown.has(x0 + x + ',' + (z0 + z))) return false; return true; };
let settling = false;
/** Build what is missing around the hero, a little at a time so the page stays awake. */
async function settle(each: number, most: number) { const t = performance.now(); while (!landed() && performance.now() - t < most * 1000) { stream(each); await new Promise(r => setTimeout(r, 0)); } }
/** Every fade back to the world waits here first: the loading cat walks until there is something to see. */
ui.ready = async () => { if (landed()) return; settling = true; catOn(false); try { await settle(2, 8); } finally { catOff(); settling = false; } };

/* ---------- light against the Dark ---------- */
/** how far one beacon reaches: the wide worlds of 4.4 have fewer of them */ const healR = () => (save.gen < 4 ? HEAL_R : save.gen < 6 ? 215 : 420);
const LAMP = PROP_LIGHT as Record<string, [number, number]>;
let lamps: { x: number; y: number; z: number; r: number; k: number }[] = [], waving: { s: Structure; r: number } | null = null;
const structAt = new Map<string, Structure>();
function beaconById(id: string): Structure | null {
  let s = structAt.get(id); if (s) return s;
  const [rx, rz] = id.split(':')[1].split(',').map(Number); s = world.structures((rx + 0.5) * world.plan.side, (rz + 0.5) * world.plan.side, world.plan.side).find(q => q.id === id) || world.structures(rx * world.plan.side, rz * world.plan.side, 240 + world.plan.side).find(q => q.id === id);
  if (s) structAt.set(id, s); return s || null;
}
function lightMap() {
  const p = hero.pos, L = save.lit.map(beaconById).filter((s): s is Structure => !!s && s !== waving?.s).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, LIT_MAX - 2);
  uniforms.uLit.value.forEach((v, i) => { const s = L[i]; if ((g.ended || dream.active || creative || abyss.on) && i === 0) v.set(0, 0, 1e6, 0); else if (s && !eve.on) v.set(s.x, s.z, healR(), 0); else v.set(0, 0, -99, 0); }); if (eve.on && !creative) eve.lit();
  if (!dream.active && !g.ended && !creative) { const c = world.structures(p.x, p.z, 70).find(s => s.kind === 'kingdom'); if (c) uniforms.uLit.value[LIT_MAX - 2].set(c.x, c.z, 66, 0); } // the one city whose light never went out
  if (waving) uniforms.uLit.value[LIT_MAX - 1].set(waving.s.x, waving.s.z, waving.r, 0);
  lamps = [];
  for (const v of shown.values()) for (const q of v.c.props) { const l = LAMP[q.type as string]; if (l) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 24) lamps.push({ x: q.x + 0.5, y: q.y + l[1], z: q.z + 0.5, r: l[0], k: d }); } }
  const h = g.held(); if (h && (h.id === 'torch' || h.id === 'lantern')) lamps.push({ x: 0, y: -1, z: 0, r: h.id === 'torch' ? 6 : 8, k: -1 });
  for (const q of powers.glows) lamps.push({ x: q.x, y: q.y, z: q.z, r: q.r * Math.min(1, q.t), k: 0 }); for (const q of events.glows) lamps.push({ ...q, k: 0.5 }); for (const q of trails.glows) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 26) lamps.push({ ...q, k: d }); }
  lamps.push({ x: 0, y: -2, z: 0, r: eve.on ? 3 : 6.5 + g.stats.glow, k: -2 }); // Lumi herself keeps a small bubble safe
  if (enemies.boss) for (const [i, j] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) lamps.push({ x: arenaAt.x + i, y: arenaAt.y + 1, z: arenaAt.z + j, r: 9, k: 0 }); // the arena must stay readable
  lamps.sort((a, b) => a.k - b.k);
}
function flicker() { uniforms.uLamp.value.forEach((v, i) => { const l = lamps[i]; if (!l || i >= LAMP_MAX) v.set(0, -99, 0, 0); else if (l.k < -1) v.set(lumi.root.position.x, lumi.root.position.y - 1, lumi.root.position.z, l.r); else if (l.k < 0) v.set(hero.pos.x, hero.visY + 1, hero.pos.z, l.r); else v.set(l.x, l.y, l.z, l.r * (1 + rites.dread * 0.45) * (1 - rites.snuff * 0.75) * (1 + Math.sin(g.t * 9 + i * 2.1) * (0.025 + rites.dread * 0.05))); }); }

export const isHome = (s: Structure) => s.id === 'beacon:0,0';
export const beaconCost = (s: Structure): Partial<Record<ItemId, number>> => (isHome(s) ? { wood: 5 } : { wood: 5, light_shard: 2 });
let vigil: { s: Structure; t: number; next: number } | null = null, igniting = false, lastStand: Structure | null = null;
const pay = (s: Structure) => { const cost = beaconCost(s); for (const k of Object.keys(cost) as ItemId[]) g.take(k, Math.min(cost[k]!, g.count(k))); };
function tryBeacon(s: Structure) {
  if (vigil || igniting || lastStand) return; const cost = beaconCost(s), miss = (Object.keys(cost) as ItemId[]).filter(k => g.count(k) < cost[k]!);
  if (miss.length) { g.sfx('deny'); g.say(`Lumi: It is hungry. It needs ${(Object.keys(cost) as ItemId[]).map(k => `${cost[k]} ${ITEMS[k].name.toLowerCase()}`).join(' and ')}.`, 5); return; }
  if (isHome(s) || creative) { pay(s); void ignite(s); return; } // the others are paid for when the light holds
  if (guest && story.isLast(s)) { notYet(); return; }
  if (story.isLast(s) && !save.bosses.includes('dark')) { lastStand = s; g.sfx('beacon_charge'); shake = 0.6; ui.banner('Something is standing in the light', ''); g.time = 0.86; if (events.siege) { events.siege = null; ui.bossBar(null); } void abyss.fall(s, () => lastStand === s && g.hp > 0).finally(() => { lastStand = null; }); return; } // it does not fight up here: it takes the light, and the keeper, down with it
  vigil = { s, t: 0, next: 0 }; g.sfx('beacon_charge'); ui.banner('Hold the light', 'The Dark has noticed.'); shake = 0.4;
}
const VIGIL = 24;
function keepVigil(dt: number) {
  if (!vigil) return; const v = vigil, d = Math.hypot(hero.pos.x - v.s.x, hero.pos.z - v.s.z);
  if (d > 26 || g.hp <= 0) { vigil = null; ui.bossBar(null); g.say('Lumi: The spark went out. We can try again.', 4); return; }
  if (d < 11) v.t += dt; v.next -= dt; ui.bossBar(d < 11 ? 'The beacon is waking' : 'Stay near the beacon!', Math.min(1, v.t / VIGIL));
  if (!guest && v.next <= 0 && v.t < VIGIL - 3) {
    v.next = 6; const pool = ({ meadow: ['slime', 'shade', 'bandit', 'spider', 'husk', 'orc'], forest: ['spider', 'shade', 'wisp', 'bat', 'seer', 'orc'], desert: ['scorpion', 'skeleton', 'bandit', 'seer', 'golem'], snow: ['frostling', 'shade', 'wisp', 'husk', 'seer', 'golem'], blossom: ['wisp', 'slime', 'shade', 'spider', 'seer', 'husk'], jungle: ['spider', 'orc', 'scorpion', 'bat', 'seer', 'mimic'], marsh: ['slime', 'wisp', 'spider', 'husk', 'seer', 'shade'], savanna: ['scorpion', 'bandit', 'orc', 'husk', 'skeleton'], glowwood: ['wisp', 'bat', 'slime', 'seer', 'spider', 'shade'], crystal: ['golem', 'wisp', 'frostling', 'seer', 'husk', 'bellback'], ash: ['bellback', 'golem', 'skeleton', 'husk', 'scorpion', 'orc', 'seer'], grave: ['undead', 'undead', 'undead', 'undead_knight', 'undead_knight', 'undead_giant'] } as const)[world.biome(Math.floor(v.s.x), Math.floor(v.s.z))], n = enemies.sheltered ? 2 : 2 + Math.min(2, Math.floor(v.s.tier / 2));
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, x = v.s.x + Math.sin(a) * 9, z = v.s.z + Math.cos(a) * 9; if (!world.isWater(Math.floor(x), Math.floor(z))) enemies.spawn(enemies.sheltered ? 'slime' : pool[Math.floor(Math.random() * Math.min(pool.length, 2 + v.s.tier))], x, z); }
  }
  if (v.t >= VIGIL) { vigil = null; ui.bossBar(null); pay(v.s); void ignite(v.s); }
}
async function ignite(s: Structure) {
  if (igniting) return; igniting = true; try { await kindle(s); } finally { igniting = false; }
}
async function kindle(s: Structure) {
  hero.inv = 7; const real = g.sfx; let lit = false;
  g.sfx = (n, v, x, z) => { if (n === 'beacon_lit' && !lit) { lit = true; waving = { s, r: 0.1 }; flash = 0.8; shake = 0.7; enemies.clear(); } real(n, v, x, z); };
  view.setZoom(1.35);
  try { await beacons.ignite(s); } finally { g.sfx = real; }
  if (!lit) waving = { s, r: 0.1 };
  while (waving && waving.r < healR()) await new Promise(r => setTimeout(r, 60));
  waving = null; uniforms.uWave.value.w = 0; const first = save.lit.includes(s.id); if (!first) save.lit.push(s.id);
  beacons.setLit(s, true); hearts(); g.hp = g.maxHp; lightMap(); changed();
  hero.cheer(1.6); g.sfx('levelup'); ui.banner(s.name, 'The light holds. +1 heart'); if (!first) g.xp(60); g.emit({ k: 'beacon', s }); store(); if (!creative) await story.onBeacon(s); store();
}

/* ---------- loot on the ground ---------- */
interface Loot { m: THREE.Object3D; id: ItemId; n: number; vx: number; vy: number; vz: number; t: number }
let loot: Loot[] = []; const PRECIOUS = new Set<ItemId>(['shadowbane', 'widow_cutlass', 'heatstrike', 'skyreach', 'ashura', 'dawnpiercer', 'warden_link', 'drowned_pearl', 'dragon_heart', 'first_light', 'dragon_scale', 'diamond']);
function drop(x: number, y: number, z: number, id: ItemId, n = 1, t = 0) {
  if (dream.active) return; // nothing in a dream can be carried out of it
  if (id === 'coin' && stars.has('coin')) n = Math.ceil(n * 1.33);
  if (loot.length > 60) { const o = loot.splice(Math.max(0, loot.findIndex(q => !PRECIOUS.has(q.id))), 1)[0]; scene.remove(o.m); }
  const m = itemMesh(id), a = Math.random() * 6.28; m.position.set(x, y, z); scene.add(m); loot.push({ m, id, n, vx: Math.cos(a) * 1.6, vy: 4.5, vz: Math.sin(a) * 1.6, t });
}
wildlife.loot = (x, z, r) => { let b: Loot | null = null; for (const l of loot) { const d = Math.hypot(l.m.position.x - x, l.m.position.z - z); if (d < r && l.t > 1.5) { r = d; b = l; } } if (!b) return null; const l = b; return { x: l.m.position.x, y: l.m.position.y, z: l.m.position.z, id: l.id, take: () => { scene.remove(l.m); loot = loot.filter(q => q !== l); } }; }; // for monkeys
function moveLoot(dt: number) {
  for (const l of loot) {
    const p = l.m.position; l.t += dt; if (l.t < 0 && l.t > -0.02) l.t = 0; const dx = hero.pos.x - p.x, dy = hero.visY + 0.6 - p.y, dz = hero.pos.z - p.z, d = Math.hypot(dx, dy, dz);
    const reach = dream.sweeping ? 40 : g.stats.magnet + (g.underground > 0.5 ? 2.5 : 0); if (l.t > 0.5 && d < reach) { const v = (4 + (reach - d) * 6) * dt; p.x += (dx / d) * v; p.y += (dy / d) * v; p.z += (dz / d) * v; if (d < 0.6) { l.t = -1; g.give(l.id, l.n); } continue; }
    l.vy -= 16 * dt; p.x += l.vx * dt; p.z += l.vz * dt; p.y += l.vy * dt; const f = Math.max(world.floorAt(p.x, p.y + 0.6, p.z), world.isWater(Math.floor(p.x), Math.floor(p.z)) ? WATER_Y - 0.1 : 0) + 0.22;
    if (p.y < f) { p.y = f; l.vy = Math.abs(l.vy) > 2 ? -l.vy * 0.35 : 0; l.vx *= 0.5; l.vz *= 0.5; } l.m.rotation.y += dt * 1.8;
  }
  loot = loot.filter(l => { if (l.t !== -1 && l.t < 240) return true; scene.remove(l.m); return false; });
}

/* ---------- input ---------- */
let lastTouch = -9999, /** when the first finger came down */ firstDown = -9999; const keys = new Set<string>(), stick = { id: -1, x: 0, y: 0, ox: 0, oy: 0, /** this push began with a double tap: run */ run: false, up: -9999, short: false }, mouse = { x: 0, y: 0, down: false }; let jump = false, glide = false, attackDown = false;
/** sprinting: W twice, or a tap on the stick and then a push. Burns energy until it is let go or runs out. */ const sprint = { on: false, tap: 0, dust: 0 }; const SPRINT = 1.45, BURN = 0.15, REFILL = 0.28;
function startSprint() { if (!playing || g.stamina < 0.15 || flying || hero.swimming || hero.riding > 0.05) return; sprint.on = true; save.flags['did:sprint'] = 1; }
let notYetAt = -99;
/** 7.0: what only works alone so far */ function notYet(own = false) { if (g.t - notYetAt < 3) return; notYetAt = g.t; g.sfx('deny', 0.4); g.say(own ? 'Lumi: That is for the owner of this world to decide.' : 'Lumi: Not while we have company. Not yet.', 3.5); }
function attack(down: boolean) { if (down === attackDown) return; attackDown = down; if (!playing) return; if (!down) { build.release(); fishing.release(); combat.release(); return; } if (guest && /^(raft|sailboat|houseboat|lightcart|wagon_\w+|bottle_map)$/.test(g.held()?.id ?? '')) { notYet(); return; } if (ui.open || (hero.swimming && !creative && !/^(raft|sailboat|houseboat|bottle_map)$/.test(g.held()?.id ?? ''))) return;
  if (mount.beast) { if (mount.bucking) return; if (ITEMS[g.held()?.id as ItemId]?.kind !== 'food') { mount.act(); return; } } stand(); const id = g.held()?.id; if (!dream.active && build.tool && (!mount.riding || (mount.dismount(), true)) && build.press(byMouse)) return; if (id === 'whistle') { whistle(); return; } if (id && /^map_(keep|galleon|nest|far|door|grave)$/.test(id)) { peddler.read(id); return; } if (id === 'dream_candle') { g.say('Lumi: By a beacon, or by a bed. After dark. I do not make the rules.', 3.5); return; } if (eve.on && id && /^(raft|sailboat|houseboat|lightcart|wagon_\w+|bottle_map)$/.test(id)) { g.sfx('deny', 0.5); g.say('Lumi: Not here. It is barely a puddle yet.', 3); return; } if ((id === 'raft' || id === 'sailboat') && !dream.active && !abyss.on) { if (boats!.launch(id)) changed(); return; } if (id && /^(houseboat|lightcart|wagon_\w+|bottle_map)$/.test(id)) { if (!dream.active && !abyss.on && !carried() && (id === 'houseboat' ? ship!.launch() : id === 'bottle_map' ? sea!.read() : rails!.put(id as 'lightcart'))) changed(); return; } if (id === 'fertilizer' && !dream.active && !eve.on && !abyss.on) { if (farm.feed()) { hero.gesture('pour', 0.7); changed(); } return; } if (id === 'watering_can' && !dream.active) { if (home.swing()) hero.gesture('pour', 0.9); return; } if (mount.riding && id && ITEMS[id].kind !== 'food') mount.dismount(); if (id === 'rod' && !dream.active && fishing.press()) return; combat.press(); }
function whistle() { if (guest) { if (playing && !ui.open) notYet(); return; } if (ui.open || !playing || g.hp <= 0 || dream.active) return; if (abyss.on || eve.on) { g.say(eve.on ? 'Lumi: He will not come through a door. He is a stag. He has standards.' : 'Lumi: No. You would not do that to a friend.', 3); return; } stand(); if (g.count('whistle')) { fishing.cancel(); mount.toggle(); } }
const rayO = new THREE.Vector3(), rayD = new THREE.Vector3();
/** the way from the hero to a point of the screen, on the ground plane; null right on top of her */
function wayTo(mx: number, my: number): number | null {
  if (view.first) return view.yaw + Math.PI; view.ray(mx, my, rayO, rayD); const y = hero.pos.y + 0.6, t = rayD.y < -0.02 ? (y - rayO.y) / rayD.y : -1, dx = t > 0 ? rayO.x + rayD.x * t - hero.pos.x : rayD.x, dz = t > 0 ? rayO.z + rayD.z * t - hero.pos.z : rayD.z; return Math.hypot(dx, dz) > 0.25 ? Math.atan2(dx, dz) : null;
}
/** the foe under a finger; the second tap of two may miss a little, because foes do not stand still */
function foeAt(x: number, y: number, at: number): Unit | null { const p = (a: number, b: number, c: number) => view.project(a, b, c), u = enemies.under(x, y, 46, p); return pair.u && at - pair.t < 460 && u !== pair.u && enemies.under(x, y, 92, p) === pair.u ? pair.u : u; }
let restWas = 0, holdWas = 0; const pair: { u: Unit | null; t: number } = { u: null, t: 0 }, mark = new LockMark(scene, world);
/** keep to one foe until it falls; the same again lets go of it */
function lockOn(u: Unit) { const off = enemies.focus === u; enemies.lock(off ? null : u); g.sfx(off ? 'close' : 'lumi', off ? 0.4 : 0.5); if (!off) { save.flags['did:lock'] = 1; try { navigator.vibrate?.(14); } catch { /* not here */ } } }
/** how far away a foe may be for the weapon in the hand to turn to it */
function reachNowOf(id: ItemId) { const c = weaponClass(id); return id === 'skyreach' ? 9 : id === 'dawnpiercer' ? 21 : c === 'bow' ? 15 : isExtreme(id) ? 6.5 : c === 'spear' ? 5.6 : c === 'pick' ? 3.6 : 4.8; }
/** who the blows go to by themselves: the locked foe always, otherwise the nearest. A mouse points for itself. */
function autoFoe(): Unit | null {
  const id = g.held()?.id; enemies.auto = ui.options.auto && (document.body.classList.contains('touch') || keys.has('KeyJ')); if (!playing || g.hp <= 0 || !id || !weaponClass(id) || carried() || build.held || view.first || fishing.active || (!enemies.focus && !enemies.auto)) return null;
  return enemies.pick(hero.pos.x, hero.pos.z, reachNowOf(id));
}
function autoYaw(): number | null { const u = autoFoe(); if (!u) return null; const e = enemies.aimAt(hero.pos.x, hero.pos.z, 21); return e && Math.hypot(e.x - hero.pos.x, e.z - hero.pos.z) > 0.05 ? Math.atan2(e.x - hero.pos.x, e.z - hero.pos.z) : null; }
/** a tap with a weapon in the hand: strike that way. Lasts long enough for a blow that waits behind the one under way */ const tapAim = { yaw: 0, until: 0 }; let tapEnd = 0, tapLate = 0;
function tapStrike(x: number, y: number, thumb: boolean, late = false, at = performance.now()) {
  clearTimeout(tapLate);
  const id = g.held()?.id, seen = playing && !ui.open && g.hp > 0 ? foeAt(x, y, at) : null; if (seen) { if (pair.u === seen && at - pair.t < 460) { lockOn(seen); pair.u = null; } else { pair.u = seen; pair.t = at; } }
  if (!playing || ui.open || g.hp <= 0 || !id || !weaponClass(id) || carried() || fishing.active || (hero.swimming && !creative)) return;
  let way: number | null = null; if (seen) { way = Math.atan2(seen.pos.x - hero.pos.x, seen.pos.z - hero.pos.z); enemies.tap(seen); } const foe = way !== null;
  if (!foe && build.tool) return; /* a pick or an axe digs by resting the finger */ if (!foe && thumb && !late) { tapLate = window.setTimeout(() => { if (stick.id < 0) tapStrike(x, y, true, true); }, 230); return; } /* in the stick's corner this may be the first half of a sprint: wait and see */ way ??= autoYaw() ?? wayTo(x, y); if (way === null) return; if (thumb) stick.short = false;
  byMouse = false; hero.steer = tapAim.yaw = way; tapAim.until = performance.now() + 700; if (attackDown) return; if (mount.beast) { if (!mount.bucking) { hero.yaw = way; mount.act(); } return; } stand(); if (mount.riding) mount.dismount(); if (!combat.busy) hero.yaw = way;
  combat.press(); clearTimeout(tapEnd); tapEnd = window.setTimeout(() => { if (!attackDown) combat.release(); }, weaponClass(id) === 'bow' ? 420 : 50);
}
function facePointer() { // turn towards the mouse on the ground plane
  const a = wayTo(mouse.x, mouse.y); if (a !== null) hero.yaw = a;
}
function select(i: number) { build.cancel(); save.inv.sel = (i + 8) % 8; g.sfx('click', 0.3); changed(); }
/** Turn the camera around the hero, by css pixels of a drag. */
function look(dx: number, dy: number) { const k = 0.0062 * (ui.options.turn ?? 1), f = ui.options.flip ? -1 : 1; view.yawTo -= dx * k * f; view.pitchTo = clamp(view.pitchTo + dy * k * 0.8 * f, view.zoom < 0.19 ? -1.3 : -0.3, 1.45); if (!save.flags['l:look']) save.flags['l:look'] = 1; }
/** something else moves the hero now */ const carried = () => !!(boats!.aboard || ship!.aboard || rails!.ride || sea!.riding);
function dash() { if (ui.open || !playing || carried()) return; if (mount.beast) { mount.act(); return; } stand(); fishing.cancel(); mount.dismount(true); const [x, z] = wish(); if (Math.hypot(x, z) > 0.2) combat.dash(x, z); else combat.dash(Math.sin(hero.yaw), Math.cos(hero.yaw)); }
addEventListener('keydown', e => {
  sound.resume(); if (!playing || ui.open || e.repeat || e.ctrlKey || e.metaKey) return; keys.add(e.code);
  if (e.code === 'Space' || e.code === 'Tab') e.preventDefault(); if (e.code === 'Space') { jump = true; tapJump(); }
  if (e.code === 'KeyW' || e.code === 'ArrowUp') { const now = performance.now(); if (now - sprint.tap < 320) { startSprint(); sprint.tap = 0; } else sprint.tap = now; }
  const n = Number(e.key); if (n >= 1 && n <= 8) select(n - 1);
  const f: Record<string, () => void> = { KeyF: use, KeyE: () => ui.bag(), Tab: () => ui.bag(), KeyC: () => ui.craft('hand'), KeyM: () => showMap(), KeyQ: () => powers.cast(), KeyT: () => powers.next(), KeyV: whistle, KeyG: () => brush(BRUSHES[(BRUSHES.indexOf(build.brush) + 1) % 5]), KeyZ: () => { if (creative) build.undo(); }, KeyY: () => { if (creative) build.redo(); }, Equal: () => zoomBy(-0.08), Minus: () => zoomBy(0.08), KeyX: () => { if (creative) ui.catalog(); else quickTorch(); }, KeyN: () => stars.show(), KeyL: () => journal.show(), Escape: () => { store(); ui.pauseMenu(); }, ShiftLeft: () => { if (!flying) dash(); }, KeyK: dash, KeyJ: () => attack(true), Enter: () => { if (party) { e.preventDefault(); keys.clear(); party.talk(); } }, Slash: () => { if (party) { e.preventDefault(); keys.clear(); party.talk('/'); } } }; f[e.code]?.();
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyJ') attack(false); });
addEventListener('blur', () => { keys.clear(); attack(false); mouse.down = false; endHold(); if (stick.id >= 0) { stick.id = -1; stick.x = stick.y = 0; $('stick').style.display = 'none'; } }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (!playing || ui.open) return; if (e.altKey) select(save.inv.sel + Math.sign(e.deltaY)); else zoomBy(Math.sign(e.deltaY) * 0.08); }, { passive: true }); addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
$('game').addEventListener('pointerdown', e => {
  sound.resume(); if (!playing || ui.open) return;
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; build.cx = e.clientX; build.cy = e.clientY; if (e.button === 2) { orbit = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; return; } if (e.button === 1) { e.preventDefault(); const b = build.brush; build.brush = 'pick'; build.press(true); build.release(); build.brush = b; return; } mouse.down = true; facePointer(); byMouse = true; attack(true); return; }
  lastTouch = performance.now(); document.body.classList.add('touch'); if (!fingers.size) { stickAt = performance.now(); firstDown = e.timeStamp; } fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2 && e.timeStamp - firstDown < 260 && spread() < Math.min(320, innerWidth * 0.42)) { endHold(); dropStick(); stick.short = false; orbit = null; pinch = span(); taps.clear(); return; } if (pinch) return; duo = null; if (fingers.size === 2 && e.timeStamp - firstDown < 260) { const [a, b] = [...fingers]; duo = { a: a[0], b: b[0], A: [...a[1]], B: [...b[1]], t: e.timeStamp, yaw: view.yawTo, pitch: view.pitchTo }; } taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  if (stick.id < 0 && walkSide(e.clientX, e.clientY)) { stick.run = stick.short && performance.now() - stick.up < 340 && Math.hypot(e.clientX - stick.ox, e.clientY - stick.oy) < 120; stick.id = e.pointerId; stickAt = performance.now(); stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX - 60 + 'px'; s.style.top = e.clientY - 60 + 'px'; } else if (!orbit) orbit = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, low: walkSide(e.clientX, e.clientY) }; else if (fingers.size >= 2 && e.pointerId !== stick.id && !walkSide(e.clientX, e.clientY) && !orbit.low) { endHold(); pinch = span(); taps.clear(); } if (!hold && !pinch && (e.pointerId === stick.id || e.pointerId === orbit?.id)) hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false };
});
$('game').addEventListener('dblclick', e => { if (!playing || ui.open || performance.now() - lastTouch < 900) return; const u = enemies.under(e.clientX, e.clientY, 60, (a, b, c) => view.project(a, b, c)); if (u) lockOn(u); });
addEventListener('pointerdown', () => sound.resume());
addEventListener('pointermove', e => {
  const q = taps.get(e.pointerId); if (q && Math.hypot(e.clientX - q.x, e.clientY - q.y) > 14) taps.delete(e.pointerId); if (duo && fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); closing(e.timeStamp); }
  if (hold && e.pointerId === hold.id) { if (hold.on) { build.cx = e.clientX; build.cy = e.clientY; fingers.set(e.pointerId, [e.clientX, e.clientY]); return; } if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) hold = null; }
  if (orbit && e.pointerId === orbit.id && !pinch) { const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y; orbit.x = e.clientX; orbit.y = e.clientY; orbit.far += Math.hypot(dx, dy); if (playing && !ui.open && (e.pointerType !== 'mouse' || orbit.far > 4)) look(dx, dy); if (e.pointerType !== 'mouse') { fingers.set(e.pointerId, [e.clientX, e.clientY]); return; } }
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; build.cx = e.clientX; build.cy = e.clientY; build.mouse = true; byMouse = true; } if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pinch && fingers.size >= 2) { const s = span(); if (!pinching) { if (Math.abs(s / pinch - 1) < 0.1 && Math.abs(s - pinch) < 30) return; pinching = true; pinch = s; return; } setZoom(zoomNow() * (pinch / s)); pinch = s; return; } } if (e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const far = Math.hypot(dx, dy), l = Math.max(48, far); if (far > 76) { /* the pad follows a thumb that wanders off */ const k = 1 - 76 / far, s = $('stick').style; stick.ox += dx * k; stick.oy += dy * k; s.left = stick.ox - 60 + 'px'; s.top = stick.oy - 60 + 'px'; } stick.x = dx / l; stick.y = dy / l; if (stick.run && far > 26 && !sprint.on) startSprint(); ($('stick').firstElementChild as HTMLElement).style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`;
});
const lift = (e: PointerEvent) => { const q = taps.get(e.pointerId); taps.delete(e.pointerId); if (q && e.type === 'pointerup' && e.timeStamp - q.t < 270) tapStrike(q.x, q.y, e.pointerId === stick.id, false, e.timeStamp); fingers.delete(e.pointerId); if (hold?.id === e.pointerId) endHold(true); if (fingers.size < 2) { pinch = 0; pinching = false; } if (orbit && (e.pointerId === orbit.id || (!fingers.size && e.pointerType !== 'mouse'))) { const tap = e.pointerType === 'mouse' && e.button === 2 && orbit.far <= 4; if (e.pointerType !== 'mouse' || e.button === 2 || e.type === 'pointercancel') orbit = null; if (tap && playing && !ui.open) use(); } if (e.pointerType === 'mouse' && mouse.down) { mouse.down = false; attack(false); } if (e.pointerId === stick.id) dropStick(); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
function button(id: string, down: () => void, up?: () => void) { const b = document.getElementById(id); if (!b) return; b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); sound.resume(); if (playing && !ui.open) down(); }); if (up) for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, up); }
{ // the action button is also the cursor: the finger stays captured and its movement steers the "+"
  const b = $('bAct'); let id = -1, x = 0, y = 0; b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); sound.resume(); if (!playing || ui.open || id >= 0) return; id = e.pointerId; x = e.clientX; y = e.clientY; try { b.setPointerCapture(id); } catch { /* old browser */ } byMouse = false; tapAim.until = 0; attack(true); });
  b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; build.drag(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; }); const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; attack(false); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(n, up);
}
button('bBuildUp', () => { climb = 1; }, () => { climb = 0; }); button('bBuildDown', () => { climb = -1; }, () => { climb = 0; });
button('bJump', () => { jump = glide = true; tapJump(); }, () => { glide = false; }); button('bDash', dash); button('bUse', use); button('bBag', () => ui.bag()); button('bMap', () => showMap());
function showMap() { if (dream.active || abyss.on || eve.on) { g.say(eve.on ? 'Lumi: Nobody has drawn yesterday. It was busy.' : 'Lumi: There is no map of this. I checked.', 2.5); return; } ui.map(); }
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
document.addEventListener('visibilitychange', () => { if (document.hidden) store(); sound.sleep(document.hidden); }); addEventListener('pagehide', store);

/* ---------- movement ---------- */
let climb = 0, tapAt = -9; const BRUSHES: Brush[] = ['single', 'paint', 'line', 'box', 'pick'];
function brush(b: Brush) { build.cancel(); build.brush = b; g.sfx('click', 0.4); showBuild(); }
function fly(on: boolean) { flying = on && creative; hero.vy = 0; g.sfx(on ? 'lumi' : 'land', 0.5); showBuild(); }
/** creative: two quick jumps start or stop flying */
function tapJump() { if (!creative) return; const n = performance.now(); if (n - tapAt < 300) { fly(!flying); jump = false; tapAt = -9; } else tapAt = n; }
const fingers = new Map<number, [number, number]>(), /** fingers that have not moved yet */ taps = new Map<number, { x: number; y: number; t: number }>(); let orbit: { id: number; x: number; y: number; far: number; /** came down where the stick lives */ low?: boolean } | null = null, pinch = 0, /** the two fingers have really moved apart or together */ pinching = false, stickAt = 0, byMouse = false; /** where a thumb takes hold of the stick: the lower corner on the walking side. Above it and beside it is room for the camera and for two fingers. Once held, the stick follows the thumb anywhere. */ const walkSide = (x: number, y: number) => { const tall = innerHeight > innerWidth, X = document.body.classList.contains('mirror') ? innerWidth - x : x; return X < innerWidth * (tall ? 0.5 : 0.42) && y > innerHeight * (tall ? 0.52 : 0.34); }, /** how far apart two fingers landed */ spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }; /** Two fingers that came down together, far apart: a stick and a camera, or a pinch about to close? The first steps tell. */
let duo: { a: number; b: number; A: [number, number]; B: [number, number]; t: number; yaw: number; pitch: number } | null = null;
function closing(now: number) {
  if (!duo || pinch) return; const p = fingers.get(duo.a), q = fingers.get(duo.b); if (!p || !q || now - duo.t > 700) { duo = null; return; }
  const { A, B } = duo, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[0] - A[0]) / l, y = (B[1] - A[1]) / l, ax = p[0] - A[0], ay = p[1] - A[1], bx = q[0] - B[0], by = q[1] - B[1], a = ax * x + ay * y, b = -(bx * x + by * y);
  if (a < 11 || b < 11 || a < Math.hypot(ax, ay) * 0.75 || b < Math.hypot(bx, by) * 0.75) return; // both of them, and straight at each other
  view.yawTo = duo.yaw; view.pitchTo = duo.pitch; duo = null; endHold(); dropStick(); stick.short = false; orbit = null; taps.clear(); pinch = span(); pinching = true;
}
const span = () => { const [a, b] = [...fingers].filter(f => f[0] !== stick.id).map(f => f[1]).concat([...fingers.values()]); return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
/** a finger that stays where it is for a second digs what lies under it */ let hold: { id: number; x: number; y: number; t: number; on: boolean } | null = null; const HOLD = 1000;
function endHold(keep = false) { if (hold?.on) { if (keep) build.release(); else build.cancel(); } hold = null; }
function holding() {
  if (!hold) return; if (mount.beast || !playing || ui.open || g.hp <= 0 || dream.active || attackDown || pinch || carried() || (hero.swimming && !creative)) { endHold(); return; } if (hold.on) { if (!build.held) hold = null; return; }
  const n = performance.now(), f = (n - hold.t) / HOLD; if (f < 0.28) return; /* a quick tap is a blow, not a dig */ if (!build.under(hold.x, hold.y)) { hold.t = n; return; } if (f < 1) { build.waiting(hold.x, hold.y, f); return; }
  hold.on = true; if (orbit?.id === hold.id) orbit = null; if (stick.id === hold.id) dropStick(); stand(); if (mount.riding) mount.dismount(); byMouse = false; build.grab(hold.x, hold.y); g.sfx('click', 0.4); try { navigator.vibrate?.(18); } catch { /* not here */ }
}
function dropStick() { stick.up = performance.now(); stick.short = stick.up - stickAt < 260; stick.run = false; stick.id = -1; stick.x = stick.y = 0; $('stick').style.display = 'none'; }
/** zoom as a starting point for more or less: from first person the first step leads out again */ const zoomNow = () => Math.max(0.19, ui.options.zoom);
function setZoom(z: number) { ui.options.zoom = z < 0.2 ? 0 : Math.min(z, ZOOM_MAX); try { localStorage.setItem('solace.options', JSON.stringify(ui.options)); } catch { /* private mode */ } }
const zoomBy = (d: number) => setZoom(zoomNow() + d);
function wish(): [number, number] {
  let ix = stick.x, iy = -stick.y; const k = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0); ix += k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); iy += k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; } const s = Math.sin(view.yaw), c = Math.cos(view.yaw); return [c * ix - s * iy, -s * ix - c * iy];
}
function blocked(x: number, y: number, z: number): boolean {
  for (let k = Math.floor(y + 0.02); k <= Math.floor(y + 1.5); k++) for (const a of [-R, R]) for (const b of [-R, R]) if (world.get(Math.floor(x + a), k, Math.floor(z + b))) return true;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const p = world.propAt(Math.floor(x) + i, Math.floor(z) + j, y), r = p && SOLID_PROP[p.type];
    if (p && r && p.y - y < 1.4 && y < p.y + propHigh(p.type) - 0.06) { const d = Math.hypot(x - p.x - 0.5, z - p.z - 0.5), now = Math.hypot(hero.pos.x - p.x - 0.5, hero.pos.z - p.z - 0.5); if (d < r + R && d < now) return true; }
  }
  return false;
}
/** natural things low enough to simply walk over */ const STEP = new Set<string>(['rock', 'boulder', 'cinderrock', 'geode', 'bogstump', 'ashbones']);
function floorUnder(x: number, y: number, z: number, walk = false) {
  let f = 0; for (const a of [-R, R]) for (const b of [-R, R]) f = Math.max(f, world.floorAt(x + a, y, z + b));
  // a rock, a crate or a table carries whoever has jumped onto it
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = world.propAt(Math.floor(x) + i, Math.floor(z) + j, y), r = p && SOLID_PROP[p.type]; if (!p || !r || p.type === 'campfire' || (walk && !STEP.has(p.type))) continue; const top = p.y + propHigh(p.type); if (top <= y && top > f && Math.hypot(x - p.x - 0.5, z - p.z - 0.5) < r + R) f = top; }
  return f;
}
let edge = 0, air = true;
/** The ladder in the cell the hero stands in. */
function ladderHere(y = hero.pos.y): Prop | null { const x = Math.floor(hero.pos.x), z = Math.floor(hero.pos.z), q = world.propAt(x, z, Math.floor(y + 0.05)); return q && (q.type === 'ladder' || q.type === 'rope_ladder') && y >= q.y - 0.3 && y < q.y + 1 ? q : null; }
let letGo = 0, onLadder = false;
/** Push towards the wall to go up, away from it to go down, jump to let go. Returns true while the ladder carries the hero. */
function climbing(dt: number, dx: number, dz: number, l: number): boolean {
  letGo -= dt; onLadder = false; const p = hero.pos, q = letGo > 0 ? null : ladderHere(); if (!q) return false; const [a, b] = LEAN[q.rot & 3], to = l > 0.2 ? (dx * a + dz * b) / l : 0, floor = world.floorAt(p.x, p.y + 0.05, p.z), low = p.y <= floor + 0.02; if (low && to < 0.35) return false; if (!low && hero.vy > 4) return false;
  if (jump && !low) { letGo = 0.35; jump = false; hero.vy = 3.5; hero.push.set(-a * 5, 0, -b * 5); return false; }
  const v = to > 0.35 || keys.has('Space') ? 3.1 : to < -0.35 || (l > 0.2 && !low && Math.abs(to) <= 0.35) ? -3.6 : 0, ease = Math.min(1, dt * 10); jump = false; onLadder = true; hero.swimming = hero.gliding = sprint.on = hero.sprinting = false; hero.vy = 0; hero.grounded = true; hero.yaw = Math.atan2(a, b); hero.speed = Math.abs(v) * 0.6; air = true;
  p.x += (q.x + 0.5 + a * 0.14 - p.x) * ease; p.z += (q.z + 0.5 + b * 0.14 - p.z) * ease; let y = p.y + v * dt; if (v > 0 && world.get(q.x, Math.floor(y + 1.55), q.z)) y = p.y; if (y < floor) y = floor; p.y = y; if (v && Math.floor(y * 2) !== Math.floor((y - v * dt) * 2)) g.sfx('step_grass', 0.25);
  const top = q.y + 1; if (v > 0 && y > top - 0.06 && !ladderHere(top + 0.1)) { const X = q.x + 0.5 + a * 0.85, Z = q.z + 0.5 + b * 0.85; for (const t of [top, top + 1]) if (!blocked(X, t, Z) && world.get(q.x + a, t - 1, q.z + b)) { p.set(X, t, Z); return true; } p.y = Math.min(p.y, top - 0.06); } return true;
}
/** Far from any shore the arms give out. */
let tired = 0;
function farOut(dt: number) {
  if (creative || !hero.swimming || world.sea(hero.pos.x, hero.pos.z) < 0.35) { tired = 0; return; } g.stamina = Math.max(0, g.stamina - dt * (0.04 + REFILL * g.stats.breath / Math.max(0.35, g.stats.rollCost)));
  if (!save.flags['l:sea']) { save.flags['l:sea'] = 1; g.say('Lumi: That is a LOT of water. We cannot swim all of it. A raft is ten wood and six fiber. I counted.', 7); }
  if (g.stamina <= 0 && (tired += dt) > 2.6) { tired = 0; g.hp = Math.max(0, g.hp - 1); hurtFx = 1; ui.hurt(); g.sfx('hurt', 0.6); if (g.hp <= 3) g.say('Lumi: Turn back. Please. Anything that floats.', 3); }
}
function move(dt: number) {
  if (seat) { const [a, b] = wish(); if (Math.hypot(a, b) > 0.2 || jump || hero.push.length() > 0.5 || g.hp <= 0 || Math.hypot(hero.pos.x - seat.x, hero.pos.z - seat.z) > 3.5) { if (Math.hypot(hero.pos.x - seat.x, hero.pos.z - seat.z) > 3.5) { seat = null; hero.seated = false; } else stand(); jump = false; } else { hero.speed = 0; hero.vy = 0; if ((seat.t += dt) > 3) { seat.t = 0; g.heal(1); } return; } }
  const [dx, dz] = wish(), l = Math.hypot(dx, dz), p = hero.pos;
  if (carried()) { sprint.on = hero.sprinting = false; jump = false; if (mount.riding) mount.dismount(true); if (flying) { boats!.leave(); ship!.leave(); rails!.off(); sea!.stop(); } else { if (boats!.aboard) boats!.drive(dt, dx, dz); else if (ship!.aboard) ship!.drive(dt, dx, dz, boats!.wind); else if (rails!.ride) rails!.drive(dt, dx, dz); else sea!.drive(dt); return; } }
  if (mount.bucking) { mount.push = clamp(stick.x * 1.6 + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), -1, 1); hero.speed = 0; jump = false; return; }
  if (!flying && !mount.riding && climbing(dt, dx, dz, l)) return;
  if (sprint.on && (g.stamina <= 0 || l < 0.5 || flying || hero.swimming || hero.riding > 0.05 || !(keys.has('KeyW') || keys.has('ArrowUp') || stick.run))) { sprint.on = false; if (g.stamina <= 0) stick.run = false; }
  const fast = hero.sprinting = sprint.on && !combat.busy && !hero.gliding; if (fast) { if (!creative) g.stamina = Math.max(0, g.stamina - dt * BURN / g.stats.breath); sprint.dust -= dt; if (hero.grounded && sprint.dust < 0) { sprint.dust = 0.17; bits.burst(p.x - dx * 0.3, p.y + 0.08, p.z - dz * 0.3, ['#c9bfa4', '#a89a7c'], 2, 1.1); } } $('stick').classList.toggle('run', fast);
  const sp = (flying ? 10 : hero.swimming ? (tired > 0 ? 1.6 : 2.7) : 4.9 * (fast ? SPRINT : 1) * g.stats.speed * mount.speed * airs.speed) * (combat.busy ? 0.5 : 1) * (farm.wading(hero.pos.x, hero.pos.y, hero.pos.z) ? 0.72 : 1) * combat.slowMul * (enemies.slow > 0 ? 0.5 : 1);
  hero.speed = l * sp; if (l > 0.15 && !combat.busy) hero.yaw = Math.atan2(dx, dz); hero.push.multiplyScalar(Math.exp(-dt * 7));
  const mx = (dx * sp + hero.push.x) * dt, mz = (dz * sp + hero.push.z) * dt, can = hero.grounded || hero.swimming, up = Math.floor(p.y + 0.05) + 1, x0 = p.x, z0 = p.z;
  for (const [ax, az] of [[mx, 0], [0, mz]]) {
    if (!ax && !az) continue;
    if (!blocked(p.x + ax, p.y, p.z + az)) { p.x += ax; p.z += az; }
    else if (can) { // a block or a rock in the way is a step, a trunk or a wall is not
      const t = floorUnder(p.x + ax, Math.max(up, p.y + 1.12) + 0.05, p.z + az, true); if (t > p.y + 0.02 && t <= Math.max(up, p.y + 1.12) + 0.02 && !blocked(p.x + ax, t, p.z + az) && !blocked(p.x, t, p.z)) { p.x += ax; p.z += az; p.y = t; hero.vy = 0; }
    }
  }
  if (l > 0.15 && dt > 0 && !flying) hero.speed = Math.min(hero.speed, Math.hypot(p.x - x0, p.z - z0) / dt); // pushing against something: stand, do not run on the spot
  const wet = world.isWater(Math.floor(p.x), Math.floor(p.z)) && p.y < WATER_Y - 0.4 && world.ceilingAt(Math.floor(p.x), Math.floor(p.y + 0.05), Math.floor(p.z)) > WATER_Y, floor = floorUnder(p.x, p.y + 0.05, p.z), was = hero.grounded;
  if (wet && !hero.swimming && hero.vy < -3) { bits.burst(p.x, WATER_Y, p.z, ['#bfeaf0', '#7fc4d6'], 14, 3); g.sfx('splash'); }
  hero.swimming = wet && floor < WATER_Y - 0.9; edge = hero.grounded ? 0.1 : edge - dt;
  const hold = keys.has('Space') || glide;
  if (flying) { // no gravity, no water, just up and down
    hero.swimming = false; const v = (hold || climb > 0 ? 1 : 0) - (keys.has('ShiftLeft') || climb < 0 ? 1 : 0); hero.vy += (v * 8 - hero.vy) * Math.min(1, dt * 10); const ny = Math.min(H + 6, p.y + hero.vy * dt); jump = false; hero.grounded = false;
    if (hero.vy > 0 && blocked(p.x, ny, p.z)) hero.vy = 0; else if (ny <= floor) { p.y = floor; hero.vy = 0; if (v < 0) { hero.grounded = true; fly(false); } } else p.y = ny; return;
  }
  if (hero.swimming) { hero.vy = (WATER_Y - 0.85 - p.y) * 5; hero.grounded = false; }
  else if ((hero.grounded || edge > 0) && (jump || keys.has('Space')) && hero.vy <= 0.1) { hero.vy = 7.8; hero.grounded = false; edge = 0; g.sfx('jump', 0.5); }
  else if (!hero.grounded && jump && air && stars.has('cloud')) { air = false; hero.vy = 7.4; g.sfx('dash', 0.5); bits.sparkle(p.x, p.y, p.z, ['#ffffff', '#d9b0ff', '#bfe4ff'], 14, 3); enemies.fx.ring(p.x, p.y, p.z, 0.1, 1.2, 0.5, 0.3, ['#ffffff', '#d9b0ff', '#8f6fd8']); }
  else { hero.vy = Math.max(-22, hero.vy - 21 * dt); hero.gliding = hold && hero.vy < -1.2 && g.count('glider') > 0 && !hero.grounded; if (hero.gliding) { hero.vy = Math.max(hero.vy, -1.6); hero.speed *= 1.25; } }
  if (hero.grounded || hero.swimming) { air = true; hero.gliding = false; } jump = false; p.y += hero.vy * dt;
  if (hero.vy > 0 && blocked(p.x, p.y, p.z)) { p.y -= hero.vy * dt; hero.vy = 0; }
  if (p.y <= floor && hero.vy <= 0) { if (!was && hero.vy < -6) { g.sfx('land', 0.6); bits.burst(p.x, floor + 0.1, p.z, ['#cbbf9a', '#a8a08a'], 5, 1.4); } p.y = floor; hero.vy = 0; hero.grounded = true; } else if (p.y > floor + 0.02) hero.grounded = false;
  if (p.y < -5) place(spawn[0], world.floorAt(spawn[0], H - 1, spawn[2]), spawn[2]);
}

/* ---------- using the world ---------- */
type Aim = { kind: 'prop'; p: Prop } | { kind: 'dig' | 'put'; x: number; y: number; z: number } | null;
const PLACED = PLACEABLE_PROPS, TREES = new Set(['oak', 'pine', 'snowpine', 'cactus', 'birch', 'deadtree', 'autumn', 'blossom', 'willow']), FIXED = new Set(['lonedoor', 'beacon', 'altar', 'bed', 'sign', 'oven', 'chair', 'stool', 'bench']);
const GATHER: Record<string, [ItemId, number]> = { bush: ['berries', 2], tuft: ['fiber', 1], tallgrass: ['fiber', 1], reeds: ['fiber', 2], drygrass: ['fiber', 1], wheat: ['puffwheat', 2], lanternflower: ['fiber', 1], flower: ['fiber', 1], mushroom: ['mushroom', 1], glowshroom: ['mushroom', 1], crystal: ['light_shard', 1], bones: ['bone', 2], crate: ['wood', 2], barrel: ['wood', 2], rock: ['stone', 3], boulder: ['stone', 6], lily: ['fiber', 1], cactus: ['fiber', 2] };
const itemOfProp = (t: string) => t === 'elder_sapling' ? 'elder_seed' : t === 'rail_bend' || t === 'rail_slope' ? 'rail' : t === 'gate_open' ? 'gate' : t === 'stove_lit' ? 'stove' : (ITEMS[t as ItemId] ? (t as ItemId) : (Object.keys(ITEMS) as ItemId[]).find(k => ITEMS[k].prop === t)); const shaking = new Set<Prop>();
function aim(): Aim {
  const s = g.held(), def = s && ITEMS[s.id], p = hero.pos, fx = Math.sin(hero.yaw), fz = Math.cos(hero.yaw), x = Math.floor(p.x + fx * 0.95), z = Math.floor(p.z + fz * 0.95), y = Math.floor(p.y + 0.05);
  if (def?.kind === 'block') {
    const hx = Math.floor(p.x), hz = Math.floor(p.z), side = Math.abs(fx) > Math.abs(fz), ax = side ? Math.sign(fx) : 0, az = side ? 0 : Math.sign(fz);
    if (s!.id === 'ladder' && (world.get(hx + ax, y, hz + az) || ladderHere())) return { kind: 'put', x: hx, y, z: hz }; // against the wall in front
    if (s!.id === 'rope_ladder' && world.get(hx, y - 1, hz) && !world.get(hx + ax, y - 1, hz + az)) return { kind: 'put', x: hx + ax, y: y - 1, z: hz + az }; // over the edge in front
    if (s!.id === 'rope_bridge' && !world.get(hx + ax, y - 1, hz + az) && world.get(hx, y - 1, hz)) return { kind: 'put', x: hx + ax, y: y - 1, z: hz + az }; // one step ahead
    for (const k of [y - 1, y, y + 1]) if (!world.get(x, k, z) && world.get(x, k - 1, z)) { const q = world.propAt(x, z, k); if (q && q.y === k && SOLID_PROP[q.type]) return null; return k >= y && Math.abs(p.x - x - 0.5) < 0.5 + R && Math.abs(p.z - z - 0.5) < 0.5 + R ? null : { kind: 'put', x, y: k, z }; }
    return null;
  }
  let best: Prop | null = null, bd = 2;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const q = world.propAt(Math.floor(p.x) + i, Math.floor(p.z) + j, p.y); if (!q || Math.abs(q.y - p.y) > 1.4 || (FIXED.has(q.type as string) && !((q.type === 'bed' || q.type === 'lonedoor') && isPlaced(q)))) continue;
    const dx = q.x + 0.5 - p.x, dz = q.z + 0.5 - p.z, d = Math.hypot(dx, dz) + (SOLID_PROP[q.type] ? 0 : 0.35); if (d < bd && (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > 0.45) { bd = d; best = q; }
  }
  if (best) return { kind: 'prop', p: best };
  if (def?.weapon === 'hoe') for (const k of [y, y - 1, y - 2]) { const b = world.get(x, k, z); if (b) return b === B.bedrock ? null : { kind: 'dig', x, y: k, z }; }
  if (def?.weapon === 'pick') for (const k of g.t - ahead < 1.1 ? [y, y + 1] : [y, y + 1, y - 1]) { const b = world.get(x, k, z); if (b && b !== B.bedrock) return { kind: 'dig', x, y: k, z }; }
  return null;
}
let ahead = -9; /** when the last block straight ahead was struck */
/** X: a torch at your feet, without changing what is in your hand. */
function quickTorch() {
  if (ui.open || !playing || g.hp <= 0 || dream.active || hero.swimming || flying) return; const x = Math.floor(hero.pos.x), y = Math.floor(hero.pos.y + 0.05), z = Math.floor(hero.pos.z), fx = Math.round(Math.sin(hero.yaw)), fz = Math.round(Math.cos(hero.yaw));
  if (!creative && !g.count('torch')) { g.sfx('deny', 0.5); g.say('Lumi: No torches left. Wood and coal make more.', 2.5); return; }
  for (const [a, b] of [[-fx, -fz], [-fz, fx], [fz, -fx], [fx, fz]]) { const X = x + a, Z = z + b, q = world.propAt(X, Z, y); if (world.get(X, y, Z) || !world.get(X, y - 1, Z) || (q && q.y === y) || build.h.refuse(X, y, Z)) continue; if (!creative) g.take('torch', 1); world.addProp('torch', X, y, Z, 0); hero.gesture('place', 0.35); g.sfx('place'); g.sfx('fire', 0.3); changed(); lightMap(); save.flags['did:torch'] = 1; return; }
  g.sfx('deny', 0.5);
}
let toldTool = -99; /** now and then Lumi says why this takes so long */
function wrongTool(tree: boolean) { if (g.t - toldTool < 25) return; toldTool = g.t; g.say(tree ? 'Lumi: An axe would do this far quicker.' : 'Lumi: This wants a pickaxe. Anything else takes ages.', 3); }
const LEAF = ['#5da04b', '#8cc156', '#418545', '#6b4631'], ROCK = ['#8c909f', '#a3a7b5', '#74788a'];
/** A charge from the saddle. It goes through what grew there, never through what somebody built. */
function crash(x: number, y: number, z: number, dx: number, dz: number, what: 'tree' | 'rock'): boolean {
  let hit = false; if (eve.on || abyss.on || dream.active) return false; if (world.structures(x, z, 40).some(s => Math.hypot(s.x - x, s.z - z) < s.r + 2)) return false; const Y = Math.floor(y + 0.05);
  for (let f = 0.6; f <= 1.9; f += 0.65) for (let w = -1; w <= 1; w++) {
    const X = Math.floor(x + dx * f - dz * w * 0.9), Z = Math.floor(z + dz * f + dx * w * 0.9), q = world.propAt(X, Z, y); if (q && SOLID_PROP[q.type] && Math.abs(q.y - y) < 1.6 && !isPlaced(q)) { const wild = FLORA[q.type], tree = TREES.has(q.type as string) || !!wild?.tree, rock = /^(rock|boulder|crystal)$/.test(q.type) || !!wild?.rock; if (what === 'tree' ? tree : rock) { q.hp = 0.01; hitProp(q, true); hit = true; } }
    if (what === 'rock') for (let k = Y; k <= Y + 3; k++) { const id = world.get(X, k, Z); if (!id || W.BLOCK_DROP[id] !== 'stone' || world.edits.get(`${X},${k},${Z}`)?.[3] === id || rites.ward(X, k, Z)) continue; world.set(X, k, Z, 0); farm.dug(X, k, Z, id); hit = true; bits.burst(X + 0.5, k + 0.5, Z + 0.5, ROCK, 4, 3); if (Math.random() < 0.34) drop(X + 0.5, k + 0.5, Z + 0.5, 'stone'); }
  }
  if (hit) { g.sfx(what === 'tree' ? 'fell' : 'break', 0.7); changed(); } return hit;
}
function hitProp(p: Prop, crushed = false) {
  if (party?.locked(`${p.x},${p.y},${p.z}`)) { g.sfx('deny', 0.5); ui.toast('Somebody has it open'); return; }
  const type = p.type as string, s = g.held(), def = s && ITEMS[s.id], wild = FLORA[type], tree = TREES.has(type) || !!wild?.tree, soft = !SOLID_PROP[p.type] || type === 'bush', right = tree ? def?.weapon === 'axe' : type === 'rock' || type === 'boulder' || type === 'crystal' || wild?.rock ? def?.weapon === 'pick' : true;
  if (type === 'helm' || type === 'mainmast') { g.sfx('deny', 0.5); g.say('Lumi: Not that part. That part is the boat.', 2.5); return; } if (eve.on && type === 'yesterbloom') { wildPick()?.go(); return; } if (eve.on) { g.sfx('deny', 0.4); g.say('Lumi: Leave it. Somebody is going to want that tomorrow. ...I mean today. I mean then.', 3.5); return; } if (isCrop(type)) { farm.pull(p); return; } if ((type === 'chest' || FIXED.has(type)) && !isPlaced(p)) return; const mine = PLACED.has(type) && isPlaced(p);
  p.hp -= (right ? (1 + ((def?.tier || 1) - 1) * 0.45) / 1.5 : def?.weapon ? 0.13 : 0.2) * g.stats.gather; if (!right && !soft && !mine && !crushed) wrongTool(tree); if (soft || mine) p.hp -= 1; p.shake = 1; world.touchProp(p); shaking.add(p); if (!soft) { stop = 0.045; shake = Math.max(shake, 0.06); }
  bits.burst(p.x + 0.5, p.y + (tree ? 1.1 : 0.4), p.z + 0.5, wild?.bits ?? (tree || soft ? LEAF : ROCK), soft ? 5 : 7, 2.4); g.sfx(tree ? 'chop' : soft ? 'step_grass' : 'mine', 0.8);
  { const rock = type === 'rock' || type === 'boulder' || type === 'crystal' || !!wild?.rock; combat.work(p.x + 0.5, p.y + (tree ? 0.85 : soft ? 0.3 : 0.5), p.z + 0.5, soft ? 'soft' : rock ? 'rock' : 'wood', p.hp <= 0.01, tree ? undefined : wild?.bits); }
  if (p.hp > 0.01) return;
  world.removeProp(p); shaking.delete(p); const X = p.x + 0.5, Z = p.z + 0.5; if (type === 'rope_ladder') for (const d of [1, -1]) for (let k = p.y + d; ; k += d) { const q = world.propAt(p.x, p.z, k); if (!q || q.type !== 'rope_ladder' || q.y !== k) break; world.removeProp(q); } /* one rope, one piece in the bag */ if (tree) { bits.burst(X, p.y + 1.8, Z, LEAF, 26, 4); g.sfx('fell'); shake = Math.max(shake, 0.12); } else g.sfx('break', 0.6);
  if (soft && !mine && !type.startsWith('wild_') && Math.random() < 0.06 * g.stats.luck) { const l = WILD_IN[world.biome(p.x, p.z)]; if (l) drop(X, p.y + 0.6, Z, `seed_${l[Math.floor(Math.random() * l.length)]}`); }
  if (mine || type === 'chest') { drop(X, p.y + 0.6, Z, itemOfProp(type)!); const id = `${p.x},${p.y},${p.z}`; if (type === 'chest' || type === 'larder') { for (const q of save.chests[id] || []) if (q) { drop(X, p.y + 0.8, Z, q.id, q.n); if (q.core) drop(X, p.y + 0.8, Z, `core_${q.core}`, 1); } delete save.chests[id]; } return; }
  if (wild) { for (const [id, a, b, c] of wild.gives) if (Math.random() < (c ?? 1) * (c && c < 0.5 ? g.stats.luck : 1)) drop(X, p.y + (tree ? 1.2 : 0.6), Z, id, a + Math.floor(Math.random() * (b - a + 1))); return; }
  const l = GATHER[type]; if (l) drop(X, p.y + 0.6, Z, l[0], l[1]); if (tree && type !== 'cactus') { drop(X, p.y + 1, Z, 'wood', 4); if (type === 'oak' && Math.random() < 0.35) drop(X, p.y + 1.4, Z, 'apple'); if (type !== 'deadtree' && Math.random() < 0.3) drop(X, p.y + 1.2, Z, 'sapling'); }
}
/** Food works the same from the hand and from the bag. */
function eatOne(id: ItemId): boolean { if (g.hp >= g.maxHp && !isMeal(id) && !home.wants) return false; home.ate(id); g.heal((ITEMS[id].heal || 1) * (stars.has('stew') ? 1.5 : 1)); stars.eat(id); g.sfx('eat'); bits.burst(hero.pos.x, hero.visY + 1.3, hero.pos.z, ['#ff8a78', '#ffd0a3'], 8, 2); return true; }
ui.onEat = eatOne; home.relight = () => lightMap();
const isPlaced = (p: Prop) => [...world.addedProps.values()].some((q: any) => (Array.isArray(q) ? q[1] === p.x && q[3] === p.z : q.x === p.x && q.z === p.z));
function useOnWorld() {
  const s = g.held(), def = s && ITEMS[s.id];
  if (s && def?.kind === 'food') { if (!eatOne(s.id)) { g.say('Lumi: Save it. You are full.', 2.5); return; } g.take(s.id, 1); return; }
  if (def?.weapon === 'sickle' && !eve.on && !dream.active && farm.reap(def.tier || 1)) return;
  if (wildlife.strikeAt(hero.pos.x + Math.sin(hero.yaw), hero.pos.z + Math.cos(hero.yaw), 1.2)) return;
  const a = aim(); if (!a) return; if (dream.active) { g.sfx('deny', 0.4); g.say('Lumi: You cannot take a dream apart. I tried.', 2.5); return; } if (a.kind === 'prop') { hitProp(a.p); return; }
  if (a.kind === 'dig') { if (a.y >= Math.floor(hero.pos.y + 0.05)) ahead = g.t; build.strike(a.x, a.y, a.z); }
}
combat.task = () => { const a = aim(); if (!a) return null; if (a.kind === 'dig') { const k = a.y - Math.floor(hero.pos.y + 0.05); return k < 0 ? 'low' : 'rock'; } if (a.kind !== 'prop') return null; const t = a.p.type as string; return TREES.has(t) || FLORA[t]?.tree ? 'tree' : !SOLID_PROP[a.p.type] || t === 'bush' ? 'soft' : 'rock'; };
ship = new Ship(g, wildlife, () => { lightMap(); changed(); }); rails = new Rails(g, wildlife, () => save.lit.map(beaconById).filter((q): q is Structure => !!q), () => { changed(); }); sea = new Deep(g);
const build = new Build(g, { till: (x, y, z) => { const no = eve.on || abyss.on || dream.active ? 'Lumi: Not here. This ground is not ours to open.' : rites.ward(x, y, z); if (no) { g.say(no, 2.5); g.sfx('deny', 0.5); return false; } return farm.till(x, y, z); }, pour: (x, y, z) => { if (eve.on || abyss.on || dream.active) { g.sfx('deny', 0.5); return; } farm.pour(x, y, z); }, dug: (x, y, z, was) => { if (!eve.on && !abyss.on && !dream.active) farm.dug(x, y, z, was); }, filled: (x, y, z) => farm.filled(x, y, z), rail: (x, y, z) => rails!.lay(x, y, z), work: (x, y, z, m, broke, cols) => combat.work(x, y, z, m, broke, cols), ward: (x, y, z) => (eve.on && (g.held()?.id !== 'lone_door' || build.tool !== 'put') ? 'Lumi: We cannot move yesterday about. Only doors work in here.' : rites.ward(x, y, z)), front: aim, blocked, hitProp, plant: (id, x, y, z) => farm.plant(id, x, y, z), changed: () => { lightMap(); ui.refresh(); showBuild(); },
  refuse: (x, y, z) => { const id = g.held()?.id ?? ''; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = world.propAt(x + i, z + j, y); if (q?.type === 'beacon' && Math.abs(q.y - y) < 5) return 'Lumi: Not on the beacon, silly.'; } return id.startsWith('seed_') && build.tool === 'put' ? farm.refuse(x, y, z) : null; } });
/** Fruit that can be taken without hurting the plant; it grows back. */
function wildPick(): Use {
  const X = Math.floor(hero.pos.x), Z = Math.floor(hero.pos.z); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = world.propAt(X + i, Z + j, hero.pos.y), k = q && FLORA[q.type]?.pick; if (!q || !k || Math.hypot(q.x + 0.5 - hero.pos.x, q.z + 0.5 - hero.pos.z) > 1.9 || Math.abs(q.y - hero.pos.y) > 1.6) continue; const key = `pick:${q.x},${q.z}`; if ((save.flags[key] ?? -99) + k.days > g.day) continue;
    return { label: k.label, go: () => { save.flags[key] = g.day; const [id, a, b] = k.gives; drop(hero.pos.x, hero.pos.y + 1, hero.pos.z, id, a + Math.floor(Math.random() * (b - a + 1))); g.sfx('pickup'); q.shake = 1; world.touchProp(q); shaking.add(q); bits.burst(q.x + 0.5, q.y + 1.2, q.z + 0.5, FLORA[q.type].bits ?? LEAF, 6, 2); g.xp(2); g.log('foraged'); } }; } return null;
}
function nearCrop(): Prop | null { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = world.propAt(Math.floor(hero.pos.x) + i, Math.floor(hero.pos.z) + j, hero.pos.y); if (q && String(q.type).startsWith('ripe_') && Math.abs(q.y - hero.pos.y) < 1.5) return q; } return null; }
const USE = new Set(['beacon', 'chest', 'table', 'forge', 'campfire', 'altar', 'bed', 'sign', 'oven', 'chair', 'stool', 'bench', 'gate', 'gate_open', 'stove', 'stove_lit', 'nestbox', 'trough', 'larder']);
function near(type: string | null, r: number): Prop | null {
  let best: Prop | null = null, bd = r; const n = Math.ceil(r); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const q = world.propAt(Math.floor(hero.pos.x) + i, Math.floor(hero.pos.z) + j, hero.pos.y); if (!q || (type ? q.type !== type : !USE.has(q.type as string)) || Math.abs(q.y - hero.pos.y) > 2.2) continue; const d = Math.hypot(q.x + 0.5 - hero.pos.x, q.z + 0.5 - hero.pos.z); if (d < bd && !(d > 1.6 && /^(gate|trough|nestbox)/.test(q.type))) { bd = d; best = q; } }
  return best;
}
type Use = { label: string; go: () => void } | null; let target: Use = null;
function findUse(): Use {
  if (mount.beast) return mount.bucking ? null : { label: 'Get off', go: () => mount.dismount() };
  if (events.near()) return { label: 'Pick up the star', go: () => events.gather() }; if (dream.active) return null;
  if (eve.on) { const c = eve.find(); if (c) return c; const p = near(null, 2.2), t = p?.type as string | undefined; if (p && (t === 'chair' || t === 'stool' || t === 'bench')) return seat ? null : { label: 'Sit down', go: () => sit(p) }; return wildPick(); }
  const body = remains.near(); if (body) return body; if (!guest) { const d = eve.find() ?? peddler.find() ?? trails.find(); if (d && !carried()) return d; } else { const d = eve.find(); if (d) return { label: d.label, go: () => notYet() }; } if (!abyss.on && !guest) { const q = rails!.ride || ship!.aboard ? null : boats!.near(), c = q ?? (rails!.ride ? null : ship!.near()) ?? rails!.near() ?? sea!.near(); if (c) return c; if (carried()) return null; }
  if (abyss.on) { const c = near('chest', 2.2); return abyss.find() ?? rites.find() ?? (c ? { label: 'Open chest', go: () => openChest(c) } : null); }
  const n = npcs.nearest(hero.pos.x, hero.pos.z, 2.1); if (n) return { label: `Talk to ${n.name}`, go: () => { void npcs.talk(n.id).then(() => { changed(); store(); }); } };
  const o = rites.find(); if (o) return guest ? { label: o.label, go: () => notYet() } : o; const v = visits.find(); if (v) return v;
  const p = near(null, 2.6) ?? near('beacon', 4.6), type = p?.type as string | undefined;
  if (p && type) {
    if (type === 'beacon') { const s = world.beaconFor(p.x, p.z); if (igniting || lastStand || enemies.boss) return null; if (save.lit.includes(s.id) || waving || vigil) return save.lit.includes(s.id) ? { label: 'Rest by the fire', go: () => { g.heal(g.maxHp); hero.cheer(0.8); g.sfx('lumi'); store(); void rest(); } } : null; return { label: 'Light the beacon', go: () => tryBeacon(s) }; }
    if (type === 'chest') return { label: 'Open chest', go: () => openChest(p) }; if (type === 'larder') return { label: 'Open the larder', go: () => { g.sfx('chest', 0.5); ui.chest(`${p.x},${p.y},${p.z}`, 'Larder'); } };
    const hu = home.find(p); if (hu) return hu;
    if (type === 'table') return { label: 'Craft at the table', go: () => ui.craft('table') }; if (type === 'forge') return { label: 'Use the forge', go: () => ui.craft('forge') }; if (type === 'campfire' || type === 'oven') return { label: 'Cook', go: () => ui.craft('campfire') };
    if (type === 'chair' || type === 'stool' || type === 'bench') return seat ? null : { label: 'Sit down', go: () => sit(p) };
    if (type === 'sign') return { label: 'Read', go: () => read(p) };
    if (type === 'altar') return { label: 'Socket a core', go: () => ui.socket() };
    if (type === 'bed') return { label: 'Sleep until morning', go: () => { void bedtime(); } };
  }
  const beast = guest ? null : wildlife.offer(hero.pos.x, hero.pos.z, 1.7); if (beast && STEEDS[beast.id]) return { label: beast.label, go: beast.go }; // nobody that size waits behind a turnip
  const w = wildPick(); if (w) return w;
  const crop = nearCrop(); if (crop) return { label: 'Harvest', go: () => farm.pull(crop) }; const wa = home.tend(); if (wa) return wa;
  const a = guest ? null : wildlife.offer(hero.pos.x, hero.pos.z, 1.7); if (a) return { label: a.label, go: () => { a.go(); if (a.id === 'sheep') story.remark('sheep'); } };
  if (!creative && g.underground > 0.6 && g.count('torch') && !lamps.some(l => l.k >= 0 && l.k < 6) && !enemies.nearest(hero.pos.x, hero.pos.z, 5)) return { label: 'Put down a torch', go: quickTorch };
  return null;
}
/** Sitting: nothing happens, slowly, and it helps. */
let seat: { x: number; y: number; z: number; t: number } | null = null;
function sit(p: Prop) {
  if (hero.swimming || flying || mount.riding || fishing.active || enemies.nearest(hero.pos.x, hero.pos.z, 9)) { g.say('Lumi: Not a great moment to sit down.', 2.5); return; }
  seat = { x: hero.pos.x, y: hero.pos.y, z: hero.pos.z, t: 0 }; hero.pos.set(p.x + 0.5, p.y, p.z + 0.5); hero.yaw = p.rot * Math.PI / 2; hero.vy = hero.speed = 0; hero.push.set(0, 0, 0); hero.seated = true; hero.grounded = true; g.sfx('equip', 0.4); g.log('sits');
  if (!save.flags['l:sit']) { save.flags['l:sit'] = 1; g.say('Lumi: Oh. We are just sitting. This is nice. Nobody told me about sitting.', 5); }
}
function stand() { if (!seat) return; hero.pos.set(seat.x, seat.y, seat.z); hero.seated = false; seat = null; }
/** Why nobody can fall asleep into the dream right now, or null. */
function wakeful(): string | null {
  if (guest) return 'Warm. The stairs are only wide enough for one. Not while we have company.';
  if (rites.locked || enemies.nearest(hero.pos.x, hero.pos.z, 9)) return 'Not with that thing nearby.'; if (events.siege) return 'Tonight? With THAT moon? I do not want to see what it dreams about.';
  if (g.night < 0.4 && !creative) return 'Warm. Come back after dark, with a dream candle. Dreams do not work in the daytime. I tried.'; if (!g.count('dream_candle')) return 'Warm. No candle, no stairs. Honey, stardust and a light shard make a dream candle, over a campfire. Tally sells them, too.'; return null;
}
async function drift() { if (wakeful() || !g.take('dream_candle', 1)) return; fishing.cancel(); mount.dismount(true); store(); await dream.enter(); }
/** At a burning beacon: just warm hands, or something stranger. Each dream costs a candle; the first one is a present. */
async function rest() {
  if (!save.flags['l:candle']) {
    save.flags['l:candle'] = 1; if (!save.log['dream:best']) { await ui.talk(['Warm. ...Look into it for a moment. Past the bright part. Do you see stairs? They go DOWN.', 'You cannot just walk in. It takes a dream candle, one for each time, and it has to be dark out. I saved one. Do not ask from where.'].map(text => ({ who: 'Lumi', portrait: 'lumi', text }))); g.give('dream_candle', 1); if (wakeful()) { g.say('Lumi: Tonight, then. Here, or beside a bed.', 4); return; } }
  }
  const no = wakeful(); if (no) { g.say('Lumi: ' + no, 4.5); return; } const best = save.log['dream:best'] ?? 0, n = g.count('dream_candle');
  const k = await ui.talk([{ who: 'Lumi', portrait: 'lumi', text: best ? `Warm. The stairs are still there. We got to floor ${best} last time.` : 'Warm. The stairs are still there. Shall we?', choices: [creative ? 'Light a dream candle (the Deep Dream)' : `Light a dream candle (you have ${n})`, 'Just warm my hands'] }]); if (k === 0) await drift();
}
/** Into bed: until morning, or down the stairs. */
async function bedtime() {
  if (guest || wakeful()) { await sleep(); return; } const k = await ui.talk([{ who: 'Lumi', portrait: 'lumi', text: 'Ordinary sleep, or the other kind?', choices: ['Sleep until morning', `Light a dream candle${creative ? '' : ` (you have ${g.count('dream_candle')})`}`, 'Not yet'] }]); if (k === 0) await sleep(); else if (k === 1) await drift();
}
const visits = new Visits(g, { stars, powers, go: (x, y, z) => { place(x, y, z); stream(5); lightMap(); }, sleep: () => void sleep(), open: () => {}, fade: async f => { await ui.fade(1, 0.5, '#e6dcff'); f(); await ui.fade(0, 0.7, '#e6dcff'); } });
const SIGNS: Record<string, string[]> = {
  village: ['"Welcome! Mind the sheep. The sheep do not mind you."', '"Lost: one hat. Found: one smaller hat. Enquire within."', '"No shouting after dark. The dark shouts back."'], cavemouth: ['"Ore below. Teeth also below."', '"If the chest blinks, do not open the chest."', '"Dig straight down and you will arrive sooner than you like."'],
  ruin: ['The letters are worn smooth. Somebody has scratched under them: "I came back every year."', '"Keeper and flame. One word in the old tongue. It also means: supper."', '"Here stood the light of the eastern stair. Here it stands again, if you are reading this."'], greattree: ['"She was old when the first beacon was lit. She leaned a little, to see it better."', '"Please do not carve hearts in the bark. She keeps them."'],
  beacon: ['"One keeper, one flame. Sweep on Tuesdays."', '"Rest here, and look past the bright part."'], keep: ['"State your name to the Warden." Underneath: "He has forgotten his."'], galleon: ['A ship\'s log, nailed to a post: "Day 40. No sea. She will not leave without him."'], nest: ['"DO NOT FEED." Somebody has crossed out FEED and written WAKE.'], kingdom: ['"HIGHMERE. Population: everybody we could find."', '"Please wipe your boots. The street is older than you."', '"The town hall is open. The mayor likes visitors. Mind the bell."'], camp: ['"Our stuff." An arrow. "Also our stuff."'],
};
function read(p: Prop) { const s = world.structures(p.x, p.z, 60).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - a.r - Math.hypot(b.x - p.x, b.z - p.z) + b.r)[0], l = SIGNS[s?.kind ?? 'beacon'] ?? visits.signs(s?.kind ?? '') ?? SIGNS.beacon; g.sfx('click'); void ui.talk([{ who: s?.name ?? 'A sign', text: l[Math.floor(W.hash(p.x, p.z, save.seed) * l.length)] }]); if (!save.flags[`sign:${p.x},${p.z}`]) { save.flags[`sign:${p.x},${p.z}`] = 1; g.xp(6); } }
function use() { if (ui.open || !playing || g.hp <= 0) return; target = findUse(); if (!target) return; const m = MANNER.find(q => q[0].test(target!.label)); if (m) hero.gesture(m[1], m[2]); target.go(); }
/** What the hands do for each kind of use. */
const MANNER: [RegExp, Act, number][] = [[/^Harvest/, 'pluck', 0.65], [/^(Add|Light the stove)/, 'offer', 0.8], [/^(Pick|Take|Collect|Gather)/, 'gather', 0.6], [/^Open/, 'open', 0.7], [/^(Pet|Milk|Shear)/, 'kneel', 1.5], [/^(Feed|Give)/, 'offer', 0.9], [/^Talk/, 'wave', 1.1], [/^(Light|Socket)/, 'offer', 0.9], [/^(Craft|Use the forge|Cook)/, 'craft', 1], [/^(Water|Fill)/, 'pour', 0.9]];
function openChest(p: Prop) { const id = `${p.x},${p.y},${p.z}`; if (party) party.hold(id, () => lid(p, id)); else lid(p, id); }
function lid(p: Prop, id: string) {
  if (!save.chests[id]) {
    const c: (Stack | null)[] = Array(16).fill(null); save.chests[id] = c;
    if (!isPlaced(p) && !save.opened.includes(id)) {
      save.opened.push(id); const s = world.structures(p.x, p.z, 40).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], tier = s?.tier || 1, r = W.hash(p.x, p.z, save.seed), put = (i: ItemId, n: number) => { c[c.indexOf(null)] = { id: i, n }; };
      put('coin', 6 + tier * 6 + Math.floor(r * 8)); put('light_shard', 1 + (r > 0.4 ? 1 : 0)); put(tier < 2 ? 'copper' : tier < 3 ? 'iron' : tier < 4 ? 'obsidian' : 'diamond', 3 + Math.floor(r * 4)); put((['berry_pie', 'moon_stew', 'lumi_tea'] as const)[Math.floor(r * 3)], 2); put('arrow', 10);
      if (s?.kind === 'jungletemple' || s?.kind === 'giantbones') { put('stardust', 3); put(s.kind === 'jungletemple' ? 'crystal_shard' : 'dragon_scale', s.kind === 'jungletemple' ? 8 : 2); put('diamond', 3); } else if (s?.kind === 'wreck') { put('silk', 4); put('coin', 25); }
      if (world.sea(p.x, p.z) > 0.5 && !s?.id) { put('bottle_map', 1); put('silk', 3); } else if (world.wrecks(p.x - 9, p.z - 9, p.x + 9, p.z + 9).length) { put('bottle_map', 1); put('silk', 3); put('coin', 20); }
      if (r > 0.45 || ['keep', 'galleon', 'nest', 'greattree', 'jungletemple', 'giantbones'].includes(s?.kind)) put((['core_ember', 'core_frost', 'core_storm', 'core_soul'] as const)[Math.floor(r * 97) % 4], 1);
    }
  }
  g.sfx('chest'); bits.burst(p.x + 0.5, p.y + 0.8, p.z + 0.5, ['#ffce5c', '#fff4c4'], 12, 2.5); ui.chest(id);
}
async function sleep() {
  if (rites.locked) { g.sfx('deny'); g.say('Lumi: Sleep? In HERE?', 3); return; }
  if (g.night < 0.4) { g.say('Lumi: The sun is up! Beds are for the dark.', 3); return; } if (enemies.nearest(hero.pos.x, hero.pos.z, 12)) { g.say('Lumi: Not with that thing nearby.', 3); return; }
  if (events.siege) { g.say('Lumi: Tonight? With THAT moon? No.', 3); return; } if (party) { party.bed(true); if (party.size > 1) g.say('Lumi: Lie still. Morning comes when enough of you are in bed.', 5); return; } await ui.fade(1, 0.8); if (g.time > 0.5) nextDay(); g.time = 0.27; g.hp = g.maxHp; store(); await ui.fade(0, 1); g.say('Lumi: Good morning. You snore, by the way.', 4); ui.refresh();
}
function nextDay() { g.day++; g.emit({ k: 'day', n: g.day }); if (!creative && g.day === 2) g.say('Lumi: Close to home there are mostly slimes. The further we walk, the stranger the company. Just so you know.', 7); }
function turnYear() { // the season follows the calendar; creative can hold one still
  if (cheat.season) { g.season = cheat.season; for (const k in g.seasons) g.seasons[k as SeasonId] = k === cheat.season ? 1 : 0; return; }
  g.seasons = blend(g.day, g.time); const s = seasonAt(g.day).s; if (s.id !== g.season) { g.season = s.id; g.emit({ k: 'season', id: s.id }); if (playing && !dream.active) { ui.banner(s.name, `${s.days} days`); if (!creative && save.flags.lumi) setTimeout(() => g.say(s.line, 6), 2600); } }
}
async function die() {
  if (dying) return; if (dream.active) { dying = true; attack(false); g.sfx('die'); stop = 0.3; await dream.fallen(); dying = false; return; } dying = true; attack(false); lastStand = null; g.log('falls'); g.sfx('die'); stop = 0.35; enemies.clear(); rites.fail(); vigil = null; ui.bossBar(null); await ui.fade(1, 1.2);
  const lair = rites.at && !rites.over(rites.at) ? rites.at.spots.find(q => q.type === 'door') : null, gate = lair ? standBy(lair.x, lair.y, lair.z) : null; // a lair lets you try again from its own door
  const fellAt = hero.pos.clone(), lost = abyss.on || eve.on, p = eve.on && eve.back ? { ...eve.back } : hero.pos; if (eve.on) eve.drop();
  const b = save.lit.map(beaconById).filter((s): s is Structure => !!s).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0];
  if (gate) place(...gate); else if (b) { const f = freeSpot(b.x, b.z); place(f[0], f[1], f[2]); } else place(...spawn);
  let left = false; if (!creative && !party?.keepBag) { // everything stays with the body; inside a lair Lumi drags it out with us
    const far = gate || lost || fellAt.y < 1, q = far ? freeSpot(hero.pos.x, hero.pos.z) : null, wx = Math.floor(fellAt.x), wz = Math.floor(fellAt.z);
    left = q ? remains.leave(q[0], gate ? hero.pos.y : q[1], q[2]) : remains.leave(fellAt.x, world.isWater(wx, wz) && fellAt.y < WATER_Y ? WATER_Y - 0.2 : world.floorAt(fellAt.x, fellAt.y + 0.3, fellAt.z), fellAt.z); changed(); party?.flush();
  }
  g.hp = g.maxHp; g.stamina = 1; hero.inv = 2.5; hero.push.set(0, 0, 0); stream(5); lightMap(); dying = false; ui.bossBar(null); store(); ui.refresh(); await ui.fade(0, 1); g.say(gate ? 'Lumi: I dragged you as far as the door. You are heavy. Everything we already did still counts!' : b ? 'Lumi: I pulled you back to the light. Please do not do that again.' : 'Lumi: Breathe. I have you.', 5); if (left) setTimeout(() => { ui.banner('Your things are with your body', 'Find it within 20 minutes'); }, 900);
}
function freeSpot(x: number, z: number): [number, number, number] { for (let r = 2; r < 9; r++) for (let a = 0; a < 16; a++) { const X = Math.floor(x + Math.sin(a * 0.4) * r) + 0.5, Z = Math.floor(z + Math.cos(a * 0.4) * r) + 0.5, y = world.floorAt(X, H - 1, Z); if (!world.isWater(Math.floor(X), Math.floor(Z)) && y < world.floorAt(x, H - 1, z) + 2 && !blocked(X, y, Z)) return [X, y, Z]; } return [x, world.floorAt(x, H - 1, z), z + 3]; }
world.onLost = p => { const id = `${p.x},${p.y},${p.z}`; if (creative) return; const it = PLACED.has(p.type) && itemOfProp(p.type); if (it) drop(p.x + 0.5, p.y + 0.6, p.z + 0.5, it); for (const q of save.chests[id] || []) if (q) drop(p.x + 0.5, p.y + 0.8, p.z + 0.5, q.id, q.n); };
dream.onMove = (x, y, z) => { place(x, y, z); hero.push.set(0, 0, 0); hero.yaw = Math.PI; view.yaw = view.yawTo; stream(5); lightMap(); }; dream.onBoss = (x, y, z) => { arenaAt.set(x, y, z); };
ui.onSky = () => { ui.closeAll(); stars.show(); }; ui.onJournal = () => { ui.closeAll(); journal.show(); }; ui.onPower = () => { if (playing) powers.cast(); }; ui.onPowerNext = () => powers.next();
ui.gauge = () => (playing ? combat.extreme.gauge : null); ui.lookFace = l => journal.face(l); ui.heroFace = () => journal.dressed(); ui.onTeleport = s => { ui.closeAll(); void ui.fade(1, 0.3, '#05040b').then(async () => { place(...freeSpot(s.x, s.z)); stream(5); lightMap(); g.sfx('lumi'); await ui.fade(0, 0.5, '#05040b'); }); };
ui.picture = id => ['warden', 'widow', 'dragon', 'dark'].includes(id) ? journal.picture(id, true) : FAUNA.some(f => f.id === id) ? journal.animal(id) : journal.picture(id, false);
let dressing = false; ui.editLook = async () => { dressing = true; let l; try { l = await openEditor(playing || loaded || fresh ? save.look : DEFAULT_LOOK); } finally { dressing = false; } if (l && playing) { save.look = l; hero.setLook(l); store(); } return l; };
/** A dry, open cell beside a marker, at about its height. */
function standBy(x: number, y: number, z: number): [number, number, number] | null {
  for (let r = 1; r < 9; r++) for (let a = 0; a < 16; a++) { const X = Math.floor(x + Math.sin(a * 0.393) * r) + 0.5, Z = Math.floor(z + Math.cos(a * 0.393) * r) + 0.5, f = world.floorAt(X, y + 2.6, Z); if (Math.abs(f - y) <= 2.5 && !world.isWater(Math.floor(X), Math.floor(Z)) && !blocked(X, f, Z)) return [X, f, Z]; }
  return null;
}
/** A save from before a lair was rebuilt may wake up inside its walls: start at its door instead. */
function unstick() {
  const p = hero.pos, s = world.structures(p.x, p.z, 30).find(q => LAIR[q.kind] && Math.hypot(q.x - p.x, q.z - p.z) < q.r), d = s?.spots.find(q => q.type === 'door'); if (!s || !d || !(rites.over(s) ? blocked(p.x, p.y, p.z) : blocked(p.x, p.y, p.z) || !Object.keys(save.flags).some(k => k.startsWith('rite:' + s.id + ':')))) return;
  const f = standBy(d.x, d.y, d.z); if (f) { place(...f); stream(25); }
}
let warping = false; const toured: Record<string, string[]> = {};
ui.onWarp = (kind, wake) => {
  if (!creative || warping) return; if (dream.active || world.flat) { g.sfx('deny'); g.say(dream.active ? 'Lumi: Not from inside a dream.' : 'Lumi: A flat world has no such places. Make a normal one.', 4); return; }
  warping = true; void ui.fade(1, 0.35, '#05040b').then(async () => {
    try {
      if (kind === 'grave') { // no building there, only the people
        const G = world.grave; if (!G) return; enemies.clear(); enemies.dismiss(); vigil = null; if (wake) { cheat.monsters = true; enemies.quiet = false; }
        let x = G[0], z = G[1]; for (let k = 0; k < 60; k++) { const a = k * 2.4, d = k * 2.6, X = Math.round(G[0] + Math.cos(a) * d), Z = Math.round(G[1] + Math.sin(a) * d); if (world.biome(X, Z) === 'grave' && world.genHeight(X, Z) > W.SEA && [0, 1, 2, 3, 4, 5, 6, 7].every(q => world.genHeight(Math.round(X + Math.cos(q * 0.785) * 13), Math.round(Z + Math.sin(q * 0.785) * 13)) > W.SEA) && !world.structures(X, Z, 12).length) { x = X; z = Z; break; } }
        place(...freeSpot(x, z)); hero.push.set(0, 0, 0); stream(5); lightMap(); g.sfx('lumi'); ui.banner(BIOME_NAME.grave, ''); store(); return;
      }
      let s: Structure | undefined = world.landmarks().find(q => q.kind === kind && kind !== 'village'); const been = (toured[kind] ??= []); if (!s || kind === 'kingdom') { // pressed again: on to the next one, five in all
        if (been.length >= 5) been.length = 0; s = undefined; for (const reach of [650, 1300, 2600, 4500, 7000, 11000]) { s = world.structures(spawn[0], spawn[2], reach).find(q => q.kind === kind && !been.includes(q.id)); if (s) break; } if (s) been.push(s.id);
      } if (kind === 'abyss') s = world.beaconFor(W.PIT.x, W.PIT.z);
      if (!s) { g.say('Lumi: I cannot find one in this world.', 4); return; }
      enemies.clear(); enemies.dismiss(); vigil = null;
      const lair = LAIR[s.kind], mark = s.spots.find(q => q.type === 'sign') ?? s.spots.find(q => q.type === 'door'), b = s.spots.find(q => q.type === 'boss');
      // to fight, arrive inside the arena a little way off; to look, arrive at the front
      let near = mark ? standBy(mark.x, mark.y, mark.z) : null;
      if (wake && b) { const dx = mark ? mark.x - b.x : 1, dz = mark ? mark.z - b.z : 0, k = 9 / (Math.hypot(dx, dz) || 1); near = standBy(b.x + dx * k, b.y, b.z + dz * k); }
      if (kind === 'abyss') abyss.down(null); if (kind !== 'abyss' || wake) place(...(near ?? freeSpot(s.x, s.z))); hero.push.set(0, 0, 0); stream(5); lightMap(); hero.yaw = Math.atan2(s.x - hero.pos.x, s.z - hero.pos.z); g.sfx('lumi');
      if (!save.seen.includes(s.id)) save.seen.push(s.id); ui.banner(s.name || 'Beacon', '');
      if (wake && lair && b) { arenaAt.set(b.x, b.y, b.z); enemies.startBoss(lair, b.x, b.y, b.z); }
      store();
    } finally { warping = false; void ui.fade(0, 0.6, '#05040b'); }
  });
};
ui.cheats = cheat; ui.onCheat = (k, v) => {
  if (guest) { notYet(true); return; } // one clock, one sky and one world for everybody
  if (k === 'time') g.time = Number(v); else if (k === 'freeze') cheat.freeze = !!v; else if (k === 'season') { cheat.season = v as SeasonId | ''; turnYear(); } else if (k === 'weather') { cheat.weather = String(v); ambience.setWeather(v as never, 1e9); } else if (k === 'monsters') { cheat.monsters = !!v; enemies.quiet = !v; if (!v) enemies.clear(); } else if (k === 'elite') cheat.elite = !!v;
  else if (k === 'animal') wildlife.spawnAnimal(v as never, hero.pos.x + Math.sin(hero.yaw) * 3, hero.pos.z + Math.cos(hero.yaw) * 3);
  else if (k === 'boss') { const x = hero.pos.x + Math.sin(hero.yaw) * 6, z = hero.pos.z + Math.cos(hero.yaw) * 6; enemies.clear(); enemies.dismiss(); enemies.startBoss(v as BossId, x, world.floorAt(x, hero.pos.y + 6, z), z); }
  else if (k === 'banish') { enemies.clear(); enemies.dismiss(); }
  else if (k === 'spawn' && String(v).startsWith('undead') && !(cheat.elite && v === 'undead_knight')) { for (let i = 0, n = v === 'undead' ? 14 : 1; i < n; i++) { const a = hero.yaw + (n > 1 ? (Math.random() - 0.5) * 2.4 : 0), d = v === 'undead_giant' ? 8 : 4.5 + Math.random() * (n > 1 ? 5 : 0), f = enemies.horde.raise(v as 'undead', hero.pos.x + Math.sin(a) * d, hero.pos.z + Math.cos(a) * d); if (f) f.called = f.awake = true; } }
  else if (k === 'spawn') { const x = hero.pos.x + Math.sin(hero.yaw) * 4, z = hero.pos.z + Math.cos(hero.yaw) * 4; if (cheat.elite) enemies.spawnElite(v as EnemyId, x, z); else enemies.spawn(v as EnemyId, x, z); }
};
ui.onBuild = (k, v) => { if (k === 'brush') brush(v!); else if (k === 'undo') build.undo(); else if (k === 'redo') build.redo(); else if (k === 'fly') fly(!flying); else if (k === 'catalog') ui.catalog(); showBuild(); };
let photoZoom = 0; ui.onPhoto = (k, v) => { if (k === 'zoom') photoZoom = v ?? 1; else if (k === 'close') { photoZoom = 0; ui.photo(false); } else { view.render(scene); const a = document.createElement('a'); a.download = `solace-day-${g.day}.png`; a.href = view.shot().toDataURL('image/png'); a.click(); g.sfx('click'); flash = 0.7; } };
function showBuild() { const on = playing && !dream.active && (creative || (!!build.tool && build.tool === 'put')); ui.build(on ? { creative, brush: build.brush, flying, canUndo: build.canUndo, canRedo: build.canRedo, note: build.held ? build.note : '' } : null); }
ui.onOptions = () => { view.glowOn = ui.options.glow; if (view.rows !== ui.options.rows) { view.rows = ui.options.rows; view.resize(); } }; ui.onOptions();
ui.saveText = () => { store(); return btoa(unescape(encodeURIComponent(JSON.stringify(save)))); };
ui.loadText = t => { try { const s = grown(JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s+/g, '')))))); if (!s || !Array.isArray(s.lit) || !Array.isArray(s.inv.slots) || !Array.isArray(s.edits)) return false; playing = false; const id = 'w' + Date.now().toString(36); localStorage.setItem(keyOf(id), JSON.stringify(s)); localStorage.setItem(INDEX, JSON.stringify([infoOf(id, s), ...readWorlds()])); location.href = location.pathname; return true; } catch { return false; } };
ui.onTravel = id => { const s = beaconById(id); if (!s) return; if (enemies.boss || rites.locked) { g.sfx('deny'); return; } ui.closeAll(); void ui.fade(1, 0.5, '#fff6e0').then(async () => { place(...freeSpot(s.x, s.z)); stream(5); lightMap(); g.sfx('lumi'); await ui.fade(0, 0.7, '#fff6e0'); store(); }); };
ui.onQuit = () => { store(); party?.leave(); if (party) setTimeout(reload, 300); else reload(); };
ui.onKnock = knock;
if (location.protocol === 'solace:' || 'SOLACE_APP' in window || (import.meta.env.DEV && url.get('app'))) ui.onExit = () => { if (playing) store(); if (party) { party.leave(); setTimeout(() => window.close(), 300); } else window.close(); }; // the laptop app has no window frame to click away, the phone app no tab to close

/* ---------- sun, moon, roofs ---------- */
const tintA = new THREE.Color(), tintB = new THREE.Color(), dirV = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3();
const mix = (a: string, b: string, t: number, o: THREE.Color) => o.copy(tintA.set(a)).lerp(tintB.set(b), t);
let arena = 0; const arenaAt = new THREE.Vector3(), glow = new THREE.PointLight('#ffb27a', 0, 46, 0.7); scene.add(glow);
function light() {
  arena += ((enemies.boss ? 1 : 0) - arena) * 0.03; glow.position.set(arenaAt.x, arenaAt.y + 11, arenaAt.z); glow.intensity = arena * (4 + 17 * Math.max(g.night, heroDark * 0.6)); glow.color.set(enemies.boss?.id === 'dragon' ? '#ff9a5c' : enemies.boss?.id === 'warden' ? '#ff7a52' : '#a9c4ff');
  const t = abyss.on ? 0.86 : Math.round(g.time * 1600) / 1600, a = (t - 0.25) * Math.PI * 2, el = Math.sin(a) + dayTilt(g.seasons), night = smooth(0.12, -0.16, el), low = smooth(0.55, 0.08, Math.abs(el)) * (1 - night), day = el > -0.05, D = 1 - heroDark * 0.42, wet = 1 - g.rain * 0.35, under = g.underground;
  dirV.set((day ? Math.cos(a) : 0.35) * 0.9 + 0.25, day ? Math.max(0.42, el) : 0.75, 0.42).normalize();
  sun.intensity = lerp(3.1, 0.6, night) * (day ? smooth(-0.05, 0.16, el) * 0.75 + 0.25 : smooth(-0.05, -0.2, el)) * D * wet * (1 - under * 0.9); mix('#fff1d6', '#ff9a55', low, sun.color); if (night > 0.5) sun.color.set('#8aa6ff');
  sky.intensity = lerp(1.75, 0.95, night) * (1 - heroDark * 0.2) * (1 - under * 0.45) + arena * Math.max(night, under) * 1.5; mix('#cfe4ff', '#4a5fae', Math.max(night, under * 0.8), sky.color); mix('#8f8a72', '#23264a', Math.max(night, under * 0.7), sky.groundColor);
  uniforms.uDread.value = dream.active ? 0 : rites.dread; if (rites.dread > 0 && !dream.active) { const k = rites.dread, sea = rites.plan()?.tone === 'sea'; sun.intensity *= 1 - k * 0.7; sky.intensity *= 1 - k * 0.22; sky.color.lerp(tintA.set(sea ? '#4faea8' : '#8a5a7a'), k * 0.55); sky.groundColor.lerp(tintA.set(sea ? '#123a44' : '#3a1a1e'), k * 0.8); sun.color.lerp(tintA.set(sea ? '#9fe8e0' : '#ff9a6a'), k * 0.5); }
  view.shaft = low * (1 - heroDark) * (1 - under) * (1 - g.rain) * (day ? 1 : 0); view.dream = dream.active ? 1 : 0;
  if (abyss.on) { sun.color.set('#a99cff'); sun.intensity = 1.15; sky.color.set('#6a58c8'); sky.groundColor.set('#2c1260'); sky.intensity = 1.15 + arena * 0.5; dirV.set(-0.4, 0.75, 0.5).normalize(); }
  if (eve.on) { const k = eve.dusk; sun.color.set('#ff9e5e').lerp(tintA.set('#6a5aa8'), k); sun.intensity = lerp(2.5, 0.5, k); sky.color.set('#b08ad0').lerp(tintA.set('#3a3a78'), k); sky.groundColor.set('#8a5a4a').lerp(tintA.set('#1d1833'), k); sky.intensity = lerp(1.45, 0.9, k); dirV.set(-0.72, 0.46, 0.5).normalize(); }
  if (g.siege > 0.01) { sun.color.lerp(tintA.set('#ff4a4a'), g.siege * 0.6); sky.color.lerp(tintA.set('#c04a6a'), g.siege * 0.5); sky.intensity *= 1 + g.siege * 0.35; }
  if (dream.active) { sun.color.set('#ffe4f4'); sun.intensity = 2.1; sky.color.set('#a9b4ff'); sky.groundColor.set('#7a3f8f'); sky.intensity = 1.7; dirV.set(0.45, 0.8, 0.4).normalize(); }
  { // the colours of the open sky
    const h = uniforms.uHori.value, z = uniforms.uZen.value, grey = Math.max(g.rain * 0.7, heroDark * 0.55); mix('#b4d8e6', '#ffa66a', low, h); mix('#4b93d0', '#6a6cb8', low * 0.8, z); h.lerp(tintA.set('#27356a'), night); z.lerp(tintA.set('#0b0f2c'), night); h.lerp(tintA.set(night > 0.5 ? '#1b1e34' : '#8d93a6'), grey); z.lerp(tintA.set(night > 0.5 ? '#0c0d1c' : '#6c7288'), grey);
    if (heroDark > 0.02) { h.lerp(tintA.set('#3b3352'), heroDark * 0.6); z.lerp(tintA.set('#1d1833'), heroDark * 0.6); } if (g.siege > 0.01) { h.lerp(tintA.set('#6a1f2c'), g.siege * 0.8); z.lerp(tintA.set('#2a0a18'), g.siege * 0.8); } if (g.seasons.starveil > 0.01) { h.lerp(tintA.set('#3f7fa8'), g.seasons.starveil * night * 0.6); z.lerp(tintA.set('#2b1f6e'), g.seasons.starveil * night * 0.7); }
    if (rites.dread > 0.01) { const k = Math.min(1, rites.dread * 1.8), sea = rites.plan()?.tone === 'sea'; h.lerp(tintA.set(sea ? '#0d2a30' : '#120a12'), k); z.lerp(tintA.set(sea ? '#061418' : '#07050b'), k); }
    if (abyss.on) { h.set('#1d0f42'); z.set('#05030d'); }
    if (eve.on) { const k = eve.dusk; h.set('#ff9a5c').lerp(tintA.set('#1b1430'), k); z.set('#4a3a86').lerp(tintA.set('#07050f'), k); }
    if (under > 0.02) { h.lerp(tintA.set('#07060d'), under); z.lerp(tintA.set('#07060d'), under); } uniforms.uCloud.value = clamp(g.rain * 1.1 + heroDark * 0.4, 0, 1) * (1 - under); uniforms.uOrb.value.set(day ? Math.cos(a) * 0.9 + 0.1 : 0.4, day ? Math.max(0.06, el) : 0.62, 0.42).normalize(); uniforms.uOrbC.value.set(day ? (low > 0.4 ? '#ffb45e' : '#fff0c0') : g.siege > 0.3 ? '#ff5a4a' : '#dfe8ff').multiplyScalar((day ? 1.5 : 1.1) * (1 - uniforms.uCloud.value) * (1 - under)); uniforms.uEdge.value = abyss.on ? 48 : reachNow()[2]; uniforms.uLow.value = Math.min(11, hero.pos.y - 0.6);
  }
  uniforms.uNight.value = dream.active ? 0.06 : eve.on ? lerp(0.5, 0.95, eve.dusk) : night; view.warm = low * 0.6 * (1 - heroDark); view.gloom = Math.max(heroDark * 0.8, under * 0.5, rites.dread * 0.75) * (1 - arena * 0.6); g.night = dream.active ? 0.5 : eve.on ? 0.3 : night;
  ax.set(0, 1, 0).cross(dirV).normalize(); ay.crossVectors(dirV, ax); const u = 44 / 1024, q = hero.root.position, c = sun.target.position.set(0, 0, 0);
  c.addScaledVector(ax, Math.round(q.dot(ax) / u) * u).addScaledVector(ay, Math.round(q.dot(ay) / u) * u).addScaledVector(dirV, q.dot(dirV)); sun.position.copy(c).addScaledVector(dirV, 60);
}
const sight = new CaveSight(world); uniforms.uSeen.value = sight.tex; const fogged = new Set<THREE.Object3D>(); ui.cave = sight;
/** Creatures and loot in rooms nobody can see into stay hidden too. */
function inFog() {
  for (const o of fogged) o.visible = true; fogged.clear(); if (sight.on < 0.5) return; const hide = (o: THREE.Object3D) => { if (o.visible && sight.at(o.position.x, o.position.z) < 0.45) { o.visible = false; fogged.add(o); } };
  for (const e of enemies.foes) hide(e.root); for (const l of loot) hide(l.m);
}
let roof = 60, covered = 0, deep = false, deepT = 0, inside = false, inHall = false, court = false;
function roofs(dt: number) {
  uniforms.uHall.value = inHall && !dream.active && !view.first && view.pitch > 0.45 ? 1 : 0;
  if (dream.active) { covered = 0; g.underground = 0; roof = 60; uniforms.uRoof.value = 999; uniforms.uRoofR.value = 11; uniforms.uSeenOn.value = uniforms.uBand.value = sight.on = 0; return; }
  const p = hero.pos, y = Math.floor(p.y + 0.05); let n = 0, thick = 0, over = H;
  for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { let c = 0; for (let k = y + 2; k < Math.min(H, y + 34); k++) if (world.get(Math.floor(p.x) + i, k, Math.floor(p.z) + j)) { if (!c) over = Math.min(over, k); c++; } if (c) n++; thick = Math.max(thick, c); }
  // a cave is rock overhead and no open sky close by. Ledges, cave mouths, tree houses and tall buildings are only roofs.
  const hall = court || inHall || abyss.on; if (n < 3) { if (!n) deep = false; deepT = 0; } else if (!hall && (deepT -= dt) <= 0) { deepT = 0.2; deep = (thick > 8 || world.landHeight(Math.floor(p.x), Math.floor(p.z)) > y + 2) && sight.sky(p, deep ? 7 : 9, deep ? 12 : 6) < (deep ? 12 : 6); }
  covered = n >= 3 ? ((hall ? thick > 3 : deep) ? 2 : 1) : n === 0 ? 0 : covered; if (!covered && hero.grounded) sight.exit = { x: p.x, z: p.z }; g.underground += ((covered === 2 ? 1 : 0) - g.underground) * Math.min(1, dt * 3);
  // zoomed in below the ceiling, the ceiling stays; a camera above it looks through a cut. From the side a plain roof hides nothing either.
  const mid = world.ceilingAt(p.x, y, p.z); if (mid < H) over = mid; const cam = hero.visY + 0.7 + view.above; inside = covered > 0 && !hall && cam < over - (inside ? 0 : 0.35);
  const lid = covered > 0 && !inside && (hall || covered === 2 || view.pitch > (roof < 59 ? 0.3 : 0.36));
  const to = lid ? hero.visY + 2.6 : 60; roof = lid ? (roof > hero.visY + 14 ? hero.visY + 14 : roof + (to - roof) * Math.min(1, dt * 7)) : Math.min(60, roof + dt * 45); uniforms.uRoof.value = roof >= 59 ? (covered === 2 ? 899 : 999) : roof; uniforms.uRoofR.value = covered === 2 || (covered && court) || (covered === 0 && g.underground > 0.4) ? 999 : 11;
  if (covered === 2 && !save.flags['l:cave'] && playing && !ui.open && !creative && g.underground > 0.9) { save.flags['l:cave'] = 1; g.say(document.body.classList.contains('touch') ? 'Lumi: I can only light what is joined to us. The small map draws the tunnels we have walked, and the way out.' : 'Lumi: I can only light what is joined to us. The small map draws the tunnels we have walked. X puts down a torch.', 6); }
  const cave = covered === 2 && !hall; const band = sight.update(p, cave, view.first || court || inHall || abyss.on ? 0 : smooth(0.12, 0.6, g.underground), dt, !hall && !view.first && (roof < 59 || uniforms.uPit.value > 0)); uniforms.uSeenOn.value = sight.on; uniforms.uBand.value = view.first ? 0 : band;
}

/* ---------- main loop ---------- */
/** the scene of Yesterday the hero stands in */ let nook = '';
let last = performance.now(), slow = 0, saveIn = 20, regen = 0, place0 = '', placeT = 0, bossNear = 0;
function step(dt: number) {
  const before = g.time; if (!dream.active && !abyss.on && !eve.on && !cheat.freeze) g.time = guest ? Math.min(0.9999, g.time + dt / DAY * clockRate) /* the new day comes from the server */ : (g.time + dt / DAY * (events.hurry ? 45 : 1)) % 1; if (g.time < before) nextDay(); if (party?.inBed && (hero.speed > 0.6 || g.hp <= 0)) { party.bed(false); g.say('Lumi: Up again? Fine. I was not tired either.', 3); }
  move(dt); farOut(dt); rites.shroud.hold(hero.pos, hero.push); if (mouse.down && !combat.busy && !fishing.active && !enemies.focus) facePointer(); { const [a, b] = wish(), to = autoYaw(); hero.steer = to ?? (performance.now() < tapAim.until ? tapAim.yaw : stick.id >= 0 && Math.hypot(a, b) > 0.25 ? Math.atan2(a, b) : null); if (hero.steer !== null && hero.charge > 0 && !build.held) hero.yaw = hero.steer; } combat.update(dt); farm.update(dt); home.update(dt); if (!eve.on) remains.update(dt); if (!party || farm.keeper) grove.update(dt); ui.belly(creative || dream.active ? null : home.full); wishes.update(dt); if (creative) { g.stamina = 1; powers.light = 1; } if (!hero.sprinting) g.stamina = Math.min(1, g.stamina + dt * REFILL * g.stats.breath / Math.max(0.35, g.stats.rollCost)); if (g.stamina > 0.999) combat.spent = false;
  turnYear(); weather(dt);
  abyss.update(dt); eve.update(dt); if (!creative && !guest) trails.update(dt); enemies.update(dt); if (guest && enemies.foes.length) enemies.clear(); if (!dream.active) { if (!guest) rites.update(dt); npcs.update(dt); if (!abyss.on && !eve.on) { if (!guest) { wildlife.update(dt); peddler.update(dt); } } if (!creative) { story.update(dt); if (!guest) { bosses(); relics(dt); } } keepVigil(dt); } owed(dt); moveLoot(dt); stars.update(dt); events.update(dt); dream.update(dt); journal.update(dt);
  if (!dream.active && !abyss.on) { if (world.chunks.size > 420) world.trim(Math.floor(hero.pos.x / CS), Math.floor(hero.pos.z / CS)); }
  for (const p of shaking) { p.shake *= -0.8; if (Math.abs(p.shake) < 0.06) { p.shake = 0; shaking.delete(p); } world.touchProp(p); }
  regen = g.t - lastHurt > 8 ? regen + dt : 0; if (regen > (stars.has('warm') ? 2.5 : 5) * home.mend) { regen = 0; if (g.hp < g.maxHp) g.heal(1); }
  if ((saveIn -= dt) <= 0) { saveIn = 20; store(); }
}
/** What each lord leaves for an Extreme weapon. Handed over once per world, also to those who beat the lord before 4.6. */
const RELIC: Record<BossId, ItemId> = { warden: 'warden_link', widow: 'drowned_pearl', dragon: 'dragon_heart', dark: 'first_light' }; let relicT = 4;
let owedT = 2;
function owed(dt: number) {
  if (ui.open || (owedT -= dt) > 0) return; owedT = 0.4; const k = Object.keys(save.flags).find(q => q.startsWith('owed:') && save.flags[q] > 0); if (!k) { owedT = 20; return; } if (!save.inv.slots.some(s => !s)) return;
  if (--save.flags[k] <= 0) delete save.flags[k]; addItem(save.inv, k.slice(5) as ItemId, 1); changed(); if (!save.flags['l:suits']) { save.flags['l:suits'] = 1; g.say('Lumi: Your armour came apart! In a GOOD way. Helmet, plate, leggings, boots. Look in your bag.', 6); }
}
function relics(dt: number) {
  if (creative || dream.active || abyss.on || enemies.boss || ui.open || g.hp <= 0 || (relicT -= dt) > 0) return; relicT = 2.5;
  for (const id of save.bosses) { const it = RELIC[id]; if (!it || save.flags['relic:' + id] || !save.inv.slots.some(s => !s)) continue; save.flags['relic:' + id] = 1; g.give(it); g.sfx('levelup', 0.6); bits.sparkle(hero.pos.x, hero.pos.y + 1, hero.pos.z, ['#ffffff', '#ffce5c', '#ff8a3c'], 40, 6); g.say(`Lumi: ${ITEMS[it].name}! A forge could make something terrible out of that. Terrible and WONDERFUL.`, 6); store(); return; }
}
const LAIR: Record<string, BossId> = { keep: 'warden', galleon: 'widow', nest: 'dragon', abyss: 'dark' };
function bosses() { // stepping into an arena wakes its owner
  if (lastStand && !enemies.boss && !save.bosses.includes('dark') && Math.hypot(hero.pos.x - lastStand.x, hero.pos.z - lastStand.z) > 45) lastStand = null;
  if (!dream.active && enemies.boss && !rites.shroud.on) { const id = enemies.boss.id, p = rites.plan(), R = id === 'dark' ? 14 : p?.boss === id ? p.arena : 15; rites.shroud.circle(arenaAt.x, arenaAt.y, arenaAt.z, R); } else if (!enemies.boss && rites.shroud.on && rites.shroud.r) rites.shroud.drop(); // no way out until one of them falls
  if (enemies.boss || rites.locked || (bossNear += 1) % 20) return;
  for (const s of world.structures(hero.pos.x, hero.pos.z, 30)) { const id = LAIR[s.kind]; if (!id || save.bosses.includes(id)) continue; const b = s.spots.find(q => q.type === 'boss'); if (b && Math.hypot(b.x - hero.pos.x, b.z - hero.pos.z) < (id === 'warden' ? 11 : 10) && rites.ready(s) && Math.abs(b.y - hero.pos.y) < 4) { arenaAt.set(b.x, b.y, b.z); enemies.startBoss(id, b.x, b.y, b.z); } }
}
g.on(e => {
  if (e.k === 'boss' && e.state === 'dead') { g.xp(dream.active ? 60 : 260); if (dream.active) return; if (!save.bosses.includes(e.id)) { save.bosses.push(e.id); store(); } if (e.id === 'dark' && !creative && abyss.on && abyss.from) { lastStand = abyss.from; g.say('Lumi: ...It is so quiet. Listen. Up there. That is OUR wind.', 4); void abyss.rise().then(s => { g.say('Lumi: Do it now. Light it now!', 4); setTimeout(() => { lastStand = null; if (s) { pay(s); void ignite(s); } }, 1800); }); } }
  else if (e.k === 'kill') { const t = e.tier ?? 1; g.log('kills'); g.log('kill:' + e.id); if (e.elite) { g.log('elites'); g.log('elite:' + e.id); } g.xp(Math.round((XP[e.id] ?? 5) * 1.7 * (1 + (t - 1) * 0.3) * (e.elite ? 4 : 1))); }
  else if (e.k === 'fish') g.log('fish'); else if (e.k === 'craft') { g.log('crafts'); g.xp(1); } else if (e.k === 'boss' && e.state === 'start') ui.ping(null);
});
const XP: Record<string, number> = { slime: 4, shade: 5, skeleton: 6, spider: 5, bat: 3, bandit: 8, wisp: 6, golem: 16, orc: 12, scorpion: 8, frostling: 7, mimic: 20, husk: 14, bellback: 22, seer: 10, undead: 1, undead_knight: 12, undead_giant: 45 };
const bow = new THREE.Vector3(); /** the name of the land, or of the water */ const landName = (x: number, z: number) => (world.sea(x, z) > 0.3 && world.genHeight(x, z) < 13 ? 'The Long Water' : BIOME_NAME[world.biome(x, z)]);
function slowly() { // a few times per second
  RADIUS = Math.max(2, Math.min(8, Math.round(ui.options.near)) - nearBack); [far.reach, horizon.reach] = reachNow(); cheat.time = g.time; showBuild();
  { const lord = rites.plan()?.boss; if (lord && rites.at && !rites.over(rites.at)) sound.meet(lord); } // its voice is made while you walk through the rooms
  lightMap(); hearts(); save.log.level = stars.level; const pw = powers.now; ui.meter(pw ? { icon: POWER[pw].icon, frac: powers.light / powers.cost, cost: '' } : null, stars.level, stars.into / need(stars.level), stars.points); const p = hero.pos, foe = enemies.boss || enemies.foes.some(f => f.awake && !f.dying && !f.fading && Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < 11) ? enemies.nearest(p.x, p.z, 11) : null; /* one that has not noticed is no danger yet */ g.danger += ((foe || vigil ? 1 : 0) - g.danger) * 0.25; if (!playing) return;
  if (save.flags.lumi && !save.flags['l:cam'] && !ui.open && !save.flags['l:look'] && !save.flags['did:turn'] && g.t > 40) { save.flags['l:cam'] = 1; g.say(document.body.classList.contains('touch') ? 'Lumi: Drag the right side to look around. Pinch to come closer.' : 'Lumi: Hold the right mouse button and drag to look around. The wheel brings you closer. All the way, if you like.', 7); }
  if (foe && !save.flags['l:lock'] && !save.flags['did:lock'] && (save.flags.kills ?? 0) >= 1 && ui.options.auto && Math.hypot(foe.x - p.x, foe.z - p.z) < 7) { save.flags['l:lock'] = 1; g.say(document.body.classList.contains('touch') ? 'Lumi: You strike whatever is closest. Tap one twice and we stay on that one.' : 'Lumi: Click one of them twice and we stay on that one.', 6); }
  court = !dream.active && world.structures(p.x, p.z, 4).some(s => s.kind === 'kingdom');
  inHall = !dream.active && world.structures(p.x, p.z, 4).some(s => s.kind === 'keep' && Math.max(Math.abs(s.x - p.x), Math.abs(s.z - p.z)) < 48 || s.kind === 'nest' && Math.hypot(s.x - p.x, s.z - p.z) < 57 || s.kind === 'galleon' && Math.hypot(s.x - p.x, s.z - p.z) < 50 && covered === 0 || s.kind === 'abyss');
  target = ui.open || g.hp <= 0 ? null : findUse(); ui.prompt(target ? target.label : null); if (dream.active || abyss.on) return; if (eve.on) { const s = world.structures(p.x, p.z, 0)[0]; if ((s?.id ?? '') !== nook) { nook = s?.id ?? ''; if (s?.kind === 'evening' && s.name) ui.toast(s.name); } return; }
  for (const s of world.structures(p.x, p.z, 26)) {
    if (s.kind === 'beacon') beacons.setLit(s, save.lit.includes(s.id));
    if (!save.seen.includes(s.id) && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 7) { save.seen.push(s.id); if (s.kind !== 'beacon') { ui.banner(s.name, g.dark(s.x, s.z) > 0.5 ? 'Swallowed by the Dark' : ''); g.sfx('quest', 0.6); visits.arrive(s); } }
  }
  const b = landName(Math.floor(p.x), Math.floor(p.z)); if (!dream.active && b !== place0 && placeT > 2) { const k = 'land:' + world.biome(Math.floor(p.x), Math.floor(p.z)); if (!save.log[k]) { g.log(k); if (k === 'land:grave' && !creative) g.say('Lumi: Nobody here is asleep. They are slow, and they fall over if you look at them hard. There are just so MANY.', 7); } } if (!save.log['season:' + g.season]) g.log('season:' + g.season); if (!place0) place0 = b; else if (b === place0) placeT = 0; else if ((placeT += 0.25) >= 3) { if (!enemies.boss && g.underground < 0.5) ui.banner(b); place0 = b; placeT = 0; } // a sliver of another land is not worth a name
}
/** What the weather does to people: a little slower in a gale, and cold in a blizzard unless there is fur or a fire. */
let airs = { sight: 1, speed: 1, cold: 0, crops: 1 }, chill = 0, bite = 0, scald = 0.5;
function weather(dt: number) {
  airs = dream.active || abyss.on || eve.on || g.underground > 0.5 || covered ? { sight: 1, speed: 1, cold: 0, crops: 1 } : weatherEffect(g.weather, g.gale, { winter: g.seasons.winter, night: g.night }); enemies.sight = airs.sight; farm.sky = weatherEffect(g.weather, g.gale).crops / (1 + g.rain * 0.3); if (creative) return;
  if (hero.grounded && !dream.active && world.get(Math.floor(hero.pos.x), Math.floor(hero.pos.y - 0.1), Math.floor(hero.pos.z)) === B.lava) { if ((scald += dt) > 0.7) { scald = 0; g.hurtHero(1, hero.pos.x, hero.pos.z, 0); g.sfx('fire', 0.5); bits.burst(hero.pos.x, hero.pos.y + 0.2, hero.pos.z, ['#ffb648', '#ff6a1c'], 8, 3); } } else scald = 0.5;
  const warm = home.warm || keepsWarm(save.inv.worn) || stars.buffs.some(b => b.id === 'soaked' || b.id === 'kale_soup' || b.id === 'cinder_noodles') || lamps.some(l => l.k >= 0 && l.k < 5 && l.r >= 5); chill = clamp(chill + (airs.cold > 0.45 && !warm ? dt / 28 : -dt / 6), 0, 1);
  if (chill > 0.5 && !save.flags['l:cold']) { save.flags['l:cold'] = 1; g.say('Lumi: Your nose is blue. Find a fire, or a roof, or something furry to wear. Not a live one.', 6); }
  if (chill >= 1 && g.hp > 4 && (bite += dt) > 9) { bite = 0; g.hp--; ui.hurt(); g.sfx('ice', 0.4); }
}
const eye = new THREE.Vector3();
/** First person: what you hold, at the lower right, moving with each swing and step. */
const fist = new THREE.Group(); scene.add(fist); let fistKey = '';
function inHand() {
  const s = g.held(), key = view.first && s && !document.body.classList.contains('photo') ? s.id + (s.core ?? '') : ''; fist.visible = !!key; if (!key) return; const tool = !!ITEMS[s!.id].weapon || s!.id === 'rod';
  if (key !== fistKey) { fistKey = key; const src = heldModel(s) as THREE.Mesh, m = new THREE.Mesh(src.geometry, src.material); m.scale.copy(src.scale).multiplyScalar(tool ? 0.36 : 0.5); fist.clear(); fist.add(m); }
  const u = hero.swing < 1 ? Math.sin(Math.min(1, hero.swing * 1.3) * Math.PI) : 0, w = Math.min(1, hero.speed / 4), c = view.camera; fist.quaternion.copy(c.quaternion); fist.position.copy(c.position).addScaledVector(view.view, 0.78 + u * 0.12).addScaledVector(view.right, 0.42 - u * 0.22 + Math.sin(hero.walk) * 0.015 * w).addScaledVector(view.up, (tool ? -0.34 : -0.4) - u * 0.05 + Math.abs(Math.cos(hero.walk)) * 0.02 * w);
  const m = fist.children[0]; m.rotation.set(tool ? -1.75 - u * 1.1 : -u * 0.6, tool ? 0.25 : 0.6, tool ? 0.2 : 0);
}
/** When the camera looks along the ground, hills and walls push it closer. From above it stays out and things in the way turn see-through. */
function camClear(o: THREE.Vector3, d: THREE.Vector3, far: number): number {
  const low = inside ? 1 : smooth(0.78, 0.55, view.pitch); if (dream.active || low <= 0) return far; let hit = far;
  for (let t = 0.6; t < far + 0.4; t += 0.2) { const x = Math.floor(o.x + d.x * t), y = Math.floor(o.y + d.y * t), z = Math.floor(o.z + d.z * t); if (y >= H) break; if (y < 1 || (world.get(x, y, z) && !build.cut(x, y, z))) { hit = Math.max(2.4, t - 0.5); break; } } return lerp(far, hit, low);
}
function frame(now: number) {
  requestAnimationFrame(frame); const real = clamp((now - last) / 1000, 0, 0.05); keepPace(now - last); last = now; if (!manual) tick(real);
}
let manual = false; /** what the world sounded like when we last looked */ let air0: SoundState = { night: 0, dark: 0, biome: 'meadow', danger: 0, boss: false, underground: 0, rain: 0, title: false };
/** A phone that cannot keep up sees less far, step by step; one that has air to spare gets it back. */
function keepPace(ms: number) {
  if (!ui.options.steady || !playing || film.on || document.hidden || ms > 400 || manual) return; pace += (ms - pace) * 0.04; const s = ms / 1000;
  slowT = pace > 29 ? slowT + s : Math.max(0, slowT - s * 2); quickT = pace < 18.5 ? quickT + s : 0;
  if (slowT > 5 && ui.options.near - nearBack > 3) { nearBack++; slowT = -2; quickT = 0; } else if (slowT > 5 && ui.options.range - cutBack > 2) { cutBack++; slowT = -4; quickT = 0; } else if ((cutBack || nearBack) && quickT > 45 && retry > 0) { if (cutBack) cutBack--; else nearBack--; retry--; quickT = 0; }
}
/** While the film before a new story runs: night, a finer picture, and afterwards everything as it was. */
let before: { time: number; yaw: number; pitch: number; rows: number; lit: THREE.Vector4; down: boolean } | null = null;
function cinema() {
  if (film.on && !before) { before = { time: g.time, yaw: view.yaw, pitch: view.pitch, rows: view.rows, lit: uniforms.uLit.value[0].clone(), down: false }; view.rows = Math.max(view.rows, 405); view.resize(); }
  if (before && film.coarse && view.rows > before.rows) { view.rows = before.rows; view.resize(); }
  if (before && film.land) uniforms.uLit.value[0].set(film.land.x, film.land.z, 9.5, 0); // only as much green as she can hold
  if (film.on && film.night !== null) g.time = film.night;
  if (!film.on && before) { g.time = before.time; view.yaw = view.yawTo = before.yaw; view.pitch = view.pitchTo = before.pitch; view.rows = before.rows; view.resize(); uniforms.uLit.value[0].copy(before.lit); before = null; }
}
function tick(real: number) {
  if (ui.bench?.on) { ui.bench.update(real); ui.update(real); sound.update(real, { ...air0, title: false }); return; } // leaning over a table: the world waits, unseen
  let dt = real; if (stop > 0) { stop -= real; dt = real * 0.06; }
  const live = (!party || party.on) && playing && !ui.open && !dying && !dressing && !settling; if (live) step(dt);
  cinema(); g.t += dt; uniforms.uTime.value = g.t; if (!live) hero.speed = 0; party?.update(real, g.t); hero.animate(dt, g.t); mount.update(dt); if (ui.steed !== mount.verb) { ui.steed = mount.verb; if (mount.beast) ui.tackIcon = STEEDS[mount.beast.id].saddle; ui.refresh(); } fishing.update(dt); roofs(real); inFog(); light();
  { const k = Math.ceil(combat.rest * 24) / 24; if (k !== restWas) { restWas = k; $('bAct').style.setProperty('--cd', k * 360 + 'deg'); } const c = Math.ceil((combat.extreme.gauge?.hold ?? 0) * 40) / 40; if (c !== holdWas) { holdWas = c; $('bAct').style.setProperty('--ch', c * 360 + 'deg'); } } // the button fills up again while the arm recovers
  { const u = playing ? enemies.focus ?? autoFoe() : null; mark.update(dt, u && !u.hidden ? u : null, !!enemies.focus, view.yaw); }
  lumi.update(hero, view.yaw, live ? dt : Math.min(dt, 0.03), g.t, dream.active ? 0.12 : Math.max(g.night, g.underground, heroDark * 0.55)); if (live) powers.update(dt); boats!.update(dt); ship!.update(); rails!.update(); sea!.update(dt); if (boats!.lamp(bow) || ship!.lamp(bow) || rails!.lamp(bow)) lumi.root.position.copy(bow); if (film.lumi) { lumi.root.position.copy(film.lumi); lumi.light.intensity *= 0.42; } uniforms.uLumi.value.copy(lumi.root.position); uniforms.uPlayer.value.copy(hero.root.position);
  if (dream.active || abyss.on || eve.on) (ambience as unknown as { wet: number }).wet = 0; rites.shroud.update(real); ambience.hush = dream.active ? 0 : rites.dread; ambience.update(dt); beacons.update(dt); bits.update(dt);
  if (waving) { waving.r = Math.min(healR(), waving.r + real * lerp(9, 20, Math.min(1, waving.r / 30)) * healR() / HEAL_R); uniforms.uWave.value.set(waving.s.x, waving.s.z, waving.r, smooth(healR(), healR() - 14, waving.r)); lightMap(); }
  heroDark += (g.dark(hero.pos.x, hero.pos.z) - heroDark) * Math.min(1, real * 2.5); if ((slow -= real) <= 0) { slow = 0.25; slowly(); } flicker();
  build.update(dt, live && !waving && !seat && g.hp > 0 && !mount.riding && !fishing.active); holding();
  rage += ((playing ? combat.extreme.mood : 0) - rage) * Math.min(1, real * 9); if (rage < 0.005) rage = 0; lens += ((playing && combat.extreme.mood > 0.05 ? combat.extreme.lens : 0) - lens) * Math.min(1, real * 6); view.rage(rage, combat.extreme.hue);
  if (!igniting) { const z = photoZoom || (playing ? ui.options.zoom * (1 + lens * (ui.options.zoom > 0.5 ? 1 : 0)) * (1 - 0.13 * build.close * (ui.options.zoom > 0.5 ? 1 : 0)) * (enemies.boss?.id === 'dark' ? 1.4 : enemies.boss?.id === 'warden' ? 1.5 : enemies.boss ? 1.45 : rites.at && !dream.active ? 1.22 : court && !covered ? 1.18 : 1) : 1); view.setZoom(lerp(view.zoom, z, Math.min(1, real * 5))); }
  { const p = hero.pos, vx = Math.sin(view.yaw), vz = Math.cos(view.yaw), y = Math.floor(p.y + 0.05), hole = live && build.close > 0.3 && !flying && [0.8, 1.6].some(d => world.get(Math.floor(p.x + vx * d), y, Math.floor(p.z + vz * d))); uniforms.uPit.value += ((hole ? 1 : 0) - uniforms.uPit.value) * Math.min(1, real * 6); if (uniforms.uPit.value < 0.02) uniforms.uPit.value = 0; }
  hurtFx = Math.max(0, hurtFx - real * 2.5); view.hurt = Math.max(hurtFx, g.hp <= 2 && playing ? 0.35 + Math.sin(g.t * 5) * 0.15 : 0); flash = Math.max(0, flash - real * 1.1); view.flash = flash * flash; shake = Math.max(0, shake - real * 1.4);
  ui.update(real); const air: SoundState = air0 = { night: g.night, dark: heroDark, biome: world.biome(Math.floor(hero.pos.x), Math.floor(hero.pos.z)), danger: g.danger, boss: !!enemies.boss, foe: enemies.boss?.id, down: g.hp <= 0, underground: Math.max(g.underground, dream.active ? 0 : rites.dread), rain: g.rain, title: !playing, dream: dream.active, siege: g.siege > 0.4, season: g.season, weather: g.weather, gale: g.gale }; if (!film.on) sound.update(real, air); // the film is silent
  if (!playing) view.yaw = view.yawTo += real * 0.05;
  stream(1); { const away = dream.active || abyss.on; far.visible = horizon.visible = !away && g.underground < 0.98; if (!away) { far.update(focus.x, focus.z, playing ? 3 : 12, real); if (horizon.reach || horizon.size) horizon.update(focus.x, focus.z, playing ? 2 : 6, real); } } focus.lerp(hero.root.position, 1 - Math.exp(-real * 8)); eye.set(focus.x, focus.y + 0.7, focus.z); if (shake > 0.01) { eye.x += Math.sin(g.t * 71) * shake * 0.35; eye.y += Math.sin(g.t * 93) * shake * 0.35; }
  if (playing && !ui.open) { const q = (keys.has('Period') ? 1 : 0) - (keys.has('Comma') ? 1 : 0); if (q) view.yawTo += q * real * 2.4; } if (view.first) { eye.set(hero.pos.x, hero.root.position.y + 0.7, hero.pos.z); if (playing && !combat.busy && hero.speed < 0.2 && !hero.seated) hero.yaw = view.yaw + Math.PI; } hero.root.visible = (!view.first || !playing) && !film.on; setNear(view.dist); if (!view.first) eye.y += 0.6 * smooth(0.7, 0.2, view.pitch);
  if (film.land) { const f = film.land; eye.set(f.x, f.y, f.z); view.yaw = view.yawTo = f.yaw; view.pitch = view.pitchTo = f.pitch; view.dist = f.dist; view.aim(eye, 0); if (before && !before.down) { before.down = true; view.resize(); } } else view.aim(eye, real, camClear); if (playing && !film.on) { lumi.root.visible = view.camera.position.distanceTo(lumi.root.position) > (view.first ? 2.6 : 1.7); inHand(); } view.spot(hero.pos.x, hero.root.position.y + 0.85, hero.pos.z); if (film.space) film.space(view.renderer); else view.render(scene);
}
/** Ties the game to the others (party.ts). */
function meet() {
  const chest = ui.chest.bind(ui); ui.chest = (id, title) => { if (party && !id.startsWith('bag:')) party.hold(id, () => chest(id, title)); else chest(id, title); }; remains.me = guest!.name; farm.keeper = false; let sky = '';
  party = new Party(guest!, { hero, view, scene, world, save, held: () => g.held()?.id ?? '', worn: () => save.inv.worn!, toast: t => ui.toast(t), hidden: () => ui.open || !!photoZoom, playing: () => playing && !dying, sfx: n => g.sfx(n, 0.5), store,
    sky: (time, day, rate = 1) => { clockRate = rate; if (day > g.day) { if (day - g.day < 4) while (g.day < day) nextDay(); else g.day = day; g.time = time; } else { g.day = day; if (!film.on && Math.abs(time - g.time) > 0.003) g.time = time; } },
    weather: w => { if (w !== sky) { sky = w; ambience.setWeather(w, 90000); } },
    restore: w => { ui.closeAll(); adopt(save, w.doc); world.restore(w.edits as never, w.props as never, w.gone as never); hearts(); lightMap(); farm.stale = true; },
    changed: l => { if (l.some(k => k[0] === 'D' || k[0] === 'W')) farm.stale = true; },
    lit: (id, who) => { const s = beaconById(id); if (!s) return; beacons.setLit(s, true); hearts(); g.hp = g.maxHp; lightMap(); g.sfx('beacon_lit', 0.7); ui.banner(s.name, `${who} woke the light. +1 heart`); g.xp(60); ui.refresh(); },
    keeper: on => { farm.keeper = on; }, again: () => { try { sessionStorage.setItem('solace-go', JSON.stringify({ join: { ...guest!, look: save.look } })); } catch { /* back to the title, then */ } reload(); },
    morning: () => { void (async () => { await ui.fade(1, 0.5); g.hp = g.maxHp; await ui.fade(0, 1); g.say('Lumi: Good morning. All of you snore, by the way.', 4); ui.refresh(); })(); },
    act: m => {
      if (m.c === 'give') { const q = String(m.id).toLowerCase().replace(/[\s-]+/g, '_'), all = Object.keys(ITEMS) as ItemId[], id = all.find(i => i === q) ?? all.find(i => ITEMS[i].name.toLowerCase().replace(/[\s-]+/g, '_') === q), n = Math.max(1, Math.min(999, Number(m.n) || 1)); if (!id) { const l = all.filter(i => i.includes(q) || q.split('_').some(w => w.length > 2 && i.includes(w))).slice(0, 8); return `Barang "${q}" tidak ada.${l.length ? ' Mungkin: ' + l.join(', ') : ''}`; } g.give(id, n); changed(); party?.line('', `The owner gave you ${n} ${ITEMS[id].name}`); return; }
      if (m.c === 'tp') { if (![m.x, m.y, m.z].every(Number.isFinite)) return; ui.closeAll(); place(m.x, m.y, m.z); stream(5); unstick(); lightMap(); g.sfx('lumi'); return; }
      if (m.c === 'heal') { g.hp = g.maxHp; save.flags.full = 100; g.sfx('lumi'); ui.refresh(); return; } if (m.c === 'clear') { save.inv.slots.fill(null); changed(); return; }
    } }, host!);
  if (import.meta.env.DEV) Object.assign(window, { party });
}
async function begin() {
  if (creative) { save.flags.lumi = 1; g.ended = false; enemies.quiet = true; } if (host) { enemies.quiet = true; meet(); } hearts(); enemies.fx.v.warm(hero.pos.x, hero.pos.y + 0.5, hero.pos.z); if (loaded) { eve.clean(); unstick(); } if (guest && !loaded) for (let i = 0, a = Math.random() * 6.28; i < 12; i++, a += 0.52) { /* beside the others, not inside them */ const x = spawn[0] + Math.sin(a) * 2.2, z = spawn[2] + Math.cos(a) * 2.2, y = world.floorAt(x, spawn[1] + 2, z), q = world.propAt(Math.floor(x), Math.floor(z), y); if (Math.abs(y - spawn[1]) > 1 || world.isWater(Math.floor(x), Math.floor(z)) || (q && SOLID_PROP[q.type])) continue; place(x, y, z); break; } if (loaded) g.hp = Math.min(g.maxHp, save.hero.hp); else if (creative) g.hp = g.maxHp; lightMap(); if (!loaded && !creative) uniforms.uLit.value[0].set(hero.pos.x, hero.pos.z, 13, 0); heroDark = g.dark(hero.pos.x, hero.pos.z); changed(); stream(5); farm.tidy(); view.setZoom(ui.options.zoom);
  if (go && !loaded && !creative) void prepare(); // the film's planet
  // the land grows while the intro plays; what is still missing after it, the cat waits for
  { const land = settle(intro.on ? 1 : 3, 20); if (!go) { await showIntro(); sound.resume(); } await land; last = performance.now(); requestAnimationFrame(frame); const t = last; await new Promise<void>(r => { const look = () => (far.calm && performance.now() - t > 120) || performance.now() - t > 4000 ? r() : void setTimeout(look, 30); look(); }); catOff(); }
  while (!go) {
    { let why = ''; try { why = sessionStorage.getItem('solace-say') ?? ''; sessionStorage.removeItem('solace-say'); } catch { /* nothing to say */ } if (why) setTimeout(() => ui.toast(why), 600); }
    const c = await ui.title(readWorlds()); if (c.k === 'file') { const s = readSave(c.id); if (s) toFile(s); continue; } if (c.k === 'delete') { localStorage.removeItem(keyOf(c.id)); localStorage.setItem(INDEX, JSON.stringify(readWorlds().filter(w => w.id !== c.id))); continue; }
    if (c.k === 'play' && c.id === worldId && loaded) break;
    sessionStorage.setItem('solace-go', JSON.stringify(c.k === 'join' ? { join: c.ticket } : c.k === 'play' ? { play: c.id } : { fresh: { name: c.name, mode: c.mode, look: fixLook(c.look), seed: c.seed, flat: c.flat, id: 'w' + Date.now().toString(36) } })); reload(); return;
  }
  view.yaw = view.yawTo = Math.PI / 4; playing = true; changed(); { const f = hero.onDodge; let at = -9; hero.onDodge = () => { f?.(); if (g.t - at > 0.6) { at = g.t; g.log('perfect'); powers.fill(0.06); } }; }
  if (creative) { if (!loaded) { save.inv.slots.fill(null); (['turf', 'plank', 'stone_brick', 'glass', 'lantern', 'thatch', 'pick_diamond', 'sword_diamond'] as ItemId[]).forEach((id, i) => { if (ITEMS[id]) save.inv.slots[i] = { id, n: ITEMS[id].stack }; }); changed(); ui.banner(save.name, 'Everything is yours. Nothing bites.'); g.say(document.body.classList.contains('touch') ? 'Lumi: Hold the big button and slide your finger to aim. Jump twice to fly!' : 'Lumi: Point and click to build. Press X for everything there is, Space twice to fly!', 8); } } else await story.start(!loaded);
  store();
}
if (import.meta.env.DEV) Object.assign(window, { game: g, dev: { eve, peddler, trails, boats, ship, rails, sea, findUse, far, horizon, build, farm, wishes, fly, brush, setZoom, fishing, mount, whistle, run: async (secs: number) => { manual = true; for (let i = 0; i < secs * 30; i++) { tick(1 / 30); if (i % 6 === 0) await new Promise(r => setTimeout(r, 0)); } manual = false; }, god: () => (god = !god), go: (x: number, z: number, y?: number) => { place(x + 0.5, y ?? world.floorAt(x + 0.5, H - 1, z + 0.5), z + 0.5); stream(25); lightMap(); }, light: (id: string) => ignite(beaconById(id)!), quick: (id: string) => { save.lit.push(id); lightMap(); }, step, store, play: () => { playing = true; }, rites, abyss, tryBeacon, combat, stars, powers, events, dream, journal, story, wildlife, beacons, ambience, use, attack, keys, info: () => view.renderer.info } });
void begin();
