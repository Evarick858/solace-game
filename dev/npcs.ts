// People viewer and story simulator. Console: dev.lineup(n), dev.village(time), dev.orrin(), dev.run(secs), dev.talk(id, [answers]), dev.lint(), await dev.story()
import * as THREE from 'three';
import { CS, H, World } from '../src/world';
import { meshChunk, meshProps, meshWater } from '../src/mesh';
import { PixelView, uniforms, waterMaterial, worldMaterial } from '../src/pixel';
import { Bits, Hero, Lumi } from '../src/actors';
import { ITEMS, addItem, countItem, newInventory, takeItem } from '../src/items';
import { CAST, FOLK, Folk, Npcs, Pet, emoteShape, folkLook } from '../src/npcs';
import type { Emote, Mover, Pose } from '../src/npcs';
import { HINTS, REMARKS, Story } from '../src/story';
import type { Game, GameEvent, ItemId, Line, SaveState } from '../src/api';

const seed = Number(new URLSearchParams(location.search).get('seed')) || 2607, world = new World(seed), scene = new THREE.Scene(), view = new PixelView(document.getElementById('game') as HTMLCanvasElement), hero = new Hero(), lumi = new Lumi(), bits = new Bits();
scene.background = new THREE.Color('#05040b'); const sun = new THREE.DirectionalLight('#fff1d6', 3), sky = new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.7), land = worldMaterial(true), prop = worldMaterial(false), water = waterMaterial();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target, sky, hero.root, lumi.root, bits.mesh);
const shown = new Map<string, THREE.Object3D>(), at = new THREE.Vector3(), label = document.getElementById('l')!, log: string[] = [], errors: string[] = []; let answers: number[] = [], talks = 0, hist: string[] = [];
addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String(e.reason?.stack ?? e.reason))); const ce = console.error; console.error = (...a) => { errors.push(a.map(q => q?.stack ?? q).join(' ')); ce(...a); };
const [sx, sy, sz] = world.findSpawn(), save: SaveState = { v: 1, seed, time: 0.4, day: 1, hero: { x: sx, y: sy, z: sz, hp: 10 }, inv: newInventory(), lit: [], bosses: [], quest: 0, flags: {}, edits: [], props: [], gone: [], opened: [], chests: {}, seen: [], bonds: {} }, ears: ((e: GameEvent) => void)[] = [];
const wide: string[] = [], check = (s: string) => { if (s.length > 110) wide.push(s.length + ' ' + s); };
const ui = {
  open: false, talk: async (l: Line[]) => { ui.open = true; talks++; for (const q of l) { check(q.text); log.push(`${q.who}: ${q.text}${q.choices ? ' [' + q.choices.join(' | ') + ']' : ''}`); } await new Promise(r => setTimeout(r, slowTalk)); ui.open = false; const n = l[l.length - 1].choices?.length ?? 1; return answers.length ? Math.min(n - 1, answers.shift()!) : n - 1; },
  cards: async (l: string[]) => { for (const q of l) log.push('CARD ' + q); }, fade: async () => {}, toast: (t: string) => { log.push('TOAST ' + t); }, say: (t: string) => { check(t); log.push('SAY ' + t); }, quest: (t: string | null, x?: string, p?: { x: number; z: number } | null) => { log.push(`QUEST ${t} / ${x} ${p ? '@' + Math.round(p.x) + ',' + Math.round(p.z) : ''}`); }, trade: (w: string, o: unknown[]) => { log.push(`TRADE ${w} ${o.length}`); }, socket: () => { log.push('SOCKET'); }, banner() {}, refresh() {},
}; let slowTalk = 0;
const g = {
  scene, world, view, hero, lumi, bits, t: 0, time: 0.4, day: 1, night: 0, rain: 0, underground: 0, danger: 0, save, hp: 10, maxHp: 10, stamina: 1, paused: false, ended: false, held: () => null, def: (i: ItemId) => ITEMS[i], count: (i: ItemId) => countItem(save.inv, i),
  give(id: ItemId, n = 1) { addItem(save.inv, id, n); log.push(`+${n} ${id}`); g.emit({ k: 'gain', id, n }); }, take: (i: ItemId, n: number) => countItem(save.inv, i) >= n && (takeItem(save.inv, i, n), true),
  dark: (x: number, z: number) => (save.lit.some(id => { const s = world.structures(x, z, 90).find(q => q.id === id); return s && Math.hypot(s.x - x, s.z - z) < 66; }) || g.ended ? 0 : 1), heal: (n: number) => { g.hp = Math.min(g.maxHp, g.hp + n); }, say: (s: string) => ui.say(s), sfx() {}, shake() {}, hitStop() {}, drop() {}, hurtHero() {}, useOnWorld() {},
  emit: (e: GameEvent) => { for (const f of ears) f(e); }, on: (f: (e: GameEvent) => void) => { ears.push(f); }, ui, enemies: { boss: null, nearest: () => null, spawn: (id: string) => { log.push('SPAWN ' + id); }, count: 0 },
} as unknown as Game;
const npcs = g.npcs = new Npcs(g), story = new Story(g); let mode = 'line', follow = true;
function look(x: number, z: number, o: { zoom?: number; y?: number; yaw?: number; r?: number } = {}) {
  const y = o.y ?? world.floorAt(x, H - 1, z), cx = Math.floor(x / CS), cz = Math.floor(z / CS), R = o.r ?? 2; at.set(x, y, z);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const k = cx + i + ',' + (cz + j); if (shown.has(k)) continue; const q = world.chunk(cx + i, cz + j), h = new THREE.Group(), w = meshWater(world, q); for (const m of [new THREE.Mesh(meshChunk(world, q), land), new THREE.Mesh(meshProps(q.props), prop)]) { m.castShadow = m.receiveShadow = true; h.add(m); } if (w) h.add(new THREE.Mesh(w, water)); shown.set(k, h); scene.add(h); }
  view.camera.zoom = o.zoom ?? 1; view.camera.updateProjectionMatrix(); if (o.yaw !== undefined) view.yaw = view.yawTo = o.yaw;
}
const put = (x: number, z: number, y?: number) => { hero.pos.set(x, y ?? world.floorAt(x, H - 1, z), z); hero.visY = hero.pos.y; };
const line = new THREE.Group(), models: { m: Folk | Pet; s: Mover }[] = []; scene.add(line);
function lineup(kind: 'cast' | 'folk' | 'pets' | 'poses' = 'cast', from = 0) {
  mode = 'line'; line.clear(); models.length = 0; const x0 = sx, z0 = sz; const add = (m: Folk | Pet, i: number, pose: Pose = 'idle', wave = 0, speed = 0, e?: Emote) => { const u = (i % 6 - 2.5) * 1.5, v = Math.floor(i / 6) * 2.2 - 1; const X = x0 + u * 0.707 - v * 0.707, Z = z0 - u * 0.707 - v * 0.707; m.root.position.set(X, world.floorAt(X, H - 1, Z), Z); m.body.rotation.y = Math.PI / 4; line.add(m.root); models.push({ m, s: { pose, speed, phase: i, t: i * 1.3, headYaw: 0, wave } }); if (e) { const q = new THREE.Mesh(emoteShape(e), new THREE.MeshBasicMaterial({ vertexColors: true })); q.rotation.order = 'YXZ'; q.rotation.set(-0.82, Math.PI / 4, 0); q.position.copy(m.root.position); q.position.y += m.height + 0.25; line.add(q); } };
  if (kind === 'cast') CAST.forEach((p, i) => add(new Folk(p.look), i, 'idle')); if (kind === 'folk') for (let i = 0; i < 18; i++) add(new Folk(folkLook(from + i)), i);
  if (kind === 'pets') { add(new Pet(false, '#d98a45', '#fff1d0', null), 0); add(new Pet(false, '#4b4a5c', '#8f8a9c', null), 1, 'sit'); add(new Pet(false, '#e8d5b8', '#a87450', null), 2, 'walk', 0, 1.5); add(new Pet(true, '#c98f5a', '#7a4a2f', null), 3); add(new Pet(true, '#c98f5a', '#7a4a2f', '#e2483d'), 4, 'sit'); add(new Folk({ ...CAST[1].look, glow: true, scarf: '#d8473a' }), 5); (['dots', 'heart', 'bang', 'quest', 'note', 'zzz', 'drop', 'fish', 'bread', 'sun', 'gem', 'laugh'] as Emote[]).forEach((e, i) => add(new Folk(folkLook(i + 60)), i + 6, 'idle', 0, 0, e)); }
  if (kind === 'poses') (['idle', 'walk', 'talk', 'idle', 'sit', 'hammer', 'stir', 'read', 'fish', 'sweep', 'sleep', 'walk'] as Pose[]).forEach((p, i) => add(new Folk(CAST[i % 9].look), i, p, i === 3 ? 999 : 0, p === 'walk' ? 1.6 : 0));
  put(x0 + 1.8, z0 - 5); hero.yaw = Math.PI / 4; follow = false; look(x0, z0, { zoom: 1.7 });
}
function step(dt: number) { g.t += dt; g.time = (g.time + dt / 540) % 1; const el = Math.sin((g.time - 0.25) * 6.283); g.night = Math.max(0, Math.min(1, 0.4 - el * 3)); if (!ui.open) { npcs.update(dt); story.update(dt); } hero.animate(dt, g.t); lumi.update(hero, view.yaw, dt, g.t, g.night); bits.update(dt); }
function village(time = 0.4, arrive = false, zoom = 0.6) {
  mode = 'game'; line.clear(); models.length = 0; g.time = time; g.night = time > 0.8 || time < 0.2 ? 1 : 0; const s = world.structures(sx, sz, 90).find(q => q.kind === 'village')!; if (!save.lit.length) save.lit.push('beacon:0,0'); if (!arrive) save.flags['cast:' + s.id] = 1; put(s.x + 3, s.z + 3, s.y); hero.pos.y = world.floorAt(s.x + 3, s.y + 1, s.z + 3); follow = false; look(s.x, s.z, { y: s.y, zoom }); return s;
}
const hop = (kind: string, n = 0, zoom = 1) => { const s = world.structures(sx, sz, 700).filter(q => q.kind === kind)[n]; mode = 'game'; line.clear(); models.length = 0; if (!g.ended) g.ended = true; const p = s.spots.find(q => q.type === 'npc') ?? s; put(p.x + 2, p.z + 2, s.y); follow = false; look(s.x, s.z, { y: s.y, zoom }); return s.id; };
/** Talk through every branch of everybody: all quests, gifts, shops and top scenes. */
async function all() {
  const n = log.length; save.quest = 9; for (const id of ['mushroom', 'iron', 'fiber', 'wool', 'diamond', 'shadow_dust', 'copper', 'bone', 'berries', 'coin'] as ItemId[]) addItem(save.inv, id, 60); addItem(save.inv, 'stone', 60); save.seen.push(...'abcdefgh');
  for (const ids of [['nessa', 'brannoc', 'dov', 'idris', 'dog'], ['bruna', 'torvald'], ['hargrim', 'thrain'], ['orrin']]) {
    if (ids[0] === 'orrin') { g.time = 0; hop('ruin'); } else { g.time = 0.45; hop('village', ids[0] === 'nessa' ? 0 : ids[0] === 'bruna' ? 1 : 2); } run(4);
    for (const id of ids) for (let day = 0; day < 9; day++) { g.day++; g.rain = day % 3 ? 0 : 1; g.hp = day === 4 ? 2 : 10; if (day === 5) save.bosses = ['warden', 'widow', 'dragon']; for (let c = 0; c < 6; c++) { answers = [c, 0, 0, 99, 99]; await npcs.talk(id); } run(0.2); }
  } answers = []; return log.slice(n);
}
const people = () => (npcs as unknown as { village: { people: { name: string; pose: string; doing: string; asleep: boolean; pos: THREE.Vector3; way: unknown[] }[] } | null }).village?.people.map(a => `${a.name} ${a.doing}/${a.pose}${a.asleep ? '/zz' : ''} ${a.pos.x.toFixed(1)},${a.pos.y.toFixed(1)},${a.pos.z.toFixed(1)}`);
const run = (secs: number, dt = 1 / 30) => { for (let k = 0; k < secs / dt; k++) step(dt); return people(); };
const talk = async (id: string, a: number[] = []) => { answers = [...a]; const n = log.length; await npcs.talk(id); answers = []; return log.slice(n); };
const tick = async (secs: number) => { for (let k = 0; k < secs * 10; k++) { step(0.1); if (k % 5 === 0 || ui.open) await new Promise(r => setTimeout(r, 0)); while (ui.open || (story as unknown as { busy: boolean }).busy) await new Promise(r => setTimeout(r, 1)); } };
/** The whole quest, from new game to credits, with pretend events. */
async function play(start = true) {
  mode = 'game'; const n = log.length, st = () => save.quest, seen: number[] = [], need = (k: number) => { seen.push(st()); if (st() < k) throw new Error(`stuck at ${st()}, wanted ${k}`); };
  if (start) { put(sx, sz); await story.start(true); } need(0); await tick(1); const L = lumi.root.position; put(L.x - 1, L.z); await tick(2); need(1); g.give('wood', 9); await tick(3); need(2); g.emit({ k: 'craft', id: 'torch' }); await tick(3); need(3); g.emit({ k: 'kill', id: 'slime', x: 0, z: 0 }); await tick(3); need(4);
  const light = async (id: string) => { const all = world.structures(sx, sz, 700), s = all.find(q => q.id === id)!; put(s.x + 3, s.z + 3); save.lit.push(id); g.emit({ k: 'beacon', s }); await story.onBeacon(s); }, dead = (id: 'warden' | 'widow' | 'dragon') => { g.emit({ k: 'boss', id, state: 'start' }); save.bosses.push(id); g.emit({ k: 'boss', id, state: 'dead' }); };
  await light('beacon:0,0'); need(5); const v = world.structures(sx, sz, 90).find(q => q.kind === 'village')!; put(v.x + 4, v.z + 4, v.y); await tick(20); await npcs.talk('brannoc'); await tick(3); need(6); g.give('copper', 3); g.emit({ k: 'craft', id: 'sword_copper' }); await tick(3); need(7);
  const others = world.structures(sx, sz, 400).filter(q => q.kind === 'beacon' && q.id !== 'beacon:0,0'); await light(others[0].id); need(8); await light(others[1].id); await light(others[2].id); await tick(700); dead('warden'); await tick(8); need(9); dead('widow'); await tick(8); need(10); dead('dragon'); await tick(12); need(11);
  const t = { x: save.flags.lastX, z: save.flags.lastZ }, last = world.structures(t.x, t.z, 20).find(q => q.kind === 'beacon')!; await light(last.id); need(12); await tick(200); return { seen, end: g.ended, log: log.slice(n), errors, wide };
}
const lint = () => { const o: string[] = [], go = (q: unknown): void => { if (typeof q === 'string') { if (q.length > 110) o.push(q.length + ' ' + q); } else if (Array.isArray(q)) q.forEach(go); else if (q && typeof q === 'object') for (const [k, x] of Object.entries(q)) if (k !== 'look') go(x); }; go(CAST); go(FOLK); go(REMARKS); go(HINTS); return { long: o, wide, remarks: Object.values(REMARKS).flat().length }; };
Object.assign(window, { dev: { g, npcs, story, world, view, look, put, lineup, village, hop, all, people, run, talk, play, lint, log, errors, slow: (n: number) => { slowTalk = n; }, set: (m: string) => { mode = m; } } });
lineup(); let last = performance.now();
(function frame() {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (mode === 'game') step(dt); for (const q of models) { q.s.t += dt; q.s.phase += dt * 7; q.m.pose(dt, q.s); }
  uniforms.uTime.value = g.t; uniforms.uNight.value = mode === 'game' ? g.night : 0; sun.intensity = 3 - uniforms.uNight.value * 2.4; sky.intensity = 1.75 - uniforms.uNight.value * 0.8; uniforms.uLit.value[0].set(0, 0, 1e6, 0); uniforms.uPlayer.value.copy(hero.root.position); uniforms.uLumi.value.copy(lumi.root.position); uniforms.uRoof.value = 999; if (follow) at.copy(hero.root.position);
  sun.target.position.copy(at); sun.position.copy(at).add(new THREE.Vector3(38, 62, 28)); view.aim(new THREE.Vector3(at.x, at.y + 0.7, at.z), dt); view.render(scene); label.textContent = hist.join('\n'); requestAnimationFrame(frame);
})();
import.meta.hot?.on('vite:beforeFullReload', p => { p.path = '/none.html'; });
