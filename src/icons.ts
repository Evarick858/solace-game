// Pixel icons (16x16) and portraits (32x32), all painted by code. Shapes are filled with shaded colour ramps, then outlined automatically.
import type { ItemId, WeaponClass } from './api';
import { TIER_KEY } from './api';

const INK = '#1b1a2b';
type Ramp = string[]; // light, mid, dark, deep
const R = {
  wood: ['#c98f5c', '#9a6540', '#74472e', '#54321f'], stone: ['#c9cdda', '#9aa0b0', '#747a8c', '#565a6c'], copper: ['#ffd9b0', '#e8955f', '#bd6a3f', '#8a4630'],
  iron: ['#ffffff', '#dfe6ee', '#a5b1c4', '#737e98'], obsidian: ['#cdb4ff', '#7a5bd6', '#4a3590', '#2f2260'], diamond: ['#ffffff', '#a4f5f9', '#4fd0e4', '#2a8fc0'],
  gold: ['#fff2b8', '#ffce5c', '#d8943f', '#96592c'], red: ['#ff9c86', '#e2483d', '#ad2b3a', '#741d33'], pink: ['#ffc2d4', '#f0739a', '#b9446f', '#7f2a51'],
  green: ['#b6e07a', '#6fb04c', '#3f8746', '#28603c'], blue: ['#b9e8ff', '#6bc7f0', '#3f86c4', '#2b5590'], navy: ['#7d7ba6', '#4b4a6b', '#35344f', '#24233a'],
  soil: ['#b0835f', '#8a5f43', '#6b4634', '#4c3027'], sand: ['#fff0bd', '#ecd08e', '#cfa565', '#a37a48'], snow: ['#ffffff', '#e8f1fb', '#bccfe6', '#8fa7cb'],
  coal: ['#7b7c92', '#4a4a5e', '#333245', '#25243a'], gel: ['#dcffef', '#7fe6bd', '#43b890', '#27846f'], bone: ['#ffffff', '#f1e8d2', '#cbbb9d', '#94836f'],
  fire: ['#fff6c9', '#ffce5c', '#ff8a3c', '#d8472f'], cream: ['#fffdf2', '#f7ead0', '#d8c1a0', '#a78c74'], purple: ['#e4c6ff', '#a674e0', '#6c43a6', '#422a6e'],
  light: ['#ffffff', '#fff3b0', '#ffd45e', '#e0a13f'], teal: ['#c8fff4', '#69d9cf', '#36979c', '#235f70'], crust: ['#ffe0a0', '#e0a354', '#b27238', '#7c4a2a'], paper: ['#fff6e0', '#efdcb2', '#cdb285', '#957a58'],
} satisfies Record<string, Ramp>;
const METAL: Ramp[] = [R.stone, R.stone, R.copper, R.iron, R.obsidian, R.diamond];

class Paint {
  p: (string | null)[];
  constructor(public n: number) { this.p = new Array(n * n).fill(null); }
  set(x: number, y: number, c: string | null) { if (x >= 0 && y >= 0 && x < this.n && y < this.n) this.p[y * this.n + x] = c; return this; }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < this.n && y < this.n ? this.p[y * this.n + x] : null; }
  /** single pixels: "x,y x,y ..." */
  dots(s: string, c: string) { for (const q of s.split(' ')) { const [x, y] = q.split(','); this.set(+x, +y, c); } return this; }
  fill(x: number, y: number, w: number, h: number, c: string | null) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** a box lit from the top left */
  box(x: number, y: number, w: number, h: number, r: Ramp) { this.fill(x, y, w, h, r[1]); this.fill(x, y + h - 1, w, 1, r[2]); this.fill(x + w - 1, y, 1, h, r[2]); this.fill(x, y, w, 1, r[0]); return this; }
  ell(cx: number, cy: number, rx: number, ry: number, r: Ramp) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x - cx) / rx, b = (y - cy) / ry; if (a * a + b * b > 1) continue;
      const l = a * 0.7 + b; this.set(x, y, r[l < -0.62 ? 0 : l < 0.35 ? 1 : l < 0.95 ? 2 : 3]);
    }
    return this;
  }
  /** polygon; colour may depend on the pixel */
  poly(pts: number[], c: string | ((x: number, y: number) => string)) {
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) {
      let inside = false; const X = x + 0.5, Y = y + 0.5;
      for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) if ((pts[i + 1] > Y) !== (pts[j + 1] > Y) && X < ((pts[j] - pts[i]) * (Y - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) inside = !inside;
      if (inside) this.set(x, y, typeof c === 'string' ? c : c(x, y));
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c); return this; }
  /** string grid, '.' = keep */
  grid(x: number, y: number, rows: string[], key: Record<string, string>) { rows.forEach((s, j) => [...s].forEach((q, i) => { if (key[q]) this.set(x + i, y + j, key[q]); })); return this; }
  outline(c = INK) {
    const add: number[] = [];
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) add.push(y * this.n + x);
    for (const i of add) this.p[i] = c; return this;
  }
  canvas() { const cv = document.createElement('canvas'); cv.width = cv.height = this.n; const x = cv.getContext('2d')!; this.p.forEach((c, i) => { if (c) { x.fillStyle = c; x.fillRect(i % this.n, Math.floor(i / this.n), 1, 1); } }); return cv; }
}

/* ---------- weapons: painted along the diagonal. u runs from the grip (2) to the tip (28), v is the sideways offset, negative = lit side ---------- */
type Slant = (u: number, v: number) => string | null | undefined;
function slant(p: Paint, f: Slant) { for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const c = f(x + 15 - y, x - 15 + y); if (c) p.set(x, y, c); } }
const edge = (v: number, w: number, r: Ramp) => (v <= -w + 1 && w > 1 ? r[0] : v < 1 ? r[1] : v < w ? r[2] : r[3]);
function weapon(p: Paint, cls: WeaponClass, t: number) {
  const m = METAL[t], grip: Ramp = t === 5 ? R.navy : t === 4 ? R.coal : R.wood, trim: Ramp = t >= 3 ? R.gold : t === 2 ? R.copper : R.wood;
  const haft = (to: number): Slant => (u, v) => (u >= 2 && u <= to && Math.abs(v) <= 1 ? (v < 0 ? grip[0] : v === 0 ? grip[1] : grip[2]) : null);
  if (cls === 'sword' || cls === 'dagger') {
    const D = cls === 'dagger', g0 = D ? 11 : 9, end = D ? [0, 21, 23, 24, 25, 25][t] : [0, 23, 27, 28, 28, 28][t], s = D ? 5 : 2;
    const wide = (u: number) => { // half width of the blade for each tier
      const k = (u - g0 - 2) / (end - g0 - 2), tip = (end - u) * (t === 2 ? 0.55 : 1) + 0.4;
      const w = t === 1 ? (u % 6 === 3 ? 1.1 : 2.2) : t === 2 ? 1.2 + Math.sin(k * Math.PI) * (D ? 1.6 : 2.4) : t === 3 ? 2 : t === 4 ? (u % 5 < 2 ? 3.4 : 1.4) : 3;
      return Math.min(w * (D && t > 2 ? 0.8 : 1), tip);
    };
    slant(p, (u, v) => {
      const a = Math.abs(v);
      if (u > g0 + 1 && u <= end && a <= wide(u)) return t === 3 && v === 0 && u < end - 5 ? m[2] : t === 5 && (u + v) % 8 === 0 ? m[0] : edge(v, wide(u), m);
      if (t === 5 && a <= 7 && Math.abs(u - g0 - a * 0.45) <= 1) return trim[a > 5 ? 0 : 1];
      if (t === 4 && a <= 5 && Math.abs(u - g0 + a * 0.4) <= 1) return m[v < 0 ? 1 : 2];
      if (u >= g0 && u <= g0 + 1 && a <= (t === 1 ? 2 : t === 2 ? 4 : 6) - (D ? 1 : 0)) return trim[v < 0 ? 1 : 2];
      if (u >= s && u < s + 2 && a <= 1) return t === 1 ? grip[2] : trim[1];
      return u >= s + 2 && u < g0 && a <= 1 ? (u % 3 === 0 ? grip[2] : grip[v < 0 ? 0 : 1]) : null;
    });
    if (t === 5) p.dots(D ? '6,9' : '5,10', '#ff7fa0');
  } else if (cls === 'axe') {
    slant(p, haft([0, 24, 25, 26, 26, 26][t]));
    slant(p, (u, v) => {
      const c = 20, d = Math.abs(u - c), side = v < 0 ? 1 : -1, a = Math.abs(v);
      if (a < 1 && d <= 3) return t > 1 ? m[2] : R.crust[0]; // the binding
      const max = [0, 6, 7, 8, 8, 9][t], flare = [0, 3, 1.6 + a * 0.42, 2 + a * 0.36, 1.5 + a * 0.55, 1.2 + a * 0.62][t];
      if (t === 3 && side > 0 && u < c && a >= 4 && a <= max && d <= 7) return a >= max - 1 ? m[0] : m[1]; // bearded edge
      if (side < 0 && t < 4) return t === 3 && a <= 3 && d <= 1 ? m[2] : null;
      const reach = side < 0 ? (t === 4 ? 5 : max) : max;
      if (a > reach || d > flare || (t === 4 && a === reach && d % 4 > 1)) return null;
      return a >= reach - 1 ? m[0] : side < 0 ? m[2] : u > c ? m[1] : m[2];
    });
  } else if (cls === 'spear') {
    slant(p, haft(20));
    slant(p, (u, v) => {
      const a = Math.abs(v);
      if (t === 1) return u >= 19 && u <= 27 && a <= Math.min(3, (28 - u) * 0.7) ? edge(v, 3, m) : u >= 16 && u < 19 && a <= 1 ? R.crust[u % 2] : null;
      if (t === 2) return u >= 18 && u <= 28 && a <= Math.min((u - 16) * 0.8, 3.2, (29 - u) * 0.6) ? edge(v, 3, m) : u === 17 && a <= 1 ? R.red[1] : null;
      if (t === 3) return (u >= 18 && u <= 28 && a <= Math.min(2.2, 28.4 - u)) || (u >= 17 && u <= 18 && a <= 6) ? edge(v, 3, m) : null;
      if (t === 4) return u >= 15 && u <= 28 && a <= Math.min(4.4 - ((u - 15) % 5) * 0.9, (29 - u) * 0.9) ? edge(v, 3, m) : null;
      const prong = a >= 5 && a <= 6 && u >= 18 && u <= 25; // trident
      return prong ? m[v < 0 ? 0 : 1] : u >= 16 && u <= 18 && a <= 6 ? R.gold[v < 0 ? 0 : 1] : u > 18 && u <= 28 && a <= Math.min(2.2, 28.5 - u) ? edge(v, 2.2, m) : null;
    });
  } else if (cls === 'pick') {
    slant(p, haft([0, 23, 23, 24, 24, 24][t]));
    slant(p, (u, v) => {
      const a = Math.abs(v), max = [0, 8, 10, 12, 12, 12][t], bend = [0, 0.02, 0.035, 0.045, 0.05, 0.055][t], c = 23 - a * a * bend;
      let w = t === 1 ? 2.4 : t === 2 ? 1.7 - a * 0.04 : t === 3 ? 2.2 - a * 0.1 : t === 4 ? 2.3 + (a % 4 < 2 ? 0.7 : -0.7) - a * 0.08 : 2.6 - a * 0.12;
      if (t === 1 && v > 0 && a > 5) w = 0; // stone: a hammer on one side
      if (a > max || Math.abs(u - c) > w) return null;
      if (a <= 1 && t >= 3) return R.gold[u > c ? 1 : 2];
      return u - c > w - 1.4 ? m[0] : a >= max - 2 ? (t === 5 ? '#ffffff' : m[1]) : u >= c ? m[1] : m[2];
    });
  } else { // bow: a curved limb and a straight string
    const limb: Ramp = t < 3 ? R.wood : m, half = [0, 9, 11, 12, 12, 13][t];
    slant(p, (u, v) => {
      const a = Math.abs(v); if (a > half) return null;
      const re = t >= 3 && a > half - 4 ? (a - half + 4) * 0.9 : 0, c = 22 - (a * a) / (t === 1 ? 16 : 13) + re, w = t === 4 && a % 5 === 3 ? 2.4 : a < 3 ? 1.6 : 1.1;
      if (Math.abs(u - c) <= w) return a <= 2 ? (t === 2 ? R.copper[1] : t >= 3 ? R.gold[1] : R.crust[0]) : t === 2 && a > half - 3 ? R.copper[0] : u > c ? limb[0] : limb[v < 0 ? 1 : 2];
      const s = 22 - (half * half) / (t === 1 ? 16 : 13) + (t >= 3 ? 3 : 0);
      return Math.abs(u - s) <= 0.5 && a < half ? (t === 5 ? '#fff3b0' : t === 4 ? '#e4c6ff' : '#efe6d0') : null;
    });
  }
}

