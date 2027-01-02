// Small pixel glyphs that only the interface needs. Same rules as icons.ts: 16x16, painted by code, outlined by itself.
import { icon, iconBitmap } from './icons';

const INK = '#0b1216', C = '#fbf0d9', D = '#cdb285', G = '#ffcf70', O = '#e0913a', K = '#c79a4b', B = '#8fe3ff', b = '#3f86c4', S = '#dfe6ee', s = '#8b98a5', M = '#8fbf6a', m = '#527f43', R = '#ef6f5e', r = '#a93c3c', W = '#ffffff';
/** "x y w h colour" boxes, painted in order. */
const box = (...q: [number, number, number, number, string][]) => q;
const run = (pts: string, c: string) => pts.split(' ').map(p => { const [x, y] = p.split(',').map(Number); return [x, y, 1, 1, c] as [number, number, number, number, string]; });
const cube = (x: number, y: number, a: string, e: string) => box([x, y, 5, 5, a], [x, y + 4, 5, 1, e], [x + 4, y, 1, 5, e]);
const cloud = (c: string, d: string) => box([4, 4, 7, 5, c], [6, 2, 4, 3, c], [2, 6, 12, 3, c], [2, 8, 12, 1, d], [10, 4, 2, 3, c]);
const GLYPH: Record<string, [number, number, number, number, string][]> = {
  g_single: box([4, 4, 8, 8, G], [4, 11, 8, 1, O], [11, 4, 1, 8, O], [4, 4, 7, 1, '#fff2b8']),
  g_paint: [...box([9, 1, 5, 5, D], [10, 2, 3, 3, C], [7, 6, 3, 3, K]), ...cube(1, 9, G, O), ...cube(7, 9, G, O)],
  g_line: [...cube(1, 10, G, O), ...cube(6, 5, G, O), ...cube(11, 0, G, O)],
  g_box: box([2, 2, 12, 12, G], [4, 4, 8, 8, INK], [2, 13, 12, 1, O], [13, 2, 1, 12, O], [5, 5, 6, 6, '#3a4d55']),
  g_pick: [...box([10, 1, 4, 4, R], [9, 3, 4, 4, r], [8, 5, 2, 2, C]), ...run('7,6 8,7 6,7 7,8 5,8 6,9 4,9 5,10 3,10 4,11 2,12 3,12 2,13', B), ...run('9,6 8,8 7,9 6,10 5,11 3,13', b)],
  g_undo: box([2, 5, 2, 3, C], [3, 4, 2, 5, C], [5, 2, 2, 9, C], [7, 5, 4, 3, C], [10, 6, 3, 4, C], [11, 8, 3, 4, C], [9, 11, 4, 2, D], [7, 12, 3, 2, D]),
  g_redo: box([12, 5, 2, 3, C], [11, 4, 2, 5, C], [9, 2, 2, 9, C], [5, 5, 4, 3, C], [3, 6, 3, 4, C], [2, 8, 3, 4, C], [3, 11, 4, 2, D], [6, 12, 3, 2, D]),
  g_catalog: [...cube(2, 2, M, m), ...cube(9, 2, G, O), ...cube(2, 9, B, b), ...cube(9, 9, R, r)],
  g_fly: box([1, 4, 4, 2, W], [1, 6, 6, 2, S], [3, 8, 5, 2, S], [5, 10, 3, 1, s], [11, 4, 4, 2, W], [9, 6, 6, 2, S], [8, 8, 5, 2, S], [8, 10, 3, 1, s]),
  g_up: box([7, 2, 2, 1, C], [6, 3, 4, 2, C], [5, 5, 6, 2, C], [3, 7, 10, 2, C], [6, 9, 4, 5, C], [6, 13, 4, 1, D]),
  g_down: box([6, 2, 4, 5, C], [3, 7, 10, 2, C], [5, 9, 6, 2, C], [6, 11, 4, 2, C], [7, 13, 2, 1, D]),
  g_camera: box([1, 4, 14, 10, s], [1, 4, 14, 1, S], [5, 2, 6, 3, s], [6, 2, 4, 1, S], [5, 6, 6, 6, INK], [6, 7, 4, 4, b], [6, 7, 2, 2, B], [12, 5, 2, 2, G]),
  g_plus: box([7, 3, 2, 10, C], [3, 7, 10, 2, C]), g_minus: box([3, 7, 10, 2, C]),
  g_search: [...box([4, 2, 5, 1, C], [4, 9, 5, 1, C], [2, 4, 1, 4, C], [10, 4, 1, 4, C], [3, 3, 1, 1, C], [9, 3, 1, 1, C], [3, 8, 1, 1, C], [9, 8, 1, 1, C], [4, 4, 5, 4, '#3f86c466']), ...run('10,10 11,10 10,11 11,11 12,11 11,12 12,12 13,12 12,13 13,13', K)],
  g_trash: box([3, 3, 10, 2, S], [6, 1, 4, 2, s], [4, 5, 8, 9, s], [5, 6, 1, 7, INK], [8, 6, 1, 7, INK], [10, 6, 1, 7, INK]),
  g_play: box([4, 2, 2, 12, C], [6, 3, 2, 10, C], [8, 4, 2, 8, C], [10, 6, 2, 4, C], [12, 7, 1, 2, D]),
  g_dice: box([2, 2, 12, 12, C], [2, 13, 12, 1, D], [13, 2, 1, 12, D], [4, 4, 2, 2, r], [10, 4, 2, 2, r], [7, 7, 2, 2, r], [4, 10, 2, 2, r], [10, 10, 2, 2, r]),
  g_rain: [...cloud('#a9bccb', '#74889a'), ...box([4, 10, 1, 3, B], [8, 11, 1, 3, B], [12, 10, 1, 3, B])],
  g_snow: [...cloud('#e8f1fb', '#a9bccb'), ...box([4, 11, 2, 2, W], [8, 12, 2, 2, W], [11, 10, 2, 2, W])],
  g_check: run('3,8 4,9 5,10 6,11 3,7 4,8 5,9 6,10 7,9 8,8 9,7 10,6 11,5 12,4 7,10 8,9 9,8 10,7 11,6 12,5', M),
  g_reset: box([4, 2, 7, 2, C], [2, 4, 2, 7, C], [4, 11, 7, 2, D], [11, 9, 2, 3, D], [10, 1, 2, 5, C], [12, 2, 1, 3, C]),
  g_mirror: box([7, 1, 2, 14, K], [1, 7, 5, 2, C], [2, 5, 2, 6, C], [10, 7, 5, 2, C], [12, 5, 2, 6, C]),
  g_more: box([2, 7, 3, 3, C], [7, 7, 3, 3, C], [12, 7, 3, 3, C]),
  g_fist: box([3, 5, 10, 7, '#eab68c'], [3, 5, 10, 1, '#ffe0c2'], [5, 6, 1, 3, '#c98d68'], [8, 6, 1, 3, '#c98d68'], [11, 6, 1, 3, '#c98d68'], [3, 11, 10, 1, '#c98d68'], [2, 7, 3, 3, '#eab68c'], [5, 12, 6, 2, r]),
  g_look: box([5, 1, 6, 2, '#7a5140'], [4, 3, 8, 2, '#4b2f25'], [4, 5, 8, 4, '#eab68c'], [6, 6, 1, 2, INK], [9, 6, 1, 2, INK], [3, 9, 10, 5, b], [3, 9, 10, 1, B], [7, 9, 2, 3, C]),
  g_book: box([1, 3, 7, 10, '#a84f5e'], [8, 3, 7, 10, '#8a3a4a'], [2, 2, 6, 10, C], [8, 2, 6, 10, D], [3, 4, 4, 1, K], [3, 6, 4, 1, K], [3, 8, 3, 1, K], [9, 4, 4, 1, O], [9, 6, 4, 1, O], [9, 8, 2, 1, O], [7, 3, 2, 10, '#7a3040'], [1, 12, 14, 1, '#7a3040']),
  g_sort: box([2, 3, 12, 2, C], [2, 7, 9, 2, C], [2, 11, 6, 2, C]),
  g_snow_flake: run('8,2 8,14 2,8 14,8', B),
  g_pads: box([1, 4, 14, 8, s], [1, 4, 14, 1, S], [3, 7, 4, 1, INK], [4, 6, 2, 3, INK], [10, 6, 2, 2, R], [12, 8, 1, 2, G]),
  g_creature: box([3, 5, 10, 8, '#7a5bd6'], [4, 3, 8, 3, '#a27fec'], [5, 7, 2, 3, W], [9, 7, 2, 3, W], [6, 8, 1, 2, INK], [10, 8, 1, 2, INK], [3, 13, 2, 1, '#4a3590'], [7, 13, 2, 1, '#4a3590'], [11, 13, 2, 1, '#4a3590']),
  g_dream: box([5, 2, 3, 1, G], [3, 3, 4, 2, G], [2, 5, 4, 5, G], [3, 10, 4, 2, O], [5, 12, 5, 1, O], [9, 10, 3, 2, O], [11, 3, 2, 2, B], [13, 7, 1, 1, B]),
};
const cache = new Map<string, HTMLCanvasElement>();
export function glyphBitmap(id: string): HTMLCanvasElement {
  const q = GLYPH[id]; if (!q) return iconBitmap(id); let cv = cache.get(id); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 16; const x = cv.getContext('2d')!; for (const [a, e, w, h, c] of q) { x.fillStyle = c; x.fillRect(a, e, w, h); }
  const im = x.getImageData(0, 0, 16, 16), d = im.data, on = (i: number, j: number) => i >= 0 && j >= 0 && i < 16 && j < 16 && d[(j * 16 + i) * 4 + 3] > 40, add: [number, number][] = [];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) add.push([i, j]);
  x.fillStyle = INK; for (const [i, j] of add) x.fillRect(i, j, 1, 1); cache.set(id, cv); return cv;
}
/** Any icon: the interface's own glyphs first, then the game's. */
export function pic(id: string, scale = 2): HTMLCanvasElement {
  if (!GLYPH[id]) return icon(id, scale);
  const src = glyphBitmap(id), cv = document.createElement('canvas'); cv.width = cv.height = 16; cv.className = 'pxi'; cv.style.width = cv.style.height = 16 * scale + 'px'; cv.getContext('2d')!.drawImage(src, 0, 0); cv.setAttribute('aria-hidden', 'true'); return cv;
}
