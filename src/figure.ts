// The body language of everyone on two legs: small square blocks, and every hairdo, hat, coat and boot made of them.
// Used by Hero (actors.ts), the villagers (npcs.ts) and the character editor (looks.ts).
import * as THREE from 'three';
import { Builder } from './mesh';
import type { ArmorId, Look } from './api';

const cols = new Map<string, THREE.Color>();
const col = (h: string) => { let q = cols.get(h); if (!q) { if (cols.size > 900) cols.clear(); cols.set(h, q = new THREE.Color(h)); } return q; };
export const mix = (a: string, b: string, t: number) => '#' + col(a).clone().lerp(col(b), t).getHexString();
/** One shade down (towards ink) and one up (towards candle light). */
export const dk = (a: string, t = 0.3) => mix(a, '#1d1428', t), lt = (a: string, t = 0.25) => mix(tone(a, t * 0.3), '#fff3d8', t * 0.3);

/** Same colour, more or less light: stays as vivid as it was. */
const tone = (a: string, l: number) => '#' + col(a).clone().offsetHSL(0, 0, l).getHexString();

/* ---------- blocks ---------- */
/** Collects plain square boxes into one geometry: no bevels, no balls. x and z are the middle, y is the bottom. A colour that starts with '*' glows (needs a BodyMat). */
export class Clay {
  private b = new Builder(); private n = 0; ox = 0; oy = 0; oz = 0;
  get empty() { return !this.b.pos.length; }
  /** One box, tilted around (0, py, pz) when it really has to be. Each is a hair larger than the one before, so faces that share a plane never flicker. */
  private box(x: number, y: number, z: number, w: number, h: number, d: number, k: string, rx = 0, rz = 0, py = y + h / 2) {
    const glow = k[0] === '*' ? 1 : 0, q = col(glow ? k.slice(1) : k), g = (this.n++ % 24) * 0.0006, b = this.b, i0 = b.pos.length, m = b.nor.length; b.box(-w / 2 - g, y - py - g, -d / 2 - g, w + g * 2, h + g * 2, d + g * 2, q, 63, () => glow);
    const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), turn = (a: number[], i: number, X: number, Y: number, Z: number) => { const y1 = a[i + 1] * cx - a[i + 2] * sx, z1 = a[i + 1] * sx + a[i + 2] * cx, x1 = a[i] * cz - y1 * sz, y2 = a[i] * sz + y1 * cz; a[i] = x1 + X; a[i + 1] = y2 + Y; a[i + 2] = z1 + Z; };
    for (let i = i0; i < b.pos.length; i += 3) turn(b.pos, i, x + this.ox, py + this.oy, z + this.oz); for (let i = m; i < b.nor.length; i += 3) turn(b.nor, i, 0, 0, 0);
  }
  /** Box. top and bot = width of the ends: a strong taper becomes steps. Small tilts are straightened, so everything sits square. */
  p(x: number, y: number, z: number, w: number, h: number, d: number, k: string, _bevel = 0, top = 1, bot = 1, rx = 0, rz = 0): this {
    const flat = Math.max(Math.abs(rx), Math.abs(rz)) < 0.65; if (flat) rx = rz = 0; const lo = Math.min(top, bot), hi = Math.max(top, bot), mid = y + h / 2;
    if (lo / hi > 0.62) { const f = (top + bot) / 2; this.box(x, y, z, w * f, h, d * f, k, rx, rz); return this; }
    const n = lo / hi < 0.35 && h > 0.18 ? 3 : 2; for (let i = 0; i < n; i++) { const f = bot + (top - bot) * ((i + 0.5) / n); this.box(x, y + (h / n) * i, z, w * f, h / n, d * f, k, rx, rz, mid); } return this;
  }
  /** The same shape on both sides. */
  two(x: number, y: number, z: number, w: number, h: number, d: number, k: string, bevel = 0, top = 1, bot = 1, rx = 0, rz = 0): this { return this.p(x, y, z, w, h, d, k, bevel, top, bot, rx, rz).p(-x, y, z, w, h, d, k, bevel, top, bot, rx, -rz); }
  /** Square slab, stepped cone or skirt: r = half width, R = half depth, top = size of the upper end. */
  c(x: number, y: number, z: number, r: number, h: number, R: number, k: string, top = 1, _n = 4, rx = 0, rz = 0): this {
    if (Math.max(Math.abs(rx), Math.abs(rz)) < 0.45) rx = rz = 0; const n = h < 0.13 || top > 0.88 ? 1 : top < 0.6 && h > 0.2 ? 3 : 2, w = r * 1.86, d = R * 1.86;
    for (let i = 0; i < n; i++) { const f = 1 + (top - 1) * (n === 1 ? 0.5 : i / (n - 1)); this.box(x, y + (h / n) * i, z, w * f, h / n, d * f, k, rx, rz, y + h / 2); } return this;
  }
  /** Block with a smaller block on top. */
  o(x: number, y: number, z: number, w: number, h: number, d: number, k: string, _full = 0, _rx = 0, _rz = 0): this { if (h < 0.22) this.box(x, y, z, w * 0.92, h, d * 0.92, k); else { this.box(x, y, z, w * 0.95, h * 0.84, d * 0.95, k); this.box(x, y + h * 0.84, z, w * 0.74, h * 0.16, d * 0.74, k); } return this; }
  /** Something worn over the whole head: closed above the forehead, open in front of the face. */
  shell(y: number, z: number, w: number, h: number, d: number, k: string, line = 0.44): this { const b = z - d / 2, back = 0.02; this.box(0, y, (b + back) / 2, w, line - y, back - b, k); this.box(0, line, z, w, y + h - 0.07 - line, d, k); this.box(0, y + h - 0.07, z, w * 0.8, 0.07, d * 0.8, k); return this; }
  /** Old style boxes: minimum corner first. */
  boxes(list: [number, number, number, number, number, number, string][], bevel = 0.2): this { for (const [x, y, z, w, h, d, k] of list) this.p(x + w / 2, y, z + d / 2, w, h, d, k, bevel); return this; }
  geometry(): THREE.BufferGeometry { return this.b.geometry(); }
}

/* ---------- heads ---------- */
export const INK = '#2a1f30';
/** Head without hair. The face is flat at z = 0.28, eyes sit at x = 0.14, the crown at y = 0.56. */
export function skull(k: Clay, skin: string, ears = true) {
  k.p(0, 0, 0, 0.62, 0.56, 0.55, skin);
  if (ears) k.two(0.325, 0.15, -0.03, 0.11, 0.16, 0.13, skin, 0.35).two(0.365, 0.185, -0.01, 0.05, 0.08, 0.07, mix(skin, '#d8573f', 0.3), 0.3);
  k.p(0, 0.155, 0.285, 0.075, 0.055, 0.05, mix(skin, '#d8573f', 0.2), 0.35);
}
/** Eyes, brows and a small smile. */
export function eyes(k: Clay, kind: string, iris: string, brow: string, skin: string) {
  const I = 0.14, w = '#ffffff', I2 = lt(iris, 0.35); let B = 0.41, tilt = -0.1;
  switch (kind) {
    case 'dot': k.two(I, 0.17, 0.27, 0.1, 0.13, 0.06, INK, 0.35).two(I + 0.02, 0.18, 0.285, 0.05, 0.04, 0.05, iris, 0.1); for (const s of [-1, 1]) k.p(s * I + 0.02, 0.25, 0.29, 0.04, 0.04, 0.05, w, 0.1); B = 0.36; break;
    case 'sleepy': k.two(I, 0.15, 0.27, 0.14, 0.13, 0.06, INK, 0.2).two(I, 0.15, 0.285, 0.1, 0.07, 0.05, iris, 0.15).two(I, 0.255, 0.28, 0.17, 0.05, 0.07, dk(skin, 0.38), 0.2); for (const s of [-1, 1]) k.p(s * I + 0.03, 0.2, 0.295, 0.04, 0.045, 0.04, w, 0.1); tilt = -0.22; B = 0.37; break;
    case 'sharp': k.two(I, 0.17, 0.27, 0.15, 0.13, 0.06, INK, 0.2, 1, 0.8, 0, 0.18).two(I, 0.17, 0.285, 0.09, 0.09, 0.05, iris, 0.15).two(I + 0.07, 0.275, 0.275, 0.12, 0.045, 0.06, INK, 0.2, 1, 1, 0, 0.5); for (const s of [-1, 1]) k.p(s * I + 0.025, 0.235, 0.295, 0.04, 0.045, 0.04, w, 0.1); tilt = 0.32; B = 0.37; break;
    case 'lash': k.two(I, 0.14, 0.27, 0.125, 0.2, 0.06, INK, 0.3).two(I, 0.145, 0.285, 0.09, 0.1, 0.05, iris, 0.2).two(I + 0.075, 0.29, 0.27, 0.1, 0.04, 0.06, INK, 0.2, 1, 1, 0, 0.5).two(I + 0.08, 0.235, 0.262, 0.07, 0.035, 0.05, INK, 0.2, 1, 1, 0, 0.2); for (const s of [-1, 1]) k.p(s * I + 0.025, 0.255, 0.295, 0.05, 0.055, 0.04, w, 0.1); tilt = -0.2; B = 0.415; break;
    case 'starry': k.two(I, 0.12, 0.27, 0.165, 0.24, 0.06, INK, 0.3).two(I, 0.125, 0.285, 0.13, 0.13, 0.05, iris, 0.25).two(I, 0.13, 0.292, 0.08, 0.05, 0.05, I2, 0.2); for (const s of [-1, 1]) k.p(s * I + 0.035, 0.27, 0.295, 0.06, 0.065, 0.045, w, 0.1).p(s * I - 0.04, 0.17, 0.3, 0.035, 0.035, 0.045, w, 0.1); B = 0.42; break;
    case 'smile': k.two(I - 0.03, 0.2, 0.275, 0.08, 0.045, 0.05, INK, 0.3, 1, 1, 0, -0.5).two(I + 0.03, 0.2, 0.275, 0.08, 0.045, 0.05, INK, 0.3, 1, 1, 0, 0.5); B = 0.34; tilt = -0.2; break; // villagers only
    default: k.two(I, 0.15, 0.27, 0.135, 0.205, 0.06, INK, 0.3).two(I, 0.17, 0.285, 0.088, 0.1, 0.05, iris, 0.2).two(I, 0.175, 0.292, 0.055, 0.035, 0.05, I2, 0.2); for (const s of [-1, 1]) k.p(s * I + 0.028, 0.28, 0.295, 0.05, 0.05, 0.045, w, 0.1);
  }
  if (brow) k.two(I + 0.005, B, 0.275, 0.13, 0.038, 0.05, brow, 0.2, 1, 1, 0, tilt); k.p(0, 0.078, 0.272, 0.085, 0.03, 0.03, mix(skin, '#5a1f30', 0.75), 0.3).two(0.056, 0.093, 0.274, 0.032, 0.032, 0.03, mix(skin, '#5a1f30', 0.7), 0.3);
}
/** Closed eyelids, shown for a blink. */
export function lids(k: Clay, skin: string) { k.two(0.14, 0.12, 0.29, 0.175, 0.245, 0.06, skin, 0.2).two(0.14, 0.17, 0.3, 0.15, 0.04, 0.05, dk(mix(skin, '#8a3a30', 0.35), 0.35), 0.2, 1, 1, 0, 0.08); }

