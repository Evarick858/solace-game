// Rails of stone and crystal, and the trains that run on them. Lumi's light does the pulling: faster where a beacon has healed the land, and every lit beacon beside the line is a station.
import * as THREE from 'three';
import type { Game, ItemId, SaveState } from './api';
import { Box, bodyMat, boxGeo } from './actors';
import { CS, clamp, type Prop, type PropType } from './world';

export type Car = 'lightcart' | 'wagon_seat' | 'wagon_chest' | 'wagon_pen';
export interface Train { /** the rail under the first car, which end it came in by, and how far along */ x: number; y: number; z: number; a: number; t: number; cars: { k: Car; /** its box in save.chests */ id?: string; /** who rides in the pen */ pet?: SaveState['herd'][number] }[] }
/** directions by quarter turn: +z, +x, -z, -x */
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const, RAILS = new Set(['rail', 'rail_bend', 'rail_slope']), GAP = 1.45, isRail = (p?: Prop): p is Prop => !!p && RAILS.has(p.type);
type End = [dir: number, up: number]; type At = { p: Prop; a: number; t: number };
const ends = (p: Prop): [End, End] => p.type === 'rail_slope' ? [[(p.rot + 2) & 3, 0], [p.rot & 3, 1]] : p.type === 'rail_bend' ? [[p.rot & 3, 0], [(p.rot + 1) & 3, 0]] : [[(p.rot & 1) + 2, 0], [p.rot & 1, 0]];
const long = (p: Prop) => (p.type === 'rail_slope' ? 1.414 : p.type === 'rail_bend' ? 0.785 : 1);

