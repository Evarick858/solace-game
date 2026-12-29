// Combat playground. WASD move, mouse/J attack, Shift dash, 1-6 class, T tier, C core, B boss, N spawn. In the console: C.run(secs), C.bot(...), C.sheet().
import * as THREE from 'three';
import { B, CS, Chunk, H, WATER_Y, World } from '../src/world';
import { meshChunk, meshProps, meshWater } from '../src/mesh';
import { PixelView, uniforms, waterMaterial, worldMaterial } from '../src/pixel';
import { Bits, Hero, Lumi } from '../src/actors';
import { HeroCombat, heldModel, itemMesh, weaponClass } from '../src/weapons';
import { Enemies } from '../src/enemies';
import { ITEMS } from '../src/items';
import type { BossId, EnemyId, Game, ItemId, Stack } from '../src/api';

const world = new World(2607), view = new PixelView(document.getElementById('game') as HTMLCanvasElement), scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1220');
const sun = new THREE.DirectionalLight('#fff1d6', 3), sky = new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 110 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target, sky);
const hero = new Hero(), lumi = new Lumi(), bits = new Bits(); scene.add(hero.root, lumi.root, bits.mesh);
const [SX, SY, SZ] = world.findSpawn(), ax = Math.floor(SX), az = Math.floor(SZ), Y = SY;
const flatten = () => { for (let z = az - 22; z <= az + 22; z++) for (let x = ax - 22; x <= ax + 22; x++) { const q = world.propAt(x, z); if (q) world.removeProp(q); for (let y = Y; y < H; y++) if (world.get(x, y, z)) world.set(x, y, z, B.air); for (let y = Y - 1; y > 0 && !world.get(x, y, z); y--) world.set(x, y, z, B.dirt); world.set(x, Y - 1, z, B.grass); } }; flatten();
hero.pos.set(SX, Y, SZ); hero.visY = Y;
const log: Record<string, number> = {}, note = (k: string) => { log[k] = (log[k] || 0) + 1; }; let bossBar = '', stop = 0, shake = 0, god = true, taken = 0; const events: unknown[] = [];
let held: Stack | null = { id: 'sword_copper', n: 1 }, arrows = 99; const drops: THREE.Object3D[] = [];
const g = {
  scene, world, view, hero, lumi, bits, t: 0, time: 0.3, day: 1, night: 0, rain: 0, underground: 0, danger: 0, hp: 10, maxHp: 10, stamina: 1, paused: false, ended: false, save: {} as never,
  held: () => held, def: (id: ItemId) => ITEMS[id], count: (id: ItemId) => (id === 'arrow' ? arrows : 1), give() {}, take: (id: ItemId, n: number) => { if (id === 'arrow') { if (arrows < n) return false; arrows -= n; } return true; }, dark: () => 1,
  hurtHero(d: number, x: number, z: number, kb = 7) { if (hero.inv > 0) return; taken += d; note('hurt'); if (!god) g.hp -= d; hero.inv = 0.9; stop = 0.07; const a = Math.atan2(hero.pos.x - x, hero.pos.z - z); hero.push.set(Math.sin(a) * kb, 0, Math.cos(a) * kb); }, heal(n: number) { note('heal' + n); g.hp = Math.min(10, g.hp + n); }, useOnWorld() { note('useOnWorld'); },
  drop(x: number, y: number, z: number, id: ItemId) { note('drop ' + id); const m = itemMesh(id); m.position.set(x, y - 0.4, z); scene.add(m); drops.push(m); if (drops.length > 40) scene.remove(drops.shift()!); }, say() {}, sfx(n: string) { note('~' + n); }, shake(a: number) { shake = Math.max(shake, a); }, hitStop(s: number) { stop = Math.max(stop, s); }, emit(e: unknown) { events.push(e); }, on() {},
  ui: { open: false, bossBar(n: string | null, f = 1) { bossBar = n ? `${n} ${Math.round(f * 100)}%` : ''; }, banner(a: string, b: string) { events.push(a + ' / ' + b); } }, enemies: null as unknown as Enemies,
} as unknown as Game & { hp: number };
const E = new Enemies(g); g.enemies = E; const combat = new HeroCombat(g);