export function faceDetail(k: Clay, kind: string, skin: string, hair: string, trim: string) {
  const h = hair, H = dk(h, 0.22), f = mix(skin, '#a8502c', 0.45);
  switch (kind) {
    case 'freckles': for (const s of [-1, 1]) k.p(s * 0.185, 0.125, 0.268, 0.034, 0.034, 0.03, f, 0.1).p(s * 0.24, 0.105, 0.258, 0.034, 0.034, 0.03, f, 0.1).p(s * 0.13, 0.108, 0.27, 0.034, 0.034, 0.03, f, 0.1); break;
    case 'blush': k.two(0.215, 0.045, 0.262, 0.13, 0.085, 0.035, mix(skin, '#f0526a', 0.5), 0.35); break;
    case 'scar': k.p(0.17, 0.05, 0.285, 0.045, 0.4, 0.045, mix(skin, '#c8384a', 0.55), 0.2, 0.7, 0.7, 0, -0.16).p(0.18, 0.34, 0.285, 0.13, 0.035, 0.045, mix(skin, '#c8384a', 0.45), 0.2, 1, 1, 0, 0.1).p(0.17, 0.1, 0.285, 0.12, 0.035, 0.045, mix(skin, '#c8384a', 0.45), 0.2); break;
    case 'beard': k.p(0, -0.1, 0.12, 0.52, 0.19, 0.4, h, 0.35, 1, 0.68).two(0.285, -0.02, 0.1, 0.12, 0.24, 0.24, h, 0.35).p(0, -0.18, 0.2, 0.28, 0.16, 0.2, H, 0.35, 1, 0.5).two(0.085, 0.085, 0.29, 0.17, 0.06, 0.07, lt(h, 0.12), 0.35, 1, 1, 0, -0.2); break;
    case 'moustache': k.two(0.09, 0.075, 0.3, 0.19, 0.075, 0.08, h, 0.35, 1, 1, 0, -0.18).two(0.2, 0.09, 0.29, 0.07, 0.085, 0.07, H, 0.35, 0.6, 1, 0, -0.5); break;
    case 'glasses': { const g = '#a87432'; for (const s of [-1, 1]) k.p(s * 0.15, 0.33, 0.33, 0.21, 0.03, 0.04, g, 0.15).p(s * 0.15, 0.1, 0.33, 0.21, 0.03, 0.04, g, 0.15).p(s * 0.255, 0.12, 0.33, 0.03, 0.23, 0.04, g, 0.15).p(s * 0.047, 0.12, 0.33, 0.03, 0.23, 0.04, g, 0.15).p(s * 0.315, 0.24, 0.16, 0.035, 0.04, 0.36, g, 0.15); k.p(0, 0.22, 0.335, 0.08, 0.035, 0.04, g, 0.15); break; }
    case 'paint': k.two(0.21, 0.06, 0.266, 0.15, 0.045, 0.04, trim, 0.2, 1, 1, 0, 0.15).two(0.215, -0.01, 0.245, 0.12, 0.045, 0.04, trim, 0.2, 1, 1, 0, 0.15).p(0, 0.4, 0.27, 0.06, 0.12, 0.05, trim, 0.2, 0.5, 1); break;
  }
}