/* ---------- everything else ---------- */
type Draw = (p: Paint) => void;
const plate = (r: Ramp, spread = 0): Draw => p => { // the body all armour shares
  p.poly([3 - spread, 2, 6, 2, 7, 4, 9, 4, 10, 2, 13 + spread, 2, 14, 7, 12, 8, 12, 14, 4, 14, 4, 8, 2, 7], (x, y) => (x < 5 || y < 4 ? r[0] : x > 10 ? r[2] : r[1]));
};
const cube = (top: string, topD: string, side: Ramp): Draw => p => { // a small block in the game's own view
  p.poly([8, 1, 15, 4.6, 8, 8.4, 1, 4.6], (x, y) => ((x * 7 + y * 5) % 6 === 0 ? topD : top)); p.poly([1, 4.6, 8, 8.4, 8, 15, 1, 11.4], side[1]); p.poly([15, 4.6, 8, 8.4, 8, 15, 15, 11.4], side[2]);
};
/** A block in the game's own soft-edged look: rounded cap, two walls, then a motif. */
type Tri = [string, string, string]; // top, left, right
const soft = (c: Tri, more?: Draw): Draw => p => {
  p.poly([8, 1, 14, 4, 14.6, 5.4, 8, 8.9, 1.4, 5.4, 2, 4], c[0]); p.poly([1.4, 5.4, 8, 8.9, 8, 15, 1.4, 11.6], c[1]); p.poly([14.6, 5.4, 8, 8.9, 8, 15, 14.6, 11.6], c[2]); more?.(p);
};
/** a wedge of roof: scales in three rows */
const tiles = (r: Ramp): Draw => p => { p.poly([5, 2, 14, 5, 14, 7, 11, 14.5, 1, 10.5, 1, 9], r[2]); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = 4 + i * 2.7 - j * 1.15 + (j & 1) * 1.2, y = 2.6 + j * 2.4 + i * 0.95; p.fill(Math.round(x), Math.round(y), 2, 2, r[(i + j) % 3 === 0 ? 0 : 1]); } p.poly([1, 10.5, 11, 14.5, 11, 15.5, 1, 11.6], r[3]); };
const ore = (a: Ramp, d: string, extra = ''): Draw => p => { soft(['#a9b5cc', '#7f8eb0', '#64739a'])(p); for (const q of d.split('|')) p.poly(q.split(' ').map(Number), (x, y) => (x + y < 14 ? a[0] : x > 9 ? a[2] : a[1])); if (extra) p.dots(extra, a[0]); };
const rockWith = (a: Ramp): Draw => p => { p.ell(7.6, 8.6, 6, 5.4, R.stone); p.fill(3, 12, 10, 1, R.stone[3]); p.fill(4, 6, 3, 2, a[1]).fill(4, 6, 2, 1, a[0]); p.fill(9, 5, 2, 3, a[1]).dots('9,5', a[0]); p.fill(7, 10, 3, 2, a[1]).dots('7,10', a[0]); p.dots('11,9 12,9', a[2]); };
const orb = (r: Ramp, glyph: string): Draw => p => { p.ell(7.5, 7.5, 5.8, 5.8, r); p.dots('4,4 5,4 4,5', '#ffffff'); p.dots(glyph, '#fffbe6'); p.fill(5, 13, 6, 1, R.gold[2]).fill(6, 1, 4, 1, R.gold[1]).dots('5,2 10,2 4,12 11,12', R.gold[1]); };
const heart = (full: number): Draw => p => {
  const g = ['.aab..bcd.', 'aWabbbbccd', 'aabbbbbbcd', 'abbbbbbccd', '.bbbbbbcd.', '..bbbbcd..', '...bbcd...', '....cd....'], r = R.red, e = ['#5b5873', '#4a4762', '#3e3b55', '#343149'];
  g.forEach((row, j) => [...row].forEach((q, i) => { if (q === '.') return; const c = i < full ? r : e, k = 'abcd'.indexOf(q); p.set(i + 3, j + 4, q === 'W' ? (i < full ? '#ffffff' : e[0]) : c[k]); }));
};
const beacon = (lit: boolean): Draw => p => {
  p.box(4, 12, 8, 2, R.stone); p.box(6, 7, 4, 5, R.stone); p.box(5, 6, 6, 2, lit ? R.gold : R.stone);
  if (lit) { p.poly([8, 0.5, 11, 4, 10, 6, 6, 6, 5, 4], R.fire[2]); p.poly([8, 2, 10, 4.5, 9, 6, 7, 6, 6, 4.5], R.fire[1]); p.dots('7,5 8,5', '#ffffff'); p.dots('2,3 13,3 3,6 12,6', '#ffce5c'); } else { p.dots('7,5 8,5 9,5', R.coal[2]); p.dots('7,4', R.coal[1]); }
};
/** Nose to the right. r = body colours, f = fin colours, then half length and half height. */
const fish = (r: Ramp, f: [string, string], w: number, h: number, more?: Draw): Draw => p => {
  p.poly([1, 8 - h, 3, 8 - h, 8 - w + 2, 7.4, 8 - w + 2, 8.8, 3, 8 + h + 0.6, 1, 8 + h + 0.6, 2.4, 8], (x, y) => (y < 8 ? f[0] : f[1]));
  p.poly([6, 8 - h + 1, 7, 8 - h - 1.8, 9.4, 8 - h - 1, 11, 8 - h + 1], f[0]).poly([7, 8 + h - 1, 7.4, 8 + h + 1.8, 10, 8 + h - 1], f[1]);
  p.ell(8.8, 8, w, h, r); p.fill(11, 7, 1, 1, INK); p.set(9, 9, r[3]); more?.(p);
};
const ART: Record<string, Draw> = {
  wood: p => { p.poly([1, 9, 10, 3, 14, 6, 6, 13], (x, y) => (x * 0.6 + y < 10.5 ? '#c08a80' : x * 0.6 + y > 13.4 ? '#6a4448' : '#94625c')); p.poly([1, 9, 4, 8, 6.4, 10.6, 6, 13.6, 3, 13.4], '#f0cfa8'); p.poly([3.6, 10.6, 4, 8.4, 6, 10.4], '#c98f72').poly([3.6, 10.8, 5.8, 13, 3, 13], '#d9a888'); p.dots('8,7 9,6 9,9 11,7', '#7a5054'); p.fill(11, 2, 3, 2, '#7fb884').dots('10,3 13,1', '#a6cf96'); },
  stone: p => { p.ell(8.8, 7.6, 5, 4.6, R.stone); p.ell(4.8, 10.4, 3.6, 3, R.stone); p.dots('9,7 10,8 10,9', R.stone[2]); p.fill(3, 13, 9, 1, R.stone[3]); },
  soil: soft(['#b8745e', '#8f5550', '#6d4058'], p => { p.line(2, 9, 7, 12, '#c58a55').line(9, 12, 14, 9, '#a9644f'); p.dots('4,7 5,7 11,11 12,11', '#d9c6b8'); p.dots('6,4 9,3 10,6', '#d3a063'); }),
  sand: p => { p.poly([1, 13.5, 5, 7, 8, 4, 11, 7, 15, 13.5], (x, y) => (x + y < 14 ? R.sand[0] : x > 9 ? R.sand[2] : R.sand[1])); p.dots('7,8 5,11 10,10 8,12 12,12', R.sand[3]); p.dots('6,9 9,7', '#ffffff'); },
  snow: p => { p.ell(7.5, 9, 5.6, 4.9, R.snow); p.dots('5,6 6,6 5,7', '#ffffff'); p.dots('9,10 10,8 7,12', R.snow[2]); p.dots('2,2 13,3 12,1', '#ffffff'); },
  coal: p => { p.poly([2, 11, 5, 4, 9, 6, 8, 13, 4, 14], x => (x < 5 ? '#5d5a78' : '#3a374e')); p.poly([8, 13, 9, 3, 13, 2, 14.6, 9, 12, 14], (x, y) => (y < 5 ? '#6f6c8c' : x > 11 ? '#25233a' : '#454259')); p.line(10, 4, 11, 9, '#8f8cae').line(5, 6, 5, 9, '#8f8cae'); },
  copper: p => { p.poly([1, 10, 4, 5, 7, 6, 8, 10, 6, 14, 2, 13], (x, y) => (x + y < 11 ? R.copper[0] : R.copper[1])); p.poly([7, 6, 10, 2, 14, 4, 14, 9, 11, 12, 8, 10], (x, y) => (x + y < 14 ? R.copper[0] : x > 11 ? R.copper[3] : R.copper[2])); p.poly([8, 11, 12, 10, 13, 13, 9, 14.6], '#4fb3a0'); p.dots('4,7 11,4', '#fff0d8').dots('9,12 10,13', '#9fe0cc'); },
  iron: p => { for (let k = 0; k < 4; k++) { const y = 2 + k * 3, o = [2, 0, 3, 1][k]; p.poly([1 + o, y + 1.6, 9 + o, y - 0.6, 13 + o * 0.6, y + 1, 5 + o, y + 3.6], k & 1 ? '#f4ebe6' : '#dcc8c0'); p.line(2 + o, y + 2, 5 + o, y + 3, '#8a6a62').line(5 + o, y + 3, Math.min(14, 12 + o), y + 1, '#a98a80'); } },
  obsidian: p => { p.poly([7, 1, 10, 4, 10, 14, 5, 14, 5, 5], x => (x < 7 ? R.obsidian[0] : x < 9 ? R.obsidian[1] : R.obsidian[2])); p.poly([3, 6, 5, 9, 5, 14, 1, 14, 1.5, 9], x => (x < 3 ? R.obsidian[1] : R.obsidian[2])); p.poly([12, 5, 14.5, 9, 14, 14, 10, 14, 10, 8], x => (x < 12 ? R.obsidian[1] : R.obsidian[3])); },
  diamond: p => { const d = R.diamond; p.poly([7, 0.6, 10, 5, 9, 14.6, 5, 14.6, 4.4, 5], x => (x < 6 ? d[0] : x < 8 ? d[1] : d[2])); p.poly([12.6, 5, 14.6, 9, 11, 14.6, 9, 14, 10, 8], x => (x < 12 ? d[1] : d[3])); p.poly([2.6, 7, 4.4, 10, 5, 14.6, 3, 14.6, 0.8, 10], d[2]); p.dots('6,4 6,5 6,6 12,8', '#ffffff'); },
  gel: p => { p.poly([8, 2, 12, 7, 14, 12, 12, 14, 4, 14, 2, 12, 4, 7], (x, y) => (x + y < 13 ? R.gel[0] : x > 10 || y > 12 ? R.gel[2] : R.gel[1])); p.dots('6,7 6,8 5,9', '#ffffff'); p.dots('10,10 8,12', R.gel[3]); },
  bone: p => { slant(p, (u, v) => { const a = Math.abs(v), e = Math.min(Math.abs(u - 6), Math.abs(u - 24)); return (e <= 2 && a >= 1 && a <= 4 - (e > 1 ? 1 : 0)) || (u > 6 && u < 24 && a <= 1) ? (v < 0 ? R.bone[0] : v < 2 ? R.bone[1] : R.bone[2]) : null; }); },
  fiber: p => { for (const [x, k, c] of [[3, 2, 0], [5, 1, 1], [7, 1, 0], [9, 2, 2], [11, 3, 1], [12, 5, 2]] as const) { p.line(x, k, 7 + (x - 7) * 0.3, 9, R.green[c]); p.line(7 + (x - 7) * 0.3, 10, x, 14, R.green[c + 1]); } p.fill(5, 9, 6, 2, R.crust[1]).fill(5, 10, 6, 1, R.crust[2]); },
  wool: p => { const w = ["#ffffff", "#f7f1ea", "#dccfc4", "#b8a7a4"]; for (const [x, y, s] of [[10.6, 6, 3.3], [4.4, 6.4, 3], [7.4, 5, 3.4], [11.2, 9.8, 3], [3.8, 10, 2.8], [7.5, 9.6, 4.4]]) p.ell(x, y, s, s, w); p.dots("6,9 7,8 8,8 9,9 9,10 8,11 7,10", "#c9b8b2"); },
  shadow_dust: p => { p.poly([2, 14, 5, 9, 8, 7.5, 11, 9, 14.5, 14], (x, y) => (x + y < 16 ? R.purple[1] : x > 9 ? R.purple[3] : R.purple[2])); p.dots('8,8 6,10', R.purple[0]); p.fill(4, 4, 2, 2, R.purple[2]).fill(9, 2, 2, 2, R.purple[1]).fill(12, 5, 1, 2, R.purple[2]).set(7, 5, R.purple[0]); },
  light_shard: p => { const l = R.light; p.poly([8.5, 0.8, 12, 6, 9.5, 14.8, 7, 14.8, 4, 7], x => (x < 7 ? l[0] : x < 9 ? l[1] : l[2])); p.poly([12, 9, 14.5, 11, 12.5, 14.5, 10.8, 12], l[2]); p.poly([3, 9, 4.6, 12, 3.6, 14, 1.6, 12], l[1]); p.dots('2,4 13,3', '#fff3b0'); },
  dragon_scale: p => { p.poly([8, 15, 2, 8, 3, 3, 8, 1, 13, 3, 14, 8], x => (x < 5 ? R.red[0] : x < 9 ? R.red[1] : R.red[2])); p.line(8, 3, 8, 13, R.red[3]); p.line(5, 5, 8, 8, R.red[2]); p.line(11, 5, 8, 8, R.red[3]); p.dots('4,4 5,3', '#ffe0c0'); p.dots('8,14 7,13', R.gold[1]); },
  coin: p => { p.ell(7.5, 7.5, 6, 6, R.gold); p.ell(7.5, 7.5, 3.9, 3.9, [R.gold[2], R.gold[1], R.gold[1], R.gold[0]]); p.fill(7, 5, 2, 6, R.gold[3]).dots('6,6 6,10 9,10', R.gold[3]); p.dots('3,4 4,3', '#ffffff'); },
  berries: p => { p.line(8, 1, 5, 6, R.green[2]); p.line(8, 1, 11, 6, R.green[2]); p.fill(9, 1, 4, 2, R.green[1]).fill(9, 1, 3, 1, R.green[0]); p.ell(4.6, 8.6, 3, 3, R.pink); p.ell(10.8, 8, 3, 3, R.red); p.ell(7.8, 12, 2.7, 2.7, R.pink); p.dots('3,7 10,6 7,11', '#ffffff'); },
  apple: p => { p.ell(5.6, 9, 4.1, 4.9, R.red); p.ell(9.8, 9, 4.1, 4.9, [R.red[1], R.red[1], R.red[2], R.red[3]]); p.fill(7, 5, 2, 1, R.red[3]); p.line(8, 4, 8, 2, R.wood[2]); p.fill(9, 1, 4, 2, R.green[1]).fill(9, 1, 3, 1, R.green[0]); p.dots('3,7 4,6 3,8', '#ffd9cf'); },
  mushroom: p => { p.box(6, 8, 4, 6, R.cream); p.ell(7.5, 6.8, 6.3, 5, R.red); p.fill(1, 9, 5, 4, null).fill(10, 9, 5, 4, null); p.fill(2, 8, 12, 1, R.red[3]); p.fill(4, 4, 2, 2, '#fff6e0').fill(9, 3, 2, 2, '#fff6e0').fill(11, 6, 2, 1, '#ffd9cf').dots('7,6 7,7', '#fff6e0'); },
  cooked_mushroom: p => { p.line(1, 14, 14, 1, R.wood[1]); p.line(1, 13, 13, 1, R.wood[0]); p.ell(9.6, 5.8, 3.6, 3.2, R.crust); p.ell(5.2, 10, 3.6, 3.2, R.crust); p.dots('8,4 9,4 4,8', '#fff0c4'); p.dots('10,7 11,6 6,11 5,11', R.crust[3]); p.dots('3,3 4,2 3,1', '#d8d4e6'); },
  berry_pie: p => { p.poly([1, 8, 15, 8, 12.6, 14, 3.4, 14], (x, y) => (x % 3 === 0 ? R.stone[2] : R.stone[y < 10 ? 0 : 1])); p.ell(7.5, 7, 6.6, 3.6, R.crust); p.ell(7.5, 6.6, 4.8, 2.2, R.pink); p.line(4, 6, 11, 6, R.crust[0]); p.line(6, 4, 6, 8, R.crust[1]); p.line(9, 4, 9, 8, R.crust[1]); p.dots('5,1 5,2 10,2 10,1', '#d8d4e6'); },
  moon_stew: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? R.navy[0] : x > 10 ? R.navy[2] : R.navy[1])); p.ell(7.5, 6.6, 6.4, 2.6, R.blue); p.ell(7.5, 6.4, 5, 1.6, ['#ffffff', '#e6f7ff', '#b9e8ff', '#6bc7f0']); p.fill(8, 5, 3, 3, '#fff3b0').fill(9, 5, 2, 2, '#b9e8ff'); p.dots('4,2 4,1 11,1 11,2', '#b9e8ff'); },
  lumi_tea: p => { p.box(3, 6, 8, 8, R.cream); p.fill(11, 7, 2, 1, R.cream[1]).fill(13, 8, 1, 3, R.cream[2]).fill(11, 11, 2, 1, R.cream[2]); p.fill(4, 6, 6, 1, '#6bc7f0'); p.dots('5,6 8,6', '#ffffff'); p.fill(5, 9, 1, 2, INK).fill(8, 9, 1, 2, INK); p.dots('6,3 6,2 7,1 9,3 9,4', '#8fd8ff'); p.fill(2, 14, 10, 1, R.cream[2]); },
  plank: p => { for (let i = 0; i < 3; i++) { p.poly([1 + i * 4.6, 3 - i * 0.6 + 1, 5 + i * 4.6, 2 - i * 0.6 + 1, 5 + i * 4.6, 14 - i * 0.4, 1 + i * 4.6, 15 - i * 0.4], (_x, y) => (y < 4 ? '#eab98a' : i === 1 ? '#c98f5f' : '#d9a070')); p.fill(5 + Math.round(i * 4.6) - 1, 3, 1, 11, '#8a5650'); p.dots(`${2 + Math.round(i * 4.6)},5 ${2 + Math.round(i * 4.6)},12`, '#6e4038'); } },
  stone_brick: soft(['#e6d6c8', '#c9b3a6', '#a8908f'], p => { p.line(2, 8, 7, 10, '#8f7878').line(4, 7, 5, 9, '#8f7878').line(5, 10, 5, 13, '#8f7878').line(9, 11, 14, 9, '#7d6870').line(11, 8, 11, 10, '#7d6870').line(6, 3, 9, 6, '#b09a94'); p.fill(11, 11, 1, 2, '#ffc56a'); }),
  thatch: p => { tiles(['#ffe6ac', '#e8c07a', '#c08a50', '#8f5f42'])(p); p.dots('3,13 6,15 9,15', '#e8c07a'); },
  glass: p => { p.fill(2, 1, 12, 14, '#4a4460'); p.poly([8, 4, 11.5, 8, 8, 12, 4.5, 8], (x, y) => (x + y < 15 ? '#ffd98a' : '#ffb45a')); p.poly([3, 2, 7, 2, 3, 6.6], '#8fdce2').poly([13, 2, 13, 6.6, 9, 2], '#ffa987').poly([3, 14, 3, 9.4, 7, 14], '#ff9f7a').poly([13, 14, 9, 14, 13, 9.4], '#7fb0e0'); p.dots('3,3 7,6', '#ffffff'); },
  rod: p => { p.line(1, 14, 12, 3, R.wood[1]).line(1, 13, 11, 3, R.wood[0]); p.line(1, 14, 4, 11, R.crust[1]).line(1, 13, 3, 11, R.crust[0]).line(2, 14, 5, 11, R.crust[3]); p.line(12, 3, 14, 2, R.wood[0]); p.dots('8,7 9,6', R.gold[1]); p.fill(6, 10, 3, 3, R.iron[2]).fill(6, 10, 2, 2, R.iron[0]); p.set(9, 12, R.iron[3]); p.line(14, 3, 14, 8, '#fff6e0'); p.fill(13, 9, 3, 2, R.red[1]).fill(13, 11, 3, 2, '#fff6e0').dots('13,9', R.red[0]).dots('14,13', '#d8d3e6'); },
  whistle: p => { slant(p, (u, v) => { const a = Math.abs(v); return u >= 7 && u <= 24 && a <= (u > 20 ? 1.6 : 3) ? (u >= 10 && u <= 12 ? R.red[v < 0 ? 0 : v < 2 ? 1 : 2] : v < -1 ? R.bone[0] : v < 2 ? R.bone[1] : R.bone[2]) : u >= 4 && u < 7 && a <= 2 ? (v < 0 ? '#e4fff8' : '#7fe6bd') : null; }); p.dots('9,6 9,5 10,6', R.bone[3]); p.line(6, 13, 9, 14, R.red[1]).line(10, 14, 13, 12, R.red[1]).line(13, 11, 13, 9, R.red[2]); p.dots('12,2 14,4 15,1', '#c8fff4'); },
  fish_minnow: fish(['#e6f4f7', '#8fb6c9', '#5f8aa3', '#45697f'], ['#d8eef4', '#9cc4d2'], 4.4, 2.2),
  fish_perch: fish(['#dbe08a', '#a9b552', '#75823a', '#525e2a'], ['#ff9a6a', '#d8562f'], 5, 3.4, p => { for (const x of [5, 7, 9]) p.line(x, 5, x, 9, '#4f5c2c'); p.dots('5,3 7,3 9,4', '#e2683d'); }),
  fish_koi: fish(['#ffffff', '#fff3ea', '#e6cfc4', '#bfa097'], ['#ffe0cc', '#f0a07a'], 5, 3.2, p => { p.fill(7, 5, 3, 2, '#f0603a').fill(8, 7, 1, 1, '#d8472f').fill(4, 6, 2, 2, '#f0603a').fill(11, 6, 1, 1, '#ff8a5a'); p.dots('14,10 15,11', '#e6cfc4'); }),
  fish_sandeel: p => { for (let x = 1; x < 15; x++) { const y = Math.round(6.4 + Math.sin(x * 0.62 + 2.6) * 2), w = x < 2 || x > 13 ? 1 : x < 4 ? 2 : 3; for (let k = 0; k <= w; k++) p.set(x, y + k, k === 0 ? R.sand[0] : k === w ? R.sand[3] : k === 2 ? R.sand[2] : R.sand[1]); if (x % 3 === 0 && w > 2) p.set(x, y, R.sand[3]); if (x === 12) p.set(x, y + 1, INK); if (x > 4 && x < 10) p.set(x, y - 1, R.crust[2]); } p.dots('0,9 0,6', R.sand[2]); },
  fish_icefin: fish(['#ffffff', '#9fdcf5', '#5aa6d6', '#3a78b0'], ['#e6fbff', '#8fe3ff'], 5, 2.9, p => { p.poly([5, 5, 7, 0.5, 8, 4, 10, 1.5, 10.6, 5.4], (x, y) => (y < 3 ? '#ffffff' : '#b9f0ff')); p.dots('2,3 13,2 14,12', '#ffffff'); }),
  fish_ghost: fish(['#f4fffb', '#b8f5e6', '#74cfc6', '#4c9fa6'], ['#d8fff4', '#8fe0d4'], 5, 3.4, p => { p.dots('5,8 7,9 9,8 6,6', '#e4fff8'); p.fill(11, 6, 2, 2, '#1d4a5a').dots('11,6', '#ffffff'); p.dots('0,3 1,13 13,1 3,2', '#b8f5e6'); }),
  fish_ember: fish(['#7a4048', '#4a2a30', '#33202a', '#22151d'], ['#ffd45e', '#ff7a35'], 5, 3.6, p => { p.dots('5,7 6,8 7,7 8,8 9,7 6,10 7,10', '#ff8a3c'); p.dots('6,7 8,7 9,6', '#ffd45e'); p.fill(11, 7, 2, 1, '#ffce5c'); p.dots('6,1 9,2 3,3', '#ff8a3c'); }),
  fish_moon: p => { p.poly([0, 2.6, 3.4, 4.6, 5.4, 8, 3.4, 11.4, 0, 13.4, 2, 8], (x, y) => (y < 8 ? R.light[1] : R.light[3])); p.poly([7, 3.6, 7, 0.4, 11, 3.8], R.light[1]).poly([7, 12.4, 7, 15.6, 11, 12.2], R.light[3]); p.ell(9.4, 8, 4.8, 4.8, R.light); p.fill(7, 5, 2, 2, R.light[2]).fill(8, 10, 2, 1, R.light[3]).fill(6, 8, 1, 2, R.light[2]); p.fill(12, 6, 1, 2, INK); p.dots('13,1 14,2 13,3 12,2 15,14 3,1', '#fff3b0'); },
  grilled_fish: p => { p.line(1, 14, 14, 1, R.crust[1]).line(1, 15, 15, 1, R.crust[3]); slant(p, (u, v) => { const a = Math.abs(v), w = 4.6 * Math.sqrt(Math.max(0, 1 - ((u - 17) / 7) ** 2)); if (u >= 10 && u <= 24 && a <= w) return u % 4 === 1 && a < w - 0.6 ? R.crust[3] : v < -w * 0.4 ? '#ffd08a' : v < w * 0.5 ? '#d8853f' : '#9a5a2f'; return u >= 6 && u < 11 && a <= (11 - u) * 1.0 + 0.6 ? (v < 0 ? '#c0713a' : '#7c4a2a') : null; }); p.set(11, 4, INK); p.dots('3,4 4,3 3,2 6,2 7,1', '#d8d4e6'); },
  star_soup: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? R.crust[0] : x > 10 ? R.crust[2] : R.crust[1])); p.ell(7.5, 6.6, 6.4, 2.6, ['#8d9bff', '#5b6fe0', '#4152b8', '#2f3c8c']); p.dots('4,6 11,7 6,8 9,5', '#ffffff'); p.dots('8,3 7,4 8,4 9,4 6,5 7,5 8,5 9,5 10,5 7,6 9,6', '#ffe27a').dots('8,4 8,5', '#fffbe0'); p.dots('3,2 12,1 13,3', '#fff3b0'); p.fill(5, 11, 6, 1, R.crust[3]); },
  torch: p => { p.fill(7, 7, 2, 7, R.wood[1]).fill(7, 7, 1, 7, R.wood[0]); p.fill(6, 7, 4, 2, R.crust[2]); p.poly([8, 0.6, 11, 4, 10.4, 7, 5.6, 7, 5, 4.4], R.fire[2]); p.poly([8, 2.4, 9.8, 5, 9, 7, 7, 7, 6.2, 5], R.fire[1]); p.dots('7,5 8,5 7,6 8,6', R.fire[0]); },
  lantern: p => { p.line(3, 15, 7, 10, '#7a4a46').line(12, 15, 8, 10, '#7a4a46').line(7, 15, 7, 11, '#5a3b48'); p.poly([6, 2, 10, 2, 12.6, 7, 10, 11, 6, 11, 3.4, 7], (x, y) => (Math.abs(x - 7.5) + Math.abs(y - 7) < 3 ? '#fff6c9' : x < 10 ? '#ffce5c' : '#ff9f4a')); p.fill(6, 1, 4, 1, R.gold[1]).fill(7, 0, 2, 1, R.gold[2]); p.line(4, 5, 11, 5, '#d8743f').line(4, 9, 11, 9, '#d8743f'); },
  campfire: p => { p.poly([8, 0.6, 12, 6, 11, 11, 5, 11, 4, 6.5], R.fire[3]); p.poly([8, 3, 10.8, 7, 10, 11, 6, 11, 5.4, 7], R.fire[2]); p.poly([8, 5.5, 9.6, 8, 9, 11, 7, 11, 6.4, 8.4], R.fire[0]); p.line(2, 13, 12, 10, R.wood[1]).line(2, 14, 12, 11, R.wood[2]).line(3, 10, 13, 13, R.wood[0]).line(3, 11, 13, 14, R.wood[2]); p.dots('3,3 12,2', R.fire[1]); },
  table: p => { p.line(2, 14, 4, 8, '#7a4a46').line(3, 14, 5, 8, '#8a5650').line(13, 14, 11, 8, '#7a4a46').line(12, 14, 10, 8, '#8a5650'); p.poly([1, 9, 4, 4, 15, 4, 14, 9], (_x, y) => (y < 6 ? '#eab98a' : '#d09a68')); p.fill(1, 9, 13, 2, '#a5674e'); p.poly([4, 8, 6, 5, 10, 5, 9, 8], '#fff3e0'); p.line(6, 6, 8, 6, '#d9654f'); p.fill(12, 2, 2, 3, '#3f9c94').dots('12,1 13,0', '#d9654f'); p.fill(2, 1, 2, 3, '#ffce5c').set(2, 1, '#fff6c9'); p.line(3, 4, 3, 5, '#474360'); },
  forge: p => { p.poly([2, 14, 1.4, 9, 4, 6, 11, 6, 13.6, 9, 13, 14], x => (x < 4 ? '#aab6cf' : x > 10 ? '#5f6e94' : '#8593b4')); p.poly([5, 6, 6, 1, 10, 1, 10, 6], x => (x < 7 ? '#e09a78' : '#b8645a')); p.fill(5, 0, 6, 1, '#474360'); p.fill(4, 9, 6, 5, INK).fill(5, 8, 4, 1, INK); p.fill(4, 12, 6, 2, R.fire[3]).fill(5, 11, 4, 3, R.fire[2]).fill(6, 12, 2, 2, R.fire[0]); p.fill(12, 11, 3, 1, '#7d79a0').fill(13, 12, 1, 2, '#5c5878'); },
  chest: p => { p.poly([1, 7, 3, 3, 7, 1.6, 9, 1.6, 13, 3, 15, 7], (x, y) => (y < 4 ? '#7fd0c4' : '#4fa39c')); p.fill(1, 8, 14, 6, '#3f8f8c').fill(1, 13, 14, 1, '#2f6f76').fill(1, 7, 14, 1, R.gold[1]); for (const x of [3, 11]) p.fill(x, 3, 2, 11, '#a5674e').fill(x, 3, 1, 11, '#c98f5f'); p.box(7, 6, 2, 4, R.gold); p.dots('2,14 13,14', '#5a3b48'); },
  bed: p => { p.ell(3.4, 6.4, 3, 5, ['#d6a264', '#a5674e', '#834b47', '#6e4444']); p.fill(1, 10, 6, 4, null); p.fill(2, 5, 2, 2, R.gold[1]); p.poly([1, 9, 15, 9, 15, 13, 1, 13], '#a5674e'); p.fill(1, 12, 14, 1, '#6e4444'); p.fill(4, 7, 4, 3, '#fffaf0'); for (let i = 0; i < 7; i++) p.fill(8 + i, 7 + (i > 5 ? 1 : 0), 1, 4, ['#d9654f', '#d9654f', '#f3b25c', '#f3b25c', '#3f9c94', '#3f9c94', '#7d63b4'][i]); p.fill(8, 7, 6, 1, '#fff0d2'); p.dots('2,14 13,14 14,14', '#6e4444'); },
  fence: p => { for (const x of [2, 7, 12]) p.line(x, 14, x + 1, 2, '#8a5650').line(x + 1, 14, x + 2, 3, '#6e4444'); for (let j = 0; j < 4; j++) for (let x = 1; x < 15; x++) p.set(x, 4 + j * 3 + ((x + j * 5) % 10 < 5 ? 0 : 1), j & 1 ? '#c08a58' : '#e0b074').set(x, 5 + j * 3 + ((x + j * 5) % 10 < 5 ? 0 : 1), j & 1 ? '#a5674e' : '#c08a58'); },
  armor_leather: p => { plate(R.wood)(p); p.fill(5, 2, 6, 2, null); p.fill(4, 2, 2, 3, '#f5efe6').fill(10, 2, 2, 3, '#dccfc4').fill(6, 4, 4, 2, '#f5efe6'); p.fill(4, 13, 8, 1, '#dccfc4'); p.dots('8,8 8,10', R.gold[1]); p.line(7, 6, 7, 12, R.wood[3]); },
  armor_copper: p => { plate(R.copper)(p); for (let y = 6; y < 14; y += 2) for (let x = 4; x < 12; x++) p.set(x, y, (x + y / 2) % 2 ? R.copper[2] : R.copper[0]); p.fill(4, 11, 8, 1, R.wood[2]).set(8, 11, R.gold[0]); },
  armor_iron: p => { plate(R.iron, 1)(p); p.fill(2, 5, 3, 1, R.iron[3]).fill(11, 5, 3, 1, R.iron[3]); p.line(8, 5, 8, 10, R.iron[0]); p.line(9, 5, 9, 10, R.iron[3]); p.fill(4, 11, 8, 1, R.iron[3]); p.fill(4, 12, 8, 1, R.blue[2]); },
  armor_obsidian: p => { plate(R.obsidian)(p); p.poly([1, 7, 1, 1, 5, 3, 5, 7], R.obsidian[1]).poly([15, 7, 15, 1, 11, 3, 11, 7], R.obsidian[2]); p.dots('1,2 2,3 3,3', R.obsidian[0]); p.line(6, 7, 8, 10, R.obsidian[3]).line(10, 7, 8, 10, R.obsidian[3]); p.fill(7, 6, 2, 2, '#ff7fd0'); p.fill(4, 12, 8, 1, R.obsidian[3]); },
  armor_dragon: p => { plate(R.red)(p); for (let y = 5; y < 14; y += 3) for (let x = 5; x < 12; x += 2) p.dots(`${x + (y % 2)},${y} ${x + (y % 2)},${y + 1}`, y % 2 ? R.red[0] : R.red[3]); p.poly([1, 6, 1, 1, 5, 4, 5, 7], R.gold[1]).poly([15, 6, 15, 1, 11, 4, 11, 7], R.gold[2]); p.fill(4, 11, 8, 1, R.gold[2]).fill(7, 10, 2, 3, R.gold[0]); },
  core_ember: orb(R.fire, '8,4 7,6 8,6 6,8 7,8 8,8 9,8 6,10 7,10 8,10 9,10 7,5 7,7 8,7 9,7 6,9 7,9 8,9 9,9'), core_frost: orb(R.blue, '8,4 8,5 8,6 8,7 8,8 8,9 8,10 8,11 5,6 6,7 10,8 11,9 11,6 10,7 6,8 5,9'),
  core_storm: orb(R.gold, '9,4 8,5 7,6 6,7 7,8 8,8 9,8 8,9 7,10 6,11 7,7'), core_soul: orb(R.purple, '7,5 8,5 6,6 7,6 8,6 9,6 6,7 9,7 6,8 7,8 8,8 9,8 6,9 7,9 8,9 9,9 6,10 8,10 5,11'),
  arrow: p => slant(p, (u, v) => { const a = Math.abs(v); return u >= 23 && u <= 28 && a <= Math.min(3, 28.5 - u) ? edge(v, 3, R.stone) : u >= 6 && u < 23 && a <= 0.5 + (u % 2) * 0.6 ? R.crust[v < 0 ? 0 : 1] : u >= 3 && u <= 9 && a <= 4 && a >= 1 ? (v < 0 ? '#fff6e0' : R.red[1]) : null; }),
  glider: p => { p.poly([8, 1, 15, 8, 12, 7, 10, 9, 8, 7, 6, 9, 4, 7, 1, 8], x => (x < 8 ? (x < 5 ? R.red[0] : R.red[1]) : x > 11 ? R.red[2] : '#fff6e0')); p.line(4, 7, 7, 13, R.wood[1]).line(12, 7, 9, 13, R.wood[2]).line(6, 13, 10, 13, R.wood[0]); p.line(8, 1, 8, 7, R.wood[2]); },
  shadowbane: p => { slant(p, (u, v) => { const a = Math.abs(v), w = u < 14 ? 2 : u < 24 ? 3.2 : (28.5 - u) * 0.8; if (u > 10 && u <= 28 && a <= w) return v === 0 ? '#ffd45e' : v < 0 ? '#ffffff' : v < 3 ? '#fff3b0' : '#ffd45e'; if (a <= 8 && Math.abs(u - 9 - (a > 4 ? (a - 4) * 0.9 : 0)) <= 1) return R.gold[v < 0 ? 1 : 2]; return u >= 4 && u < 9 && a <= 1 ? R.navy[v < 0 ? 0 : 1] : u >= 2 && u < 4 && a <= 1 ? R.gold[0] : null; }); p.dots('5,10', '#6bc7f0'); p.dots('4,2 13,12 2,5', '#ffce5c'); },
  widow_cutlass: p => { slant(p, (u, v) => { const o = v - 3.4 + (u - 19) ** 2 / 22, a = Math.abs(v); if (u > 10 && u <= 27 && Math.abs(o) <= Math.min(2.6, 1.3 + (u - 11) * 0.12, (28 - u) * 1.2)) return o < -1 ? R.teal[1] : o < 1 ? '#eafffb' : o < 2 ? R.teal[1] : R.teal[2]; if (u >= 4 && u <= 10 && v >= 4 && v <= 6) return R.gold[2]; return (u >= 9 && u <= 10 && a <= 5) || (u >= 3 && u <= 4 && v <= 5 && v >= -1) ? R.gold[1] : u > 4 && u < 9 && a <= 1 ? R.navy[v < 0 ? 0 : 1] : null; }); p.dots('11,9 13,12', '#c8fff4'); },

  /* 3.0 building blocks */
  plaster_cream: soft(['#fff6e2', '#efddc0', '#d3bda2'], p => p.dots('2,9 3,10 4,9 5,11 6,12 7,11 9,11 10,12 11,10 12,10 13,9', '#d9785c')), plaster_rose: soft(['#f8cdbd', '#e2a99a', '#c48a84'], p => p.dots('2,9 3,10 4,9 5,11 6,12 7,11 9,11 10,12 11,10 12,10 13,9', '#a84f6c')),
  plaster_sage: soft(['#cfe2b8', '#aecb9f', '#8fae8d'], p => p.dots('2,9 3,10 4,9 5,11 6,12 7,11 9,11 10,12 11,10 12,10 13,9', '#4f8f7c')), plaster_sky: soft(['#c6e2ee', '#9fc4d8', '#7fa4c4'], p => p.dots('2,9 3,10 4,9 5,11 6,12 7,11 9,11 10,12 11,10 12,10 13,9', '#4f6fae')),
  roof_red: tiles(['#ffb09a', '#e0705a', '#b8484a', '#7e3040']), roof_blue: tiles(['#a9b8f0', '#6a80cc', '#4a5aa8', '#303a78']), roof_teal: tiles(['#9fe6d6', '#45aca2', '#2d8488', '#1f5a68']), roof_plum: tiles(['#dba6d0', '#9c5f98', '#78457c', '#4e2c58']), roof_amber: tiles(['#ffdd9a', '#f0a850', '#d07a3a', '#94502e']),
  slate: soft(['#7f8ab0', '#566083', '#414868'], p => { p.line(2, 8, 7, 11, '#39405e').line(2, 11, 7, 13, '#39405e').line(9, 11, 14, 8, '#2f3552').line(9, 14, 14, 11, '#2f3552').line(5, 4, 9, 6, '#a3aed0'); }), marble: soft(['#ffffff', '#ebe4ee', '#cfc6da'], p => { p.line(3, 5, 9, 4, '#c9bfd6').line(2, 8, 6, 12, '#c9bfd6').line(10, 12, 13, 8, '#e0b86a'); }),
  paver: soft(['#ecd9c2', '#c9ad9c', '#a88f88'], p => { for (const [x, y] of [[5, 4], [10, 4], [7, 6], [8, 2]]) p.line(x - 2, y + 1, x, y, '#b89a8a').line(x, y, x + 2, y + 1, '#b89a8a'); }), timber: soft(['#d6946e', '#9c5f4c', '#7a4442'], p => { p.poly([1.4, 7.8, 8, 11.2, 8, 13, 1.4, 9.4], '#3f9c94').poly([14.6, 7.8, 8, 11.2, 8, 13, 14.6, 9.4], '#2f7f7c'); p.dots('4,10 11,10 5,10', '#ffd98a'); p.poly([8, 3, 11, 4.8, 8, 6.6, 5, 4.8], '#f0b890'); }),
  hedge: soft(['#7fc08a', '#4b9164', '#35704f'], p => p.dots('4,4 9,3 3,8 6,11 10,10 13,8 12,12', '#a6dca0').dots('6,5 4,10 12,10', '#ffc4d6').dots('11,5 9,13', '#fff1f4')), amber_lamp: soft(['#ffe6a0', '#ffc24a', '#f09a38'], p => { p.poly([3, 8, 6.5, 10, 6.5, 12.6, 3, 11], '#fff6c9').poly([13, 8, 9.5, 10, 9.5, 12.6, 13, 11], '#ffe08a'); p.line(1, 6, 8, 9, '#474360').line(8, 9, 14, 6, '#474360').line(8, 9, 8, 14, '#474360').line(1, 6, 1, 11, '#474360').line(14, 6, 14, 11, '#474360').line(1, 11, 8, 15, '#474360').line(14, 11, 8, 15, '#474360'); }),
  stained_glass: p => { p.poly([2, 15, 2, 6, 5, 2, 8, 1, 11, 2, 14, 6, 14, 15], '#4a4460'); p.poly([8, 3, 11, 7, 8, 11, 5, 7], '#ffce5c'); p.poly([3, 6, 6, 3, 4, 7, 3, 10], '#f08aa0').poly([13, 6, 10, 3, 12, 7, 13, 10], '#a582dc').poly([3, 14, 3, 11, 5, 9, 7, 12, 7, 14], '#7fd0d8').poly([13, 14, 13, 11, 11, 9, 9, 12, 9, 14], '#8fc06a'); p.dots('7,5 8,5', '#fff6c9'); },
  turf: soft(['#b4d98a', '#7db06a', '#66a876'], p => { p.poly([1.4, 8, 5, 10, 8, 10, 8, 15, 1.4, 11.6], '#9c5a50').poly([14.6, 8, 11, 10, 8, 10, 8, 15, 14.6, 11.6], '#7d4a56'); p.line(2, 11, 7, 13, '#c58a55'); p.dots('5,4 6,3', '#dff0b4').dots('10,5', '#ffd0de'); }), forest_turf: soft(['#6fb894', '#4a8c70', '#357262'], p => { p.poly([1.4, 8, 5, 10, 8, 10, 8, 15, 1.4, 11.6], '#8a5058').poly([14.6, 8, 11, 10, 8, 10, 8, 15, 14.6, 11.6], '#6d4058'); p.dots('5,4 10,3 9,6', '#a0dcb4'); }), petal_turf: soft(['#f6d0d8', '#d9a0b4', '#b8809c'], p => { p.poly([1.4, 8, 5, 10, 8, 10, 8, 15, 1.4, 11.6], '#9c5a50').poly([14.6, 8, 11, 10, 8, 10, 8, 15, 14.6, 11.6], '#7d4a56'); p.dots('4,5 8,3 11,5 7,6', '#ffffff').dots('6,4 10,4', '#9fcf9c'); }),
  rock_block: soft(['#a9b5cc', '#7f8eb0', '#64739a'], p => { p.poly([2, 8, 6, 8, 7, 12, 4, 11], '#95a3c2').line(9, 13, 14, 8, '#dcebf7').line(5, 5, 10, 3, '#c6d0e2'); }), basalt: soft(['#8d7f98', '#675b70', '#4c4458'], p => { p.fill(3, 7, 2, 6, '#7d7088').fill(6, 9, 1, 5, '#544a60').fill(10, 9, 2, 5, '#5c5266').poly([8, 2, 11, 4, 8, 6, 5, 4], '#a294ac'); }), dark_brick: soft(['#8f83b0', '#645a80', '#463f62'], p => { p.line(2, 8, 7, 11, '#3a3454').line(5, 10, 4, 12, '#3a3454').line(9, 11, 14, 9, '#322c4a').line(12, 10, 11, 13, '#322c4a').line(6, 3, 10, 5, '#645a80'); }), mossy_brick: soft(['#d2d2b8', '#a9ab96', '#8a8f86'], p => { p.line(2, 8, 7, 11, '#7d7f74').line(9, 11, 14, 9, '#6f7470'); p.fill(3, 9, 2, 2, '#7fae7e').fill(11, 11, 2, 2, '#5f9475').poly([5, 3, 9, 2, 10, 4, 6, 5], '#8fc08a'); }),
  gold_block: soft(['#fff2b8', '#ffce5c', '#d8943f'], p => { p.poly([8, 3, 11, 4.8, 8, 6.6, 5, 4.8], '#ffe08a').line(2, 10, 7, 12, '#b87a30').line(9, 12, 14, 10, '#96592c'); }), log: p => { p.poly([1, 6, 10, 1, 14, 4, 14, 9, 6, 14.4, 2, 12], (x, y) => (x * 0.55 + y < 8.6 ? '#b88880' : x * 0.55 + y > 13 ? '#6a4448' : '#8a5f58')); p.ell(3.8, 9.8, 2.8, 4, ['#f6dcc0', '#e6c09c', '#d3a484', '#b88468']); p.line(4, 10, 2, 8, '#a5745c').line(4, 10, 5, 13, '#a5745c').line(4, 10, 6, 8, '#a5745c'); p.line(8, 6, 11, 4, '#6a4448').line(9, 10, 13, 7, '#6a4448'); p.dots('10,7 11,7 10,8', '#7fae7e'); },
  leaves: p => { p.ell(5, 9.4, 4, 3.6, ['#a6dca0', '#5fa866', '#3c8a68', '#2c6a58']); p.ell(10.6, 9.8, 3.8, 3.6, ['#8fce94', '#4f9a66', '#357a60', '#28604e']); p.ell(8, 5.8, 4.4, 3.8, ['#c0ecac', '#74b874', '#469668', '#2f7a62']); p.dots('6,4 7,9 11,8 4,9', '#d8f6bc'); }, wool_block: soft(['#fffaf0', '#f0e2c8', '#d6c2a8'], p => { p.line(2, 9, 5, 11, '#d6bfa0').line(5, 11, 7, 11, '#d6bfa0').line(9, 11, 14, 9, '#b8a28c').dots('4,8 11,8', '#f08aa0'); }), path: soft(['#94c06c', '#8a6a58', '#6d4f50'], p => { p.poly([4, 4, 7, 2.6, 8.6, 4, 6, 5.6], '#f0e2d0').poly([9, 5, 11.6, 4, 12.4, 5.6, 9.6, 7], '#d8c6bc').poly([6, 6, 8, 5.8, 8.6, 7.4], '#e6d6c2'); }),
  farmland: soft(['#8d5458', '#7d4a50', '#5a3546'], p => { p.poly([3, 4.6, 9, 1.6, 10.4, 2.4, 4.6, 5.6], '#b8746a').poly([6.4, 6.6, 12, 3.6, 13.6, 4.6, 8, 7.8], '#b8746a'); p.dots('6,2 9,4 11,3', '#8fc06a'); }), lava: soft(['#ffb648', '#ff6a1c', '#d83a18'], p => { p.poly([3, 5, 8, 3, 12, 5, 8, 6], '#fff0a8').line(2, 8, 7, 12, '#ffd45e').line(10, 13, 14, 8, '#ff9a3c'); }),
  coal_ore: ore(['#5d5a78', '#3a374e', '#25233a', '#1b1a2b'], '2 8 7 10 7 13 2 11|10 10 14 8 14 11 10 13|5 3 10 3 11 6 6 6'), copper_ore: ore(R.copper, '1 9 5 9 8 12 7 14 2 11|9 12 13 7 15 9 11 13|4 3 8 2 11 5 7 6', '12,10'), iron_ore: ore(['#ffffff', '#e6d6cf', '#b98a78', '#8a6a62'], '2 7 7 9 7 11 2 9|3 11 7 13 7 14 3 12|9 10 14 7 14 9 9 12|5 3 9 2 11 4 7 5'), obsidian_ore: ore(R.obsidian, '4 14 3 7 5 5 7 13|10 13 12 5 14 9 12 13|7 7 9 0 11 6'), diamond_ore: ore(R.diamond, '3 13 2 7 4 5 7 12|9 13 11 5 14 7 12 12|6 6 8 0 10 6', '4,8 11,8 8,2'),
  /* 3.0 garden */
  puffwheat: p => { p.line(3, 15, 7, 7, '#c9a04e').line(8, 15, 8, 6, '#d3b25a').line(13, 15, 9, 7, '#b88a3e'); for (const [x, y] of [[4, 5], [8, 3], [12, 5]] as const) p.ell(x, y, 2.4, 3, ['#fffaf0', '#ffe2a8', '#e8c07a', '#c98f4a']); p.fill(5, 11, 6, 1, '#d9654f'); },
  sunroot: p => { p.poly([3, 6, 12, 6, 13, 9, 10, 13, 7, 15.4, 5, 13, 2, 9], x => (x < 5 ? '#ffe08a' : x > 9 ? '#e0903f' : '#ffc04e')); p.line(5, 9, 8, 9, '#c9743a').line(8, 11, 11, 11, '#c9743a'); p.line(7, 6, 4, 1, '#5fab78').line(8, 6, 8, 0, '#8fc686').line(9, 6, 12, 1, '#46966a').dots('3,2 13,2 7,1 9,1', '#8fc686'); },
  emberpepper: p => { p.poly([4, 4, 10, 3, 12, 6, 10, 11, 5, 15, 3, 15, 6, 10, 4, 7], (x, y) => (x + y < 11 ? '#ffb45a' : x > 9 ? '#c93a2a' : '#ff6a3c')); p.fill(5, 3, 5, 2, '#46966a').line(8, 2, 10, 0, '#5fab78'); p.dots('6,6 6,7', '#fff0a8'); },
  moonmelon: p => { p.ell(7.5, 9, 6.4, 5.6, ['#eef4ff', '#a9c2f0', '#6f86c8', '#4a5a9c']); p.line(5, 5, 4, 12, '#5a70b4').line(9, 4, 10, 13, '#5a70b4'); p.fill(7, 2, 1, 2, '#4f9a78').line(8, 2, 11, 1, '#7fc0a0'); p.dots('4,6 5,5', '#ffffff').dots('12,2', '#fff6c9'); },
  flatbread: p => { p.ell(7.5, 8.5, 6.8, 5, ['#ffe6b8', '#e8bd7c', '#c98f4f', '#94603a']); p.dots('5,7 9,6 11,9 7,10 4,9 8,8', '#a5673e').dots('6,6 10,8', '#fff3d6'); },
  ember_curry: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? '#7fd0c4' : x > 10 ? '#2f6f76' : '#3f9c94')); p.ell(7.5, 6.6, 6.4, 2.6, ['#ffb45a', '#ff8a3c', '#d8582a', '#a03a24']); p.fill(4, 5, 2, 2, '#ffe08a').fill(9, 5, 3, 1, '#c93a2a').fill(7, 7, 2, 1, '#8fc686'); p.dots('5,2 5,1 10,2 11,1', '#ffd0a0'); },
  sun_salad: p => { p.ell(5, 6, 3.4, 3, R.green); p.ell(10.4, 6, 3.4, 3, R.green); p.ell(7.6, 4.6, 3, 2.6, R.green); p.poly([1, 7, 15, 7, 12.6, 14, 3.4, 14], x => (x < 5 ? '#fff6e6' : x > 10 ? '#cdb8aa' : '#eadccb')); p.fill(1, 9, 14, 1, '#ffce5c'); p.fill(4, 4, 2, 2, '#ffc04e').fill(9, 3, 2, 2, '#ffc04e').dots('7,5 12,5 3,6', '#ff6a8a'); },
  moon_tart: p => { p.poly([1, 8, 15, 8, 13, 13, 3, 13], (x, y) => (x % 3 === 0 ? '#b07a48' : y < 10 ? '#f0c98a' : '#d3a063')); p.ell(7.5, 7, 6.8, 3.2, ['#f0c98a', '#d3a063', '#b07a48', '#8a5a38']); p.ell(7.5, 6.6, 5, 2, ['#ffffff', '#cfe0ff', '#a9c2f0', '#8aa6e0']); p.poly([8, 5, 10, 6, 9, 8, 6, 7.6, 8, 7], '#fff6c9'); p.dots('4,6 11,7', '#ff9ac0'); },
  seed_puffwheat: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#fff6d6' : '#e8c07a')); },
  seed_sunroot: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#ffd45e' : '#f0943f')); },
  seed_emberpepper: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#ff8a4a' : '#c93a2a')); },
  seed_moonmelon: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#cfe0ff' : '#6f86c8')); },
  /* 4.0 */
  lush_turf: soft(['#7fd07a', '#3f9a5c', '#2d7a55'], p => { p.poly([1.4, 8, 5, 10, 8, 10, 8, 15, 1.4, 11.6], '#7a4a4a').poly([14.6, 8, 11, 10, 8, 10, 8, 15, 14.6, 11.6], '#5f3a44'); p.dots('4,4 6,3 9,5 11,4', '#c8f0a0').dots('3,9 12,9', '#3f9a5c') }),
  mud: soft(['#8a7660', '#6b5848', '#50423c'], p => { p.dots('5,4 9,5 7,3', '#a99478').dots('4,10 11,11', '#3f3430'); p.line(2, 9, 6, 11, '#5b4a3e') }),
  gold_turf: soft(['#f0d070', '#c98f4a', '#a3703f'], p => { p.dots('4,4 8,3 11,5 7,6', '#fff0b0').dots('3,8 6,9 10,9 13,8', '#e0b04a') }),
  myco_turf: soft(['#7a7ae0', '#4a4488', '#38336c'], p => { p.dots('5,4 10,4', '#9ff0e0').dots('8,6 3,9 12,10', '#c8a0ff') }),
  prism_rock: soft(['#cfc8f0', '#9a90cc', '#7a70b0'], p => { p.line(2, 9, 6, 12, '#a9f0ff').line(10, 12, 13, 8, '#ffb8e0'); p.dots('7,3 8,3', '#ffffff') }),
  ash_sand: soft(['#9a8f92', '#776c72', '#5c525a'], p => { p.dots('5,4 10,5', '#b8aeb0').dots('4,10 12,11', '#ff8a4a') }),
  ice: soft(['#e6fbff', '#a9def0', '#84c0e0'], p => { p.line(4, 5, 8, 3, '#ffffff').line(3, 8, 5, 12, '#d8f5ff').line(11, 12, 13, 8, '#c4ecfa') }),
  bamboo_wall: soft(['#cfe08a', '#9dbb5a', '#7a9a4a'], p => { for (const x of [3, 5, 10, 12]) p.line(x, 7, x, 13, '#5f7d3a'); p.line(2, 10, 7, 12, '#d9654f').line(9, 12, 14, 10, '#b8484a') }),
  crystal_block: soft(['#f0ffff', '#8fe0ff', '#8f9af0'], p => { p.poly([5, 4, 8, 3, 10, 5, 8, 6], '#ffffff'); p.line(3, 8, 6, 12, '#d8f8ff').line(10, 12, 13, 8, '#c0c8ff') }),
  shroom_block: soft(['#f08a7a', '#d05a6a', '#a84060'], p => { p.fill(5, 4, 2, 1, '#fff0d2').fill(9, 5, 2, 1, '#fff0d2').fill(3, 9, 2, 2, '#fff0d2').fill(11, 10, 2, 2, '#f0d0c0') }),
  shroom_stem: soft(['#fff4e0', '#e6d2ba', '#c8b0a0'], p => { p.line(3, 8, 3, 12, '#d0b8a2').line(6, 9, 6, 13, '#d0b8a2').line(10, 10, 10, 13, '#a99088') }),
  palm_log: p => { p.poly([1, 6, 10, 1, 14, 4, 14, 9, 6, 14.4, 2, 12], (x, y) => ((x + y * 2) % 5 < 1 ? '#8a6a4a' : '#c8a070')); p.fill(2, 7, 4, 6, '#f0dcb4').fill(3, 9, 2, 2, '#c8a070'); },
  hide: p => { p.poly([3, 2, 6, 4, 10, 4, 13, 2, 14, 5, 12, 8, 14, 13, 10, 12, 8, 14.6, 6, 12, 2, 13, 4, 8, 2, 5], (x, y) => (y < 6 ? '#c9935f' : x > 9 ? '#8a5a3c' : '#a9754a')); p.dots('6,7 9,9 7,10', '#7a4a34'); },
  feather: p => { p.poly([12, 1, 14.6, 4, 9, 11, 5, 13, 5, 9], (x, y) => (x + y < 15 ? '#ffffff' : x > 9 ? '#a9c0dc' : '#d5e2f0')); p.line(2, 15, 13, 2, '#7f93b4'); p.dots('8,9 11,7', '#7f93b4'); },
  horn: p => { p.poly([2, 14, 2, 9, 6, 8, 10, 5, 12, 1, 14.6, 3, 13, 9, 8, 13], (x, y) => ((x + y) % 4 === 0 ? '#c9ad84' : x < 6 ? '#f6ead0' : '#e0c8a0')); p.fill(1, 9, 3, 5, '#8a5a3c'); },
  shell: p => { p.poly([8, 14.6, 1, 8, 2, 4, 5, 2, 11, 2, 14, 4, 15, 8], (x, y) => (y < 5 ? '#ffe6da' : '#f0b0a4')); for (const x of [3, 6, 9, 12]) p.line(x, 4, 8, 13, '#d0808a'); p.fill(6, 13, 4, 2, '#c06a7a'); },
  moonfluff: p => { p.fill(3, 5, 10, 7, '#dfe8ff').fill(5, 3, 6, 11, '#eef4ff').fill(5, 4, 4, 3, '#ffffff').fill(9, 10, 4, 3, '#a9b8ec'); p.dots('2,3 13,3 1,12 14,13', '#c8d4ff'); },
  stardust: p => { p.poly([8, 1, 9.6, 6.4, 15, 8, 9.6, 9.6, 8, 15, 6.4, 9.6, 1, 8, 6.4, 6.4], (x, y) => (Math.abs(x - 8) + Math.abs(y - 8) < 3 ? '#ffffff' : '#ffe08a')); p.dots('3,3 12,3 4,12 13,12', '#a9f0ff').dots('2,6 11,14', '#ffb8e0'); },
  silk: p => { p.fill(3, 2, 10, 2, '#a5674e').fill(3, 12, 10, 2, '#8a5650').fill(4, 4, 8, 8, '#eef0fa'); for (const y of [5, 7, 9, 11]) p.line(4, y, 11, y - 1, '#b9c0dc'); p.line(12, 8, 15, 14, '#dfe4f4'); },
  stinger: p => { p.poly([2, 14, 1, 9, 5, 5, 9, 5, 11, 1, 14.6, 1, 11, 8, 7, 12], (x, y) => (x + y < 13 ? '#f0a94e' : '#b8662c')); p.fill(11, 1, 3, 2, '#5a2f2c'); p.dots('12,4 13,5', '#a6f07a'); },
  frost_heart: p => { p.poly([8, 15, 1, 8, 1, 4, 4, 2, 8, 4, 12, 2, 15, 4, 15, 8], (x, y) => (x + y < 10 ? '#e6fbff' : x > 9 ? '#5aa8e0' : '#8fdcff')); p.line(5, 4, 8, 9, '#ffffff').line(8, 9, 7, 13, '#ffffff').line(8, 9, 12, 6, '#c4f0ff'); },
  stone_heart: p => { p.poly([8, 15, 1, 8, 1, 4, 4, 2, 8, 4, 12, 2, 15, 4, 15, 8], (x, y) => (x + y < 10 ? '#b4c0d6' : x > 9 ? '#64739a' : '#8593b4')); p.line(5, 6, 8, 8, '#ffce5c').line(8, 8, 7, 12, '#ffce5c').line(8, 8, 11, 6, '#ffb04a'); p.dots('3,4 4,3', '#7fae7e'); },
  wing: p => { p.poly([1, 3, 5, 1, 14, 4, 15, 10, 12, 8, 11, 13, 8, 9, 6, 14, 4, 8], (x, y) => (y < 5 ? '#8d6fa8' : '#5e4478')); p.line(3, 3, 12, 8, '#b898d0').line(3, 3, 10, 12, '#46325c').line(3, 3, 6, 13, '#46325c'); },
  resin: p => { p.poly([8, 1, 13, 8, 12, 13, 8, 15, 4, 13, 3, 8], (x, y) => (x + y < 12 ? '#ffe08a' : x > 9 ? '#c9682a' : '#f0a03c')); p.fill(6, 6, 2, 3, '#fff6d0').fill(9, 10, 2, 2, '#8a4a2a'); },
  crystal_shard: p => { p.poly([6, 1, 10, 4, 9, 14, 5, 14.6, 3, 6], x => (x < 6 ? '#e6fbff' : x < 8 ? '#a9e4ff' : '#7f9af0')); p.poly([11, 6, 14, 9, 12, 14.6, 9.6, 14], '#c0a8ff'); p.line(6, 3, 6, 11, '#ffffff'); },
  bamboo: p => { for (const [x, a, b] of [[3, '#cfe08a', '#8fae4e'], [7, '#b8d070', '#7a9a44'], [11, '#cfe08a', '#8fae4e']] as const) { p.fill(x, 1, 3, 14, a).fill(x + 2, 1, 1, 14, b); for (const y of [4, 9, 13]) p.fill(x, y + (x & 1), 3, 1, '#5f7d3a'); } p.line(10, 4, 14, 1, '#5fab78'); },
  spore: p => { p.ell(8, 9, 5, 4, ['#d8c8ff', '#a98ae0', '#7a5ab8', '#5a4090']); p.dots('3,3 7,2 12,3 14,7 1,8 5,5 10,4', '#9ff0e0').dots('6,8 9,10 11,8', '#f0e6ff'); },
  meat: p => { p.poly([2, 6, 6, 2, 12, 3, 14, 8, 11, 13, 5, 13, 2, 10], (x, y) => (x + y < 11 ? '#f08a8a' : x > 10 ? '#a83a4a' : '#d85a62')); p.fill(6, 6, 4, 3, '#ffd8cc').fill(7, 7, 2, 1, '#f6f0e6'); p.line(3, 11, 6, 13, '#ffe6da'); },
  poultry: p => { p.poly([2, 5, 6, 2, 11, 4, 12, 9, 8, 12, 3, 10], (x, y) => (x + y < 10 ? '#ffd8c0' : '#f0b09a')); p.line(10, 10, 14, 14, '#fff6e6').line(11, 10, 14, 13, '#e6d2ba'); p.fill(13, 12, 2, 1, '#fff6e6').fill(12, 14, 2, 1, '#fff6e6'); },
  egg: p => { p.poly([8, 1, 11, 4, 13, 9, 11, 14, 5, 14, 3, 9, 5, 4], (x, y) => (x + y < 12 ? '#ffffff' : x > 9 ? '#d8c4a8' : '#f4e6cc')); p.dots('6,7 10,10 8,12 9,5', '#c9a07a'); },
  milk: p => { p.fill(5, 1, 6, 2, '#a5674e').poly([5, 3, 11, 3, 13, 6, 13, 15, 3, 15, 3, 6], (x, y) => (x < 5 ? '#ffffff' : x > 10 ? '#b9cce0' : '#eef4fb')); p.fill(4, 9, 8, 3, '#7fb0e0').fill(6, 10, 4, 1, '#ffffff'); },
  honey: p => { p.fill(4, 1, 8, 2, '#d9b48a').poly([3, 4, 13, 4, 14, 7, 13, 15, 3, 15, 2, 7], (x, y) => (y < 6 ? '#ffe6a0' : x < 5 ? '#ffd45e' : x > 10 ? '#d8862c' : '#f6b03c')); p.fill(5, 8, 6, 4, '#fff0d2').fill(7, 9, 2, 2, '#d8862c'); p.line(12, 3, 12, 6, '#ffce5c'); },
  truffle: p => { p.poly([3, 6, 7, 3, 12, 4, 14, 9, 11, 13, 5, 13, 2, 10], (x, y) => ((x * 3 + y * 5) % 7 < 2 ? '#8a6a5a' : x + y < 12 ? '#6e5048' : '#4a3438')); p.fill(8, 7, 3, 3, '#e0c8a8').line(8, 8, 10, 9, '#8a6a5a'); },
  coconut: p => { p.fill(3, 4, 10, 9, '#8a5a3c').fill(4, 3, 8, 11, '#8a5a3c').fill(4, 4, 4, 4, '#a9754a').fill(10, 9, 3, 4, '#6a4030'); p.fill(6, 8, 6, 5, '#fffaf0').fill(7, 9, 4, 3, '#cfeef0'); p.dots('5,6 7,5', '#5a3428'); },
  mango: p => { p.poly([4, 5, 9, 2, 13, 5, 13, 10, 9, 14, 4, 13, 2, 9], (x, y) => (x + y < 11 ? '#ffd45e' : x > 9 && y > 7 ? '#e0553c' : '#ff9a3c')); p.line(9, 3, 11, 0, '#6e4038').fill(10, 1, 4, 2, '#5fab78'); p.dots('5,7 6,6', '#fff6d0'); },
  starfruit: p => { p.poly([8, 0.6, 10, 5.4, 15, 6, 11.4, 9.6, 12.4, 15, 8, 12.4, 3.6, 15, 4.6, 9.6, 1, 6, 6, 5.4], (x, y) => (Math.abs(x - 8) + Math.abs(y - 8) < 3 ? '#fffbe0' : x + y < 15 ? '#fff07a' : '#e0b83c')); p.fill(7, 7, 2, 2, '#a9d060'); },
  frostberry: p => { for (const [x, y] of [[2, 6], [8, 5], [5, 10]] as const) p.fill(x, y, 5, 5, '#6fa8f0').fill(x, y, 3, 2, '#d8f4ff').fill(x + 3, y + 3, 2, 2, '#4a70c8'); p.line(5, 5, 8, 1, '#4f9a78').line(10, 4, 8, 1, '#4f9a78').fill(8, 0, 4, 2, '#8fdcc0'); },
  pumpkin: p => { p.fill(1, 6, 14, 7, '#f0913c').fill(3, 5, 10, 9, '#ff9f4a').fill(5, 5, 2, 9, '#ffb45e').fill(9, 5, 1, 9, '#c9682a').fill(12, 6, 3, 7, '#d8762c').fill(3, 6, 1, 7, '#d8762c'); p.fill(7, 2, 2, 3, '#4f9a5a').fill(9, 2, 3, 1, '#7fc07a'); },
  glowcap: p => { p.fill(3, 3, 10, 4, '#6ff0dc').fill(2, 5, 12, 3, '#3fc0c8').fill(4, 3, 4, 2, '#e6fff8').fill(6, 8, 4, 6, '#e6e0ff').fill(9, 8, 1, 6, '#a99ad8').fill(5, 13, 6, 2, '#5a4a90'); p.dots('5,6 9,5 12,6', '#fff6c9'); },
  steak: p => { p.poly([2, 6, 6, 2, 12, 3, 14, 8, 11, 13, 5, 13, 2, 10], (x, y) => (x + y < 11 ? '#c9764a' : x > 10 ? '#6a3428' : '#96523a')); p.line(4, 9, 9, 4, '#5a2a24').line(6, 11, 12, 5, '#5a2a24'); p.fill(6, 7, 2, 2, '#ffe0b0'); p.dots('3,1 9,0 12,1', '#e6e0f0'); },
  roast_poultry: p => { p.poly([2, 5, 6, 2, 11, 4, 12, 9, 8, 12, 3, 10], (x, y) => (x + y < 10 ? '#f0b05a' : x > 8 ? '#a85a2c' : '#d0803c')); p.line(10, 10, 14, 14, '#fff6e6').line(11, 10, 14, 13, '#e6d2ba'); p.fill(13, 12, 2, 1, '#fff6e6'); p.dots('5,5 8,7', '#fff0b0'); },
  omelette: p => { p.poly([1, 9, 4, 5, 11, 4, 15, 8, 13, 13, 4, 13], (x, y) => (y < 7 ? '#fff0a0' : y > 11 ? '#d89a3c' : '#ffd45e')); p.fill(5, 7, 2, 2, '#5fab78').fill(9, 9, 2, 2, '#e0553c').fill(11, 7, 1, 1, '#5fab78'); },
  hunter_stew: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? '#c98f5f' : x > 10 ? '#7a4a46' : '#a5674e')); p.fill(2, 5, 12, 3, '#96523a').fill(3, 5, 6, 1, '#c9764a'); p.fill(4, 6, 3, 2, '#d85a4a').fill(8, 5, 2, 2, '#ffc04e').fill(11, 6, 2, 1, '#8fc686'); p.dots('5,2 5,1 10,2 11,1', '#e6e0f0'); },
  fruit_bowl: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? '#fff6e6' : x > 10 ? '#cdb8aa' : '#eadccb')); p.fill(2, 5, 12, 3, '#ffd45e').fill(3, 5, 6, 1, '#ff9a3c'); p.fill(3, 3, 3, 3, '#ff9a3c').fill(7, 2, 3, 4, '#fffaf0').fill(11, 4, 2, 2, '#e84d6b').fill(6, 5, 2, 1, '#8fc686'); },
  glow_soup: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? '#8a7ad0' : x > 10 ? '#40346c' : '#5a4a90')); p.fill(2, 5, 12, 3, '#6ff0dc').fill(3, 5, 6, 1, '#c8fff4'); p.fill(5, 5, 2, 2, '#ffffff').fill(9, 6, 2, 1, '#3fc0c8'); p.dots('4,2 8,1 12,3', '#9ff0e0'); },
  frost_sorbet: p => { p.poly([1.5, 7, 14.5, 7, 13, 12, 10, 14.5, 6, 14.5, 3, 12], x => (x < 5 ? '#d8f4ff' : x > 10 ? '#7fa8d8' : '#a9d4f0')); p.fill(2, 5, 12, 3, '#a9c8ff').fill(3, 5, 6, 1, '#eaf6ff'); p.fill(4, 3, 7, 4, '#8fb4ff').fill(5, 2, 4, 2, '#d8e8ff').fill(9, 1, 2, 2, '#4a70c8').line(12, 1, 11, 5, '#e0b074'); },
  cheese: p => { p.poly([1, 9, 12, 3, 15, 8, 15, 13, 1, 13], (x, y) => (y < 9 ? '#ffe890' : '#f6c04a')); p.fill(4, 10, 2, 2, '#d8983c').fill(9, 9, 3, 2, '#d8983c').fill(11, 6, 2, 1, '#e8c05a'); },
  honey_cake: p => { p.fill(2, 7, 12, 7, '#e0a85e').fill(2, 9, 12, 1, '#fff0d2').fill(2, 12, 12, 2, '#b8783c').fill(2, 5, 12, 3, '#ffc83c').fill(3, 8, 2, 2, '#ffc83c').fill(9, 8, 2, 3, '#ffc83c'); p.fill(7, 2, 2, 3, '#e84d6b').dots('4,5 5,5', '#fff6c9'); },
  gel_jelly: p => { p.fill(3, 6, 10, 7, '#5fd8a8').fill(4, 4, 8, 3, '#8ff0c8').fill(5, 5, 3, 2, '#e6fff4').fill(10, 8, 3, 5, '#3aa784').fill(1, 13, 14, 2, '#eadccb'); p.fill(6, 9, 2, 2, '#e84d6b').fill(9, 10, 1, 1, '#e84d6b').fill(7, 2, 2, 2, '#e84d6b'); },
  truffle_roast: p => { p.fill(1, 12, 14, 2, '#e6ddf0').poly([2, 10, 4, 5, 10, 4, 14, 8, 13, 12, 3, 12], (x, y) => (x + y < 12 ? '#d8803c' : '#8f4a30')); p.fill(5, 6, 2, 2, '#4a3438').fill(9, 6, 2, 2, '#4a3438').fill(7, 9, 2, 2, '#4a3438'); p.line(3, 9, 12, 7, '#ffd45e').dots('2,2 7,1 12,2', '#ffe08a'); },
  pumpkin_pie: p => { p.poly([1, 8, 15, 8, 13, 13, 3, 13], (x, y) => (x % 3 === 0 ? '#b07a48' : y < 10 ? '#f0c98a' : '#d3a063')); p.fill(2, 5, 12, 3, '#ff9a3c').fill(3, 5, 6, 1, '#ffc06a').fill(6, 4, 4, 2, '#fffaf0').fill(7, 3, 2, 1, '#fffaf0'); },
  crab_claws: p => { p.poly([2, 3, 6, 1, 8, 4, 6, 8, 3, 8], '#ff7a4a').poly([9, 5, 13, 3, 15, 7, 12, 11, 9, 10], '#e0553c'); p.fill(4, 3, 2, 2, null).fill(12, 6, 2, 1, null); p.line(4, 8, 6, 12, '#c84b36').line(11, 10, 9, 13, '#c84b36'); p.fill(3, 12, 10, 3, '#ffe890').fill(3, 12, 6, 1, '#fff8d0'); },
  seed_pumpkin: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#ffb45e' : '#c9682a')); },
  seed_frostberry: p => { p.poly([4, 5, 11, 5, 14, 9, 13, 14, 3, 14, 1.4, 9], x => (x < 5 ? '#f0dcb8' : x > 10 ? '#b8946a' : '#dcbf94')); p.poly([5, 5, 4, 1, 7, 2.4, 8, 1, 11, 2, 10, 5], '#dcbf94'); p.fill(4, 5, 8, 1, '#d9654f'); p.poly([7.5, 7, 10, 10, 7.5, 13, 5, 10], (x, y) => (x + y < 17 ? '#d8f4ff' : '#4a70c8')); },
  beehive: p => { p.poly([1, 5, 8, 0.6, 15, 5], '#a5674e'); p.fill(3, 5, 10, 9, '#f0c060').fill(10, 5, 3, 9, '#c98f3c').fill(3, 7, 10, 1, '#b8783c').fill(3, 10, 10, 1, '#b8783c').fill(6, 11, 4, 2, '#4a3034').fill(2, 14, 12, 1, '#7a4a46'); p.dots('1,9 14,8 13,3', '#ffce5c'); },
  trough: p => { p.poly([1, 6, 15, 6, 13, 12, 3, 12], (_x, y) => (y < 8 ? '#d6a264' : '#a5674e')); p.fill(3, 4, 10, 3, '#ffe2a8').fill(4, 3, 3, 1, '#fff0d2').fill(9, 3, 2, 1, '#e8c07a').fill(3, 12, 2, 3, '#7a4a46').fill(11, 12, 2, 3, '#7a4a46'); },
  hide_rug: p => { p.poly([1, 4, 4, 5, 8, 3, 12, 5, 15, 4, 13, 8, 15, 12, 11, 11, 8, 13.6, 5, 11, 1, 12, 3, 8], (x, y) => (Math.abs(x - 8) + Math.abs(y - 8) < 4 ? '#e8c8a0' : '#a9754a')); p.dots('5,7 10,9 8,6', '#7a4a34'); },
  crystal_lamp: p => { p.fill(4, 13, 8, 2, '#5a4a6a').fill(5, 12, 6, 1, '#8593b4'); p.poly([8, 1, 11, 5, 10, 12, 6, 12, 5, 5], x => (x < 7 ? '#ffffff' : x < 9 ? '#a9f0ff' : '#7f9af0')); p.poly([3, 6, 5, 8, 5, 12, 3, 12], '#c0a8ff').poly([13, 6, 11, 8, 11, 12, 13, 12], '#8fe0ff'); },
  silk_net: p => { p.fill(1, 1, 14, 2, '#a5674e'); for (const x of [2, 5, 8, 11, 13]) p.line(x, 3, x, 12 + (x % 3), '#dfe4f4'); for (const y of [5, 8, 11]) p.line(2, y, 13, y + 1, '#b9c0dc'); p.dots('5,6 8,9 11,6', '#a9f0ff'); },
  skull_post: p => { p.fill(7, 9, 2, 6, '#8a5650').fill(5, 14, 6, 1, '#7484a8'); p.fill(4, 1, 8, 6, '#f4ecd8').fill(5, 7, 6, 2, '#d8c8ac').fill(5, 3, 2, 2, '#3a2a40').fill(9, 3, 2, 2, '#3a2a40').fill(7, 6, 2, 1, '#3a2a40'); p.line(2, 10, 13, 10, '#e0c8a0').dots('5,3 9,3', '#ffb648'); },
  armor_fur: p => { p.poly([1, 4, 4, 2, 6, 3, 9, 3, 11, 2, 14, 4, 13, 8, 11, 7, 11, 14, 4, 14, 4, 7, 2, 8], x => (x < 6 ? '#b08a68' : x > 9 ? '#5a4034' : '#8a6a50')); p.fill(7, 4, 1, 9, '#f2e6d4').fill(4, 11, 7, 1, '#5a4034').fill(5, 2, 5, 2, '#f2e6d4'); },
  armor_royal: p => { p.poly([1, 4, 4, 2, 6, 3, 9, 3, 11, 2, 14, 4, 13, 8, 11, 7, 11, 14, 4, 14, 4, 7, 2, 8], x => (x < 6 ? '#ffffff' : x > 9 ? '#b9c4d8' : '#e9edf6')); p.fill(7, 4, 1, 9, '#ffd866').fill(5, 7, 5, 1, '#ffd866').fill(4, 12, 7, 2, '#2f5cb0').fill(1, 4, 3, 1, '#ffd866').fill(12, 4, 3, 1, '#ffd866'); },
  armor_crystal: p => { p.poly([1, 4, 4, 2, 6, 3, 9, 3, 11, 2, 14, 4, 13, 8, 11, 7, 11, 14, 4, 14, 4, 7, 2, 8], x => (x < 6 ? '#dff4ff' : x > 9 ? '#3f4a9a' : '#7f9af0')); p.fill(7, 4, 1, 9, '#a9f0ff').fill(4, 11, 7, 1, '#3f4a9a').fill(5, 2, 5, 2, '#a9f0ff'); },
  s_spring: p => { for (const [x, y] of [[8, 3], [4, 6], [12, 6], [6, 11], [10, 11]] as const) p.fill(x - 2, y - 1, 4, 4, '#ff9ac0').fill(x - 1, y - 1, 2, 1, '#ffd0de'); p.fill(6, 6, 4, 4, '#ffe08a') },
  s_summer: p => { p.fill(4, 4, 8, 8, '#ffce5c').fill(5, 5, 4, 3, '#fff6c9'); p.fill(7, 0, 2, 2, '#ffb04a').fill(7, 14, 2, 2, '#ffb04a').fill(0, 7, 2, 2, '#ffb04a').fill(14, 7, 2, 2, '#ffb04a').fill(2, 2, 2, 2, '#ff9a3c').fill(12, 2, 2, 2, '#ff9a3c').fill(2, 12, 2, 2, '#ff9a3c').fill(12, 12, 2, 2, '#ff9a3c') },
  s_autumn: p => { p.poly([8, 1, 11, 4, 14, 4, 13, 8, 15, 10, 9, 12, 7, 12, 1, 10, 3, 8, 2, 4, 5, 4], (x, y) => (x + y < 13 ? '#ffb04a' : '#d8582a')); p.line(8, 4, 8, 15, '#8a3a24').line(8, 9, 12, 6, '#8a3a24').line(8, 9, 4, 6, '#8a3a24') },
  s_winter: p => { p.line(8, 1, 8, 15, '#ffffff').line(1, 8, 15, 8, '#ffffff').line(3, 3, 13, 13, '#a9def0').line(13, 3, 3, 13, '#a9def0'); p.fill(7, 7, 2, 2, '#6fa8f0'); p.dots('6,3 10,3 6,13 10,13 3,6 3,10 13,6 13,10', '#d8f4ff') },
  s_starveil: p => { p.fill(2, 2, 12, 12, '#2a2f6e').fill(3, 1, 10, 14, '#2a2f6e').fill(1, 3, 14, 10, '#2a2f6e'); p.line(1, 9, 14, 4, '#6ff0dc').line(2, 11, 14, 7, '#a98ae0'); p.dots('4,4 9,3 12,10 6,12 3,7 10,12', '#ffffff').fill(7, 6, 3, 3, '#ffe08a') },
  /* 3.0 furniture */
  chair: p => { p.line(3, 1, 4, 14, '#7a4a46').line(4, 1, 5, 9, '#8a5650').line(9, 1, 9, 9, '#7a4a46'); p.fill(4, 3, 5, 3, '#e0ac74').fill(4, 5, 5, 1, '#b27a56').set(6, 4, '#ffce5c'); p.poly([4, 8, 11, 8, 13, 11, 5, 11], '#d9654f').fill(5, 11, 8, 1, '#a5674e'); p.line(12, 12, 13, 14, '#7a4a46').line(6, 12, 6, 14, '#7a4a46').line(10, 12, 10, 13, '#6e4444'); },
  stool: p => { p.ell(7.5, 5, 5.6, 2.8, ['#7fd0c4', '#4fa39c', '#3f8f8c', '#2f6f76']); p.fill(3, 7, 9, 1, '#a5674e'); p.line(4, 8, 2, 14, '#8a5650').line(11, 8, 13, 14, '#7a4a46').line(7, 8, 7, 14, '#8a5650').line(8, 8, 8, 14, '#6e4444'); },
  roundtable: p => { p.ell(7.5, 6, 6.8, 3.2, ['#f0c898', '#d6a264', '#b27a56', '#8a5650']); p.ell(7.5, 5.6, 4, 1.7, ['#fffaf0', '#fff0d2', '#fff0d2', '#d8c1a0']); p.fill(7, 9, 2, 4, '#8a5650').fill(5, 13, 6, 1, '#7a4a46').dots('4,14 11,14', '#7a4a46'); p.fill(7, 2, 2, 3, '#3f9c94').dots('6,1 9,1', '#ff9ac0').set(8, 0, '#ffe08a'); },
  shelf: p => { p.poly([2, 3, 8, 0.6, 14, 3], '#b27a56'); p.fill(2, 3, 12, 12, '#8a5650').fill(3, 4, 10, 4, '#4e3038').fill(3, 9, 10, 5, '#4e3038').fill(2, 8, 12, 1, '#c98f5f').fill(2, 14, 12, 1, '#c98f5f'); ['#d9654f', '#3f9c94', '#e8a040', '', '#7d63b4', '#fff0d2', '#4f6fae'].forEach((c, i) => { if (c) p.fill(3 + i, 4 + (i % 3 === 1 ? 1 : 0), 1, 4 - (i % 3 === 1 ? 1 : 0), c); }); p.fill(11, 5, 2, 3, '#ffce5c'); ['#f0a0a8', '#4f6fae', '#fff0d2', '#d9654f'].forEach((c, i) => p.fill(7 + i, 10 + (i & 1), 1, 4 - (i & 1), c)); p.fill(4, 11, 2, 3, '#3f9c94'); },
  rug: p => { p.ell(7.5, 8.4, 7, 4.6, ['#e8866a', '#d9654f', '#c04f48', '#8f3a40']); p.ell(7.5, 8.4, 5.2, 3.2, ['#fffaf0', '#fff0d2', '#fff0d2', '#d8c1a0']); p.ell(7.5, 8.4, 3.8, 2.2, ['#e8866a', '#d9654f', '#d9654f', '#b04048']); p.fill(6, 8, 4, 1, '#3f9c94').fill(7, 7, 2, 3, '#3f9c94'); p.dots('0,6 0,10 15,6 15,10 3,13 7,14 11,13', '#fff0d2'); },
  flowerpot: p => { p.poly([3, 9, 13, 9, 11.4, 15, 4.6, 15], x => (x < 6 ? '#f0a88a' : x > 9 ? '#a85a4c' : '#c9775c')); p.fill(3, 8, 10, 2, '#fff0d2').fill(3, 9, 10, 1, '#d8c1a0'); p.line(7, 7, 5, 4, '#4f9a78').line(8, 7, 11, 4, '#4f9a78').line(8, 7, 8, 3, '#5fae84'); for (const [x, y, c] of [[4, 3, '#ff9ac0'], [11, 3, '#ffd45e'], [8, 1, '#fff1f4']] as const) p.fill(x - 1, y, 3, 1, c).fill(x, y - 1, 1, 3, c).set(x, y, '#ffe08a'); },
  planter: p => { p.poly([1, 8, 15, 8, 14, 14, 2, 14], (_x, y) => (y < 10 ? '#e0ac74' : '#c98f5f')); p.fill(2, 13, 12, 1, '#8a5650'); p.dots('4,11 5,10 5,12 6,11 10,11 11,10 11,12 12,11', '#3f9c94'); p.ell(4.4, 5.8, 2.8, 2.6, R.green); p.ell(10.8, 5.8, 2.8, 2.6, R.green); p.ell(7.6, 5, 2.8, 2.8, R.green); p.dots('4,4 8,2 11,4', '#ff9ac0').dots('6,6 9,5 13,6', '#ffd45e'); },
  banner: p => { p.line(7, 1, 7, 15, '#7a4a46').line(8, 1, 8, 15, '#8a5650'); p.fill(2, 2, 12, 1, '#a5674e'); p.poly([3, 3, 13, 3, 13, 10, 10, 11, 8, 14, 6, 11, 3, 10], x => (x < 6 ? '#e8866a' : x > 10 ? '#b04048' : '#d9654f')); p.fill(3, 4, 10, 1, '#ffe6a8'); p.poly([8, 5, 10, 8, 8, 10.6, 6, 8], '#ffe6a8').set(7, 8, '#d9654f'); p.dots('7,0 8,0', '#ffce5c'); },
  lamppost: p => { p.line(5, 14, 5, 4, '#5a4a6a').line(6, 14, 6, 4, '#7d6a90').line(5, 3, 7, 1, '#5a4a6a').line(7, 1, 10, 1, '#7d6a90').line(11, 2, 11, 3, '#5a4a6a'); p.fill(3, 13, 6, 2, '#8593b4').fill(3, 14, 6, 1, '#5f6e94'); p.fill(5, 8, 2, 1, R.gold[1]); p.poly([9, 5, 11, 3.6, 13.4, 5, 14, 8, 11.4, 10, 8.6, 8], (x, y) => (Math.abs(x - 11) + Math.abs(y - 6) < 2 ? '#fff6c9' : '#ffce5c')); },
  stringpost: p => { p.line(3, 15, 3, 2, '#8a5650').line(4, 15, 4, 2, '#7a4a46'); p.dots('3,1 4,1', '#ffce5c'); p.line(4, 3, 7, 6, '#5a4a6a').line(7, 6, 11, 6, '#5a4a6a').line(11, 6, 15, 3, '#5a4a6a'); for (const [x, y, c] of [[6, 6, '#ffb648'], [9, 7, '#ff9ac0'], [12, 6, '#8fe0d8']] as const) p.fill(x, y, 2, 3, c).set(x, y, '#fff6e0'); p.fill(2, 14, 4, 1, '#7484a8'); },
  bench: p => { p.fill(2, 3, 12, 2, '#d6a264').fill(1, 6, 14, 2, '#c08a58'); p.poly([2, 9, 14, 9, 15, 11, 1, 11], '#e0b074'); p.fill(1, 11, 14, 1, '#8a5650'); for (const x of [2, 12]) p.line(x, 3, x, 14, '#5f6e94').line(x + 1, 12, x + 1, 14, '#7484a8'); p.fill(4, 8, 4, 2, '#e58a7a'); },
  easel: p => { p.line(8, 0, 3, 15, '#8a5650').line(8, 0, 13, 15, '#7a4a46').line(8, 1, 8, 13, '#6e4444'); p.fill(3, 3, 10, 8, '#fff3e0').fill(4, 4, 8, 6, '#8fc8dc').fill(4, 8, 8, 2, '#6bab80'); p.poly([5, 8, 7, 5, 9.6, 8], '#7484a8'); p.set(10, 5, '#ffd45e'); p.fill(2, 11, 12, 1, '#a5674e'); },
  statue: p => { p.fill(3, 13, 9, 2, '#8593b4').fill(4, 12, 7, 1, '#a3afc8'); p.poly([5, 12, 6, 6, 9, 6, 10.4, 12], x => (x < 7 ? '#eef1f8' : '#c3cbdd')); p.ell(7.4, 4, 2.2, 2.4, ['#ffffff', '#e6eaf4', '#c3cbdd', '#a3afc8']); p.line(10, 7, 12, 5, '#d5dbea').line(12, 5, 12, 4, '#c3cbdd'); p.fill(11, 1, 3, 3, '#ffce5c').set(12, 2, '#fff6c9').set(12, 0, '#e8b04a'); },
  haystack: p => { p.poly([1, 14, 2, 9, 5, 4, 8, 2, 11, 4, 14, 9, 15, 14], (x, y) => ((x * 3 + y * 5) % 7 === 0 ? '#b8834e' : x < 6 ? '#ffe6ac' : x > 10 ? '#d3a063' : '#efc97e')); p.fill(3, 7, 10, 1, '#d9654f').fill(3, 8, 10, 1, '#b04048'); p.line(9, 4, 13, 0, '#8a5650'); },
  potrack: p => { p.fill(1, 1, 14, 2, '#a5674e').fill(1, 1, 14, 1, '#c98f5f'); for (const [x, y, r] of [[3, 8, R.copper], [8, 9, R.navy], [12, 7, R.gold]] as const) { p.line(x, 3, x, y - 2, '#474360'); p.ell(x, y, 2.4, 2.2, r as Ramp); } p.line(1, 3, 1, 14, '#7a4a46').line(14, 3, 14, 14, '#7a4a46'); },
  windchime: p => { p.line(7, 0, 7, 1, '#474360'); p.poly([7.5, 1, 13, 5, 2, 5], x => (x < 7 ? '#7fd0c4' : '#3f9c94')); p.fill(2, 5, 11, 1, R.gold[1]); for (const [x, h] of [[3, 6], [5, 8], [9, 7], [11, 5]] as const) p.fill(x, 6, 1, h, '#cfe4ee').fill(x + 1, 6, 1, h, '#8fb0c8'); p.line(7, 6, 7, 11, '#474360'); p.fill(6, 12, 3, 2, '#ff9ac0'); },

  /* glyphs */
  heart: heart(10), heart_half: heart(5), heart_empty: heart(0),
  stamina: p => { p.poly([10, 1, 3, 9, 7, 9, 5.5, 15, 13, 6.4, 8.6, 6.4], (x, y) => (x + y < 11 ? '#eaffc0' : x + y > 16 ? '#5fb04c' : '#a8e05f')); },
  hand: p => { p.grid(3, 1, ['..aa......', '..ab.aa...', '..abaabaa.', '..abababab', '..abababab', 'aaabbbbbbb', 'abbbbbbbbc', '.abbbbbbbc', '.abbbbbbbc', '..bbbbbbcc', '..bbbbbbc.', '...bbbbcc.'], { a: '#ffe6c9', b: '#eab68c', c: '#c08560' }); },
  dodge: p => { p.poly([5, 2, 10, 2, 10, 8, 14, 10, 14, 13, 5, 13], (x, y) => (y > 11 ? '#5b4038' : x < 7 ? R.crust[0] : x > 10 ? R.crust[2] : R.crust[1])); p.fill(5, 3, 5, 1, '#fff6e0'); p.fill(1, 5, 3, 1, '#fff6e0').fill(2, 8, 2, 1, '#fff6e0').fill(1, 11, 3, 1, '#fff6e0'); },
  jump: p => { p.poly([8, 1, 14, 7.4, 10, 7.4, 10, 11, 6, 11, 6, 7.4, 2, 7.4], x => (x < 7 ? '#ffffff' : x > 9 ? '#bccfe6' : '#e8f1fb')); p.fill(4, 13, 8, 1, '#8fa7cb'); },
  bag: p => { p.fill(6, 1, 4, 1, R.wood[2]).dots('5,2 10,2 5,3 10,3', R.wood[2]); p.box(3, 4, 10, 10, R.wood); p.fill(3, 4, 10, 4, R.wood[0]).fill(3, 8, 10, 1, R.wood[3]); p.box(6, 7, 4, 3, R.gold); p.fill(1, 8, 2, 5, R.wood[2]).fill(13, 8, 2, 5, R.wood[2]); },
  map: p => { p.poly([1, 3, 6, 1.6, 6, 13, 1, 14.4], R.paper[0]).poly([6, 1.6, 10, 3, 10, 14.4, 6, 13], R.paper[2]).poly([10, 3, 15, 1.6, 15, 13, 10, 14.4], R.paper[1]); p.dots('3,11 4,10 6,9 7,9 9,8', R.red[2]); p.dots('11,5 13,5 12,6 11,7 13,7', R.red[1]); p.dots('3,5 4,5 3,6', R.green[1]); },
  turn: p => { for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5); if (d > 3.8 && d < 6.2 && !(a > -1.1 && a < 0.1)) p.set(x, y, y < 7 ? '#ffffff' : '#bccfe6'); } p.poly([9, 0.5, 9, 7.5, 14.6, 4], '#ffce5c'); },
  quest: p => { p.fill(6, 1, 4, 8, R.gold[1]).fill(6, 1, 1, 8, R.gold[0]).fill(9, 1, 1, 8, R.gold[2]).fill(6, 11, 4, 3, R.gold[1]).fill(6, 11, 1, 3, R.gold[0]).fill(6, 13, 4, 1, R.gold[2]); },
  lock: p => { p.fill(5, 2, 6, 1, R.stone[0]).fill(4, 3, 2, 4, R.stone[1]).fill(10, 3, 2, 4, R.stone[2]); p.box(3, 7, 10, 7, R.gold); p.fill(7, 9, 2, 3, INK); },
  sun: p => { p.ell(7.5, 7.5, 3.8, 3.8, R.light); p.dots('7,1 8,1 7,14 8,14 1,7 1,8 14,7 14,8 3,3 12,3 3,12 12,12', '#ffce5c'); },
  moon: p => { for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) if (Math.hypot(x - 7.5, y - 7.5) < 6 && Math.hypot(x - 10.4, y - 5.6) > 4.8) p.set(x, y, x + y < 11 ? '#ffffff' : '#bcd3ff'); p.dots('11,4 13,8', '#ffffff'); },
  point: p => { p.poly([2, 3, 14, 8, 2, 13, 5, 8], (_x, y) => (y < 8 ? R.gold[0] : R.gold[2])); },
  close: p => { p.line(4, 4, 11, 11, '#fff6e0').line(5, 4, 11, 10, '#fff6e0').line(4, 5, 10, 11, '#d8c1a0').line(11, 4, 4, 11, '#fff6e0').line(10, 4, 4, 10, '#fff6e0').line(11, 5, 5, 11, '#d8c1a0'); },
  settings: p => { p.fill(6, 1, 4, 14, R.stone[1]).fill(1, 6, 14, 4, R.stone[1]).fill(3, 3, 10, 10, R.stone[1]).fill(6, 1, 4, 1, R.stone[0]).fill(3, 3, 3, 1, R.stone[0]).fill(3, 12, 10, 1, R.stone[2]).fill(6, 14, 4, 1, R.stone[3]); p.fill(6, 6, 4, 4, INK); },
  shield: p => { p.poly([2, 2, 14, 2, 14, 8, 8, 15, 2, 8], (x, y) => (x < 8 ? R.blue[y < 4 ? 0 : 1] : R.blue[2])); p.fill(7, 3, 2, 9, R.gold[1]).fill(4, 6, 8, 2, R.gold[1]); },
  hammer: p => { slant(p, (u, v) => (u <= 20 && Math.abs(v) <= 1 ? R.wood[v < 0 ? 0 : 1] : null)); slant(p, (u, v) => (u >= 18 && u <= 24 && Math.abs(v) <= 7 ? (u > 22 ? R.stone[0] : v > 4 ? R.stone[3] : R.stone[u > 20 ? 1 : 2]) : null)); },
  skull: p => { p.ell(7.5, 6.6, 5.6, 5.2, R.bone); p.box(5, 10, 6, 4, R.bone); p.fill(4, 6, 3, 3, INK).fill(9, 6, 3, 3, INK).dots('7,10 8,10 6,13 8,13 10,13', INK); },
  star: p => { p.poly([8, 1, 10, 6, 15, 6.4, 11, 9.6, 12.6, 14.6, 8, 11.6, 3.4, 14.6, 5, 9.6, 1, 6.4, 6, 6], (x, y) => (x + y < 13 ? R.gold[0] : x > 9 ? R.gold[2] : R.gold[1])); },
  music: p => { p.fill(6, 2, 7, 2, '#fff6e0').fill(6, 2, 1, 9, '#fff6e0').fill(12, 2, 1, 8, '#fff6e0'); p.ell(4.6, 11.4, 2.2, 1.9, R.blue); p.ell(10.6, 10.4, 2.2, 1.9, R.blue); },
  speaker: p => { p.poly([2, 6, 5, 6, 9, 2, 9, 14, 5, 10, 2, 10], (_x, y) => (y < 7 ? '#ffffff' : '#cdd6e6')); p.line(11, 6, 11, 9, '#ffce5c').line(13, 4, 13, 11, '#ffce5c'); },
  exit: p => { p.box(2, 1, 8, 13, R.wood); p.set(8, 8, R.gold[1]); p.poly([9, 6.4, 12, 6.4, 12, 4, 15, 8, 12, 12, 12, 9.6, 9, 9.6], R.gold[1]); },

  journal: p => { p.box(3, 2, 10, 12, R.red); p.fill(3, 2, 2, 12, R.red[3]); p.fill(6, 4, 6, 1, R.gold[1]).fill(6, 11, 6, 1, R.gold[1]).fill(6, 5, 1, 6, R.gold[2]).fill(11, 5, 1, 6, R.gold[2]); p.poly([9, 5.4, 10.6, 8, 9, 10.6, 7.4, 8], '#8fe3ff'); p.fill(4, 14, 9, 1, R.paper[1]); },
  pow_flare: p => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(Math.round(7.5 + Math.cos(a) * 3), Math.round(7.5 + Math.sin(a) * 3), Math.round(7.5 + Math.cos(a) * 6.4), Math.round(7.5 + Math.sin(a) * 6.4), i % 2 ? R.gold[1] : R.gold[0]); } p.ell(7.5, 7.5, 3.4, 3.4, R.light); p.fill(6, 7, 1, 2, '#1c2a55').fill(9, 7, 1, 2, '#1c2a55'); },
  pow_lance: p => { slant(p, (u, v) => { const a = Math.abs(v); return u > 3 && a <= Math.min(2.6, (28.5 - u) * 0.5, (u - 3) * 0.3) ? (a < 1 ? '#ffffff' : v < 0 ? R.blue[0] : R.blue[1]) : null; }); p.dots('2,9 4,12 7,14 9,3 12,8', '#e6fbff'); },
  pow_fall: p => { for (const [x, y, k] of [[5, 11, 1], [11, 9, 1], [8, 5, 0]] as const) { p.line(x + 1, y - 1, Math.min(14, x + 4), y - 4, k ? R.blue[2] : R.blue[1]); p.fill(x - 1, y, 3, 1, R.light[0]).fill(x, y - 1, 1, 3, R.light[0]).set(x, y, '#ffffff'); } p.fill(3, 14, 10, 1, R.gold[2]); },
  pow_hearth: p => { p.poly([8, 1, 11.6, 6, 11, 10, 5, 10, 4.4, 6.4], R.fire[2]); p.poly([8, 3.6, 10, 7, 9.4, 10, 6.6, 10, 6, 7.4], R.fire[1]); p.fill(7, 7, 2, 3, R.fire[0]); for (let x = 1; x < 15; x++) p.set(x, 12 + Math.round(1.6 * Math.sqrt(Math.max(0, 1 - ((x - 7.5) / 7) ** 2))), x % 3 ? R.gold[1] : R.gold[0]); },

  /* map marks */
  beacon: beacon(false), beacon_lit: beacon(true),
  village: p => { p.poly([8, 1, 15, 8, 1, 8], x => (x < 8 ? R.red[1] : R.red[2])); p.box(3, 8, 10, 6, R.cream); p.fill(7, 10, 3, 4, R.wood[2]).fill(4, 9, 2, 2, '#ffce5c'); p.fill(11, 2, 2, 3, R.stone[1]); },
  camp: p => { p.poly([8, 1.5, 15, 14, 1, 14], x => (x < 8 ? R.crust[1] : R.crust[2])); p.poly([8, 7, 11, 14, 5, 14], INK); p.line(8, 1, 3, 10, R.crust[0]); },
  ruin: p => { p.box(2, 12, 12, 2, R.stone); p.box(3, 5, 3, 7, R.stone); p.box(2, 3, 5, 2, R.stone); p.box(9, 8, 3, 4, R.stone); p.dots('9,7 4,8 11,9', R.green[1]); p.fill(12, 11, 2, 1, R.stone[2]); },
  keep: p => { p.box(3, 6, 10, 8, R.stone); p.box(1, 3, 4, 11, R.stone); p.box(11, 3, 4, 11, R.stone); for (const x of [1, 4, 11, 14, 6, 9]) p.fill(x, x > 4 && x < 11 ? 5 : 2, 1, 1, R.stone[0]); p.fill(6, 9, 4, 5, INK).fill(7, 8, 2, 1, INK); p.dots('2,6 13,6', '#ff6a5a'); },
  nest: p => { p.ell(7.5, 6.5, 3.6, 4.8, R.red); p.dots('6,5 9,7 7,8', R.gold[1]); p.poly([1, 9, 4, 10, 12, 10, 15, 9, 13, 14, 3, 14], (x, y) => ((x + y) % 3 ? R.wood[1] : R.wood[3])); },
  galleon: p => { p.poly([1, 10, 15, 10, 12.4, 14, 3.4, 14], (_x, y) => (y < 11 ? R.wood[0] : R.wood[1])); p.line(8, 1, 8, 9, R.wood[2]); p.poly([9, 2, 14, 6, 9, 9], '#cfd6e8').poly([7, 2, 7, 9, 2, 8], '#ffffff'); p.dots('8,0 9,0', R.red[1]); },
  greattree: p => { p.box(6, 9, 4, 5, R.wood); p.dots('5,14 10,14', R.wood[2]); p.ell(7.5, 5.6, 6.2, 4.8, R.green); p.ell(4.4, 8, 3, 2.4, R.green); p.ell(11, 8, 3, 2.4, R.green); p.dots('5,4 10,5 7,7', '#ffce5c'); },
  cavemouth: p => { p.ell(7.5, 9, 6.6, 6.6, R.stone); p.fill(0, 14, 16, 2, null); p.poly([8, 5.4, 12, 9, 12, 14, 4, 14, 4, 9], INK); p.dots('6,9 9,9', '#ffce5c'); },
};