const W1 = '#8a6040', W2 = '#a5784e', W3 = '#c59a68', DARK = '#4b3a38', IRON = '#575268', IRON2 = '#7d7890', GOLD = '#d8a850', GLOW = '*#8ff0e0';
const wheels = (z: number): Box[] => [-1, 1].flatMap((s): Box[] => [[s > 0 ? 0.3 : -0.4, 0.08, z - 0.15, 0.1, 0.3, 0.3, IRON], [s > 0 ? 0.38 : -0.43, 0.17, z - 0.06, 0.05, 0.12, 0.12, GOLD]]);
const BASE: Box[] = [[-0.42, 0.3, -0.62, 0.84, 0.12, 1.24, DARK], [-0.08, 0.28, -0.76, 0.16, 0.1, 0.16, IRON2], [-0.08, 0.28, 0.6, 0.16, 0.1, 0.16, IRON2], ...wheels(-0.36), ...wheels(0.36)];
const side = (h: number, k: string): Box[] => [[-0.46, 0.4, -0.62, 0.09, h, 1.24, k], [0.37, 0.4, -0.62, 0.09, h, 1.24, k], [-0.4, 0.4, -0.64, 0.8, h, 0.09, k], [-0.4, 0.4, 0.55, 0.8, h, 0.09, k]];
const rimOf = (y: number): Box[] => [[-0.48, y, -0.66, 0.13, 0.07, 1.32, IRON], [0.35, y, -0.66, 0.13, 0.07, 1.32, IRON], [-0.36, y, -0.66, 0.72, 0.07, 0.13, IRON], [-0.36, y, 0.53, 0.72, 0.07, 0.13, IRON]];
const CARS: Record<Car, Box[]> = {
  lightcart: [...BASE, ...side(0.3, W2), ...rimOf(0.68), [-0.34, 0.42, 0.62, 0.68, 0.34, 0.2, IRON], [-0.15, 0.5, 0.78, 0.3, 0.3, 0.16, GOLD], [-0.1, 0.55, 0.9, 0.2, 0.2, 0.1, GLOW], [-0.3, 0.42, -0.5, 0.6, 0.16, 0.36, '#b4503e'], [-0.3, 0.42, -0.58, 0.6, 0.44, 0.1, '#b4503e'], ...[-0.47, 0.41].map((x): Box => [x, 0.48, -0.1, 0.06, 0.12, 0.44, GLOW]), [-0.13, 0.75, 0.42, 0.26, 0.1, 0.2, IRON2]],
  wagon_seat: [...BASE, ...side(0.14, W3), [-0.34, 0.42, -0.5, 0.68, 0.2, 0.34, '#3f6a72'], [-0.34, 0.6, -0.56, 0.68, 0.34, 0.1, '#3f6a72'], [-0.34, 0.42, 0.14, 0.68, 0.2, 0.34, '#3f6a72'], ...[-0.44, 0.36].flatMap((x): Box[] => [[x, 0.5, -0.6, 0.08, 1.15, 0.08, W1], [x, 0.5, 0.52, 0.08, 1.15, 0.08, W1]]), [-0.52, 1.62, -0.7, 1.04, 0.09, 1.4, '#b4503e'], [-0.4, 1.7, -0.58, 0.8, 0.07, 1.16, '#d8745a'], [-0.06, 1.44, -0.06, 0.12, 0.18, 0.12, '*#ffc25a']],
  wagon_chest: [...BASE, ...side(0.5, W1), [-0.38, 0.42, -0.54, 0.76, 0.36, 1.08, W3], ...rimOf(0.86), [-0.34, 0.76, -0.44, 0.34, 0.24, 0.4, W2], [0.02, 0.76, 0.0, 0.32, 0.3, 0.36, '#7a9a5a'], [-0.3, 0.76, 0.12, 0.28, 0.2, 0.3, '#c9a271']],
  wagon_pen: [...BASE, [-0.4, 0.41, -0.58, 0.8, 0.06, 1.16, '#d8c070'], ...[-0.45, 0.38].flatMap((x): Box[] => [...[-0.58, -0.2, 0.18, 0.5].map((z): Box => [x, 0.4, z, 0.07, 0.72, 0.08, W1]), [x, 0.64, -0.6, 0.06, 0.08, 1.2, W3], [x, 0.96, -0.6, 0.06, 0.08, 1.2, W3]]), ...[-0.62, 0.55].flatMap((z): Box[] => [[-0.42, 0.64, z, 0.84, 0.08, 0.06, W3], [-0.42, 0.96, z, 0.84, 0.08, 0.06, W3]])],
};
const isCar = (id: string): id is Car => id in CARS;

export class Rails {
  ride: { t: Train; car: number } | null = null; private v = 0; private shown = new Map<Train, { root: THREE.Group; key: string; cars: THREE.Group[] }>(); private halt = ''; private held = false; private clack = 0; private bump = 0; private mat = bodyMat();
  constructor(private g: Game, private herd: { pickUp(x: number, z: number, r: number): SaveState['herd'][number] | null; land(l: SaveState['herd']): void; show(r: SaveState["herd"][number]): THREE.Object3D | null; nearBy(x: number, z: number, r: number): string | null }, private stations: () => { id: string; x: number; z: number }[], private changed: () => void) {}
  get list(): Train[] { return ((this.g.save as SaveState).trains ??= []); }
  private at(x: number, z: number, y: number): Prop | null { const w = this.g.world; for (const q of w.chunk(Math.floor(x / CS), Math.floor(z / CS)).props) if (q.x === x && q.z === z && q.y === y && isRail(q)) return q; return null; }