/* ---------- hair ---------- */
/** cap = volume above the hat line, side = temples and neck, fringe = over the forehead, tail = whatever hangs down, keep = never hidden. */
export type HairLayer = 'cap' | 'side' | 'fringe' | 'tail' | 'keep';
/** r = half width at the forehead, top = height of the crown: open hats are sized by these. */
export const HAIR_FIT: Record<string, { r: number; top: number }> = { afro: { r: 0.5, top: 0.9 }, curly: { r: 0.41, top: 0.7 }, bald: { r: 0.31, top: 0.56 }, mohawk: { r: 0.32, top: 0.58 }, undercut: { r: 0.36, top: 0.68 }, hijab: { r: 0.355, top: 0.63 }, long: { r: 0.37, top: 0.64 } };
export function hair(k: Clay, style: string, h: string, tie: string, on: (l: HairLayer) => boolean) {
  const H = dk(h, 0.16), L = tone(h, 0.075), cap = on('cap'), side = on('side'), fr = on('fringe'), tail = on('tail');
  const dome = (w = 0.7, t = 0.27, d = 0.67) => { if (cap) k.shell(0.2, -0.03, w, t + 0.2, d, h).o(-0.1, 0.4 + t - 0.09, -0.02, w * 0.42, 0.09, d * 0.2, L, 0.55, 0.1, 0.12); };
  // clumps of hair that fall from the crown, drawn in three shades
  const locks = (n: number, r: number, y: number, len: number, turn = 0.3, gap = 0) => { if (cap) for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); if (c > 1 - gap) continue; k.p(s * r, y - (i % 2) * 0.03, c * r * 0.94 - 0.03, 0.25, len, 0.17, i % 3 === 1 ? H : i % 3 ? L : h, 0.36, 0.7, 0.4, -c * 0.62, s * 0.62); } };
  const nape = (y = 0.02) => { if (side) k.p(0, y, -0.2, 0.66, 0.46 - y, 0.3, H, 0.35, 1, 0.86).two(0.315, 0.2, 0.05, 0.08, 0.24, 0.17, h, 0.35, 1, 0.6); };
  switch (style) {
    case 'bald': return;
    case 'short': dome(0.66, 0.24, 0.62); locks(8, 0.27, 0.32, 0.3); nape(0.12); if (fr) k.p(-0.15, 0.37, 0.26, 0.34, 0.13, 0.15, h, 0.4, 1, 0.7, 0, 0.16).p(0.18, 0.4, 0.27, 0.24, 0.11, 0.13, L, 0.4, 1, 0.6, 0, -0.32); if (cap) for (let i = 0; i < 4; i++) k.p(-0.14 + i * 0.12, 0.46 - Math.abs(i - 1) * 0.02, 0.05, 0.18, 0.165, 0.5, i % 2 ? L : h, 0.42, 0.8, 1, 0.1, 0.3 - i * 0.3); return;
    case 'messy':
      dome(0.66, 0.25, 0.63); locks(9, 0.29, 0.3, 0.33, 0.2); nape(0.0);
      if (fr) k.p(-0.24, 0.335, 0.25, 0.17, 0.2, 0.13, h, 0.3, 1, 0.3, 0, -0.25).p(-0.05, 0.375, 0.28, 0.2, 0.17, 0.12, h, 0.3, 1, 0.3, 0, -0.2).p(0.13, 0.385, 0.275, 0.19, 0.16, 0.12, h, 0.3, 1, 0.35, 0, 0.2).p(0.27, 0.32, 0.21, 0.13, 0.2, 0.14, H, 0.3, 1, 0.3, 0, 0.3);
      if (cap) k.p(0.06, 0.58, 0.04, 0.24, 0.24, 0.22, h, 0.3, 0.2, 1, 0.35, -0.35).p(-0.13, 0.58, -0.05, 0.24, 0.22, 0.22, L, 0.3, 0.2, 1, -0.1, 0.5).p(0.09, 0.55, -0.19, 0.24, 0.22, 0.22, H, 0.3, 0.2, 1, -0.15, -0.5).p(-0.36, 0.38, -0.08, 0.2, 0.2, 0.2, h, 0.3, 0.2, 1, -0.2, 1.25).p(0.37, 0.4, -0.1, 0.2, 0.2, 0.2, H, 0.3, 0.2, 1, -0.2, -1.2).p(0.02, 0.38, -0.38, 0.22, 0.2, 0.2, h, 0.3, 0.2, 1, -1.3);
      if (side) k.two(0.3, 0.0, -0.18, 0.16, 0.22, 0.2, H, 0.3, 1, 0.3, 0.3, 0.55).p(0, -0.06, -0.31, 0.24, 0.2, 0.14, h, 0.3, 1, 0.3, 0.45);
      return;
    case 'curly': {
      if (cap) { k.shell(0.22, -0.03, 0.698, 0.44, 0.653, H); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, r = i % 2 ? 0.29 : 0.31; k.o(Math.sin(a) * r, 0.42 + (i % 3) * 0.045, Math.cos(a) * r - 0.02, 0.25, 0.23, 0.25, i % 3 ? h : L, 0.6); } k.o(-0.1, 0.55, 0.05, 0.27, 0.2, 0.27, L, 0.6).o(0.13, 0.54, -0.08, 0.27, 0.2, 0.27, h, 0.6); }
      if (fr) k.p(-0.19, 0.37, 0.25, 0.2, 0.16, 0.17, h, 0.42).p(0.02, 0.4, 0.27, 0.19, 0.14, 0.16, L, 0.42).p(0.2, 0.36, 0.25, 0.18, 0.17, 0.17, h, 0.42);
      if (side) { k.p(0, 0.08, -0.19, 0.64, 0.38, 0.28, H, 0.4); for (const s of [-1, 1]) k.p(s * 0.33, 0.24, 0.02, 0.18, 0.2, 0.2, h, 0.42).p(s * 0.33, 0.08, -0.13, 0.2, 0.2, 0.22, H, 0.42).p(s * 0.17, 0.0, -0.3, 0.22, 0.2, 0.18, h, 0.42); k.p(0, 0.14, -0.35, 0.24, 0.22, 0.16, h, 0.42); }
      return; }
    case 'afro': if (cap) k.shell(0.2, -0.06, 0.86, 0.66, 0.76, h, 0.47).p(0, 0.5, -0.06, 0.96, 0.24, 0.6, H).p(0, 0.5, -0.06, 0.62, 0.24, 0.86, H).p(-0.24, 0.8, 0.12, 0.26, 0.1, 0.22, L).p(0.2, 0.8, -0.16, 0.3, 0.1, 0.24, L).p(0.1, 0.84, 0.08, 0.2, 0.08, 0.2, h).p(0, 0.2, -0.38, 0.6, 0.36, 0.2, H).o(-0.13, 0.8, -0.02, 0.42, 0.13, 0.36, L, 0.55, 0.05, 0.12).p(0.34, 0.68, -0.02, 0.26, 0.2, 0.28, h, 0.45).p(-0.38, 0.52, 0.08, 0.24, 0.24, 0.26, L, 0.45).p(0.2, 0.62, 0.22, 0.26, 0.2, 0.2, h, 0.45); if (side) k.p(0, 0.02, -0.24, 0.86, 0.46, 0.44, H, 0.45, 1, 0.8).two(0.4, 0.14, -0.04, 0.2, 0.34, 0.36, h, 0.45); if (fr) k.p(0, 0.4, 0.24, 0.62, 0.15, 0.18, h, 0.42, 1, 0.94); return;
    case 'braids':
      dome(0.69, 0.25, 0.66); nape(0.06); if (cap) k.p(0, 0.6, 0, 0.035, 0.03, 0.52, dk(h, 0.5), 0.2); if (fr) k.two(0.17, 0.34, 0.25, 0.3, 0.17, 0.13, h, 0.35, 1, 0.75, 0, -0.42);
      if (tail) k.two(0.36, 0.02, 0.08, 0.17, 0.2, 0.17, h, 0.4).two(0.37, -0.13, 0.1, 0.16, 0.17, 0.16, L, 0.4).two(0.37, -0.27, 0.12, 0.14, 0.16, 0.14, h, 0.4).two(0.37, -0.32, 0.12, 0.17, 0.06, 0.17, tie, 0.3).two(0.37, -0.42, 0.12, 0.13, 0.12, 0.13, H, 0.35, 1, 0.5); return;
    case 'long':
      dome(0.72, 0.28, 0.69); if (side) k.p(0, 0.0, -0.2, 0.7, 0.46, 0.32, h, 0.35); if (fr) k.p(-0.17, 0.33, 0.26, 0.3, 0.18, 0.14, h, 0.35, 1, 0.55, 0, 0.3).p(0.16, 0.36, 0.265, 0.3, 0.15, 0.13, L, 0.35, 1, 0.5, 0, -0.35);
      if (tail) k.p(0, -0.36, -0.27, 0.66, 0.5, 0.2, h, 0.35, 1, 0.8).p(-0.13, -0.42, -0.3, 0.2, 0.6, 0.18, L, 0.35, 1, 0.5).p(0.17, -0.46, -0.29, 0.22, 0.56, 0.18, H, 0.35, 1, 0.5).two(0.34, -0.16, 0.06, 0.11, 0.52, 0.16, h, 0.35, 1, 0.55); return;
    case 'ponytail':
      dome(0.68, 0.25, 0.65); if (cap) for (let i = -2; i < 3; i++) k.p(i * 0.13, 0.5 - Math.abs(i) * 0.02, -0.06, 0.12, 0.12, 0.56, i % 2 ? H : h, 0.4, 0.9, 1, 0, -i * 0.28); nape(0.14); if (fr) k.p(-0.2, 0.33, 0.26, 0.24, 0.17, 0.13, h, 0.35, 1, 0.45, 0, -0.2).p(0.03, 0.37, 0.28, 0.28, 0.13, 0.12, L, 0.35, 1, 0.6, 0, 0.12).p(0.27, 0.26, 0.21, 0.1, 0.24, 0.14, h, 0.35, 1, 0.3);
      if (tail) k.p(0, 0.38, -0.4, 0.17, 0.17, 0.14, tie, 0.35).p(0, 0.36, -0.52, 0.27, 0.27, 0.24, h, 0.42).p(0, 0.08, -0.58, 0.28, 0.36, 0.22, L, 0.42, 1, 0.85, 0.12).p(0.02, -0.18, -0.6, 0.22, 0.34, 0.18, h, 0.4, 1, 0.3, 0.1); return;
    case 'bun': dome(0.69, 0.25, 0.66); nape(0.12); if (cap) k.p(0, 0.56, -0.18, 0.3, 0.09, 0.3, tie, 0.4).o(0, 0.6, -0.19, 0.4, 0.32, 0.38, h, 0.58).o(-0.05, 0.85, -0.17, 0.2, 0.08, 0.16, L, 0.5); if (fr) k.p(0, 0.4, 0.25, 0.54, 0.12, 0.13, h, 0.4, 1, 0.85); if (side) k.two(0.32, 0.03, 0.13, 0.07, 0.3, 0.1, h, 0.35, 1, 0.4); return;
    case 'bob': dome(0.75, 0.28, 0.7); if (side) k.p(0, -0.04, -0.19, 0.76, 0.5, 0.36, h, 0.32, 0.95, 1).two(0.345, -0.04, 0.09, 0.13, 0.48, 0.26, h, 0.32, 0.9, 1.1).p(0, -0.05, -0.2, 0.78, 0.08, 0.38, H, 0.35); if (fr) k.p(0, 0.355, 0.265, 0.6, 0.16, 0.12, h, 0.32).p(-0.12, 0.46, 0.29, 0.24, 0.05, 0.1, L, 0.3); return;
    case 'mohawk': { const s = mix(h, '#8a6a5a', 0.3); if (cap) { k.shell(0.16, -0.025, 0.621, 0.425, 0.586, s); for (let i = 0; i < 6; i++) { const a = 0.75 - i * 0.42; k.p(0, 0.36 + Math.cos(a) * 0.12, Math.sin(a) * 0.36 - 0.03, 0.19, 0.4, 0.28, i % 2 ? L : h, 0.28, 0.45, 1, a * 0.9); } } if (side) k.p(0, 0.12, -0.2, 0.62, 0.3, 0.24, s, 0.35).p(0, 0.06, -0.34, 0.16, 0.36, 0.12, h, 0.35, 1, 0.5); return; }
    case 'undercut': { const s = mix(h, '#8a6a5a', 0.35); if (side) k.p(0, 0.14, -0.18, 0.63, 0.3, 0.27, s, 0.35).two(0.305, 0.22, 0.03, 0.05, 0.18, 0.2, s, 0.35); if (cap) { k.shell(0.16, -0.025, 0.621, 0.42, 0.595, s); for (let i = 0; i < 5; i++) k.p(-0.14 + i * 0.095, 0.5 - Math.abs(i - 1.5) * 0.018, 0.0, 0.17, 0.19, 0.64 - i * 0.05, i % 2 ? L : h, 0.42, 0.8, 1, 0.05, 0.35 - i * 0.24); }; if (fr) k.p(0.2, 0.36, 0.23, 0.32, 0.24, 0.2, h, 0.35, 1, 0.45, 0, 0.35).p(-0.08, 0.45, 0.26, 0.34, 0.14, 0.15, L, 0.4, 1, 0.8, 0, 0.18); return; }
    case 'twin':
      dome(0.69, 0.25, 0.66); nape(0.1); if (cap) k.p(0, 0.6, -0.04, 0.035, 0.03, 0.5, dk(h, 0.5), 0.2); if (fr) k.p(-0.2, 0.34, 0.255, 0.22, 0.18, 0.13, h, 0.35, 1, 0.5, 0, -0.2).p(0, 0.37, 0.28, 0.2, 0.14, 0.12, L, 0.35, 1, 0.5).p(0.2, 0.34, 0.255, 0.22, 0.18, 0.13, h, 0.35, 1, 0.5, 0, 0.2);
      if (tail) k.two(0.38, 0.34, -0.1, 0.1, 0.16, 0.16, tie, 0.35).two(0.49, 0.24, -0.11, 0.24, 0.28, 0.25, h, 0.42).two(0.55, -0.02, -0.11, 0.22, 0.34, 0.22, L, 0.42, 1, 0.9).two(0.57, -0.24, -0.1, 0.18, 0.3, 0.18, h, 0.4, 1, 0.3); return;
    case 'hijab': // cloth, not hair: it never hides and never shows a strand
      k.shell(0.18, -0.03, 0.708, 0.47, 0.672, h).p(0, -0.05, -0.18, 0.7, 0.5, 0.36, h, 0.36, 1, 0.95).two(0.32, -0.06, 0.05, 0.13, 0.5, 0.38, h, 0.36).p(0, -0.205, 0.055, 0.56, 0.16, 0.28, h, 0.4, 1, 1.06).p(0, 0.44, 0.265, 0.54, 0.07, 0.09, L, 0.35)
        .p(0.05, -0.31, 0.07, 0.52, 0.16, 0.38, H, 0.4, 0.9, 1.05, 0, 0.12).p(0, -0.2, -0.2, 0.6, 0.24, 0.24, H, 0.4, 1, 1.02).p(-0.24, -0.02, 0.27, 0.07, 0.07, 0.05, tie, 0.35).o(-0.12, 0.575, -0.04, 0.3, 0.08, 0.2, L, 0.55, 0.05, 0.12); return;
  }
}

