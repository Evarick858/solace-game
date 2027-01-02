// Building and digging with a cursor. On touch: hold the action button, a "+" appears, drag the same finger to move it. With a mouse the pointer is the cursor.
import * as THREE from 'three';
import type { Brush, Game, ItemId } from './api';
import { ITEMS } from './items';
import { uniforms } from './pixel';
import { weaponClass } from './arms';
import * as W from './world';
import { B, H, Prop, SEA, SOLID_PROP, inEve } from './world';

export interface Target { x: number; y: number; z: number; /** outward normal of the face that was hit */ nx: number; ny: number; nz: number; p: Prop | null; /** only the water surface */ wet?: boolean }
export interface Hooks { /** a hoe came down on this block; answers whether anything happened */ till?(x: number, y: number, z: number): boolean; /** a bucket is held over this cell, or over open water */ pour?(x: number, y: number, z: number): void; /** a block was dug out here, or something was put into the hole */ dug?(x: number, y: number, z: number, was: number): void; filled?(x: number, y: number, z: number): void; /** a rail was put down: join it up */ rail?(x: number, y: number, z: number): void; /** a tool bit into a block: show it */ work?(x: number, y: number, z: number, m: 'wood' | 'rock' | 'soft', broke: boolean, cols?: readonly string[]): void; /** what the hero would touch without a cursor */ front(): { kind: 'prop'; p: Prop } | { kind: 'dig' | 'put'; x: number; y: number; z: number } | null; blocked(x: number, y: number, z: number): boolean; hitProp(p: Prop): void; refuse(x: number, y: number, z: number): string | null; /** places that will not be changed: may neither be dug nor built on */ ward(x: number, y: number, z: number): string | null; plant(id: ItemId, x: number, y: number, z: number): void; changed(): void }
type Cell = [number, number, number]; interface Step { cells: [number, number, number, number, number][]; props: { add: boolean; type: string; x: number; y: number; z: number; rot: number }[] }

const TALL: Record<string, number> = { oak: 3, autumn: 3, pine: 3, snowpine: 3, birch: 3, blossom: 3, willow: 3, deadtree: 2, cactus: 2, boulder: 1, beacon: 3, lanterntree: 3, lamppost: 2, stringpost: 2, statue: 2, banner: 2, windchime: 2, palm: 3, mangotree: 3, bamboo: 3, bonewood: 3, crypt: 3, gravelamp: 2, banyan: 3, thorntree: 3, bottletree: 3, mangrove: 3, candletree: 3, podtree: 3, moontree: 3, crystaltree: 3, glasswillow: 3, chartree: 3, honeytree: 3, gianthood: 3, junglegiant: 5, tallcap: 2, antspire: 2, skull_post: 2, silk_net: 2 };
const WOODY = new Set<number>([B.plank, B.log, B.leaves, B.thatch, B.hedge, B.timber, B.wool, B.elder_wood, B.rope_bridge]);
const DUST: [Set<number>, string[]][] = [[new Set<number>([B.sand]), ['#ecd08e', '#dcb878']], [new Set<number>([B.snow, B.wool, B.glass, B.marble, B.plaster_cream, B.stained_glass]), ['#eef4fb', '#d3e2f2']], [new Set<number>([B.dirt, B.grass, B.forest, B.path, B.farmland, B.grave_soil, B.grave_turf]), ['#8a5f5a', '#744d58']], [new Set<number>([B.plank, B.log, B.thatch, B.timber, B.amber_lamp, B.elder_wood, B.rope_bridge]), ['#d9a070', '#a5674e']], [new Set<number>([B.leaves, B.hedge]), ['#5fa866', '#a6dca0']], [new Set<number>([B.petal_grass, B.plaster_rose]), ['#f4c0cc', '#e2a99a']], [new Set<number>([B.roof_red, B.roof_amber]), ['#e0705a', '#a03c44']], [new Set<number>([B.roof_blue, B.roof_teal, B.roof_plum, B.slate]), ['#6a80cc', '#45aca2', '#566083']], [new Set<number>([B.plaster_sage, B.plaster_sky]), ['#aecb9f', '#9fc4d8']]];
const dust = (id: number) => DUST.find(d => d[0].has(id))?.[1] ?? ['#8c94a8', '#a3abba', '#6d7489'];
const REACH = 5.4, FAR = 30, T = W as unknown as { BLOCK_HARD: Record<number, number>; BLOCK_DROP: Record<number, ItemId>; BLOCK_TIER: Record<number, number> };

