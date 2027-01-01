// Armour icons, 32x32: one picture for each of the 48 pieces, plus the quiet shapes that stand in an empty slot.
// Every piece is built from overlapping plates like the real thing. A plate knows its shape, its colours (only those of SETS in armor.ts) and how it catches
// the light from the top left; it presses a dark seam into whatever lies under it. Coordinates are pixels, the middle of the body is x = 16.
import { SETS, pieceOf } from './armor';
import type { SetId, SlotId } from './api';

const N = 32, INK = '#15131f';
/** seam, shadow, body, light, highlight */
type Ramp = readonly [string, string, string, string, string];
type Pt = [number, number];
/** r round, c a tube standing up, s broad calm bands for scales, p a plate with a ridge in the middle, f flat with worked edges, h a hollow; a number = that step everywhere */
type Light = 'r' | 'c' | 's' | 'p' | 'f' | 'h' | number;
type Mask = Uint8Array;
const pts = (s: string): Pt[] => s.replace('~', '').trim().split(/\s+/).map(q => q.split(',').map(Number) as Pt);
const flip = (p: Pt[]): Pt[] => p.map(([x, y]) => [32 - x, y] as Pt).reverse();
/** a leading ~ rounds the corners: a soft curve through all the points */
function curve(p: Pt[], closed: boolean): Pt[] {
  const o: Pt[] = [], n = p.length, g = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 6; k++) { const t = k / 6, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); }
  if (!closed) o.push(p[n - 1]); return o;
}
const luma = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.6 + parseInt(c.slice(5, 7), 16) * 0.1;

class Smith {
  /** the metal, trim, cloth, glow and cape of the set, and the dark inside of a set */ M: Ramp; K: Ramp; C: Ramp; G: Ramp; P: Ramp; H: Ramp; /** horn and claw */ V: Ramp; dark: string; key: Record<string, string>;
  private ramp: (Ramp | null)[] = new Array(N * N).fill(null); private lv = new Int8Array(N * N); /** the plate painted last: patterns go onto it */ last: Mask = new Uint8Array(N * N); ox = 0; oy = 0;
  constructor(set: SetId) {
    const s = SETS[set], m = s.metal, k = s.trim, c = s.cloth, d = (this.dark = luma(m[0]) < luma(c[0]) ? m[0] : c[0]), cream = luma(c[0]) > 90;
    this.M = m; this.K = [d, k[0], k[1], k[2], k[2]]; this.C = [d, c[0], c[1], c[2], c[2]]; this.G = [d, k[0], s.glow, s.glow, m[4]]; this.H = [INK, INK, d, cream || s.warm ? m[1] : c[1], c[1]]; this.P = [d, c[0], s.cape?.[0] ?? c[1], s.cape?.[0] ?? c[1], s.cape?.[1] ?? c[2]];
    this.V = [d, k[1], k[2], k[2], k[2]]; this.key = { '0': m[0], '1': m[1], '2': m[2], '3': m[3], '4': m[4], k: k[0], K: k[1], L: k[2], c: c[0], C: c[1], D: c[2], g: s.glow, x: d, '#': INK };
  }
  private inside(p: Pt[]): Mask {
    const m = new Uint8Array(N * N); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const X = x + 0.5 - this.ox, Y = y + 0.5 - this.oy; let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if ((b > Y) !== (d > Y) && X < ((c - a) * (Y - b)) / (d - b) + a) r = !r; } if (r) m[y * N + x] = 1; } return m;
  }
  /** lays one plate down */
  private lay(m: Mask, r: Ramp, l: Light, seam: boolean) {
    let x0 = 99, x1 = -1, y0 = 99, y1 = -1; for (let i = 0; i < N * N; i++) if (m[i]) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.max(1, (x1 - x0) / 2), ry = Math.max(1, (y1 - y0) / 2);
    if (seam) for (let i = 0; i < N * N; i++) if (!m[i] && this.ramp[i] && (m[i - 1] || m[i + 1] || m[i - N] || m[i + N])) this.lv[i] = 0;
    for (let i = 0; i < N * N; i++) if (m[i]) {
      const x = i % N, y = (i / N) | 0, u = (x - cx) / rx, v = (y - cy) / ry, lit = !m[i - 1] || !m[i - N], dim = !m[i + 1] || !m[i + N]; let q = 2;
      if (typeof l === 'number') q = l;
      else if (l === 'h') q = !m[i - N] || (ry > 4 && !m[i - 2 * N]) || !m[i - 1] ? 1 : dim && y < y1 ? 3 : 2;
      else if (l === 's') q = u < -0.3 ? 3 : u < 0.5 ? 2 : 1;
      else if (l === 'f') q = lit ? 3 : dim ? 1 : 2;
      else if (l === 'p') q = lit ? 4 : dim ? 1 : x < 16 + this.ox - 0.5 || (x1 < 16 && u < 0) || (x0 > 15 && u < 0) ? 3 : 2;
      else { const f = l === 'c' ? -u * 0.95 - v * 0.15 : -(0.62 * u + 0.72 * v); q = f > 0.62 ? 4 : f > 0.12 ? 3 : f > -0.48 ? 2 : 1; if (lit && q < 3) q++; if (dim && !lit) q = Math.max(1, q - 1); }
      this.ramp[i] = r; this.lv[i] = q;
    }
    this.last = m; return this;
  }
  /** any outline */ one(r: Ramp, s: string, l: Light = 'f', seam = true) { return this.lay(this.inside(s[0] === '~' ? curve(pts(s), true) : pts(s)), r, l, seam); }
  /** the left half from the top middle to the bottom middle; the right half follows */
  sym(r: Ramp, s: string, l: Light = 'r', seam = true) { const a = pts(s), p = [...a, ...flip(a)]; return this.lay(this.inside(s[0] === '~' ? curve(p, true) : p), r, l, seam); }
  /** a left piece and its twin on the right, each lit by itself */
  two(r: Ramp, s: string, l: Light = 'f', seam = true) { const a = s[0] === '~' ? curve(pts(s), true) : pts(s), m = this.inside(a), n = this.inside(flip(a)); this.lay(m, r, l, seam).lay(n, r, l, seam); this.last = m.map((q, i) => q | n[i]); return this; }
  /** a horn or a strap: a curve with a half width at both ends */
  horn(r: Ramp, s: string, w: number, w1 = w, l: Light = 'f', twin = false, seam = true) {
    const p = s[0] === '~' ? curve(pts(s), false) : pts(s), go = (p: Pt[]) => { const m = new Uint8Array(N * N), n = p.length - 1; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let i = 0; i < n; i++) { const [a, b] = p[i], X = x + 0.5 - this.ox - a, Y = y + 0.5 - this.oy - b, da = p[i + 1][0] - a, db = p[i + 1][1] - b, t = Math.max(0, Math.min(1, (X * da + Y * db) / (da * da + db * db || 1))); if (Math.hypot(X - da * t, Y - db * t) <= w + ((w1 - w) * (i + t)) / n) { m[y * N + x] = 1; break; } } return m; };
    const a = go(p); this.lay(a, r, l, seam); if (twin) { const b = go(p.map(([x, y]) => [32 - x, y] as Pt)); this.lay(b, r, l, seam); this.last = a.map((q, i) => q | b[i]); } return this;
  }
  /** a crystal or a blade: from the middle of its foot to its tip, lit half and shaded half */
  shard(r: Ramp, x: number, y: number, tx: number, ty: number, w: number, belly = 0.62, seam = true) {
    const L = Math.hypot(tx - x, ty - y), a = (tx - x) / L, b = (ty - y) / L, at = (t: number, s: number): Pt => [x + a * L * t - b * s, y + b * L * t + a * s], q = (...p: Pt[]) => this.inside(p), all = q(at(0, -w * 0.72), at(belly, -w), at(1, 0), at(belly, w), at(0, w * 0.72)), half = q(at(-0.1, 0), at(-0.1, -w * 2), at(1.1, -w * 2), at(1.1, 0));
    const top = this.lit(a, b); this.lay(all, r, 2, seam); for (let i = 0; i < N * N; i++) if (all[i]) { const near = !!half[i] === top, edge = !all[i - 1] || !all[i - N], dim = !all[i + 1] || !all[i + N]; this.lv[i] = near ? (edge ? 4 : 3) : dim ? 1 : 2; } return this;
  }
  /** is the side at negative "across" the one that faces the light? */ private lit(a: number, b: number) { return b - a < 0 ? b * -1 + a > 0 : false; }
  /** a line of single pixels at one step of its colours; twin = also mirrored; on = only on the last plate */
  ln(r: Ramp, step: number, s: string, twin = false, on = false) { const p = s[0] === '~' ? curve(pts(s), false) : pts(s), dot = (x: number, y: number) => { x += this.ox; y += this.oy; const i = y * N + x; if (x > 0 && y > 0 && x < N - 1 && y < N - 1 && (!on || this.last[i])) { this.ramp[i] = r; this.lv[i] = step; } }; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[Math.min(i + 1, p.length - 1)], n = Math.max(1, Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)))); for (let k = 0; k <= n; k++) { const x = Math.round(a + ((c - a) * k) / n), y = Math.round(b + ((d - b) * k) / n); dot(x, y); if (twin) dot(31 - x, y); } } return this; }
  /** flat facets cut into the last plate: "step:x,y x,y x,y | step:..." */
  cut(r: Ramp, s: string, twin = false) { const keep = this.last; for (const f of s.split('|')) { const [q, p] = f.trim().split(':'), a = pts(p); for (const m of twin ? [this.inside(a), this.inside(flip(a))] : [this.inside(a)]) for (let i = 0; i < N * N; i++) if (m[i] && keep[i]) { this.ramp[i] = r; this.lv[i] = +q; } } return this; }
  /** changes the light on the last plate by a repeating tile: + lighter, - darker, = a groove; every other row of tiles is moved by half */
  tile(rows: string, y0 = 0, x0 = 0) { const t = rows.split('/'), w = t[0].length, h = t.length; for (let i = 0; i < N * N; i++) if (this.last[i]) { const x = (i % N) - this.ox - x0 + 96, y = ((i / N) | 0) - this.oy - y0 + h * 32, j = Math.floor(y / h), q = t[y % h][(x + (j & 1) * (w >> 1)) % w]; if (q === '+') this.lv[i] = Math.min(4, this.lv[i] + 1); else if (q === '-') this.lv[i] = Math.max(1, this.lv[i] - 1); else if (q === '=') this.lv[i] = this.lv[i] > 1 ? 1 : 0; } return this; }
  /** a little stamp of pixels, see `key` for the letters; '.' leaves the pixel, '_' clears it */
  pin(x: number, y: number, rows: string, twin = false) { rows.split('/').forEach((row, j) => [...row].forEach((q, i) => { for (const X of twin ? [x + i, 31 - x - i] : [x + i]) { const a = X + this.ox, b = y + j + this.oy, k = b * N + a; if (q === '.' || a < 1 || b < 1 || a > N - 2 || b > N - 2) continue; if (q === '_') this.ramp[k] = null; else { const c = this.key[q]; this.ramp[k] = [c, c, c, c, c]; this.lv[k] = 2; } } })); return this; }
  /** the same boot twice: one behind, one in front, with ink, or an empty gap, between them */
  pair(draw: () => void, gap = false, dx = 12, dy = -4) { this.ox = dx; this.oy = dy; draw(); const back = this.ramp, bl = this.lv; this.ramp = new Array(N * N).fill(null); this.lv = new Int8Array(N * N); this.ox = this.oy = 0; draw(); const f = this.ramp; const rim: Ramp = [INK, INK, INK, INK, INK]; for (let i = 0; i < N * N; i++) if (!f[i] && back[i]) { const by = f[i - 1] || f[i + 1] || f[i - N] || f[i + N]; bl[i] = by ? 0 : bl[i]; back[i] = by ? (gap ? null : rim) : back[i]; } for (let i = 0; i < N * N; i++) if (!f[i] && back[i]) { f[i] = back[i]; this.lv[i] = bl[i]; } return this; }
  bitmap(line?: string): HTMLCanvasElement {
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d')!, on = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && !!this.ramp[y * N + x];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = this.ramp[y * N + x], ink = !r && line && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)); if (r || ink) { c.fillStyle = r ? r[this.lv[y * N + x]] : line!; c.fillRect(x, y, 1, 1); } } return cv;
  }
}

