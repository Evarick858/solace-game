// What the creatures of the Dark know. They have to see or hear somebody first, they remember where that was, they walk round walls instead of into them, and they give up.
import { B, H, SEA, CS, SOLID_PROP, type World } from './world';
import type { Enemies, Foe } from './enemies';

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** one creature's idea of where the hero is */
export class Ken {
  /** in plain view at the last look */ see = false; /** seconds since it last knew */ old = 99; x = 0; y = 0; z = 0; next = rnd(0.3); /** does not care for so many seconds */ bored = 0;
  /** the way there: middles of blocks, and which one comes next */ path: number[][] | null = null; at = 0; /** the path ends where it should */ whole = false; plan = 0; straight = true; gx = 0; gz = 0; rub = 0; last = 0; /** seconds without any way to go */ stuck = 0;
  /** searching: seconds of walking, seconds of looking round */ hunt = 0; look = 0; asked = false;
}
/** they fight from afar, so a pit or a wall of fence does not bore them */ const SHOOTS = new Set(['skeleton', 'wisp', 'frostling', 'seer', 'bat', 'shade']);
/** between two moves: here a creature may change its mind */ const IDLE = new Set(['hunt', 'guard', 'sleep']);
const NODES = 340, SPAN = 24;

export class Senses {
  /** how far the hero can be heard right now */ noise = 0; private gap = 0; private solids = new Map<number, { n: number; t: number; at: Map<number, number[]> }>();
  constructor(private E: Enemies) {}
  private get w(): World { return this.E.g.world; }

  /** once a frame */
  tick(dt: number) {
    this.gap -= dt; const h = this.E.g.hero, n = h.swing < 1 ? 9 : h.rolling > 0 ? 6 : h.riding > 0.05 && h.speed > 0.5 ? 7 : h.speed > 0.5 ? (h.sprinting ? 8 : 3.6) : 0; this.noise = Math.max(n, this.noise - dt * 12); if (this.solids.size > 60) this.solids.clear(); const q = Math.floor(this.E.g.t * 4); if (q !== this.seen) { this.seen = q; this.near.clear(); }
  }
  /** somebody told it, or it was hit: it knows where to look */
  tell(f: Foe, x = this.E.g.hero.pos.x, y = this.E.g.hero.pos.y, z = this.E.g.hero.pos.z) { const k = f.ken; if (k.see) return; k.x = x; k.y = y; k.z = z; k.old = Math.min(k.old, 1); k.hunt = k.look = k.bored = k.stuck = 0; k.path = null; k.plan = 0; k.asked = true; f.awake = true; }

