// The land beyond the chunks: hills, woods, lakes and castles as coarse blocks, one light mesh per tile, built a little at a time.
// It reads the same rules as the real land (World.skin, World.growth, the stamps of buildings), so nothing moves when you get there.
import * as THREE from 'three';
import { B, CS, H, SEA, WATER_Y, World, hash, type Biome } from './world';
import { CUT, SHADES, farModel, mixAt, skinned } from './mesh';
import { NEAR_N, uniforms, waterMaterial, worldMaterial } from './pixel';
import type { Site } from './structures';

/** two of these exist: the coarse land (tiles of 48, cells of 2 and 4) and behind it the horizon (tiles of 144, cells of 8) */
const FINE = 48, WIDE = 144;
interface Tile { tx: number; tz: number; c: number; d: number; meshes: THREE.Mesh[]; stale: boolean }

/** growing arrays, reused for every tile */
class Sheet {
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = [];
  reset() { this.pos.length = this.nor.length = this.col.length = this.idx.length = 0; }
  quad(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, r2 = r, g2 = g, b2 = b) {
    const i = this.pos.length / 3; this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz); this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz); this.col.push(r, g, b, r2, g2, b2, r2, g2, b2, r, g, b); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, r: number, g: number, b: number) {
    const X = x + w, Y = y + h, Z = z + d; this.quad(x, Y, Z, X, Y, Z, X, Y, z, x, Y, z, 0, 1, 0, r, g, b); this.quad(X, y, Z, X, y, z, X, Y, z, X, Y, Z, 1, 0, 0, r, g, b); this.quad(x, y, z, x, y, Z, x, Y, Z, x, Y, z, -1, 0, 0, r, g, b); this.quad(x, y, Z, X, y, Z, X, Y, Z, x, Y, Z, 0, 0, 1, r, g, b); this.quad(X, y, z, x, y, z, x, Y, z, X, Y, z, 0, 0, -1, r, g, b);
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.nor, v => v * 127), 3, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
const S = new Sheet(), W: { pos: number[]; dep: number[]; idx: number[] } = { pos: [], dep: [], idx: [] };
const NMAX = FINE / 2 + 2, hs = new Int16Array(NMAX * NMAX), ids = new Uint8Array(NMAX * NMAX), und = new Uint8Array(NMAX * NMAX), bed = new Int16Array(NMAX * NMAX), tone = new Float32Array(NMAX * NMAX), built = new Uint8Array(NMAX * NMAX);

export class FarLand {
  /** all the land that can be seen is there */ calm = false;
  /** how far it reaches, in blocks; 0 = off */ reach = 192; private T: number; private TC: number; private tiles = new Map<string, Tile>(); private land: THREE.Material; private grown: THREE.Material; private water: THREE.Material; private mask = new Uint8Array(NEAR_N * NEAR_N); private tex = new THREE.DataTexture(this.mask, NEAR_N, NEAR_N, THREE.RedFormat); private known = new Set<string>(); private wait: Site[] = []; private rest = 0; private group = new THREE.Group();
  constructor(private w: World, scene: THREE.Scene, /** the finer land in front of this one */ private front: FarLand | null = null) { const k = front ? 2 : 1; this.T = front ? WIDE : FINE; this.TC = this.T / CS; this.land = worldMaterial(true, k); this.grown = worldMaterial(false, k); this.water = waterMaterial(k); if (front) front.behind = this; this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true; (front ? uniforms.uNear2 : uniforms.uNear).value = this.tex; this.group.matrixAutoUpdate = false; scene.add(this.group); }

  private behind: FarLand | null = null;
  /** Finer land is on screen (or gone again): this one makes way for it. x, z count chunks, or fine tiles for the horizon. */
  near(cx: number, cz: number, on: boolean) { const m = NEAR_N - 1; this.mask[(cz & m) * NEAR_N + (cx & m)] = on ? 255 : 0; this.tex.needsUpdate = true; if (!on && !this.front && this.w.editsIn(cx, cz)) this.stale(Math.floor(cx / this.TC), Math.floor(cz / this.TC)); }
  private stale(tx: number, tz: number) { const t = this.tiles.get(tx + ',' + tz); if (t) t.stale = true; }
  set visible(v: boolean) { this.group.visible = v; }

