// Contact sheets of people, and the character editor on its own. Console: dev.sheet([look...], cols, yaw), dev.folk('cast' | 'folk'), dev.edit()
import * as THREE from 'three';
import { Hero } from '../src/actors';
import { DEFAULT_LOOK } from '../src/figure';
import * as looks from '../src/looks';
import { PixelView, uniforms } from '../src/pixel';
import { CAST, Folk, folkLook } from '../src/npcs';
import type { Look } from '../src/api';

const scene = new THREE.Scene(), view = new PixelView(document.getElementById('game') as HTMLCanvasElement), sun = new THREE.DirectionalLight('#fff1d6', 2.9), sky = new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.75);
sun.position.set(20, 40, 25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03;
const ground = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60), new THREE.MeshLambertMaterial({ color: '#6aa045' })); ground.position.y = -0.5; ground.receiveShadow = true; scene.add(sun, sky, ground);
let heroes: Hero[] = [], folk: Folk[] = [], t = 0; const at = new THREE.Vector3(0, 0.6, 0);
function clear() { for (const h of [...heroes, ...folk]) scene.remove(h.root); heroes = []; folk = []; }
const spot = (i: number, n: number, cols: number, gap: number) => { const s = Math.sin(view.yawTo), c = Math.cos(view.yawTo), x = ((i % cols) - (cols - 1) / 2) * gap, z = (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * gap * 1.45; return [x * c + z * s, -x * s + z * c]; };
function run(secs: number) { for (let i = 0; i < secs * 30; i++) { t += 1 / 30; for (const h of heroes) h.animate(1 / 30, t); for (const f of folk) f.pose(1 / 30, { pose: 'idle', speed: 0, phase: 0, t, headYaw: 0, wave: 0, ...(f as unknown as { m?: object }).m }); } uniforms.uTime.value = t; view.aim(at, 1); view.aim(at, 1); view.render(scene); }
const dev = {
  scene, view, looks, DEFAULT_LOOK, run, get heroes() { return heroes; },
  zoom(z: number) { view.zoom = z; view.resize(); },
  /** yaw = facing relative to the camera (0 = towards it) */
  sheet(list: Partial<Look>[], cols = 6, yaw: number | number[] = 0.35, each?: (h: Hero, i: number) => void, gap = 1.35) { clear(); list.forEach((l, i) => { const h = new Hero({ ...DEFAULT_LOOK, ...l }, false), [x, z] = spot(i, list.length, cols, gap); h.pos.set(x, 0, z); h.yaw = view.yawTo + (Array.isArray(yaw) ? yaw[i % yaw.length] : yaw); h.body.rotation.y = h.yaw; heroes.push(h); scene.add(h.root); each?.(h, i); }); run(0.4); },
  folk(kind: 'cast' | 'folk' | 'poses', from = 0, cols = 6, yaw = 0.35) { clear(); const P = ['idle', 'walk', 'talk', 'wave', 'sit', 'hammer', 'stir', 'read', 'fish', 'sweep', 'sleep', 'stand'], list = kind === 'folk' ? Array.from({ length: 18 }, (_, i) => folkLook(from + i)) : kind === 'cast' ? CAST.map(p => p.look) : P.map((_, i) => CAST[i % 9].look); list.forEach((l, i) => { const f = new Folk(l), [x, z] = spot(i, list.length, cols, 1.35); f.root.position.set(x, 0, z); f.root.rotation.y = view.yawTo + yaw; if (kind === 'poses') Object.assign(f, { m: { pose: P[i], speed: P[i] === 'walk' ? 1.6 : 0, phase: 1.2, wave: P[i] === 'wave' ? 9 : 0 } }); folk.push(f); scene.add(f.root); }); run(1.5); },
  async edit(look: Look = DEFAULT_LOOK) { const r = await looks.openEditor(look); (window as unknown as { result: unknown }).result = r; return r; },
}; Object.assign(window, { dev }); dev.sheet([{}, {}, {}, {}], 4, [0.35, 1.9, 3.5, 5]);
if (location.hash === '#edit') void dev.edit();
