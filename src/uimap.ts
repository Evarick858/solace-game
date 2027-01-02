// The painted world for the minimap and the full map. Terrain is drawn once per chunk into region bitmaps, one pixel per block.
import type { CaveSight } from './cavesight';
import { CS, SEA, inAbyss, inEve } from './world';
import { iconBitmap } from './icons';
import type { Game, Structure } from './api';

const RC = 8, RB = RC * CS; // chunks and blocks per region bitmap
interface Region { x: CanvasRenderingContext2D; done: Uint8Array }
const hex = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const LAND = { meadow: hex('#7db274'), forest: hex('#46906f'), desert: hex('#ecd08e'), snow: hex('#e6eef8'), blossom: hex('#eab6cc'), jungle: hex('#2fa052'), marsh: hex('#806a5a'), savanna: hex('#dda94e'), glowwood: hex('#5a4fa8'), crystal: hex('#b39cec'), ash: hex('#70626e'), grave: hex('#5f6f66') }, SAND = hex('#e3c88a'), WATER = hex('#3f8fb0'), DEEP = hex('#2a5f8c'), ROCK = hex('#8696b8');
type Pt = { x: number; z: number };

/* The twelve places of 4.0, drawn from small rectangles: colour, then x y width height in base 16. */
const MARKS: Record<string, string> = {
  abyss: '2a1f66 22 cc, 120a28 33 aa, 5a3fd0 13 1a, 5a3fd0 e3 1a, 5a3fd0 31 a1, 5a3fd0 3e a1, ffe9a8 56 23, ffe9a8 96 23, 0a0514 66 13, 0a0514 96 13, a48cff 7a 22, a48cff 6c 41',
  kingdom: 'e9edf6 28 c6, e9edf6 15 39, e9edf6 c5 39, e9edf6 64 4a, 2f5cb0 13 32, 2f5cb0 c3 32, 2f5cb0 62 42, 2f5cb0 71 21, 5a3f3a 7b 23, ffcf4a 75 22, ffcf4a 28 c1, b9c4d8 1e e1',
  hotspring: '8b99b8 1a e4, cfd8ea 29 c1, 4fc4d0 2a c3, a9f0ee 4b 41, a9f0ee 9c 31, ffffff 45 13, ffffff 33 12, ffffff 85 13, ffffff 72 13, ffffff b5 13, ffffff c3 12',
  oasis: 'f0cf9c 1b e4, 3f9fc8 4c 82, 9fe0ee 5c 31, 96724f 76 15, 96724f 84 14, 3f9f68 53 71, 3f9f68 34 32, 3f9f68 a4 32, 5fc07a 72 31, 5fc07a 25 12, 5fc07a d5 12, eda24a 75 11, eda24a 95 11',
  moonshrine: '566083 3d a2, f3eef2 52 61, f3eef2 33 43, f3eef2 25 45, f3eef2 39 53, f3eef2 5b 72, f3eef2 a9 32, ffcf4a 64 21, ffcf4a 65 14, ffcf4a 79 31, ffce5c a5 22, fff4c4 a5 11',
  jungletemple: '6f9f74 16 e7, 5a8a68 2d 31, 5a8a68 bd 31, 86b888 23 43, 86b888 a3 43, ffcf4a 34 22, ffcf4a b4 22, 2a2038 34 12, 2a2038 b4 12, 3a2a3c 4a 82, f3eef2 49 81, e0705a 7b 33',
  stilts: '3f8fb0 1c e2, 9fe0ee 3c 21, 9fe0ee ac 21, 744b4c 39 14, 744b4c c9 14, 744b4c 79 14, c98f5f 29 c1, d8c27a 46 83, 5a3f3a 77 22, 2d8488 25 c1, 3fa39a 43 82, e0b36a 62 41',
  observatory: 'cdb8aa 48 86, a9cbdc 49 81, 844b45 7b 23, 566083 37 a1, 4a5aa8 34 93, 5f74c4 42 72, 5f74c4 51 41, ffcf4a a3 22, ffcf4a c1 32, 566083 83 22',
  fairyring: 'efe4d4 38 25, efe4d4 97 26, c46a9a 16 62, c46a9a 25 41, ffffff 26 11, ffffff 57 11, 94588e 75 72, 94588e 83 52, ffffff 95 11, ffffff c6 11, ffffff b3 11, 8fe3ff 6d 11, 8fe3ff 1d 11, 8fe3ff dd 11',
  crystalspire: 'a8d8f4 64 4a, e8f8ff 71 23, e8f8ff 65 17, 8a9fe0 95 19, c9a8f0 29 35, c9a8f0 37 12, f0e0ff 29 14, c9a8f0 b8 36, c9a8f0 c6 12, 9a94cc 1d e1, ffb648 7b 22',
  caravan: 'c98f5f 29 c2, 94588e 24 32, 94588e 84 32, f6ead4 54 32, f6ead4 b4 32, 94588e 33 a1, f4e6cc 36 a3, 5a3f3a 76 23, 844b45 2b 33, 844b45 ab 33, ffcf4a 3c 11, ffcf4a bc 11',
  treehouse: '744b4c 7a 25, 3f9160 11 e3, 5fb06a 20 91, 5fb06a a3 42, 3f9160 13 22, b67a56 29 c1, f4e6cc 56 63, 5a3f3a 77 22, e0705a 45 81, e0705a 64 41, 744b4c 3a 13, 744b4c ca 13',
  wreck: '3f8fb0 1d e2, 9fe0ee 3d 31, b67a56 28 45, 844b45 27 51, 844b45 2b 41, b67a56 98 44, b67a56 b7 33, 844b45 d5 22, 5a3f3a 41 17, f6ead4 52 42, e0705a 54 31, f6ead4 55 21',
  giantbones: 'f3eef2 13 65, dfd9e6 28 42, 2a2038 24 12, 2a2038 54 12, 2a2038 47 11, f3eef2 74 81, f3eef2 85 16, f3eef2 a5 17, f3eef2 c5 16, f3eef2 e5 14, dfd9e6 7c 11, dfd9e6 9d 11, dfd9e6 bc 11, eda24a 11 12, eda24a 61 12',
};
/** Puts them on the shared bitmaps, so the legend, the catalog and both maps show the same picture. */
function paintMarks() {
  for (const [id, art] of Object.entries(MARKS)) {
    const x = iconBitmap(id).getContext('2d')!; x.clearRect(0, 0, 16, 16); const L = art.split(', ').map(q => { const [c, a, b] = q.split(' '); return [c, ...[...a, ...b].map(v => parseInt(v, 16))] as [string, number, number, number, number]; });
    x.fillStyle = '#1b1430'; for (const [, a, b, w, h] of L) { x.fillRect(a - 1, b, w + 2, h); x.fillRect(a, b - 1, w, h + 2); } for (const [c, a, b, w, h] of L) { x.fillStyle = '#' + c; x.fillRect(a, b, w, h); }
  }
}