  /* ---------- laying ---------- */
  /** the rail that leads on from this end, and the end of it we arrive by */
  private link(p: Prop, e: End): [Prop, number] | null { const x = p.x + DIR[e[0]][0], z = p.z + DIR[e[0]][1], y = p.y + e[1]; for (const q of [this.at(x, z, y), this.at(x, z, y - 1)]) if (q) { const i = ends(q).findIndex(f => f[0] === ((e[0] + 2) & 3) && q.y + f[1] === y); if (i >= 0) return [q, i]; } return null; }
  private shape(p: Prop, l: End[]): Prop { // l: one or two ends it has to have
    let t: PropType = 'rail', r = p.rot; if (l.length === 2 && ((l[0][0] + l[1][0]) & 1)) { t = 'rail_bend'; r = ((l[0][0] + 1) & 3) === l[1][0] ? l[0][0] : l[1][0]; } else if (l.length) { const up = l.find(e => e[1]); if (up) { t = 'rail_slope'; r = up[0]; } else r = l[0][0] & 1; } if (p.type === t && p.rot === r) return p; this.g.world.removeProp(p); return this.g.world.addProp(t, p.x, p.y, p.z, r);
  }
  /** A new rail joins its neighbours: at most two, straight ahead before corners, and up or down one step. */
  lay(x: number, y: number, z: number) {
    let p = this.at(x, z, y); if (!p) return; const open: { q: Prop; d: number; dy: number; keep: End[] }[] = [];
    for (let d = 0; d < 4; d++) for (const dy of [0, 1, -1]) { const q = this.at(x + DIR[d][0], z + DIR[d][1], y + dy); if (!q) continue; const keep = ends(q).filter(e => { const n = this.link(q, e); return n && n[0] !== p; }); if (keep.length > 1) continue; const back = (d + 2) & 3, corner = keep.length && ((keep[0][0] + back) & 1); if (keep.length && keep[0][0] === back) continue; if (corner && (dy || keep[0][1])) continue; if (dy === -1 && keep.length && keep[0][1]) continue; open.push({ q, d, dy, keep }); break; }
    let use = open.slice(0, 1); for (const a of open) for (const b of open) if (use.length < 2 && a.d + 2 === b.d && !(a.dy === 1 && b.dy === 1)) use = [a, b]; if (use.length < 2) for (const a of open) for (const b of open) if (use.length < 2 && a !== b && ((a.d + b.d) & 1) && a.dy < 1 && b.dy < 1) use = [a, b];
    p = this.shape(p, use.length ? use.map(o => [o.d, o.dy === 1 ? 1 : 0] as End) : [[Math.round(this.g.hero.yaw / (Math.PI / 2)) & 1, 0]]); for (const o of use) this.shape(o.q, [[(o.d + 2) & 3, o.dy === -1 ? 1 : 0], ...o.keep]);
    for (const t of this.list) if (!this.where(t)) this.settle(t);
  }