/* ---------- hats ---------- */
/** Which hair still shows under a hat. */
export const HAT_HAIR: Record<string, HairLayer[]> = { none: ['cap', 'side', 'fringe', 'tail'], flowers: ['cap', 'side', 'fringe', 'tail'], crown: ['cap', 'side', 'fringe', 'tail'], straw: ['side', 'tail'], wizard: ['side', 'tail'], explorer: ['side', 'tail'], beret: ['side', 'tail'], hood: [], cat: [], helm: ['tail'], bandana: ['side', 'tail'] };
export function hat(k: Clay, kind: string, q: string, band: string, style = 'short', hairC = '') {
  const Q = dk(q, 0.24), L = lt(q, 0.25), F = HAIR_FIT[style] ?? { r: 0.36, top: 0.62 };
  if (hairC && !['none', 'bald', 'hijab', 'mohawk'].includes(style) && /straw|wizard|explorer|beret|hood|cat/.test(kind)) k.p(-0.15, 0.36, 0.25, 0.24, 0.13, 0.12, hairC, 0.35, 1, 0.5, 0, 0.15).p(0.13, 0.37, 0.255, 0.28, 0.12, 0.12, hairC, 0.35, 1, 0.5, 0, -0.2);
  switch (kind) {
    case 'straw': k.oy = 0.045; k.c(0, 0.41, -0.05, 0.6, 0.05, 0.55, Q, 0.97, 12, -0.1).c(0, 0.44, -0.05, 0.55, 0.035, 0.5, q, 0.97, 12, -0.1).c(0, 0.46, -0.03, 0.36, 0.22, 0.34, L, 0.82).c(0, 0.465, -0.03, 0.375, 0.09, 0.355, band, 0.95).c(0, 0.66, -0.03, 0.22, 0.05, 0.2, q, 0.7).p(0.36, 0.42, 0.2, 0.2, 0.04, 0.1, L, 0.2, 1, 1, 0, -0.35); break;
    case 'wizard': k.oy = 0.045; k.c(0, 0.41, -0.06, 0.6, 0.05, 0.53, Q, 0.96, 12, -0.12).c(0, 0.44, -0.03, 0.37, 0.26, 0.35, q, 0.78).c(0, 0.45, -0.03, 0.385, 0.09, 0.365, band, 0.94).c(0.0, 0.67, -0.07, 0.29, 0.22, 0.27, L, 0.64, 9, -0.22).c(0.05, 0.84, -0.17, 0.19, 0.2, 0.18, q, 0.5, 8, -0.6, -0.2).c(0.11, 0.94, -0.31, 0.11, 0.18, 0.11, Q, 0.2, 7, -1.2, -0.4).p(0.02, 0.44, 0.33, 0.13, 0.12, 0.05, '*#ffd977', 0.3); break;
    case 'beret': k.c(0, 0.42, -0.02, 0.35, 0.08, 0.33, Q, 1.02).c(-0.07, 0.48, -0.04, 0.47, 0.1, 0.43, q, 0.92, 10, 0, 0.16).c(-0.08, 0.56, -0.05, 0.42, 0.08, 0.38, L, 0.72, 10, 0, 0.16).p(-0.09, 0.62, -0.05, 0.06, 0.1, 0.06, Q, 0.3).p(0.2, 0.44, 0.27, 0.1, 0.1, 0.05, band, 0.35); break;
    case 'hood': case 'cat':
      k.shell(0.16, -0.05, 0.795, 0.55, 0.749, q).p(0, -0.06, -0.2, 0.76, 0.52, 0.4, q, 0.38, 1, 0.92).two(0.35, -0.05, 0.08, 0.13, 0.52, 0.34, q, 0.36).p(0, 0.44, 0.31, 0.62, 0.09, 0.08, L, 0.35, 0.9).two(0.335, 0.0, 0.265, 0.09, 0.46, 0.07, L, 0.35, 0.9).p(0, -0.19, 0.0, 0.62, 0.15, 0.48, Q, 0.4, 0.9, 1.05).p(0.0, -0.15, 0.25, 0.1, 0.09, 0.06, band, 0.35);
      if (kind === 'hood') k.p(0, 0.42, -0.42, 0.46, 0.34, 0.36, q, 0.4, 0.4, 1, -1.0).p(0, 0.36, -0.68, 0.18, 0.22, 0.2, Q, 0.35, 0.3, 1, -1.7); else k.two(0.27, 0.64, -0.02, 0.26, 0.17, 0.16, q).two(0.3, 0.81, -0.02, 0.17, 0.12, 0.15, q).two(0.27, 0.68, 0.065, 0.14, 0.14, 0.05, '#f2a2a8').p(0, 0.655, 0.02, 0.1, 0.07, 0.34, Q, 0.3); break;
    case 'flowers': { const r = F.r + 0.03, y = 0.45; k.c(0, y, -0.03, r, 0.07, r * 0.96, '#4f8f45', 1.02, 12); const C = [q, '#fff3d8', band]; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r * 0.96 - 0.03; k.p(x, y - 0.02, z, 0.16, 0.13, 0.16, C[i % 3], 0.4).p(x * 1.13, y + 0.03, z * 1.13, 0.06, 0.06, 0.06, i % 3 === 1 ? '#ffb454' : '#ffe08a', 0.3); } k.p(-r * 0.7, y + 0.08, r * 0.55, 0.14, 0.05, 0.07, '#7ab85a', 0.3, 1, 1, 0, 0.6); break; }
    case 'bandana': k.shell(0.2, -0.03, 0.728, 0.47, 0.691, q).p(0, 0.36, 0.0, 0.73, 0.08, 0.66, Q, 0.35).p(0, 0.32, -0.38, 0.17, 0.14, 0.13, Q, 0.4).p(-0.1, 0.13, -0.42, 0.12, 0.26, 0.06, q, 0.3, 0.6, 1.1, 0.3, -0.3).p(0.09, 0.16, -0.42, 0.12, 0.22, 0.06, L, 0.3, 0.6, 1.1, 0.3, 0.35); for (const [x, z] of [[-0.19, 0.12], [0.06, 0.02], [0.2, 0.2], [-0.1, -0.2], [0.19, -0.2]]) k.p(x, 0.61, z, 0.07, 0.04, 0.07, band, 0.3); k.two(0.2, 0.46, 0.31, 0.06, 0.06, 0.04, band, 0.3).p(0, 0.48, 0.31, 0.06, 0.06, 0.04, band, 0.3); break;
    case 'explorer': k.oy = 0.035; k.c(0, 0.42, -0.05, 0.52, 0.055, 0.49, Q, 1.04, 12, -0.08).c(0, 0.45, -0.03, 0.37, 0.24, 0.36, q, 0.86).c(0, 0.455, -0.03, 0.385, 0.08, 0.375, band, 0.98).p(0, 0.655, -0.04, 0.3, 0.06, 0.46, L, 0.4).p(0, 0.69, -0.04, 0.09, 0.05, 0.42, Q, 0.3).p(0.36, 0.5, -0.08, 0.04, 0.3, 0.12, '#f0e2c0', 0.3, 0.5, 1, -0.3, -0.2); break;
    case 'crown': { const y = F.top - 0.09, r = style === 'afro' ? 0.4 : 0.32; for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; k.p(Math.sin(a) * r, y - 0.02, Math.cos(a) * r * 0.96 - 0.03, 0.17, 0.12, 0.13, i % 2 ? q : Q, 0.3); } for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.p(Math.sin(a) * r, y + 0.06, Math.cos(a) * r * 0.96 - 0.03, 0.14, 0.19, 0.1, i % 2 ? L : q, 0.25, 0.4).p(Math.sin(a) * r * 1.02, y + 0.21, Math.cos(a) * r * 0.98 - 0.03, 0.07, 0.07, 0.07, L, 0.4); } k.p(0, y + 0.02, r * 0.96 - 0.01, 0.1, 0.1, 0.06, band, 0.35); break; }
  }
}