  /** budget: milliseconds to spend. Nearest tiles first. */
  update(x: number, z: number, budget: number, dt: number) {
    const T = this.T, R = this.reach, n = Math.ceil(R / T) + 1, ox = Math.floor(x / T), oz = Math.floor(z / T), away = (tx: number, tz: number) => Math.hypot((tx + 0.5) * T - x, (tz + 0.5) * T - z);
    for (const [k, t] of this.tiles) { t.d = away(t.tx, t.tz); if (!R || t.d > R + T * 0.8) { this.drop(t); this.tiles.delete(k); this.behind?.near(t.tx, t.tz, false); } }
    if (!R) return; const t0 = performance.now(); let made = 0;
    do {
      let best: Tile | null = null, cost = 1e9; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const tx = ox + i, tz = oz + j, d = away(tx, tz); if (d > R) continue; const old = this.tiles.get(tx + ',' + tz), fine = this.front ? 8 : d < (old?.c === 2 ? 150 : 130) ? 2 : 4; if (this.front && !old && d < this.front.reach - T * 1.2) continue; if (old && old.c === fine && !old.stale) continue; const c = d + (old ? 400 : 0); if (c < cost) { cost = c; best = { tx, tz, c: fine, d, meshes: old?.meshes ?? [], stale: false }; }
      }
      if (!best) { this.calm = true; break; } this.calm = false; const m = best.meshes; best.meshes = []; this.build(best); for (const q of m) this.free(q); this.tiles.set(best.tx + ',' + best.tz, best); this.behind?.near(best.tx, best.tz, true); made++;
    } while (performance.now() - t0 < budget);
    // buildings are heavier: one at a time, when the land itself is done
    if (!made && (this.rest -= dt) < 0 && this.wait.length) { this.wait.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); const s = this.wait.shift()!; if (Math.hypot(s.x - x, s.z - z) < R + s.pad.r) { const a = performance.now(); this.w.plan.stamp(s); this.rest = Math.min(1.5, 0.12 + (performance.now() - a) * 0.012); this.around(s); } else this.known.delete(s.x + ',' + s.z); }
  }
  private around(s: Site) { const T = this.T, r = s.pad.r + 6; if (this.behind) this.behind.around(s); for (let j = Math.floor((s.z - r) / T); j <= Math.floor((s.z + r) / T); j++) for (let i = Math.floor((s.x - r) / T); i <= Math.floor((s.x + r) / T); i++) this.stale(i, j); }
  private free(m: THREE.Mesh) { this.group.remove(m); m.geometry.dispose(); }
  private drop(t: Tile) { for (const m of t.meshes) this.free(m); t.meshes.length = 0; }
  private put(t: Tile, g: THREE.BufferGeometry, m: THREE.Material) { const q = new THREE.Mesh(g, m); q.matrixAutoUpdate = false; t.meshes.push(q); this.group.add(q); }

  private build(t: Tile) {
    const w = this.w, T = this.T, TC = this.TC, horizon = !!this.front, c = t.c, n = T / c, N = n + 2, X0 = t.tx * T, Z0 = t.tz * T, sites = w.flat ? [] : w.plan.near(X0 - 4, Z0 - 4, X0 + T + 3, Z0 + T + 3), mid = c >> 1, seen = new Map<number, Uint8Array>(); S.reset(); built.fill(0);
    for (const s of sites) if (!s.done && (!horizon || s.pad.r > 25) && !this.known.has(s.x + ',' + s.z)) { this.known.add(s.x + ',' + s.z); this.wait.push(s); }
    /* what buildings and the player's own hands put here: a small stack of blocks per chunk */
    const stack = (cx: number, cz: number) => { const k = (cz - t.tz * TC + 1) * 16 + cx - t.tx * TC + 1; let v = seen.get(k); if (v) return v; v = NONE; const key = cx + ',' + cz, ed = w.editsIn(cx, cz); for (const s of sites) { const p = s.done?.parts.get(key); if (!p || !p.cells.length) continue; if (v === NONE) v = new Uint8Array(CS * CS * H).fill(255); for (let q = 0; q < p.cells.length; q += 2) v[p.cells[q]] = p.cells[q + 1]; } if (ed) { if (v === NONE) v = new Uint8Array(CS * CS * H).fill(255); for (const e of ed) v[(e[1] * CS + e[2] - cz * CS) * CS + e[0] - cx * CS] = e[3]; } seen.set(k, v); return v; };
    /* below the eaves: the wall that stands a step or two further in, not the roof all the way down */
    const under = (x: number, y: number, z: number, f: number) => { for (let k = 1; k < 5; k++) { const X = x + [-k, k, 0, 0][f], Z = z + [0, 0, -k, k][f], a = Math.floor(X / CS), b = Math.floor(Z / CS); if (a < t.tx * TC - 1 || a > t.tx * TC + TC || b < t.tz * TC - 1 || b > t.tz * TC + TC) return 0; const v = stack(a, b); if (v === NONE) continue; const q = v[y * 256 + (Z - b * CS) * CS + X - a * CS]; if (q && q !== 255) return q; } return 0; };
    const trees: number[] = [], giants = w.elders(X0, Z0, X0 + n * c, Z0 + n * c);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = X0 + (i - 1) * c, z = Z0 + (j - 1) * c, at = j * N + i, xm = x + mid, zm = z + mid, h = w.landHeight(xm, zm, sites), b: Biome = w.biome(xm, zm), k = w.skin(xm, zm, h, b, sites), rim = !i || !j || i > n || j > n; hs[at] = h; bed[at] = h; ids[at] = k.top; und[at] = k.under; tone[at] = mixAt(w, xm, zm);
      if (!rim && horizon) { let k3 = 0, r = 0, g = 0, l = 0, hi = 0; for (let q = 0; q < c; q++) for (let p = 0; p < c; p++) { const o = w.growth(x + p, z + q, h, b, k), f = o && farModel(o); if (!f || f.h < 2.6) continue; const e = f.boxes[f.boxes.length - 1]; k3++; r += e[6]; g += e[7]; l += e[8]; hi = Math.max(hi, f.h); } if (k3) { trees.push(1); const wd = Math.min(c, 2.2 + k3 * 1.5), o = (c - wd) / 2; const y0 = h + (k3 > 2 ? 0 : hi * 0.3), H2 = hi * (k3 > 2 ? 0.92 : 0.6), a = hash(x, z, 5), up = wd * 0.62; S.box(x + o, y0, z + o, wd, H2 * 0.66, wd, r / k3 * 0.86, g / k3 * 0.86, l / k3 * 0.9); S.box(x + o + (wd - up) * a, y0 + H2 * 0.66, z + o + (wd - up) * (1 - a), up, H2 * (0.3 + a * 0.2), up, r / k3 * 1.1, g / k3 * 1.1, l / k3); } } // a wood is one crown per cell
      else if (!rim) for (let q = 0; q < c; q++) for (let p = 0; p < c; p++) { const g = w.growth(x + p, z + q, h, b, k), f = g && farModel(g, c === 2); if (g && f && (c === 2 || f.h > 2.6)) { trees.push(1); tree(g.x, h, g.z, f, 0.9 + ((g.tint * 7) % 1) * 0.2); } }
      const v = stack(Math.floor(x / CS), Math.floor(z / CS)); if (v !== NONE) { // the highest block that stands in this cell
        let top = -1, id = 0, deep = 0; const lx = x - Math.floor(x / CS) * CS, lz = z - Math.floor(z / CS) * CS; for (let q = 0; q < c; q++) for (let p = 0; p < c; p++) { const a = (lz + q) * CS + lx + p; let y = H - 1, on = 0; for (; y >= 0; y--) { const e = v[y * 256 + a]; if (e === 255 ? y < h : e) { on = e === 255 ? k.top : e; break; } } deep += y + 1; if (y + 1 > top) { top = y + 1; id = on; } }
        if (top > h || deep < (h - 1) * c * c) { hs[at] = Math.max(top, 1); ids[at] = id; und[at] = B.stone; built[at] = 1; if (hs[at] >= SEA) bed[at] = hs[at]; }
      }
    }
    for (const e of giants) { // an elder from afar: its trunk, and every parasol as one slab. Each tile draws what stands over its own ground.
      const own = (x: number, z: number) => x >= X0 && z >= Z0 && x < X0 + n * c && z < Z0 + n * c; const q = horizon ? 3 : c === 2 ? 1 : 2, cols = new Map<string, [number, number, number, number][]>(); for (const a of e.cells) { if (a[1] < e.y - 1) continue; const X = Math.floor(a[0] / q) * q, Z = Math.floor(a[2] / q) * q, k = X + ',' + Z; let l = cols.get(k); if (!l) cols.set(k, l = []); l.push(a); }
      const m = 0.13 / 0.2; for (const [k, l] of cols) { const [X, Z] = k.split(',').map(Number); if (!own(X, Z) || l.length < (q > 1 ? 2 : 1)) continue; trees.push(1); l.sort((a, b) => a[1] - b[1]); let y0 = l[0][1], y1 = y0; const put = () => S.box(X, y0, Z, q, y1 - y0 + 1, q, 0.2, 0.2 * m, 0.11); for (const a of l) { if (a[1] > y1 + 1) { put(); y0 = a[1]; } y1 = Math.max(y1, a[1]); } put(); }
      for (const [t, x, y, z] of e.crowns) { if (!own(x, z)) continue; const f = farModel({ type: t, x, y, z, rot: 0, tint: 0.5, hp: 1, shake: 0 } as never); trees.push(1); const q = f?.boxes[f.boxes.length - 1], r = q ? q[6] : 0.1, g = q ? q[7] : 0.3, b = q ? q[8] : 0.2, X = x + 0.5, Z = z + 0.5; S.box(X - 3.2, y + 0.12, Z - 2.2, 6.4, 0.3, 4.4, r * 0.8, g * 0.8, b * 0.85); S.box(X - 2.2, y + 0.1, Z - 3.2, 4.4, 0.34, 6.4, r * 0.8, g * 0.8, b * 0.85); S.box(X - 2, y + 0.42, Z - 2, 4, 0.24, 4, r * 1.1, g * 1.1, b); }
    }
    const props = trees.length ? S.geometry() : null; S.reset();
    if (props) this.put(t, props, this.grown);
    for (const s of sites) if (s.done) if (!horizon) for (let q = 0; q < TC; q++) for (let p = 0; p < TC; p++) { const a = s.done.parts.get(t.tx * TC + p + ',' + (t.tz * TC + q)); if (a) for (const g of a.props) { const f = farModel({ ...g, tint: 0.5, hp: 1, shake: 0 } as never); if (f && f.h > 1.9) tree(g.x, g.y, g.z, f, 1); } }
    /* land */
    W.pos.length = W.dep.length = W.idx.length = 0;
    const paint = (id: number, k: number, m: number) => { const q = id * 6; R = (SHADES[q] + (SHADES[q + 3] - SHADES[q]) * k) * m; G = (SHADES[q + 1] + (SHADES[q + 4] - SHADES[q + 1]) * k) * m; K = (SHADES[q + 2] + (SHADES[q + 5] - SHADES[q + 2]) * k) * m; };
    for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
      const at = j * N + i, x = X0 + (i - 1) * c, z = Z0 + (j - 1) * c, h = hs[at], id = ids[at], wet = h < SEA;
      if (wet) { let e = i; const v = W.pos.length / 3; while (e < n && hs[j * N + e + 1] < SEA && hs[j * N + e + 1] === h) e++; const x1 = X0 + e * c; W.pos.push(x, WATER_Y, z + c, x1, WATER_Y, z + c, x1, WATER_Y, z, x, WATER_Y, z); const d = SEA - bed[at]; W.dep.push(d, d, d, d); W.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); i = e; continue; }
      /* tops run together along a row while they are alike */
      if (i === 1 || hs[at - 1] !== h || ids[at - 1] !== id || (i - 1) % 4 === 0) { let e = i; while (e < n && e % 4 && hs[j * N + e + 1] === h && ids[j * N + e + 1] === id) e++; paint(id, tone[at], 0.97); const r = R, g = G, b = K; paint(id, tone[j * N + e], 0.97); S.quad(x, h, z + c, X0 + e * c, h, z + c, X0 + e * c, h, z, x, h, z, 0, 1, 0, r, g, b, R, G, K); }
      for (let f = 0; f < 4; f++) {
        const nb = at + [1, -1, N, -N][f]; let lo = hs[nb]; if (lo < SEA) lo = SEA - 1; const gx = f === 0 ? x + c : x, gz = f === 2 ? z + c : z, seam = f < 2 ? gx % CS === 0 : gz % CS === 0; if (seam) lo = Math.min(lo, h - (horizon ? 8 : 4)); if (lo >= h) continue; lo = Math.max(lo, 0); // seams between chunks reach a little deeper, so no light shines through
        const wall = (y0: number, y1: number, r: number, g: number, b: number) => { if (f === 0) S.quad(gx, y0, z + c, gx, y0, z, gx, y1, z, gx, y1, z + c, 1, 0, 0, r, g, b); else if (f === 1) S.quad(gx, y0, z, gx, y0, z + c, gx, y1, z + c, gx, y1, z, -1, 0, 0, r, g, b); else if (f === 2) S.quad(x, y0, gz, x + c, y0, gz, x + c, y1, gz, x, y1, gz, 0, 0, 1, r, g, b); else S.quad(x + c, y0, gz, x, y0, gz, x, y1, gz, x + c, y1, gz, 0, 0, -1, r, g, b); };
        if (built[at]) { // houses and castles: read the real blocks down the wall
          const v = stack(Math.floor(x / CS), Math.floor(z / CS)), lx = x - Math.floor(x / CS) * CS + (f === 0 ? c - 1 : 0), lz = z - Math.floor(z / CS) * CS + (f === 2 ? c - 1 : 0); let y1 = h, last = id; for (let y = h - 1; y >= lo; y--) { let q = v === NONE ? 0 : v[y * 256 + lz * CS + lx]; if (!q || q === 255) q = under(x + (f === 0 ? c - 1 : 0), y, z + (f === 2 ? c - 1 : 0), f) || last; if (q !== last) { if (y + 1 < y1) { paint(last, 0.4, 0.9); wall(y + 1, y1, R, G, K); } y1 = y + 1; last = q; } } paint(last, 0.4, 0.9); wall(lo, y1, R, G, K); continue;
        }
        const cap = skinned(id) ? 0.75 : 0, u = und[at], q = cap && CUT[u] || CUT[id]; if (cap) { paint(id, tone[at], 0.84); wall(Math.max(lo, h - cap), h, R, G, K); } if (h - cap <= lo) continue;
        if (q) { R = q[0]; G = q[1]; K = q[2]; } else paint(cap ? u : id, tone[at], 0.88); wall(lo, h - cap, R, G, K);
      }
    }
    if (S.pos.length) this.put(t, S.geometry(), this.land);
    if (W.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.pos, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(W.dep, 1)); g.setIndex(W.idx); this.put(t, g, this.water); }
  }
  get size() { return this.tiles.size; }
  /** for tests */ get stats() { let tri = 0, m = 0; for (const t of this.tiles.values()) for (const q of t.meshes) { tri += q.geometry.index!.count / 3; m++; } return { tiles: this.tiles.size, meshes: m, tri, wait: this.wait.length }; }
}
const NONE = new Uint8Array(0); let R = 0, G = 0, K = 0;
function tree(x: number, y: number, z: number, f: NonNullable<ReturnType<typeof farModel>>, m: number) { for (const b of f.boxes) S.box(x + 0.5 + b[0], y + b[1], z + 0.5 + b[2], b[3], b[4], b[5], b[6] * m, b[7] * m, b[8] * m); }
