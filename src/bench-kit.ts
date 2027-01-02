// Shared by the crafting stations (benches.ts): little films, tools, planks, the open bag, and a model for every thing that can lie on a table.
import * as THREE from 'three';
import { actorMat, boxGeo, itemMat, type Box } from './actors';
import { isExtreme, themeOf, weaponClass } from './arms';
import { iconBitmap } from './icons';
import { ITEMS } from './items';
import { propGeometry } from './mesh';
import { itemMesh, weaponBoxes } from './weapon-models';
import type { ItemId, Recipe } from './api';
import { plan, shaped, type Key } from './bench-recipes';

export type N = number; export const V3 = THREE.Vector3, clamp = (v: N, a: N, b: N) => Math.max(a, Math.min(b, v)), mix = (a: N, b: N, t: N) => a + (b - a) * t, rnd = (a: N, b: N) => a + Math.random() * (b - a), one = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
export const soft = (t: N) => t * t * (3 - 2 * t), out = (t: N) => 1 - (1 - t) ** 3, hit = (t: N) => t * t * t, over = (t: N) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
export const mesh = (b: Box[], mat: THREE.Material = itemMat) => { const m = new THREE.Mesh(boxGeo(b), mat); m.castShadow = m.receiveShadow = true; return m; };
export const tone = (c: string, k: N) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
/** numbers that look thrown but are always the same */ export const dice = (seed: N) => { let i = 0; return () => { const s = Math.sin(seed * 91.7 + ++i * 12.9898) * 43758.5453; return s - Math.floor(s); }; };

/** Little films: each runs for some seconds and is then done. They can be waited for; when the table is left, they all stop. */
export class Reel {
  private l: { t: N; d: N; f: (k: N) => void; done: () => void; no: (e: Error) => void }[] = [];
  run(d: N, f: (k: N) => void): Promise<void> { return new Promise((done, no) => { this.l.push({ t: 0, d: Math.max(0.01, d), f, done, no }); f(0); }); }
  wait(d: N) { return this.run(d, () => {}); }
  step(dt: N) { for (const q of [...this.l]) { q.t += dt; q.f(Math.min(1, q.t / q.d)); if (q.t >= q.d) { const i = this.l.indexOf(q); if (i >= 0) this.l.splice(i, 1); q.done(); } } }
  /** everything under way ends here; whoever waited hears 'left' */ cut() { const l = this.l; this.l = []; for (const q of l) q.no(new Error('left')); }
}
/** for films nobody waits for: leaving in the middle of one is no mistake */ export const loose = (p: Promise<unknown>) => { p.catch(e => { if (e?.message !== 'left') console.error(e); }); };