/* ---------- clothes. The torso stands on the hips (y = 0) and ends at the neck (0.42) ---------- */
type Sleeve = { k: 'long' | 'wide' | 'puff' | 'rolled' | 'bracer'; c: string; trim: string };
const CREAM = '#f2e4c8';
export function sleeveOf(l: Look): Sleeve {
  const c = l.topColor, t = l.trimColor;
  switch (l.top) { case 'robe': return { k: 'wide', c, trim: t }; case 'dress': return { k: 'puff', c, trim: t }; case 'vest': return { k: 'rolled', c: t, trim: dk(t, 0.15) }; case 'jerkin': return { k: 'bracer', c: dk(c, 0.35), trim: t }; case 'overalls': return { k: 'rolled', c: t, trim: lt(t, 0.3) }; case 'sweater': return { k: 'long', c, trim: dk(c, 0.2) }; default: return { k: 'long', c, trim: t }; }
}
/** suit = something bulky is worn on top, so leave out collars and other loose bits. */
export function torso(k: Clay, l: Look, suit = false) {
  const c = l.topColor, D = dk(c, 0.22), L = lt(c, 0.18), t = l.trimColor, T = dk(t, 0.2), body = (q = c, w = 0.47, d = 0.33) => k.p(0, -0.03, 0, w, 0.45, d, q, 0.34, 0.78);
  k.p(0, 0.34, 0, 0.2, 0.13, 0.19, dk(l.skin, 0.12), 0.3);
  if (l.legs === 'skirt') { const s = l.legsColor; k.c(0, -0.25, 0, 0.33, 0.28, 0.27, s, 0.68, 10).c(0, -0.26, 0, 0.342, 0.05, 0.282, dk(s, 0.3), 0.99, 10); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; k.p(Math.sin(a) * 0.285, -0.22, Math.cos(a) * 0.23, 0.06, 0.18, 0.06, lt(s, 0.2), 0.3); } }
  else k.p(0, -0.1, 0, 0.37, 0.13, 0.27, l.top === 'overalls' ? c : l.legsColor, 0.3); // hips
  switch (l.top) {
    case 'hoodie':
      k.p(0, -0.07, 0, 0.52, 0.49, 0.37, c, 0.4, 0.76).p(0, -0.09, 0, 0.47, 0.09, 0.34, T, 0.35).p(0, 0.02, 0.17, 0.3, 0.15, 0.06, D, 0.35, 0.75); if (suit) break;
      k.p(0, 0.27, -0.17, 0.46, 0.2, 0.22, D, 0.42, 0.9).p(0, 0.33, 0.0, 0.42, 0.12, 0.34, c, 0.4, 0.85).p(0, 0.31, -0.2, 0.3, 0.17, 0.2, T, 0.4).two(0.06, 0.15, 0.17, 0.035, 0.19, 0.04, t, 0.3).two(0.06, 0.13, 0.175, 0.05, 0.05, 0.05, L, 0.3); break;
    case 'coat':
      body(c, 0.48, 0.34); k.c(0, -0.23, -0.01, 0.335, 0.3, 0.27, c, 0.68, 10).c(0, -0.24, -0.01, 0.343, 0.05, 0.278, t, 0.98, 10).p(0, -0.23, 0.19, 0.11, 0.3, 0.12, dk(l.legsColor, 0.35), 0.2, 0.5, 1, -0.24).two(0.085, -0.23, 0.205, 0.05, 0.31, 0.1, D, 0.25, 0.8, 1, -0.24, 0.06).c(0, 0.0, 0, 0.25, 0.07, 0.19, T, 0.97).p(0, -0.01, 0.185, 0.1, 0.09, 0.04, '#ffd98a', 0.25); if (suit) break;
      k.two(0.105, 0.15, 0.15, 0.13, 0.26, 0.07, t, 0.3, 1.1, 0.4, -0.12, -0.25).p(0, 0.31, -0.11, 0.44, 0.14, 0.18, t, 0.35).two(0.05, 0.09, 0.165, 0.045, 0.045, 0.04, '#ffd98a', 0.3).p(0, -0.02, -0.17, 0.2, 0.07, 0.05, t, 0.3); break;
    case 'robe':
      body(c, 0.47, 0.34); k.c(0, -0.3, 0, 0.36, 0.42, 0.3, c, 0.62, 12).c(0, -0.31, 0, 0.37, 0.08, 0.31, t, 0.97, 12).p(0, -0.28, 0.2, 0.1, 0.62, 0.08, L, 0.25, 0.7, 1, -0.17).c(0, 0.03, 0, 0.245, 0.08, 0.19, t, 0.97).p(0.1, -0.17, 0.215, 0.07, 0.22, 0.05, t, 0.3, 0.8, 1.2, -0.2); if (!suit) k.c(0, 0.31, 0, 0.23, 0.11, 0.19, t, 0.72).p(0, 0.25, 0.16, 0.12, 0.09, 0.05, T, 0.35); break;
    case 'dress':
      body(c, 0.42, 0.31); k.c(0, -0.3, 0, 0.42, 0.34, 0.37, D, 0.55, 12).c(0, -0.19, 0, 0.385, 0.25, 0.33, c, 0.56, 12).c(0, -0.31, 0, 0.43, 0.045, 0.38, t, 0.99, 12).c(0, -0.195, 0, 0.392, 0.035, 0.338, L, 0.99, 12).c(0, 0.04, 0, 0.23, 0.08, 0.175, t, 0.96); if (suit) break;
      k.two(0.1, 0.0, -0.2, 0.17, 0.15, 0.08, t, 0.35, 1, 1, 0, 0.4).p(0, 0.02, -0.21, 0.08, 0.09, 0.08, T, 0.3).two(0.05, -0.2, -0.27, 0.07, 0.22, 0.05, t, 0.3, 1, 1.2, 0.5).c(0, 0.35, 0, 0.18, 0.05, 0.155, CREAM, 0.95).p(0, 0.29, 0.14, 0.08, 0.08, 0.05, t, 0.35); break;
    case 'vest':
      body(t, 0.45, 0.31); k.two(0.15, -0.09, 0, 0.21, 0.5, 0.37, c, 0.32, 0.8).p(0, -0.09, -0.08, 0.46, 0.5, 0.22, c, 0.34, 0.8).two(0.065, -0.07, 0.17, 0.045, 0.43, 0.05, L, 0.25, 0.95, 1, -0.06).p(0, 0.0, 0.0, 0.42, 0.07, 0.345, '#7a4a30', 0.25).p(0, 0.0, 0.17, 0.09, 0.08, 0.04, '#ffd98a', 0.25).p(0.15, 0.15, 0.17, 0.1, 0.08, 0.05, D, 0.3); if (!suit) k.two(0.07, 0.31, 0.12, 0.13, 0.08, 0.1, lt(t, 0.4), 0.3, 1, 1, 0, -0.4); break;
    case 'sweater':
      k.p(0, -0.08, 0, 0.53, 0.5, 0.39, c, 0.44, 0.74).p(0, -0.1, 0, 0.45, 0.1, 0.34, D, 0.35).p(0, 0.15, 0, 0.478, 0.055, 0.358, t, 0.2); for (let i = -1; i < 2; i++) k.p(i * 0.13, 0.095, 0.185, 0.07, 0.07, 0.03, t, 0.3).p(i * 0.13, 0.095, -0.185, 0.07, 0.07, 0.03, t, 0.3); if (!suit) k.c(0, 0.31, 0, 0.21, 0.13, 0.19, D, 0.84).c(0, 0.36, 0, 0.19, 0.07, 0.17, c, 0.95); break;
    case 'jerkin':
      body(c, 0.49, 0.35); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; k.p(Math.sin(a) * 0.24, -0.17, Math.cos(a) * 0.18, 0.19, 0.2, 0.13, i % 2 ? D : c, 0.3, 0.85, 1); } k.c(0, 0.0, 0, 0.255, 0.075, 0.195, dk(c, 0.5), 0.97).p(0, -0.01, 0.19, 0.11, 0.1, 0.05, t, 0.25).two(0.1, 0.12, 0.155, 0.16, 0.2, 0.06, L, 0.3, 0.9, 0.9, -0.1).two(0.1, 0.19, 0.18, 0.055, 0.055, 0.04, t, 0.3).p(0, 0.09, 0.17, 0.035, 0.26, 0.05, dk(c, 0.5), 0.2); if (!suit) k.two(0.225, 0.27, 0, 0.21, 0.14, 0.27, L, 0.4, 0.8, 1, 0, -0.3).two(0.24, 0.255, 0, 0.21, 0.05, 0.28, t, 0.3, 1, 1, 0, -0.3).p(0, 0.32, 0, 0.32, 0.09, 0.28, D, 0.35); break;
    case 'sailor':
      body(c, 0.47, 0.33); k.p(0, -0.08, 0, 0.47, 0.08, 0.34, t, 0.3); if (suit) break; k.p(0, 0.18, -0.165, 0.44, 0.23, 0.07, t, 0.25).p(0, 0.205, -0.195, 0.36, 0.035, 0.03, CREAM, 0.2).two(0.16, 0.31, 0.0, 0.14, 0.09, 0.32, t, 0.3).two(0.09, 0.2, 0.15, 0.13, 0.22, 0.06, t, 0.25, 1.1, 0.4, -0.1, -0.32).p(0, 0.17, 0.18, 0.09, 0.08, 0.06, '#e2574a', 0.35).two(0.05, 0.05, 0.185, 0.08, 0.15, 0.045, '#e2574a', 0.3, 0.6, 1.1, 0, 0.25); break;
    case 'overalls':
      body(t, 0.47, 0.33); k.p(0, -0.12, 0, 0.5, 0.26, 0.37, c, 0.35, 0.94).p(0, 0.08, 0.145, 0.3, 0.2, 0.07, c, 0.25, 0.9).two(0.12, 0.2, 0.135, 0.075, 0.2, 0.06, D, 0.25).two(0.12, 0.33, 0, 0.075, 0.08, 0.3, D, 0.25).two(0.12, 0.08, -0.15, 0.075, 0.3, 0.05, D, 0.25, 1, 1, 0, 0.2).two(0.12, 0.22, 0.175, 0.055, 0.055, 0.03, '#ffd98a', 0.3).p(0, 0.09, 0.185, 0.16, 0.1, 0.03, D, 0.25); if (!suit) k.p(0, 0.33, 0, 0.29, 0.09, 0.26, lt(t, 0.3), 0.35); break;
    default: // tunic
      body(c, 0.47, 0.33); k.c(0, -0.19, 0, 0.31, 0.24, 0.24, c, 0.74, 10).c(0, -0.2, 0, 0.32, 0.055, 0.25, t, 0.98, 10).c(0, 0.0, 0, 0.247, 0.075, 0.185, '#7a4a30', 0.97).p(0.03, -0.01, 0.18, 0.1, 0.1, 0.05, '#ffd98a', 0.25).p(0.13, -0.13, 0.2, 0.06, 0.15, 0.05, '#7a4a30', 0.3, 1, 0.8, -0.2); if (!suit) k.p(0, 0.18, 0.155, 0.055, 0.17, 0.05, t, 0.2).p(0, 0.31, 0, 0.34, 0.075, 0.28, t, 0.35).p(0, 0.13, 0.155, 0.12, 0.04, 0.05, t, 0.2); break;
  }
}
/** Arm and mitten; s = -1 for the right arm. */
export function arm(k: Clay, skin: string, v: Sleeve, s: number, suit = false) {
  const c = v.c, D = dk(c, 0.16);
  if (suit) k.p(0, -0.3, 0, 0.145, 0.34, 0.155, D, 0.35);
  else switch (v.k) {
    case 'wide': k.p(0, -0.14, 0, 0.17, 0.19, 0.18, D, 0.35).p(0, -0.33, 0.0, 0.25, 0.26, 0.27, c, 0.3, 0.62, 1).p(0, -0.35, 0.0, 0.265, 0.055, 0.285, v.trim, 0.3); break;
    case 'puff': k.p(0, -0.12, 0, 0.23, 0.18, 0.24, c, 0.45).p(0, -0.15, 0, 0.17, 0.05, 0.18, v.trim, 0.3).p(0, -0.34, 0, 0.12, 0.24, 0.13, skin, 0.35, 1, 0.9); break;
    case 'rolled': k.p(0, -0.18, 0, 0.17, 0.23, 0.18, c, 0.35, 0.9, 1).p(0, -0.21, 0, 0.19, 0.075, 0.2, v.trim, 0.35).p(0, -0.35, 0, 0.12, 0.2, 0.13, skin, 0.35, 1, 0.9); break;
    case 'bracer': k.p(0, -0.18, 0, 0.16, 0.22, 0.17, c, 0.35).p(0, -0.34, 0, 0.175, 0.19, 0.185, lt(c, 0.12), 0.3, 0.92, 1).p(0, -0.27, 0, 0.19, 0.04, 0.2, v.trim, 0.25); break;
    default: k.p(0, -0.29, 0, 0.18, 0.34, 0.19, D, 0.38, 0.86, 1.02).p(0, -0.33, 0, 0.195, 0.075, 0.205, v.trim, 0.35);
  }
  k.p(0, -0.45, 0.01, 0.165, 0.155, 0.17, skin, 0.4).p(-s * 0.06, -0.4, 0.085, 0.07, 0.085, 0.07, mix(skin, '#d8573f', 0.12), 0.35);
}
/** Leg and shoe; the hip is y = 0, the sole y = -0.49. */
export function leg(k: Clay, l: Pick<Look, 'legs' | 'legsColor' | 'shoes' | 'shoesColor' | 'skin'>, suit = false, up = 0) {
  k.oy = up; // up = how much shorter than the hero's
  const c = l.legsColor, D = dk(c, 0.2), s = l.shoesColor, S = dk(s, 0.4), L = lt(s, 0.28), skin = l.skin;
  if (suit) { k.p(0, -0.38, 0, 0.17, 0.42, 0.19, D, 0.35).p(0, -0.49, 0.03, 0.18, 0.16, 0.3, s, 0.35); return; }
  switch (l.legs) {
    case 'shorts': k.p(0, -0.19, 0, 0.215, 0.24, 0.23, c, 0.32, 0.88, 1.03).p(0, -0.2, 0, 0.23, 0.05, 0.245, lt(c, 0.25), 0.3).p(0, -0.36, 0, 0.125, 0.22, 0.14, skin, 0.35); break;
    case 'skirt': k.p(0, -0.36, 0, 0.125, 0.4, 0.14, skin, 0.35).p(0, -0.36, 0, 0.14, 0.15, 0.155, CREAM, 0.35); break;
    case 'baggy': k.p(0, -0.27, 0, 0.27, 0.31, 0.3, c, 0.45, 0.8, 1).p(0, -0.29, 0, 0.18, 0.07, 0.2, D, 0.35).p(-0.03, -0.18, 0.13, 0.04, 0.17, 0.05, D, 0.3); break;
    case 'leggings': k.p(0, -0.36, 0, 0.14, 0.4, 0.155, c, 0.35, 1.1, 0.95).p(0, -0.17, 0, 0.155, 0.045, 0.17, lt(c, 0.35), 0.3).p(0, -0.27, 0, 0.15, 0.045, 0.165, lt(c, 0.35), 0.3); break;
    case 'patched': k.p(0, -0.34, 0, 0.19, 0.38, 0.21, c, 0.35, 1, 0.98).p(0.005, -0.22, 0.09, 0.14, 0.13, 0.045, mix(c, '#e8a24a', 0.65), 0.2, 1, 1, 0, 0.14).p(0.0, -0.17, -0.09, 0.12, 0.11, 0.045, mix(c, '#5aa8a0', 0.65), 0.2, 1, 1, 0, -0.18); break;
    default: k.p(0, -0.34, 0, 0.185, 0.38, 0.205, c, 0.35, 1.02, 0.95).p(0, -0.3, 0, 0.2, 0.05, 0.215, D, 0.3);
  }
  k.oy = up - 0.05; // the shoes stand a little lower than the trousers were cut for
  switch (l.shoes) {
    case 'tall': k.p(0, -0.44, 0.035, 0.205, 0.16, 0.32, s, 0.38, 0.92).p(0, -0.33, 0, 0.2, 0.2, 0.22, s, 0.35, 1.1, 1).p(0, -0.18, 0, 0.245, 0.07, 0.265, L, 0.35).p(0, -0.45, 0.035, 0.215, 0.05, 0.33, S, 0.3).p(0, -0.31, 0.115, 0.12, 0.05, 0.03, '#ffd98a', 0.3); break;
    case 'sandals': k.p(0, -0.44, 0.03, 0.2, 0.06, 0.31, S, 0.3).p(0, -0.4, 0.03, 0.17, 0.09, 0.27, skin, 0.4).p(0, -0.4, 0.09, 0.19, 0.1, 0.06, s, 0.3).p(0, -0.34, -0.02, 0.17, 0.05, 0.18, s, 0.3).p(0, -0.27, 0, 0.16, 0.04, 0.175, s, 0.3); break;
    case 'runners': k.p(0, -0.44, 0.035, 0.21, 0.065, 0.33, '#fff3d8', 0.35).p(0, -0.39, 0.03, 0.195, 0.13, 0.3, s, 0.4, 0.86).p(0, -0.3, 0.06, 0.12, 0.05, 0.14, '#fff3d8', 0.35).p(0, -0.36, -0.02, 0.215, 0.05, 0.08, L, 0.2); break;
    case 'pointy': k.p(0, -0.44, 0.03, 0.2, 0.15, 0.29, s, 0.4, 0.85).p(0, -0.42, 0.2, 0.13, 0.12, 0.16, s, 0.4, 0.7, 1, -0.35).p(0, -0.34, 0.27, 0.08, 0.13, 0.08, L, 0.35, 0.6).p(0, -0.23, 0.27, 0.075, 0.075, 0.075, '#ffd98a', 0.4).p(0, -0.31, -0.01, 0.2, 0.07, 0.21, L, 0.35, 1.1, 0.9); break;
    case 'furry': k.p(0, -0.44, 0.035, 0.215, 0.19, 0.33, s, 0.42, 0.92).p(0, -0.29, 0, 0.225, 0.13, 0.26, CREAM, 0.44).two(0.07, -0.2, 0.05, 0.1, 0.07, 0.1, '#ffffff', 0.4).p(0, -0.45, 0.035, 0.222, 0.05, 0.34, S, 0.3); break;
    default: k.p(0, -0.44, 0.035, 0.205, 0.17, 0.32, s, 0.42, 0.88).p(0, -0.445, 0.035, 0.215, 0.05, 0.33, S, 0.3).p(0, -0.3, 0, 0.2, 0.075, 0.22, L, 0.38).p(0, -0.35, 0.12, 0.14, 0.04, 0.09, L, 0.3);
  }
}