interface V { c: Chunk; a: THREE.Mesh; b: THREE.Mesh } const shown = new Map<string, V>(), mL = worldMaterial(true), mP = worldMaterial(false), mW = waterMaterial();
function stream() { const cx = Math.floor(hero.pos.x / CS), cz = Math.floor(hero.pos.z / CS); for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { const k = cx + x + ',' + (cz + z); let v = shown.get(k); if (!v) { const c = world.chunk(cx + x, cz + z); v = { c, a: new THREE.Mesh(undefined, mL), b: new THREE.Mesh(undefined, mP) }; for (const m of [v.a, v.b]) { m.castShadow = m.receiveShadow = true; scene.add(m); } const w = meshWater(world, c); if (w) scene.add(new THREE.Mesh(w, mW)); shown.set(k, v); c.dirty = c.propsDirty = true; } if (v.c.dirty) { v.a.geometry.dispose(); v.a.geometry = meshChunk(world, v.c); v.c.dirty = false; } if (v.c.propsDirty) { v.b.geometry.dispose(); v.b.geometry = meshProps(v.c.props); v.c.propsDirty = false; } } }
const keys = new Set<string>(); let wish: [number, number] = [0, 0], jump = false; const focus = hero.pos.clone(), eye = new THREE.Vector3(), R = 0.27;
const blocked = (x: number, y: number, z: number) => { for (let k = Math.floor(y + 0.02); k <= Math.floor(y + 1.5); k++) for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) if (world.get(Math.floor(x + a), k, Math.floor(z + b))) return true; return false; };
function move(dt: number) {
  let ix = +keys.has('KeyD') - +keys.has('KeyA'), iy = +keys.has('KeyW') - +keys.has('KeyS'); const s = Math.sin(view.yaw), c = Math.cos(view.yaw), p = hero.pos; let dx = c * ix - s * iy + wish[0], dz = -s * ix - c * iy + wish[1]; const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; } const sp = 4.9 * (combat.busy ? 0.5 : 1);
  hero.speed = Math.min(1, l) * sp; if (l > 0.15 && !combat.busy) hero.yaw = Math.atan2(dx, dz); hero.push.multiplyScalar(Math.exp(-dt * 7)); const mx = (dx * sp + hero.push.x) * dt, mz = (dz * sp + hero.push.z) * dt, up = Math.floor(p.y + 0.05) + 1;
  for (const [a, b] of [[mx, 0], [0, mz]]) { if (!a && !b) continue; if (!blocked(p.x + a, p.y, p.z + b)) { p.x += a; p.z += b; } else if (hero.grounded && !blocked(p.x + a, up, p.z + b)) { p.x += a; p.z += b; p.y = up; } }
  if (hero.grounded && (jump || keys.has('Space'))) { hero.vy = 7.8; hero.grounded = false; } jump = false; hero.vy = Math.max(-22, hero.vy - 21 * dt); p.y += hero.vy * dt; const f = world.floorAt(p.x, p.y + 0.05 + 0.5, p.z); if (p.y <= f && hero.vy <= 0) { p.y = f; hero.vy = 0; hero.grounded = true; } else if (p.y > f + 0.02) hero.grounded = false; void WATER_Y;
}
let think: ((dt: number) => void) | null = null, cooldown = 0, bossTime = 0;
function step(real: number) { // same shape as game.ts: hitStop runs the world at 6%
  let dt = real; if (stop > 0) { stop -= real; dt = real * 0.06; } g.t += dt; uniforms.uTime.value = g.t; think?.(dt); move(dt); combat.update(dt); g.stamina = Math.min(1, g.stamina + dt * 0.38); E.update(dt); bits.update(dt); hero.animate(dt, g.t); lumi.update(hero, view.yaw, dt, g.t, g.night); uniforms.uPlayer.value.copy(hero.root.position); uniforms.uLumi.value.copy(lumi.root.position); if (E.boss) bossTime += dt; shake = Math.max(0, shake - real * 1.4);
}
let zoom = 1; function draw(real = 0.016) { focus.lerp(hero.root.position, 1 - Math.exp(-real * 8)); eye.set(focus.x, focus.y + 0.7, focus.z); eye.x += Math.sin(g.t * 71) * shake * 0.35; sun.target.position.copy(focus); sun.position.copy(focus).add(new THREE.Vector3(18, 44, 22)); stream(); view.aim(eye, real); view.render(scene); document.getElementById('log')!.textContent = `${held?.id || 'hand'} ${held?.core || ''}  foes ${E.count}  ${bossBar}  taken ${taken}  t ${bossTime.toFixed(0)}`; }
let auto = true, last = performance.now(); function frame(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (auto) { step(dt); draw(dt); } requestAnimationFrame(frame); } requestAnimationFrame(frame);