/** which way the wall is, by quarter turn of the ladder */ export const LEAN = [[0, -1], [-1, 0], [0, 1], [1, 0]] as const;
export const SOIL = new Set<number>([B.grass, B.dirt, B.forest, B.petal_grass, B.lush_turf, B.gold_turf, B.myco_turf, B.mud, B.farmland, B.wet_soil, B.snow, B.sand]);
export class Build {
  brush: Brush = 'single'; /** a finger or button is down */ held = false; /** the touch cursor is on screen */ aimed = false; /** 0..1 closer camera while working */ close = 0; note = '';
  /** cursor in css pixels */ cx = 0; cy = 0; mouse = false; target: Target | null = null; private touchMoved = false; private busy = 0; private dig = { key: '', n: 0 }; private from: Cell | null = null; private plane: { a: number; v: number } | null = null; private lastCell = '';
  private done: Step[] = []; private undone: Step[] = []; private now: Step | null = null; private rest = 9; private keep: { dx: number; dy: number; t: number } | null = null; private hit = 0;
  private edges: THREE.LineSegments; private ghost: THREE.Mesh; private plus: HTMLElement; private ring: SVGCircleElement; private items = new Map<number, ItemId>(); private t = 0;
  constructor(private g: Game, readonly h: Hooks) {
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#fff1c4', depthTest: false, transparent: true })); this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.28, depthWrite: false })); this.edges.renderOrder = 8; this.edges.visible = this.ghost.visible = false; g.scene.add(this.edges, this.ghost);
    this.plus = document.createElement('div'); this.plus.id = 'aim'; this.plus.setAttribute('aria-hidden', 'true');
    this.plus.innerHTML = '<svg viewBox="-24 -24 48 48" width="56" height="56"><g stroke-linecap="square" fill="none"><path d="M0-15V-5M0 5V15M-15 0H-5M5 0H15" stroke="#10181d" stroke-width="7"/><path d="M0-15V-5M0 5V15M-15 0H-5M5 0H15" stroke="currentColor" stroke-width="3"/><circle r="20" stroke="#10181d99" stroke-width="5"/><circle r="20" stroke="#ffb454" stroke-width="3" stroke-dasharray="0 126" transform="rotate(-90)"/></g></svg><span></span>';
    this.plus.style.cssText = 'position:fixed;left:-28px;top:-28px;width:56px;height:56px;pointer-events:none;z-index:4;color:#fff6e0;display:none;will-change:transform'; (this.plus.lastChild as HTMLElement).style.cssText = 'position:absolute;left:50%;top:58px;transform:translateX(-50%);white-space:nowrap;font:600 15px/1 Barlow,sans-serif;text-shadow:0 1px 0 #000,0 0 5px #000'; this.ring = this.plus.querySelectorAll('circle')[1]; document.body.append(this.plus);
    for (const id in ITEMS) { const d = ITEMS[id as ItemId]; if (d.block !== undefined && !this.items.has(d.block)) this.items.set(d.block, d.id); }
  }
  /** Does the thing in the hand work with a cursor? */
  get tool(): 'dig' | 'put' | null { if (this.finger) return 'dig'; const s = this.g.held(); if (!s) return this.g.creative ? 'dig' : null; const d = ITEMS[s.id]; if (d.tier === 6) return null; return d.kind === 'block' || this.pail ? 'put' : d.weapon === 'pick' || d.weapon === 'axe' || d.weapon === 'hoe' ? 'dig' : null; }
  private get pail() { return /^bucket/.test(this.g.held()?.id ?? ''); } private get hoe() { return weaponClass(this.g.held()?.id ?? '') === 'hoe'; }
  get canUndo() { return this.g.creative && this.done.length > 0; } get canRedo() { return this.g.creative && this.undone.length > 0; }
  private get reach() { return this.g.creative ? FAR : REACH; }

