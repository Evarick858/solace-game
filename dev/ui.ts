// Bench for the UI: real world and renderer (one still frame), mock everything else. window.t has shortcuts for every screen.
import * as THREE from 'three';
import { World, B } from '../src/world';
import { meshChunk, meshProps, meshWater } from '../src/mesh';
import { PixelView, waterMaterial, worldMaterial } from '../src/pixel';
import { ITEMS, addItem, countItem, newInventory, takeItem } from '../src/items';
import type { Game, ItemId, Line } from '../src/api';

// take over the body of the real index.html so the pads and page styles are the shipped ones
const doc = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
doc.querySelectorAll('script').forEach(s => s.remove()); document.head.append(doc.querySelector('style')!); document.body.replaceChildren(...doc.body.childNodes);
const { UI } = await import('../src/ui');
const q = new URLSearchParams(location.search), world = new World(2607), view = new PixelView(document.getElementById('game') as HTMLCanvasElement), scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1220');
const sun = new THREE.DirectionalLight('#fff1d6', 3); sun.position.set(20, 40, 14); scene.add(sun, new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.7));
const sp = world.findSpawn(), mats = [worldMaterial(true), worldMaterial(false), waterMaterial()], hero = { pos: new THREE.Vector3(...sp), yaw: 0.6, equip() {}, setArmor() {} };
for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { try { const c = world.chunk(Math.floor(sp[0] / 16) + i, Math.floor(sp[2] / 16) + j); scene.add(new THREE.Mesh(meshChunk(world, c), mats[0]), new THREE.Mesh(meshProps(c.props), mats[1])); const w = meshWater(world, c); if (w) scene.add(new THREE.Mesh(w, mats[2])); } catch (e) { console.warn('bench scene', e); } }
const inv = newInventory(), gifts: [ItemId, number][] = [['sword_iron', 1], ['pick_copper', 1], ['axe_copper', 1], ['bow_copper', 1], ['torch', 14], ['berry_pie', 3], ['plank', 64], ['wood', 87], ['stone', 140], ['fiber', 23], ['coal', 12], ['copper', 19], ['iron', 7], ['gel', 9], ['bone', 4], ['wool', 6], ['shadow_dust', 11], ['light_shard', 2], ['coin', 128], ['arrow', 34], ['armor_copper', 1], ['core_frost', 1], ['core_ember', 2], ['dagger_obsidian', 1], ['spear_diamond', 1], ['berries', 8], ['mushroom', 5], ['apple', 3], ['armor_dragon', 1]];
if (!q.has('empty')) for (const [id, n] of gifts) addItem(inv, id, n); inv.sel = 0;
const near = world.structures?.(sp[0], sp[2], 300) ?? [], lit = near.filter(s => s.kind === 'beacon').slice(0, 2).map(s => s.id), flags: Record<string, number> = {};
for (let j = -3; j < 3; j++) for (let i = -3; i < 3; i++) if (i * i + j * j < 9) flags[`map:${i},${j}`] = 0x1ffffff;
const log: string[] = [];
const g = {
  scene, world, view, hero, lumi: {}, bits: {}, t: 0, time: 0.36, day: 3, night: 0, rain: 0, underground: 0, danger: 0, hp: 7, maxHp: 14, stamina: 0.7, paused: false, ended: false,
  save: { v: 1, seed: 2607, time: 0.3, day: 3, hero: {}, inv, lit, bosses: [], quest: 1, flags, edits: [], props: [], gone: [], opened: [], chests: {}, seen: near.map(s => s.id), bonds: {} },
  held: () => inv.slots[inv.sel], def: (id: ItemId) => ITEMS[id], count: (id: ItemId) => countItem(inv, id), give(id: ItemId, n = 1) { addItem(inv, id, n); ui.toast(`+${n} ${ITEMS[id].name}`, id); ui.refresh(); }, take(id: ItemId, n: number) { const ok = takeItem(inv, id, n); if (ok) ui.refresh(); return ok; },
  dark(x: number, z: number) { let d = 1; for (const s of near) if (lit.includes(s.id)) d = Math.min(d, Math.max(0, Math.min(1, (Math.hypot(s.x - x, s.z - z) - 58) / 14))); return d; },
  hurtHero() {}, heal(n: number) { g.hp = Math.min(g.maxHp, g.hp + n); ui.refresh(); }, drop: (...a: unknown[]) => { log.push('drop ' + a.slice(3)); }, say: (s: string) => ui.say(s), sfx() {}, shake() {}, hitStop() {}, emit(e: { k: string }) { log.push(e.k); }, on() {},
  enemies: { boss: null, nearest: () => ({ x: sp[0] + 12, y: 0, z: sp[2] - 6 }) }, npcs: { list: () => [{ id: 'n', name: 'Nessa', x: sp[0] + 6, y: 0, z: sp[2] + 9 }] }, sound: { music: 0.6, effects: 0.8, resume() {}, sfx() {} },
} as unknown as Game;
const ui = new UI(g); g.ui = ui; ui.onTravel = id => { log.push('travel ' + id); }; ui.onQuit = () => { log.push('quit'); };
if (q.has('touch')) document.body.classList.add('touch');
const lines: Line[] = [{ who: 'Lumi', text: 'You are awake! I counted four hundred and twelve stars while you slept. Then the Dark ate them.', portrait: 'lumi_happy' }, { who: 'Brannoc', text: 'Bring me iron and I will bring you trouble. The good kind.', choices: ['Show me what you make', 'What happened to the keep?', 'Later'] }];
const beaconAt = near.find(s => s.kind === 'beacon' && !lit.includes(s.id));
const t = {
  hud() { ui.quest('Light the first beacon', 'Bring 5 wood and 2 light shards', beaconAt ?? { x: 90, z: 20 }); ui.toast('+3 Wood', 'wood'); ui.toast('+2 Wood', 'wood'); ui.toast('+1 Light shard', 'light_shard'); ui.say('Lumi: Soft grass again. I missed it.', 60); ui.prompt('Open chest'); },
  boss() { ui.bossBar('The Hollow Warden', 0.62); ui.banner('Hollow Keep', 'Swallowed by the Dark'); },
  talk: () => { void ui.talk(lines).then(n => log.push('talk ' + n)); }, trade: () => ui.trade('Dov', [{ give: { coin: 12 }, get: 'arrow', n: 8 }, { give: { berries: 4, coin: 3 }, get: 'berry_pie', n: 1 }, { give: { coin: 300 }, get: 'glider', n: 1 }, { give: { shadow_dust: 2 }, get: 'light_shard', n: 1 }]),
  chest() { g.save.chests.a = Array.from({ length: 16 }, (_, i) => (i < 5 ? { id: (['coin', 'iron', 'apple', 'wood', 'sword_copper'] as ItemId[])[i], n: i === 4 ? 1 : 4 + i * 3 } : null)); ui.chest('a'); },
  title: (s = true) => { void ui.title(s).then(c => log.push(c)); }, cards: () => { void ui.cards(['Once, the world had more light than it needed.', 'Then something came to collect.', 'You slept through most of it.']).then(() => log.push('cards')); },
};
Object.assign(window, { ui, g, t, log, B });
let last = performance.now(); view.aim(hero.pos, 1); view.render(scene); addEventListener('resize', () => view.render(scene));
const frame = (n: number) => { const dt = Math.min(0.05, (n - last) / 1000); last = n; ui.update(dt); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
const s = q.get('s'); if (s) for (const k of s.split(',')) { const [n, a] = k.split(':'); if (n in t) (t as unknown as Record<string, () => void>)[n](); else (ui as unknown as Record<string, (a?: string) => void>)[n](a); }