/* ---------- on the back ---------- */
const strap = (k: Clay, q: string, s = 1) => { for (const z of [0.18, -0.18]) k.p(0, -0.03, z, 0.07, 0.52, 0.05, q, 0.25, 1, 1, 0, s * 0.72); };
/** The part of a back item that sits still on the torso. */
export function backItem(k: Clay, kind: string, q: string, suit = false) {
  const D = dk(q, 0.25), L = lt(q, 0.28), z = suit ? -0.04 : 0;
  switch (kind) {
    case 'satchel': strap(k, D); k.p(0.29, -0.17, -0.03, 0.15, 0.25, 0.32, q, 0.35).p(0.315, -0.04, -0.03, 0.13, 0.15, 0.34, D, 0.35).p(0.385, -0.08, -0.03, 0.03, 0.08, 0.08, '#ffd98a', 0.3).p(0.27, 0.06, -0.12, 0.09, 0.09, 0.06, '#fff3d8', 0.3); break;
    case 'scarf': k.c(0, 0.24, -0.015, 0.265, 0.13, 0.215, q, 0.84).c(0, 0.33, -0.03, 0.215, 0.06, 0.165, L, 0.9).p(0.1, 0.16, 0.185, 0.13, 0.12, 0.09, D, 0.4).p(0.11, 0.0, 0.215, 0.13, 0.22, 0.05, q, 0.3, 0.8, 1.1, -0.06, 0.1).p(0.12, -0.02, 0.22, 0.14, 0.05, 0.05, L, 0.2); break;
    case 'shortcape': case 'longcape': k.c(0, 0.27, -0.01, 0.31, 0.12, 0.25, q, 0.72).c(0, 0.36, -0.01, 0.2, 0.06, 0.18, L, 0.95).p(0, 0.27, 0.215, 0.09, 0.09, 0.05, '#ffd98a', 0.35); break;
    case 'quiver': strap(k, D, -1); k.p(0.02, -0.06, -0.25 + z, 0.19, 0.46, 0.17, q, 0.35, 1.1, 0.9, 0, 0.5).p(-0.075, 0.28, -0.25 + z, 0.22, 0.07, 0.2, L, 0.3, 1, 1, 0, 0.5); for (const [x, y, c] of [[-0.13, 0.37, '#fff3d8'], [-0.2, 0.31, '#e2574a'], [-0.08, 0.42, '#ffd98a']] as [number, number, string][]) k.p(x, y, -0.25 + z + (x + 0.13) * 0.6, 0.09, 0.15, 0.05, c, 0.25, 0.6, 1, 0, 0.5); break;
    case 'wings': k.p(0, 0.12, -0.17 + z, 0.12, 0.18, 0.06, D, 0.35); break;
    case 'lantern': k.p(0, -0.02, -0.27 + z, 0.42, 0.36, 0.22, q, 0.36, 0.92).p(0, 0.2, -0.28 + z, 0.44, 0.15, 0.25, D, 0.38).p(0, 0.35, -0.26 + z, 0.52, 0.15, 0.16, CREAM, 0.45).two(0.17, 0.345, -0.26 + z, 0.05, 0.165, 0.175, D, 0.4).p(0, 0.02, -0.39 + z, 0.22, 0.16, 0.06, L, 0.3).two(0.13, 0.05, 0.165, 0.07, 0.33, 0.05, D, 0.25).p(0.33, 0.0, -0.27 + z, 0.05, 0.46, 0.05, '#7a4a30', 0.2).p(0.4, 0.42, -0.27 + z, 0.2, 0.05, 0.05, '#7a4a30', 0.2).p(0.46, 0.18, -0.27 + z, 0.13, 0.17, 0.13, '*#ffcf6a', 0.3).p(0.46, 0.34, -0.27 + z, 0.17, 0.06, 0.17, '#4a3a3a', 0.3, 0.5).p(0.46, 0.14, -0.27 + z, 0.16, 0.05, 0.16, '#4a3a3a', 0.3); break;
  }
}
/** Loose ends that swing: hung from the neck, y = 0 at the shoulders. */
export function scarfTail(k: Clay, q: string) { const D = dk(q, 0.2), L = lt(q, 0.35); k.p(0.02, -0.09, -0.12, 0.17, 0.09, 0.28, q, 0.35).p(0, -0.11, -0.35, 0.18, 0.08, 0.26, D, 0.35).p(0, -0.12, -0.53, 0.2, 0.08, 0.16, q, 0.3).p(0, -0.125, -0.63, 0.2, 0.08, 0.07, L, 0.3).p(-0.12, -0.12, -0.17, 0.12, 0.07, 0.3, D, 0.35).p(-0.13, -0.125, -0.34, 0.13, 0.07, 0.07, L, 0.3); }
export function capeCloth(k: Clay, q: string, hem: string, len: number) {
  const D = dk(q, 0.2), w = len > 0.5 ? 1 : 0.9; k.p(0, -len, 0, 0.5 * w, len + 0.02, 0.09, q, 0.3, 0.82, 1.22);
  for (const x of [-0.2, 0, 0.2]) k.p(x * w, -len, -0.045, 0.09, len * 0.86, 0.06, x ? D : lt(q, 0.16), 0.3, 0.5, 1.2, 0, x * 0.35); k.p(0, -len - 0.025, -0.005, 0.62 * w, 0.065, 0.12, hem, 0.35);
}
/** One small wing, spreading to +x. */
export function wing(k: Clay, q: string, s: number) { const D = dk(q, 0.18), L = lt(q, 0.4); k.p(s * 0.15, 0.03, 0, 0.3, 0.16, 0.07, q, 0.4, 1, 1, 0, s * 0.5).p(s * 0.31, 0.08, 0, 0.17, 0.26, 0.06, L, 0.4, 0.5, 1, 0, -s * 0.5).p(s * 0.24, -0.08, 0.005, 0.15, 0.24, 0.06, q, 0.4, 1, 0.5, 0, s * 0.55).p(s * 0.13, -0.12, 0.01, 0.13, 0.2, 0.06, D, 0.4, 1, 0.5, 0, s * 0.35).p(s * 0.38, 0.0, 0.0, 0.12, 0.22, 0.055, L, 0.4, 1, 0.4, 0, s * 0.8); }

