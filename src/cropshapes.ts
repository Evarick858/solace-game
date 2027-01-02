// The looks of the crops of 6.13: plants in the bed and in the wild, icons, and what the hand holds. Driven by the tables in crops.ts.
import type { Pen } from './props';
import type { Box } from './actors';
import { CROPS, CropId, DISHES, DishId, Looks, NEW } from './crops';

type Kit = { K: (x: number, y: number, z: number, w: number, h: number, d: number, k: string, g?: number) => void; ray: (i: number, r: number) => [number, number]; v: number };
/** grown: 1 = half way, 2 = ripe. Wild ones stand in grass, garden ones on a little mound. */
export function drawCrop(p: Pen, id: CropId, grown: 1 | 2, wild: boolean, kit: Kit) {
  const q = NEW[id]!, { K, ray, v } = kit, r = grown === 2, [d, l] = q.l, g = q.glow ?? 1, t = r ? 1 : 0.62; p.sw = y => y * (q.shape === 'tall' || q.shape === 'grain' || q.shape === 'cane' ? 0.1 : 0.05);
  if (wild) { for (let i = 0; i < 5; i++) { const [x, z] = ray(i * 1.6 + v, 0.36); K(x, 0, z, 0.07, 0.16 + (i % 3) * 0.06, 0.07, i & 1 ? '#6fa850' : '#8fc062'); } } else { K(0, 0, 0, 0.84, 0.05, 0.84, '#8d5458'); K(0, 0.05, 0, 0.62, 0.04, 0.62, '#a9644f'); }
  const tuft = (n: number, h: number, sp: number, y = 0.1) => { for (let i = 0; i < n; i++) { const [x, z] = ray(i * 8 / n + v, sp), k = i & 1 ? d : l; K(x * 0.35, y, z * 0.35, 0.08, h * 0.6, 0.08, d); K(x * 0.8, y + h * 0.45, z * 0.8, 0.15, h * 0.4, 0.15, k); K(x * 1.2, y + h * 0.7, z * 1.2, 0.12, 0.07, 0.12, l); } };
  const ball = (x: number, y: number, z: number, s: number) => { K(x, y, z, s, s * 0.9, s, q.a, g); K(x - s * 0.14, y + s * 0.9, z - s * 0.1, s * 0.55, s * 0.12, s * 0.55, q.b, g); };
  switch (q.shape) {
    case 'root': if (r) { K(0, 0.06, 0, 0.3, 0.14, 0.3, q.a, g); K(0, 0.2, 0, 0.2, 0.05, 0.2, q.b, g); } tuft(r ? 6 : 4, r ? 0.5 : 0.28, 0.24, r ? 0.22 : 0.08); break;
    case 'bulb': if (r) for (const [x, z, s] of [[-0.18, 0.12, 0.26], [0.2, 0.16, 0.22], [0.03, -0.2, 0.24]]) ball(x, 0.06, z, s); tuft(r ? 7 : 4, r ? 0.46 : 0.26, 0.26); break;
    case 'tall': for (let i = 0; i < 3; i++) { const [x, z] = ray(i * 2.67 + v, 0.22), h = (r ? 1.25 : 0.7) + (i & 1) * 0.12; K(x, 0.04, z, 0.08, h, 0.08, d); for (let k = 1; k < 4; k++) { const s = k & 1 ? 1 : -1; K(x + s * 0.13, h * k * 0.25, z, 0.22, 0.05, 0.09, k & 1 ? l : d); K(x + s * 0.26, h * k * 0.25 - 0.06, z, 0.1, 0.05, 0.08, l); } if (r) { K(x + 0.08, h * 0.5, z + 0.06, 0.14, 0.3, 0.14, q.a); K(x + 0.08, h * 0.5 + 0.3, z + 0.06, 0.09, 0.06, 0.09, q.b); K(x + 0.08, h * 0.5 - 0.06, z + 0.06, 0.18, 0.13, 0.18, l); } K(x, h, z, 0.05, 0.14, 0.05, r ? '#e6cf86' : l); } break;
    case 'grain': for (let i = 0; i < 9; i++) { const [x, z] = ray(i * 0.9 + v, i ? 0.27 : 0), h = (r ? 0.62 : 0.4) + (i % 3) * 0.08; K(x, 0.04, z, 0.055, h, 0.055, r ? '#b8b25c' : i & 1 ? d : l); if (r) { K(x * 1.15, h, z * 1.15, 0.1, 0.15, 0.1, q.a); K(x * 1.4, h - 0.05, z * 1.4, 0.09, 0.12, 0.09, q.b); } } break;
    case 'cane': for (let i = 0; i < 5; i++) { const [x, z] = ray(i * 1.6 + v, 0.24), h = (r ? 1.35 : 0.65) + (i % 3) * 0.16; for (let y = 0.04, k = 0; y < h; y += 0.26, k++) { K(x, y, z, 0.11, 0.23, 0.11, k & 1 ? q.b : q.a); K(x, y + 0.23, z, 0.13, 0.03, 0.13, d); } const s = i & 1 ? 1 : -1; K(x + s * 0.12, h + 0.08, z, 0.24, 0.05, 0.07, l); K(x, h + 0.02, z + s * 0.1, 0.07, 0.24, 0.07, d); } break;
    case 'bush': { K(0, 0.04, 0, 0.1, 0.3 * t, 0.1, '#7a5a48'); K(0, 0.2 * t, 0, 0.62 * t, 0.34 * t, 0.5 * t, d); K(0, 0.28 * t, 0, 0.5 * t, 0.3 * t, 0.62 * t, d); K(0, 0.52 * t, 0, 0.44 * t, 0.24 * t, 0.44 * t, l); if (r) for (let i = 0; i < 7; i++) { const [x, z] = ray(i * 1.14 + v, 0.33), y = 0.22 + (i % 3) * 0.16, s = id === 'eggplant' ? 0.14 : id === 'coffee' ? 0.1 : id === 'cotton' ? 0.19 : 0.16; K(x, y, z, s, id === 'eggplant' ? 0.24 : s, s, i & 1 ? q.a : q.b); if (id === 'eggplant' || id === 'tomato') K(x, y + (id === 'eggplant' ? 0.24 : s), z, s * 0.6, 0.04, s * 0.6, l); } break; }
    case 'low': for (let i = 0; i < 6; i++) { const [x, z] = ray(i * 1.33 + v, r ? 0.27 : 0.17); K(x, 0.06, z, 0.24, 0.13, 0.24, i & 1 ? d : l); K(x, 0.19, z, 0.14, 0.05, 0.14, l); if (r) { const [X, Z] = ray(i * 1.33 + v + 0.6, 0.38); K(X, 0.07, Z, 0.13, 0.13, 0.13, q.a); K(X, 0.2, Z, 0.08, 0.04, 0.08, l); } } K(0, 0.1, 0, 0.26, 0.18, 0.26, d); if (r) K(0.02, 0.28, 0, 0.1, 0.06, 0.1, '#ffffff'); break;
    case 'head': for (let i = 0; i < 6; i++) { const [x, z] = ray(i * 1.33, r ? 0.3 : 0.18); K(x, 0.05, z, 0.28, 0.1 + (i & 1) * 0.08, 0.28, i & 1 ? l : d); } if (r) { K(0, 0.08, 0, 0.42, 0.34, 0.42, q.a); K(0, 0.42, 0, 0.28, 0.06, 0.28, q.b); K(0.2, 0.16, 0.02, 0.06, 0.22, 0.3, l); K(-0.02, 0.16, 0.2, 0.3, 0.22, 0.06, l); } else K(0, 0.08, 0, 0.18, 0.16, 0.18, l); break;
    case 'vine': { const h = r ? 0.95 : 0.6; if (wild) K(0, 0, 0, 0.12, h, 0.12, '#7a5a48'); else for (const s of [-1, 1]) K(s * 0.34, 0, 0, 0.07, h + 0.06, 0.07, '#9a6540'); K(0, h - 0.04, 0, 0.78, 0.05, 0.05, '#9a6540'); K(-0.16, h - 0.1, 0.02, 0.36, 0.2, 0.26, d); K(0.18, h - 0.06, -0.02, 0.34, 0.2, 0.28, l); K(0.02, h + 0.08, 0, 0.3, 0.1, 0.2, l); K(0.08, 0.04, 0.02, 0.06, h, 0.06, '#6f7a48'); if (r) for (const [x, z, n] of [[-0.24, 0.12, 3], [0.05, 0.16, 2], [0.26, 0.1, 3], [-0.1, -0.16, 3], [0.2, -0.16, 2]]) for (let k = 0; k < n; k++) K(x, h - 0.2 - k * 0.11, z, 0.17 - k * 0.045, 0.11, 0.15 - k * 0.04, k & 1 ? q.b : q.a, g); break; }
    case 'crown': for (let i = 0; i < 8; i++) { const [x, z] = ray(i + v, r ? 0.3 : 0.2); K(x * 0.6, 0.05, z * 0.6, 0.12, 0.14, 0.12, d); K(x, 0.14, z, 0.14, 0.07, 0.14, l); K(x * 1.3, 0.2, z * 1.3, 0.08, 0.05, 0.08, l); } if (r) { K(0, 0.16, 0, 0.3, 0.38, 0.3, q.a); for (const y of [0.22, 0.34, 0.46]) K(0, y, 0, 0.32, 0.05, 0.32, y === 0.34 ? q.b : '#b8782a'); K(0, 0.54, 0, 0.12, 0.26, 0.12, d); K(0, 0.58, 0, 0.3, 0.06, 0.1, l); K(0, 0.66, 0, 0.1, 0.06, 0.26, l); } break;
    case 'bell': for (let i = 0; i < 4; i++) { const [x, z] = ray(i * 2 + v, 0.2), h = (r ? 0.78 : 0.42) - (i & 1) * 0.16; K(x, 0.04, z, 0.05, h, 0.05, d); K(x * 1.3, 0.06, z * 1.3, 0.2, 0.1, 0.16, i & 1 ? l : d); K(x * 1.6, h, z * 1.6, 0.14, 0.05, 0.14, d); if (r) { K(x * 2, h - 0.16, z * 2, 0.18, 0.17, 0.18, q.a, g); K(x * 2, h - 0.2, z * 2, 0.24, 0.05, 0.24, q.b, g); } } break;
  }
}