/* ---------- tools. The grip is at the origin, the head lies along -z ---------- */
export const MALLET: Box[] = [[-0.2, -0.2, -3.3, 0.4, 0.4, 4.1, '#8a5f43'], [-0.24, -0.24, -0.2, 0.48, 0.48, 0.9, '#5b3a2c'], [-1.05, -0.62, -4.3, 2.1, 1.24, 1.3, '#c98f5f'], [-1.12, -0.66, -4.34, 0.3, 1.32, 1.38, '#e0ac74'], [0.82, -0.66, -4.34, 0.3, 1.32, 1.38, '#9c6545'], [-0.4, -0.7, -4.36, 0.8, 1.4, 1.42, '#7d4f34']];
export const ROCK: Box[] = [[-0.18, -0.18, -3.3, 0.36, 0.36, 4.0, '#7a5136'], [-0.16, 0.14, -2.2, 0.2, 0.1, 1.4, '#96684a'], [-1.0, -0.6, -4.3, 1.9, 1.1, 1.4, '#8593b4'], [-0.75, 0.42, -4.1, 1.4, 0.28, 1.0, '#b4c0d6'], [-1.15, -0.4, -4.0, 0.3, 0.7, 0.8, '#64739a'], [-0.35, -0.66, -3.75, 0.7, 1.4, 0.26, '#c9a35a'], [-0.35, -0.66, -3.35, 0.7, 1.1, 0.26, '#a8823f']];
export const HAMMER: Box[] = [[-0.19, -0.19, -3.4, 0.38, 0.38, 4.2, '#744b3c'], [-0.24, -0.24, -0.3, 0.48, 0.48, 1.1, '#3f2f33'], [-0.95, -0.55, -4.2, 1.6, 1.1, 1.05, '#7f8aa0'], [-1.2, -0.48, -4.13, 0.3, 0.96, 0.9, '#c3ccda'], [0.6, -0.4, -4.0, 0.55, 0.8, 0.66, '#566083'], [-0.3, -0.6, -4.24, 0.55, 1.2, 1.13, '#3c394e']];
export const SAW: Box[] = [[-0.35, -0.3, -0.5, 0.7, 0.6, 1.9, '#8a5a3c'], [-0.3, 0.28, -0.3, 0.6, 0.1, 1.5, '#c98f5f'], [-0.1, -0.55, -4.9, 0.14, 1.0, 4.6, '#c3ccda'], [-0.13, 0.38, -4.9, 0.2, 0.16, 4.6, '#7f8aa0'], ...Array.from({ length: 11 }, (_, k): Box => [-0.1, -0.72, -4.85 + k * 0.42, 0.14, 0.2, 0.2, '#eaf0f8'])];
export const KNIFE: Box[] = [[-0.28, -0.25, -0.4, 0.56, 0.5, 1.9, '#6b4631'], [-0.32, -0.29, -0.1, 0.64, 0.58, 0.2, '#c9a35a'], [-0.32, -0.29, 0.9, 0.64, 0.58, 0.2, '#c9a35a'], [-0.09, -0.4, -3.2, 0.18, 0.75, 2.9, '#8593b4'], [-0.07, -0.55, -3.0, 0.14, 0.2, 2.5, '#dbe4f2'], [-0.08, -0.3, -3.6, 0.16, 0.45, 0.5, '#b4c0d6']];
export const PLANE: Box[] = [[-0.55, -0.3, -1.9, 1.1, 0.7, 2.9, '#b67a56'], [-0.5, 0.38, -1.85, 1, 0.08, 2.8, '#e0ac74'], [-0.3, 0.3, -1.5, 0.6, 0.8, 0.6, '#7d4f34'], [-0.35, 0.1, -0.7, 0.7, 0.8, 0.25, '#c3ccda'], [-0.25, 0.3, 0.1, 0.5, 0.9, 0.7, '#7d4f34']];
export const TONGS: Box[] = [[-0.3, -0.14, -3.9, 0.2, 0.28, 3.3, '#566083'], [0.1, -0.14, -3.9, 0.2, 0.28, 3.3, '#7f8aa0'], [-0.55, -0.16, -4.7, 0.25, 0.32, 1, '#3c394e'], [0.3, -0.16, -4.7, 0.25, 0.32, 1, '#3c394e'], [-0.22, -0.2, -0.8, 0.44, 0.4, 0.4, '#c98a2e'], [-0.4, -0.15, -0.5, 0.24, 0.3, 1.6, '#3c394e'], [0.16, -0.15, -0.5, 0.24, 0.3, 1.6, '#3c394e']];
export const SPOON: Box[] = [[-0.2, -0.2, -3.2, 0.4, 0.4, 6.4, '#a5744c'], [-0.24, -0.24, 2.6, 0.48, 0.48, 0.7, '#6b4631'], [-0.8, -0.3, -4.7, 1.6, 0.5, 1.7, '#8a5f43'], [-0.6, 0.1, -4.5, 1.2, 0.14, 1.3, '#5b3a2c']];
/** one half of a pair of shears */ export const BLADE: Box[] = [[-0.16, -0.1, -3.4, 0.32, 0.2, 3.2, '#c3ccda'], [-0.14, -0.06, -3.9, 0.2, 0.14, 0.6, '#eaf0f8'], [-0.5, -0.14, 0.1, 1, 0.28, 0.3, '#3f7f7a'], [-0.5, -0.14, 0.1, 0.28, 0.28, 1.4, '#3f7f7a'], [0.22, -0.14, 0.1, 0.28, 0.28, 1.4, '#2f5f5a'], [-0.5, -0.14, 1.25, 1, 0.28, 0.3, '#2f5f5a']];