export class WorldMap {
  private regions = new Map<string, Region>(); private buf = document.createElement('canvas'); private dk = document.createElement('canvas'); private found = new Map<string, Structure>(); private look = 0; private cell = '';
  private big: { cv: HTMLCanvasElement; x: number; z: number; k: number; dirty: boolean; pick: (s: Structure | null, x: number, y: number) => void; yaw: number; dark: Map<string, number>; marks: [Structure, number, number][] } | null = null;
  constructor(private g: Game) { paintMarks(); }

  /* ---------- what has been seen: 5x5 chunks packed into one number in save.flags ---------- */
  private bit(cx: number, cz: number): [string, number] { const a = Math.floor(cx / 5), b = Math.floor(cz / 5); return [`map:${a},${b}`, 1 << ((cz - b * 5) * 5 + cx - a * 5)]; }
  private seen(cx: number, cz: number) { const [k, b] = this.bit(cx, cz); return ((this.g.save.flags[k] ?? 0) & b) !== 0; }
  /** From every lit beacon, not only the nearest few that the shader knows. */
  private dark(x: number, z: number) { if (this.g.ended || this.g.dreaming) return 0; let l = 1 - this.g.dark(x, z); for (const id of this.g.save.lit) { const s = this.found.get(id); if (s) { const t = Math.min(1, Math.max(0, (132 - Math.hypot(x - s.x, z - s.z)) / 9)); l = Math.max(l, t * t * (3 - 2 * t)); } } return 1 - l; }
  isLit(s: Structure) { return s.kind === 'beacon' && this.g.save.lit.includes(s.id); }
  known() { return [...this.found.values()]; }
  /** The name of the place the hero stands in, if any. */
  near(list: Structure[]): string | null { const p = this.g.hero.pos; for (const s of list) if (s.kind !== 'beacon' && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 3) return s.name; return null; }