const CL = ['sword', 'dagger', 'axe', 'spear', 'bow', 'pick'], TI = ['stone', 'copper', 'iron', 'obsidian', 'diamond'], CO = [null, 'ember', 'frost', 'storm', 'soul'] as const, BO: BossId[] = ['warden', 'widow', 'dragon'], EN: EnemyId[] = ['slime', 'shade', 'skeleton', 'spider', 'bandit', 'golem', 'wisp', 'orc', 'scorpion', 'frostling']; let ci = 0, ti = 1, co = 0, bi = 0, ei = 0;
const wield = (id: string | null, core: Stack['core'] = null) => { held = id ? { id: id as ItemId, n: 1, core } : null; hero.equip(held); }; wield('sword_copper');
addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); const n = Number(e.key); if (n > 0 && n < 7) ci = n - 1; if (e.code === 'KeyT') ti = (ti + 1) % 5; if (e.code === 'KeyC') co = (co + 1) % 5; if ('123456'.includes(e.key) || e.code === 'KeyT' || e.code === 'KeyC') wield(`${CL[ci]}_${TI[ti]}`, CO[co]); if (e.code === 'KeyJ') combat.press(); if (e.code.startsWith('Shift')) combat.dash(Math.sin(hero.yaw), Math.cos(hero.yaw)); if (e.code === 'KeyB') E.startBoss(BO[bi++ % 3], hero.pos.x, Y, hero.pos.z - 7); if (e.code === 'KeyN') E.spawn(EN[ei++ % 10], hero.pos.x + 5, hero.pos.z); });
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyJ') combat.release(); }); addEventListener('pointerdown', () => combat.press()); addEventListener('pointerup', () => combat.release());