export const WOODS = ['#a8714c', '#b67a56', '#9c6545', '#b17650', '#a06a48'];
export function planks(x0: N, x1: N, z0: N, z1: N, w: N, seed: N, cols = WOODS, y = 0): Box[] {
  const l: Box[] = [], r = dice(seed);
  for (let z = z0; z < z1 - 0.01; z += w) for (let x = x0 - r() * 5; x < x1; ) { const d = 7 + r() * 8, c = cols[Math.floor(r() * cols.length)], a = Math.max(x, x0), b = Math.min(x + d, x1), h = r() * 0.07; x += d; if (b - a < 0.3) continue;
    l.push([a + 0.03, y - 1, z + 0.03, b - a - 0.06, 1 - h, w - 0.06, c]); for (let k = 0; k < 3; k++) { const gx = a + r() * (b - a) * 0.7, gw = 1 + r() * 2.6; if (gx + gw < b - 0.2) l.push([gx, y - h - 0.02, z + 0.25 + r() * (w - 0.6), gw, 0.03, 0.09, tone(c, 0.82)]); }
    if (r() > 0.55) { const kx = a + 1 + r() * Math.max(0.1, b - a - 2), kz = z + w * 0.35; l.push([kx, y - h - 0.02, kz, 0.5, 0.035, 0.36, tone(c, 0.72)], [kx + 0.13, y - h - 0.02, kz + 0.1, 0.22, 0.045, 0.16, tone(c, 0.55)]); } for (const nx of [a + 0.22, b - 0.38]) l.push([nx, y - h - 0.02, z + 0.25, 0.16, 0.05, 0.16, '#5d5870'], [nx, y - h - 0.02, z + w - 0.42, 0.16, 0.05, 0.16, '#5d5870']); }
  return l;
}

