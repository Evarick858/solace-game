// What can be seen underground. Only rooms that are joined to where the hero stands, and near, are shown; rock hides the rest. Where you have been stays faintly visible.
import * as THREE from 'three';
import type { World } from './world';

const N = 64, FAR = 17, UP = 4, DOWN = 8, W = FAR * 2 + 1, T = UP + DOWN + 1;
export class CaveSight {
  /** one byte per column of the 64 x 64 around the hero, by world position modulo 64 */ readonly tex: THREE.DataTexture; private out = new Uint8Array(N * N); private now = new Float32Array(N * N); private aim = new Float32Array(N * N); private been = new Uint8Array(N * N); private kx = new Int32Array(N * N).fill(1e9); private kz = new Int32Array(N * N).fill(1e9);
  private mark = new Uint16Array(W * W * T); private run = 0; private list = new Int32Array(W * W * T); private dist = new Uint8Array(W * W * T); private wait = 0; /** 0..1 how much of it applies */ on = 0; /** the last place under the open sky */ exit: { x: number; z: number } | null = null;
  constructor(private w: World) { this.tex = new THREE.DataTexture(this.out, N, N, THREE.RedFormat); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true; }
  private cell(x: number, z: number) { const i = (z & 63) * N + (x & 63); if (this.kx[i] !== x || this.kz[i] !== z) { this.kx[i] = x; this.kz[i] = z; this.now[i] = this.aim[i] = this.been[i] = 0; } return i; }
  /** 0 hidden, about 0.3 remembered, 1 in plain sight. Always 1 above ground. */
  at(x: number, z: number): number { if (this.on < 0.5) return 1; const X = Math.floor(x), Z = Math.floor(z), i = (Z & 63) * N + (X & 63); return this.kx[i] === X && this.kz[i] === Z ? this.now[i] : 0; }
  knows(x: number, z: number): number { const i = (z & 63) * N + (x & 63); return this.kx[i] === x && this.kz[i] === z ? Math.max(this.now[i], this.been[i] ? 0.3 : 0) : 0; }

  update(p: THREE.Vector3, under: boolean, k: number, dt: number) {
    this.on = k; if (!under && k < 0.02) return; if (under && (this.wait -= dt) <= 0) { this.wait = 0.18; this.flood(Math.floor(p.x), Math.floor(p.y + 0.3), Math.floor(p.z)); }
    const q = Math.min(1, dt * 7); for (let i = 0; i < N * N; i++) { const v = this.now[i] += (this.aim[i] - this.now[i]) * q; this.out[i] = v * 255; } this.tex.needsUpdate = true;
  }
  private flood(hx: number, hy: number, hz: number) {
    const w = this.w, run = ++this.run & 65535 || (this.mark.fill(0), this.run = 1); let n = 0; const X0 = hx - FAR, Z0 = hz - FAR, Y0 = hy - DOWN;
    for (let j = -31; j <= 31; j++) for (let i = -31; i <= 31; i++) { const c = this.cell(hx + i, hz + j); this.aim[c] = this.been[c] ? 0.3 : 0; }
    const add = (x: number, y: number, z: number, d: number) => { const i = x - X0, j = z - Z0, h = y - Y0; if (i < 0 || j < 0 || h < 0 || i >= W || j >= W || h >= T || d > 40) return; const c = (h * W + j) * W + i; if (this.mark[c] === run) return; this.mark[c] = run; if (w.get(x, y, z) && (x !== hx || z !== hz)) return; this.list[n] = c; this.dist[n++] = d; };
    add(hx, hy, hz, 0); add(hx, hy + 1, hz, 0);
    for (let q = 0; q < n; q++) {
      const c = this.list[q], d = this.dist[q] + 1, i = c % W, j = ((c / W) | 0) % W, h = (c / W / W) | 0, x = X0 + i, y = Y0 + h, z = Z0 + j, r = Math.hypot(i - FAR, j - FAR), v = Math.max(0, Math.min(1, (FAR - r) / 4)), k = this.cell(x, z);
      if (v > this.aim[k]) this.aim[k] = v; if (v > 0.6) this.been[k] = 1; if (r > FAR - 0.5) continue; add(x + 1, y, z, d); add(x - 1, y, z, d); add(x, y, z + 1, d); add(x, y, z - 1, d); add(x, y + 1, z, d); add(x, y - 1, z, d);
    }
  }
}