  /** Call every frame: marks the land around the hero and notices places. */
  follow(dt: number) {
    if (this.g.dreaming || inAbyss(this.g.hero.pos.x, this.g.hero.pos.z) || inEve(this.g.hero.pos.x, this.g.hero.pos.z)) return;
    const p = this.g.hero.pos, cx = Math.floor(p.x / CS), cz = Math.floor(p.z / CS), k = cx + ',' + cz, f = this.g.save.flags;
    if (k !== this.cell) { this.cell = k; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 7) { const [q, b] = this.bit(cx + i, cz + j); if (!((f[q] ?? 0) & b)) f[q] = (f[q] ?? 0) | b; } }
    if ((this.look -= dt) <= 0) { this.look = 0.7; this.gather(this.g.world.structures?.(p.x, p.z, 70) ?? []); }
  }
  private gather(list: Structure[]) { const s = this.g.save; for (const q of list) if (!this.found.has(q.id) && (s.seen.includes(q.id) || s.lit.includes(q.id))) this.found.set(q.id, q); }

  /* ---------- terrain ---------- */
  private paint(cx: number, cz: number) {
    const rx = Math.floor(cx / RC), rz = Math.floor(cz / RC), k = rx + ',' + rz; let r = this.regions.get(k);
    if (!r) { const cv = document.createElement('canvas'); cv.width = cv.height = RB; r = { x: cv.getContext('2d')!, done: new Uint8Array(RC * RC) }; this.regions.set(k, r); }
    const i = cx - rx * RC, j = cz - rz * RC; if (r.done[j * RC + i]) return; r.done[j * RC + i] = 1;
    const w = this.g.world, im = r.x.createImageData(CS, CS), d = im.data, N = CS + 1, hs = new Float32Array(N * N), X = cx * CS, Z = cz * CS;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) hs[b * N + a] = w.genHeight(X + a - 1, Z + b - 1);
    for (let b = 0; b < CS; b++) for (let a = 0; a < CS; a++) {
      const h = hs[(b + 1) * N + a + 1], up = hs[b * N + a + 1], left = hs[(b + 1) * N + a], bio = w.biome(X + a, Z + b); let c = h < SEA - 1 ? DEEP : h < SEA ? WATER : h <= SEA ? SAND : h > SEA + 15 && bio !== 'desert' && bio !== 'savanna' && bio !== 'ash' && bio !== 'jungle' ? (h > SEA + 19 ? LAND.snow : ROCK) : LAND[bio];
      let l = h < SEA ? 1 : 1 + Math.max(-0.26, Math.min(0.2, (h - up + (h - left)) * 0.1)); const n = ((X + a) * 7 + (Z + b) * 13 + (((X + a) * (Z + b)) & 5)) & 7; if ((bio === 'forest' || bio === 'jungle' || bio === 'glowwood') && h > SEA && n < 2) l *= 0.8; else if (n === 3) l *= 1.05; if (h >= SEA && (up < SEA || left < SEA)) l = 1.12;
      const o = (b * CS + a) * 4; for (let q = 0; q < 3; q++) d[o + q] = Math.min(255, c[q] * l); d[o + 3] = 255;
    }
    if (inAbyss(X, Z)) for (let q = 0; q < CS * CS; q++) { let y = 40; const c = w.chunk(cx, cz); while (y > 7 && !c.blocks[y * 256 + q]) y--; for (let e = 0; e < 3; e++) d[q * 4 + e] = y > 7 ? [70, 58, 120][e] * (0.55 + (y - 7) * 0.05) : [11, 7, 24][e]; } // the rooms as they hang there
    r.x.putImageData(im, i * CS, j * CS);
  }
  private painted(i: number, j: number) { const rx = Math.floor(i / RC), rz = Math.floor(j / RC), r = this.regions.get(rx + ',' + rz); return !!r && r.done[(j - rz * RC) * RC + i - rx * RC] === 1; }
  /** Copies terrain and darkness into the flat, north-up buffer. Returns true when some land is still waiting to be painted. */
  private compose(cx: number, cz: number, size: number, known: boolean, /** ms */ budget: number, cell: number, memo: Map<string, number> | null): boolean {
    const b = this.buf; if (b.width !== size) b.width = b.height = size; const x = b.getContext('2d')!; x.clearRect(0, 0, size, size); const x0 = Math.floor(cx - size / 2), z0 = Math.floor(cz - size / 2); let wait = false;
    const a0 = Math.floor(x0 / CS), a1 = Math.floor((x0 + size) / CS), b0 = Math.floor(z0 / CS), b1 = Math.floor((z0 + size) / CS), n = CS / cell;
    const todo: [number, number, number][] = [];
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      if (known && !this.seen(i, j)) continue; const rx = Math.floor(i / RC), rz = Math.floor(j / RC), r = this.regions.get(rx + ',' + rz);
      if (!r || !r.done[(j - rz * RC) * RC + i - rx * RC]) { todo.push([Math.hypot((i + 0.5) * CS - cx, (j + 0.5) * CS - cz), i, j]); continue; }
      x.drawImage(r.x.canvas, (i - rx * RC) * CS, (j - rz * RC) * CS, CS, CS, i * CS - x0, j * CS - z0, CS, CS);
    }
    if (todo.length) { todo.sort((p, q) => p[0] - q[0]); const t0 = performance.now(); for (const [, i, j] of todo) { this.paint(i, j); if (performance.now() - t0 > budget) break; } wait = true; }
    // the Dark, in soft purple steps
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      if (known && (!this.seen(i, j) || !this.painted(i, j))) continue;
      for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) { const wx = i * CS + p * cell, wz = j * CS + q * cell, key = memo ? wx + ',' + wz : ''; let d = memo?.get(key); if (d === undefined) { d = Math.round(Math.max(0, Math.min(1, this.dark(wx + cell / 2, wz + cell / 2))) * 5) / 5; memo?.set(key, d); } if (d > 0) { x.fillStyle = `rgba(26,14,48,${d * 0.74})`; x.fillRect(wx - x0, wz - z0, cell, cell); } }
    }
    if (known) { // the known world ends in a hand-drawn edge
      const px = (a: number, b: number, w: number, h: number, c: string) => { x.fillStyle = c; x.fillRect(a - x0, b - z0, w, h); };
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
        if (!this.seen(i, j) || !this.painted(i, j)) continue; const X = i * CS, Z = j * CS;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.seen(i + di, j + dj)) for (let q = 0; q < CS; q++) { const k = ((X + q) * 7 + (Z + q) * 13 + di * 5 + dj * 3) & 7, d = k < 3 ? 1 : k < 6 ? 2 : 3, a = di ? (di > 0 ? X + CS - d : X) : X + q, b = dj ? (dj > 0 ? Z + CS - d : Z) : Z + q; x.clearRect(a - x0, b - z0, di ? d : 1, dj ? d : 1); px(di ? (di > 0 ? a - 1 : a + d) : a, dj ? (dj > 0 ? b - 1 : b + d) : b, 1, 1, '#5a3f22'); }
      }
    }
    return wait;
  }
  private mark(x: CanvasRenderingContext2D, id: string, px: number, py: number, k = 1) { const s = 16 * k; x.drawImage(iconBitmap(id), Math.round(px - s / 2), Math.round(py - s / 2), s, s); }
  private arrow(x: CanvasRenderingContext2D, px: number, py: number, yaw: number, k: number) { const p = this.g.hero, a = p.yaw, sx = Math.sin(a) * Math.cos(yaw) - Math.cos(a) * Math.sin(yaw), sy = Math.sin(a) * Math.sin(yaw) + Math.cos(a) * Math.cos(yaw); x.save(); x.translate(px, py); x.rotate(Math.atan2(sy, sx)); x.drawImage(iconBitmap('point'), -8 * k, -8 * k, 16 * k, 16 * k); x.restore(); }

  drawMini(cv: HTMLCanvasElement, target: Pt | null, ping: (Pt & { icon?: string }) | null = null, cave: CaveSight | null = null) {
    const g = this.g, p = g.hero.pos, x = cv.getContext('2d')!, S = cv.width, Z = 2, yaw = g.view.yaw, c = Math.cos(yaw), s = Math.sin(yaw), R = S / 2; x.imageSmoothingEnabled = false;
    this.compose(p.x, p.z, 96, false, 3, 4, null); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0b1216'; x.fillRect(0, 0, S, S);
    const x0 = Math.floor(p.x - 48), z0 = Math.floor(p.z - 48); x.setTransform(c * Z, s * Z, -s * Z, c * Z, R, R); if (cave && cave.on > 0.5) { // below ground: the tunnels you know, not the meadow above them
      const X = Math.floor(p.x), Zz = Math.floor(p.z); x.fillStyle = '#15121f'; x.fillRect(-S, -S, S * 2, S * 2); for (let j = -46; j <= 46; j++) for (let i = -46; i <= 46; i++) { const v = cave.knows(X + i, Zz + j); if (v < 0.25) continue; x.fillStyle = v > 0.6 ? '#8f86b4' : '#4d4768'; x.fillRect(X + i - p.x - 0.03, Zz + j - p.z - 0.03, 1.06, 1.06); }
    } else x.drawImage(this.buf, x0 - p.x, z0 - p.z); x.setTransform(1, 0, 0, 1, 0, 0);
    const at = (wx: number, wz: number, rim = false): [number, number, boolean] => { const dx = (wx - p.x) * Z, dz = (wz - p.z) * Z; let a = dx * c - dz * s, b = dx * s + dz * c; const m = Math.hypot(a, b), lim = R - 12, out = m > lim; if (out && rim) { a *= lim / m; b *= lim / m; } return [R + a, R + b, out]; };
    for (const q of this.found.values()) { const [a, b, out] = at(q.x, q.z); if (!out) this.mark(x, this.isLit(q) ? 'beacon_lit' : q.kind, a, b); }
    for (const n of g.npcs?.list?.() ?? []) { const [a, b, out] = at(n.x, n.z); if (!out) this.dot(x, a, b, '#8fbf6a'); }
    const e0 = g.enemies?.nearest?.(p.x, p.z, 30), e = e0 && cave && cave.at(e0.x, e0.z) < 0.45 ? null : e0, bs = g.enemies?.boss; if (e) { const [a, b, out] = at(e.x, e.z); if (!out) this.dot(x, a, b, '#ef6f5e'); } if (bs) { const [a, b] = at(bs.x, bs.z, true); this.mark(x, 'skull', a, b); }
    if (cave && cave.on > 0.5 && cave.exit) { const [a, b] = at(cave.exit.x, cave.exit.z, true); this.mark(x, 'cavemouth', a, b); }
    for (const q of g.ui.boats()) { const [a, b, out] = at(q.x, q.z); if (!out) this.mark(x, q.icon ?? 'sailboat', a, b); }
    for (const q of g.ui.bodies()) { const [a, b] = at(q.x, q.z, true); this.mark(x, 'skull', a, b); } for (const q of g.ui.ways()) { const [a, b] = at(q.x, q.z, true); this.mark(x, q.icon, a, b); } if (inEve(p.x, p.z)) target = ping = null;
    if (target) { const [a, b] = at(target.x, target.z, true); this.mark(x, 'quest', a, b); } if (ping) { const [a, b] = at(ping.x, ping.z, true); this.mark(x, ping.icon ?? 'star', a, b); } this.arrow(x, R, R, yaw, 1);
  }
  private dot(x: CanvasRenderingContext2D, a: number, b: number, c: string) { x.fillStyle = '#0b1216'; x.fillRect(Math.round(a) - 3, Math.round(b) - 3, 7, 7); x.fillStyle = c; x.fillRect(Math.round(a) - 2, Math.round(b) - 2, 5, 5); }

  /* ---------- the full map ---------- */
  openBig(host: HTMLElement, pick: (s: Structure | null, x: number, y: number) => void, _target: Pt | null) {
    const g = this.g, cv = document.createElement('canvas'), p = g.hero.pos; cv.className = 'mapc'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Map of the land you have explored'); host.append(cv);
    // places far away: ask the world once for the whole explored area
    let a = p.x, b = p.x, c = p.z, d = p.z; for (const k of Object.keys(g.save.flags)) if (k.startsWith('map:')) { const [i, j] = k.slice(4).split(',').map(Number), L = CS * 5; a = Math.min(a, i * L); b = Math.max(b, (i + 1) * L); c = Math.min(c, j * L); d = Math.max(d, (j + 1) * L); }
    this.gather(g.world.structures?.((a + b) / 2, (c + d) / 2, Math.hypot(b - a, d - c) / 2 + 20) ?? []); if (g.save.seen.some(id => !this.found.has(id))) this.gather(g.world.structures?.(p.x, p.z, 520) ?? []); // places people told us about
    this.gather((g.world as { landmarks?: () => Structure[] }).landmarks?.() ?? []);
    const m: NonNullable<WorldMap["big"]> = (this.big = { cv, x: p.x, z: p.z, k: 2, dirty: true, pick, yaw: g.view.yawTo ?? g.view.yaw, dark: new Map(), marks: [] }); this.resize();
    const pts = new Map<number, [number, number]>(); let moved = 0, pinch = 0;
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; };
    cv.onpointermove = e => { const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [u, v] = [...pts.values()], len = Math.hypot(u[0] - v[0], u[1] - v[1]); moved = 99; if (!pinch) pinch = len; else if (len > pinch * 1.35) { this.zoom(1); pinch = len; } else if (len < pinch / 1.35) { this.zoom(-1); pinch = len; } return; }
      moved += Math.hypot(dx, dy); if (moved > 6) { this.pan(-dx, -dy); pick(null, 0, 0); } };
    cv.onpointerup = e => { const one = pts.size === 1; pts.delete(e.pointerId); if (!one || moved > 6) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const far = (q: [Structure, number, number]) => Math.hypot(q[1] - x, q[2] - y) - (this.isLit(q[0]) ? 6 : 0), best = m.marks.filter(q => far(q) < 26).sort((u, v) => far(u) - far(v))[0]; if (best) pick(...best); else pick(null, 0, 0); };
    cv.onpointercancel = e => { pts.delete(e.pointerId); }; let roll = 0; cv.onwheel = e => { roll += e.deltaY; if (Math.abs(roll) > 60) { pick(null, 0, 0); this.zoom(roll > 0 ? -1 : 1); roll = 0; } };
  }
  closeBig() { this.big = null; }
  resize() { const m = this.big; if (!m) return; m.cv.width = Math.max(1, m.cv.clientWidth); m.cv.height = Math.max(1, m.cv.clientHeight); m.dirty = true; }
  zoom(d: number) { const m = this.big; if (!m) return; m.k = d < 0 && m.k <= 1 ? 0.5 : Math.min(5, Math.floor(m.k) + d); m.dirty = true; }
  /** the widest look, for a circle from a bought map */ wide() { const m = this.big; if (m) { m.k = 0.5; m.dirty = true; } }
  /** in screen pixels */
  pan(dx: number, dy: number) { const m = this.big; if (!m) return; const c = Math.cos(m.yaw), s = Math.sin(m.yaw); m.x += (dx * c + dy * s) / m.k; m.z += (-dx * s + dy * c) / m.k; m.dirty = true; }
  center(s: Pt | null) { const m = this.big; if (!m) return; m.x = s ? s.x : this.g.hero.pos.x; m.z = s ? s.z : this.g.hero.pos.z; m.dirty = true; }
  screen(wx: number, wz: number): [number, number] { const m = this.big!, dx = (wx - m.x) * m.k, dz = (wz - m.z) * m.k, c = Math.cos(m.yaw), s = Math.sin(m.yaw); return [m.cv.width / 2 + dx * c - dz * s, m.cv.height / 2 + dx * s + dz * c]; }
  stepBig(target: Pt | null) {
    const m = this.big; if (!m || !m.dirty) return; const { cv, k } = m, x = cv.getContext('2d')!, W = cv.width, H = cv.height, size = Math.ceil(Math.hypot(W, H) / k) + 2, c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    m.dirty = this.compose(m.x, m.z, size, true, 10, 8, m.dark); x.imageSmoothingEnabled = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    x.setTransform(c * k, s * k, -s * k, c * k, W / 2, H / 2); x.drawImage(this.buf, Math.floor(m.x - size / 2) - m.x, Math.floor(m.z - size / 2) - m.z); x.setTransform(1, 0, 0, 1, 0, 0);
    m.marks = []; const big = k > 1 ? 2 : 1; for (const q of this.found.values()) { const [a, b] = this.screen(q.x, q.z); if (a < -20 || b < -20 || a > W + 20 || b > H + 20) continue; const lit = this.isLit(q); if (lit) { x.fillStyle = '#ffb45455'; x.beginPath(); x.arc(a, b, 14 * big, 0, 7); x.fill(); } this.mark(x, lit ? 'beacon_lit' : q.kind, a, b, big); m.marks.push([q, a, b]); }
    for (const n of this.g.npcs?.list?.() ?? []) if (this.seen(Math.floor(n.x / CS), Math.floor(n.z / CS))) { const [a, b] = this.screen(n.x, n.z); this.dot(x, a, b, '#8fbf6a'); }
    for (const q of this.g.ui.boats()) { const [a, b] = this.screen(q.x, q.z); this.mark(x, q.icon ?? 'sailboat', a, b, 2); }
    for (const q of this.g.ui.bodies()) { const [a, b] = this.screen(q.x, q.z); this.mark(x, 'skull', a, b, 2); }
    // maps bought from Tally: a circle in red ink, or a mark; off the edge they wait at the rim
    for (const q of this.g.save.charts ?? []) { const [a, b] = this.screen(q.x, q.z), r = q.r * k; if (r) { x.save(); x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = '#c2402e1c'; x.fill(); x.setLineDash([9, 6]); x.lineWidth = 3; x.strokeStyle = '#b5352a'; x.stroke(); x.restore(); } const o = a + r < 20 || b + r < 20 || a - r > W - 20 || b - r > H - 20; this.mark(x, q.icon, o || !r ? Math.max(18, Math.min(W - 18, a)) : a, o || !r ? Math.max(18, Math.min(H - 18, b)) : Math.max(18, b - r), 2); }
    if (target) { const [a, b] = this.screen(target.x, target.z), q = 18; this.mark(x, 'quest', Math.max(q, Math.min(W - q, a)), Math.max(q, Math.min(H - q, b)) - (a === Math.max(q, Math.min(W - q, a)) ? 14 : 0), 2); }
    const [a, b] = this.screen(this.g.hero.pos.x, this.g.hero.pos.z); this.arrow(x, a, b, m.yaw, 2);
  }
}