/* ---------- armour, cut for this body ---------- */
/** dark, main, light, trim */
export const SUIT: Record<ArmorId, { c: [string, string, string, string]; pad: number; cape?: [string, string, number] }> = {
  armor_leather: { c: ['#5e3b26', '#94603a', '#c08a56', '#ffce5c'], pad: 0.21 }, armor_copper: { c: ['#9c4f33', '#d97f4c', '#ffc596', '#4fa38a'], pad: 0.24 }, armor_iron: { c: ['#5d6880', '#b9c4d4', '#f4f8ff', '#ffce5c'], pad: 0.25 },
  armor_obsidian: { c: ['#1c1530', '#3a2a66', '#6a4fc0', '*#b48cff'], pad: 0.25 }, armor_dragon: { c: ['#5e1a24', '#b3323a', '#ff7a4a', '*#ffb84a'], pad: 0.26, cape: ['#a02c38', '#ffb84a', 0.68] },
  armor_fur: { c: ['#5a4034', '#8a6a50', '#f2e6d4', '#e8a85a'], pad: 0.27, cape: ['#6e5442', '#f2e6d4', 0.6] }, armor_crystal: { c: ['#3f4a9a', '#7f9af0', '#dff4ff', '*#a9f0ff'], pad: 0.26, cape: ['#5a4fb0', '#a9f0ff', 0.66] },
  armor_royal: { c: ['#23407e', '#e9edf6', '#ffffff', '*#ffd866'], pad: 0.27, cape: ['#2f5cb0', '#ffd866', 0.7] },
};
export function suitTorso(k: Clay, id: ArmorId) {
  const [D, M, L, T] = SUIT[id].c; k.p(0, 0.03, 0, 0.53, 0.37, 0.41, M, 0.36, 0.8).two(0.1, 0.13, 0.175, 0.2, 0.19, 0.08, L, 0.35, 0.85, 1, -0.16).p(0, 0.1, 0.2, 0.05, 0.24, 0.05, T, 0.25, 1, 1, -0.16).c(0, -0.02, 0, 0.275, 0.09, 0.215, D, 0.98).p(0, -0.03, 0.215, 0.12, 0.11, 0.05, T, 0.3);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.283; k.p(Math.sin(a) * 0.27, -0.18, Math.cos(a) * 0.21, 0.19, 0.2, 0.12, i % 2 ? M : D, 0.3, 0.85, 1.05); } k.p(0, 0.33, 0, 0.35, 0.09, 0.31, D, 0.4);
  if (id === 'armor_leather') k.p(0, 0.01, 0.2, 0.08, 0.46, 0.05, '#c9a35a', 0.25, 1, 1, -0.12, 0.7).p(0, 0.29, -0.06, 0.48, 0.13, 0.34, '#c9a35a', 0.45); if (id === 'armor_obsidian') k.two(0.27, 0.32, -0.08, 0.12, 0.25, 0.12, L, 0.25, 0.2, 1, -0.2, -0.45);
}
export function suitArm(k: Clay, id: ArmorId, s: number) {
  const [D, M, L, T] = SUIT[id].c, w = SUIT[id].pad; k.p(s * 0.025, -0.11, 0, w, 0.21, 0.28, M, 0.42, 0.85, 1.05).p(s * 0.03, -0.12, 0, w + 0.025, 0.055, 0.3, L, 0.35).p(0, -0.35, 0, 0.19, 0.17, 0.2, D, 0.3, 1, 0.95).p(0, -0.23, 0, 0.21, 0.05, 0.22, T, 0.3);
  if (id === 'armor_dragon') k.p(s * 0.1, 0.02, 0, 0.1, 0.2, 0.11, '#f3dcae', 0.3, 0.2, 1, 0, -s * 0.5); if (id === 'armor_iron') k.p(s * 0.05, 0.05, 0, 0.12, 0.07, 0.2, L, 0.4);
}
export function suitLeg(k: Clay, id: ArmorId) { const [D, M, L] = SUIT[id].c; k.p(0, -0.24, 0.01, 0.205, 0.14, 0.24, M, 0.35).p(0, -0.23, 0.125, 0.13, 0.12, 0.05, L, 0.4).p(0, -0.42, 0, 0.2, 0.2, 0.22, D, 0.32).p(0, -0.49, 0.04, 0.215, 0.14, 0.34, M, 0.4, 0.88).p(0, -0.495, 0.04, 0.225, 0.05, 0.35, D, 0.3); }
export function helmet(k: Clay, id: ArmorId) {
  const [D, M, L, T] = SUIT[id].c, w = '#f3dcae';
  switch (id) {
    case 'armor_leather': k.shell(0.2, -0.03, 0.747, 0.47, 0.701, M).p(0, 0.36, 0.0, 0.77, 0.085, 0.74, D, 0.35).two(0.35, 0.1, -0.04, 0.09, 0.32, 0.26, D, 0.35, 1, 0.7).p(0, 0.08, -0.31, 0.62, 0.34, 0.1, D, 0.35).p(0, 0.6, -0.03, 0.09, 0.07, 0.6, L, 0.35).p(0.37, 0.4, -0.1, 0.05, 0.44, 0.13, '#e2483d', 0.35, 0.4, 1, -0.35, -0.12).p(0.38, 0.38, -0.02, 0.05, 0.3, 0.1, '#ff8a78', 0.35, 0.4, 1, -0.1, -0.2).p(0, 0.38, 0.36, 0.1, 0.09, 0.05, T, 0.3); break;
    case 'armor_copper': k.shell(0.18, -0.03, 0.757, 0.51, 0.71, M).c(0, 0.345, -0.01, 0.46, 0.06, 0.45, D, 0.94, 12).p(0, 0.55, -0.03, 0.12, 0.17, 0.64, T, 0.4, 0.8).p(0, 0.27, 0.33, 0.09, 0.18, 0.06, T, 0.3, 1.3, 0.8).two(0.35, 0.04, -0.04, 0.1, 0.34, 0.34, M, 0.38, 1, 0.75).p(0, 0.05, -0.31, 0.64, 0.34, 0.11, D, 0.38).two(0.37, 0.4, 0.02, 0.07, 0.1, 0.1, L, 0.4); break;
    case 'armor_iron': k.shell(0.16, -0.03, 0.757, 0.53, 0.71, M).p(0, 0.36, 0.31, 0.68, 0.08, 0.1, L, 0.35).two(0.33, -0.02, 0.06, 0.13, 0.4, 0.44, '#93a0b5', 0.35, 1, 0.8).p(0, -0.01, -0.28, 0.7, 0.4, 0.18, '#93a0b5', 0.38).p(0, 0.17, 0.33, 0.07, 0.24, 0.05, L, 0.3).p(0, 0.6, 0.12, 0.13, 0.16, 0.2, '#4a78b0', 0.4).p(0, 0.65, -0.08, 0.15, 0.2, 0.28, '#6fa4e0', 0.42).p(0, 0.58, -0.3, 0.14, 0.22, 0.24, '#4a78b0', 0.42).p(0, 0.32, -0.45, 0.12, 0.34, 0.15, '#6fa4e0', 0.42, 1, 0.6, 0.15).two(0.36, 0.36, 0.0, 0.05, 0.1, 0.1, T, 0.4); break;
    case 'armor_obsidian': k.shell(0.16, -0.03, 0.757, 0.53, 0.71, M).p(0, 0.35, 0.0, 0.78, 0.075, 0.74, L, 0.3).two(0.34, 0.0, -0.02, 0.11, 0.38, 0.4, D, 0.3, 1, 0.75).p(0, 0.02, -0.31, 0.66, 0.36, 0.12, D, 0.3).p(0, 0.55, 0.2, 0.16, 0.36, 0.14, M, 0.25, 0.3, 1, -0.12).two(0.26, 0.53, 0.0, 0.14, 0.34, 0.14, M, 0.25, 0.3, 1, 0, -0.25).p(0, 0.86, 0.17, 0.07, 0.1, 0.07, T, 0.3).two(0.305, 0.83, 0, 0.065, 0.09, 0.065, T, 0.3).p(0, 0.41, 0.36, 0.1, 0.12, 0.05, '*#d9c4ff', 0.35); break;
    case 'armor_fur': k.shell(0.14, -0.03, 0.78, 0.55, 0.73, M).p(0, 0.38, 0.0, 0.84, 0.1, 0.8, L).two(0.38, 0.0, 0.06, 0.12, 0.4, 0.5, L).p(0, -0.02, -0.3, 0.74, 0.42, 0.18, D).two(0.27, 0.66, -0.02, 0.2, 0.14, 0.14, M).two(0.27, 0.68, 0.06, 0.1, 0.09, 0.04, T).p(0, 0.69, -0.1, 0.12, 0.05, 0.5, D); break;
    case 'armor_crystal': k.shell(0.16, -0.03, 0.757, 0.53, 0.71, M).p(0, 0.37, 0.0, 0.8, 0.08, 0.76, L).two(0.35, 0.0, -0.02, 0.11, 0.38, 0.4, D).p(0, 0.02, -0.31, 0.66, 0.36, 0.12, D).p(0, 0.62, 0.12, 0.14, 0.36, 0.14, T).two(0.17, 0.62, 0.08, 0.11, 0.24, 0.11, L).two(0.3, 0.6, 0.02, 0.09, 0.15, 0.1, T).p(0, 0.42, 0.37, 0.13, 0.13, 0.05, T); break;
    case 'armor_royal': k.shell(0.16, -0.03, 0.757, 0.53, 0.71, M).p(0, 0.37, 0.0, 0.8, 0.09, 0.76, T).two(0.35, -0.01, 0.0, 0.11, 0.4, 0.42, L).p(0, 0.02, -0.31, 0.68, 0.38, 0.13, M).p(0, 0.17, 0.35, 0.07, 0.24, 0.05, T).two(0.38, 0.42, -0.02, 0.06, 0.26, 0.26, T).p(0, 0.62, 0.1, 0.13, 0.2, 0.2, '#2f5cb0').p(0, 0.68, -0.1, 0.15, 0.24, 0.28, '#4a7fd8').p(0, 0.6, -0.32, 0.14, 0.26, 0.24, '#2f5cb0'); break;
    case 'armor_dragon': k.shell(0.18, -0.03, 0.757, 0.5, 0.71, M).p(0, 0.36, 0.14, 0.78, 0.085, 0.48, D, 0.35).two(0.35, 0.03, -0.04, 0.1, 0.36, 0.38, '#8a2530', 0.35, 1, 0.75).p(0, 0.04, -0.31, 0.64, 0.36, 0.12, '#8a2530', 0.35).two(0.41, 0.44, -0.06, 0.18, 0.15, 0.17, w, 0.4).two(0.49, 0.52, -0.12, 0.13, 0.24, 0.14, w, 0.35, 0.75, 1, -0.3).two(0.49, 0.7, -0.22, 0.09, 0.2, 0.1, '#fff6e0', 0.35, 0.3, 1, -0.7); for (let i = 0; i < 4; i++) k.p(0, 0.59 - i * i * 0.022, 0.18 - i * 0.17, 0.11, 0.19, 0.16, L, 0.3, 0.3, 1, -0.5 - i * 0.15); k.p(0, 0.41, 0.36, 0.11, 0.1, 0.05, T, 0.35); break;
  }
}