  /* ---------- running along ---------- */
  private where(t: Train): At | null { const p = this.at(t.x, t.z, t.y); return p ? { p, a: t.a, t: t.t } : null; }
  /** d further along (or back); null where the line ends */
  private walk(s: At, d: number): At | null { let { p, a, t } = s, left = d; for (let n = 0; n < 60; n++) { const l = long(p), to = t + left / l; if (to >= 0 && to <= 1) return { p, a, t: to }; if (to > 1) { const q = this.link(p, ends(p)[1 - a]); if (!q) return null; left -= (1 - t) * l; p = q[0]; a = q[1]; t = 0; } else { const q = this.link(p, ends(p)[a]); if (!q) return null; left += t * l; p = q[0]; a = 1 - q[1]; t = 1; } } return null; }
  private spot(s: At, out: THREE.Vector3): { yaw: number; pitch: number } {
    const e = ends(s.p), A = e[s.a], Z = e[1 - s.a], ax = DIR[A[0]][0] / 2, az = DIR[A[0]][1] / 2, bx = DIR[Z[0]][0] / 2, bz = DIR[Z[0]][1] / 2, t = s.t, X = s.p.x + 0.5, Y = s.p.y, Q = s.p.z + 0.5;
    if (s.p.type === 'rail_bend') { const q = t * Math.PI / 2, c = Math.cos(q), n = Math.sin(q), ox = ax + bx, oz = az + bz; out.set(X + ox - bx * c - ax * n, Y, Q + oz - bz * c - az * n); return { yaw: Math.atan2(bx * n - ax * c, bz * n - az * c), pitch: 0 }; }
    out.set(X + ax + (bx - ax) * t, Y + A[1] + (Z[1] - A[1]) * t, Q + az + (bz - az) * t); return { yaw: Math.atan2(bx - ax, bz - az), pitch: -Math.atan2(Z[1] - A[1], 1) };
  }
  /** Every car must stand on rails. */
  private fits(s: At, n: number) { return !n || !!this.walk(s, -GAP * n); }
  /** The line was changed under it: find the nearest rail. */
  private settle(t: Train) { let best: Prop | null = null, bd = 6; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) for (let k = -2; k <= 2; k++) { const q = this.at(t.x + i, t.z + j, t.y + k), d = Math.hypot(i, j, k); if (q && d < bd) { bd = d; best = q; } } if (best) { t.x = best.x; t.y = best.y; t.z = best.z; t.a = 0; t.t = 0.5; } }

  /* ---------- hands ---------- */
  isCar(id: string) { return isCar(id); }
  put(k: Car): boolean {
    const g = this.g, p = g.hero.pos; let best: Prop | null = null, bd = 3.4; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) for (let y = -1; y <= 1; y++) { const q = this.at(Math.floor(p.x) + i, Math.floor(p.z) + j, Math.floor(p.y + 0.05) + y); if (q) { const d = Math.hypot(q.x + 0.5 - p.x, q.z + 0.5 - p.z); if (d < bd) { bd = d; best = q; } } }
    const no = (s: string) => { g.sfx('deny', 0.6); g.say('Lumi: ' + s, 3.5); return false; }; if (!best) return no('It wants rails under it.'); const near = this.close(4.5);
    if (k === 'lightcart') { if (near) return no('One light to a train. I would only argue with myself.'); this.list.push({ x: best.x, y: best.y, z: best.z, a: 0, t: 0.5, cars: [{ k }] }); if (!g.save.flags['l:train']) { g.save.flags['l:train'] = 1; g.say('Lumi: So I sit in the lamp and THINK of going forward? I have trained for this.', 6); } }
    else { if (!near) return no('A wagon needs a light cart to follow.'); const s = this.where(near.t); if (near.t.cars.length >= 6) return no('Six is plenty. I am one small light.'); if (!s || !this.fits(s, near.t.cars.length)) { const f = s && this.ahead(near.t, near.t.cars.length); if (!f) return no('The line is too short behind it.'); } near.t.cars.push({ k, ...(k === 'wagon_chest' ? { id: 'train:' + Date.now().toString(36) } : {}) }); }
    if (!g.creative) g.take(k, 1); g.sfx('equip'); this.changed(); return true;
  }
  /** Rolls forward until the whole train fits. */
  private ahead(t: Train, n: number) { const s = this.where(t)!; for (let d = 0.25; d < 12; d += 0.25) { const q = this.walk(s, d); if (!q) return false; if (this.fits(q, n)) { this.keep(t, q); return true; } } return false; }
  private keep(t: Train, s: At) { t.x = s.p.x; t.y = s.p.y; t.z = s.p.z; t.a = s.a; t.t = s.t; }
  private tmp = new THREE.Vector3();
  private close(r: number): { t: Train; car: number } | null { const p = this.g.hero.pos; let best: { t: Train; car: number } | null = null, bd = r; for (const t of this.list) { if (Math.hypot(t.x - p.x, t.z - p.z) > 20) continue; const s = this.where(t); if (!s) continue; t.cars.forEach((_, i) => { const q = this.walk(s, -GAP * i); if (!q) return; this.spot(q, this.tmp); const d = Math.hypot(this.tmp.x - p.x, this.tmp.z - p.z) + Math.abs(this.tmp.y - p.y) * 0.5; if (d < bd) { bd = d; best = { t, car: i }; } }); } return best; }
  near(): { label: string; go: () => void } | null {
    const g = this.g, p = g.hero.pos; if (this.ride) return { label: 'Step off', go: () => this.off() }; const n = this.close(1.9); if (!n) return null; const { t, car } = n, c = t.cars[car];
    if (/^axe_/.test(g.held()?.id ?? '')) { const i = t.cars.length - 1, l = t.cars[i]; return { label: `Take apart: ${g.def(l.k).name}`, go: () => { if (l.id) { for (const q of g.save.chests[l.id] ?? []) if (q) g.drop(p.x, p.y + 1, p.z, q.id, q.n); delete g.save.chests[l.id]; } if (l.pet) this.free(l, p.x, p.y, p.z); t.cars.pop(); if (!t.cars.length) this.list.splice(this.list.indexOf(t), 1); g.drop(p.x, p.y + 1, p.z, l.k as ItemId, 1); g.sfx('break'); this.changed(); } }; }
    if (c.k === 'wagon_chest') return { label: 'Open the wagon', go: () => { g.sfx('chest', 0.5); g.ui.chest(c.id!, 'Cargo wagon'); } };
    if (c.k === 'wagon_pen') { if (c.pet) return { label: `Let ${c.pet[6]} out`, go: () => { this.free(c, p.x, p.y, p.z); g.sfx('open' as never, 0.5); this.changed(); } }; const who = this.herd.nearBy(p.x, p.z, 6); return who ? { label: `Load ${who}`, go: () => { const r = this.herd.pickUp(p.x, p.z, 6); if (r) { c.pet = r; g.sfx('equip'); this.changed(); } } } : { label: 'No tame animal near', go: () => g.say('Lumi: Bring somebody with hooves. Or feathers. Somebody tame.', 3) }; }
    return { label: c.k === 'lightcart' ? 'Drive the train' : 'Take a seat', go: () => { this.ride = n; this.v = 0; this.held = true; const h = g.hero; h.cancel(); h.swimming = h.gliding = false; h.vy = 0; h.push.set(0, 0, 0); h.seated = true; g.sfx('equip', 0.5); } };
  }
  private free(c: Train['cars'][number], x: number, y: number, z: number) { const r = c.pet!; delete c.pet; this.herd.land([[r[0], r[1], x, y, z, r[5], r[6], r[7]]]); }
  /** moved: the hero is already somewhere else */
  off(moved = false) {
    if (!this.ride) return; const h = this.g.hero, w = this.g.world, p = h.pos; this.ride = null; this.v = 0; h.seated = false; if (moved) return;
    for (const r of [1.1, 1.5, 2]) for (let i = 0; i < 8; i++) { const a = h.yaw + Math.PI / 2 + i * Math.PI / 4 * (i & 1 ? 1 : -1), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = w.floorAt(x, p.y + 1, z); if (Math.abs(y - p.y) < 1.6 && !w.get(Math.floor(x), Math.floor(y), Math.floor(z)) && !w.get(Math.floor(x), Math.floor(y + 1), Math.floor(z)) && !this.at(Math.floor(x), Math.floor(z), Math.floor(y))) { h.pos.set(x, y, z); return; } }
  }
  drive(dt: number, dx: number, dz: number) {
    const g = this.g, { t, car } = this.ride!, h = g.hero, s = this.where(t); if (!s || !t.cars[car]) { this.off(); return; } const l = Math.hypot(dx, dz), head = this.spot(s, this.tmp), fx = Math.sin(head.yaw), fz = Math.cos(head.yaw), x = this.tmp.x, z = this.tmp.z; if (l < 0.2) this.held = false;
    let push = l > 0.2 && !this.held ? (dx * fx + dz * fz) / l : 0; push = Math.abs(push) < 0.3 ? 0 : Math.sign(push); const max = 7.5 + 5 * (1 - g.dark(x, z)); this.v += push ? clamp(push * max - this.v, -5 * dt, 4 * dt) : -this.v * Math.min(1, dt * 0.7); if (Math.abs(head.pitch) > 0.1) this.v += Math.sin(head.pitch) * 2.2 * dt;
    { let st: { id: string; x: number; z: number } | null = null, bd = 15; for (const q of this.stations()) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; st = q; } } if (!st) this.halt = ''; else if (this.halt !== st.id && Math.abs(this.v) > 0.5) { const away = (st.x - x) * fx * Math.sign(this.v) + (st.z - z) * fz * Math.sign(this.v); this.v = Math.sign(this.v) * Math.min(Math.abs(this.v), 1.4 + Math.max(0, away) * 0.7); if (away <= 0.3) { this.halt = st.id; this.v = 0; this.held = true; g.sfx('lumi', 0.7); g.ui.toast('Beacon station'); } } }
    const to = this.walk(s, this.v * dt); if (to && (this.v >= 0 || this.fits(to, t.cars.length - 1))) this.keep(t, to); else { if (Math.abs(this.v) > 2.5) { g.sfx('land', 0.6); g.shake(0.1); } this.v = 0; }
    const me = this.walk(this.where(t)!, -GAP * car); if (me) { const a = this.spot(me, this.tmp); h.pos.set(this.tmp.x - Math.sin(a.yaw) * 0.18, this.tmp.y + 0.45, this.tmp.z - Math.cos(a.yaw) * 0.18); h.yaw = a.yaw; } h.seated = true; h.speed = 0; h.vy = 0; h.grounded = true; h.swimming = false; this.bump = Math.sin(g.t * 24) * 0.01 * Math.min(1, Math.abs(this.v) / 6);
    if ((this.clack -= dt * Math.abs(this.v)) < 0) { this.clack = 3; g.sfx('mine', 0.07); } if (Math.abs(this.v) > 3 && Math.random() < dt * 22) g.bits.spark(x + (Math.random() - 0.5) * 0.7, this.tmp.y + 0.2, z + (Math.random() - 0.5) * 0.7, -fx, 0.8, -fz, Math.random() < 0.5 ? '#8ff0e0' : '#fff6e0', 0.5, 0.07);
  }
  update() {
    const g = this.g, p = g.hero.pos; for (const t of this.list) {
      const far = Math.hypot(t.x - p.x, t.z - p.z) > 70, key = t.cars.map(c => c.k + (c.pet?.[6] ?? '')).join(); let m = this.shown.get(t); if (m && (far || m.key !== key)) { g.scene.remove(m.root); this.shown.delete(t); m = undefined; } if (far) continue; const s = this.where(t); if (!s) continue;
      if (!m) { m = { root: new THREE.Group(), key, cars: [] }; for (const c of t.cars) { const q = new THREE.Group(), b = new THREE.Mesh(boxGeo(CARS[c.k]), this.mat); b.castShadow = b.receiveShadow = true; q.add(b); if (c.pet) { const o = this.herd.show(c.pet); if (o) { o.position.y = 0.46; q.add(o); } } m.root.add(q); m.cars.push(q); } g.scene.add(m.root); this.shown.set(t, m); }
      m.cars.forEach((o, i) => { const q = this.walk(s, -GAP * i); o.visible = !!q; if (!q) return; const a = this.spot(q, o.position); o.position.y += 0.06 + (this.ride?.t === t ? this.bump * (i & 1 ? -1 : 1) : 0); o.rotation.set(a.pitch, a.yaw, 0, 'YXZ'); });
    }
    for (const [t, m] of this.shown) if (!this.list.includes(t)) { g.scene.remove(m.root); this.shown.delete(t); }
  }
  /** Lumi sits in the lamp of the cart she pulls. */
  lamp(out: THREE.Vector3) { if (!this.ride) return false; const s = this.where(this.ride.t); if (!s) return false; const a = this.spot(s, out); out.x += Math.sin(a.yaw) * 1.1; out.z += Math.cos(a.yaw) * 1.1; out.y += 1.15; return true; }
}