/* ---------- icons ---------- */
interface Brush { set(x: number, y: number, c: string | null): Brush; fill(x: number, y: number, w: number, h: number, c: string | null): Brush; line(a: number, b: number, c: number, d: number, k: string): Brush; dots(s: string, c: string): Brush; poly(p: number[], c: string | ((x: number, y: number) => string)): Brush; ell(x: number, y: number, rx: number, ry: number, r: string[]): Brush }
const dim = (c: string, k: number) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const ramp = (q: Looks) => [q.b, q.a, dim(q.a, 0.78), dim(q.a, 0.6)];
export function paintCrop(p: Brush, name: string): boolean {
  if (name === 'fertilizer') { p.poly([3, 5, 13, 5, 15, 14, 1, 14], x => (x < 5 ? '#c9a878' : x > 11 ? '#8a6a4c' : '#ab8a60')).fill(4, 3, 8, 3, '#7a5136').fill(5, 2, 6, 2, '#5b3d2c'); p.fill(6, 8, 5, 4, '#6fb04c').dots('8,7 7,12 9,12', '#b6e07a').fill(8, 9, 1, 4, '#3f8746'); return true; }
  const dish = DISHES[name as DishId]; if (dish) { const [a, b, c] = dish.c, k = dim(a, 0.78); switch (dish.v) {
    case 'bowl': p.poly([1, 7, 15, 7, 13, 13, 10, 15, 6, 15, 3, 13], x => (x < 5 ? '#c98f5c' : x > 11 ? '#74472e' : '#9a6540')).ell(7.5, 6.5, 6.6, 2.6, [a, a, k, k]).dots('4,6 8,7 11,6', b).dots('6,5 9,5 7,7', c); if (name === 'steamed_rice') p.ell(7.5, 5, 4.6, 3.2, ['#ffffff', '#fdf8ea', '#e6dcc6', '#cfc2a8']); break;
    case 'plate': p.ell(7.5, 10.5, 7.2, 3.8, ['#ffffff', '#e6ddf0', '#b9aecb', '#8f84a4']).ell(7.5, 8, 5, 3.8, [b, a, k, dim(a, 0.6)]).dots('5,7 9,6 7,9', c).dots('10,8 4,9 7,5', b); if (name === 'nasi_goreng') p.ell(8, 5.6, 2.8, 1.8, ['#ffffff', '#fffaf0', '#e6ddd0', '#cfc4b4']).fill(7, 5, 2, 1, '#ffb52e'); break;
    case 'cup': p.fill(3, 5, 9, 9, '#f1ead8').fill(3, 5, 2, 9, '#ffffff').fill(10, 5, 2, 9, '#cdbfae').fill(4, 14, 7, 1, '#b8a892').fill(12, 7, 2, 1, '#cdbfae').fill(13, 8, 1, 3, '#cdbfae').fill(12, 11, 2, 1, '#cdbfae').fill(4, 5, 7, 2, a).dots('5,5 8,5', c).fill(5, 9, 5, 2, c); if (name === 'popcorn') p.fill(3, 7, 9, 7, b).fill(5, 7, 1, 7, '#ffffff').fill(8, 7, 1, 7, '#ffffff').ell(7.5, 4.6, 5, 2.8, ['#ffffff', a, c, '#d8b56a']).fill(12, 6, 2, 7, null); break;
    case 'stick': p.line(1, 14, 14, 1, '#8a5a3c'); for (let i = 0; i < 4; i++) { const x = 3 + i * 2.4, y = 12 - i * 2.4; p.ell(x, y, 2.3, 2.3, name === 'roast_corn' ? [c, a, k, b] : i & 1 ? [c, a, k, dim(a, 0.6)] : [dim(b, 1.25), b, dim(b, 0.8), dim(b, 0.6)]); } break;
    case 'cake': p.poly([1, 6, 15, 6, 15, 14, 1, 14], (_x, y) => (y < 8 ? a : y === 10 ? c : y < 13 ? b : dim(b, 0.8))).fill(1, 5, 14, 2, a).ell(4, 3.6, 1.8, 2, [dim(c, 1.25), c, dim(c, 0.8), dim(c, 0.6)]).ell(11, 3.6, 1.8, 2, [dim(c, 1.25), c, dim(c, 0.8), dim(c, 0.6)]).dots('3,8 8,8 12,8', a); break;
    default: if (name === 'sugar') { p.poly([8, 3, 14, 13, 1, 13], (x, y) => ((x * 3 + y * 5) % 7 < 2 ? c : x < 8 ? a : b)).fill(2, 13, 12, 1, c); } else if (name === 'rice_ball') p.poly([8, 1, 15, 13, 1, 13], x => (x < 6 ? a : b)).fill(5, 9, 6, 5, c).fill(5, 9, 2, 5, '#6bb060'); else p.ell(7.5, 9, 6.4, 4.8, ['#e6c288', a, dim(a, 0.8), b]).poly([5, 5, 11, 5, 10, 9, 6, 9], c).dots('7,6 9,7', '#ffffff'); }
    return true; }
  const seed = name.startsWith('seed_'), id = name.replace('seed_', '') as CropId, q = NEW[id]; if (!q) return false; const R = ramp(q), [d, l] = q.l;
  if (seed) { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')).poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94').fill(4, 5, 8, 1, d).poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? q.b : q.a)); return true; }
  const tops = () => { p.line(7, 6, 4, 1, d).line(8, 6, 8, 0, l).line(9, 6, 12, 1, d).dots('3,2 7,1 13,2 9,2 5,1 11,1', l); };
  switch (id) {
    case 'rice': for (const [x, k] of [[4, d], [8, l], [12, d]] as const) { p.line(8, 15, x, 5, k); for (let y = 1; y < 8; y += 2) p.fill(x - 1, y, 2, 2, y & 2 ? q.a : q.b).set(x + 1, y + 1, R[2]); } break;
    case 'corn': p.ell(8, 6.6, 3.4, 6, R); for (let y = 2; y < 12; y += 2) p.dots(`6,${y} 8,${y} 10,${y}`, R[2]); p.poly([3, 6, 7, 10, 8, 15, 5, 14], l).poly([13, 6, 9, 10, 8, 15, 11, 14], d); break;
    case 'carrot': case 'ghostradish': tops(); p.poly(id === 'carrot' ? [4, 6, 12, 6, 11, 10, 8, 15.6, 5, 10] : [3, 6, 13, 6, 13, 10, 9, 13, 8, 16, 7, 13, 3, 10], x => (x < 6 ? R[0] : x > 9 ? R[2] : R[1])).line(5, 8, 8, 8, R[3]).line(8, 10, 10, 10, R[3]); if (id === 'ghostradish') p.dots('6,8 10,8', '#3f6f78').set(8, 11, '#3f6f78'); break;
    case 'potato': p.ell(6, 9.6, 5, 4.4, R).ell(11, 7, 3.6, 3.4, R).dots('4,9 7,11 7,8 11,6 12,8', R[3]); break;
    case 'onion': case 'crystalbeet': case 'cinderbulb': p.line(7, 5, 6, 0, d).line(8, 5, 9, 0, l).line(9, 5, 12, 1, d).ell(7.8, 9.6, 5.6, 5, R).line(5, 7, 5, 12, R[2]).line(8, 6, 8, 14, R[id === 'onion' ? 0 : 2]).line(11, 7, 11, 12, R[3]).dots('7,15 9,15', R[3]); if (id === 'crystalbeet') p.dots('4,8 6,6 9,9', '#ffffff'); if (id === 'cinderbulb') p.dots('6,9 9,11 7,12 10,8', '#ffe79a'); break;
    case 'tomato': p.ell(7.6, 9, 6.2, 5.8, R).fill(4, 3, 8, 1, l).fill(7, 1, 2, 4, d).dots('3,4 12,4 6,4 10,4', d).dots('5,7 4,8', '#ffe0cc'); break;
    case 'cabbage': p.ell(7.6, 8.4, 7, 6.6, [l, d, dim(d, 0.85), dim(d, 0.7)]).ell(7.6, 8, 4.8, 4.8, R).line(8, 4, 8, 12, q.b).line(8, 8, 5, 6, q.b).line(8, 9, 11, 7, q.b); break;
    case 'strawberry': p.poly([2, 5, 14, 5, 13, 10, 8, 15.6, 3, 10], x => (x < 6 ? R[0] : x > 10 ? R[2] : R[1])).dots('5,7 9,7 7,9 11,8 5,10 9,11 7,13', '#ffe9a0').fill(3, 4, 10, 1, l).fill(7, 1, 2, 3, d).dots('4,5 8,5 12,5 5,3 11,3', d); break;
    case 'eggplant': p.poly([8, 4, 13, 4, 14, 8, 12, 13, 7, 15.4, 2, 14, 2, 10, 6, 8], (x, y) => (x + y < 14 ? R[0] : x > 10 ? R[2] : R[1])).fill(8, 3, 6, 2, l).fill(11, 0, 2, 3, d).dots('8,5 11,5 13,5', d); break;
    case 'sugarcane': for (const [x, y] of [[3, 3], [7, 1], [11, 4]]) { p.fill(x, y, 3, 15 - y, q.a).fill(x, y, 1, 15 - y, q.b); for (let k = y + 3; k < 15; k += 4) p.fill(x, k, 3, 1, d); } p.line(8, 2, 13, 0, l).line(4, 3, 0, 1, l); break;
    case 'cotton': p.line(8, 15, 8, 9, '#8a5a3c').poly([3, 9, 13, 9, 8, 14], '#8a6a48').ell(5, 6, 3.4, 3.4, ['#ffffff', '#f6f3ec', '#d8d2c6', '#b8b0a2']).ell(11, 6, 3.4, 3.4, ['#ffffff', '#f6f3ec', '#d8d2c6', '#b8b0a2']).ell(8, 4.4, 3.4, 3.4, ['#ffffff', '#ffffff', '#e6e1d6', '#c6beb0']); break;
    case 'grape': p.line(8, 4, 9, 0, '#8a5a3c').poly([9, 2, 15, 1, 13, 6, 9, 5], l); for (const [x, y] of [[4, 6], [8, 5], [11, 7], [6, 9], [10, 10], [8, 13]]) p.ell(x, y, 2.1, 2.1, R).set(x - 1, y - 1, '#e6ccf4'); break;
    case 'pineapple': p.ell(7.6, 10, 4.6, 5.4, R); for (let y = 6; y < 15; y += 2) for (let x = 4 + (y / 2 & 1); x < 12; x += 3) p.set(x, y, '#a8682a'); p.poly([8, 0, 9, 5, 7, 5], l).line(7, 5, 3, 1, d).line(9, 5, 12, 1, d).line(7, 5, 5, 0, l).line(9, 5, 11, 2, l); break;
    case 'coffee': p.line(2, 14, 13, 2, '#7a5a48').poly([9, 1, 15, 0, 14, 5, 11, 5], l).poly([1, 7, 5, 6, 6, 9, 2, 10], d); for (const [x, y] of [[6, 7], [9, 9], [6, 12], [11, 6]]) p.ell(x, y, 2, 2, R).set(x - 1, y - 1, '#ffd0c0'); break;
    case 'starbean': p.poly([1, 4, 5, 2, 12, 6, 15, 12, 12, 14, 5, 11], (x, y) => (y < x * 0.6 + 2 ? l : d)); for (const [x, y] of [[4, 5], [8, 8], [12, 11]]) p.ell(x, y, 1.8, 1.8, ['#ffffff', q.b, q.a, q.a]); break;
    case 'sleepbell': p.line(4, 15, 4, 4, d).line(4, 4, 8, 1, d).line(8, 1, 9, 4, d).poly([1, 10, 4, 12, 4, 14, 1, 13], l).poly([7, 5, 12, 5, 14, 12, 5, 12], x => (x < 8 ? R[0] : x > 11 ? R[2] : R[1])).fill(4, 12, 11, 1, q.b).fill(9, 13, 2, 2, '#ffe79a'); break;
  }
  return true;
}

