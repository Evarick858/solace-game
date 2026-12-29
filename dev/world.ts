// World viewer. In the console: dev.see('village', 0, { zoom: .5, roof: 3, night: 1, yaw: 1 }) or dev.look(x, z, {...}).
import * as THREE from 'three';
import { CS, H, World } from '../src/world';
import { meshChunk, meshProps, meshWater } from '../src/mesh';
import { PixelView, uniforms, waterMaterial, worldMaterial } from '../src/pixel';
import { Hero } from '../src/actors';

const seed = Number(new URLSearchParams(location.search).get('seed')) || 2607, world = new World(seed), scene = new THREE.Scene(), view = new PixelView(document.getElementById('game') as HTMLCanvasElement), hero = new Hero();
scene.background = new THREE.Color('#05040b'); const sun = new THREE.DirectionalLight('#fff1d6', 3), sky = new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.7), land = worldMaterial(true), prop = worldMaterial(false), water = waterMaterial();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target, sky, hero.root);
const shown = new Map<string, THREE.Object3D>(), at = new THREE.Vector3();
interface Look { zoom?: number; /** cut everything this far above the floor */ roof?: number; night?: number; yaw?: number; y?: number; r?: number }
function look(x: number, z: number, o: Look = {}) {
  const y = o.y ?? world.floorAt(x, H - 1, z), cx = Math.floor(x / CS), cz = Math.floor(z / CS), R = o.r ?? 3, night = o.night ?? 0; at.set(x, y, z);
  for (const [k, g] of shown) { const [a, b] = k.split(',').map(Number); if (Math.max(Math.abs(a - cx), Math.abs(b - cz)) > R) { g.traverse(m => (m as THREE.Mesh).geometry?.dispose()); scene.remove(g); shown.delete(k); } }
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const k = cx + i + ',' + (cz + j); if (shown.has(k)) continue; const c = world.chunk(cx + i, cz + j), g = new THREE.Group(), w = meshWater(world, c);
    for (const m of [new THREE.Mesh(meshChunk(world, c), land), new THREE.Mesh(meshProps(c.props), prop)]) { m.castShadow = m.receiveShadow = true; g.add(m); } if (w) g.add(new THREE.Mesh(w, water)); shown.set(k, g); scene.add(g);
  }
  hero.pos.set(x, y, z); hero.visY = y; hero.animate(0.016, 0); uniforms.uPlayer.value.copy(hero.pos); uniforms.uNight.value = night; sun.intensity = night ? 0.5 : 3; sky.intensity = night ? 0.9 : 1.75; uniforms.uCut.value = 0;
  uniforms.uRoof.value = o.roof === undefined ? 999 : y + o.roof; uniforms.uRoofR.value = 999; sun.target.position.copy(at); sun.position.copy(at).add(new THREE.Vector3(38, 62, 28)); view.yaw = view.yawTo = Math.PI / 4 + (o.yaw ?? 0) * Math.PI / 2;
  view.camera.zoom = o.zoom ?? 1; view.camera.updateProjectionMatrix(); document.getElementById('l')!.textContent = `${Math.round(x)}, ${y}, ${Math.round(z)} ${world.biome(Math.floor(x), Math.floor(z))} ${view.renderer.info.render.triangles} tris`;
}
function see(kind: string, n = 0, o: Look = {}) { const [sx, , sz] = world.findSpawn(), s = world.structures(sx, sz, 450).filter(q => q.kind === kind)[n]; look(s.x, s.z, { y: s.y, zoom: 0.5, ...o }); return { ...s, spots: s.spots.length }; }
Object.assign(window, { dev: { world, look, see, view, uniforms } });
const sp = world.findSpawn(); look(sp[0], sp[2], { zoom: 0.4 });
let t = 0; (function frame() { t += 0.016; uniforms.uTime.value = t; view.aim(new THREE.Vector3(at.x, at.y + 0.7, at.z), 0.016); view.render(scene); requestAnimationFrame(frame); })();
// others edit files all the time: do not reload the viewer under your nose, press F5 instead
import.meta.hot?.on('vite:beforeFullReload', p => { p.path = '/none.html'; });
