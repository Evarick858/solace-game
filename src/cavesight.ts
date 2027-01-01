// What can be seen underground. Only rooms that are joined to where the hero stands, and near, are shown; rock hides the rest. Where you have been stays faintly visible.
import * as THREE from 'three';
import { H, type World } from './world';

const N = 128, FAR = 46, HALF = 63, CELLS = 60000, UP = 8, DOWN = 8, W = FAR * 2 + 1, T = UP + DOWN + 1;
export class CaveSight {
  /** one byte per column of the 128 x 128 around the hero, by world position modulo 128 */ readonly tex: THREE.DataTexture; private out = new Uint8Array(N * N * 4); /** lowest and highest air joined to the hero, per column, now and as remembered */ private lo = new Uint8Array(N * N); private hi = new Uint8Array(N * N); private stamp = new Int32Array(N * N); private beat = 0; private mlo = new Uint8Array(N * N); private mhi = new Uint8Array(N * N);
  /** the open ground of each column, for hiding caves under it when a cut lays them open */ private gx = new Int32Array(N * N).fill(1e9); private gz = new Int32Array(N * N).fill(1e9); private land = new Uint8Array(N * N); private low = new Uint8Array(N * N); private row = 0; private was = 0; private ready = false;
  private now = new Float32Array(N * N); private aim = new Float32Array(N * N); private been = new Uint8Array(N * N); private kx = new Int32Array(N * N).fill(1e9); private kz = new Int32Array(N * N).fill(1e9);
  private mark = new Uint16Array(W * W * T); private run = 0; private list = new Int32Array(W * W * T); private dist = new Uint8Array(W * W * T); private job: { x: number; y: number; z: number; under: boolean; n: number; q: number } | null = null; private pst = new Int32Array(N * N); private plo = new Uint8Array(N * N); private phi = new Uint8Array(N * N); private pv = new Float32Array(N * N); private wait = 0; /** 0..1 how much of it applies */ on = 0; /** the last place under the open sky */ exit: { x: number; z: number } | null = null;
  constructor(private w: World) { this.tex = new THREE.DataTexture(this.out, N, N, THREE.RGBAFormat); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true; }
  private cell(x: number, z: number) { const i = (z & 127) * N + (x & 127); if (this.kx[i] !== x || this.kz[i] !== z) { this.kx[i] = x; this.kz[i] = z; this.now[i] = this.aim[i] = this.been[i] = 0; } return i; }
  /** 0 hidden, about 0.3 remembered, 1 in plain sight. Always 1 above ground. */
  at(x: number, z: number): number { if (this.on < 0.5) return 1; const X = Math.floor(x), Z = Math.floor(z), i = (Z & 127) * N + (X & 127); return this.kx[i] === X && this.kz[i] === Z ? this.now[i] : 0; }
  knows(x: number, z: number): number { const i = (z & 127) * N + (x & 127); return this.kx[i] === x && this.kz[i] === z ? Math.max(this.now[i], this.been[i] ? 0.3 : 0) : 0; }

