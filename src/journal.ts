// What the hero remembers: creatures met, fish caught, deeds done. Counts live in g.save.log.
import { CROP_IDS } from './crops';
import { SLOTS4, pieceId, pieceOf } from './armor';
import * as THREE from 'three';
import type { BossId, EnemyId, FishId, Game, ItemId } from './api';
import { Foe } from './enemies';
import type { Enemies } from './enemies';
import { makeBoss } from './bosses';
import { Hero } from './actors';
import { fixLook } from './looks';
import type { Look } from './api';
import { ITEMS } from './items';
import { FAUNA, faunaPicture } from './fauna';
import { actorMat } from './actors';
import type { Wishes } from './wishes';

const FOES: [EnemyId, string, string][] = [
  ['slime', 'Slime', 'Mostly jelly, partly opinion. Splits when upset.'], ['shade', 'Shade', "The Dark's errand boy. Lumi's glow hurts it. She is not sorry."], ['skeleton', 'Skeleton', 'Keeps its distance. Has no stomach for a close fight.'], ['spider', 'Spider', 'Eight legs, one plan: land on you.'], ['bat', 'Bat', 'Travels in threes. Apologises in none.'],
  ['bandit', 'Bandit', 'Hides behind a buckler. A heavy blow changes his mind.'], ['wisp', 'Wisp', 'A light that went the other way.'], ['frostling', 'Frostling', 'Cold hands, cold heart, warm loot.'], ['scorpion', 'Scorpion', 'If the sand is moving, you should be too.'], ['orc', 'Orc', 'Swings first. Has not yet needed a second step.'],
  ['golem', 'Golem', 'A hill that stood up. Slow, until it is not.'], ['mimic', 'Mimic', 'A chest should not blink. Remember that.'], ['seer', 'Seer', 'Guards its friends with a thread of violet. Cut the seer, not the thread.'], ['husk', 'Husk', 'Armour that forgot there was a person in it.'], ['bellback', 'Bellback', 'Carries a temple bell. Jump the ring when it tolls.'],
  ['undead', 'Undead', 'Weak, slow, and never once alone.'], ['undead_knight', 'Undead Knight', 'Kept the armour, the sword and the manners. Forgot who won.'], ['undead_giant', 'Giant Undead', 'They buried a whole hill on top of it. It brought the hill.']];