/* ---------- in the hand and on the ground ---------- */
export function cropBoxes(name: string): Box[] | null {
  if (name === 'fertilizer') return [[-0.13, 0, -0.1, 0.26, 0.26, 0.2, '#ab8a60'], [-0.09, 0.26, -0.07, 0.18, 0.06, 0.14, '#7a5136'], [-0.06, 0.08, 0.09, 0.12, 0.12, 0.03, '#6fb04c']];
  const dish = DISHES[name as DishId]; if (dish) { const [a, b, c] = dish.c; switch (dish.v) {
    case 'bowl': return [[-0.17, 0, -0.17, 0.34, 0.08, 0.34, '#7a5136'], [-0.2, 0.06, -0.2, 0.4, 0.11, 0.4, '#a8754c'], [-0.15, 0.16, -0.15, 0.3, 0.03, 0.3, a], [-0.08, 0.18, -0.02, 0.08, 0.04, 0.08, b], [0.04, 0.18, 0.03, 0.07, 0.04, 0.07, c]];
    case 'plate': return [[-0.21, 0, -0.21, 0.42, 0.04, 0.42, '#e6ddf0'], [-0.14, 0.04, -0.14, 0.28, 0.1, 0.28, a], [-0.07, 0.14, -0.06, 0.12, 0.03, 0.12, b], [0.05, 0.13, 0.02, 0.07, 0.04, 0.07, c]];
    case 'cup': return [[-0.11, 0, -0.11, 0.22, 0.24, 0.22, name === 'popcorn' ? b : '#f1ead8'], [-0.09, 0.24, -0.09, 0.18, name === 'popcorn' ? 0.08 : 0.02, 0.18, a], [0.11, 0.07, -0.03, 0.05, 0.11, 0.06, '#cdbfae']];
    case 'stick': return [[-0.02, 0, -0.02, 0.04, 0.46, 0.04, '#8a5a3c'], [-0.07, 0.1, -0.07, 0.14, 0.1, 0.14, a], [-0.07, 0.21, -0.07, 0.14, 0.1, 0.14, name === 'roast_corn' ? a : b], [-0.07, 0.32, -0.07, 0.14, 0.1, 0.14, c]];
    case 'cake': return [[-0.16, 0, -0.16, 0.32, 0.1, 0.32, b], [-0.165, 0.1, -0.165, 0.33, 0.03, 0.33, c], [-0.16, 0.13, -0.16, 0.32, 0.09, 0.32, a], [-0.04, 0.22, -0.04, 0.09, 0.09, 0.09, c]];
    default: return [[-0.15, 0, -0.12, 0.3, 0.13, 0.24, a], [-0.1, 0.13, -0.08, 0.2, 0.07, 0.16, name === 'baked_potato' ? c : a], [-0.05, 0.02, 0.1, 0.1, 0.1, 0.04, c]]; } }
  const id = name.replace('seed_', '') as CropId, q = NEW[id]; if (!q) return null; const G = (k: string) => (q.glow ? '*' + k : k), [d, l] = q.l;
  if (name !== id) return [[-0.14, 0, -0.1, 0.28, 0.24, 0.2, '#dcbf94'], [-0.1, 0.24, -0.07, 0.2, 0.04, 0.14, d], [-0.12, 0.27, -0.08, 0.24, 0.08, 0.16, '#f0dcb8'], [-0.06, 0.06, 0.09, 0.12, 0.12, 0.03, q.a]];
  switch (q.shape) {
    case 'root': return [[-0.07, 0.1, -0.07, 0.14, 0.18, 0.14, G(q.a)], [-0.04, 0, -0.04, 0.08, 0.11, 0.08, G(q.a)], [-0.075, 0.24, -0.075, 0.15, 0.04, 0.15, G(q.b)], [-0.08, 0.28, -0.02, 0.06, 0.16, 0.06, d], [0.02, 0.28, -0.03, 0.06, 0.2, 0.06, l]];
    case 'bulb': case 'head': return [[-0.13, 0.02, -0.13, 0.26, 0.2, 0.26, G(q.a)], [-0.09, 0.22, -0.09, 0.18, 0.04, 0.18, G(q.b)], ...(id === 'potato' ? [] : [[-0.05, 0.26, -0.02, 0.05, 0.14, 0.05, d], [0.02, 0.26, -0.02, 0.05, 0.1, 0.05, l]] as Box[])];
    case 'tall': return [[-0.07, 0.06, -0.07, 0.14, 0.32, 0.14, q.a], [-0.05, 0.38, -0.05, 0.1, 0.06, 0.1, q.b], [-0.1, 0, -0.06, 0.06, 0.24, 0.14, d], [0.05, 0, -0.07, 0.06, 0.2, 0.14, l]];
    case 'grain': return [[-0.03, 0, -0.03, 0.06, 0.3, 0.06, d], [-0.08, 0.26, -0.04, 0.08, 0.16, 0.08, q.a], [0.02, 0.28, -0.04, 0.08, 0.18, 0.08, q.b]];
    case 'cane': return [[-0.1, 0, -0.04, 0.08, 0.42, 0.08, q.a], [0.01, 0, -0.04, 0.08, 0.46, 0.08, q.b], [-0.11, 0.18, -0.05, 0.21, 0.03, 0.1, d]];
    case 'vine': return [[-0.12, 0.16, -0.08, 0.24, 0.12, 0.16, G(q.a)], [-0.08, 0.07, -0.06, 0.16, 0.1, 0.12, G(q.b)], [-0.04, 0, -0.04, 0.08, 0.08, 0.08, G(q.a)], [-0.1, 0.28, -0.06, 0.18, 0.04, 0.12, l]];
    case 'crown': return [[-0.1, 0, -0.1, 0.2, 0.26, 0.2, q.a], [-0.105, 0.1, -0.105, 0.21, 0.04, 0.21, '#b8782a'], [-0.04, 0.26, -0.04, 0.08, 0.16, 0.08, d], [-0.1, 0.28, -0.03, 0.2, 0.04, 0.06, l]];
    case 'bell': return [[-0.02, 0, -0.02, 0.04, 0.3, 0.04, d], [-0.09, 0.2, -0.09, 0.18, 0.16, 0.18, G(q.a)], [-0.11, 0.17, -0.11, 0.22, 0.04, 0.22, G(q.b)]];
    default: return id === 'eggplant' ? [[-0.07, 0, -0.07, 0.14, 0.28, 0.14, q.a], [-0.05, 0.28, -0.05, 0.1, 0.05, 0.1, l]] : [[-0.13, 0, -0.06, 0.13, 0.13, 0.13, q.a], [0.01, 0, -0.09, 0.13, 0.13, 0.13, q.b], [-0.05, 0.11, -0.04, 0.12, 0.12, 0.12, q.a], [-0.03, 0.23, -0.02, 0.07, 0.03, 0.07, l]];
  }
}
export const isNewCrop = (id: string): id is CropId => id in NEW && id in CROPS;