  /** under = in a cave; cut = something above ground is cut open (a roof, the rim of a pit). Returns 0 nothing to hide by height, 1 yes. */
  update(p: THREE.Vector3, under: boolean, k: number, dt: number, cut: boolean): number {
    this.on = k; if (!under && !cut && k < 0.02) { this.was = 0; return 0; } const mode = under ? 2 : 1; if (mode !== this.was) { this.was = mode; this.wait = 0; this.ready = false; this.job = null; }
    if ((under || cut) && ((this.wait -= dt) <= 0 || this.job)) { if (this.job && this.job.under !== under) this.job = null; if (!this.job) { this.wait = 0.18; this.start(Math.floor(p.x), Math.floor(p.y + 0.3), Math.floor(p.z), under); } this.flood(this.was === mode && this.ready ? 6000 : 1e9); } if (!under && cut) this.ground(Math.floor(p.x), Math.floor(p.z));
    const q = Math.min(1, dt * 7), o = this.out; for (let i = 0; i < N * N; i++) {
      const v = this.now[i] += (this.aim[i] - this.now[i]) * q, hit = this.stamp[i] === this.beat; o[i * 4] = v * 255; let a = 0, b = 255;
      if (under) { if (hit) { a = this.lo[i]; b = this.hi[i]; } else if (this.been[i]) { a = this.mlo[i]; b = this.mhi[i]; } } else if (cut) { a = this.low[i]; if (hit) a = Math.min(a, this.lo[i]); }
      o[i * 4 + 1] = a; o[i * 4 + 2] = b; o[i * 4 + 3] = 255;
    } this.tex.needsUpdate = true; return under || cut ? 1 : 0;
  }
  /** a few rows at a time: how deep each column is open from above */
  private ground(hx: number, hz: number) {
    for (let n = 0; n < 5; n++) { const j = (this.row = (this.row + 1) % 127) - HALF; for (let i = -HALF; i <= HALF; i++) {
      const x = hx + i, z = hz + j, c = (z & 127) * N + (x & 127); if (this.gx[c] !== x || this.gz[c] !== z) { this.gx[c] = x; this.gz[c] = z; this.land[c] = Math.max(0, this.w.landHeight(x, z)); }
      let y = H - 1; const L = this.land[c]; while (y >= 0 && !this.w.get(x, y, z)) y--; this.low[c] = Math.min(L, y + 1);
    } }
  }
  private seen = new Int32Array(23 * 23 * 12); private tick = 0; private q = new Int32Array(23 * 23 * 12); private qd = new Uint8Array(23 * 23 * 12);
  /** How many columns of open sky can be walked to from here within a few steps, up to `most`. A ledge, a tree house or a cave mouth has many, a real cave none. */
  sky(p: THREE.Vector3, steps: number, most: number): number {
    const w = this.w, hx = Math.floor(p.x), hy = Math.floor(p.y + 0.3), hz = Math.floor(p.z), run = ++this.tick, S = 23, M = 11; let n = 0, found = 0; const cols = new Set<number>();
    const add = (i: number, h: number, j: number, d: number) => { if (i < 0 || j < 0 || h < 0 || i >= S || j >= S || h >= 12) return; const c = (h * S + j) * S + i; if (this.seen[c] === run) return; this.seen[c] = run; if (n && w.get(hx + i - M, hy + h - 5, hz + j - M)) return; this.q[n] = c; this.qd[n++] = d; };
    add(M, 5, M, 0); add(M, 6, M, 0);
    for (let a = 0; a < n; a++) {
      const c = this.q[a], d = this.qd[a] + 1, i = c % S, j = ((c / S) | 0) % S, h = (c / S / S) | 0, k = j * S + i; if (!cols.has(k)) { cols.add(k); if (w.ceilingAt(hx + i - M, hy + h - 5, hz + j - M) >= H && ++found >= most) return found; }
      if (d > steps) continue; add(i + 1, h, j, d); add(i - 1, h, j, d); add(i, h, j + 1, d); add(i, h, j - 1, d); add(i, h + 1, j, d); add(i, h - 1, j, d);
    } return found;
  }
  private start(x: number, y: number, z: number, under: boolean) {
    this.run = (this.run + 1) & 65535 || (this.mark.fill(0), 1); this.job = { x, y, z, under, n: 0, q: 0 }; this.beatNext++; this.add(x, y, z, 0); this.add(x, y + 1, z, 0);
  }
  private beatNext = 0;
  private add(x: number, y: number, z: number, d: number) {
    const J = this.job!, i = x - J.x + FAR, j = z - J.z + FAR, h = y - J.y + DOWN; if (i < 0 || j < 0 || h < 0 || i >= W || j >= W || h >= T || d > 120 || J.n >= CELLS) return; const c = (h * W + j) * W + i; if (this.mark[c] === this.run) return; this.mark[c] = this.run;
    if (this.w.get(x, y, z) && (x !== J.x || z !== J.z)) return; this.list[J.n] = c; this.dist[J.n++] = d;
  }
  /** Works through `most` more cells of air; when none are left, the result replaces the last one. */
  private flood(most: number) {
    const J = this.job; if (!J) return; const beat = this.beatNext, far = J.under ? FAR : 17;
    for (let k = 0; k < most && J.q < J.n; k++, J.q++) {
      const c = this.list[J.q], d = this.dist[J.q] + 1, i = c % W, j = ((c / W) | 0) % W, h = (c / W / W) | 0, x = J.x + i - FAR, y = J.y + h - DOWN, z = J.z + j - FAR, r = Math.hypot(i - FAR, j - FAR), v = Math.max(0, Math.min(1, (far - r) / 6)), m = (z & 127) * N + (x & 127), Y = Math.max(0, y);
      if (this.pst[m] !== beat) { this.pst[m] = beat; this.plo[m] = Y; this.phi[m] = Y + 1; this.pv[m] = v; } else { if (Y < this.plo[m]) this.plo[m] = Y; if (Y + 1 > this.phi[m]) this.phi[m] = Y + 1; }
      if (r > far - 0.5) continue; this.add(x + 1, y, z, d); this.add(x - 1, y, z, d); this.add(x, y, z + 1, d); this.add(x, y, z - 1, d); this.add(x, y + 1, z, d); this.add(x, y - 1, z, d);
    }
    if (J.q < J.n) return; this.beat = beat; this.ready = true; this.job = null;
    for (let j = -HALF; j <= HALF; j++) for (let i = -HALF; i <= HALF; i++) {
      const x = J.x + i, z = J.z + j, m = (z & 127) * N + (x & 127), hit = this.pst[m] === beat; if (J.under) this.cell(x, z); this.stamp[m] = hit ? beat : 0; if (hit) { this.lo[m] = this.plo[m]; this.hi[m] = this.phi[m]; }
      if (!J.under) continue; if (hit && this.pv[m] > 0.6) { this.been[m] = 1; this.mlo[m] = this.lo[m]; this.mhi[m] = this.hi[m]; } this.aim[m] = Math.max(hit ? this.pv[m] : 0, this.been[m] ? 0.3 : 0);
    }
  }
}