const LORDS: [BossId, string, string][] = [['warden', 'The Hollow Warden', 'He kept his post after there was nothing to guard.'], ['widow', 'The Salt Widow', 'She waited, and it turned her to salt.'], ['dragon', 'The Ash Dragon', 'It ate the lights. It only wanted to be warm.'], ['dark', 'The Dark', 'It was only ever the place where you were not.']];
const FISH: [FishId, string][] = [['fish_minnow', 'Any gentle water'], ['fish_perch', 'Any gentle water'], ['fish_koi', 'Meadow and forest, by day'], ['fish_sandeel', 'Desert water'], ['fish_icefin', 'Frostfell'], ['fish_ghost', 'At night'], ['fish_tide', 'The open sea'], ['fish_lamp', 'The open sea, at night'], ['fish_king', 'Far out on the open sea'], ['fish_ember', 'Caves and swallowed land'], ['fish_moon', 'Healed water, at night, rarely']];
type Count = (k: string) => number;
interface Deed { id: string; name: string; text: string; goal: number; at: (n: Count, g: Game) => number; icon: string; pay: [ItemId, number] }
const D = (id: string, name: string, text: string, goal: number, icon: string, at: Deed['at'], item: ItemId, n: number): Deed => ({ id, name, text, goal, icon, at, pay: [item, n] });
export const DEEDS: Deed[] = [
  D('first', 'First light', 'Light a beacon.', 1, 'beacon_lit', (_n, g) => g.save.lit.length, 'coin', 10), D('five', 'A line of fires', 'Light 5 beacons.', 5, 'beacon_lit', (_n, g) => g.save.lit.length, 'light_shard', 4), D('twelve', 'Seen from the sea', 'Light 12 beacons.', 12, 'beacon_lit', (_n, g) => g.save.lit.length, 'diamond', 3),
  D('kill50', 'Not so dark', 'Turn back 50 creatures.', 50, 'sword', n => n('kills'), 'coin', 25), D('kill300', 'The Dark knows your name', 'Turn back 300 creatures.', 300, 'sword', n => n('kills'), 'core_storm', 1), D('elite1', 'Big for its age', 'Defeat an elite.', 1, 'skull', n => n('elites'), 'light_shard', 2), D('elite20', 'Giant steps', 'Defeat 20 elites.', 20, 'skull', n => n('elites'), 'core_ember', 1),
  D('all', 'Well acquainted', 'Meet every kind of creature.', FOES.length, 'journal', n => FOES.filter(f => n('kill:' + f[0]) > 0).length, 'diamond', 2), D('seals', 'Down in the halls', 'Break both seals of the Hollow Keep.', 2, 'keep', (_n, g) => (g.save.flags['rite:keep:sorrow'] ? 1 : 0) + (g.save.flags['rite:keep:iron'] ? 1 : 0), 'diamond', 2), D('crown', 'By town request', 'Finish 3 errands for the mayor of Highmere.', 3, 'kingdom', n => n('royal'), 'core_frost', 1), D('lords', 'Three quiet thrones', 'Lay the Warden, the Widow and the Dragon to rest.', 3, 'keep', (_n, g) => g.save.bosses.filter(b => b !== 'dark').length, 'core_soul', 2), D('perfect', 'Barely', 'Dodge through 25 attacks at the last moment.', 25, 'dodge', n => n('perfect'), 'core_frost', 1),
  D('power', 'Loud and small', 'Let Lumi use her powers 25 times.', 25, 'pow_flare', n => n('power'), 'lumi_tea', 3), D('star1', 'Finders keepers', 'Reach a fallen star.', 1, 'star', n => n('stars_found'), 'light_shard', 3), D('star7', 'A small constellation', 'Reach 7 fallen stars.', 7, 'star', n => n('stars_found'), 'core_storm', 1), D('long', 'The long way round', 'Break a Long Night before morning.', 1, 'moon', n => n('longnights'), 'core_soul', 1),
  D('fish1', 'Patience', 'Catch a fish.', 1, 'rod', n => n('fish'), 'coin', 8), D('fishall', 'Everybody out of the pool', 'Catch every kind of fish.', FISH.length, 'fish_moon', n => FISH.filter(f => n('fish:' + f[0]) > 0).length, 'diamond', 4), D('ride', 'Somebody to lean on', 'Ride the stag for 1000 steps.', 1000, 'whistle', n => n('ride:m'), 'apple', 10), D('pets', 'Friend of everything', 'Pet 20 animals.', 20, 'heart', n => n('pets'), 'wool', 10),
  D('dream5', 'Light sleeper', 'Reach floor 5 of the Deep Dream.', 5, 'moon', n => n('dream:best'), 'light_shard', 6), D('dream10', 'Deep sleeper', 'Reach floor 10 of the Deep Dream.', 10, 'moon', n => n('dream:best'), 'diamond', 6), D('dream20', 'What the fire dreams about', 'Reach floor 20 of the Deep Dream.', 20, 'moon', n => n('dream:best'), 'dragon_scale', 6),
  D('hunt', 'Provider', 'Hunt 25 animals.', 25, 'meat', n => n('hunts'), 'armor_fur', 1), D('tame1', 'It followed me home', 'Tame an animal.', 1, 'heart', n => n('tamed'), 'trough', 1), D('tame8', 'A small parade', 'Tame 8 animals.', 8, 'heart', n => n('tamed'), 'diamond', 3), D('year', 'All the way round', 'See all five seasons.', 5, 's_starveil', n => ['spring', 'summer', 'autumn', 'winter', 'starveil'].filter(s => n('season:' + s) > 0).length, 'stardust', 5), D('cook', 'Something smells good', 'Cook 30 meals.', 30, 'hunter_stew', n => n('cooked'), 'coin', 60),
  D('lands', 'Mud on every boot', 'Walk in all twelve lands.', 12, 'map', n => ['meadow', 'forest', 'desert', 'snow', 'blossom', 'jungle', 'marsh', 'savanna', 'glowwood', 'crystal', 'ash', 'grave'].filter(b => n('land:' + b) > 0).length, 'core_soul', 2), D('farm', 'Green thumbs', 'Pick 30 ripe crops.', 30, 'sunroot', n => n('harvest'), 'coin', 40), D('farm20', 'The whole seed drawer', 'Harvest 20 different crops.', 20, 'strawberry', n => CROP_IDS.filter(id => n('harvest:' + id) > 0).length, 'diamond', 4), D('wishes', 'Lumi\'s favourite', 'Make 15 of Lumi\'s wishes come true.', 15, 'star', n => n('wishes'), 'diamond', 3), D('builder', 'Home is where you put it', 'Place 500 blocks.', 500, 'plank', n => n('placed'), 'diamond', 2),
  D('craft', 'Good with your hands', 'Craft 100 things.', 100, 'hammer', n => n('crafts'), 'forge', 1), D('level10', 'Taller on the inside', 'Reach level 10.', 10, 'star', n => n('level'), 'core_ember', 1), D('sky', 'A sky of your own', 'Light 20 stars in your sky.', 20, 'star', (_n, g) => g.save.stars.length, 'diamond', 3),
];

