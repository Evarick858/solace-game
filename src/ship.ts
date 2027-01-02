// The houseboat. At anchor it is ordinary blocks and furniture standing in the sea, so everything a house can do works on it.
// Raising the anchor lifts all of it (blocks, props, chests, crops, animals) out of the world into `cargo`, drawn as one moving thing; dropping it puts all of it back.
import * as THREE from 'three';
import type { Game, SaveState } from './api';
import { meshChunk, meshProps } from './mesh';
import { B, CS, H, SEA, WATER_Y, clamp, type Chunk, type Prop, type PropType, type World } from './world';

export interface Cargo { cells: [number, number, number, number][]; props: [string, number, number, number, number][]; chests: [number, number, number, SaveState['chests'][string]][]; flags: [string, number, number, number, number][]; sprouts: [number, number, number, number][]; crops: SaveState['crops']; herd: SaveState['herd'] }
export interface ShipSave { x: number; z: number; yaw: number; /** 0..2: how wide the deck is */ size: number; cargo: Cargo | null }
/** half the width and half the length of the deck */
const SIZES = [[3, 6], [4, 8], [5, 10]] as const, LOW = SEA - 1, TOP = SEA + 1, MID = 24, FOAM = ['#ffffff', '#cdeef2', '#8fcbdb'];
const COST = [{ plank: 40, elder_wood: 8, fiber: 12 }, { plank: 80, elder_wood: 16, iron: 8 }] as const;
const turn = (u: number, v: number, k: number): [number, number] => { for (k &= 3; k > 0; k--) [u, v] = [v, -u]; return [u, v]; };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Is this cell part of the hull? The bow (v > 0) narrows to a point. */
const hull = (u: number, v: number, s: number) => { const [W, L] = SIZES[s], from = L - W - 1; return Math.abs(v) <= L && Math.abs(u) <= (v > from ? Math.max(0, W - Math.floor((v - from) * 0.9)) : W); };
const rim = (u: number, v: number, s: number) => hull(u, v, s) && !(hull(u + 1, v, s) && hull(u - 1, v, s) && hull(u, v + 1, s) && hull(u, v - 1, s));
/** out of the sway channel: the sea wind should not bend a deck */
const still = (g: THREE.BufferGeometry) => { const a = g.getAttribute('sway'); if (a) (a.array as Float32Array).fill(0); return g; };

export class Ship {
  aboard = false; private v = 0; private root: THREE.Group | null = null; private heel = 0; private wake = 0; private knock = 0;
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  constructor(private g: Game, private herd: { stow(f: (x: number, y: number, z: number) => boolean): SaveState['herd']; land(l: SaveState['herd']): void }, private changed: () => void) {}
  get s(): ShipSave | null { return (this.g.save as SaveState).ship ?? null; }
  private set s(v: ShipSave | null) { (this.g.save as SaveState).ship = v ?? undefined; }
  private get k() { return ((Math.round((this.s?.yaw ?? 0) / (Math.PI / 2)) % 4) + 4) % 4; }
  /** the wheel, seen from the middle of the ship */
  private wheel(): [number, number] { return [0, -SIZES[this.s!.size][1] + 2]; }
  private cell(u: number, v: number): [number, number] { const s = this.s!, [a, b] = turn(u, v, this.k); return [Math.floor(s.x) + a, Math.floor(s.z) + b]; }
  private local(x: number, z: number): [number, number] { const s = this.s!; return turn(x - Math.floor(s.x), z - Math.floor(s.z), 4 - this.k); }
  private inside(x: number, y: number, z: number) { const [W, L] = SIZES[this.s!.size], [u, v] = this.local(Math.floor(x), Math.floor(z)); return Math.abs(u) <= W && Math.abs(v) <= L && y >= LOW - 0.5; }

