// Small things for people who live high up or far out: the pulley, the little lighthouse, and maps that wash up in bottles.
import * as THREE from 'three';
import type { Game, ItemId, SaveState } from './api';
import { Box, bodyMat, boxGeo } from './actors';
import { SEA, clamp, smooth } from './world';

const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const, WOOD = '#8a6040', LIGHT = '#c59a68', ROPE = '#e0cb96', IRON = '#575268';
const PLATE: Box[] = [[-0.45, 0, -0.45, 0.9, 0.09, 0.9, WOOD], [-0.45, 0.09, -0.45, 0.9, 0.04, 0.26, LIGHT], [-0.45, 0.09, -0.13, 0.9, 0.04, 0.26, LIGHT], [-0.45, 0.09, 0.19, 0.9, 0.04, 0.26, LIGHT], ...[-0.44, 0.38].flatMap((x): Box[] => [[x, 0.1, -0.03, 0.06, 1.9, 0.06, ROPE]]), [-0.46, 1.96, -0.05, 0.92, 0.1, 0.1, WOOD]];
const ARM: Box[] = [[-0.07, 1.62, -0.1, 0.14, 0.14, 1.2, WOOD], [-0.12, 1.5, 0.88, 0.24, 0.3, 0.24, IRON]];
interface Lift { x: number; y: number; z: number; d: number; low: number; root: THREE.Group; plate: THREE.Mesh; rope: THREE.Mesh; at: number }

export class Deep {
  riding: { l: Lift; to: number } | null = null; private lifts = new Map<string, Lift>(); private lamps: { x: number; y: number; z: number }[] = []; private t = 0; private mat = bodyMat();
  private beams = [0, 1].map(() => { const g = new THREE.ConeGeometry(3.4, 34, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 17), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; return m; });
  constructor(private g: Game) { g.scene.add(...this.beams); }
  get spot() { return (this.g.save as SaveState).treasure ?? null; }
  /** little lighthouses, for the map */ marks() { return this.lamps; }

  /* ---------- the map in the bottle ---------- */
  read(): boolean {
    const g = this.g, w = g.world, p = g.hero.pos; if (this.spot) { g.sfx('deny', 0.5); g.say('Lumi: We still have an X to find. One X at a time.', 3); return false; }
    for (let i = 0; i < 2600; i++) { const r = 70 + (i / 2600) * 620 + Math.random() * 60, a = Math.random() * 6.283, x = Math.round(p.x + Math.sin(a) * r), z = Math.round(p.z + Math.cos(a) * r), sea = w.sea(x, z), h = w.genHeight(x, z); if (h < SEA + 1 || h > SEA + 6 || (i < 1700 && sea < 0.4)) continue; if (i >= 1700 && ![[7, 0], [-7, 0], [0, 7], [0, -7]].some(([u, v]) => w.genHeight(x + u, z + v) < SEA)) continue; if (w.structures(x, z, 24).length) continue;
      (g.save as SaveState).treasure = { x, z }; g.take('bottle_map', 1); g.sfx('quest'); g.ui.toast(`An X, ${Math.round(Math.hypot(x - p.x, z - p.z))} steps from here. It is on your map.`, 'bottle_map'); g.say(sea > 0.4 ? 'Lumi: An island! Somebody drew a little palm tree. And a little skull. Hm.' : 'Lumi: It is by the water. Somebody was in a hurry when they drew this.', 5); return true; }
    g.say('Lumi: The ink has run. Let us try it again somewhere else.', 3.5); return false;
  }
  near(): { label: string; go: () => void } | null {
    const g = this.g, p = g.hero.pos, s = this.spot; if (this.riding) return null; if (s && Math.hypot(s.x + 0.5 - p.x, s.z + 0.5 - p.z) < 2.4 && !g.hero.swimming) return { label: 'Dig at the X', go: () => this.dig() };
    for (const l of this.lifts.values()) { const [a, b] = DIR[l.d], top = Math.hypot(l.x + 0.5 - p.x, l.z + 0.5 - p.z) < 1.8 && Math.abs(p.y - l.y) < 1.3, low = Math.hypot(l.x + a + 0.5 - p.x, l.z + b + 0.5 - p.z) < 1.5 && Math.abs(p.y - l.low) < 1.5; if (l.y - l.low < 1.5) continue; if (top) return { label: 'Ride the pulley down', go: () => this.ride(l, l.low) }; if (low) return { label: 'Ride the pulley up', go: () => this.ride(l, l.y) }; } return null;
  }
  private dig() {
    const g = this.g, s = this.spot!, x = s.x + 0.5, z = s.z + 0.5, y = g.world.floorAt(x, g.hero.pos.y + 2, z); delete (g.save as SaveState).treasure; const give: [ItemId, number][] = [['coin', 30 + Math.floor(Math.random() * 30)], ['light_shard', 3], ['diamond', 1 + Math.floor(Math.random() * 2)], [(['obsidian', 'iron', 'silk'] as const)[Math.floor(Math.random() * 3)], 5]]; if (Math.random() < 0.5) give.push([(['core_ember', 'core_frost', 'core_storm', 'core_soul'] as const)[Math.floor(Math.random() * 4)], 1]); if (Math.random() < 0.35) give.push(['elder_seed', 1]);
    for (const [id, n] of give) g.drop(x + Math.random() - 0.5, y + 0.8, z + Math.random() - 0.5, id, n); g.sfx('chest'); g.sfx('levelup', 0.5); g.xp(40); g.log('treasure'); g.shake(0.12); g.bits.burst(x, y + 0.3, z, ['#e2c281', '#f5dfa6', '#b98a4a'], 26, 4); g.bits.sparkle(x, y + 1, z, ['#ffce5c', '#fff4c4'], 24, 3); g.say('Lumi: It was REAL! I mean. I never doubted the little skull.', 5);
  }