  /** Is there nothing but air (or glass) between its eyes and her? */
  clear(f: Foe): boolean {
    const w = this.w, h = this.E.g.hero.pos, p = f.pos, y0 = p.y + Math.max(0.5, Math.min(f.h, 2.2) * 0.85); for (const up of [1.15, 0.35]) { const X = h.x - p.x, Y = h.y + up - y0, Z = h.z - p.z, n = Math.ceil(Math.hypot(X, Y, Z) / 0.3); let ok = true; for (let i = 1; i < n && ok; i++) { const k = i / n, b = w.get(Math.floor(p.x + X * k), Math.floor(y0 + Y * k), Math.floor(p.z + Z * k)); if (b && b !== B.glass && b !== B.stained_glass) ok = false; } if (ok) return true; } return false;
  }
  /** One look and one listen, a few times a second. Returns true in the moment it finds out. `far`: how far this kind notices in this light and weather. */
  feel(f: Foe, dt: number, d: number, far: number): boolean {
    const k = f.ken, h = this.E.g.hero, p = h.pos, dy = Math.abs(p.y - f.pos.y); k.old += dt; k.bored = Math.max(0, k.bored - dt);
    if ((k.next -= dt) <= 0) {
      k.next = f.id === 'undead' ? rnd(0.55, 0.4) : rnd(0.24, 0.16); const was = k.see; k.see = false;
      if (this.E.g.hp > 0 && d < 21 && dy < 9 && k.bored <= 0) {
        const ears = this.noise * (f.id === 'undead' ? 1.4 : 1), open = d < Math.max(far, f.awake ? 20 : ears) && this.clear(f);
        if (open) { const front = Math.cos(wrap(Math.atan2(p.x - f.pos.x, p.z - f.pos.z) - f.yaw)) > 0.15; k.see = f.awake ? d < 20 : dy < 6 && ((d < far && (front || f.id === 'mimic')) || (d < ears && f.id !== 'mimic')); }
        else if (this.noise >= 6 && d < ears * 0.5 && dy < 2.6 && f.id !== 'mimic' && (!f.awake || k.old > 1.5)) { const q = rnd(1.5, -1.5); if (!f.awake) this.ask(f); this.tell(f, p.x + q, p.y, p.z + rnd(1.5, -1.5)); } // through a wall: only something loud, and only roughly where
      }
      if (k.see && !was && !f.awake) { k.old = 0; k.x = p.x; k.y = p.y; k.z = p.z; for (const o of this.E.foes) if (o !== f && !o.awake && !o.dying && !o.asleep && o.id !== 'undead' && o.ken.bored <= 0 && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 6 && Math.abs(o.pos.y - f.pos.y) < 2.5) this.tell(o); f.awake = true; k.asked = false; k.stuck = 0; return true; }
    }
    if (k.see) { k.old = 0; k.hunt = k.look = 0; k.asked = false; } if (k.see || k.old < 0.7) { k.x = p.x; k.y = p.y; k.z = p.z; } // round the corner it still knows which way she went
    return false;
  }
  private ask(f: Foe) { if (f.id === 'undead') return; this.E.fx.word('?', f.pos.x, f.visY + f.h + 0.4, f.pos.z, '#cdd6e2', 1.2); }
  /** may its mind go on fighting? A move that has begun is always finished. */
  fights(f: Foe): boolean { const k = f.ken; if (k.see || k.old < 0.3) return true; if (IDLE.has(f.state)) return false; if (f.state === 'under' && f.st > 2.5) { f.drop(); f.hidden = false; f.n = 0; f.go('hunt'); return false; } return true; }
  /** It has lost her: to the last place, a look round, and then home again. */
  search(f: Foe, dt: number) {
    const k = f.ken, E = this.E; f.wait = Math.max(f.wait - dt, 0.25); if (f.state === 'sleep') f.go('hunt'); if (!k.asked && k.old > 1.1) { k.asked = true; this.ask(f); }
    if (k.look <= 0) { k.hunt += dt; const d = Math.hypot(k.x - f.pos.x, k.z - f.pos.z), yaw = this.way(f, k.x, k.y, k.z); if (d < 1.1 || yaw === null || k.hunt > 14) { k.look = 2.6; f.aim = f.yaw; } else { this.stroll(f, yaw, f.speed * (f.id === 'undead' ? 0.9 : 0.8), dt); return; } }
    k.look -= dt; this.stroll(f, f.aim + Math.sin(k.look * 2.4) * 1.3, 0, dt); if (k.look > 0) return;
    if (f.called && k.whole && E.g.hp > 0 && Math.hypot(E.g.hero.pos.x - f.pos.x, E.g.hero.pos.z - f.pos.z) < 18 && Math.abs(E.g.hero.pos.y - f.pos.y) < 5) { this.tell(f); return; } // it was sent for her, and there is a way
    this.leave(f, 0);
  }
  /** never mind */ leave(f: Foe, bored: number) { const k = f.ken, p = this.E.g.hero.pos; f.drop(); f.n = 0; f.hidden = false; f.go('hunt'); f.awake = false; k.see = false; k.old = 99; k.bored = bored; k.hunt = k.look = k.stuck = 0; k.path = null; k.asked = false; f.wait = rnd(4, 2.5); f.aim = Math.atan2(f.pos.x - p.x, f.pos.z - p.z) + rnd(1, -1); f.tx = f.id === 'undead' ? 0.7 : 0.5; }
  private stroll(f: Foe, yaw: number, speed: number, dt: number) { this.E.amble(f, yaw, speed, dt); }