  /* ---------- where is the cursor pointing ---------- */
  cut(x: number, y: number, z: number) { const r = uniforms.uRoof.value, R = uniforms.uRoofR.value, p = uniforms.uPlayer.value; return y + 0.55 > r && (R > 90 || Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) < R - 0.6); }
  screen(x: number, y: number, z: number): [number, number] { return this.g.view.project(x, y, z); }
  ray(sx: number, sy: number, put: boolean): Target | null {
    const w = this.g.world, o = new THREE.Vector3(), d = new THREE.Vector3(); this.g.view.ray(sx, sy, o, d); if (o.y > H + 2 && d.y < 0) o.addScaledVector(d, (H + 2 - o.y) / d.y); // start at the camera, or just above the world
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const s = [Math.sign(d.x) || 1, Math.sign(d.y) || -1, Math.sign(d.z) || 1], inv = [Math.abs(1 / (d.x || 1e-9)), Math.abs(1 / (d.y || 1e-9)), Math.abs(1 / (d.z || 1e-9))], t = [(s[0] > 0 ? x + 1 - o.x : o.x - x) * inv[0], (s[1] > 0 ? y + 1 - o.y : o.y - y) * inv[1], (s[2] > 0 ? z + 1 - o.z : o.z - z) * inv[2]]; let n: Cell = [0, 1, 0];
    for (let i = 0; i < 190 && y >= 0; i++) {
      if (y < H && !this.cut(x, y, z)) {
        if (w.get(x, y, z)) return { x, y, z, nx: n[0], ny: n[1], nz: n[2], p: null };
        const q = w.propAt(x, z, y); if (q && y >= q.y && y < q.y + (TALL[q.type] ?? 1) && (SOLID_PROP[q.type] || (!put && y === q.y && (this.g.creative || !w.get(x, y - 1, z))))) return { x, y, z, nx: n[0], ny: n[1], nz: n[2], p: q };
        if (put && y === SEA - 1 && n[1] === 1 && w.isWater(x, z)) return { x, y: y - 1, z, nx: 0, ny: 1, nz: 0, p: null, wet: true };
      }
      const a = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2; t[a] += inv[a]; if (a === 0) x += s[0]; else if (a === 1) y += s[1]; else z += s[2]; n = [a === 0 ? -s[0] : 0, a === 1 ? -s[1] : 0, a === 2 ? -s[2] : 0];
    }
    return null;
  }
  private far(c: { x: number; y: number; z: number }) { const p = this.g.hero.pos; return Math.hypot(c.x + 0.5 - p.x, c.y + 0.5 - (p.y + 0.8), c.z + 0.5 - p.z) > this.reach; }
  private cellOf(t: Target | null): Cell | null { if (!t) return null; if (this.tool === 'dig' || this.brush === 'pick') return [t.x, t.y, t.z]; if (t.p) return null; return [t.x + t.nx, t.y + t.ny, t.z + t.nz]; }
  /** Without a cursor: the thing right in front of the hero. */
  private front(): Target | null { const a = this.h.front(); if (!a) return null; if (a.kind === 'prop') return { x: a.p.x, y: a.p.y, z: a.p.z, nx: 0, ny: 1, nz: 0, p: a.p }; return a.kind === 'put' ? { x: a.x, y: a.y - 1, z: a.z, nx: 0, ny: 1, nz: 0, p: null } : { x: a.x, y: a.y, z: a.z, nx: 0, ny: 1, nz: 0, p: null }; }

  /* ---------- input ---------- */
  /** Action pressed with a tool or a block in hand. Returns false when the press belongs to fighting instead. */
  press(mouse: boolean): boolean {
    const g = this.g, m = this.tool; if (!m) return false; const e = g.enemies.nearest(g.hero.pos.x, g.hero.pos.z, 2.8); if (e && !g.creative && m === 'dig') return false;
    this.held = true; this.mouse = mouse; if (this.tool !== 'dig' || this.g.creative) this.busy = 0; /* tapping quickly does not make a tool any quicker */ this.lastCell = ''; this.plane = null; this.from = null; this.touchMoved = false; this.now = { cells: [], props: [] };
    if (!mouse) { const c = this.keep && this.t - this.keep.t < 6 ? this.keep : null, f = this.front(), hero = this.screen(g.hero.pos.x, g.hero.pos.y + 0.6, g.hero.pos.z); this.aimed = true; if (g.view.first) { this.cx = innerWidth / 2; this.cy = innerHeight / 2; this.touchMoved = true; } else if (c) { this.cx = hero[0] + c.dx; this.cy = hero[1] + c.dy; this.touchMoved = true; } else if (f) [this.cx, this.cy] = this.screen(f.x + 0.5, f.y + (f.p ? 0.5 : 1), f.z + 0.5); else [this.cx, this.cy] = this.screen(g.hero.pos.x + Math.sin(g.hero.yaw) * 1.2, g.hero.pos.y, g.hero.pos.z + Math.cos(g.hero.yaw) * 1.2); }
    this.look(); if (this.brush === 'line' || this.brush === 'box') this.from = this.cellOf(this.target); else if (mouse && (m === 'put' || this.brush === 'pick')) this.act();
    return true;
  }
  /** a finger rests on the world itself and digs there */ finger = false; private was: { sel: number; now: number; brush: Brush } | null = null;
  /** What a finger at this place could dig: in reach, and not the bottom of the world. */
  under(x: number, y: number): boolean { const t = this.ray(x, y, false); return !!t && !this.far(t) && (!!t.p || this.g.world.get(t.x, t.y, t.z) !== B.bedrock); }
  /** The ring that fills while the finger waits. */
  waiting(x: number, y: number, f: number) { this.plus.style.display = 'block'; this.plus.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) scale(1.7)`; this.plus.style.color = '#fff6e0'; this.ring.setAttribute('stroke-dasharray', `${Math.min(1, f) * 126} 126`); this.plus.lastChild!.textContent = ''; }
  grab(x: number, y: number) { this.cancel(); this.finger = true; this.was = { sel: this.g.save.inv.sel, now: this.g.save.inv.sel, brush: this.brush }; this.brush = 'single'; this.held = true; this.mouse = false; this.touchMoved = true; this.aimed = true; this.busy = 0.05; this.plane = null; this.from = null; this.now = { cells: [], props: [] }; this.cx = x; this.cy = y; this.look(); }
  /** The best tool of the belt for what lies under the finger; the hand gets its own thing back afterwards. */
  private arm() {
    const g = this.g, t = this.target, w = this.was; if (!w || !t || g.creative || (this.hoe && !(t.p && SOLID_PROP[t.p.type]))) return; const wood = t.p ? /tree|oak|pine|birch|autumn|blossom|willow|palm|cactus|trunk/.test(t.p.type) : WOODY.has(g.world.get(t.x, t.y, t.z)), want = wood ? 'axe' : 'pick', inv = g.save.inv; let best = -1, tier = -1;
    inv.slots.slice(0, 8).forEach((s, i) => { const d = s && ITEMS[s.id]; if (d && d.weapon === want && d.tier !== 6 && (d.tier || 1) > tier) { tier = d.tier || 1; best = i; } }); if (best >= 0 && best !== inv.sel) { inv.sel = w.now = best; this.h.changed(); }
  }
  private letGo() { const w = this.was, inv = this.g.save.inv; if (!this.finger) return; this.finger = false; this.was = null; if (w) { this.brush = w.brush; if (inv.sel === w.now && inv.sel !== w.sel) { inv.sel = w.sel; this.h.changed(); } } }
  /** The finger on the action button moved. */
  drag(dx: number, dy: number) { if (!this.held || this.mouse) return; this.touchMoved = true; const k = 1.25; this.cx = Math.min(innerWidth - 12, Math.max(12, this.cx + dx * k)); this.cy = Math.min(innerHeight - 12, Math.max(12, this.cy + dy * k)); }
  release() {
    if (!this.held) { this.letGo(); return; } const g = this.g; this.look();
    if (this.from) this.fill(); else if (!this.mouse && (this.tool === 'put' || this.brush === 'pick') && this.brush !== 'paint') this.act();
    this.held = false; this.from = null; if (this.now && (this.now.cells.length || this.now.props.length)) { this.done.push(this.now); if (this.done.length > 60) this.done.shift(); this.undone = []; } this.now = null; this.dig.key = '';
    if (this.finger) { this.letGo(); return; } if (!this.mouse && this.touchMoved) { const s = this.screen(g.hero.pos.x, g.hero.pos.y + 0.6, g.hero.pos.z); this.keep = { dx: this.cx - s[0], dy: this.cy - s[1], t: this.t }; }
  }
  cancel() { this.letGo(); this.held = false; this.from = null; this.now = null; this.aimed = false; this.dig.key = ''; }

  private look() { const put = this.tool === 'put' && this.brush !== 'pick'; if (this.mouse || (this.held && this.touchMoved) || (this.held && this.g.creative)) { this.target = this.ray(this.cx, this.cy, put); if (this.mouse && (!this.target || this.far(this.target)) && !this.g.creative && !this.from) this.target = this.front(); } else if (this.g.view.first) { this.target = this.ray(innerWidth / 2, innerHeight / 2, put); if (this.target && this.far(this.target)) this.target = null; } else this.target = this.front(); }
  update(dt: number, live: boolean) {
    const g = this.g, m = this.tool; this.t += dt; this.busy -= dt; this.hit = Math.max(0, this.hit - dt * 5); this.rest = this.held && !this.finger ? 0 : this.rest + dt; /* no zoom under a finger: the block would slip away */ this.note = ''; if (!live || !m || g.dreaming || g.hero.swimming && !g.creative) { if (this.held) this.cancel(); this.edges.visible = this.ghost.visible = false; this.plus.style.display = 'none'; this.close += (0 - this.close) * Math.min(1, dt * 4); return; }
    this.close += ((this.rest < 2.5 ? 1 : 0) - this.close) * Math.min(1, dt * 4); this.look(); const t = this.target, c = this.cellOf(t), out = !!c && this.far({ x: c[0], y: c[1], z: c[2] });
    if (this.held && t && c && !out) { g.hero.yaw = Math.atan2(c[0] + 0.5 - g.hero.pos.x, c[2] + 0.5 - g.hero.pos.z); if (!this.from) { if (m === 'dig' && this.brush !== 'pick') this.work(dt); else if (this.brush === 'paint' || (this.mouse && this.brush === 'single' && this.busy < -0.12)) this.paint(c); } }
    if (this.held && out) this.note = 'Out of reach';
    this.draw(c, out);
  }
  private paint(c: Cell) { const t = this.target!; if (!this.plane) { const a = t.nx ? 0 : t.ny ? 1 : 2; this.plane = { a, v: c[a] }; } if (c[this.plane.a] !== this.plane.v || this.busy > 0 || c.join() === this.lastCell) return; this.act(); }

  /* ---------- placing ---------- */
  private act() {
    const c = this.cellOf(this.target), g = this.g; if (this.pail && this.brush !== 'pick') { if (this.lastCell) return; this.lastCell = 'poured'; const p = g.hero.pos, q = c && !this.far({ x: c[0], y: c[1], z: c[2] }) ? c : [Math.floor(p.x + Math.sin(g.hero.yaw) * 1.1), Math.floor(p.y + 0.05), Math.floor(p.z + Math.cos(g.hero.yaw) * 1.1)]; g.hero.play('pour', 0.6); this.h.pour?.(q[0], q[1], q[2]); this.h.changed(); return; }
    if (!c) return; if (this.brush === 'pick') { this.sample(); return; } if (this.far({ x: c[0], y: c[1], z: c[2] })) { g.sfx('deny', 0.5); return; }
    this.lastCell = c.join(); this.busy = 0.07; if (this.put(c, true)) { g.sfx('place'); g.hero.play(this.g.held()?.id.startsWith('seed_') ? 'sow' : 'place', this.g.held()?.id.startsWith('seed_') ? 0.55 : 0.26); this.hit = 1; this.h.changed(); }
  }
  /** Put whatever is held into one cell. */
  private put(c: Cell, loud: boolean): boolean {
    const g = this.g, w = g.world, s = g.held(), d = s && ITEMS[s.id], [x, y, z] = c; if (!s || !d || d.kind !== 'block' || y < 1 || y >= H - 1 || w.get(x, y, z)) return false;
    const no = this.h.ward(x, y, z) ?? this.h.refuse(x, y, z); if (no) { if (loud) { g.say(no, 2.5); g.sfx('deny'); } return false; } const q = w.propAt(x, z, y); if (q && SOLID_PROP[q.type] && y >= q.y && y < q.y + (TALL[q.type] ?? 1)) return false;
    const p = g.hero.pos, over = Math.abs(p.x - x - 0.5) < 0.77 && Math.abs(p.z - z - 0.5) < 0.77 && y + 1 > p.y + 0.01 && y < p.y + 1.5; if (over && !(d.prop && !SOLID_PROP[d.prop as never])) { if (y === Math.floor(p.y + 0.05) && !this.h.blocked(p.x, y + 1, p.z)) { p.y = y + 1; g.hero.vy = 0; } else return false; } // standing on your own tower
    if (d.prop === 'ladder' || d.prop === 'rope_ladder') return this.ladder(d.prop, x, y, z, s.id, loud);
    if ((d.prop === 'sapling' || d.prop === 'elder_sapling') && !SOIL.has(w.get(x, y - 1, z))) { if (loud) { g.sfx('deny'); g.say('Lumi: It needs soil to put its feet in.', 2.5); } return false; }
    if (d.prop) { if (!w.get(x, y - 1, z)) return false; if (s.id.startsWith('seed_')) { this.h.plant(s.id, x, y, z); if (!g.creative) g.take(s.id, 1); g.emit({ k: 'place', id: s.id }); return true; } const row = (i: number, j: number) => { const q = w.propAt(x + i, z + j, y); return +!!(q && q.y === y && W.FENCY.has(q.type)); }, ew = row(1, 0) + row(-1, 0), ns = row(0, 1) + row(0, -1), rot = d.prop === 'gate' && ew !== ns ? (ew > ns ? 0 : 1) : Math.round((g.hero.yaw + Math.PI) / (Math.PI / 2)) & 3; /* a gate turns to fit its fence */ w.addProp(d.prop as never, x, y, z, rot); this.now?.props.push({ add: true, type: d.prop, x, y, z, rot }); if (d.prop === 'rail') this.h.rail?.(x, y, z); } else if (d.block) { this.now?.cells.push([x, y, z, 0, d.block]); w.set(x, y, z, d.block); this.h.filled?.(x, y, z); } else return false;
    if (!g.creative) g.take(s.id, 1); g.bits.burst(x + 0.5, y + 0.3, z + 0.5, d.block ? dust(d.block) : ['#cbbf9a'], loud ? 6 : 2, 1.5); g.emit({ k: 'place', id: s.id }); return true;
  }
  /** A ladder leans on whatever is solid beside it, and grows from its own end. A rope ladder unrolls from the edge down to the ground. */
  private ladder(type: 'ladder' | 'rope_ladder', x: number, y: number, z: number, id: ItemId, loud: boolean): boolean {
    const g = this.g, w = g.world, t = this.target, is = (k: number) => { const q = w.propAt(x, z, k); return q && q.type === type && q.y === k ? q : null; }, lean = (k: number) => { const f = Math.round(g.hero.yaw / (Math.PI / 2)), order = [0, 1, 3, 2].map(i => ((f + i) % 4 + 6) % 4); if (t && (t.nx || t.nz)) order.unshift(LEAN.findIndex(l => l[0] === -t.nx && l[1] === -t.nz)); return order.find(r => r >= 0 && w.get(x + LEAN[r][0], k, z + LEAN[r][1])); };
    if (type === 'ladder') while (is(y)) y++; else while (is(y)) y--; if (y < 1 || y >= H - 1 || w.get(x, y, z)) return false; const below = is(y - 1), above = is(y + 1), rot = lean(y) ?? (type === 'ladder' ? below?.rot : above?.rot); if (rot === undefined) { if (loud) { g.sfx('deny', 0.6); g.say('Lumi: It needs a wall to lean on.', 2.5); } return false; }
    const add = (k: number) => { w.addProp(type, x, k, z, rot); this.now?.props.push({ add: true, type, x, y: k, z, rot }); }; add(y); if (type === 'rope_ladder') for (let k = y - 1; k > y - 24 && k > 0 && !w.get(x, k, z); k--) { const q = w.propAt(x, z, k); if (q && q.y === k && SOLID_PROP[q.type]) break; add(k); }
    if (!g.creative) g.take(id, 1); g.bits.burst(x + 0.5, y + 0.4, z + 0.5, ['#c08a58', '#d8c08c'], loud ? 6 : 2, 1.5); g.emit({ k: 'place', id }); return true;
  }
  private span(): Cell[] {
    const a = this.from, t = this.target; if (!a || !t) return []; let b = this.cellOf(t); if (!b) return [a]; b = [...b] as Cell; const cap = this.g.creative ? 4096 : 96, out: Cell[] = [];
    if (this.brush === 'line') { const d = b.map((v, i) => Math.abs(v - a[i])), k = d.indexOf(Math.max(...d)); b = a.map((v, i) => (i === k ? b![i] : v)) as Cell; }
    const lo = a.map((v, i) => Math.min(v, b![i])), hi = a.map((v, i) => Math.max(v, b![i])); if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > cap) { this.note = 'Too big'; return []; }
    for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (let x = lo[0]; x <= hi[0]; x++) out.push([x, y, z]); return out;
  }
  private fill() {
    const g = this.g, l = this.span(); let n = 0; for (const c of l) { if (!g.creative && Math.hypot(c[0] + 0.5 - g.hero.pos.x, c[1] - g.hero.pos.y, c[2] + 0.5 - g.hero.pos.z) > 11) continue; if (this.tool === 'dig') { if (g.creative ? this.erase(c) : false) n++; } else if (this.put(c, false)) n++; }
    if (n) { g.sfx(this.tool === 'dig' ? 'break' : 'place'); g.hero.play('place', 0.35); if (n > 20) g.shake(0.12); this.h.changed(); } else g.sfx('deny', 0.4);
  }
  /** Take the block under the cursor into the hand. */
  private sample() {
    const t = this.target, g = this.g; if (!t) return; const id = t.p ? (Object.keys(ITEMS) as ItemId[]).find(k => ITEMS[k].prop === t.p!.type) : this.items.get(g.world.get(t.x, t.y, t.z)); if (!id) { g.sfx('deny', 0.5); return; }
    const inv = g.save.inv, i = inv.slots.findIndex(s => s?.id === id); if (i >= 0 && i < 8) inv.sel = i; else if (g.creative) inv.slots[inv.sel] = { id, n: ITEMS[id].stack }; else if (i >= 0) { const q = inv.slots[inv.sel]; inv.slots[inv.sel] = inv.slots[i]; inv.slots[i] = q; } else { g.say(`Lumi: You have no ${ITEMS[id].name.toLowerCase()} with you.`, 2.5); return; } this.brush = 'single'; g.sfx('equip'); this.h.changed();
  }

  /* ---------- digging ---------- */
  private work(dt: number) {
    const g = this.g, t = this.target!; void dt; if (this.busy > 0) return; if (this.finger) this.arm();
    if (this.hoe && !(t.p && SOLID_PROP[t.p.type])) { this.busy = 0.52 / g.stats.haste; const c: Cell = [t.x, t.p ? t.y - 1 : t.y, t.z]; g.hero.play('hoe', this.busy * 0.95); setTimeout(() => { if (g.ui.open || g.hp <= 0) return; this.hit = 1; if (this.h.till?.(...c)) this.h.changed(); }, this.busy * 480); return; }
    if (g.creative) { this.busy = 0.13; if (t.p ? this.erase([t.p.x, t.p.y, t.p.z]) : this.erase([t.x, t.y, t.z])) { g.sfx('break', 0.5); g.hero.play('jab', 0.16); this.h.changed(); } return; }
    this.busy = 0.36 / g.stats.haste; const wood = t.p ? /tree|oak|pine|birch|autumn|blossom|willow|palm|cactus|trunk/.test(t.p.type) : WOODY.has(g.world.get(t.x, t.y, t.z)), n = ++this.blows & 1, y = t.y - Math.floor(g.hero.pos.y + 0.05); g.hero.play(wood ? (n ? 'fell1' : 'fell0') : y < 0 ? 'mineLow' : y > 1 ? 'mineHigh' : n ? 'mine1' : 'mine0', this.busy * 0.95); const q = t.p, key = [t.x, t.y, t.z].join();
    const own = !this.finger; setTimeout(() => { if (!this.held && (!own || g.ui.open || g.hp <= 0)) return; /* a tap is a whole blow too */ this.hit = 1; if (q) this.h.hitProp(q); else if ([this.target?.x, this.target?.y, this.target?.z].join() === key) this.strike(t.x, t.y, t.z); }, this.busy * 480);
  }
  private blows = 0; private told = -99;
  /** One blow against one block, by the rules of the tool in hand. */
  strike(x: number, y: number, z: number) {
    const g = this.g, w = g.world, id = w.get(x, y, z), s = g.held(), d = s ? ITEMS[s.id] : null, axe = d?.weapon === 'axe', tier = d?.weapon === 'pick' || axe ? d!.tier || 1 : 0, need = T.BLOCK_TIER[id] || 0; if (!id || id === B.bedrock) { if (id) g.sfx('deny'); return; }
    { const no = this.h.ward(x, y, z); if (no) { g.sfx('deny'); g.say(no, 3); return; } }
    if (need > tier) { g.sfx('deny'); g.say(tier ? 'Lumi: Too hard for this. We need a better pickaxe.' : 'Lumi: That needs a pickaxe.', 2.5); return; }
    const key = [x, y, z].join(); if (this.dig.key !== key) this.dig = { key, n: 0 }; const wood = WOODY.has(id), good = wood ? axe : axe ? need === 0 : true, base = T.BLOCK_HARD[id] || 1, tough = base * 1.5 + (base < 3 ? 0.05 : 0); if (!good && tier && g.t - this.told > 25) { this.told = g.t; g.say(axe ? 'Lumi: An axe on rock? This will take ages. Use the pickaxe.' : 'Lumi: An axe would do this far quicker.', 3); } g.bits.burst(x + 0.5, y + 0.8, z + 0.5, dust(id), 7, 2.6); g.sfx(WOODY.has(id) ? 'chop' : 'mine', 0.8); g.hitStop(0.02);
    this.dig.n += (0.6 + tier * 0.45) * g.stats.gather * (good ? 1 : tier ? 0.2 : 0.5); this.h.work?.(x + 0.5, y + 0.7, z + 0.5, WOODY.has(id) ? 'wood' : 'rock', this.dig.n >= tough, dust(id)); if (this.dig.n < tough) return; this.dig.key = ''; w.set(x, y, z, B.air); this.h.dug?.(x, y, z, id); g.sfx('break', 0.7); g.bits.burst(x + 0.5, y + 0.5, z + 0.5, dust(id), 12, 3.2); const o = T.BLOCK_DROP[id]; if (o) g.drop(x + 0.5, y + 0.5, z + 0.5, o); this.h.changed();
  }
  private erase(c: Cell): boolean {
    const w = this.g.world, [x, y, z] = c, q = w.propAt(x, z, y); if (inEve(x, z)) return false; if (q && q.y === y) { if (this.h.refuse(x, y, z)) return false; w.removeProp(q); this.now?.props.push({ add: false, type: q.type, x, y, z, rot: q.rot }); this.g.bits.burst(x + 0.5, y + 0.4, z + 0.5, ['#8cc156', '#cbbf9a'], 6, 2.4); return true; }
    const id = w.get(x, y, z); if (!id || id === B.bedrock) return false; const up = w.propAt(x, z, y + 1); if (up && up.y === y + 1) this.now?.props.push({ add: false, type: up.type, x, y: y + 1, z, rot: up.rot }); this.now?.cells.push([x, y, z, id, 0]); w.set(x, y, z, 0); this.h.dug?.(x, y, z, id); this.g.bits.burst(x + 0.5, y + 0.5, z + 0.5, dust(id), 5, 2.6); return true;
  }

  /* ---------- second thoughts (creative) ---------- */
  undo() { const s = this.done.pop(); if (!s) return; this.play(s, true); this.undone.push(s); this.g.sfx('close', 0.6); }
  redo() { const s = this.undone.pop(); if (!s) return; this.play(s, false); this.done.push(s); this.g.sfx('open', 0.6); }
  private play(s: Step, back: boolean) {
    const w = this.g.world, P = back ? [...s.props].reverse() : s.props, out = () => { for (const q of P) if (q.add === back) { const p = w.propAt(q.x, q.z, q.y); if (p && p.y === q.y && p.type === q.type) w.removeProp(p); } }, inn = () => { for (const q of P) if (q.add !== back) w.addProp(q.type as never, q.x, q.y, q.z, q.rot); };
    out(); for (const [x, y, z, was, is] of back ? [...s.cells].reverse() : s.cells) w.set(x, y, z, back ? was : is); inn(); this.h.changed();
  }

  /* ---------- drawing ---------- */
  private draw(c: Cell | null, out: boolean) {
    const g = this.g, m = this.tool, touch = !this.mouse, show = !!c && (this.held || this.mouse || this.rest < 2.5 || !document.body.classList.contains('touch')) && (!out || this.held), t = this.target; this.edges.visible = show; this.ghost.visible = show && (m === 'put' || !!this.from);
    if (show && c) {
      let lo = c, size: Cell = [1, 1, 1]; if (this.from) { const l = this.span(); if (l.length) { lo = l[0]; const e = l[l.length - 1]; size = [e[0] - lo[0] + 1, e[1] - lo[1] + 1, e[2] - lo[2] + 1]; this.note = this.note || `${size.filter(v => v > 1).join(' x ') || 1}, ${l.length} blocks`; } } else if (m === 'dig' && t?.p) { size = [1, TALL[t.p.type] ?? 1, 1]; lo = [t.p.x, t.p.y, t.p.z]; }
      const k = 1.03 - this.hit * 0.1; this.edges.position.set(lo[0] + size[0] / 2, lo[1] + size[1] / 2, lo[2] + size[2] / 2); this.edges.scale.set(size[0] - 1 + k, size[1] - 1 + k, size[2] - 1 + k); this.ghost.position.copy(this.edges.position); this.ghost.scale.copy(this.edges.scale).multiplyScalar(0.985);
      const col = out ? '#ef6f5e' : m === 'dig' ? '#ffe2b0' : '#fff1c4'; (this.edges.material as THREE.LineBasicMaterial).color.set(col); (this.ghost.material as THREE.MeshBasicMaterial).color.set(out ? '#ef6f5e' : '#ffd98a'); (this.ghost.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(this.t * 5) * 0.06;
    }
    const on = touch && this.held; this.plus.style.display = on ? 'block' : 'none'; if (!on) return; this.plus.style.transform = `translate(${Math.round(this.cx)}px,${Math.round(this.cy)}px)${this.finger ? ' scale(1.7)' : ''}`; this.plus.style.color = out || !c ? '#ef6f5e' : '#fff6e0'; const id = t && !t.p ? g.world.get(t.x, t.y, t.z) : 0, f = m === 'dig' && t && this.dig.key === [t.x, t.y, t.z].join() ? this.dig.n / ((T.BLOCK_HARD[id] || 1) * 1.5) : 0; this.ring.setAttribute('stroke-dasharray', `${Math.min(1, f) * 126} 126`); if (this.plus.lastChild!.textContent !== this.note) this.plus.lastChild!.textContent = this.note;
  }
}