  /* ---------- the pulley ---------- */
  private ride(l: Lift, to: number) { const g = this.g, h = g.hero, [a, b] = DIR[l.d]; h.cancel(); h.vy = 0; h.push.set(0, 0, 0); h.pos.set(l.x + a + 0.5, to === l.y ? l.low + 0.12 : l.y, l.z + b + 0.5); l.at = h.pos.y - 0.12; this.riding = { l, to }; g.sfx('equip', 0.5); }
  stop() { this.riding = null; }
  drive(dt: number) {
    const { l, to } = this.riding!, g = this.g, h = g.hero, up = to > l.low + 0.5, goal = up ? l.y : l.low; l.at += clamp(goal - l.at, -4.2 * dt, 3.4 * dt); h.pos.y = l.at + 0.12; h.vy = 0; h.speed = 0; h.grounded = true; h.swimming = h.gliding = false; if (Math.random() < dt * 3) g.sfx('step_grass', 0.12);
    if (Math.abs(goal - l.at) > 0.02) return; this.riding = null; if (!up) return; const w = g.world; for (const [u, v] of [[0, 0], ...DIR.map(d => [d[0], d[1]]), [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = l.x + u, z = l.z + v; if (u === 0 && v === 0) continue; if (w.get(x, l.y - 1, z) && !w.get(x, l.y, z) && !w.get(x, l.y + 1, z)) { h.pos.set(x + 0.5, l.y, z + 0.5); return; } } h.pos.set(l.x + 0.5, l.y, l.z + 0.5);
  }
  private scan() {
    const g = this.g, w = g.world, p = g.hero.pos, seen = new Set<string>(); this.lamps = [];
    for (const [t, x, y, z] of w.addedProps) {
      if (t === 'sealamp') this.lamps.push({ x: x + 0.5, y, z: z + 0.5 }); if (t !== 'pulley' || Math.hypot(x - p.x, z - p.z) > 50) continue; const k = `${x},${y},${z}`; let d = -1, low = y; for (let i = 0; i < 4; i++) { const X = x + DIR[i][0], Z = z + DIR[i][1]; if (w.get(X, y, Z) || w.get(X, y - 1, Z)) continue; let b = y - 1; while (b > 1 && !w.get(X, b - 1, Z)) b--; if (w.isWater(X, Z) && b < SEA) b = SEA; if (b < low) { low = b; d = i; } }
      if (d < 0) continue; seen.add(k); let l = this.lifts.get(k); if (l && l.d !== d && this.riding?.l !== l) { g.scene.remove(l.root); this.lifts.delete(k); l = undefined; }
      if (!l) { const root = new THREE.Group(), arm = new THREE.Mesh(boxGeo(ARM), this.mat), plate = new THREE.Mesh(boxGeo(PLATE), this.mat), rope = new THREE.Mesh(boxGeo([[-0.025, 0, -0.025, 0.05, 1, 0.05, ROPE]]), this.mat); root.position.set(x + 0.5, y, z + 0.5); root.rotation.y = d * Math.PI / 2; plate.position.z = rope.position.z = 1; plate.castShadow = arm.castShadow = true; root.add(arm, plate, rope); g.scene.add(root); l = { x, y, z, d, low, root, plate, rope, at: low }; this.lifts.set(k, l); } else l.low = low;
    }
    for (const [k, l] of this.lifts) if (!seen.has(k)) { if (this.riding?.l === l) this.riding = null; g.scene.remove(l.root); this.lifts.delete(k); }
  }
  update(dt: number) {
    const g = this.g, p = g.hero.pos; if ((this.t -= dt) < 0) { this.t = 0.6; this.scan(); }
    for (const l of this.lifts.values()) { if (this.riding?.l !== l && l.at < l.low) l.at = l.low; l.plate.position.y = l.at - l.y; l.rope.position.y = l.at - l.y + 2; l.rope.scale.y = Math.max(0.01, 1.6 - (l.at - l.y + 2)); l.rope.visible = l.rope.scale.y > 0.02; }
    const near = [...this.lamps].filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 110).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), on = smooth(0.35, 0.7, g.night) * (1 - g.underground); this.beams.forEach((m, i) => { const q = near[i]; m.visible = !!q && on > 0.02; if (!q) return; m.position.set(q.x, q.y + 2.55, q.z); m.rotation.y = g.t * 0.55 + i * 2; (m.material as THREE.MeshBasicMaterial).opacity = on * 0.13; });
  }
}