  /** Which way to walk to get there; null when there is none. Cheap: the thinking is done now and then, one creature at a time. */
  way(f: Foe, x: number, y: number, z: number): number | null {
    const k = f.ken, p = f.pos, a = Math.atan2(x - p.x, z - p.z), t = this.E.g.t, dt = Math.min(0.5, t - k.last); k.last = t; k.plan -= dt; k.rub = f.bumped ? k.rub + dt : Math.max(0, k.rub - dt / 2);
    if ((k.plan <= 0 || (k.path && Math.hypot(k.gx - x, k.gz - z) > 2.5 && k.plan < 0.5)) && this.gap <= 0) {
      k.straight = k.rub < 0.3 && this.line(f, x, y, z); k.gx = x; k.gz = z; k.plan = f.id === 'undead' ? rnd(1.3, 0.9) : rnd(0.8, 0.5);
      if (k.straight) { k.path = null; k.whole = true; } else { const t0 = performance.now(); k.rub = 0; this.find(f, x, y, z); this.gap = Math.max(0.034, (performance.now() - t0) * 0.015); /* a slow phone thinks less often */ k.plan += k.whole ? 0.5 : 1.6; /* no way through is not news every second */ }
    }
    if (k.straight) return a; if (!k.path) return null;
    while (k.at < k.path.length) { const q = k.path[k.at], e = Math.hypot(q[0] - p.x, q[2] - p.z); if (e < 0.42 || (k.at + 1 < k.path.length && Math.hypot(k.path[k.at + 1][0] - p.x, k.path[k.at + 1][2] - p.z) < 1)) { k.at++; continue; } return Math.atan2(q[0] - p.x, q[2] - p.z); }
    return k.whole ? a : null;
  }