const cache = new Map<string, HTMLCanvasElement>();
/** The shared 16x16 bitmap, for drawImage. */
export function iconBitmap(id: ItemId | string): HTMLCanvasElement {
  let cv = cache.get(id);
  if (!cv) {
    const p = new Paint(16), m = /^(sword|dagger|axe|spear|bow|pick)_(\w+)$/.exec(id), t = m ? TIER_KEY.indexOf(m[2] as 'stone') : -1;
    if (ART[id]) ART[id](p); else if (m && t > 0) weapon(p, m[1] as WeaponClass, t); else if (/^(sword|dagger|axe|spear|bow|pick)$/.test(id)) weapon(p, id as WeaponClass, 3); else p.box(3, 3, 10, 10, R.purple).fill(7, 5, 2, 4, '#fff6e0').fill(7, 10, 2, 1, '#fff6e0');
    cv = p.outline().canvas(); cache.set(id, cv);
  }
  return cv;
}
const copy = (src: HTMLCanvasElement, scale: number) => { const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.className = 'pxi'; cv.style.width = cv.style.height = src.width * scale + 'px'; cv.style.imageRendering = 'pixelated'; cv.getContext('2d')!.drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true'); return cv; };
/** A fresh canvas element, shown at 16 x scale CSS pixels. */
export const icon = (id: ItemId | string, scale = 2): HTMLCanvasElement => copy(iconBitmap(id), scale);

/* ---------- portraits ---------- */
interface Face { skin: Ramp; hair: Ramp; cloth: Ramp; style: 'short' | 'long' | 'bun' | 'bald' | 'wild' | 'hood'; beard?: 'short' | 'full' | 'braid'; hat?: 'straw' | 'crown' | 'goggles' | 'cap' | 'tricorn'; brow?: boolean; old?: boolean; mouth?: 'smile' | 'flat' | 'grin'; extra?: Draw; eye?: string }
const SKIN: Ramp[] = [['#ffe0c2', '#eab68c', '#c98d68', '#96604b'], ['#f6c9a0', '#d49a6c', '#ab7050', '#7a4a3a'], ['#c98f68', '#a06a48', '#7a4c36', '#573428'], ['#fff0e2', '#f7cfb4', '#d9a189', '#a87268'], ['#a5755a', '#7a4f3b', '#5b382d', '#402722']];
const HAIR: Ramp[] = [['#7a5140', '#4b2f25', '#38221d', '#281816'], ['#ffb27a', '#d8703a', '#a34a2b', '#6e2e22'], ['#ffe9a8', '#e6bd5a', '#b58638', '#7d5828'], ['#6d6a88', '#3b3850', '#2a2840', '#1f1d30'], ['#ffffff', '#dcdfe8', '#aab0c4', '#7b8099'], ['#c78a5a', '#8f5a38', '#693e28', '#472a1e']];
function face(p: Paint, f: Face) {
  const s = f.skin, h = f.hair;
  if (f.style === 'long') p.poly([5, 8, 27, 8, 28, 27, 22, 29, 10, 29, 4, 27], x => (x < 9 ? h[1] : h[2]));
  if (f.style === 'bun') p.ell(16, 4, 4, 3.4, h);
  p.poly([2, 32, 4, 27, 10, 25, 22, 25, 28, 27, 30, 32], (x, y) => (y < 27 ? f.cloth[0] : x > 22 ? f.cloth[2] : f.cloth[1])); p.fill(13, 23, 6, 4, s[2]); p.fill(12, 26, 8, 1, f.cloth[2]);
  p.poly([8, 8, 24, 8, 25, 18, 22, 24, 10, 24, 7, 18], x => (x < 10 ? s[0] : x > 21 ? s[2] : s[1])); p.fill(6, 15, 2, 4, s[1]).fill(24, 15, 2, 4, s[2]); // head and ears
  p.fill(14, 24, 6, 1, s[2]);
  const eye = f.eye ?? '#2a2030'; p.fill(11, 15, 3, 4, eye).fill(18, 15, 3, 4, eye).fill(11, 15, 1, 2, '#ffffff').fill(18, 15, 1, 2, '#ffffff'); p.fill(9, 19, 2, 2, '#e58f79').fill(21, 19, 2, 2, '#e58f79'); p.fill(15, 18, 2, 2, s[2]);
  const mo = f.mouth ?? 'smile'; if (mo === 'flat') p.fill(14, 21, 4, 1, s[3]); else if (mo === 'grin') p.fill(13, 21, 6, 1, s[3]).fill(13, 22, 6, 1, '#fff6e0'); else p.fill(14, 22, 4, 1, s[3]).dots('13,21 18,21', s[3]);
  if (f.brow || f.old) p.fill(10, 13, 4, 1, h[1]).fill(18, 13, 4, 1, h[1]); if (f.old) p.dots('9,17 22,17 12,20 19,20', s[2]);
  if (f.beard) {
    const long = f.beard === 'short' ? 25 : f.beard === 'full' ? 29 : 31;
    p.poly([7, 16, 10, 19, 13, 19.5, 19, 19.5, 22, 19, 25, 16, 25, 23, 20, long, 12, long, 7, 23], (x, y) => (x < 11 ? h[0] : x > 20 || y > 27 ? h[2] : (x + y) % 5 === 0 ? h[2] : h[1])); p.fill(13, 21, 6, 1, '#7a3b3a'); p.fill(11, 19, 10, 1, h[0]);
    if (f.beard === 'braid') { p.fill(10, 27, 3, 2, R.gold[1]).fill(19, 27, 3, 2, R.gold[1]); p.fill(10, 29, 3, 3, h[1]).fill(19, 29, 3, 3, h[2]); }
  }
  if (f.style === 'bald') { p.dots('8,8 9,8 8,9 22,8 23,8 23,9', null as never); p.fill(6, 13, 2, 4, h[1]).fill(24, 13, 2, 4, h[2]); p.fill(10, 8, 5, 1, '#fff6e0'); }
  else if (f.style === 'hood') p.poly([16, 1, 25, 5, 28, 14, 27, 26, 23, 26, 24, 12, 20, 9, 12, 9, 8, 12, 9, 26, 5, 26, 4, 14, 7, 5], x => (x < 12 ? h[0] : x > 22 ? h[2] : h[1]));
  else {
    p.poly([7, 14, 6, 8, 9, 4, 16, 2.6, 23, 4, 26, 8, 25, 14, 23, 14, 22, 10, 18, 11, 13, 9.4, 10, 12, 9, 14], (x, y) => (x + y < 16 ? h[0] : x > 21 ? h[2] : h[1]));
    if (f.style === 'wild') p.poly([5, 9, 2, 6, 7, 6, 6, 1, 11, 4, 14, 0, 17, 4, 22, 1, 22, 5, 28, 4, 25, 9], (x, y) => (x + y < 14 ? h[0] : x > 20 ? h[2] : h[1]));
    if (f.style === 'long') p.fill(6, 13, 2, 13, h[1]).fill(24, 13, 2, 13, h[2]);
  }
  if (f.hat === 'straw') { p.ell(16, 8.4, 15, 2.8, R.sand); p.poly([8, 8, 9, 3, 13, 1, 19, 1, 23, 3, 24, 8], (x, y) => ((x + y) % 4 === 0 ? R.sand[2] : x < 12 ? R.sand[0] : R.sand[1])); p.fill(8, 6, 16, 2, R.red[1]); }
  if (f.hat === 'crown') { p.poly([7, 9, 6, 1, 11, 5, 16, 0.6, 21, 5, 26, 1, 25, 9], x => (x < 11 ? R.gold[0] : x > 21 ? R.gold[2] : R.gold[1])); p.fill(7, 8, 18, 1, R.gold[3]); p.fill(15, 5, 2, 2, R.red[1]).fill(9, 6, 2, 1, R.blue[1]).fill(21, 6, 2, 1, R.blue[1]); }
  if (f.hat === 'goggles') { p.fill(6, 9, 20, 2, R.wood[2]); p.box(9, 7, 6, 5, R.gold); p.box(17, 7, 6, 5, R.gold); p.fill(10, 8, 4, 3, '#6bc7f0').fill(18, 8, 4, 3, '#6bc7f0').dots('10,8 11,8 18,8 19,8', '#ffffff'); }
  if (f.hat === 'cap') { p.poly([7, 10, 7, 5, 11, 2, 21, 2, 25, 5, 25, 10], (x, y) => (y < 4 ? f.cloth[0] : x > 20 ? f.cloth[2] : f.cloth[1])); p.fill(6, 9, 20, 2, f.cloth[3]); }
  if (f.hat === 'tricorn') { p.poly([1, 7, 6, 5, 10, 1, 22, 1, 26, 5, 31, 7, 26, 11, 16, 8, 6, 11], (x, y) => (y < 3 ? R.navy[0] : x > 21 ? R.navy[2] : R.navy[1])); p.line(6, 9, 16, 7, R.gold[1]).line(16, 7, 26, 9, R.gold[1]); }
  f.extra?.(p);
}
const lumi = (mood: 'calm' | 'happy' | 'sad' | 'wow'): Draw => p => {
  const L: Ramp = mood === 'sad' ? ['#d6ecff', '#a5cdf0', '#79a6d8', '#5880b8'] : ['#ffffff', '#cdf4ff', '#8fd8ff', '#5cb4ee'], ink = '#1c2a55';
  p.fill(10, 4, 12, 24, L[2]).fill(4, 10, 24, 12, L[2]).fill(7, 7, 18, 18, L[1]); p.fill(10, 4, 12, 3, L[0]).fill(7, 7, 7, 3, L[0]).fill(4, 10, 3, 6, L[0]); p.fill(22, 20, 6, 2, L[3]).fill(10, 25, 12, 3, L[2]).fill(12, 27, 10, 1, L[3]).fill(24, 7, 1, 18, L[2]);
  p.fill(8, 18, 3, 2, '#ffb3c8').fill(21, 18, 3, 2, '#ffb3c8');
  if (mood === 'happy') { for (const x of [10, 18]) p.fill(x, 13, 4, 1, ink).fill(x - 1, 14, 1, 3, ink).fill(x + 4, 14, 1, 3, ink); p.fill(13, 19, 6, 1, ink).fill(14, 20, 4, 2, '#e2486f'); }
  else if (mood === 'sad') { for (const x of [10, 19]) p.fill(x, 14, 3, 4, ink).fill(x, 14, 1, 1, '#ffffff'); p.line(9, 13, 12, 11, ink).line(19, 11, 22, 13, ink); p.fill(14, 20, 4, 1, ink).dots('13,21 18,21', ink); p.fill(9, 19, 2, 3, '#ffffff'); }
  else if (mood === 'wow') { for (const x of [9, 18]) p.fill(x, 11, 5, 7, ink).fill(x + 1, 12, 2, 2, '#ffffff').set(x + 3, 16, '#6bc7f0'); p.fill(14, 19, 4, 4, ink).fill(15, 21, 2, 2, '#e2486f'); }
  else { for (const x of [10, 19]) p.fill(x, 12, 3, 6, ink).fill(x, 12, 1, 2, '#ffffff'); p.fill(14, 20, 4, 1, ink).dots('13,19 18,19', ink); }
  p.dots(mood === 'sad' ? '2,26 29,27' : '2,5 29,4 3,27 28,28 1,15 30,18', '#e6fbff');
};
const person = (base: Partial<Face>): Draw => p => face(p, { skin: SKIN[0], hair: HAIR[0], cloth: R.blue, style: 'short', ...base });
const GHOST: Ramp = ['#f0fffb', '#b8f0e4', '#7cc7c4', '#4f8f9c'];
const PEOPLE: Record<string, Draw> = {
  lumi: lumi('calm'), lumi_happy: lumi('happy'), lumi_sad: lumi('sad'), lumi_wow: lumi('wow'),
  hero: person({ extra: p => p.fill(8, 26, 3, 6, R.wood[2]).fill(21, 26, 3, 6, R.wood[2]) }),
  brannoc: person({ hair: HAIR[1], cloth: ['#b98a5c', '#8a5a3a', '#6b4028', '#4c2c20'], style: 'bald', beard: 'braid', brow: true, extra: p => p.fill(21, 11, 2, 1, '#5b4a4a').dots('10,17 20,20', '#6b4b45') }),
  nessa: person({ skin: SKIN[3], hair: HAIR[4], cloth: R.green, style: 'bun', old: true, extra: p => { p.fill(6, 11, 4, 2, R.green[1]).dots('6,10 8,10', '#ffffff').dots('7,10', R.gold[1]); p.fill(15, 28, 2, 2, R.pink[1]); } }),
  dov: person({ skin: SKIN[1], hair: HAIR[4], cloth: R.gold, beard: 'short', hat: 'straw', mouth: 'grin' }),
  orrin: person({ skin: GHOST, hair: ['#ffffff', '#dffcf4', '#9fdcd4', '#64a6ae'], cloth: ['#8fd4d0', '#5aa3ac', '#3d7a8a', '#2b5a6c'], style: 'long', old: true, mouth: 'flat', eye: '#1d4a5a', extra: p => { for (const x of [9, 17]) p.fill(x, 14, 6, 6, R.gold[1]).fill(x + 1, 15, 4, 4, '#eafffb').fill(x + 2, 16, 2, 2, '#1d4a5a'); p.fill(15, 16, 2, 1, R.gold[1]); for (let x = 0; x < 32; x++) if ((x * 5) % 7 < 3) p.fill(x, 30, 1, 2, null); } }),
  idris: person({ skin: SKIN[2], hair: HAIR[3], cloth: R.teal, style: 'wild', hat: 'goggles', mouth: 'grin', extra: p => p.poly([8, 25, 24, 25, 22, 29, 10, 29], (_x, y) => (y < 26 ? R.red[0] : R.red[1])) }),
  king: person({ skin: SKIN[0], hair: HAIR[4], cloth: R.blue, style: 'long', beard: 'full', hat: 'crown', old: true }),
  captain: person({ skin: SKIN[2], hair: HAIR[3], cloth: R.navy, style: 'bun', brow: true, mouth: 'flat', extra: p => { p.fill(3, 27, 7, 3, R.gold[1]).fill(22, 27, 7, 3, R.gold[1]); p.dots('20,16 21,17 21,18 22,19', '#8a4a3a'); } }),
  keeper: person({ skin: SKIN[1], hair: HAIR[1], cloth: R.purple, style: 'wild', hat: 'goggles', mouth: 'grin' }),
  hargrim: person({ hair: HAIR[4], cloth: R.purple, style: 'bald', beard: 'braid', hat: 'crown', old: true, mouth: 'flat' }),
  warden: p => { const s = R.coal; p.poly([2, 32, 4, 24, 28, 24, 30, 32], x => (x < 10 ? s[0] : s[2])); p.poly([7, 26, 6, 8, 10, 3, 22, 3, 26, 8, 25, 26, 20, 29, 12, 29], x => (x < 10 ? s[0] : x > 21 ? s[2] : s[1])); p.fill(8, 13, 16, 6, '#0c0b16').fill(14, 13, 4, 14, '#0c0b16'); p.fill(10, 15, 3, 2, '#ff5a1e').fill(19, 15, 3, 2, '#ff5a1e').fill(11, 15, 1, 1, '#ffb45a').fill(20, 15, 1, 1, '#ffb45a'); p.fill(15, 0, 2, 12, R.bone[2]).fill(15, 0, 1, 12, R.bone[1]); p.poly([6, 9, 0, 6, 1, 0, 4, 5, 8, 6], R.bone[1]).poly([26, 9, 32, 6, 31, 0, 28, 5, 24, 6], R.bone[2]); p.dots('9,22 10,24 22,22 21,24', s[3]); },
  widow: person({ skin: ['#e9fff8', '#bfe3dc', '#8bb8bb', '#5f8893'], hair: ['#4f6a86', '#2c3d58', '#1f2b44', '#172036'], cloth: ['#5f6d90', '#3b4568', '#2a3150', '#1d2238'], style: 'long', hat: 'tricorn', mouth: 'flat', extra: p => { for (const x of [11, 18]) p.fill(x, 15, 3, 4, '#69ffe0').fill(x + 1, 16, 1, 2, '#ffffff'); p.fill(14, 21, 4, 1, '#7a2f4f'); p.dots('10,20 10,21 10,23', '#69ffe0'); p.dots('24,20 24,23 7,22', '#ffffff'); } }),
  dragon: p => { const r = R.red; p.poly([3, 0, 10, 7, 7, 11, 2, 7], R.bone[1]).poly([29, 0, 22, 7, 25, 11, 30, 7], R.bone[2]); p.poly([8, 5, 24, 5, 28, 13, 24, 19, 22, 28, 16, 31, 10, 28, 8, 19, 4, 13], (x, y) => (x + y < 18 ? r[0] : x > 20 ? r[2] : (x * 3 + y * 5) % 11 === 0 ? r[2] : r[1])); p.poly([16, 6, 18, 14, 16, 20, 14, 14], r[2]); p.poly([7, 12, 13, 15, 12, 18, 8, 16], '#ffce5c').poly([25, 12, 19, 15, 20, 18, 24, 16], '#ffce5c'); p.fill(10, 14, 1, 4, INK).fill(21, 14, 1, 4, INK); p.fill(12, 23, 2, 2, r[3]).fill(18, 23, 2, 2, r[3]); p.fill(11, 27, 10, 1, r[3]).dots('11,28 13,28 18,28 20,28', '#ffffff'); p.line(6, 12, 12, 14, r[3]).line(26, 12, 20, 14, r[3]); p.dots('13,21 19,21', '#ff8a3c'); },
};
const strHash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ (h >>> 13)) >>> 0; };
const faces = new Map<string, HTMLCanvasElement>();
/** 32x32 face. Unknown names (or "villager:12") give a villager that always looks the same. */
export function portrait(name: string, scale = 1): HTMLCanvasElement {
  const key = name.trim().toLowerCase().replace(/[\s-]+/g, '_'); let cv = faces.get(key);
  if (!cv) {
    const p = new Paint(32), known = PEOPLE[key] ?? Object.entries(PEOPLE).find(([k]) => key.split('_').includes(k))?.[1];
    if (known) known(p);
    else { const h = strHash(key), pick = <T,>(a: T[], s: number) => a[(h >>> s) % a.length]; face(p, { skin: pick(SKIN, 0), hair: pick(HAIR, 4), cloth: pick([R.blue, R.green, R.red, R.gold, R.purple, R.teal, R.pink], 8), style: pick<Face['style']>(['short', 'long', 'bun', 'wild', 'short', 'hood'], 12), beard: pick<Face['beard']>([undefined, undefined, undefined, 'short', undefined, 'full'], 16), hat: pick<Face['hat']>([undefined, undefined, 'cap', undefined, 'straw', undefined, undefined], 20), mouth: pick<Face['mouth']>(['smile', 'grin', 'smile', 'flat'], 24) }); }
    cv = p.outline().canvas(); faces.set(key, cv);
  }
  return copy(cv, scale);
}
export const GLYPHS = ['heart', 'heart_half', 'heart_empty', 'stamina', 'beacon', 'beacon_lit', 'village', 'camp', 'ruin', 'keep', 'nest', 'galleon', 'greattree', 'cavemouth', 'sword', 'hand', 'dodge', 'jump', 'bag', 'map', 'turn', 'quest', 'lock', 'sun', 'moon', 'point', 'close', 'settings', 'shield', 'hammer', 'skull', 'star', 'music', 'speaker', 'exit'];
export const PORTRAITS = Object.keys(PEOPLE);