  /* ---------- building ---------- */
  /** Open water for a ship lying this way? */
  private clear(x: number, z: number, k: number, size: number): boolean {
    const w = this.g.world, [W, L] = SIZES[size]; for (let v = -L - 1; v <= L + 1; v++) for (let u = -W - 1; u <= W + 1; u++) { const [a, b] = turn(u, v, k), X = x + a, Z = z + b; if (!w.isWater(X, Z) || w.get(X, SEA - 2, Z)) return false; for (let y = LOW; y < (Math.abs(u) > W || Math.abs(v) > L ? SEA + 2 : H); y++) if (w.get(X, y, Z)) return false; } return true;
  }
  launch(): boolean {
    const g = this.g, h = g.hero, p = h.pos; if (this.s) { g.sfx('deny'); g.say('Lumi: We have a ship. She would be hurt.', 3); return false; }
    if (Math.abs(p.y - WATER_Y) < 5) for (let d = 5; d < 17; d++) for (const t of [0, 0.4, -0.4, 0.8, -0.8]) for (const q of [0, 1]) { const a = h.yaw + t, x = Math.floor(p.x + Math.sin(a) * d), z = Math.floor(p.z + Math.cos(a) * d), k = ((Math.round(h.yaw / (Math.PI / 2)) + q) % 4 + 4) % 4; if (!this.clear(x, z, k, 0)) continue;
      this.s = { x: x + 0.5, z: z + 0.5, yaw: k * Math.PI / 2, size: 0, cargo: null }; this.frame(-1); if (!g.creative) g.take('houseboat', 1); g.sfx('splash'); g.sfx('quest', 0.6); g.bits.burst(x, WATER_Y + 0.3, z, FOAM, 50, 6); g.shake(0.2); this.changed(); g.say('Lumi: She is ours? The whole floor of her? I am putting my corner HERE.', 6); return true; }
    g.sfx('deny', 0.6); g.say('Lumi: She needs deep, open water. About as big as a barn.', 3.5); return false;
  }
  /** Lays the deck of this size over what was there; `old` is the size before, whose railing comes off. */
  private frame(old: number) {
    const w = this.g.world, s = this.s!, [W, L] = SIZES[s.size]; for (let v = -L; v <= L; v++) for (let u = -W; u <= W; u++) {
      const [x, z] = this.cell(u, v); for (const q of this.propsAt(x, z)) if (!w.addedProps.some(a => a[1] === q.x && a[2] === q.y && a[3] === q.z) || (old >= 0 && rim(u, v, old) && q.type === 'fence' && q.y === TOP)) w.removeProp(q); if (!hull(u, v, s.size)) continue;
      const edge = rim(u, v, s.size); if (!w.get(x, LOW, z)) w.set(x, LOW, z, edge ? B.timber : B.plank); if (!w.get(x, SEA, z)) w.set(x, SEA, z, edge ? B.timber : B.plank); if (edge && Math.abs(v) > 1 && !w.get(x, TOP, z) && !this.propsAt(x, z).length) w.addProp('fence', x, TOP, z, 0); // a gap in the middle of each side, to step ashore
    }
    const put = (t: PropType, u: number, v: number) => { for (let b = -L; b <= L; b++) for (let a = -W; a <= W; a++) { const [x, z] = this.cell(a, b); for (const q of this.propsAt(x, z)) if (q.type === t) w.removeProp(q); } const [x, z] = this.cell(u, v); if (w.get(x, TOP, z)) w.set(x, TOP, z, 0); w.addProp(t, x, TOP, z, this.k); }; put('helm', ...this.wheel()); put('mainmast', 0, 2);
  }
  private propsAt(x: number, z: number): Prop[] { return this.g.world.chunk(Math.floor(x / CS), Math.floor(z / CS)).props.filter(q => q.x === x && q.z === z && q.y >= LOW); }