/* ---------- the hero, put together ---------- */
export const DEFAULT_LOOK: Look = { skin: '#f0bf98', hair: 'messy', hairColor: '#d46a35', eyes: 'bright', eyeColor: '#3fae9a', face: 'freckles', top: 'coat', topColor: '#7d3b5c', trimColor: '#f2c573', legs: 'trousers', legsColor: '#e0cfae', shoes: 'boots', shoesColor: '#8a5232', back: 'scarf', backColor: '#ff9a45', hat: 'none', hatColor: '#e2b45c' };
export type Figure = Record<'torso' | 'head' | 'lids' | 'armL' | 'armR' | 'leg' | 'scarf' | 'cape' | 'wingL' | 'wingR', THREE.BufferGeometry | null>;
export function headClay(l: Look, armor: ArmorId | null = null): Clay {
  const k = new Clay(), hatK = armor ? 'helm' : l.hat, show = HAT_HAIR[hatK] ?? ['side', 'fringe', 'tail'], cloth = l.hair === 'hijab', brow = cloth ? '' : l.hair === 'bald' ? dk(l.hairColor, 0.1) : dk(l.hairColor, 0.3);
  skull(k, l.skin, !cloth && hatK !== 'hood' && hatK !== 'cat'); eyes(k, l.eyes, l.eyeColor, brow, l.skin); faceDetail(k, l.face, l.skin, cloth ? '#4a3228' : l.hairColor, l.trimColor); hair(k, l.hair, l.hairColor, l.trimColor, q => show.includes(q));
  if (armor) helmet(k, armor); else hat(k, l.hat, l.hatColor, l.trimColor, l.hair, l.hairColor); k.oy = 0; return k;
}
export function buildFigure(l: Look, armor: ArmorId | null = null): Figure {
  const make = (f: (k: Clay) => void) => { const k = new Clay(); f(k); return k.empty ? null : k.geometry(); }, on = !!armor, v = sleeveOf(l), cape = armor ? SUIT[armor].cape : undefined, back = cape ? 'none' : l.back;
  return {
    head: headClay(l, armor).geometry(), lids: make(k => lids(k, l.skin)),
    torso: make(k => { torso(k, l, on); if (armor) suitTorso(k, armor); backItem(k, back, l.backColor, on); }),
    armL: make(k => { arm(k, l.skin, v, 1, on); if (armor) suitArm(k, armor, 1); }), armR: make(k => { arm(k, l.skin, v, -1, on); if (armor) suitArm(k, armor, -1); }), leg: make(k => { leg(k, l, on); if (armor) suitLeg(k, armor); }),
    scarf: make(k => { if (back === 'scarf') scarfTail(k, l.backColor); }), cape: make(k => { if (cape) capeCloth(k, cape[0], cape[1], cape[2]); else if (back === 'shortcape') capeCloth(k, l.backColor, l.trimColor, 0.36); else if (back === 'longcape') capeCloth(k, l.backColor, l.trimColor, 0.66); }),
    wingL: make(k => { if (back === 'wings') wing(k, l.backColor, 1); }), wingR: make(k => { if (back === 'wings') wing(k, l.backColor, -1); }),
  };
}