/* ---------- the open bag ---------- */
export const TRAY = { x: -11.95, z: -0.1, w: 2.5, d: 2.6, cols: 3, rows: 4 }, CELLS = TRAY.cols * TRAY.rows;
export const cellAt = (i: N): [N, N] => [TRAY.x + ((i % TRAY.cols) - (TRAY.cols - 1) / 2) * TRAY.w, TRAY.z + (Math.floor(i / TRAY.cols) - (TRAY.rows - 1) / 2) * TRAY.d];
export function bag(): Box[] {
  const { w, d, cols, rows } = TRAY, W = w * cols, D = d * rows, x = TRAY.x - W / 2, z = TRAY.z - D / 2, rim = '#7d4f34', lit = '#a06a46', l: Box[] = [[x - 0.8, 0, z - 0.8, W + 1.6, 0.35, D + 1.6, '#5b3a2c'], [x - 0.5, 0.3, z - 0.5, W + 1, 0.3, D + 1, '#6b4631'], [x, 0.3, z, W, 0.35, D, '#3a2f45']];
  for (let k = 0; k <= cols; k++) { const e = k % cols === 0; l.push([x + k * w - 0.13, 0.3, z - 0.13, 0.26, e ? 1.05 : 0.7, D + 0.26, e ? '#6b4631' : rim], [x + k * w - 0.13, e ? 1.34 : 0.99, z - 0.13, 0.26, 0.07, D + 0.26, lit]); } for (let k = 0; k <= rows; k++) { const e = k % rows === 0; l.push([x, 0.3, z + k * d - 0.13, W, e ? 1.05 : 0.7, 0.26, e ? '#6b4631' : rim], [x, e ? 1.34 : 0.99, z + k * d - 0.13, W, 0.07, 0.26, lit]); }
  for (let k = 0; k < 17; k++) { const t = k / 16; l.push([x + W + 0.58, 0.34, z - 0.4 + t * (D + 0.5), 0.1, 0.04, 0.32, '#e0b98a']); } for (const s of [1.1, W - 2.1]) l.push([x + s, 0.3, z + D + 0.4, 1, 0.3, 1.6, '#8a5a3c'], [x + s - 0.15, 0.55, z + D + 0.9, 1.3, 0.14, 0.8, '#c98a2e'], [x + s + 0.15, 0.6, z + D + 1.05, 0.7, 0.14, 0.45, '#5b3a2c'], [x + s, 0.3, z - 1.6, 1, 0.25, 1.2, '#8a5a3c']); return l;
}
/** a thick book that lies shut; the cover is its own piece and can turn */
export function bookProp(): { root: THREE.Group; cover: THREE.Group } {
  const root = new THREE.Group(), cover = new THREE.Group(), b: Box[] = [[-1.7, 0, -2.2, 3.4, 0.16, 4.4, '#7a3040'], [-1.55, 0.14, -2.05, 3.15, 0.55, 4.1, '#f0e2c0'], [-1.5, 0.3, 2.03, 3.05, 0.04, 0.04, '#c9b48a'], [1.58, 0.2, -2, 0.04, 0.4, 4, '#d8c49a'], [-1.78, 0, -2.2, 0.22, 0.85, 4.4, '#5e2432'], [-0.9, 0.68, -1.6, 1.9, 0.03, 0.1, '#a48a6a'], [-0.9, 0.68, -1.1, 1.5, 0.03, 0.1, '#a48a6a'], [-0.9, 0.68, -0.6, 1.8, 0.03, 0.1, '#a48a6a']];
  root.add(mesh(b)); const c: Box[] = [[0, 0, -2.2, 3.4, 0.16, 4.4, '#8a3a4a'], [0.25, 0.14, -1.95, 2.9, 0.05, 3.9, '#9c4656'], [0.1, 0.1, -2.15, 0.6, 0.1, 0.6, '#c98a2e'], [2.75, 0.1, -2.15, 0.6, 0.1, 0.6, '#c98a2e'], [0.1, 0.1, 1.55, 0.6, 0.1, 0.6, '#c98a2e'], [2.75, 0.1, 1.55, 0.6, 0.1, 0.6, '#c98a2e'], [1.25, 0.18, -0.6, 0.95, 0.08, 0.95, '#ffce5c'], [1.45, 0.25, -0.4, 0.55, 0.06, 0.55, '*#fff2c0'], [1.6, 0.18, -1.1, 0.24, 0.06, 0.4, '#ffce5c'], [1.6, 0.18, 0.45, 0.24, 0.06, 0.4, '#ffce5c'], [0.75, 0.18, -0.25, 0.4, 0.06, 0.24, '#ffce5c'], [2.3, 0.18, -0.25, 0.4, 0.06, 0.24, '#ffce5c'], [2.5, -0.06, -0.2, 1.05, 0.28, 0.5, '#c98a2e']]; cover.add(mesh(c)); cover.position.set(-1.7, 0.7, 0); root.add(cover); return { root, cover };
}