export class Journal {
  private shots = new Map<string, HTMLCanvasElement>(); private wait = 2;
  constructor(private g: Game, private E: Enemies, private wishes: Wishes) {}
  count: Count = k => this.g.save.log[k] ?? 0;
  /** Now and then: has a deed just been done? */
  update(dt: number) {
    if ((this.wait -= dt) > 0 || this.g.ui.open || this.g.dreaming || this.g.creative) return; this.wait = 1.5; const g = this.g, f = g.save.flags;
    for (const d of DEEDS) if (!f['deed:' + d.id] && d.at(this.count, g) >= d.goal) { f['deed:' + d.id] = 1; g.sfx('quest', 0.8); g.ui.deed(d.name, d.icon, d.pay); g.give(d.pay[0], d.pay[1], true); { const a = pieceOf(d.pay[0]); if (a) for (const s of SLOTS4) if (s !== a.slot) g.give(pieceId(a.set, s), 1, true); } g.xp(30); this.wait = 4.5; break; }
  }
  /** The hero's own face, for cards and the bag. */
  face(look: Look | null): HTMLCanvasElement {
    const key = 'face' + JSON.stringify(look ?? 0); if (!this.shots.has(key)) { const u = new Hero(fixLook(look), false); u.animate(0.001, 0); u.root.position.set(0, 0, 0); u.body.rotation.y = 0.45; this.snap(key, u.root, () => u.dispose(), [0, 1.12, 0, 0.52]); }
    const c = this.shots.get(key)!, q = document.createElement('canvas'); q.width = q.height = c.width; q.className = 'pxi shot'; q.style.cssText = 'width:72px;height:72px;image-rendering:pixelated'; q.getContext('2d')!.drawImage(c, 0, 0); return q;
  }
  private worn = '';
  /** Head to toe, in the armour worn right now, for the bag. */
  dressed(): HTMLCanvasElement {
    const g = this.g, key = 'dressed' + JSON.stringify([g.save.look, g.save.inv.worn, !!g.save.inv.bare]); if (key !== this.worn) { this.shots.delete(this.worn); this.worn = key; const u = new Hero(fixLook(g.save.look), false); u.setArmor(g.save.inv.worn, g.save.inv.bare); u.animate(0.001, 0); u.root.position.set(0, 0, 0); u.body.rotation.y = 0.5; this.snap(key, u.root, () => u.dispose(), [0, 0.86, 0, 1.12], 80); }
    const c = this.shots.get(key)!, q = document.createElement('canvas'); q.width = q.height = c.width; q.className = 'pxi shot full'; q.getContext('2d')!.drawImage(c, 0, 0); return q;
  }
  /** A real picture: the model itself, drawn very small by the game's own renderer. */
  picture(id: string, boss: boolean): HTMLCanvasElement {
    const cv = this.shots.get(id); if (cv) return cv; const u = boss ? makeBoss(id as BossId, this.E, 0, 0, 0) : new Foe(id as EnemyId, 'meadow'); u.mat.u.uFade.value = 1; u.root.visible = true; u.root.position.set(0, 0, 0); u.root.rotation.set(0, 0.55, 0);
    return this.snap(id, u.root, () => { if (boss) (u as { cleanup?: () => void }).cleanup?.(); else u.mat.dispose(); });
  }
  /** an animal, from its own model */
  animal(id: string): HTMLCanvasElement { const cv = this.shots.get('a:' + id); if (cv) return cv; const m = new THREE.Mesh(faunaPicture(id as never), actorMat), r = new THREE.Group(); r.add(m); r.rotation.y = 0.75; return this.snap('a:' + id, r, () => {}); }
  private snap(id: string, root: THREE.Object3D, done: () => void, crop?: number[], N = 48): HTMLCanvasElement {
    let cv: HTMLCanvasElement; const r = this.g.view.renderer; cv = document.createElement('canvas'); cv.width = cv.height = N; cv.className = 'pxi shot';
    try {
      const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), rt = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); 
      const sun = new THREE.DirectionalLight('#fff1d6', 3.2); sun.position.set(-2, 5, 4); s.add(root, sun, new THREE.HemisphereLight('#cfe4ff', '#6a5f7a', 2)); root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), q = box.getSize(new THREE.Vector3()), k = Math.max(q.y, Math.hypot(q.x, q.z) * 0.72) * 0.58, z = crop ? crop[3] : k; if (crop) c.set(crop[0], crop[1], crop[2]); Object.assign(cam, { left: -z, right: z, top: z, bottom: -z }); cam.position.set(c.x, c.y + 9, c.z + 20); cam.lookAt(c); cam.updateProjectionMatrix();
      const was = r.getRenderTarget(), col = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(col); r.setClearColor('#000000', 0); r.setRenderTarget(rt); r.clear(); r.render(s, cam); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(was); r.setClearColor(col, a); rt.dispose();
      const x = cv.getContext('2d')!, im = x.createImageData(N, N), on = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && px[(j * N + i) * 4 + 3] > 90; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = (j * N + i) * 4, o = ((N - 1 - j) * N + i) * 4; if (on(i, j)) { for (let e = 0; e < 3; e++) im.data[o + e] = Math.min(255, 255 * (px[p + e] / 255) ** (1 / 2.2)); im.data[o + 3] = 255; } else if (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) { im.data[o] = 27; im.data[o + 1] = 26; im.data[o + 2] = 43; im.data[o + 3] = 255; } } x.putImageData(im, 0, 0);
      done();
    } catch (e) { console.warn('no picture of', id, e); }
    this.shots.set(id, cv); return cv;
  }
  show() {
    const g = this.g, tabs = document.createElement('div'), body = document.createElement('div'), n = this.count; tabs.className = 'tabs'; body.className = 'pages scroll'; const el = (t: string, c: string, ...k: (Node | string)[]) => { const e = document.createElement(t); e.className = c; e.append(...k); return e; };
    const copy = (c: HTMLCanvasElement) => { const q = document.createElement('canvas'); q.width = q.height = c.width; q.className = c.className; q.getContext('2d')!.drawImage(c, 0, 0); return q; };
    const foes = () => { const l = FOES.map(([id, name, text]) => { const k = n('kill:' + id), e = el('div', 'page' + (k ? '' : ' unseen'), copy(this.picture(id, false)), el('div', '', el('h4', '', k ? name : 'Not met yet'), el('p', '', k ? text : 'Something moves at the edge of the light.'), el('small', '', k ? `Turned back ${k}${n('elite:' + id) ? `, ${n('elite:' + id)} elite` : ''}` : ''))); return e; }); const b = LORDS.map(([id, name, text]) => { const k = g.save.bosses.includes(id); return el('div', 'page lord' + (k ? '' : ' unseen'), copy(this.picture(id, true)), el('div', '', el('h4', '', k ? name : 'A lord of the Dark'), el('p', '', k ? text : 'Still out there.'))); }); return [...l, ...b]; };
    const beasts = () => [el('p', 'note full', `${FAUNA.filter(f => n('met:' + f.id)).length} of ${FAUNA.length} animals met. Feed one what it likes and it may come home with you.`), ...FAUNA.map(f => { const k = n('met:' + f.id), likes = el('small', 'bits'); if (k) { likes.append('Likes '); for (const i of f.likes) likes.append(g.ui.icon(i, 1)); likes.append(' Gives '); for (const i of f.gives) likes.append(g.ui.icon(i, 1)); } return el('div', 'page' + (k ? '' : ' unseen'), copy(this.animal(f.id)), el('div', '', el('h4', '', k ? f.name : 'Not met yet'), el('p', '', k ? f.line : f.home), k ? likes : '')); })];
    const fish = () => FISH.map(([id, where]) => { const k = n('fish:' + id); return el('div', 'page' + (k ? '' : ' unseen'), g.ui.icon(id, 3), el('div', '', el('h4', '', k ? ITEMS[id].name : 'Not caught yet'), el('p', '', k ? ITEMS[id].desc : where), el('small', '', k ? `Caught ${k}` : ''))); });
    const deeds = () => DEEDS.map(d => { const done = !!g.save.flags['deed:' + d.id], v = Math.min(d.goal, d.at(n, g)), bar = el('div', 'xpbar', el('i', '')); (bar.firstChild as HTMLElement).style.width = (v / d.goal) * 100 + '%'; return el('div', 'page deed' + (done ? ' done' : ''), g.ui.icon(d.icon, 2.5), el('div', '', el('h4', '', d.name), el('p', '', d.text), done ? el('small', '', 'Done') : el('div', 'prog', bar, el('small', '', `${v} / ${d.goal}`))), el('div', 'pay', g.ui.icon(d.pay[0], 1.5), String(d.pay[1]))); });
    const today = () => { const l = this.wishes.list().map(q => { const bar = el('div', 'xpbar', el('i', '')); (bar.firstChild as HTMLElement).style.width = (Math.max(0, q.now) / q.goal) * 100 + '%'; return el('div', 'page deed' + (q.done ? ' done' : ''), g.ui.icon(q.icon, 2.5), el('div', '', el('p', '', q.text), q.done ? el('small', '', 'Done') : el('div', 'prog', bar, el('small', '', `${Math.max(0, q.now)} / ${q.goal}`))), el('div', 'pay', g.ui.icon(q.pay[0], 1.5), String(q.pay[1]))); }); return [el('p', 'note full', g.creative ? 'No wishes here. In this world everything already came true.' : `Three small wishes for day ${g.day}. Lumi writes new ones every morning.`), ...(g.creative ? [] : l)]; };
    const life = () => { const rows: [string, string, string][] = [['sun', 'Days', String(g.day)], ['star', 'Level', String(n('level') || 1)], ['beacon_lit', 'Beacons lit', String(g.save.lit.length)], ['map', 'Places found', String(g.save.seen.length)], ['sword', 'Creatures turned back', String(n('kills'))], ['skull', 'Elites', String(n('elites'))], ['dodge', 'Perfect dodges', String(n('perfect'))], ['pow_flare', "Lumi's powers used", String(n('power'))], ['rod', 'Fish caught', String(n('fish'))], ['whistle', 'Steps on the stag', String(Math.round(n('ride:m')))], ['moon', 'Deepest dream', n('dream:best') ? `Floor ${n('dream:best')}` : 'None yet'], ['hammer', 'Things made', String(n('crafts'))], ['heart', 'Times Lumi carried you home', String(n('falls'))]]; return rows.map(([ic, a, b]) => el('div', 'page row1', g.ui.icon(ic, 2), el('div', '', el('h4', '', a)), el('div', 'pay', b))); };
    const T: [string, () => HTMLElement[]][] = [['Today', today], ['Deeds', deeds], ['Creatures', foes], ['Animals', beasts], ['Fish', fish], ['Your story', life]]; let cur = 0;
    const fill = () => { body.replaceChildren(...T[cur][1]()); body.scrollTop = 0; [...tabs.children].forEach((t, i) => t.setAttribute('aria-selected', String(i === cur))); };
    T.forEach(([name], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('role', 'tab'); b.onclick = () => { cur = i; fill(); }; tabs.append(b); }); g.ui.window('journal', 'Journal', 'journal', ['KeyL'], tabs, body); fill(); (tabs.firstChild as HTMLElement).focus({ preventScroll: true });
  }
}