  /* ---------- lifting and setting down ---------- */
  private lift() {
    const g = this.g, w = g.world, s = this.s!, [W, L] = SIZES[s.size], k = this.k, c: Cargo = { cells: [], props: [], chests: [], flags: [], sprouts: [], crops: [], herd: [] }, at = (x: number, y: number, z: number) => this.inside(x, y, z), sv = g.save as SaveState;
    c.herd = this.herd.stow(at).map(r => { const u = r[2] - s.x, v = r[4] - s.z, [a, b] = turn(u, v, 4 - k); return [r[0], r[1], a, r[3], b, r[5], r[6], r[7]]; });
    for (const id of Object.keys(sv.chests)) { const q = id.split(',').map(Number); if (q.length !== 3 || q.some(n => !Number.isFinite(n)) || !at(q[0], q[1], q[2])) continue; const [a, b] = this.local(q[0], q[2]); c.chests.push([a, q[1], b, sv.chests[id]]); delete sv.chests[id]; }
    for (const id of Object.keys(sv.flags)) { const m = /^(\w+):(-?\d+),(-?\d+),(-?\d+)$/.exec(id); if (!m || !at(+m[2], +m[3], +m[4])) continue; const [a, b] = this.local(+m[2], +m[4]); c.flags.push([m[1], a, +m[3], b, sv.flags[id]]); delete sv.flags[id]; }
    for (const id of Object.keys(sv.sprouts ?? {})) { const q = id.split(',').map(Number); if (!at(q[0], q[1], q[2])) continue; const [a, b] = this.local(q[0], q[2]); c.sprouts.push([a, q[1], b, sv.sprouts![id]]); delete sv.sprouts![id]; }
    sv.crops = sv.crops.filter(r => { if (!at(r[1], r[2], r[3])) return true; const [a, b] = this.local(r[1], r[3]), n = [...r] as typeof r; n[1] = a; n[3] = b; c.crops.push(n); return false; });
    for (let v = -L; v <= L; v++) for (let u = -W; u <= W; u++) { const [x, z] = this.cell(u, v); for (const q of this.propsAt(x, z)) { c.props.push([q.type, u, q.y, v, (q.rot - k + 4) & 3]); w.removeProp(q); } for (let y = LOW; y < H; y++) { const id = w.get(x, y, z); if (id) c.cells.push([u, y, v, id]); } }
    for (const [u, y, v] of c.cells) { const [x, z] = this.cell(u, v); w.lift(x, y, z); } s.cargo = c;
  }
  /** Puts everything back where the ship lies now. Her heading must be a quarter turn. */
  private land() {
    const g = this.g, w = g.world, s = this.s!, c = s.cargo!, k = this.k, sv = g.save as SaveState; s.cargo = null; const [W, L] = SIZES[s.size]; for (let v = -L; v <= L; v++) for (let u = -W; u <= W; u++) for (const q of this.propsAt(...this.cell(u, v))) w.removeProp(q); // lilies and such
    const key = (u: number, y: number, v: number) => { const [x, z] = this.cell(u, v); return `${x},${y},${z}`; };
    for (const [u, y, v, id] of c.cells) { const [x, z] = this.cell(u, v); w.set(x, y, z, id); } for (const [u, y, v, l] of c.chests) sv.chests[key(u, y, v)] = l; for (const [n, u, y, v, q] of c.flags) sv.flags[`${n}:${key(u, y, v)}`] = q; for (const [u, y, v, t] of c.sprouts) (sv.sprouts ??= {})[key(u, y, v)] = t;
    for (const r of c.crops) { const n = [...r] as typeof r, [x, z] = this.cell(r[1], r[3]); n[1] = x; n[3] = z; sv.crops.push(n); } for (const [t, u, y, v, r] of c.props) { const [x, z] = this.cell(u, v); w.addProp(t as PropType, x, y, z, (r + k) & 3); }
    this.herd.land(c.herd.map(r => { const [a, b] = turn(r[2], r[4], k); return [r[0], r[1], s.x + a, r[3], s.z + b, r[5], r[6], r[7]]; })); this.hide(); this.changed();
  }
  private hide() { if (!this.root) return; this.g.scene.remove(this.root); this.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.root = null; }
  /** The cargo as meshes, built with the same code as the land, in a small world of its own. */
  private draw() {
    const c = this.s!.cargo!, chunks = new Map<string, Chunk>(), get = (x: number, z: number) => { const k = x + ',' + z; let q = chunks.get(k); if (!q) { q = { cx: x, cz: z, blocks: new Uint8Array(CS * CS * H), ground: new Uint8Array(CS * CS), props: [], dirty: false, propsDirty: false } as Chunk; chunks.set(k, q); } return q; };
    const own = Object.create(this.g.world) as World; own.chunk = get; const mine = new Set<string>(); for (const [u, y, v, id] of c.cells) { const x = u + MID, z = v + MID, q = get(Math.floor(x / CS), Math.floor(z / CS)); q.blocks[(y * CS + (z & 15)) * CS + (x & 15)] = id; mine.add(q.cx + ',' + q.cz); }
    const props = c.props.map(([t, u, y, v, r]) => ({ type: t as PropType, x: u + MID, y, z: v + MID, rot: r, tint: ((u * 7 + v * 13 + 400) % 17) / 17, hp: 1, shake: 0 }) as Prop), box = new THREE.Group(); box.position.set(-MID - 0.5, 0, -MID - 0.5);
    const add = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(still(g), this.mat); m.castShadow = m.receiveShadow = true; box.add(m); }; for (const k of mine) add(meshChunk(own, chunks.get(k)!)); if (props.length) add(meshProps(props)); this.root = new THREE.Group(); this.root.add(box); this.g.scene.add(this.root);
  }

  /* ---------- what the hero can do ---------- */
  near(): { label: string; go: () => void } | null {
    const s = this.s, p = this.g.hero.pos; if (!s) return null; if (this.aboard) return { label: 'Drop anchor', go: () => this.anchor() };
    const [u, v] = this.wheel(), [a, b] = s.cargo ? [s.x + Math.sin(s.yaw) * v, s.z + Math.cos(s.yaw) * v] : this.cell(u, v).map(n => n + 0.5), d = Math.hypot(a - p.x, b - p.z);
    if (s.cargo) return Math.hypot(s.x - p.x, s.z - p.z) < SIZES[s.size][1] + 3 ? { label: 'Take the wheel', go: () => this.take() } : null;
    if (d < 1.9 && Math.abs(p.y - TOP) < 1.2) return { label: 'Take the wheel', go: () => void this.ask() };
    if (p.y < TOP - 0.5) { const [W, L] = SIZES[s.size], [x, z] = turn(p.x - s.x, p.z - s.z, 4 - this.k); if (Math.abs(x) < W + 2.2 && Math.abs(z) < L + 2.2 && this.g.hero.swimming) return { label: 'Climb aboard', go: () => this.climb(x, z) }; } return null;
  }
  private climb(u: number, v: number) { const w = this.g.world, [W, L] = SIZES[this.s!.size]; let best: [number, number] | null = null, bd = 1e9; for (let b = -L; b <= L; b++) for (let a = -W; a <= W; a++) { if (!hull(a, b, this.s!.size)) continue; const [x, z] = this.cell(a, b), d = Math.hypot(a - u, b - v); if (d < bd && w.get(x, SEA, z) && !w.get(x, TOP, z) && !w.get(x, TOP + 1, z) && !this.propsAt(x, z).length) { bd = d; best = [x, z]; } } if (best) { this.g.hero.pos.set(best[0] + 0.5, TOP, best[1] + 0.5); this.g.hero.vy = 0; this.g.sfx('splash', 0.4); } }
  private async ask() {
    const g = this.g, s = this.s!, cost = COST[s.size] as Partial<Record<'plank' | 'elder_wood' | 'fiber' | 'iron', number>> | undefined, list = cost ? Object.entries(cost).map(([k, n]) => `${n} ${g.def(k as 'plank').name.toLowerCase()}`).join(', ') : '';
    const c = await g.ui.talk([{ who: 'Lumi', portrait: 'lumi', text: cost ? `Where to? Or we could make the deck wider. That takes ${list}.` : 'Where to? I have a list. It is mostly "over there".', choices: ['Raise the anchor', ...(cost ? ['Widen the deck'] : []), 'Stay here'] }]);
    if (c === 0) { this.lift(); this.take(); g.sfx('equip'); if (!g.save.flags['l:ship']) { g.save.flags['l:ship'] = 1; g.say('Lumi: Everything is coming with us. The beds, the soup, everything. F drops the anchor when you find a place.', 7); } }
    else if (c === 1 && cost) { const l = Object.entries(cost) as ['plank', number][]; if (!g.creative && l.some(([k, n]) => g.count(k) < n)) { g.sfx('deny'); g.say('Lumi: Not enough yet. ' + list + '.', 4); return; } if (!this.roomy(s.size + 1)) { g.sfx('deny'); g.say('Lumi: No room here. Out in the open, then.', 3.5); return; } if (!g.creative) for (const [k, n] of l) g.take(k, n); const old = s.size; s.size++; this.frame(old); g.sfx('quest'); g.shake(0.15); const [u, v] = this.wheel(), [x, z] = this.cell(u, v - 1); g.hero.pos.set(x + 0.5, TOP, z + 0.5); this.changed(); g.say('Lumi: So much floor! Where do we put it all? ...We need a rug.', 5); }
  }
  /** Is there water all round for a wider deck? */
  private roomy(n: number) { const w = this.g.world, [W, L] = SIZES[n]; for (let v = -L; v <= L; v++) for (let u = -W; u <= W; u++) if (!hull(u, v, this.s!.size)) { const [x, z] = this.cell(u, v); if (!w.isWater(x, z) || w.get(x, SEA - 2, z) || w.get(x, LOW, z) || w.get(x, SEA, z)) return false; } return true; }
  private take() { const h = this.g.hero; this.aboard = true; this.v = 0; h.cancel(); h.swimming = h.gliding = false; h.grounded = true; h.vy = 0; h.push.set(0, 0, 0); h.yaw = this.s!.yaw; this.seat(); this.changed(); }
  /** Looks for the nearest way to lie straight on open water, and puts the ship back into the world. */
  anchor(quiet = false): boolean {
    const g = this.g, s = this.s; if (!s?.cargo) { this.aboard = false; return true; } const k0 = this.k, X = Math.floor(s.x), Z = Math.floor(s.z); let best: [number, number, number] | null = null, bd = 1e9; for (const q of [0, 1, 3]) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j) + q * 3; if (d < bd && this.clear(X + i, Z + j, (k0 + q) & 3, s.size)) { bd = d; best = [X + i, Z + j, (k0 + q) & 3]; } }
    if (!best) { if (!quiet) { g.sfx('deny'); g.say('Lumi: Too tight here. A bit more water around us, please.', 3.5); } return false; } s.x = best[0] + 0.5; s.z = best[1] + 0.5; s.yaw = best[2] * Math.PI / 2; this.land(); if (this.aboard) { const [u, v] = this.wheel(), [x, z] = this.cell(u, v - 1); g.hero.pos.set(x + 0.5, TOP, z + 0.5); g.hero.vy = 0; g.hero.yaw = s.yaw; } this.aboard = false; this.v = 0; g.sfx('splash', 0.7); g.bits.burst(s.x, WATER_Y + 0.2, s.z, FOAM, 24, 5); return true;
  }
  /** The hero was put somewhere else: let her lie where she is. */
  leave() { if (!this.aboard) return; this.aboard = false; this.v = 0; this.anchor(true); }

  /* ---------- sailing ---------- */
  private fits(x: number, z: number, yaw: number) { const w = this.g.world, n = this.s!.size, [W, L] = SIZES[n], s = Math.sin(yaw), c = Math.cos(yaw); for (let v = -L; v <= L; v += v > L - W - 2 ? 1 : 2) for (const e of [-1, 1]) { let u = W; while (u > 0 && !hull(u, v, n)) u--; const a = Math.floor(x + s * v + c * (u + 0.6) * e), b = Math.floor(z + c * v - s * (u + 0.6) * e); if (!w.isWater(a, b) || w.get(a, SEA - 2, b) || w.get(a, LOW, b) || w.get(a, SEA, b) || w.get(a, TOP, b)) return false; } return true; }
  private bob() { const t = this.g.t; return Math.sin(t * 0.9) * 0.05 + Math.sin(t * 1.6 + 1) * 0.02; }
  private seat() { const s = this.s!, v = this.wheel()[1] - 0.9, h = this.g.hero; h.pos.set(s.x + Math.sin(s.yaw) * v, TOP + this.bob(), s.z + Math.cos(s.yaw) * v); }
  drive(dt: number, dx: number, dz: number, wind: number) {
    const g = this.g, s = this.s!, h = g.hero, l = Math.min(1, Math.hypot(dx, dz)); if (!s.cargo) { this.aboard = false; return; } let t = 0; this.knock = Math.max(0, this.knock - dt);
    const d = l > 0.1 ? wrap(Math.atan2(dx, dz) - s.yaw) : 0; if (l > 0.1) { t = clamp(d * 1.6, -0.75, 0.75) * (0.45 + 0.55 * Math.min(1, Math.abs(this.v) / 3)); const y = s.yaw + t * dt; if (this.fits(s.x, s.z, y)) s.yaw = y; else t = 0; }
    const aim = l > 0.1 ? 7.6 * clamp(0.85 + 0.25 * Math.cos(wind - s.yaw), 0.6, 1.1) * l * Math.max(-0.3, Math.cos(d)) : 0; this.v += (aim - this.v) * Math.min(1, dt * (Math.abs(aim) > Math.abs(this.v) ? 0.55 : 0.5)); const a = s.x + Math.sin(s.yaw) * this.v * dt, b = s.z + Math.cos(s.yaw) * this.v * dt;
    if (this.fits(a, b, s.yaw)) { s.x = a; s.z = b; } else { if (Math.abs(this.v) > 1.2 && !this.knock) { this.knock = 0.8; g.sfx('land', 0.8); g.shake(0.16); } this.v *= -0.25; }
    this.heel += (clamp(-t * 0.07, -0.05, 0.05) - this.heel) * Math.min(1, dt * 2); h.speed = 0; h.vy = 0; h.grounded = true; h.swimming = false; h.yaw = s.yaw; this.seat();
    if (Math.abs(this.v) > 0.8 && (this.wake -= dt * (0.7 + this.v * 0.25)) < 0) { this.wake = 0.1; const [W, L] = SIZES[s.size], S = Math.sin(s.yaw), C = Math.cos(s.yaw); for (const e of [-1, 1]) { g.bits.spark(s.x - S * L + C * W * e, WATER_Y + 0.06, s.z - C * L - S * W * e, C * e - S * 0.5, 0.5, -S * e - C * 0.5, FOAM[Math.floor(Math.random() * 3)], 0.9, 0.15); g.bits.spark(s.x + S * (L - 1) + C * e, WATER_Y + 0.1, s.z + C * (L - 1) - S * e, C * e * 1.6, 0.9, -S * e * 1.6, FOAM[0], 0.6, 0.12); } if (Math.random() < 0.1) g.sfx('splash', 0.14, s.x, s.z); }
  }
  update() {
    const s = this.s, p = this.g.hero.pos; if (!s?.cargo || Math.hypot(s.x - p.x, s.z - p.z) > 90) { this.hide(); return; } if (!this.root) this.draw(); const t = this.g.t;
    this.root!.position.set(s.x, this.bob(), s.z); this.root!.rotation.set(Math.sin(t * 0.8) * 0.006, s.yaw, Math.sin(t * 0.6) * 0.009 + this.heel, 'YXZ');
  }
  lamp(out: THREE.Vector3) { if (!this.aboard || !this.s) return false; const s = this.s, l = SIZES[s.size][1] + 0.6; out.set(s.x + Math.sin(s.yaw) * l, TOP + 1.6 + this.bob(), s.z + Math.cos(s.yaw) * l); return true; }
}