/* ---------- things ---------- */
const flat = new Map<string, THREE.BufferGeometry>(), MARVEL = 'solace:none'; let unknown = '';
const sig = (g: THREE.BufferGeometry) => { const p = g.attributes.position.array; return p.length + ':' + p[0] + ':' + p[7] + ':' + p[p.length - 2]; };
/** A thing the size of a fist, lying ready. What has no small model of its own borrows the big one, or its picture cut out of wood. */
export function thing(id: ItemId, mat?: THREE.Material): THREE.Mesh {
  unknown ||= sig((itemMesh(MARVEL as ItemId) as THREE.Mesh).geometry); const m = itemMesh(id) as THREE.Mesh; if (sig(m.geometry) === unknown) {
    let g = flat.get(id); const prop = ITEMS[id]?.prop; if (!g) { if (prop) { g = propGeometry(prop as never).clone(); g.computeBoundingBox(); const b = g.boundingBox!, s = 0.5 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, (b.max.y - b.min.y) * 0.8); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(s, s, s); } else g = boxGeo(cutOut(id)); flat.set(id, g); }
    m.geometry = g; if (prop) m.material = actorMat;
  } if (mat) m.material = mat; m.receiveShadow = true; return m;
}
/** the picture of an item, standing up a little from the table */
function cutOut(id: string): Box[] { const cv = iconBitmap(id), S = cv.width, d = cv.getContext('2d')!.getImageData(0, 0, S, S).data, l: Box[] = [], p = 0.46 / S, hex = (i: N) => '#' + [0, 1, 2].map(k => d[i * 4 + k].toString(16).padStart(2, '0')).join(''); for (let y = 0; y < S; y++) for (let x = 0; x < S; ) { const i = y * S + x; if (d[i * 4 + 3] < 128) { x++; continue; } const c = hex(i); let n = 1; while (x + n < S && d[(i + n) * 4 + 3] > 127 && hex(i + n) === c) n++; l.push([(x - S / 2) * p, 0, (y - S / 2) * p, n * p, 0.09, p, c]); x += n; } return l; }
const shade = new Map<string, THREE.Color>();
/** the middle colour of an item's picture */
export function colourOf(id: string): THREE.Color { let c = shade.get(id); if (c) return c; const cv = iconBitmap(id), S = cv.width, d = cv.getContext('2d')!.getImageData(0, 0, S, S).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < S * S; i++) { if (d[i * 4 + 3] < 128) continue; const v = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), w = v < 70 ? 0.1 : 1; for (let k = 0; k < 3; k++) s[k] += d[i * 4 + k] * w; n += w; } c = new THREE.Color().setRGB(s[0] / n / 255, s[1] / n / 255, s[2] / n / 255, THREE.SRGBColorSpace); shade.set(id, c); return c; }
/** three colours for chips and dust */ export const crumbs = (id: string) => { const c = colourOf(id); return [1.3, 1, 0.7].map(k => '#' + c.clone().multiplyScalar(k).getHexString()); };

const LENGTH: Record<string, N> = { pick: 7, axe: 7.2, sword: 7.6, spear: 9, dagger: 5.4, bow: 7.4, hoe: 7.4, sickle: 6.4 };
/** A tool as boxes lying on the table, head away from us, split into what each place turns into. Without a recipe everything is in T. */
export function laidOut(item: string, r: Recipe | null): Partial<Record<Key, Box[]>> {
  const cls = weaponClass(item); if (!cls) return {}; const grip = themeOf(item).grip as readonly string[], up = cls === 'pick' || cls === 'axe' || cls === 'bow' || cls === 'hoe', src = weaponBoxes(item), lo = Math.min(...src.map(b => b[2])), hi = Math.max(...src.map(b => b[2] + b[5])), S = Math.min(LENGTH[cls] / (hi - lo), 8), mid = (lo + hi) / 2;
  const at = r ? plan(r).at : {}, woody = (k: Key) => at[k] === 'wood', parts: Partial<Record<Key, Box[]>> = {}, put = (k: Key, b: Box) => (parts[k] ??= []).push(b);
  for (const [x, y, z, w, h, d, c] of src) {
    const b: Box = up ? [y * S, x * S, (mid - z - d) * S, h * S, w * S, d * S, c] : [x * S, y * S, (mid - z - d) * S, w * S, h * S, d * S, c], u = b[0] + b[3] / 2, v = b[2] + b[5] / 2; if (!r || !shaped(r)) { put(grip.includes(c.replace('*', '')) ? 'B' : 'T', b); continue; }
    if (cls === 'bow') { put(u > 0.3 && b[3] < 0.5 && b[5] > 1.5 ? 'R' : Math.abs(v) < 1 ? 'L' : v < 0 ? 'T' : 'B', b); continue; }
    if (grip.includes(c)) { const cut = woody('M') ? 0.9 : -99; if (b[2] < cut && b[2] + b[5] > cut) { put('M', [b[0], b[1], b[2], b[3], b[4], cut - b[2], c]); put('B', [b[0], b[1], cut, b[3], b[4], b[2] + b[5] - cut, c]); } else put(v < cut ? 'M' : 'B', b); }
    else if (at.L && u < -0.75) put('L', b); else if (at.R && u > 0.75) put('R', b); else if (at.T && (woody('M') || v < -0.6)) put(v > 2.2 ? 'B' : 'T', b); else put(v > 2.2 ? 'B' : 'M', b);
  } return parts;
}
/** The finished thing, big, for everybody to see. */
export function whole(id: ItemId, mat?: THREE.Material): THREE.Group { const g = new THREE.Group(), w = weaponClass(id); if (w) { const m = mesh(Object.values(laidOut(id, null)).flat(), mat ?? itemMat); g.add(m); return g; } const m = thing(id, mat), b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute), s = 4.6 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z, (b.max.y - b.min.y) * 0.85); m.scale.setScalar(s); m.position.y = -b.min.y * s; g.add(m); return g; }
export { isExtreme };