  /* ---------- the ground ---------- */
  /** the lands around, at hand for quick asking; forgotten a few times a second */ private near = new Map<number, Uint8Array | Uint16Array>(); private seen = -1;
  private block(x: number, y: number, z: number): number {
    if (y < 0) return B.bedrock; if (y >= H) return 0; const i = Math.floor(x / CS), j = Math.floor(z / CS), k = (i + 50000) * 100003 + j; let b = this.near.get(k); if (!b) this.near.set(k, b = this.w.chunk(i, j).blocks as Uint8Array); return b[(y * CS + (z - j * CS)) * CS + (x - i * CS)];
  }
  private key(x: number, z: number) { return (x & 1023) * 1024 + (z & 1023); }
  /** something like a trunk or a rock in this square, at this height */
  private prop(X: number, Z: number, y: number): boolean {
    const i = Math.floor(X / CS), j = Math.floor(Z / CS), id = (i + 50000) * 100003 + j; let c = this.solids.get(id);
    if (!c || c.t !== this.seen) { const l = this.w.chunk(i, j).props; if (c && c.n === l.length) c.t = this.seen; else { c = { n: l.length, t: this.seen, at: new Map() }; for (const q of l) if ((SOLID_PROP[q.type] ?? 0) > 0.18) { const k = this.key(q.x, q.z), o = c.at.get(k); if (o) o.push(q.y); else c.at.set(k, [q.y]); } this.solids.set(id, c); } } const o = c.at.get(this.key(X, Z)); return !!o && o.some(q => Math.abs(q - y) < 1.2);
  }
  /** Where its feet would be after one step from height y into this square; -1 when it cannot go there. */
  private step(X: number, y: number, Z: number, tall: number, wide: boolean, crush: boolean): number {
    const w = this.w; let Y = y; if (this.block(X, y, Z)) Y = y + 1; else while (Y > y - 3 && Y > 0 && !this.block(X, Y - 1, Z)) Y--; if (Y < 1 || !this.block(X, Y - 1, Z) || (Y < SEA && w.isWater(X, Z))) return -1;
    for (let i = Y; i < Math.max(Y, y) + tall; i++) if (this.block(X, i, Z)) return -1; if (!crush && this.prop(X, Z, Y)) return -1;
    if (wide) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && this.block(X + a, Y + 1, Z + b)) return -1; return Y;
  }
  private body(f: Foe): [number, boolean] { return [Math.floor(Math.min(f.h, 2.6) - 0.1) + 1, Math.min(f.r, 0.9) > 0.5]; }
  /** can it simply walk there? */
  private line(f: Foe, x: number, y: number, z: number): boolean {
    const p = f.pos, d = Math.hypot(x - p.x, z - p.z), n = Math.ceil(d / 0.4), [tall, wide] = this.body(f); let Y = Math.floor(p.y + 0.05), X = Math.floor(p.x), Z = Math.floor(p.z); if (d < 1.2) return Math.abs(p.y - y) < 2;
    for (let i = 1; i <= n; i++) { const a = Math.floor(p.x + (x - p.x) * i / n), b = Math.floor(p.z + (z - p.z) * i / n); if (a === X && b === Z) continue; if (i > n - 2 && Math.hypot(x - a - 0.5, z - b - 0.5) < 0.8) break; const q = this.step(a, Y, b, tall, wide && i > 2, f.crush); if (q < 0) return false; X = a; Z = b; Y = q; } return Math.abs(Y - y) < 2.2;
  }
  /** A* over the squares around it. Leaves the best it found in `ken`. */
  private find(f: Foe, x: number, y: number, z: number) {
    const k = f.ken, w = this.w, [tall, wide] = this.body(f), X0 = Math.floor(f.pos.x), Z0 = Math.floor(f.pos.z), Y0 = Math.floor(f.pos.y + 0.05), X1 = Math.floor(x), Z1 = Math.floor(z), Y1 = w.floorAt(x, Math.min(H, y + 0.5), z), far = (a: number, b: number, c: number) => { const i = Math.abs(a - X1), j = Math.abs(b - Z1); return Math.max(i, j) + 0.41 * Math.min(i, j) + Math.max(0, Math.abs(c - Y1) - 1) * 0.6; };
    interface N { X: number; Y: number; Z: number; g: number; f: number; up: N | null; shut: boolean } const all = new Map<number, N>(), heap: N[] = [], id = (a: number, b: number, c: number) => ((a - X0 + 32) * 64 + (c - Z0 + 32)) * 256 + b;
    const push = (n: N) => { let i = heap.push(n) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q].f <= n.f) break; heap[i] = heap[q]; i = q; } heap[i] = n; }, pop = () => { const top = heap[0], n = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
    const s: N = { X: X0, Y: Y0, Z: Z0, g: 0, f: far(X0, Z0, Y0), up: null, shut: false }; all.set(id(X0, Y0, Z0), s); push(s); let best = s, bd = s.f, got: N | null = null, seen = 0;
    while (heap.length && seen < NODES) {
      const n = pop(); if (n.shut) continue; n.shut = true; seen++; const d = far(n.X, n.Z, n.Y); if (d < bd) { bd = d; best = n; } if (Math.abs(n.X - X1) <= 1 && Math.abs(n.Z - Z1) <= 1 && Math.abs(n.Y - Y1) <= 1 && (n.X === X1 || n.Z === Z1)) { got = n; break; }
      for (let q = 0; q < 8; q++) { const i = DX[q], j = DZ[q], a = n.X + i, c = n.Z + j; if (Math.abs(a - X0) > SPAN || Math.abs(c - Z0) > SPAN) continue; if (i && j) { let no = false; for (let t = 0; t < tall && !no; t++) no = !!(this.block(n.X + i, n.Y + t, n.Z) || this.block(n.X, n.Y + t, n.Z + j)); if (no) continue; }
        const b = this.step(a, n.Y, c, tall, wide, f.crush); if (b < 0 || (i && j && b > n.Y)) continue; const g = n.g + (i && j ? 1.41 : 1) + (b > n.Y ? 0.4 : 0), e = id(a, b, c), o = all.get(e); if (o && o.g <= g) continue; if (o) o.shut = true; const m: N = { X: a, Y: b, Z: c, g, f: g + far(a, c, b), up: n, shut: false }; all.set(e, m); push(m); }
    }
    const end = got ?? (bd < s.f - 1.5 ? best : null); k.whole = !!got; k.at = 0; if (!end) { k.path = null; return; } const l: number[][] = []; for (let n: N | null = end; n && n.up; n = n.up) l.push([n.X + 0.5, n.Y, n.Z + 0.5]); k.path = l.reverse();
  }

  /** For a creature that sees her and wants to come closer: round the wall, over the bridge. null: no way at all, and after a while it stops trying. */
  toward(f: Foe, dt: number): number | null { const p = this.E.g.hero.pos, k = f.ken, q = this.way(f, p.x, p.y, p.z); if (q === null) { k.stuck += dt; if (k.stuck > 5 && !SHOOTS.has(f.id)) this.leave(f, 6); } else k.stuck = Math.max(0, k.stuck - dt); return q; }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
