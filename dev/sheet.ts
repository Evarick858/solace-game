// Every weapon in one look: icon, model from the side, model as the game sees it (same pixel size), effect colours.
// ?icons=1  icons only, large; ?only=sword,ashura  filters, ?big=1  doubles everything, ?core=ember  sets a stone.
import * as THREE from 'three';
import { icon } from '../src/icons';
import { EXTREME, themeOf, weaponClass } from '../src/arms';
import { PARTS, heldModel, itemMesh, weaponBoxes } from '../src/weapon-models';
import { boxGeo, itemMat } from '../src/actors';
import { TIER_KEY } from '../src/api';
import type { CoreId, ItemId } from '../src/api';

const Q = new URLSearchParams(location.search), only = Q.get('only')?.split(','), big = Q.get('big') ? 2 : 1, core = Q.get('core') as CoreId | null;
const all = [...['sword', 'dagger', 'axe', 'spear', 'bow', 'pick'].flatMap(c => TIER_KEY.filter(k => weaponClass(`${c}_${k}`)).map(k => `${c}_${k}`)), 'shadowbane', 'widow_cutlass', ...Object.keys(EXTREME), 'dragon_heart', 'drowned_pearl', 'warden_link', 'first_light', 'skyreach_shaft', 'skyreach_claw', 'ashura_link'];
const ren = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), scene = new THREE.Scene(); scene.background = new THREE.Color('#5c7a5a');
const sun = new THREE.DirectionalLight('#fff1d6', 3); sun.position.set(-3, 6, 3); scene.add(sun, new THREE.HemisphereLight('#cfe4ff', '#8f8a72', 1.6));
/** w x h low pixels, `per` pixels to one block */
function shot(o: THREE.Object3D, w: number, h: number, per: number, zoom: number, pitch: number, yaw: number, mid: THREE.Vector3) {
  const cam = new THREE.OrthographicCamera(-w / 2 / per, w / 2 / per, h / 2 / per, -h / 2 / per, 0.1, 50); cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(20).add(mid); cam.lookAt(mid);
  scene.add(o); ren.setPixelRatio(1); ren.setSize(w, h, false); ren.render(scene, cam); scene.remove(o); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(ren.domElement, 0, 0); cv.style.width = w * zoom + 'px'; cv.style.height = h * zoom + 'px'; return cv;
}
const root = document.getElementById('g')!; if (big > 1) root.style.gridTemplateColumns = '1fr 1fr';
if (Q.get('icons')) { root.style.gridTemplateColumns = 'repeat(8,1fr)'; for (const id of all) if (weaponClass(id) || itemIcon(id)) { const s = document.createElement('div'); s.className = 's'; s.style.padding = '6px'; s.append(icon(id, 10), icon(id, 2)); root.append(s); } }
function itemIcon(id: string) { return !(id in PARTS); }
for (const id of all) {
  if (Q.get('icons')) break; if (only && !only.some(q => id.includes(q))) continue;
  const cls = weaponClass(id), part = PARTS[id as keyof typeof PARTS], row = document.createElement('div'); row.className = 'r'; const name = document.createElement('b'); name.textContent = id.replace(/_/g, ' ') + (cls ? ` ${weaponBoxes(id).length}` : ''); row.append(name);
  const put = (e: HTMLElement, w: number) => { const s = document.createElement('div'); s.className = 's'; s.style.width = s.style.height = w + 'px'; s.append(e); row.append(s); }; if (!part) { put(icon(id, 2 * big), 40 * big); put(icon(id, 3 * big), 54 * big); }
  const src = part ? new THREE.Mesh(boxGeo(part), itemMat) : cls ? heldModel({ id: id as ItemId, n: 1, core }).clone() : itemMesh(id as ItemId), side = new THREE.Group(); side.add(src);
  const flip = cls === 'axe' || cls === 'pick' || cls === 'bow'; src.rotation.set(0, 0, flip ? Math.PI / 2 : 0); if (cls || part) side.rotation.y = -Math.PI / 2; const box = new THREE.Box3().setFromObject(side), mid = box.getCenter(new THREE.Vector3());
  if (flip) side.rotation.y = -Math.PI / 2; row.append(shot(side, 150, 66, Math.min(144 / (box.max.x - box.min.x), 62 / Math.max(0.1, box.max.z - box.min.z), cls || part ? 999 : 90), big, cls || part ? 1.5 : 0.6, cls || part ? 0 : 0.4, mid)); // laid flat, seen from above
  side.rotation.y = 0; src.rotation.set(cls ? -0.15 : 0, cls === 'bow' ? 0.4 : -2.2, flip && cls !== 'bow' ? 0.5 : 0, 'YXZ'); const b2 = new THREE.Box3().setFromObject(side); row.append(shot(side, 64, 66, 21, big, 0.82, Math.PI / 4, b2.getCenter(mid))); // 21 px per block: the game at its usual distance
  const fx = document.createElement('div'); fx.className = 'f'; if (cls) for (const c of themeOf(id).fx) { const i = document.createElement('i'); i.style.background = c; fx.append(i); } row.append(fx); root.append(row);
}