const METAL: Record<string, [string, string, string]> = { copper: ['#ffb27a', '#e8794a', '#a8583a'], stone: ['#b4c0d6', '#8593b4', '#64739a'], iron: ['#eaf0f8', '#c3ccda', '#7f8aa0'] };
/** what a raw piece looks like once it has been worked; null: it stays as it is */
export function blank(id: ItemId): Box[] | null {
  if (id === 'wood' || id === 'elder_wood') { const d = id === 'wood' ? 1 : 0.72; return ([[-0.36, 0, -1.45, 0.72, 0.55, 2.9, '#c98f5f'], [-0.26, 0.53, -1.4, 0.5, 0.08, 2.8, '#e0ac74'], [-0.1, 0.58, -1.1, 0.09, 0.05, 1.5, '#a8714c'], [0.08, 0.58, -0.3, 0.07, 0.05, 1.3, '#a8714c'], [-0.3, 0.04, -1.5, 0.6, 0.46, 0.08, '#f0c894'], [-0.3, 0.04, 1.42, 0.6, 0.46, 0.08, '#f0c894']] as Box[]).map(q => [...q.slice(0, 6), tone(q[6], d)] as unknown as Box); }
  if (id === 'plank') return [[-0.95, 0, -1.45, 0.92, 0.36, 2.9, '#c98f5f'], [0.02, 0, -1.45, 0.92, 0.36, 2.9, '#d6a26c'], [-0.8, 0.34, -1.1, 0.1, 0.05, 1.6, '#a8714c'], [0.5, 0.34, -0.7, 0.1, 0.05, 1.8, '#a8714c'], [-0.6, 0.34, -1.3, 0.2, 0.07, 0.2, '#5d5870'], [0.3, 0.34, 1.05, 0.2, 0.07, 0.2, '#5d5870']];
  const q = METAL[id]; if (!q) return null; const [a, b, c] = q; return [[-1.05, 0, -0.85, 2.1, 0.34, 1.7, b], [-0.85, 0, -1.05, 1.7, 0.34, 2.1, b], [-0.85, 0.32, -0.85, 1.7, 0.1, 1.5, a], [-1.0, 0.02, 0.72, 2, 0.34, 0.14, c], [-0.4, 0.4, -0.5, 0.5, 0.05, 0.4, b], [0.25, 0.4, 0.05, 0.42, 0.05, 0.35, b]];
}
/** how a material is worked */
export const workOf = (id: ItemId): 'cut' | 'shave' | 'beat' | 'snip' | 'pat' => (id === 'wood' || id === 'elder_wood' || id === 'bamboo' ? 'cut' : id === 'plank' ? 'shave' : /^(stone|copper|iron|stone_brick|bone|glass|crystal_shard|horn|diamond|obsidian|feather_stone)$/.test(id) ? 'beat' : /^(fiber|wool|hide|silk|wing|leaves|feather|spore|glowcap|resin|frostkale|sapling)$/.test(id) ? 'snip' : 'pat');