const SCALE = '=.../=.../.=.=', FUR = '..=...../.+=...../+=....../........';
type Art = (p: Smith) => void;
const DRAW: Record<SetId, Record<SlotId, Art>> = {
  leather: {
    head: p => { const { M, K, C, G } = p;
      p.one(G, '~20,17 21,10 25,4 30,2 29,8 26,14 23,18', 'f').ln(K, 3, '21,16 24,10 28,4').pin(26, 9, 'x').pin(28, 7, 'x');
      p.sym(M, '~16,5 11,6 7,10 5,16 6,20 16,21', 'r').ln(M, 1, '~15,6 13,11 13,17').ln(M, 1, '~20,8 22,12 22,17').ln(C, 2, '~14,7 12,11 12,16', false, true);
      p.sym(M, '~16,17 9,17 4,19 5,21 16,20', 1).sym(M, '~16,20 8,20 2,21 3,25 9,26 16,26', 'f').ln(M, 3, '~5,24 10,25 16,25 21,25 26,24').pin(8, 17, 'KLK/KxK/kkk');
      p.ln(C, 1, '~4,22 9,23', false); },
    chest: p => { const { M, K, C, H } = p;
      p.sym(H, '16,4 11,4 11,11 16,12', 'h'); p.two(M, '~9,6 5,7 2,12 2,18 6,20 9,17', 'r').ln(M, 1, '~3,13 6,14 8,12', true).two(C, '~2,17 6,19 8,17 8,20 5,22 2,20', 'f');
      p.sym(M, '16,8 11,6 8,7 8,27 16,28', 's').ln(M, 1, '11,9 11,25', true).ln(M, 0, '16,10 16,27').ln(M, 1, '14,14 14,25').ln(M, 1, '18,14 18,25');
      p.sym(C, '~16,26 8,25 7,28 9,30 16,30', 'f').two(C, '~11,3 8,5 9,9 15,13 16,10 13,8 12,5', 'r'); p.horn(M, '9,11 23,23', 1.3, 1.3, 1).ln(K, 2, '10,11 22,22').pin(14, 14, 'LLLK/L22K/L22K/KKKk'); },
    legs: p => { const { M, K } = p;
      p.two(M, '7,6 16,6 16,13 15,16 14.5,29 6,29 5.5,16', 'c').two(M, '~7,17 14,17 14,23 11,24 7,23', 1).ln(M, 3, '8,18 12,18', true).ln(M, 3, '8,22 12,22', true);
      p.ln(M, 0, '15,9 15,14', true).two(M, '6,27 15,27 15,30 6,30', 'f').ln(M, 3, '6,9 9,12', true); p.sym(M, '16,3 7,3 6.5,7 16,7', 1).ln(M, 3, '8,3 23,3').pin(13, 2, 'LLLLKK/L1111K/K1111k/KKKKkk/.kkkk.').ln(K, 2, '10,4 10,5').ln(K, 2, '21,4 21,5'); },
    feet: p => p.pair(() => { const { M, C, H } = p;
      p.one(M, '~8,12 17,12 17,21 18,28 12,29 3,29 2,25 5,22 8,20', 'r').ln(M, 1, '~5,23 7,24 8,27').ln(C, 1, '10,19 13,20').ln(C, 1, '9,22 12,23'); p.one(M, '2,27.5 19,27.5 19,30 2,30', 1).ln(M, 3, '3,28 9,28'); p.one(H, '9.5,7 15.5,7 17,8.5 17,10 8,10 8,8.5', 'h').one(C, '~7,9 12,10 18,9 18,14 12,15 7,14', 'r').tile('...=/....', 1); p.horn(M, '8,18 17,17', 0.9, 0.9, 1).pin(9, 17, 'LLK/L.k/Kkk'); }),
  },
  copper: {
    head: p => { const { M, K, H } = p;
      p.sym(H, '16,14 7,14 8,29 16,29', 'h'); p.two(M, '~4,15 10,15 11,20 11,25 9,29 5,26', 'r').pin(6, 18, '1', true).pin(8, 25, '1', true);
      p.sym(M, '~16,5 10,6 5,11 4,17 16,17', 'r'); p.sym(K, '16,1 14,2 14,14 16,14', 'c'); p.sym(K, '~16,14 9,14 3,15 3,18 9,18 16,18', 'f').pin(6, 16, 'x...x', true); p.sym(K, '16,16 14,17 14,22 13,25 16,26', 'p'); },
    chest: p => { const { M, K, C, H } = p;
      p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.sym(M, '16,12 11,6 7,8 8,26 7,29 16,30', 's').tile(SCALE, 0); p.sym(C, '16,22 8,22 8,24 16,24', 'f').pin(14, 21, 'LLKK/L..k/L..k/Kkkk'); p.sym(K, '~16,11 13,9 12,4 9,5 8,8 11,12 16,14', 'f');
      p.two(M, '~10,6 6,5 2,8 1,13 3,17 7,17 10,13', 'r').ln(K, 2, '~2,14 5,16 8,14', true).ln(K, 1, '~2,15 5,17 8,15', true).pin(5, 11, '1', true); },
    legs: p => { const { M, K, C } = p;
      p.two(C, '7,10 16,10 15,17 14,28 7,28 6,17', 'c').two(M, '~5,17 9,16 14,17 14,21 10,24 6,22', 'r').ln(K, 2, '~5,21 8,24 12,24 14,21', true).ln(K, 3, '~5,21 7,23', true).pin(9, 18, '4', true); p.two(M, '6,27 15,27 15,30 6,30', 'f');
      p.sym(M, '~16,5 7,5 4,14 9,15 16,16', 's').tile(SCALE, 0); p.sym(K, '16,3 7,3 6,7 16,7', 'f').pin(14, 2, 'L43K/4321/3211/k11k'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(M, '~8,9 17,9 17,19 18,27 13,29 3,29 1,25 4,21 8,19', 'r').ln(M, 1, '~8,18 12,20 17,19').one(K, '~2,29 1,25 3,22 7,21 9,25 8,29', 'r').one(C, '2,28 19,28 19,30 2,30', 'f').one(K, '7,8 18,8 18,11 7,11', 'f').pin(9, 14, '4', false).pin(15, 14, '1').pin(12, 24, '1').pin(16, 24, '1'); }),
  },
  fur: {
    head: p => { const { M, K, H } = p;
      p.two(M, '~5,3 9,2 12,6 9,10 4,9 3,6', 'r').two(K, '~6,5 8,4 10,7 7,9 5,7', 2); p.sym(M, '16,3 12,5 11,5 8,8 6,9 5,12 3,14 4,18 2,21 4,24 4,28 7,27 9,30 12,29 14,31 16,30', 'r').tile(FUR, 1);
      p.sym(K, '16,9 14,10 13,9 11,11 9,12 9,15 7,17 9,19 7,22 9,24 9,27 12,27 13,29 16,28', 'r'); p.sym(H, '~16,13 12,14 11,19 12,24 16,26', 'h'); },
    chest: p => { const { M, K, H, P } = p;
      p.sym(P, '16,8 7,8 4,24 6,26 16,26', 2); p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.two(M, '10,6 6,5 3,8 2,12 1,15 3,17 2,20 5,20 7,22 9,20 11,16', 'r').tile(FUR, 2);
      p.sym(M, '16,12 11,6 8,8 8,14 7,18 8,22 7,27 16,28', 'c').tile(FUR, 0, 3); p.sym(K, '16,9 13,9 14,28 16,28', 'c').sym(K, '16,25 13,26 11,25 9,26 7,25 6,28 8,29 10,31 12,29 14,31 16,30', 'f');
      p.sym(K, '~16,13 14,10 13,5 10,3 7,5 8,9 11,13 14,14', 'r').tile('...=/....', 1); for (const y of [16, 21]) p.pin(13, y, 'xggggx/.1111.'); },
    legs: p => { const { M, K, C } = p;
      p.two(M, '7,6 16,6 16,14 15,18 16,21 15,24 15,27 5,27 4,24 5,21 4,18 5,15 5,11', 'c').tile(FUR, 1); p.two(K, '5,25 8,26 10,25 13,26 16,25 16,28 14,30 12,29 9,31 7,29 5,30 4,28', 'f'); p.sym(C, '~16,3 7,3 6,8 16,8', 'f').ln(C, 1, '8,5 23,5'); p.one(C, '~13,3 18,3 18,8 13,8', 'r').one(C, '14,8 17,8 16,14 13,13', 'f').one(C, '17,8 19,7 21,12 18,13', 'f'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,5 15.5,5 17,6.5 17,10 8,10 8,6.5', 'h').one(M, '7,10 18,10 18,16 19,20 18,23 19,28 16,29 3,29 1,27 2,24 1,22 4,20 6,20 6,17 8,15', 'r').tile(FUR, 1); p.one(C, '2,28 19,28 19,30 2,30', 'f').one(K, '7,7 9,8 12,7 15,8 18,7 19,10 18,13 16,12 14,14 12,12 10,14 8,12 6,13 6,9', 'r'); p.horn(C, '7,18 18,18', 0.8, 0.8, 'f'); }),
  },
  bone: {
    head: p => { const { M, C, H } = p;
      p.two(C, '7,14 11,15 11,28 8,30 5,26 5,18', 'f').sym(H, '16,16 9,16 9,28 16,29', 'h'); p.horn(M, '~7,12 3,11 2,6 5,2', 2.6, 0.5, 'f', true);
      p.sym(M, '~16,3 10,4 6,8 6,13 9,16 11,20 16,21', 'r'); p.two(H, '~8,11 12,10 14,13 12,15 9,15', 1).ln(M, 4, '~8,9 11,8 13,10', true).two(H, '14.2,17 15.6,16 15.6,19 14.2,19', 1); p.ln(M, 1, '15,4 15,7 16,9').pin(11, 12, 'gg', true);
      p.sym(M, '16,19 10,18 10,21 16,22', 'f'); for (const x of [10, 13, 16, 19]) p.pin(x, 21, '431/43./.3.'); },
    chest: p => { const { M, C, H } = p;
      p.sym(H, '16,4 11,4 11,8 16,9', 'h'); p.sym(C, '16,7 11,5 6,8 7,20 8,29 16,30', 'c');
      p.horn(M, '~15,9 10,9 8,13', 1.1, 0.8, 'f', true).horn(M, '~15,14 10,13 8,18', 1.1, 0.8, 'f', true).horn(M, '~15,19 10,18 9,23', 1.1, 0.8, 'f', true).horn(M, '~15,24 11,23 10,27', 1.1, 0.7, 'f', true); p.sym(M, '16,7 14.5,7 14.5,26 16,28', 'c');
      p.pin(13, 14, 'xgxxgx/xg4ggx/xggggx/.xggx./..xx..').horn(M, '~4,9 1.8,6 2.6,1.6', 1.9, 0.4, 'f', true).two(M, '~9,6 4,6 2,10 3,14 7,14 10,11', 'r').ln(M, 1, '~4,12 7,12 8,10', true); },
    legs: p => { const { M, C, H, K } = p;
      p.two(C, '7,6 16,6 15.5,16 15,30 6,30 6,16', 'c').two(M, '~9,20 12,20 11.5,25 12.5,29 8,29 9.5,25', 'c'); p.two(M, '~6,14 10,12 14,14 14,18 12,20 12,22 8,22 8,20 6,18', 'r').two(H, '7,16 9.4,16 9.4,18 7,18', 1).two(H, '10.6,16 13,16 13,18 10.6,18', 1).ln(M, 1, '9,21 9,21', true).ln(M, 1, '11,21 11,21', true);
      p.horn(K, '7,5 25,5', 1.6, 1.6, 'f').sym(M, '~16,2 13,3 13,6 16,9', 'r').pin(13, 4, '##..##/##..##'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(C, '8,8 17,8 17,20 18,27 14,29 4,29 4,24 8,20', 'r').horn(M, '13,11 13,19', 1.3, 1.6, 'c').one(M, '~10,17 16,17 17,20 13,22 9,20', 'r'); p.one(K, '7,8 18,8 18,11 7,11', 'f'); p.one(C, '5,28 19,28 19,30 5,30', 'f');
      p.one(M, '~5,22 8,23 7,27 1.4,30 3,25', 'f').one(M, '~9,22 12,23 11,27 6,30.6 7,25', 'f').one(M, '~13,22 17,24 15,28 11,30.6 11,25', 'f'); }),
  },
  iron: {
    head: p => { const { M, K, C, H } = p;
      p.one(C, '~14,9 13,4 17,1 23,1 28,4 30,10 28,14 26,9 22,6 19,9', 'r').ln(C, 1, '~17,7 20,4 25,5 28,10').ln(C, 3, '~16,5 19,2 23,3'); p.sym(H, '16,15 8,15 8,29 16,29', 'h'); p.two(M, '5,15 10,15 10,20 13,24 13,28 10,30 6,27', 'p');
      p.sym(M, '~16,6 10,7 6,11 5,16 16,16', 'r'); p.sym(M, '16,6 14.6,8 14.6,16 16,16', 'p'); p.sym(K, '16,14 5,15 5,18 14,18 16,21', 'f').pin(7, 16, 'x..x', true); p.pin(8, 26, 'K', true).pin(6, 21, 'K', true); },
    chest: p => { const { M, K, C, H } = p;
      p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.sym(M, '16,24 9,24 7,28 9,30 16,30', 'p').ln(M, 1, '9,27 15,28', true); p.sym(M, '16,10 11,6 8,8 7,15 9,22 16,23', 'p').ln(M, 1, '9,17 13,19 15,19', true).ln(M, 4, '9,18 13,20 14,20').ln(M, 3, '16,12 16,18').ln(M, 1, '17,12 17,18'); p.sym(K, '~16,10 13,9 11,5 9,6 11,10 16,13', 'f');
      p.sym(C, '16,21 8,21 8,25 16,25', 'f').one(C, '18,23 22,23 23,30 19,30', 'f').ln(K, 2, '19,28 22,28').pin(18, 21, 'LLK/LKk/Kkk');
      p.two(M, '3,13 9,12 9,18 6,20 2,18', 'f').two(M, '~9,5 5,5 2,9 2,14 6,15 10,12', 'r').ln(K, 2, '~2,13 6,14 9,11', true).pin(6, 9, 'K', true); },
    legs: p => { const { M, K, C } = p;
      p.two(C, '7,8 16,8 15,16 15,29 7,29 6,16', 'c').two(M, '7,21 14,21 13.5,30 7.5,30', 'p').two(M, '5,13 15,13 14,18 6,18', 'f').two(M, '5,9 16,9 15.5,14 5,14', 'f').two(M, '10,15 14,18 13.5,22 10.5,24 7,22 6,18', 'p').ln(K, 2, '7,22 10,24 13,22', true);
      p.sym(M, '16,5 7,5 5,10 13,11 16,13', 'f'); p.sym(K, '16,3 7,3 6.5,7 16,7', 'f').pin(14, 2, 'L43K/4332/4321/K21k'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,5 15.5,5 17,6.5 17,10 8,10 8,6.5', 'h').one(M, '8,8 17,8 17,19 9,19', 'c').ln(M, 4, '11,11 11,16').one(M, '9,18 17,18 18,29 1,29 2,25 6,21', 'r').ln(M, 0, '~5,22 7,25 7,28').ln(M, 0, '~9,20 11,24 11,28').ln(M, 0, '~13,19 15,23 15,28').one(C, '1,28.2 19,28.2 19,30 1,30', 1).one(M, '7,6 12,8 18,6 18,10 12,12 7,10', 'f').horn(K, '8,18 17,17', 1, 1, 'f').pin(11, 16, 'LLK/LKk/Kkk'); }),
  },
  shell: {
    head: p => { const { M, K, H } = p;
      p.sym(H, '16,17 8,17 9,29 16,29', 'h'); p.two(M, '~5,17 10,18 12,23 11,28 8,30 5,25', 'r').ln(M, 1, '~7,20 8,24 9,27', true);
      p.sym(M, '16,1 13.4,2 12,1.6 9,4 7,4 5.6,7 3.4,8 3.4,11 2,13 4,17 9,20 16,21', 'r'); for (const l of ['15,18 12,3', '14,18 7,6', '13,19 4,12']) p.ln(M, 1, l, true, true); for (const l of ['16,18 16,3', '14,16 10,4', '13,18 5,9', '17,16 21,5', '18,18 26,9']) p.ln(M, 4, l, false, true);
      p.sym(K, '~16,18 10,18 4,16 4,19 10,22 16,22', 'f').one(p.G, '~16,14 19,15 20,18 18,21 14,21 12,18 13,15', 3).pin(13, 18, '......D/.....DD/.DDDD.'); },
    chest: p => { const { M, K, C, H } = p;
      p.sym(H, '16,4 11,4 11,11 16,12', 'h'); p.sym(C, '16,20 9,20 7,28 11,30 16,30', 'c').ln(C, 1, '12,24 11,28', true).ln(C, 0, '16,24 16,29').ln(K, 2, '~7,28 11,29 16,29', true); p.sym(M, '16,11 11,6 7,9 7,15 9,20 13,23 16,25', 'r'); for (const l of ['14,24 12,9', '12,22 8,11']) p.ln(M, 1, l, true, true); p.ln(M, 1, '16,24 16,12', false, true); for (const l of ['13,20 10,9', '15,20 15,12', '18,20 18,12', '20,20 22,9', '10,19 8,14']) p.ln(M, 4, l, false, true);
      p.sym(K, '~16,11 12,9 11,4 8,6 11,11 16,14', 'f'); p.sym(K, '~16,23 13,22 9,19 7,21 11,25 16,27', 'f');
      p.horn(M, '4,8 2,3', 1.5, 0.4, 'f', true).horn(M, '7,7 7.5,2', 1.5, 0.4, 'f', true).two(M, '~10,7 6,6 2,9 2,14 5,17 10,14', 'r').ln(M, 1, '~3,13 6,13 9,10', true).ln(M, 1, '~4,16 7,15 9,13', true).pin(5, 9, '4', true); },
    legs: p => { const { M, K, C } = p;
      p.two(C, '7,8 16,8 15,16 14.5,30 6.5,30 6,16', 'c').horn(K, '6,26 15,28', 0.9, 0.9, 'f', true); p.two(M, '6.5,28.6 15,28.6 15,30 6.5,30', 'f');
      p.two(M, '~7,6 12,7 12,14 9,18 5,17 4,11', 'r').ln(M, 1, '8,9 6,15', true, true).ln(M, 1, '11,10 9,16', true, true); p.sym(M, '~16,6 12,7 10,13 13,17 16,18', 'r').ln(M, 1, '14,9 13,16', true).ln(M, 4, '15,9 15,15').ln(M, 4, '12,10 11,13'); p.sym(K, '~16,3 7,3 6,7 11,8 16,9', 'f').ln(K, 2, '9,3 22,3');
      p.two(K, '~7,20 10,18 14,20 14,24 10,26 7,24', 'f'); p.pin(9, 20, '.44./4444/444D/.DD.').pin(19, 20, '.44./4444/444D/.DD.'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(K, '16,17 20,12 19,17 21,19 18,22 19,25 16,25', 'f'); p.one(M, '~8,9 17,9 17,19 18,27 13,29 3,29 1,25 4,21 8,19', 'r'); for (const l of ['10,28 8,21', '6,28 5,22']) p.ln(M, 1, l, false, true); p.ln(M, 1, '14,28 12,21').ln(M, 4, '7,26 7,22').ln(M, 4, '3,26 4,23'); p.horn(K, '7,19 17,19', 1, 1, 'f').one(C, '2,28 19,28 19,30 2,30', 'f').one(M, '7,11 7,8 9,7 11,8 12,7 14,8 16,7 18,8 18,12 12,13', 'f').ln(M, 1, '10,9 10,11').ln(M, 1, '14,9 14,11'); }),
  },
  obsidian: {
    head: p => { const { M, K, H, G } = p;
      p.two(M, '6,14 3,9 1,2 6,6 11,10', 2).cut(M, '4:1,2 3,9 5,8|3:3,9 6,14 11,14 5,8|2:1,2 6,6 11,10 9,12 5,8|2:31,2 29,9 27,8|1:29,9 26,14 21,14 27,8|3:31,2 26,6 21,10 23,12 27,8'); p.sym(H, '16,14 8,14 9,28 16,29', 'h'); p.two(M, '4,15 11,16 13,21 12,27 10,30 5,24', 'p').ln(K, 3, '12,21 11,27', true);
      p.sym(M, '16,7 11,8 6,12 4,17 11,18 16,22', 2).cut(M, '4:16,7 11,8 9,10 16,10|3:11,8 6,12 4,17 9,16|2:9,10 16,10 16,17 9,16|1:16,10 23,10 23,16 16,17|1:21,8 26,12 28,17 23,16|1:4,17 9,16 16,19 16,22|0:16,19 23,16 28,17 21,18 16,22'); p.ln(K, 3, '4,16 10,17 15,20', true);
      p.shard(M, 16, 11, 16, 1, 2.6, 0.35); p.one(G, '16,11 18.2,14 16,17.4 13.8,14', 3).pin(15, 12, '4'); },
    chest: p => { const { M, H, G } = p;
      p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.sym(M, '16,20 9,19 7,28 12,27 16,31', 2).cut(M, '3:9,19 7,28 9.6,28 11,19|1:21,19 23,19 26,28 21,28').ln(M, 0, '12,22 12,27', true); p.sym(M, '16,10 11,6 7,9 7,17 11,23 16,26', 2).cut(M, '4:11,6 7,9 11,13|3:7,9 7,17 11,13|3:11,6 11,13 16,17 16,10|2:7,17 11,13 16,17 11,23|1:11,23 16,17 16,26|2:16,10 21,6 21,13 16,17|1:21,6 25,9 21,13|2:25,9 25,17 21,13|1:21,13 25,17 21,23 16,17|0:16,17 21,23 16,26');
      p.ln(G, 2, '12,8 14,12 13,16 17,18 16,21 19,24').ln(G, 2, '17,18 20,16').ln(G, 4, '13,15 13,16 17,18'); p.two(M, '11,8 9,14 3,17 1,12 2,2 6,7', 2).cut(M, '4:2,2 1,12 4,11|3:2,2 6,7 6,12 4,11|2:6,7 11,8 9,14 6,12|1:1,12 4,11 6,12 9,14 3,17').cut(M, '2:30,2 31,12 28,11|3:30,2 26,7 26,12 28,11|2:26,7 21,8 23,14 26,12|1:31,12 28,11 26,12 23,14 29,17'); },
    legs: p => { const { M, K, C, G } = p;
      p.two(C, '7,6 16,6 15,16 14,28 7,28 6,16', 'c').two(M, '7,22 14,22 13,30 8,30', 'p').two(M, '5,8 15,8 14,17 6,18', 2).cut(M, '4:5,8 10,8 7,13|3:5,8 7,13 6,18|2:10,8 15,8 14,17 7,13|1:7,13 14,17 6,18', false).cut(M, '4:17,8 22,8 19,13|2:17,8 19,13 18,17|2:22,8 27,8 26,18 19,13|1:19,13 26,18 18,17');
      p.two(M, '10,14 14,19 13,22 10,25 7,22 6,19', 'p').ln(K, 3, '6,19 10,14 13,18', true).ln(K, 3, '10,14 10,14', true); p.sym(M, '16,3 6,3 5,7 13,8 16,12', 'f').ln(K, 3, '6,6 13,7 15,10', true).one(G, '16,3 18.2,5.5 16,8.4 13.8,5.5', 3).pin(15, 4, '4'); },
    feet: p => p.pair(() => { const { M, K, G, H } = p;
      p.one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(M, '7,5 12,9 18,5 17,19 19,30 9,30 1,30 1,28 8,20', 2).cut(M, '4:7,5 12,9 9,14 8,20|3:12,9 14,20 8,20 9,14|1:18,5 12,9 14,20 17,19|3:8,20 1,28 6,26|2:8,20 6,26 13,30 14,20|1:14,20 17,19 19,30 13,30|1:1,28 6,26 13,30 1,30').ln(G, 3, '14,10 14,19 9,22 3,27').ln(G, 4, '9,22 7,23').ln(K, 1, '15,20 17,29').pin(1, 26, '3'); }),
  },
  spirit: {
    head: p => { const { K, C, H, G } = p;
      p.sym(C, '~16,5 9,7 5,13 4,21 5,28 9,30 16,30', 'r').ln(C, 1, '~7,14 6,21 8,28', true); p.sym(H, '~16,17 10,18 9,24 11,29 16,30', 'h'); p.ln(K, 2, '~9,20 9,25 11,29', true);
      p.sym(K, '~16,4 10,5 7,9 8,15 12,20 16,21', 'r'); p.pin(9, 9, '.xxx./xx4gx/xxggx/.xxx.', true).ln(p.C, 1, '~11,15 13,17 16,17 18,17 20,15'); p.pin(15, 6, '23/32');
      p.ln(G, 3, '~8,3 11,1 14,1').ln(G, 3, '~18,1 21,1 24,3').pin(3, 7, 'g/g').pin(28, 7, 'g/g').pin(4, 5, 'g').pin(27, 5, 'g'); },
    chest: p => { const { M, K, C, H, G, P } = p;
      p.sym(P, '16,8 8,8 3,25 5,28 16,28', 2).ln(G, 2, '3,25 5,27 7,27', true); p.sym(H, '16,4 11,4 11,11 16,12', 'h'); p.sym(C, '16,9 10,8 9,20 7,29 11,30 16,30', 'c').ln(C, 1, '12,22 11,28', true).ln(G, 2, '~7,28 11,29 16,29', true);
      p.sym(M, '16,13 11,6 8,9 9,19 8,25 12,26 16,24', 'c').ln(M, 1, '12,20 11,25', true); p.one(M, '19,5 22,7 21,12 13,21 9,20 9,17', 'f').one(M, '13,5 10,7 11,12 19,21 23,20 23,17 18,12', 'f'); p.horn(C, '9,20 23,20', 1.6, 1.6, 'f').one(K, '~16,17 19,20 16,23 13,20', 'r').pin(15, 19, 'gg/gg').sym(C, '16,7 12,7 13,12 16,16', 1).pin(14, 9, '.gg./g..g/.gg./.gg.');
      p.two(M, '~10,5 5,6 1,11 1,17 5,18 10,13', 'r').ln(M, 1, '~3,13 7,12 9,8', true).ln(G, 2, '~1,16 5,17 8,14', true); },
    legs: p => { const { M, K, C, G } = p;
      p.two(C, '7,6 16,6 15.5,16 16,30 4,30 6,16', 'c').ln(C, 0, '9,16 7,27', true).ln(C, 0, '13,22 13,27', true).ln(G, 2, '4,28 15,28', true);
      p.two(M, '5,9 9,7 13,9 11,15 5,17', 'f').ln(M, 1, '6,13 10,12', true); p.sym(M, '~16,3 7,3 6,8 11,9 16,9', 'f').ln(M, 1, '~8,6 16,7 23,6'); p.one(M, '12,8 16,8 15,20 13,23 10,20', 'f').one(M, '16,8 20,8 22,19 20,25 17,21', 'f').ln(G, 2, '10,20 12,22').ln(G, 2, '18,22 20,24').one(K, '~16,2 20,6 16,10 12,6', 'r').pin(15, 5, 'gg/gg'); },
    feet: p => p.pair(() => { const { M, K, C, H, G } = p;
      p.one(H, '9.5,7 15.5,7 17,8.5 17,11 8,11 8,8.5', 'h').one(C, '8,9 17,9 17,21 9,21', 'c'); p.one(M, '~8,18 17,18 18,25 17,29 4,29 1,26 2,23 6,22', 'r').horn(M, '8,13 17,12', 1, 1, 'f').horn(M, '8,17 17,16', 1, 1, 'f').ln(M, 1, '~6,23 10,25 11,28').one(C, '3,28.2 18,28.2 18,30 3,30', 1).ln(G, 2, '4,28 17,28').one(K, '7,7 18,7 18,10 7,10', 'f');
      p.one(G, '10,20.5 10,17 13,14 18.8,9 18.8,12 17.6,13.4 18.8,14 18.8,16 17,17.4 17.6,18.4 15,20.5', 3).ln(G, 4, '10,17 13,14 18,10').ln(M, 1, '12,18 16,14').ln(M, 1, '13,19 16,17'); }),
  },
  royal: {
    head: p => { const { M, K, C, H } = p;
      p.sym(C, '~16,1 12,2 11,5 13,9 16,9', 'r').ln(C, 1, '17,2 17,6').ln(C, 1, '14,3 14,6'); p.two(K, '7,17 4,16 2,12 4,12 1,8 3,8 1,3 6,7 9,13', 'f').ln(K, 1, '3,8 7,12', true).ln(K, 1, '4,12 7,15', true); p.sym(H, '16,15 8,15 8,29 16,29', 'h'); p.two(M, '6,16 11,16 11,21 13,24 12,28 10,30 6,26', 'p').ln(K, 2, '11,18 11,21 13,24 12,28', true);
      p.sym(M, '~16,6 11,7 7,11 6,17 16,17', 'r'); p.sym(K, '16,6 14.6,8 14.6,15 16,15', 'p'); p.sym(K, '16,13 6,15 6,18 13,18 16,22', 'f').pin(14, 14, 'gLLK/L##K/L##k/.Kk.').pin(15, 15, 'DC/Cc'); },
    chest: p => { const { M, K, C, H, P } = p;
      p.sym(P, '16,8 7,8 2,28 5,30 16,30', 2).ln(K, 2, '3,28 6,29', true).ln(C, 1, '6,16 4,26', true); p.sym(H, '16,4 11,4 11,11 16,12', 'h'); p.sym(C, '16,20 9,20 8,29 12,30 16,30', 'c').ln(K, 2, '8,28 23,28').ln(K, 1, '8,29 23,29'); p.sym(M, '16,11 11,6 7,8 7,18 10,24 16,26', 'c'); p.sym(K, '~16,11 13,9 11,4 9,6 11,10 16,13', 'f');
      p.pin(11, 14, '....LK..../.LK.LK.Kk./.KLKLKKKk./..KLLKKk../LLLLggKKKK/KKKLggKkkk/..KKKKkk../.LKKKkkKk./.KK.Kk.kk./....Kk....'); p.two(M, '~9,5 5,5 2,9 2,14 6,16 10,12', 'r').ln(K, 2, '~2,14 6,15 9,12', true).ln(K, 1, '~2,15 6,16 9,13', true).pin(5, 10, 'LK/Kk'  ).pin(25, 10, 'LK/Kk'); },
    legs: p => { const { M, K, C } = p;
      p.two(M, '6,8 16,8 15,16 14,30 7,30 5,16', 'p').two(K, '~6,17 10,15 14,17 14,21 10,23 6,21', 'r').pin(9, 18, 'Lk/kk', true).ln(K, 2, '7,29 13,29', true).ln(M, 1, '6,12 14,12', true); p.sym(C, '16,6 11,6 11,20 16,24', 'c').ln(K, 2, '11,19 15,22', true).ln(K, 1, '11,20 15,23', true).ln(C, 0, '16,8 16,20'); p.sym(K, '16,3 7,3 6,7 16,7', 'f').pin(14, 2, 'LLLK/LgLK/LLKk/Kkkk'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p;
      p.one(H, '9.5,5 15.5,5 17,6.5 17,10 8,10 8,6.5', 'h').one(M, '8,8 17,8 17,20 8,20', 'p').one(M, '8,19 17,19 18,29 10,29 6,24', 'f').one(M, '5,22 11,20 12,29 5,29', 'f').one(K, '1,29 2,25 6,22 8,25 8,29', 'f').one(C, '2,28.2 19,28.2 19,30 2,30', 1); p.one(K, '7,7 12,9 18,5 18,10 12,13 7,11', 'f').horn(K, '8,19 17,18', 0.8, 0.8, 'f').pin(12, 14, 'KL/kK'); }),
  },
  diamond: {
    head: p => { const { M, K, H, G } = p;
      p.sym(H, '16,15 8,15 8,29 16,29', 'h'); p.two(M, '4,16 11,16 11,21 13,24 10,30 5,25', 2).cut(M, '4:4,16 8,16 5,25|3:8,16 11,16 11,21 8,24 5,25|1:5,25 8,24 13,24 10,30').cut(M, '3:21,16 24,16 24,24 21,21|2:24,16 28,16 27,25 24,24|1:27,25 24,24 19,24 22,30');
      p.sym(M, '16,2 10,5 5,10 4,17 16,17', 2).cut(M, '4:16,2 10,5 12,9|3:10,5 5,10 9,12 12,9|2:5,10 4,17 9,17 9,12|3:12,9 9,12 9,17 16,17 16,9|4:16,2 12,9 16,9|3:16,2 20,9 16,9|2:16,9 20,9 23,12 23,17 16,17|1:16,2 22,5 20,9|2:22,5 27,10 23,12 20,9|1:27,10 28,17 23,17 23,12').ln(M, 4, '13,10 11,12'); p.sym(K, '16,14 4,15 4,18 12,18 16,20', 'f'); p.one(G, '16,12 19,15.5 16,20 13,15.5', 2).ln(M, 4, '15,14 14,15').ln(K, 1, '16,19 18,17'); },
    chest: p => { const { M, K, C, H, G } = p;
      p.sym(H, '16,4 11,4 11,11 16,12', 'h'); p.sym(C, '16,20 9,20 7,29 16,30', 'c').ln(K, 2, '8,28 23,28').ln(K, 1, '8,29 23,29'); p.sym(M, '16,11 11,6 7,9 7,18 11,24 16,27', 2).cut(M, '4:11,6 7,9 12,13|3:7,9 7,18 12,13|3:11,6 12,13 16,15 16,10|2:7,18 12,13 16,20|1:7,18 16,20 11,24|2:11,24 16,20 16,27|3:16,10 21,6 20,13 16,15|2:21,6 25,9 20,13|1:25,9 25,18 20,13|2:20,13 25,18 16,20|1:25,18 21,24 16,20|1:21,24 16,27 16,20|3:12,13 16,15 16,20|2:20,13 16,15 16,20').ln(M, 4, '8,18 15,20');
      p.sym(K, '~16,10 13,9 11,4 9,6 11,10 16,12', 'f'); p.one(K, '16,11.4 20.4,16 16,20.6 11.6,16', 'f').one(G, '16,13.2 18.6,16 16,19 13.4,16', 2).pin(15, 14, '4').pin(14, 15, '4');
      p.two(M, '9,5 4,5 1,10 3,16 7,17 10,12', 2).cut(M, '4:9,5 4,5 5,9|3:4,5 1,10 5,9|3:9,5 5,9 7,12 10,12|2:1,10 5,9 7,12 3,16|1:3,16 7,12 10,12 7,17').cut(M, '4:23,5 28,5 26,9|2:28,5 31,10 26,9|3:23,5 26,9 24,12 22,12|2:26,9 24,12 29,16 31,10|1:29,16 24,12 22,12 25,17'); },
    legs: p => { const { M, K, C, G } = p;
      p.two(C, '7,6 16,6 15,16 14.5,29 6.5,29 6,16', 'c').two(M, '5,8 15,8 14,16 6,17', 2).cut(M, '4:5,8 10,8 8,12|3:5,8 8,12 6,17|3:10,8 15,8 14,16 8,12|1:8,12 14,16 6,17').cut(M, '4:17,8 22,8 20,12|3:17,8 20,12 18,16|2:22,8 27,8 26,17 20,12|1:20,12 26,17 18,16');
      p.two(M, '7,23 14,23 13,30 8,30', 'p').two(M, '10,15 14,19 10,25 6,19', 2).cut(M, '4:10,15 6,19 10,19|3:10,15 14,19 10,19|2:6,19 10,19 10,25|1:10,19 14,19 10,25').cut(M, '4:22,15 18,19 22,19|3:22,15 26,19 22,19|2:18,19 22,19 22,25|1:22,19 26,19 22,25'); p.sym(K, '16,3 6,3 5.5,7 13,7 16,10', 'f').one(G, '16,3 18.2,5.5 16,8.4 13.8,5.5', 2).pin(15, 4, '4'); },
    feet: p => p.pair(() => { const { M, K, H } = p;
      p.one(H, '9.5,5 15.5,5 17,6.5 17,10 8,10 8,6.5', 'h').one(M, '8,8 17,8 17,18 19,29 1,29 1,25 8,19', 2).cut(M, '4:8,8 12,8 11,14 8,19|3:12,8 14,18 8,19 11,14|1:12,8 17,8 17,18 14,18|4:8,19 1,25 7,24|2:1,25 7,24 6,29 1,29|3:8,19 14,18 13,24 7,24|2:7,24 13,24 12,29 6,29|1:14,18 17,18 19,29 12,29 13,24'); p.one(K, '1,27.4 19,27.4 19,30 1,30', 'f').one(K, '7,6 12,8 18,6 18,10 12,12 7,10', 'f'); }),
  },
  dragon: {
    head: p => { const { M, K, H } = p, V = p.V;
      p.horn(V, '~9,9 4,9 1.8,5 3,1.6', 2.4, 0.4, 'f', true).pin(4, 9, '..'); p.sym(H, '16,15 8,15 8,29 16,29', 'h'); p.two(M, '4,14 11,15 10,20 13,23 13,27 10,30 5,25', 's').tile(SCALE, 1); p.sym(M, '~16,5 10,6 6,10 4,17 11,17 16,20', 's').tile(SCALE, 0);
      p.horn(M, '~6,14 11,15 15,19', 1.3, 1, 'f', true); p.shard(K, 11, 9, 9, 3, 1.5, 0.3).shard(K, 21, 9, 23, 3, 1.5, 0.3).shard(K, 16, 14, 16, 8, 1.7, 0.3).shard(K, 16, 9, 16, 1, 2.2, 0.3); p.pin(13, 20, 'L/L', true); },
    chest: p => { const { M, K, H, P } = p, V = p.V;
      p.sym(P, '16,8 6,8 1,22 1,29 4,26 6,30 8,27 16,29', 2).ln(p.C, 1, '7,12 4,25', true).ln(K, 2, '1,28 4,25 6,29 8,26', true); p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.sym(M, '16,12 11,6 7,9 8,18 9,24 8,28 16,30', 's').tile(SCALE, 0); p.sym(K, '~16,9 13,10 12,16 13,24 14,29 16,29', 'c'); for (const y of [13, 17, 21, 25]) p.ln(K, 1, `13,${y} 18,${y}`);
      p.pin(9, 15, 'g/g', true).pin(10, 21, 'g', true).pin(9, 11, 'g', true); p.horn(V, '~4,8 2,6 2,2', 1.7, 0.4, 'f', true).horn(V, '~8,7 7,5 8,2', 1.5, 0.4, 'f', true).two(M, '~10,6 5,6 2,10 2,15 6,17 10,13', 's').tile(SCALE, 2).ln(K, 2, '~2,15 6,16 9,13', true); },
    legs: p => { const { M, K, C } = p, V = p.V;
      p.shard(K, 7, 12, 2, 9, 1.8, 0.3).shard(K, 6.5, 18, 2, 15, 1.8, 0.3).shard(K, 7, 25, 3, 22, 1.6, 0.3).shard(K, 25, 12, 30, 9, 1.8, 0.3).shard(K, 25.5, 18, 30, 15, 1.8, 0.3).shard(K, 25, 25, 29, 22, 1.6, 0.3);
      p.two(M, '6,6 16,6 15.5,16 14.5,30 7,30 5.5,16', 's').tile(SCALE, 0); p.two(M, '~7,17 10,16 14,17 14,21 10,23 7,21', 'r').horn(V, '8,19 7.5,23', 1.1, 0.4, 'f', true).horn(V, '10.5,19.5 10.5,25', 1.2, 0.4, 'f', true).horn(V, '13,19 13.5,23', 1.1, 0.4, 'f', true); p.sym(C, '16,3 7,3 6,7 16,7', 'f').one(K, '16,2 19,5 16,9 13,5', 'f').pin(15, 4, 'gg/gg'); },
    feet: p => p.pair(() => { const { M, K, C, H } = p, V = p.V;
      p.shard(K, 16, 14, 21, 11, 1.8, 0.3).one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(M, '~8,9 17,9 17,19 18,27 13,29 4,29 2,25 5,21 8,19', 's').tile(SCALE, 0).one(C, '6,28 19,28 19,30 6,30', 1).horn(M, '7,9 18,9', 1.4, 1.4, 'f').ln(K, 2, '8,9 16,9'); p.one(V, '~4,24 7,24 6,28 1.4,30.6 2.4,26', 'f').one(V, '~8,24 11,24 10,28 5.6,30.6 6.6,26', 'f').one(V, '~12,24 15,24 14,28 9.6,30.6 10.6,26', 'f'); }),
  },
  crystal: {
    head: p => { const { M, K, H, G } = p;
      p.sym(H, '~16,17 7,17 4,20 8,22 16,23', 'h'); p.shard(K, 9, 19, 7, 11, 1.8).shard(K, 22, 19, 24, 9, 1.8).shard(M, 6, 21, 2.6, 10, 2.2).shard(M, 26, 21, 29.5, 13, 2).shard(M, 11, 22, 9.5, 5, 2.6).shard(M, 21.5, 22, 23, 7, 2.5).shard(G, 13, 22, 12.5, 12, 1.8).shard(M, 16.5, 23, 16.8, 1.2, 3.2);
      p.sym(K, '~16,20 9,19 4,17 3,20 5,26 10,28 16,29', 'r').ln(K, 1, '~5,24 10,26 16,27', true); p.shard(M, 8, 26, 7.5, 20, 1.4).shard(M, 24, 26, 24.5, 20, 1.4); p.one(G, '16,19 18.6,23 16,27 13.4,23', 2).ln(M, 4, '15,21 14,22'); },
    chest: p => { const { M, K, C, H, G, P } = p;
      p.sym(P, '16,8 7,8 3,27 6,30 16,30', 2).ln(G, 2, '3,27 6,29', true); p.sym(H, '16,4 11,4 11,10 16,11', 'h'); p.sym(C, '16,20 9,20 8,29 16,30', 'c'); p.sym(M, '16,11 11,6 7,9 8,18 12,25 16,27', 2).cut(M, '4:11,6 7,9 11,13|3:7,9 8,18 11,13|3:11,6 11,13 16,16 16,8|2:8,18 11,13 16,16 12,25|1:12,25 16,16 16,27|3:16,8 21,6 21,13 16,16|2:21,6 25,9 21,13|1:25,9 24,18 21,13|1:21,13 24,18 20,25 16,16|2:16,16 20,25 16,27'); p.sym(K, '16,9 12,7 11,4 9,6 11,10 16,12', 'f');
      p.one(K, '16,12 20,17 16,22 12,17', 'f').one(G, '16,13.6 18.4,17 16,20.4 13.6,17', 2).ln(M, 4, '15,15 14,16'); p.one(M, '22,7 27,6 30,10 29,15 25,17 22,13', 2).cut(M, '4:22,7 27,6 26,10|3:22,7 26,10 24,13 22,13|2:27,6 30,10 26,10|1:30,10 29,15 26,10|1:22,13 24,13 26,10 29,15 25,17').ln(K, 2, '22,14 25,16 29,14'); p.one(M, '~10,7 5,8 2,11 3,16 7,17 10,13', 'r').ln(K, 2, '~2,14 6,16 9,13'); p.shard(K, 8, 11, 10.5, 2, 1.7).shard(M, 4, 12, 1.4, 5, 1.8).shard(M, 6, 12, 5.4, 1, 2.3).shard(G, 7, 13, 9, 7, 1.5).shard(M, 4, 14, 2, 9.5, 1.4); },
    legs: p => { const { M, K, C, G } = p;
      p.two(C, '7,6 16,6 15,16 14.5,29 6.5,29 6,16', 'c').two(M, '7,21 14,21 13.5,30 7,30', 'p').two(M, '6,8 15,8 14,16 7,17', 'p'); p.shard(K, 7, 13, 3.5, 8, 1.6).shard(M, 7, 11, 5, 2, 2).shard(M, 7.5, 14, 2, 12.5, 1.7).shard(K, 25, 12, 28, 7, 1.7).shard(M, 24.6, 13, 29.6, 11.5, 1.6);
      p.two(M, '~7,18 10,16 14,18 13,22 10,23 7,22', 'r'); p.shard(M, 8.5, 21, 5, 16, 1.6).shard(G, 10.5, 22, 10.5, 15, 1.9).shard(M, 24, 21, 27, 17, 1.5).shard(G, 21.5, 22, 21.5, 15, 1.9); p.sym(K, '16,3 8,3 7,7 13,8 16,10', 'f').one(G, '16,3 18.2,5.5 16,8.4 13.8,5.5', 2).pin(15, 4, '4'); },
    feet: p => p.pair(() => { const { M, K, C, H, G } = p;
      p.one(H, '9.5,6 15.5,6 17,7.5 17,10 8,10 8,7.5', 'h').one(M, '8,8 17,8 17,19 18,29 2,29 2,25 8,20', 2).cut(M, '4:8,8 11,8 10,14 8,20|3:11,8 14,8 14,19 8,20 10,14|1:14,8 17,8 17,19 14,19|4:8,20 2,25 7,25|3:8,20 14,19 13,25 7,25|2:2,25 7,25 13,25 12,29 2,29|1:14,19 17,19 18,29 12,29 13,25'); p.one(C, '2,28 19,28 19,30 2,30', 'f').one(K, '7,7 12,9 18,7 18,10 12,12 7,10', 'f').horn(K, '8,19 17,18', 0.7, 0.7, 'f'); p.shard(K, 16, 23, 20.5, 17, 1.5).shard(M, 16, 25, 17.5, 13, 1.9).shard(G, 16.5, 27, 20.6, 22, 1.5); }),
  },
};

/* ---------- empty slots: the plain shape of the piece in slate ---------- */
const SLATE: Ramp = ['#35464f', '#4a5d68', '#4a5d68', '#4a5d68', '#4a5d68'];
const EMPTY: Record<string, Art> = {
  slot_head: p => { p.sym(SLATE, '16,4 11,4 8,6 6,9 5,13 5,26 8,29 12,29 12,20 16,20', 1).ln(SLATE, 0, '6,16 16,16', true, true).ln(SLATE, 0, '15,6 15,15', true, true); },
  slot_chest: p => { p.sym(SLATE, '16,11 12,9 11,5 7,5 3,8 2,16 7,17 8,28 16,29', 1).ln(SLATE, 0, '8,10 8,16', true, true).ln(SLATE, 0, '9,23 16,23', true, true).ln(SLATE, 0, '15,12 15,22', true, true); },
  slot_legs: p => { p.sym(SLATE, '16,3 7,3 5,16 6,29 14,29 15,14 16,13', 1).ln(SLATE, 0, '7,7 16,7', true, true).ln(SLATE, 0, '6,18 14,18', true, true).ln(SLATE, 0, '6,22 14,22', true, true); },
  slot_feet: p => { p.pair(() => { p.one(SLATE, '8,7 17,7 17,19 18,24 18,30 2,30 2,25 5,22 8,20', 1).ln(SLATE, 0, '7,11 18,11', false, true).ln(SLATE, 0, '1,27 18,27', false, true); }, true); },
};
/** Ids of the four placeholders, in the order head, chest, legs, feet. */
export const EMPTY_SLOTS = Object.keys(EMPTY);

/** A fresh 32x32 picture of a piece of armour or of an empty slot; null for any other id. */
export function armorBitmap(id: string): HTMLCanvasElement | null {
  const q = pieceOf(id), art = q ? DRAW[q.set][q.slot] : EMPTY[id]; if (!art) return null;
  const p = new Smith(q?.set ?? 'iron'); art(p); return p.bitmap(q ? INK : undefined);
}