/** A clumsy player: walks up, swings, steps out of warnings some of the time. skill 0..1 */
function bot(skill = 0.6, range = 1.7) {
  let dodge = 0, dir: [number, number] = [0, 0], down = false; think = dt => {
    const p = hero.pos, b = E.boss, n = E.nearest(p.x, p.z, 40), marks = (E.fx as unknown as { marks: { t: number; d: number; m: THREE.Mesh; x: number; z: number }[] }).marks; dodge -= dt; cooldown -= dt; let danger = false; for (const m of marks) if (m.d - m.t < 0.32 && m.d - m.t > 0) { const at = m.m.geometry.getAttribute('position'); for (let i = 0; i < at.count; i += 4) if (Math.hypot(at.getX(i) + 0.5 - p.x, at.getZ(i) - 0.5 - p.z) < 0.8) { danger = true; break; } }
    if (danger && cooldown <= 0) { cooldown = 0.5; if (Math.random() < skill) { const a = Math.random() * 6.28, h = b || n; const q = h ? Math.atan2(p.x - h.x, p.z - h.z) + (Math.random() - 0.5) * 2 : a; dir = [Math.sin(q), Math.cos(q)]; dodge = 0.35; combat.dash(dir[0], dir[1]); } }
    if (dodge > 0) { wish = dir; if (down) { combat.release(); down = false; } return; } if (!n) { wish = [0, 0]; return; } const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); wish = d > range ? [dx / d, dz / d] : [0, 0]; if (d < range + 1) { if (!down) { combat.press(); down = true; } hero.yaw = Math.atan2(dx, dz); } else if (down) { combat.release(); down = false; }
  };
}
const C = {
  g, E, combat, hero, world, log, events, wield, bot, view, scene, THREE, Y, flatten, stop: () => { think = null; wish = [0, 0]; combat.release(); }, auto: (v: boolean) => { auto = v; }, god: (v: boolean) => { god = v; }, wish: (x: number, z: number) => { wish = [x, z]; }, night: (v: number) => { g.night = v; uniforms.uNight.value = v; sun.intensity = 3 - 2.4 * v; sky.intensity = 1.6 - 0.9 * v; sun.color.set(v ? '#8aa6ff' : '#fff1d6'); sky.color.set(v ? '#4a5fae' : '#cfe4ff'); },
  zoom: (z: number) => { zoom = z; (view as unknown as { zoom: number }).zoom = z; view.resize(); void zoom; }, home: () => { hero.pos.set(SX, Y, SZ); hero.visY = Y; focus.copy(hero.pos); }, taken: () => taken, bossTime: () => bossTime, reset: () => { taken = 0; bossTime = 0; events.length = 0; for (const k in log) delete log[k]; }, arrows: (n: number) => { arrows = n; }, jump: () => { jump = true; }, stopLeft: () => stop,
  run(secs: number, render = true) { auto = false; const n = Math.round(secs * 60); for (let i = 0; i < n; i++) step(1 / 60); if (render) { for (let i = 0; i < 30; i++) focus.lerp(hero.root.position, 0.3); draw(); } return `${bossBar} foes ${E.count} hp ${g.hp}`; },
  /** Film strip: n frames, `every` seconds apart, cropped around the hero, laid over the page. */
  strip(n: number, every: number, cols = 6, crop = 300, off = [0, 0]) {
    let o = document.getElementById('strip') as HTMLCanvasElement | null; if (!o) { o = document.createElement('canvas'); o.id = 'strip'; o.style.cssText = 'position:fixed;left:0;top:0;z-index:5;image-rendering:pixelated'; document.body.append(o); } const cell = Math.floor(innerWidth / cols), src = view.renderer.domElement, k = src.width / innerWidth; o.width = innerWidth; o.height = cell * Math.ceil(n / cols); const x = o.getContext('2d')!; auto = false;
    for (let i = 0; i < n; i++) { this.run(every, true); x.drawImage(src, (innerWidth / 2 - crop / 2 + off[0]) * k, (innerHeight / 2 - crop / 2 + off[1]) * k, crop * k, crop * k, (i % cols) * cell, Math.floor(i / cols) * cell, cell - 2, cell - 2); } return `${bossBar} foes ${E.count}`;
  }, row: 0, async rows(list: [string, () => void, number, number][], cols = 6, crop = 390) { let k = document.getElementById('keep') as HTMLCanvasElement | null; k?.remove(); k = document.createElement('canvas'); k.id = 'keep'; k.width = innerWidth; k.height = innerHeight; k.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; const x = k.getContext('2d')!; let y = 0; for (const [, f, n, every] of list) { f(); this.strip(n, every, cols, crop); const s = document.getElementById('strip') as HTMLCanvasElement; x.drawImage(s, 0, y); y += s.height; } document.body.append(k); }, unstrip() { document.getElementById('strip')?.remove(); },
  /** Every weapon side by side. */ sheet(ids: string[], per = 6, gap = 1.7) { const G = new THREE.Group(); ids.forEach((id, i) => { const m = weaponClass(id) ? heldModel({ id: id as ItemId, n: 1, core: null }).clone() : itemMesh(id as ItemId); const s = weaponClass(id) ? 1.5 : 2.2; m.scale.multiplyScalar(s); const r = Math.floor(i / per), c = i % per, a = view.yaw; const u = (c - (per - 1) / 2) * gap, v = (r - 1.5) * gap * 1.35; m.position.set(SX + Math.cos(a) * u + Math.sin(a) * v, Y + 0.6, SZ - Math.sin(a) * u + Math.cos(a) * v); m.rotation.set(weaponClass(id) ? -0.35 : 0, a + (weaponClass(id) ? Math.PI : 0), weaponClass(id) === 'bow' || weaponClass(id) === 'axe' || weaponClass(id) === 'pick' ? 1.35 : 0, 'YXZ'); G.add(m); }); scene.add(G); return () => scene.remove(G); },
};
Object.assign(window, { C });
