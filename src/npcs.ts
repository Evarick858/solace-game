// The people (and pets) of the healed land: how they look, how they spend a day, and what they say.
import * as THREE from 'three';
import { Builder } from './mesh';
import { actorMat } from './actors';
import { Clay, HAIR_FIT, HAT_HAIR, arm, eyes, faceDetail, hair, hat, leg, skull } from './figure';
import { B, SEA, SOLID_PROP, World, clamp, hash } from './world';
import { duty, dutyLabel, rank as titleOf } from './royal';
import { CITY, COURT, ROYALS } from './court';
import type { BossId, Game, ItemId, Line, NpcInfo, NpcsApi, Offer, Structure } from './api';

/* =============================== looks =============================== */
type Box = [number, number, number, number, number, number, string];
const colors = new Map<string, THREE.Color>();
const c = (h: string) => { let q = colors.get(h); if (!q) colors.set(h, q = new THREE.Color(h)); return q; };
const mix = (a: string, b: string, t: number) => '#' + c(a).clone().lerp(c(b), t).getHexString();
const dark = (a: string, t = 0.22) => mix(a, '#1b1a2b', t), pale = (a: string, t = 0.25) => mix(a, '#fff6e0', t);
const geo = (boxes: Box[]) => { const b = new Builder(); for (const [x, y, z, w, h, d, k] of boxes) b.box(x, y, z, w, h, d, c(k)); return b.geometry(); };

type Race = 'human' | 'elf' | 'dwarf' | 'cat';
type Hair = 'short' | 'long' | 'bun' | 'braids' | 'bald' | 'curly';
type Hat = 'straw' | 'cap' | 'wide' | 'hood' | 'band' | 'flat' | 'flowers';
type Hold = 'hammer' | 'ladle' | 'rod' | 'staff' | 'book' | 'chisel' | 'basket' | 'broom' | 'bell';
type Work = 'hammer' | 'stir' | 'read' | 'fish' | 'sweep' | 'stand';
export interface Look {
  race: Race; skin: string; hair: string; style: Hair; beard?: 1 | 2 | 3; top: string; pants: string; accent: string;
  skirt?: boolean; apron?: string; hat?: Hat; hatC?: string; cape?: string; scarf?: string; hold?: Hold; size?: number; ghost?: boolean; old?: boolean; extra?: Box[]; headExtra?: Box[]; glow?: boolean;
}

const ghostly = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, emissive: '#3c7fc4', emissiveIntensity: 0.75 });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
// bubbles are drawn over roofs, so you can always see who wants something (and who is snoring)
const bubbleMat = new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false });

function holdBoxes(h: Hold, glow: boolean): Box[] {
  const w = '#7a5136', W = '#8f6243', g = '#ffce5c';
  switch (h) {
    case 'hammer': return [[-0.04, -0.04, -0.14, 0.08, 0.08, 0.62, w], [-0.13, -0.2, 0.4, 0.26, 0.4, 0.24, glow ? '#ff9a3c' : '#868a98'], [-0.14, -0.21, 0.46, 0.28, 0.06, 0.12, glow ? g : '#b1b5c4'], [-0.14, 0.15, 0.46, 0.28, 0.06, 0.12, glow ? g : '#b1b5c4']];
    case 'chisel': return [[-0.04, -0.04, -0.12, 0.08, 0.08, 0.4, w], [-0.1, -0.15, 0.22, 0.2, 0.3, 0.18, '#a3a7b5'], [-0.11, -0.16, 0.27, 0.22, 0.05, 0.08, '#dfe6ee']];
    case 'ladle': return [[-0.03, -0.03, -0.14, 0.06, 0.06, 0.62, '#b1b5c4'], [-0.1, -0.12, 0.46, 0.2, 0.12, 0.2, '#868a98'], [-0.07, -0.02, 0.49, 0.14, 0.04, 0.14, '#c96f35']];
    case 'rod': return [[-0.03, -0.03, -0.2, 0.06, 0.06, 0.8, w], [-0.025, -0.02, 0.6, 0.05, 0.05, 0.7, W], [-0.012, -0.5, 1.24, 0.025, 0.5, 0.025, '#fff6e0'], [-0.05, -0.62, 1.2, 0.1, 0.12, 0.1, '#e2483d'], [-0.06, -0.13, 0.02, 0.12, 0.12, 0.12, '#4b4a6b']];
    case 'staff': return [[-0.04, -0.04, -0.62, 0.08, 0.08, 1.5, '#5b3a29'], [-0.11, -0.11, 0.84, 0.22, 0.22, 0.22, glow ? '#8fe3ff' : '#74788a'], [-0.07, -0.15, 0.88, 0.14, 0.3, 0.14, glow ? '#e6fbff' : '#8c909f']];
    case 'broom': return [[-0.03, -0.03, -0.3, 0.06, 0.06, 0.95, w], [-0.13, -0.08, 0.6, 0.26, 0.16, 0.1, '#b88f4b'], [-0.16, -0.09, 0.7, 0.32, 0.18, 0.24, '#ecd08e']];
    case 'book': return [[-0.2, -0.05, 0.02, 0.4, 0.07, 0.3, '#8a3b4a'], [-0.18, 0.02, 0.04, 0.36, 0.04, 0.26, '#fff6e0'], [-0.01, 0.055, 0.04, 0.02, 0.01, 0.26, '#c9b98e']];
    case 'basket': return [[-0.18, -0.24, -0.08, 0.36, 0.2, 0.26, '#b88f4b'], [-0.2, -0.08, -0.1, 0.4, 0.06, 0.3, '#8a5f43'], [-0.12, -0.05, -0.04, 0.12, 0.1, 0.12, '#8cc156'], [0.02, -0.05, 0.02, 0.1, 0.08, 0.1, '#e84d6b'], [-0.02, 0, -0.02, 0.05, 0.05, 0.05, '#c08a52']];
    case 'bell': { const m = glow ? '#ffce5c' : '#8fa0a8', l = glow ? '#fff1b0' : '#b9c8cf'; return [[-0.03, -0.1, 0, 0.06, 0.12, 0.06, w], [-0.1, -0.24, -0.07, 0.2, 0.16, 0.2, l], [-0.15, -0.36, -0.12, 0.3, 0.14, 0.3, m], [-0.04, -0.42, -0.01, 0.08, 0.07, 0.08, '#4b4a6b'], ...(glow ? [] : [[0.02, -0.34, 0.17, 0.04, 0.22, 0.02, '#2c2b42'] as Box])]; }
  }
}

export type Pose = 'idle' | 'walk' | 'talk' | 'wave' | 'sit' | 'sleep' | Work;
export interface Mover { pose: Pose; speed: number; phase: number; t: number; headYaw: number; wave: number }

/** A two-legged villager made of the same parts as the hero. */
export class Folk {
  root = new THREE.Group(); body = new THREE.Group(); height: number;
  private torso = new THREE.Group(); private head = new THREE.Group(); private armL = new THREE.Group(); private armR = new THREE.Group(); private legL = new THREE.Group(); private legR = new THREE.Group(); private tail: THREE.Group | null = null;
  private geos: THREE.BufferGeometry[] = []; private leg: number; private look: Look; private hy: number;

  constructor(k: Look) {
    this.look = k;
    const dw = k.race === 'dwarf', lg = this.leg = dw ? 0.34 : 0.49, tw = dw ? 0.6 : k.race === 'elf' ? 0.43 : 0.48, td = dw ? 0.42 : 0.33, topD = dark(k.top, 0.18), topL = pale(k.top, 0.18);
    this.hy = lg + 0.435; const rx = tw * 0.66, rz = td * 0.74, T = new Clay();
    // the torso stands on the hips; a flared hem or a skirt hides where the legs begin
    T.p(0, -0.03, 0, tw, 0.45, td, k.top, 0.34, 0.8).p(0, 0.34, 0, 0.2, 0.13, 0.19, dark(k.skin, 0.12)).c(0, 0.0, 0, tw * 0.525, 0.075, td * 0.56, '#6b4631', 0.97).p(0, -0.01, td * 0.55, 0.1, 0.095, 0.05, k.accent, 0.25).p(0, 0.31, 0, tw * 0.72, 0.08, td * 0.86, topL, 0.35).p(0, 0.09, td * 0.47, 0.055, 0.24, 0.045, topD, 0.25);
    if (k.skirt) T.c(0, -lg * 0.74, 0, rx * 1.08, lg * 0.8, rz * 1.12, k.pants, 0.68).c(0, -lg * 0.78, 0, rx * 1.12, 0.07, rz * 1.16, dark(k.pants), 0.98).c(0, -lg * 0.42, 0, rx * 0.95, 0.045, rz * 0.99, k.accent, 0.97); else T.c(0, -lg * 0.34, 0, rx, lg * 0.42, rz, k.top, 0.78).c(0, -lg * 0.36, 0, rx * 1.03, 0.05, rz * 1.03, topD, 0.98);
    const front = (k.skirt ? rz * 1.02 : rz * 0.94) + 0.01;
    if (k.apron) T.p(0, 0.07, td * 0.48, tw * 0.66, 0.25, 0.05, k.apron, 0.25, 0.86).p(0, -lg * 0.62, front, tw * 0.78, lg * 0.62 + 0.07, 0.05, k.apron, 0.25, 0.92, 1.06, -0.2).p(0, -lg * 0.32, front + 0.035, tw * 0.4, 0.1, 0.04, dark(k.apron), 0.25, 1, 1, -0.2).two(tw * 0.24, 0.28, td * 0.36, 0.06, 0.13, 0.06, dark(k.apron), 0.25);
    if (k.cape) T.p(0, -lg * 0.62, -td * 0.5 - 0.06, tw * 1.02, 0.42 + lg * 0.6, 0.09, k.cape, 0.3, 0.84, 1.2, 0.12).p(0, -lg * 0.66, -td * 0.5 - 0.09, tw * 1.24, 0.06, 0.11, dark(k.cape), 0.35).c(0, 0.27, -0.01, tw * 0.64, 0.12, td * 0.74, pale(k.cape, 0.08), 0.72);
    if (k.scarf) T.c(0, 0.25, 0, tw * 0.57, 0.14, td * 0.72, k.scarf, 0.84).p(0.1, 0.02, td * 0.62, 0.13, 0.27, 0.06, dark(k.scarf, 0.12), 0.3, 0.85, 1.1).p(0.1, -0.01, td * 0.63, 0.15, 0.05, 0.065, pale(k.scarf, 0.5), 0.25);
    if (k.extra) T.boxes(k.extra);
    this.torso.add(this.soft(T, true)); this.torso.position.y = lg;

    const s = k.skin, h = k.hair, cat = k.race === 'cat', D = new Clay(), elf = k.race === 'elf', seed = parseInt(h.slice(1), 16) + parseInt(k.top.slice(1), 16), hatK = k.hat ? { straw: 'straw', wide: 'explorer', cap: 'beret', hood: 'hood', band: 'none', flat: 'beret', flowers: 'flowers' }[k.hat] : 'none', show = HAT_HAIR[hatK];
    skull(D, s, !cat && !elf && k.hat !== 'hood');
    eyes(D, k.old ? 'smile' : cat ? 'bright' : k.skirt ? 'lash' : seed % 3 ? 'bright' : 'dot', k.ghost ? '#8fd8ff' : cat ? '#5fc86a' : ['#5a4030', '#4a7fae', '#4f8f5a', '#8a5a2f'][seed % 4], cat ? dark(h) : k.style === 'bald' && !k.beard ? dark(s, 0.4) : dark(h, 0.25), s);
    if (dw) D.o(0, 0.09, 0.32, 0.16, 0.14, 0.13, mix(s, '#e2483d', 0.2), 0.6);
    if (elf) D.two(0.37, 0.18, -0.05, 0.2, 0.13, 0.09, s, 0.35, 1, 1, 0, 0.45).two(0.48, 0.255, -0.06, 0.13, 0.085, 0.07, mix(s, '#e58f79', 0.3), 0.35, 1, 1, 0, 0.6);
    if (cat) D.o(0, 0.22, -0.04, 0.64, 0.4, 0.6, h).two(0.2, 0.52, -0.02, 0.24, 0.27, 0.16, h, 0.3, 0.25, 1, 0, -0.2).two(0.2, 0.54, 0.06, 0.14, 0.17, 0.04, '#f0a0a8', 0.3, 0.25, 1, 0, -0.2).p(0, 0.02, 0.27, 0.27, 0.12, 0.1, pale(s, 0.6), 0.4).p(0, 0.115, 0.32, 0.08, 0.05, 0.05, '#e58f79', 0.35).two(0.35, 0.04, 0.12, 0.14, 0.13, 0.1, pale(s, 0.3), 0.35, 1, 1, 0, 0.6).p(0, 0.45, 0.22, 0.08, 0.13, 0.12, dark(h, 0.3), 0.3).two(0.13, 0.46, 0.2, 0.06, 0.11, 0.12, dark(h, 0.3), 0.3);
    else { if (k.style === 'bald') D.p(0, 0.05, -0.23, 0.62, 0.24, 0.22, h, 0.36).two(0.3, 0.12, -0.06, 0.09, 0.22, 0.26, h, 0.36); hair(D, k.style, h, k.accent, q => show.includes(q)); }
    if (k.beard === 1) D.p(0, -0.05, 0.22, 0.28, 0.1, 0.14, h, 0.4); if (k.beard) faceDetail(D, k.beard > 1 ? 'beard' : 'moustache', s, h, k.accent);
    if (k.beard === 3) D.p(0, -0.34, 0.24, 0.36, 0.32, 0.17, h, 0.36, 1.1, 0.62).p(0, -0.43, 0.245, 0.19, 0.16, 0.14, dark(h, 0.16), 0.36, 1, 0.5).p(0, -0.36, 0.245, 0.21, 0.055, 0.17, k.accent, 0.3);
    if (k.hat && k.hat !== 'band') hat(D, hatK, k.hatC ?? '#c08a52', k.accent, k.style, h); D.oy = 0;
    if (k.hat === 'band') { const q = k.hatC ?? '#c08a52', f = HAIR_FIT[k.style] ?? { r: 0.365 }; D.c(0, 0.4, -0.03, f.r + 0.01, 0.08, f.r * 0.96 + 0.01, q, 1, 12).p(0.08, 0.2, -0.38, 0.1, 0.24, 0.07, dark(q), 0.3, 0.7, 1.1, 0.2, 0.2); }
    if (k.headExtra) D.boxes(k.headExtra);
    this.head.add(this.soft(D, true)); this.head.position.y = this.hy; this.head.rotation.x = -0.16;

    for (const [g, d] of [[this.armL, 1], [this.armR, -1]] as [THREE.Group, number][]) { const A = new Clay(); arm(A, k.apron && dw ? '#5b3a29' : s, { k: k.apron ? 'rolled' : k.skirt ? 'puff' : 'long', c: k.top, trim: k.accent }, d); g.add(this.soft(A)); g.position.set(d * (tw / 2 + 0.04), lg + 0.35, 0); }
    if (k.hold) { const m: THREE.Mesh = this.mesh(holdBoxes(k.hold, !!k.glow)); m.position.set(0, -0.37, 0.05); if (k.glow) m.material = glowMat; if (k.hold === 'staff') { m.rotation.x = -Math.PI / 2; m.position.set(0, -0.32, 0.1); } this.armR.add(m); }
    if (!k.ghost) {
      const L = new Clay(); leg(L, { legs: 'trousers', legsColor: k.skirt ? dark(k.pants, 0.4) : k.pants, shoes: 'boots', shoesColor: k.skirt ? '#6e4636' : '#54392f', skin: s }, false, 0.49 - lg); const m = this.soft(L), n = m.clone(); this.legL.add(m); this.legR.add(n);
    } else this.torso.add(this.soft(new Clay().p(0, -0.24, 0, 0.42, 0.28, 0.28, k.pants, 0.4, 1.1, 0.9).p(0, -0.42, -0.02, 0.3, 0.24, 0.22, dark(k.pants, 0.1), 0.4, 1, 0.7).p(0, -0.58, -0.06, 0.18, 0.2, 0.15, dark(k.pants, 0.2), 0.4, 1, 0.4)));
    this.legL.position.set(tw / 4, lg, 0); this.legR.position.set(-tw / 4, lg, 0);
    if (cat) { this.tail = new THREE.Group(); this.tail.add(this.soft(new Clay().p(0, -0.05, -0.16, 0.11, 0.11, 0.34, h, 0.35).p(0, -0.02, -0.34, 0.11, 0.32, 0.12, h, 0.35, 1, 1, -0.15).p(0, 0.24, -0.37, 0.13, 0.15, 0.14, pale(h, 0.6), 0.4))); this.tail.position.set(0, lg + 0.06, -td / 2); this.body.add(this.tail); }
    this.body.add(this.torso, this.head, this.armL, this.armR, this.legL, this.legR); this.root.add(this.body);
    const z = k.size ?? 1, kid = z < 0.9, LS = k.ghost ? 1 : dw ? 1.12 : kid ? 1.08 : 1.224, TS = kid ? 1 : 1.08, up = lg * (LS - 1), hs = kid ? 0.92 : dw ? 0.86 : k.race === 'cat' ? 0.8 : 0.75; // children keep a child's head
    this.legL.scale.y = this.legR.scale.y = LS; this.legL.position.y = this.legR.position.y = this.torso.position.y = lg + up; this.torso.scale.y = TS; for (const g of [this.armL, this.armR]) { g.position.y = lg + up + 0.35 * TS; g.children[0].scale.y = kid ? 1 : 1.12; if (g.children[1]) g.children[1].position.y *= kid ? 1 : 1.12; }
    if (this.tail) this.tail.position.y += up; this.leg = lg + up; this.hy += up + 0.435 * (TS - 1); this.head.position.y = this.hy; this.head.scale.set(hs * 0.97, hs, hs); this.root.scale.setScalar(z); this.height = (this.hy + 0.78 * hs) * z;
  }
  private soft(k: Clay, shadow = false): THREE.Mesh { return this.wrap(k.geometry(), shadow); }
  private mesh(b: Box[], shadow = false): THREE.Mesh { return this.wrap(geo(b), shadow); }
  private wrap(g: THREE.BufferGeometry, shadow: boolean): THREE.Mesh { this.geos.push(g); const m = new THREE.Mesh(g, this.look.ghost ? ghostly : actorMat); m.castShadow = shadow && !this.look.ghost; m.receiveShadow = !this.look.ghost; return m; }

  pose(dt: number, m: Mover) {
    const k = Math.min(1, m.speed / 1.6), s = Math.sin(m.phase) * k, t = m.t, e = Math.min(1, dt * 12), sit = (m.pose === 'sit' || m.pose === 'sleep') && k < 0.2;
    let aL = -s * 0.75, aR = s * 0.6 - 0.08, zL = 0.08, zR = -0.08, yR = 0, tx = k * 0.07, ty = 0, hx = 0, lL = s * 0.8, lR = -s * 0.8, y = Math.abs(Math.cos(m.phase)) * 0.05 * k + Math.sin(t * 2.1) * 0.008;
    if (k < 0.2) switch (m.pose) {
      case 'talk': aR = -0.75 + Math.sin(t * 5.2) * 0.3; yR = 0.3; zR = -0.25 - Math.max(0, Math.sin(t * 2.3)) * 0.3; aL = -0.25 + Math.sin(t * 3.1) * 0.12; hx = Math.sin(t * 5) * 0.05; break;
      case 'hammer': { const u = (t * 1.1) % 1, up = u < 0.55 ? u / 0.55 : 1 - Math.min(1, (u - 0.55) / 0.13); aR = -0.5 - up * 1.9; aL = -0.8; tx = 0.2 - up * 0.22; hx = 0.25; break; }
      case 'stir': aR = -0.95 + Math.sin(t * 3) * 0.18; yR = Math.cos(t * 3) * 0.35; aL = -0.5; tx = 0.1; hx = 0.2 + Math.sin(t * 0.8) * 0.08; break;
      case 'read': aR = -1.2; yR = 0.45; aL = -1.15 + Math.max(0, Math.sin(t * 0.9) - 0.93) * 6; hx = 0.3 + Math.sin(t * 0.5) * 0.05; break;
      case 'fish': aR = -0.95 + Math.sin(t * 0.9) * 0.05 - Math.max(0, Math.sin(t * 0.37) - 0.96) * 14; aL = -0.7; hx = 0.1; break;
      case 'sweep': aR = -0.55 + Math.sin(t * 3.4) * 0.35; yR = 0.3; aL = -0.7 + Math.sin(t * 3.4) * 0.3; ty = Math.sin(t * 3.4) * 0.16; tx = 0.12; hx = 0.15; break;
      case 'sit': lL = -1.5; lR = -1.4; aL = -0.55; aR = -0.6 + Math.sin(t * 1.3) * 0.05; tx = 0.06; hx = Math.sin(t * 0.6) * 0.06; break;
      case 'sleep': lL = -1.5; lR = -1.45; aL = aR = -0.4; tx = 0.18; hx = 0.42 + Math.sin(t * 1.1) * 0.06; break;
    }
    if (this.look.hold === 'staff' && !sit) { aR = -0.28 + s * 0.2; zR = -0.16; }
    if (m.wave > 0) { aL = -2.75; zL = 0.35 + Math.sin(t * 13) * 0.38; hx = -0.06; }
    if (sit) y -= this.leg - 0.13; if (this.look.ghost) y += 0.42 + Math.sin(t * 1.7) * 0.09;
    const f = k > 0.2 || m.pose === 'hammer' ? 1 : e;
    for (const [g, x, z] of [[this.armL, aL, zL], [this.armR, aR, zR], [this.legL, lL, 0], [this.legR, lR, 0]] as [THREE.Group, number, number][]) { g.rotation.x += (x - g.rotation.x) * f; g.rotation.z += (z - g.rotation.z) * (m.wave > 0 ? Math.min(1, e * 2) : e); }
    this.armR.rotation.y += (yR - this.armR.rotation.y) * e; this.torso.rotation.x += (tx - this.torso.rotation.x) * e; this.torso.rotation.y += (ty - this.torso.rotation.y) * e; this.body.position.y += (y - this.body.position.y) * (sit ? e : Math.min(1, e * 3));
    this.head.rotation.x += (hx - 0.16 - this.head.rotation.x) * e; this.head.rotation.y += (m.headYaw - this.head.rotation.y) * Math.min(1, dt * 7);
    if (this.tail) this.tail.rotation.set(sit ? 0.3 : 0, Math.sin(t * 1.9) * 0.45, 0);
  }
  dispose() { for (const g of this.geos) g.dispose(); }
}

/** Cats and the dog. */
export class Pet {
  root = new THREE.Group(); body = new THREE.Group(); height: number; private geos: THREE.BufferGeometry[] = [];
  private trunk = new THREE.Group(); private head = new THREE.Group(); private tail = new THREE.Group(); private a = new THREE.Group(); private b = new THREE.Group(); private dog: boolean;
  constructor(dog: boolean, fur: string, patch: string, collar: string | null) {
    this.dog = dog; const L = dog ? 0.24 : 0.16, len = dog ? 0.62 : 0.46, w = dog ? 0.3 : 0.24, h = dog ? 0.27 : 0.2, d = dark(fur, 0.15), white = '#fff6e0';
    const put = (g: THREE.Group, bx: Box[], sh = false) => { const q = geo(bx); this.geos.push(q); const m = new THREE.Mesh(q, actorMat); m.castShadow = sh; m.receiveShadow = true; g.add(m); };
    put(this.trunk, [[-w / 2, 0, -len / 2, w, h, len, fur], [-w / 2 - 0.01, h * 0.45, -len / 2 + 0.06, w + 0.02, h * 0.58, len * 0.4, patch], [-w / 2 + 0.03, -0.02, len / 2 - 0.16, w - 0.06, h * 0.7, 0.18, white]], true); this.trunk.position.y = L;
    const S = dog ? 0.32 : 0.28, H2 = dog ? 0.28 : 0.23, hd: Box[] = [[-S / 2, 0, -0.1, S, H2, 0.26, fur], [-S / 2 + 0.03, H2 * 0.42, 0.16, 0.06, 0.08, 0.02, dog ? '#2a2030' : '#2f6b3b'], [S / 2 - 0.09, H2 * 0.42, 0.16, 0.06, 0.08, 0.02, dog ? '#2a2030' : '#2f6b3b']];
    if (dog) hd.push([-0.1, 0, 0.14, 0.2, 0.14, 0.16, white], [-0.045, 0.1, 0.28, 0.09, 0.07, 0.04, '#2a2030'], [-S / 2 - 0.07, 0.04, -0.06, 0.09, 0.22, 0.15, patch], [S / 2 - 0.02, 0.04, -0.06, 0.09, 0.22, 0.15, patch], [-0.03, -0.05, 0.24, 0.07, 0.08, 0.03, '#e58f79']);
    else hd.push([-S / 2, H2, -0.06, 0.09, 0.1, 0.08, patch], [S / 2 - 0.09, H2, -0.06, 0.09, 0.1, 0.08, patch], [-0.07, 0.01, 0.15, 0.14, 0.08, 0.03, white], [-0.02, 0.07, 0.17, 0.04, 0.03, 0.02, '#e58f79']);
    if (collar) hd.push([-S / 2 + 0.01, -0.05, -0.09, S - 0.02, 0.07, 0.2, collar], [-0.035, -0.1, 0.1, 0.07, 0.07, 0.03, '#ffce5c']);
    put(this.head, hd, true); this.head.position.set(0, L + h * (dog ? 0.85 : 0.7), len / 2 + 0.04);
    put(this.tail, dog ? [[-0.045, 0, -0.1, 0.09, 0.26, 0.1, fur], [-0.05, 0.22, -0.1, 0.1, 0.09, 0.1, white]] : [[-0.035, -0.03, -0.24, 0.07, 0.07, 0.26, d], [-0.035, 0, -0.3, 0.07, 0.24, 0.07, d], [-0.04, 0.2, -0.305, 0.08, 0.08, 0.08, patch]]); this.tail.position.set(0, L + h * 0.8, -len / 2);
    const lw = dog ? 0.09 : 0.07, fx = w / 2 - lw / 2 - 0.01, fz = len / 2 - 0.07, leg = (x: number, z: number): Box[] => [[x - lw / 2, -L, z - lw / 2, lw, L + 0.03, lw, d], [x - lw / 2 - 0.005, -L, z - lw / 2, lw + 0.01, 0.06, lw + 0.03, white]];
    put(this.a, [...leg(fx, fz), ...leg(-fx, -fz)]); put(this.b, [...leg(-fx, fz), ...leg(fx, -fz)]); this.a.position.y = this.b.position.y = L;
    this.body.add(this.trunk, this.head, this.tail, this.a, this.b); this.root.add(this.body); this.height = dog ? 0.95 : 0.75;
  }
  pose(dt: number, m: Mover) {
    const k = Math.min(1, m.speed / 1.6), s = Math.sin(m.phase * 1.5) * k * 0.6, e = Math.min(1, dt * 9), sit = m.pose === 'sit' && k < 0.2;
    this.a.rotation.x = s; this.b.rotation.x = -s; this.body.rotation.x += ((sit ? -0.42 : 0) - this.body.rotation.x) * e; this.body.position.y += ((sit ? -0.02 : Math.abs(s) * 0.05) - this.body.position.y) * e;
    this.tail.rotation.y = Math.sin(m.t * (this.dog ? (m.wave > 0 || k > 0.2 ? 16 : 6) : 1.7)) * (this.dog ? 0.6 : 0.4); this.tail.rotation.x = this.dog ? -0.5 : sit ? 0.5 : 0;
    this.head.rotation.x += ((sit ? 0.36 : Math.sin(m.t * 1.4) * 0.05) - this.head.rotation.x) * e; this.head.rotation.y += (m.headYaw - this.head.rotation.y) * e;
  }
  dispose() { for (const g of this.geos) g.dispose(); }
}

/* ---------- little pictures over heads ---------- */
export type Emote = 'dots' | 'heart' | 'bang' | 'quest' | 'note' | 'zzz' | 'drop' | 'fish' | 'bread' | 'sun' | 'gem' | 'laugh' | 'flame';
export const ART: Record<Emote, string[]> = {
  dots: ['.....', '.....', 'n.n.n', '.....', '.....'], heart: ['.r.r.', 'rRrrr', 'rrrrr', '.rrr.', '..r..'], bang: ['..o..', '..o..', '..o..', '.....', '..o..'], quest: ['nyYyn', 'nyYyn', 'nyyyn', '.nnn.', 'nyYyn'],
  note: ['..bbb', '..b.b', '..b.b', 'bbbbb', 'bb.b.'], zzz: ['nnnn.', '..n..', '.n...', 'nnnn.', '.....'], drop: ['..b..', '.bbb.', 'bBbbb', 'bBbbb', '.bbb.'], fish: ['.....', 'b.bb.', 'bbbob', 'b.bb.', '.....'],
  bread: ['.....', '.ww.w', 'wWwWw', 'wwwww', '.....'], sun: ['y.y.y', '.yyy.', 'yyYyy', '.yyy.', 'y.y.y'], gem: ['.....', '.ccc.', 'cCccc', '.ccc.', '..c..'], laugh: ['n...n', '.....', 'rrrrr', '.rrr.', '.....'], flame: ['..o..', '.oo..', '.oyo.', 'oyYyo', '.oyo.'],
};
const INK: Record<string, string> = { n: '#2c2b42', r: '#e2483d', R: '#ffb0a0', o: '#e8733c', y: '#ffb52e', Y: '#fff1a8', b: '#3f7fd0', B: '#a8dcff', w: '#b8773e', W: '#ecc07a', c: '#38b8d0', C: '#d8fbff' };
const emoteGeo = new Map<Emote, THREE.BufferGeometry>();
export function emoteShape(k: Emote) {
  let g = emoteGeo.get(k); if (g) return g;
  const P = 0.1, bx: Box[] = [];
  if (k !== 'quest') bx.push([-0.36, 0.1, -0.03, 0.72, 0.62, 0.06, '#fff6e0'], [-0.3, 0.04, -0.03, 0.6, 0.74, 0.06, '#fff6e0'], [-0.08, -0.06, -0.03, 0.16, 0.12, 0.06, '#fff6e0'], [-0.03, -0.13, -0.03, 0.08, 0.08, 0.06, '#fff6e0']);
  ART[k].forEach((r, j) => [...r].forEach((q, i) => { if (INK[q]) bx.push([(i - 2.5) * P, 0.56 - j * P, 0.02, P, P, 0.04, INK[q]]); }));
  emoteGeo.set(k, g = geo(bx)); return g;
}

/* =============================== the cast =============================== */
type Talk = string[]; // boxes shown one after another
export interface Quest { need?: ItemId; n?: number; ready?: (g: Game) => boolean; label: string; ask: Talk; yes: string; wait: string; done: Talk; pay: Partial<Record<ItemId, number>>; toast: string }
export interface Person {
  id: string; name: string; look: Look; work: Work; likes: ItemId[]; icon: Emote;
  intro: Talk; hi: [string[], string[], string[]]; chat: [Talk[], Talk[], Talk[]]; menu: string[];
  rain: string; night: string; hurt: string; boss: Record<string, string>; lit: [string, string]; after: string; bye: string[]; love: string; thanks: string; door: string;
  top: { lines: Talk; cards?: string[]; give?: Partial<Record<ItemId, number>> }; quest: Quest; shop?: (g: Game, bond: number) => Offer[]; shopName?: string;
}
export const CAST: Person[] = [
  {
    id: 'nessa', name: 'Nessa', work: 'stir', icon: 'heart', likes: ['mushroom', 'lumi_tea', 'berries'],
    look: { race: 'human', skin: '#d9a283', hair: '#eceaf2', style: 'bun', old: true, top: '#4f8f72', pants: '#6a5a86', accent: '#ffce5c', skirt: true, apron: '#f1e6cf', cape: '#3d6f63', hold: 'ladle', size: 0.95 },
    intro: ['You walk like a person who fell off something tall. Sit. I am Nessa. I fix people.', 'I also remember things. Fixing pays better. Nobody pays for either.'],
    hi: [['Show me your hands. Hm. Still ten fingers. Good start.', 'If it hurts, tell me. If it hurts and you are proud, tell me twice.'], ['There you are. I left a spoon out for you. Not a word about it.', 'You look taller. Or I look shorter. Either way, sit.'], ['Child. I saved you the good chair. Dov has been sulking on the floor since noon.', 'I heard your boots and put the kettle on. I know your left foot by now.']],
    chat: [
      [['My shelf has forty jars. Thirty-nine are medicine.', 'The last one is jam. It is the one that works.'], ['The Dark came quietly, you know. First we lost the far hill. Then the word for it.'], ['Berries for the blood, mushrooms for the nerves. Never the other way. Ask my first husband.']],
      [['When a light goes out, people say it died. A flame is not a cat. It only went somewhere.'], ['I delivered half this village. The other half is from out of town.'], ['Your little light sits with my patients at night. She thinks I am asleep. I am old, not blind.']],
      [['I used to count the ones we lost. These days I count bowls at supper. It is a better sum.'], ['There was a beacon keeper, long ago. Always burnt the porridge. You hold a spoon the same way.'], ['If I forget your name one day, tell it to me again. Do not look sad when you do it.']]],
    menu: ['What else, child?', 'Go on. The pot can wait.'],
    rain: 'Rain. My knee said so on Tuesday. My knee should run the village.', night: 'Late, is it? Old people do not sleep. We only close our eyes to be polite.', hurt: 'You are leaking. No, do not explain. Sit down before you fall down.',
    boss: { warden: 'The bell at the Keep is quiet. I slept until noon. I have not done that since I was nine.', widow: 'They say the Widow let go. Good. Holding on is hard work. I hope she rests.', dragon: 'A dragon. You fought a dragon, and you come here with your boots untied.' },
    lit: ['Two fires on the hills now. My shadow has company.', 'So many lights. I can see the wrinkles again. Mine, sadly.'], after: 'It is finished, and you still came for soup. That is how I know you are well.',
    bye: ['Eat something. That is a prescription.', 'Off you go. Bring the fingers back.'], love: 'For me? Hush. I have something in my eye. It is happiness. It stings.', thanks: 'Kind of you. It will go in a jar. Most things do.', door: '(She does not open her eyes.) Is anyone bleeding? No? Then it is a morning problem.',
    top: { lines: ['Sit. I made two cups. One was for my daughter, the year the sea came up.', 'I have poured it every night since. Tonight I would like somebody to drink it.'], cards: ['You drink the tea. It is much too sweet.', 'Nessa talks until the candle is gone, about a girl who collected snail shells.', 'In the morning she washes both cups, and puts them on the same shelf.'], give: { lumi_tea: 4 } },
    quest: { need: 'mushroom', n: 5, label: 'About those mushrooms', ask: ['Everybody came home thin and grey. I want to make the stew my mother made.', 'Bring me 5 mushrooms. The ugly ones have the most flavour. Like my family.'], yes: 'Good. And smell them first. If they smell of feet, that is correct.', wait: 'Five mushrooms, child. I can hear the pot being disappointed.', done: ['Oh, that is the smell. That is the kitchen on Rook Lane.', 'Look at them. Dov is putting flowers on people. This is what stew does.'], pay: { moon_stew: 2 }, toast: 'The village is wearing flowers' },
    shopName: 'Food and tonics', shop: () => [{ give: { coin: 6 }, get: 'lumi_tea', n: 1 }, { give: { coin: 8 }, get: 'moon_stew', n: 1 }, { give: { coin: 3 }, get: 'apple', n: 2 }, { give: { coin: 2 }, get: 'seed_puffwheat', n: 3 }, { give: { coin: 4 }, get: 'seed_emberpepper', n: 2 }, { give: { sunroot: 3 }, get: 'coin', n: 6 }, { give: { honey: 2 }, get: 'coin', n: 8 }, { give: { coin: 4 }, get: 'seed_pumpkin', n: 2 }, { give: { coin: 4 }, get: 'seed_frostberry', n: 2 }, { give: { coin: 5 }, get: 'berry_pie', n: 1 }, { give: { berries: 6 }, get: 'coin', n: 4 }, { give: { mushroom: 4 }, get: 'coin', n: 4 }],
  },
  {
    id: 'brannoc', name: 'Brannoc', work: 'hammer', icon: 'flame', likes: ['coal', 'iron', 'moon_stew'],
    look: { race: 'dwarf', skin: '#d6a07a', hair: '#b5532a', style: 'bald', beard: 3, top: '#7a3b2a', pants: '#4b4a5c', accent: '#ffce5c', apron: '#5b3a29', hold: 'hammer', headExtra: [[-0.23, 0.38, 0.24, 0.19, 0.08, 0.09, '#b5532a'], [0.04, 0.38, 0.24, 0.19, 0.08, 0.09, '#b5532a'], [0.1, 0.5, 0.14, 0.12, 0.05, 0.08, '#8a6350']] },
    intro: ['Mind the sparks! Ah. You are the one who lit the hill. I am Brannoc. If it cuts, I made it.', 'My forge was cold for years. Today it coughed. I coughed too. That was smoke, not crying.'],
    hi: [['What did you break? Everybody who comes to me has broken something.', 'Speak up! Forty years of hammering. I hear in capital letters.'], ['Ha! You again. The anvil was asking about you. It says "ding". It means well.', 'Show me the edge on that thing. Hm. You cut wood with it. I will pretend I did not see.'], ['Get in here, you walking disaster. I made you a stool. It holds anything. I tested it with me.', 'My favourite customer! Do not tell the others. There are no others. Still.']],
    chat: [
      [['Copper is soft, honest metal. It tells you when you are wrong. It bends.', 'Iron lets you be wrong for an hour. Then it tells everybody.'], ['Want copper? Orange freckles in the grey rock. Bring a pick. Do not lick it. I had to say that once.'], ['A torch keeps the small things away. The large things like it. They can read by it.']],
      [['Cores, now. Put an ember in a sword and it stays angry for you. Saves you the effort.'], ['My father said a good hammer outlives three smiths. He was the second. I try not to do sums.'], ['Your glowing friend asked me if fire gets lonely. I said it gets hungry. She did not laugh.']],
      [['I do not make swords so people can fight. I make them so people can come home.', 'Same sword. Better reason.'], ['When the Dark came I hid under the anvil. There. Now you know. Pass me the tongs.'], ['I made a spoon last week. First thing in years that is not for hitting. It is an awful spoon.']]],
    menu: ['What else? The iron is getting ideas.', 'Go on, then.'],
    rain: 'Rain on a forge roof. Best sound there is. Do not tell my hammer.', night: 'I work at night when I cannot sleep. The neighbours also cannot sleep. We are close.', hurt: 'You are full of holes! I fix metal, not people. Nessa! NESSA! ...She heard.',
    boss: { warden: 'You beat the Warden? In THAT? With THAT? Sit. I need to improve everything you own.', widow: 'Salt ruins steel, you know. Whatever you did on that ship, dry the blade after.', dragon: 'Dragon scale! Do you know what that does to a hammer? Neither do I! I cannot wait!' },
    lit: ['Second beacon, eh? I felt it. The whole forge took a breath.', 'Beacons all over the hills. I may have to wash my window.'], after: 'No more Dark. So. Ploughs, hinges, cooking pots. Ha. Best orders I ever had.',
    bye: ['Go hit something. Not a tree. Trees did nothing.', 'Come back in one piece, or in pieces I can weld.'], love: 'You carried this all the way here? For me? ...Smoke. It is very smoky today.', thanks: 'Hm. I will hammer it into something. Everything is something, if you hammer it.', door: '(In his sleep) CLOSED! ...Is it on fire? No? THEN CLOSED!',
    top: { lines: ['Hold still. I need your hand. No, flat. Hm. Thought so. The grip was a finger too wide.', 'I have been making this at night. It is iron, and balanced for you. It will not fit anybody else.'], give: { sword_iron: 1, core_ember: 1 } },
    quest: { need: 'iron', n: 4, label: 'About that hammer', ask: ['See this hammer? My father\'s. The Dark got in it. It rings flat, like a sad pan.', 'Bring me 4 iron and I can wake it up. The pale specks, deep in the stone.'], yes: 'Good! Dig low. Iron is shy.', wait: 'Four iron. Low down in the rock. The hammer is being very brave about it.', done: ['Stand back. ...LISTEN to that! That is his ring! That is my father\'s hammer!', 'Take this ember core. It jumped out of the fire when I hit it. I think it wants to see the world.'], pay: { core_ember: 1 }, toast: 'Brannoc\'s hammer burns again' },
    shopName: 'Metal and tools', shop: (g, b) => { const o: Offer[] = [{ give: { coin: 8 }, get: 'copper', n: 3 }, { give: { coin: 6 }, get: 'coal', n: 4 }, { give: { copper: 3, coin: 6 }, get: 'sword_copper', n: 1 }, { give: { copper: 3, coin: 6 }, get: 'pick_copper', n: 1 }, { give: { copper: 2, coin: 3 }, get: 'helm_copper', n: 1 }, { give: { copper: 3, coin: 5 }, get: 'armor_copper', n: 1 }, { give: { copper: 2, coin: 4 }, get: 'legs_copper', n: 1 }, { give: { copper: 1, coin: 3 }, get: 'boots_copper', n: 1 }]; if (b >= 2 || g.save.lit.length > 1) o.push({ give: { coin: 16 }, get: 'iron', n: 3 }, { give: { iron: 5, coin: 14 }, get: 'pick_iron', n: 1 }); o.push({ give: { bone: 4 }, get: 'coin', n: 6 }, { give: { gel: 5 }, get: 'coin', n: 5 }); return o; },
  },
  {
    id: 'dov', name: 'Dov', work: 'fish', icon: 'fish', likes: ['berry_pie', 'fiber', 'lantern'],
    look: { race: 'human', skin: '#c98d68', hair: '#dcdfe8', style: 'short', beard: 2, top: '#e0a63a', pants: '#3a5680', accent: '#d8473a', hat: 'straw', hatC: '#ecd08e', hold: 'rod', extra: [[0.24, -0.06, -0.12, 0.12, 0.2, 0.24, '#8a3b4a'], [0.25, -0.03, -0.1, 0.13, 0.14, 0.2, '#fff6e0']] },
    intro: ['Name? Cargo? Sorry. Old habit. I ran a harbour, before the sea ran it. I am Dov.', 'Now I fish, and I trade, and I write both down. Page one says: "Wet." I stand by it.'],
    hi: [['Afternoon. Or morning. My clock is a fish, and it has stopped.', 'You are number fourteen in the ledger today. Eleven of those were gulls.'], ['There you are. I had you down as "late". I will change it to "worth it".', 'Sit on the crate. Not that crate. That one bites.'], ['I gave you your own page in the ledger. It is mostly the word "again". I like writing it.', 'My friend! Quick, tell me something the fish do not know.']],
    chat: [
      [['The trick to fishing is to look like you do not care. I practised on people first.'], ['Every ship that left my harbour is in this book. I still leave a line open for when they return.'], ['Arrows, wool, pie. A man who sells three things is never wrong. Only out of stock.']],
      [['I once wrote down every wave for a whole day. Four thousand and nine. The last one was lovely.'], ['The night the tallest beacon went dark I was looking right at it. It did not go out. It jumped.', 'I wrote "it jumped" in the ledger. People laughed. I did not cross it out.'], ['Biscuit the cat owes me nineteen fish. I have it in writing. She signed with a paw.']],
      [['The ledger has a column for losses. I filled it. So I turned the book around and began at the back.', 'This side is for what came home.'], ['I was going to leave, you know. I had my bag packed for the sea. Then your light came up.'], ['You ever want company and no talking, sit by me. I am very good at no talking.', 'I could talk about it for hours.']]],
    menu: ['Anything else for the ledger?', 'Next item?'],
    rain: 'The sea fell up and is coming down again. I will allow it.', night: 'Best fishing is at night. The fish cannot see how bad I am.', hurt: 'You are red on page twelve. That is my good page. Go and see Nessa.',
    boss: { warden: 'Warden of the Keep: "closed account". I wrote it in my best hand.', widow: 'Her ship was the Marigold. I had it down as "delayed". Now I can finish that line. Thank you.', dragon: 'Under "dragon" I wrote "no longer". Then I had a little lie down.' },
    lit: ['Two beacons. A sailor could find north again. If he had a boat. If he had a sea he trusted.', 'With this many lights, somebody may even sail home.'], after: 'I filled the last line today. Then I bought a new ledger. Page one says: "Sunny."',
    bye: ['Signed out. Mind the step.', 'Safe tide. Or safe grass. Whatever you walk on.'], love: '"Gift. From a friend." I have not used those words in years. Look, I underlined it.', thanks: 'Received, one item, with thanks. I will find it a line.', door: '(Half asleep) Harbour opens at sunrise. The harbour is me.',
    top: { lines: ['I want to show you something, but it only works before dawn. Bring a coat.'], cards: ['Dov rows out in a boat the size of a bathtub. Neither of you says a word.', 'Below the water, for one minute, the old harbour lights are still on.', '"Every morning," says Dov. "I thought somebody else should know."'], give: { coin: 40, berry_pie: 2 } },
    quest: { need: 'fiber', n: 8, label: 'About that net', ask: ['My net has a hole. The hole has a hole. The fish use it as a door, and never wipe their feet.', 'Bring me 8 fiber and I will mend it. Tall grass is full of the stuff.'], yes: 'Marked down as "promised". I underline those.', wait: 'Eight fiber. The fish have started waving at me.', done: ['Watch this knot. My mother\'s knot. There. No more door.', 'Caught three before you even sat down! One looked surprised. They all do, a bit.'], pay: { coin: 18, arrow: 12 }, toast: 'Dov has fish on the line at last' },
    shopName: 'Dov\'s crate', shop: () => [{ give: { horn: 1 }, get: 'coin', n: 6 }, { give: { stinger: 2 }, get: 'coin', n: 7 }, { give: { hide: 3 }, get: 'coin', n: 9 }, { give: { coin: 5, hide: 1 }, get: 'helm_leather', n: 1 }, { give: { coin: 8, hide: 2 }, get: 'armor_leather', n: 1 }, { give: { coin: 6, hide: 1 }, get: 'legs_leather', n: 1 }, { give: { coin: 4, hide: 1 }, get: 'boots_leather', n: 1 }, { give: { coin: 4 }, get: 'arrow', n: 8 }, { give: { coin: 5 }, get: 'wool', n: 2 }, { give: { coin: 5 }, get: 'berry_pie', n: 1 }, { give: { coin: 3 }, get: 'fiber', n: 4 }, { give: { coin: 9 }, get: 'lantern', n: 1 }, { give: { wood: 12 }, get: 'coin', n: 4 }, { give: { wool: 3 }, get: 'coin', n: 6 }],
  },
  {
    id: 'idris', name: 'Idris', work: 'read', icon: 'sun', likes: ['apple', 'light_shard', 'glass'],
    look: { race: 'human', skin: '#8a5a3c', hair: '#2c2230', style: 'curly', top: '#2f9a94', pants: '#8f7b52', accent: '#ffce5c', scarf: '#d8573f', hold: 'book', headExtra: [[-0.4, 0.42, -0.3, 0.8, 0.08, 0.6, '#6b4631'], [-0.25, 0.39, 0.3, 0.22, 0.17, 0.09, '#ffce5c'], [0.03, 0.39, 0.3, 0.22, 0.17, 0.09, '#ffce5c'], [-0.205, 0.425, 0.36, 0.13, 0.1, 0.05, '#8fe3ff'], [0.075, 0.425, 0.36, 0.13, 0.1, 0.05, '#8fe3ff']], extra: [[-0.2, -0.04, -0.38, 0.4, 0.36, 0.22, '#8a5f43'], [-0.3, 0.29, -0.37, 0.6, 0.13, 0.15, '#ecd08e'], [-0.33, 0.31, -0.35, 0.05, 0.09, 0.11, '#e2483d'], [0.28, 0.31, -0.35, 0.05, 0.09, 0.11, '#e2483d']] },
    intro: ['Do not move! ...Thank you. I was drawing that tree and you were the only thing giving it scale.', 'Idris. I map places. I have been lost in nearly all of them, which is how you get the detail.'],
    hi: [['You came from the south. Your left boot says so. I read boots.', 'Are we here? Good. I had us a little to the right.'], ['You! Tell me what is behind the hill. Slowly. With hand movements.', 'I named a puddle after you. It dried up. I named a second puddle.'], ['My favourite landmark! It walks, it talks, it owes me a pencil.', 'I drew the whole valley today, and there you are, by the well. I always put you in now.']],
    chat: [
      [['A map is a letter to somebody who is not lost yet.'], ['Rule one: mark the water. Rule two: mark the way home.', 'Rule three: I forget. That is why there is a rule two.'], ['The old islands are not gone. They grew together, like toes. Do not quote me on toes.']],
      [['I once walked under the Hollow Keep. There is a second staircase nobody uses. Nobody alive, that is.'], ['Every beacon sits on a line. I drew them all. The lines meet at one tower no map has a name for.', 'I asked your little light about it. She changed the subject to clouds. She is terrible at it.'], ['Jump off high things with a glider. Without a glider, also jump, but only once.']],
      [['I used to leave before people learned my name. It saves time. It saves nothing else.'], ['You know why I draw the coast first? It is the part that says: you can stop here.'], ['I found an old sketch of mine. A tower, and somebody waving from the top.', 'I never knew who. I waved back.']]],
    menu: ['Where to next?', 'Ask me another. Not about north.'],
    rain: 'Quick, hold this over my ink! Your hand is fine. Your hand will dry.', night: 'I map stars at night. They are the only things that stay where I put them.', hurt: 'You are bleeding on the legend. No, it improves it. Still, go and see Nessa.',
    boss: { warden: 'So the Keep is empty? Then I can finish the east wing! I left it as "here be NO".', widow: 'A ship that never moved, and I still drew it in three places. She was looking for the way home.', dragon: 'I had a small drawing of a dragon there. I have changed it to a picnic.' },
    lit: ['Two lit! With two points I can draw a line. With three I become unbearable.', 'The map has more colour than paper now. I ran out of green!'], after: 'The map is finished. I hate it. Quick, walk somewhere strange, I will be right behind you.',
    bye: ['Go that way! Or that way. Both are correct if you write it down.', 'If you find an edge, wave.'], love: 'Oh! This is going on the map. Right here. "Here, somebody was kind."', thanks: 'Useful! I will put it in the bag, and never find it again.', door: '(Mumbling) If you can read this blanket, you are not lost. Good night.',
    top: { lines: ['I finished it. The good map. Every hill you lit. I wanted a title, and only one fit.', 'It says: "Drawn by Idris. Walked by a friend." I marked some places you missed. Go and be surprised.'], give: { glider: 1, coin: 20 } },
    quest: { ready: g => (g.save.seen?.length ?? 0) >= 8, label: 'About the blank map', ask: ['My map has a big white hole, and a goose sat on my good shoes, so I cannot go and fill it.', 'See places for me. Any places. When 8 are on your map, come back and tell me about them.'], yes: 'Eight. With your own eyes. I will sharpen this.', wait: 'Have you seen 8 places yet? The white part of the map keeps looking at me.', done: ['Wait, wait. Slower. The ruin was LEFT of the river? I had it as a cow!', 'Finished. Take my glider. I only ever used it to keep the rain off lunch.'], pay: { glider: 1 }, toast: 'Idris drew you on the map' },
    shopName: 'Travel things', shop: () => [{ give: { coin: 45 }, get: 'glider', n: 1 }, { give: { coin: 3 }, get: 'torch', n: 4 }, { give: { coin: 4 }, get: 'apple', n: 3 }, { give: { sand: 10 }, get: 'coin', n: 3 }, { give: { light_shard: 1 }, get: 'coin', n: 4 }],
  },
  {
    id: 'bruna', name: 'Bruna', work: 'stir', icon: 'bread', likes: ['wool', 'berry_pie', 'cooked_mushroom'],
    look: { race: 'dwarf', skin: '#e0ab88', hair: '#c0492a', style: 'braids', top: '#d9a441', pants: '#7a3f52', accent: '#7fc4d6', skirt: true, apron: '#fff1dc', hold: 'ladle' },
    intro: ['SIT before you fall over! I am Bruna. If it is warm and in a bowl, it is mine.', 'You are thin. Do not argue. I have seen brooms with more on them.'],
    hi: [['Hungry? That was not a question. It was a diagnosis.', 'Wipe your feet! There is no floor yet, but there will be.'], ['There is my good eater! Everybody else says "just a little". Cowards.', 'You smell of adventure. That is not praise. There is a bucket.'], ['Come here, you. Hug first, food second. That is the only law in my kitchen.', 'I burned a loaf thinking about you out there. You owe me a loaf and I owe you nine.']],
    chat: [
      [['Secret of a good stew: stop looking at it. Same as men.'], ['Mushrooms are free, and they come up in the dark. I respect that in a vegetable.'], ['Torvald eats with tiny tongs so he gets no dust on his fingers. I married nobody, and that is why.']],
      [['When the Dark came I kept one pot going. Just one. People found it by the smell.', 'So do not tell me soup is not a beacon.'], ['I sing when I cook. The bard asked me to stop. We do not have a bard any more.'], ['Your light friend put her face in my oven. She said, "It is nice in here." Strange little thing.']],
      [['I always cook for one more than we have. Used to be sad. Now it is just clever.'], ['You know what I missed? Complaints. Too salty, too hot. It means they expect a tomorrow.'], ['I will never ask you to stay. I will only make it very hard to leave. More bread?']]],
    menu: ['More? There is always more.', 'What else, thin one?'],
    rain: 'Rain! Everybody inside, and nobody touches the bread until I say.', night: 'Midnight supper? I thought you would never ask. You did not ask? Eat.', hurt: 'WHO did that? No. First soup. Then you tell me who, and I bring the big ladle.',
    boss: { warden: 'You fought the Warden on an empty stomach? I am furious. Well done. I am furious.', widow: 'A widow with no table to sit at. Poor thing. I set a bowl out for her. It does no harm.', dragon: 'You had a fire-breathing dragon and you did not bring back ONE roast?' },
    lit: ['More lights! More light, more mouths, more pots. Wonderful.', 'They are lighting up like windows at supper time. I counted. I need more spoons.'], after: 'You saved the world. Lovely. Now wash your hands, it is getting cold.',
    bye: ['Take a bun. Take two. I put three in your bag.', 'Go, go. Come back hungry.'], love: 'For ME? Nobody cooks for the cook. Now I am crying in the stew. It needed salt.', thanks: 'In the pot it goes! No? Not food? We will see.', door: '(Snoring) ...bun... on the step... always a bun on the step...',
    top: { lines: ['I made something. It is not soup. Do not look so worried.', 'Forty nights of knitting. Iron inside, wool outside. You can be hit and still be cosy.'], give: { helm_iron: 1, armor_iron: 1, legs_iron: 1, boots_iron: 1, berry_pie: 3 } },
    quest: { need: 'wool', n: 6, label: 'About those blankets', ask: ['They walked home in the clothes they ran away in. Shivering, and too polite to say so.', 'Bring me 6 wool and everybody gets something warm. Ask the sheep nicely. Then ask with scissors.'], yes: 'That is my good eater. Mind the ram.', wait: 'Six wool. I have the needles hot. Yes, hot. It is my own method.', done: ['There! Red, so I can find them in snow. One for each neck, and the small ones get two turns.', 'Look at that. A whole village with my scarves on. I am not crying, I am steaming.'], pay: { berry_pie: 3, coin: 12 }, toast: 'Everyone has a red scarf now' },
    shopName: 'Bruna\'s kitchen', shop: () => [{ give: { coin: 5 }, get: 'berry_pie', n: 1 }, { give: { coin: 8 }, get: 'moon_stew', n: 1 }, { give: { coin: 3 }, get: 'cooked_mushroom', n: 2 }, { give: { meat: 3 }, get: 'coin', n: 8 }, { give: { milk: 2 }, get: 'coin', n: 7 }, { give: { coin: 10 }, get: 'truffle_roast', n: 1 }, { give: { coin: 3 }, get: 'seed_sunroot', n: 3 }, { give: { coin: 6 }, get: 'seed_moonmelon', n: 1 }, { give: { puffwheat: 6 }, get: 'coin', n: 6 }, { give: { coin: 6 }, get: 'campfire', n: 1 }, { give: { berries: 6 }, get: 'coin', n: 5 }, { give: { wool: 3 }, get: 'coin', n: 7 }],
  },
  {
    id: 'torvald', name: 'Torvald', work: 'read', icon: 'gem', likes: ['diamond', 'obsidian', 'glass'],
    look: { race: 'dwarf', skin: '#f1d0b0', hair: '#8a929c', style: 'short', beard: 2, top: '#6a4a9a', pants: '#3d5a73', accent: '#6fe8f0', hold: 'chisel', headExtra: [[0.045, 0.14, 0.29, 0.19, 0.22, 0.05, '#ffce5c'], [0.08, 0.175, 0.31, 0.12, 0.15, 0.045, '#8fe3ff']] },
    intro: ['Do not breathe on the tray. ...Thank you. I am Torvald. I cut gems. Dust is the enemy.', 'You have some on your nose. And your coat. You are, in fact, mostly dust. We will manage.'],
    hi: [['Slowly. You walk like a landslide.', 'Yes? Whisper, please. The opals are nervous.'], ['Ah, good, it is you. I put down a mat. Stand on the mat.', 'You may lean closer. A little closer. There. That is as close as anybody gets.'], ['You came! I dusted. For you, I dusted twice.', 'I have been saving a rough stone to open while you are here. Better with a witness.']],
    chat: [
      [['Copper is orange. Iron is pink. Diamond is a small, cold blue. If it is brown it is a potato.'], ['Bruna says I need sunlight. I own eleven kinds of crystal that say otherwise.'], ['A gem is a stone that kept a secret under great pressure. I understand gems.']],
      [['Cores are not gems. Gems keep still. A core is more like a mood with corners.'], ['I looked at your little light through my glass. You know what is in the middle of her? A wick.', 'I did not say anything. It felt like seeing somebody\'s letters.'], ['A boy showed me a pebble and said it is a jewel. I told him it is gravel.', 'I have since checked. It is a jewel.']],
      [['In the Dark there was no sparkle at all. I sat with my tray and named them from memory.'], ['I let Bruna\'s bread crumbs stay on the table today. It was not horrible.'], ['People think flaws ruin a stone. The flaw is how the light gets a corner to turn in.']]],
    menu: ['Yes? Still whispering.', 'One more. Gently.'],
    rain: 'Rain is the only thing that ever dusted the whole world. I approve.', night: 'I work by one candle. More light is showing off.', hurt: 'You are dripping. On the MAT. ...Sorry. Are you all right? Is the mat all right?',
    boss: { warden: 'The Warden\'s armour, was it well made? No, do not tell me. ...Was it?', widow: 'Sea glass is only a broken bottle that was forgiven. I thought of that when I heard about her.', dragon: 'Dragons sit on gems and never clean them. Honestly, you did the gems a favour.' },
    lit: ['There is a second light in all my stones tonight. I had to sit down.', 'With this many beacons a diamond hardly knows where to look.'], after: 'I looked at the sunrise without my glass. It is a bit unpolished. I would not change it.',
    bye: ['Mind the tray. Mind the other tray.', 'Leave quietly. That was not quiet. Thank you for trying.'], love: 'Oh. Look at it. I need a moment. Look away. No, do not look away, you will miss it.', thanks: 'I shall wipe it, and then I shall like it.', door: '(Whispering in his sleep) ...shh... the opals...',
    top: { lines: ['I cut this one myself, in the dark years, without seeing it. I went by sound.', 'It hums when someone kind is near. It has hummed since you walked in. Very annoying. Take it.'], give: { core_soul: 1, diamond: 1 } },
    quest: { need: 'diamond', n: 1, label: 'About that diamond', ask: ['I have cut everything except a diamond. Forty years. I say I am waiting for the right one.', 'The truth is my hands shake. If you find 1, deep down, bring it here? Before I think too much.'], yes: 'Take your time. I have been nervous for forty years, I can do a week.', wait: 'One diamond. No hurry. I have only cleaned the tray nine times today.', done: ['Hold my elbow. No, let go. No, hold it. ...One tap. ...Oh.', 'It opened like a door. I will wear half, so I remember I can. The storm inside it is yours.'], pay: { core_storm: 1 }, toast: 'Torvald wears his first diamond' },
    shopName: 'The tray', shop: (_g, b) => [{ give: { coin: 60 }, get: 'diamond', n: 1 }, { give: { coin: 28 }, get: 'obsidian', n: 2 }, { give: { coin: 50 }, get: b >= 3 ? 'core_storm' : 'core_frost', n: 1 }, { give: { coin: 4 }, get: 'glass', n: 4 }, { give: { obsidian: 2 }, get: 'coin', n: 14 }, { give: { shadow_dust: 4 }, get: 'coin', n: 8 }],
  },
  {
    id: 'hargrim', name: 'Hargrim', work: 'read', icon: 'dots', likes: ['shadow_dust', 'bone', 'lumi_tea'],
    look: { race: 'dwarf', skin: '#e8c39a', hair: '#f0eff5', style: 'long', beard: 3, old: true, top: '#6a4a9a', pants: '#513a80', accent: '#ffce5c', skirt: true, cape: '#3d2f66', hold: 'staff', hat: 'band', hatC: '#ffce5c', headExtra: [[-0.05, 0.42, 0.34, 0.1, 0.13, 0.06, '#e2483d']], extra: [[-0.21, 0.14, 0.17, 0.07, 0.12, 0.05, '#8fe3ff'], [0.14, 0.14, 0.17, 0.07, 0.12, 0.05, '#8fe3ff']] },
    intro: ['No closer to the carvings, surfacer. ...Hm. The stone says you may stay. It is easily pleased.', 'Hargrim, keeper of the runes. I read what others forget to look at. Mostly I read warnings.'],
    hi: [['The stone has stopped complaining about your boots. Do not waste it.', 'Speak. Stone is patient. I am not stone.'], ['You again. I carved nothing about it. ...I carved a small mark. It means "again".', 'Sit on that rock. Not for comfort. It likes you.'], ['I am four hundred years old and I was watching the road for you like a puppy. Tell no one.', 'Good. You are here. Now the day may continue.']],
    chat: [
      [['Runes do not do magic. They remember on purpose. It is rarer.'], ['A dwarf writes only what he would say to a mountain. It keeps things short.'], ['The young want runes for luck. I give them the rune for "wear a hat".']],
      [['Every beacon had two: one keeper and one flame. The runes use the same word for both.'], ['The Dark is no beast. It is what fills a room when nobody is looking after the lamp.'], ['There is an old rune your light friend will not look at. It says "stairs". Odd thing to fear.']],
      [['I thought I would be the last to read these. Then you squinted at one and said, "Is that a duck?"', 'It IS a duck. Four hundred years. Nobody had noticed the duck.'], ['When I am stone, visit. You need not say much. Lean, a bit.'], ['I have a rune for you. I cannot find how to finish it. I think that is because you have not.']]],
    menu: ['Ask. The mountain is listening too.', 'More words? Very well.'],
    rain: 'Rain reads the stones with its fingers. I let it.', night: 'At night the runes speak up. During the day they are shy of shouting smiths.', hurt: 'You are cracked. In stone I would fill it with gold. In you, I suggest soup.',
    boss: { warden: 'The Warden kept his post after there was nothing to guard. I will carve him kindly.', widow: 'Salt and grief both preserve. Neither is a way to live. It is good that she sleeps.', dragon: 'The dragon ate the ashes of beacons. It only wanted to be warm. Few monsters begin as monsters.' },
    lit: ['Two are awake. The stones hum in thirds. Tasteless, but cheerful.', 'I have not seen this many since my beard was brown. It was a good brown.'], after: 'I carved the end of it today. Then I left space underneath. One should always leave space.',
    bye: ['Go. The stone will tell me how it went.', 'Walk well. Lift the feet.'], love: 'I have not been given a thing in an age. I forget what the face does. ...Is this it?', thanks: 'Accepted. The stone nods. You did not see it. It nodded.', door: '(The rune on his blanket says "later".)',
    top: { lines: ['I read the oldest stone again. It names a keeper who fell from the tall tower, the night of the Dark.', 'No name, only a small drawing. Burnt porridge, and your nose. I thought you should hear it from a friend.'], give: { core_frost: 1, lumi_tea: 2 } },
    quest: { need: 'shadow_dust', n: 6, label: 'About that dark rune', ask: ['One stone here is blind. The Dark sat on it too long. Dust will show me the letters. The black kind.', 'Bring me 6 shadow dust. Shades leave it behind when you are rude to them.'], yes: 'Be rude, then. But carry a light.', wait: 'Six shadow dust. The blind stone waits. It is used to that.', done: ['There. It reads: "The flame saw the keeper fall, and did not stay in the tower."', 'I always thought that line was about shame. It is about love. My staff agrees. Look.'], pay: { light_shard: 6, coin: 15 }, toast: 'Hargrim\'s staff woke up' },
    shopName: 'Old things', shop: () => [{ give: { coin: 12 }, get: 'light_shard', n: 2 }, { give: { coin: 55 }, get: 'core_soul', n: 1 }, { give: { coin: 6 }, get: 'lumi_tea', n: 1 }, { give: { bone: 4 }, get: 'coin', n: 7 }, { give: { shadow_dust: 3 }, get: 'coin', n: 8 }],
  },
  {
    id: 'thrain', name: 'Thrain', work: 'hammer', icon: 'bang', likes: ['stone_brick', 'apple', 'obsidian'],
    look: { race: 'dwarf', skin: '#c99574', hair: '#4e4a58', style: 'short', beard: 2, top: '#8a929c', pants: '#6b5a48', accent: '#e8955f', hat: 'flat', hatC: '#5f7a4a', hold: 'chisel', extra: [[-0.41, 0.32, -0.17, 0.2, 0.14, 0.34, '#a3a7b5'], [0.21, 0.32, -0.17, 0.2, 0.14, 0.34, '#a3a7b5']] },
    intro: ['Thrain. Mason. ...That is the whole speech.', 'Walls keep things out. Good walls have a door. That is the rest of the speech.'],
    hi: [['Hm.', 'You. Good. Hold this. ...You can let go now.'], ['Hm! That was a friendly one.', 'Saw your building. Bit crooked. Liked it.'], ['Hm. (He has moved over on the bench. There is exactly one hero of space.)', 'Was hoping it was you. That is a lot of words, so remember it.']],
    chat: [
      [['Stone first, then wood, then roof. People start with curtains. Then it rains.'], ['Dig sand, burn sand, get glass. Glass is how a wall says good morning.'], ['Everybody asks how long a wall lasts. Nobody asks if it is happy.']],
      [['Dark fell on a wall I built. Wall held. I did not. Wall was better made.'], ['Beacon towers have worn steps. Two hundred stairs. Somebody ran up and down, every day.', 'One set of footprints. Scorch marks beside them. All the way up. Like company.'], ['Hargrim talks to stones. I do too. Difference is, I say "left a bit".']],
      [['Had a brother. Built the bridge at Ashmere. Bridge is still there. I go and stand on it.'], ['You do not fill a quiet. I like that. Most people throw words in it, like a well.'], ['Put my mark under your doorstep. Means a mason checks on it. Until one of us falls down.']]],
    menu: ['Hm?', 'Go on.'],
    rain: 'Good test for a roof.', night: 'Cold stone, clear head.', hurt: 'You are leaning. Buildings that lean see me. You, see a healer.',
    boss: { warden: 'Keep has a good arch. Did you break the arch? ...Good.', widow: 'Ships. Houses that leave. Never saw the sense. Sorry for her, though.', dragon: 'Dragon. Hm. ...HM! (This is the most excited anybody has seen Thrain.)' },
    lit: ['Two towers lit. Solid work. The towers. You too.', 'Whole valley has lights. Can see all the crooked walls. Lovely.'], after: 'It is done. So. Want to build a wall? For no reason. Just a nice one.',
    bye: ['Hm.', 'Mind the lintel.'], love: 'Hm. (He turns it over eleven times. He puts it in his shirt pocket, on the left side.)', thanks: 'Useful.', door: '(He sleeps like a wall. A happy one.)',
    top: { lines: ['Made a thing. Sit. Not on the thing.', 'Carved my mark under your statue. And yours. Small. It will be there when we are not.'], give: { obsidian: 6, stone_brick: 24 } },
    quest: { need: 'stone', n: 20, label: 'About that stone', ask: ['Village has a hole in it. Middle bit. Every village wants something in the middle to walk around.', 'Bring 20 stone. No questions. ...It is a surprise. I said too much.'], yes: 'Hm. Good.', wait: 'Twenty stone. Surprise is still in my head. Getting heavy.', done: ['Finished. Do not laugh. Never carved a nose before.', 'It is you. That is your light, there. Children already climbed it. So it works.'], pay: { stone_brick: 16, coin: 15 }, toast: 'A statue stands in the village' },
    shopName: 'Stone and roof', shop: () => [{ give: { coin: 5 }, get: 'stone_brick', n: 8 }, { give: { coin: 4 }, get: 'thatch', n: 8 }, { give: { coin: 5 }, get: 'glass', n: 4 }, { give: { coin: 3 }, get: 'fence', n: 6 }, { give: { stone: 20 }, get: 'coin', n: 5 }, { give: { soil: 20 }, get: 'coin', n: 3 }],
  },
  {
    id: 'orrin', name: 'Orrin', work: 'stand', icon: 'note', likes: ['bone', 'light_shard', 'lantern'],
    look: { race: 'human', skin: '#a8dcff', hair: '#e6fbff', style: 'bald', beard: 2, top: '#6fa8dc', pants: '#5a90cc', accent: '#fff1b0', cape: '#4f80bc', hold: 'bell', ghost: true, headExtra: [[-0.24, 0.12, 0.29, 0.2, 0.24, 0.045, '#e6fbff'], [0.04, 0.12, 0.29, 0.2, 0.24, 0.045, '#e6fbff'], [-0.05, 0.22, 0.3, 0.1, 0.035, 0.03, '#e6fbff'], [-0.19, 0.155, 0.31, 0.1, 0.17, 0.04, '#27508a'], [0.09, 0.155, 0.31, 0.1, 0.17, 0.04, '#27508a']] },
    intro: ['Boo. ...Sorry. It is expected of me. Orrin, bell-keeper and scholar. Dead, but only at night.', 'I was writing a history of these ruins. Then I became part of it. The footnotes are a mess.'],
    hi: [['A visitor! With legs! How nostalgic.', 'Do sit. Go through me if you must, everybody does.'], ['Ah! I kept your place in the conversation. We were at "hello".', 'I tried to make tea. It fell through me. It is somewhere in the floor, if you want it.'], ['I rang for you. In my head. You came anyway. I find that very encouraging.', 'My dear friend. You are the only appointment I have kept in two hundred years.']],
    chat: [
      [['The Dark cannot hurt me. I am already past tense.'], ['This was a library. I know every book, and I cannot turn a page. A very specific sort of hell.'], ['Do shades frighten you? Say something boring to them. They hate it. No, use the sword, use the sword.']],
      [['My bell answered the beacon at night. One flash, one ring. "Still there?" "Still here."', 'One night there was a flash, then a scream, then no more flashes. I rang until I was this.'], ['I met your light before, I think. She was bigger. She lived up a great many stairs.'], ['One forgets names first. Then faces. Tunes go last. So I hum. Do you mind? Hm-hm, hmm.']],
      [['I used to wait for the night to be over. Now I wait for it to start. That is your fault, thank you.'], ['Being remembered is like being warm. I had forgotten there was a word for it.'], ['If I should fade, do not be sad. It only means I finally turned the page.']]],
    menu: ['Yes? I have all night. Literally.', 'Ask on! I am a captive audience.'],
    rain: 'Rain goes right through me. It tickles somewhere around the liver.', night: 'What a fine, gloomy evening. I dressed up. You cannot tell.', hurt: 'You are looking pale. I say this as an expert. Do not join me yet.',
    boss: { warden: 'The Warden\'s bell used to answer mine. It rang once last night. Clean. That was a thank-you.', widow: 'She passed by here at midnight, no salt in her hair. She asked for the way. I pointed up.', dragon: 'I felt the dragon go. Every ghost in the valley said "ooh". We never agree on anything.' },
    lit: ['Two flashes on the hills. I rang twice. Oh, it felt like being employed.', 'So many flashes! I cannot ring fast enough. This is the best night of my death.'], after: 'The tallest one flashed tonight. After all this time. I rang back. Still there? Still here.',
    bye: ['Mind the step. I did not.', 'Until dusk! I will be here. I am always here.'], love: 'A present! I cannot hold it. Put it there, where I can look at it. ...Closer.', thanks: 'How kind. I will haunt it gently.', door: '...',
    top: { lines: ['Stay until morning? Just once. I want somebody to see it. I always miss the end.'], cards: ['You sit on the wall and wait. Orrin tells you the plot of a book about pigs.', 'When the sun comes up he does not fade at once. He laughs. "Oh. It is PINK."', 'For a moment there is a man there, not a ghost, with ink on his sleeve.'], give: { core_frost: 1, light_shard: 3 } },
    quest: { need: 'copper', n: 8, label: 'About that bell', ask: ['My bell is cracked. I ring and it goes "tunk". Two hundred years of tunk.', 'Would 8 copper mend it? I would do it myself, but, well. (He puts a hand through a wall.)'], yes: 'Marvellous. I shall wait. I am superb at it.', wait: 'Eight copper, was it? No rush. Tunk.', done: ['Oh! Hold it there. A little warmer. ...Now. Listen.', '(It rings, gold and round. Far away, on a dark hill, something seems to look up.)'], pay: { shadow_dust: 4, light_shard: 3 }, toast: 'Orrin\'s bell rings true' },
  },
  ...COURT,
];
const PEOPLE = new Map(CAST.map(p => [p.id, p]));
/** Who comes home to the first village, then to the second and third healed one. */
const GROUPS = [['nessa', 'brannoc', 'dov', 'idris'], ['bruna', 'torvald'], ['hargrim', 'thrain']];
/** Everybody who has a bond, for the map, the diary and the credits. */
export const FRIENDS: { id: string; name: string }[] = CAST.map(p => ({ id: p.id, name: p.name }));

/* ---------- villagers without a file of their own ---------- */
const NAMES: Record<Race, string[]> = { human: ['Hilda', 'Perrin', 'Osk', 'Wendel', 'Mabry', 'Tolly', 'Edda', 'Corin'], elf: ['Saelis', 'Ithiel', 'Lorwen', 'Thalo', 'Miriel', 'Fenn'], dwarf: ['Dagna', 'Hobb', 'Ilsa', 'Gorrik', 'Bodin', 'Durgan'], cat: ['Mrow', 'Tansy', 'Pim', 'Saffron', 'Nip', 'Sir Paws'] };
export const FOLK = {
  any: ['I found my own front door by feel. I kissed it. Got a splinter. Worth it.', 'We walked home holding a rope, so nobody would get lost. I still have some of the rope.', 'My turnips survived! They are furious, but alive.', 'Is it true you talk to trees before you chop them? Do they answer?', 'I had forgotten that grass has a smell. I lay down in it. People stepped over me.', 'The well is singing again. Only one note. We are proud of it.', 'I am re-learning colours. That is blue. That is green. That goat is a sort of brown.', 'I owe my neighbour a ladder from before the Dark. I was hoping he forgot. He did not.', 'You are the one with the light! Can she do my kitchen?', 'I practised a thank-you speech. It is gone. Thank you.'],
  dwarf: ['The sky is too high. Somebody should put a lid on it.', 'I counted my beard hairs in the Dark. Four hundred and six. Do not ask about the wedding.', 'Good dirt here. Firm. Honest. I had some for lunch.'],
  elf: ['I planted that tree. It was a hundred years ago. It still does not write.', 'We elves never hurry. That is why I am still walking home.', 'Your ears are so short. How do you hear gossip?'],
  cat: ['I am not a cat. I am a person who sits in boxes. It is different.', 'I could see in the Dark the whole time. I did not like what I saw. Mostly furniture.', 'Is that fish? Did somebody say fish? Somebody thought it. I heard.'],
  kid: ['I am going to be a beacon when I grow up!', 'Can your light do a backflip? Can YOU do a backflip? Can I see?', 'I was not scared in the Dark. I was only loud.', 'I found a rock. It is the best rock. You can hold it for one second.', 'If you put a frog in your hat, it is a frog hat. I know things.'],
  rain: ['Rain! Real, wet rain! I am standing in it on purpose.', 'My roof has one hole. The rain found it before I did.'], night: ['Look, stars. They kept our places.', 'I leave a candle in the window now. In case somebody is still walking.'],
  warden: ['They say the Warden bowed at the end. Did he bow?'], widow: ['The sea sounded sad for years. This morning it only sounded wet.'], dragon: ['You beat a DRAGON? I got stuck in a jumper today.'],
  lit: ['We watched the hill light up. Nobody said a word. Then everybody did.'], flowers: ['Nessa\'s stew made us all put on flowers. I do not make the rules. I like the rules.'], scarf: ['Bruna\'s scarf is very red. I can see my own neck from here.'], statue: ['I say good morning to your statue. It is a better listener than you, no offence.'], after: ['No Dark any more. I keep checking behind the shed. Still no Dark.'],
};
const DOG = ['(He leans on your leg with his whole weight. It is not a small weight.)', '(He brings you a stick. It is your stick. He took it from your bag.)', '(He barks once at the Dark, far away. It does not answer. He looks smug.)', '(Belly. He is showing you the belly. This is a contract.)'];
const CATS = ['(% permits this.)', '(% purrs like a small mill. You have been chosen. It may not last.)', '(% puts one paw on your hand. This means stop. You stop. It means go on.)', '(% shows you a spot behind the left ear. It is a great honour.)', '(% looks through you, at something more interesting. It was a leaf.)'];
const HAIRS = ['#4b2f25', '#2c2230', '#a8642f', '#d9a441', '#7a4a2f', '#c96f35', '#8f8a9c'], SKINS = ['#eab68c', '#d6a07a', '#a8704c', '#7a4d36', '#f1cda8'], FURS = ['#d98a45', '#8f8a9c', '#3a3546', '#e8d5b8', '#a87450'], CLOTH = ['#94615a', '#5a7863', '#a78d59', '#5a7494', '#785d81', '#b6896e', '#618386', '#8d5a6d'], LEGS = ['#5a5766', '#6b5a48', '#3f5670', '#7a4a42'];
export function folkLook(seed: number): Look {
  const r = (n: number) => hash(seed, n, 811), of = <T,>(a: T[], n: number) => a[Math.floor(r(n) * a.length)];
  const race: Race = r(1) < 0.42 ? 'human' : r(1) < 0.62 ? 'elf' : r(1) < 0.8 ? 'dwarf' : 'cat', kid = race !== 'dwarf' && r(2) < 0.24, fur = of(FURS, 3), woman = r(4) < 0.5, hat = r(5);
  return {
    race, skin: race === 'cat' ? fur : race === 'elf' ? of(['#f3d3b4', '#e3b48e', '#b98260'], 3) : of(SKINS, 3), hair: race === 'cat' ? dark(fur, 0.14) : race === 'elf' ? of(['#f0d890', '#dfe6ee', '#7fae7a', '#6a4a3a'], 6) : of(HAIRS, 6),
    style: race === 'cat' ? 'short' : woman ? of<Hair>(['long', 'bun', 'braids', 'curly'], 7) : of<Hair>(['short', 'short', 'curly', race === 'elf' ? 'long' : 'bald'], 7), beard: !woman && !kid && (race === 'dwarf' || (race === 'human' && r(8) < 0.6)) ? (race === 'dwarf' ? 3 : r(8) < 0.3 ? 2 : 1) : undefined,
    top: of(CLOTH, 9), pants: woman ? of(CLOTH, 10) : of(LEGS, 10), accent: of(['#ffce5c', '#f4f1ff', '#7fc4d6', '#e8955f'], 11), skirt: woman && r(12) < 0.75, apron: r(13) < 0.3 ? of(['#f1e6cf', '#8a5f43', '#cfd8dc'], 14) : undefined,
    hat: race === 'cat' || kid ? undefined : hat < 0.2 ? 'straw' : hat < 0.34 ? 'flat' : hat < 0.46 ? 'hood' : hat < 0.58 ? 'band' : undefined, hatC: hat < 0.2 ? '#ecd08e' : of(CLOTH, 15), hold: kid ? undefined : of<Hold | undefined>(['broom', 'basket', 'basket', 'book', undefined, undefined], 16), size: kid ? 0.68 : 0.94 + r(17) * 0.1,
  };
}

/* =============================== walking =============================== */
const SPAN = 44, SIDE = SPAN * 2 + 1, cost = new Float32Array(SIDE * SIDE), from = new Int32Array(SIDE * SIDE), level = new Int16Array(SIDE * SIDE), mark = new Int32Array(SIDE * SIDE); let stamp = 0;
const heap: number[] = [], rank: number[] = [], DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
function swap(a: number, b: number) { const h = heap[a]; heap[a] = heap[b]; heap[b] = h; const r = rank[a]; rank[a] = rank[b]; rank[b] = r; }
function push(i: number, f: number) { let k = heap.length; heap.push(i); rank.push(f); while (k) { const p = (k - 1) >> 1; if (rank[p] <= rank[k]) break; swap(p, k); k = p; } }
function pop() { const top = heap[0], h = heap.pop()!, r = rank.pop()!; if (heap.length) { heap[0] = h; rank[0] = r; let k = 0; for (;;) { let m = k * 2 + 1; if (m >= heap.length) break; if (m + 1 < heap.length && rank[m + 1] < rank[m]) m++; if (rank[k] <= rank[m]) break; swap(k, m); k = m; } } return top; }

/** Height a person can stand at in this cell when coming from height y, or -1. */
function standable(w: World, x: number, z: number, y: number, drop = 2): number {
  const f = w.floorAt(x + 0.5, y + 1.01, z + 0.5);
  if (f > y + 1.01 || f < y - drop || f < 1 || w.get(x, f, z) || w.get(x, f + 1, z) || (f < SEA && w.isWater(x, z))) return -1;
  const p = w.propAt(x, z, f); return p && SOLID_PROP[p.type] && Math.abs(p.y - f) < 1.2 ? -1 : f;
}
type P3 = [number, number, number];
/** A* over cells; returns the way to the goal, or to the reachable cell closest to it (miss = how far off). */
function route(w: World, x0: number, y0: number, z0: number, x1: number, z1: number, limit = 1500): { way: P3[]; miss: number } {
  const ox = Math.floor(x0), oz = Math.floor(z0), gx = Math.floor(x1), gz = Math.floor(z1), at = (x: number, z: number) => (z - oz + SPAN) * SIDE + (x - ox + SPAN), est = (x: number, z: number) => { const a = Math.abs(x - gx), b = Math.abs(z - gz); return Math.max(a, b) + Math.min(a, b) * 0.41; };
  stamp++; heap.length = rank.length = 0; const s = at(ox, oz); mark[s] = stamp; cost[s] = 0; from[s] = -1; level[s] = Math.round(y0); push(s, est(ox, oz)); let best = s, bd = est(ox, oz), n = 0;
  while (heap.length && n++ < limit) {
    const i = pop(), x = (i % SIDE) - SPAN + ox, z = Math.floor(i / SIDE) - SPAN + oz, d = est(x, z), y = level[i];
    if (d < bd) { bd = d; best = i; } if (d === 0) break;
    for (let k = 0; k < 8; k++) {
      const X = x + DX[k], Z = z + DZ[k]; if (Math.abs(X - ox) >= SPAN || Math.abs(Z - oz) >= SPAN) continue;
      const f = standable(w, X, Z, y); if (f < 0) continue;
      if (k > 3 && (f !== y || standable(w, X, z, y) !== y || standable(w, x, Z, y) !== y)) continue; // no cutting corners
      const j = at(X, Z), q = cost[i] + (k > 3 ? 1.41 : 1) + Math.abs(f - y) * 0.6; if (mark[j] === stamp && cost[j] <= q) continue;
      mark[j] = stamp; cost[j] = q; from[j] = i; level[j] = f; push(j, q + est(X, Z));
    }
  }
  const way: P3[] = []; for (let i = best; i >= 0 && i !== s; i = from[i]) way.push([(i % SIDE) - SPAN + ox + 0.5, level[i], Math.floor(i / SIDE) - SPAN + oz + 0.5]);
  return { way: way.reverse(), miss: bd };
}
const RAD = 0.24;
function solidAt(w: World, x: number, y: number, z: number) {
  const a = Math.floor(y + 0.02), b = Math.floor(y + 1.4);
  for (let k = a; k <= b; k++) for (let i = 0; i < 4; i++) if (w.get(Math.floor(x + (i & 1 ? RAD : -RAD)), k, Math.floor(z + (i & 2 ? RAD : -RAD)))) return true;
  return false;
}
/** Nearest cell where somebody fits, spiralling out from a wish. */
export function roomNear(w: World, x: number, y: number, z: number, reach = 7): P3 | null {
  const cx = Math.floor(x), cz = Math.floor(z), h = Math.round(y);
  for (let r = 0; r <= reach; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const f = standable(w, cx + i, cz + j, h, 3); if (f >= 0) return [cx + i + 0.5, f, cz + j + 0.5]; }
  return null;
}

/* =============================== one villager =============================== */
type Doing = 'work' | 'wander' | 'gather' | 'bed' | 'visit' | 'follow';
class Agent implements Mover {
  pos = new THREE.Vector3(); yaw = 0; visY = 0; vy = 0; speed = 0; phase = Math.random() * 6; t = Math.random() * 20; headYaw = 0; wave = 0; pose: Pose = 'idle';
  way: P3[] = []; step = 0; doing: Doing = 'wander'; wait = 0; stuck = 0; tries = 0; plan: { x: number; y: number; z: number; doing: Doing; face?: P3 } | null = null; face: P3 | null = null;
  asleep = false; delay = 0; size = 0; emote: THREE.Mesh; emoteT = 0; chatT = 3 + Math.random() * 6; greetT = 0; pauseT = 5; talking = false; home: P3 | null = null; spot: P3 | null = null; /** a guard's round, or the one place they stand */ beat: P3[] | null = null; /** clothes that are not drawn by lot */ own: Look | null = null; seat = 0; pace = 1.5; gone = false;
  constructor(public id: string, public name: string, public rig: Folk | Pet, public kind: 'named' | 'folk' | 'cat' | 'dog' | 'ghost', public race: Race | null, public work: Work, public seed: number, public icon: Emote) {
    this.emote = new THREE.Mesh(emoteShape('dots'), bubbleMat); this.emote.renderOrder = 8; this.emote.visible = false; this.emote.rotation.order = 'YXZ'; rig.root.visible = false;
  }
  put(p: P3) { this.pos.set(...p); this.visY = p[1]; this.vy = 0; this.way = []; this.step = 0; this.plan = null; }
  show(k: Emote, secs = 2.2) { this.emote.geometry = emoteShape(k); this.emoteT = secs; }
  get pet() { return this.kind === 'cat' || this.kind === 'dog'; }
}
interface Village { /** how far people stroll */ r: number; s: Structure; group: number; people: Agent[]; hearth: P3; statue: THREE.Mesh | null }
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const HOME_VILLAGE = 'village:0,0';

/* =============================== the module =============================== */
export class Npcs implements NpcsApi {
  private village: Village | null = null; private orrin: { a: Agent; s: Structure } | null = null; private scan = 0; private planned = false; private last = 0; private bag = new Map<string, number[]>(); private bell = 8; private busy = false;
  constructor(private g: Game) {}

  /* ---------- finding places ---------- */
  private places(x: number, z: number, r: number): Structure[] { try { return this.g.world.structures?.(x, z, r) ?? []; } catch { return []; } }
  private flag(k: string) { return this.g.save.flags[k] ?? 0; }
  private setFlag(k: string, v = 1) { this.g.save.flags[k] = v; }

  private look() {
    const g = this.g, h = g.hero.pos;
    if (this.village) { const s = this.village.s; if (Math.hypot(h.x - s.x, h.z - s.z) > s.r + 52 || g.dark(s.x, s.z) > 0.6) this.leave(); }
    if (this.orrin && (Math.hypot(h.x - this.orrin.s.x, h.z - this.orrin.s.z) > this.orrin.s.r + 40 || g.night < 0.35)) this.orrin.a.gone = true;
    if (this.village && (this.orrin || g.night < 0.5)) return;
    let v: Structure | null = null, vd = 1e9, r: Structure | null = null, rd = 1e9;
    for (const s of this.places(h.x, h.z, 70)) {
      const d = Math.hypot(h.x - s.x, h.z - s.z) - s.r;
      if ((s.kind === 'village' || s.kind === 'kingdom') && d < 34 && d < vd && g.dark(s.x, s.z) < 0.4) { v = s; vd = d; }
      if (s.kind === 'ruin' && d < 22 && d < rd) { r = s; rd = d; }
    }
    if (v && !this.village) { if (v.kind === 'kingdom') this.crown(v); else this.settle(v); }
    if (r && !this.orrin && g.night > 0.5) this.haunt(r);
  }

  private settle(s: Structure) {
    const g = this.g, w = g.world, key = 'cast:' + s.id, first = !this.flag(key);
    if (first) { if (s.id === HOME_VILLAGE) this.setFlag(key, 1); else { const n = Math.max(1, this.flag('villages')) + 1; this.setFlag('villages', n); this.setFlag(key, n); } }
    const group = this.flag(key), named = GROUPS[group - 1] ?? [], spots = s.spots ?? [], of = (re: RegExp) => spots.filter(q => re.test(q.type)), posts = of(/^npc/), doors = of(/^door/), homes = of(/^home/);
    const fit = (q: { x: number; y: number; z: number }): P3 => roomNear(w, q.x, q.y, q.z) ?? [q.x, q.y, q.z];
    const hearth: P3 = [s.x, s.y, s.z], v: Village = this.village = { s, r: s.r, group, people: [], hearth, statue: null }; // the well stands in the middle
    const seed = Math.floor(hash(Math.round(s.x), Math.round(s.z), 5) * 1e6), folk = group === 1 ? 4 : 6, ring = (i: number, r: number): P3 => { const a = i * 2.4 + seed; return fit({ x: s.x + Math.sin(a) * r, y: s.y, z: s.z + Math.cos(a) * r }); };
    // posts come as: one by each house, then the stall, then the fields; Dov takes the stall, the others keep a house
    const stall = posts.length > doors.length ? doors.length : -1, order = posts.map((_, k) => k).filter(k => k !== stall); let used = 0;
    const add = (a: Agent, i: number) => {
      const k = (a.id === 'dov' || a.id === 'bruna') && stall >= 0 ? stall : a.pet ? -1 : order[used++] ?? -1; a.spot = k >= 0 ? fit(k === stall ? spots.find(q => q.type === 'stall') ?? posts[k] : posts[k]) : ring(i, 4.5 + (i % 3) * 1.6);
      const bed = homes.length ? homes[i % homes.length] : doors[i % Math.max(1, doors.length)]; a.home = bed ? fit(i >= homes.length ? { x: bed.x + 0.9, y: bed.y, z: bed.z } : bed) : ring(i + 5, s.r * 0.7); a.seat = i;
      g.scene.add(a.rig.root, a.emote); v.people.push(a);
      if (first) { // they come in from the edge, one after another
        const an = seed + Math.floor(i / 3) * 2.1 + (i % 3) * 0.12; let p: P3 | null = null;
        for (let k2 = 0; k2 < 6 && !p; k2++) { const q = roomNear(w, s.x + Math.sin(an + k2) * (s.r + 4), s.y, s.z + Math.cos(an + k2) * (s.r + 4), 3); if (q && route(w, q[0], q[1], q[2], a.spot[0], a.spot[2], 1500).miss < 3) p = q; }
        a.put(p ?? a.spot); a.delay = 0.6 + i * 0.75; a.plan = { x: a.spot[0], y: a.spot[1], z: a.spot[2], doing: 'work' }; a.greetT = 0;
      } else { a.put(a.spot); a.size = 1; this.next(a, true); }
    };
    let i = 0; for (const id of named) add(this.makeNamed(id), i++);
    for (let k = 0; k < folk; k++) { const q = folkLook(seed + k * 37), own = NAMES[q.race]; this.dress(q); add(new Agent(`folk${k}`, own[(seed + k * 3) % own.length], new Folk(q), 'folk', q.race, q.hold === 'broom' ? 'sweep' : q.hold === 'book' ? 'read' : 'stand', seed + k * 37, pick(['sun', 'bread', 'note', 'laugh'] as Emote[])), i++); }
    const cats: [string, string, string][] = [['Biscuit', '#d98a45', '#fff1d0'], ['Anchovy', '#4b4a5c', '#8f8a9c'], ['Turnip', '#e8d5b8', '#a87450'], ['Admiral', '#3a3546', '#f4f1ff']];
    for (let k = 0; k < 2; k++) { const q = cats[(k + group - 1) % 4], a = new Agent(`cat${k}`, q[0], new Pet(false, q[1], q[2], null), 'cat', null, 'stand', seed + k, 'heart'); a.pace = 1.3; add(a, i++); }
    if (group === 1) { const a = new Agent('dog', 'Captain', this.dogRig(), 'dog', null, 'stand', seed, 'heart'); a.pace = 2.6; add(a, i++); }
    if (!g.save.seen.includes(s.id)) g.save.seen.push(s.id); if (first) { g.ui.toast('The villagers are coming home'); g.sfx('quest', 0.7); }
    if (this.flag('statue:' + s.id)) this.statue();
  }
  /** Highmere: three with a story, a dozen with opinions, and the guard. */
  private crown(s: Structure) {
    const g = this.g, w = g.world, spots = s.spots ?? [], of = (t: string) => spots.filter(q => q.type === t), fit = (q: { x: number; y: number; z: number }): P3 => roomNear(w, q.x, q.y, q.z) ?? [q.x, q.y, q.z], seed = Math.floor(hash(Math.round(s.x), Math.round(s.z), 6) * 1e6);
    const plaza = of('stall'), mid = plaza.length ? plaza.reduce((a, q) => [a[0] + q.x / plaza.length, a[1] + q.z / plaza.length], [0, 0]) : [s.x, s.z], v: Village = this.village = { s, r: 24, group: 9, people: [], hearth: [mid[0], s.y, mid[1]], statue: null }, homes = of('home'), posts = of('npc'); let i = 0;
    const add = (a: Agent, spot: P3) => { const b = homes[i % Math.max(1, homes.length)]; a.spot = spot; a.home = b ? fit(i >= homes.length ? { x: b.x + 0.9, y: b.y, z: b.z } : b) : spot; a.seat = i++; a.size = 1; g.scene.add(a.rig.root, a.emote); v.people.push(a); a.put(spot); this.next(a, true); };
    const high = s.id === 'kingdom'; if (high) for (const id of ROYALS) { const q = of('royal:' + id)[0]; if (q) add(this.makeNamed(id), fit(q)); }
    const order = posts.map((q, k) => [hash(seed, k, 3), q] as const).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    for (let k = 0; k < 11; k++) {
      const q = folkLook(seed + k * 53), own = NAMES[q.race]; if (k % 4 === 1 && !q.hat && q.race !== 'cat') q.hat = 'wide'; if (k % 3 === 0) q.cape = pick(['#3a4a66', '#5c343b', '#3d5249']);
      const a = new Agent(`folk${k}`, own[(seed + k * 3) % own.length], new Folk(q), 'folk', q.race, q.hold === 'broom' ? 'sweep' : q.hold === 'book' ? 'read' : 'stand', seed + k * 53, pick(['sun', 'bread', 'note', 'laugh'] as Emote[])); a.own = q; add(a, order.length ? fit(order[k % order.length]) : v.hearth);
    }
    const beat = of('beat').map(fit), stand = of('post').map(fit), who = ['Guard Tobin', 'Guard Wilf', 'Guard Asta', 'Guard Bram', 'Guard Ilse', 'Guard Otto', 'Guard Merrin', 'Guard Pim'];
    for (let k = 0; k < stand.length + 2 && k < who.length; k++) {
      const l = folkLook(seed + 900 + k * 7), man = l.race === 'human', q: Look = { race: 'human', skin: man ? l.skin : '#d6a07a', hair: man ? l.hair : '#4b2f25', style: 'short', top: '#8d939c', pants: '#33394a', accent: '#a8874a', cape: '#5c2f34', hold: 'staff', size: 1.02, headExtra: [[-0.29, 0.26, -0.28, 0.58, 0.26, 0.56, '#b9c4d4'], [-0.31, 0.24, -0.3, 0.62, 0.07, 0.6, '#ffce5c'], [-0.05, 0.5, -0.22, 0.1, 0.16, 0.42, '#2f5cb0'], [-0.04, 0.1, 0.26, 0.08, 0.2, 0.05, '#dfe6ee']] };
      const a = new Agent(`folk${20 + k}`, who[k], new Folk(q), 'folk', 'human', 'stand', seed + 900 + k, 'bang'), post = stand[k]; a.own = q; a.pace = 1.7; a.beat = post ? [post] : beat; if (!a.beat.length) continue; add(a, post ?? beat[k % beat.length]);
    }
    const cats: [string, string, string, P3 | undefined][] = [['Her Grace', '#f4f1ff', '#c9c2e8', of('throne').map(fit)[0]], ['Bailiff', '#3a3546', '#8f8a9c', plaza.map(fit)[0]]];
    if (high) cats.forEach(([name, a1, a2, at], k) => { const a = new Agent(`cat${k}`, name, new Pet(false, a1, a2, '#ffce5c'), 'cat', null, 'stand', seed + k, 'heart'); a.pace = 1.3; add(a, at ?? v.hearth); });
    if (!g.save.seen.includes(s.id)) g.save.seen.push(s.id);
  }
  private dogRig() { return new Pet(true, '#c98f5a', '#7a4a2f', this.flag('q:dog') > 1 ? '#e2483d' : null); }
  /** Gifts the whole village wears once a side quest is done. */
  private dress(q: Look) { if (q.ghost) return; if (this.flag('q:bruna') > 1) q.scarf = '#d8473a'; if (this.flag('q:nessa') > 1 && !q.hat && q.race !== 'cat') q.hat = 'flowers'; }
  private makeNamed(id: string): Agent {
    const p = PEOPLE.get(id)!, q: Look = { ...p.look }, done = this.flag('q:' + id) > 1; this.dress(q);
    if (done && (id === 'brannoc' || id === 'hargrim' || id === 'orrin')) q.glow = true;
    if (done && id === 'torvald') q.extra = [[-0.08, 0.2, 0.18, 0.16, 0.16, 0.05, '#6fe8f0'], [-0.04, 0.26, 0.21, 0.07, 0.07, 0.04, '#ffffff']];
    if (done && id === 'dov') q.extra = [...(q.extra ?? []), [-0.14, 0.02, -0.24, 0.1, 0.3, 0.08, '#7fc4d6'], [0.02, -0.04, -0.24, 0.1, 0.34, 0.08, '#a8dcff'], [-0.12, -0.04, -0.23, 0.06, 0.07, 0.06, '#5a90b0'], [0.04, -0.1, -0.23, 0.06, 0.07, 0.06, '#7fa8c8'], [-0.2, 0.32, -0.23, 0.4, 0.04, 0.04, '#6b4631']];
    if (done && id === 'idris') q.headExtra = [...(q.headExtra ?? []), [0.24, 0.42, -0.1, 0.06, 0.34, 0.12, '#ffce5c'], [0.25, 0.7, -0.08, 0.05, 0.1, 0.08, '#fff1a8']]; // a feather, for the finished map
    return new Agent(id, p.name, new Folk(q), q.ghost ? 'ghost' : 'named', q.race, p.work, id.length * 31, p.icon);
  }
  private redress() { // after a quest the clothes change in place, with a puff
    const v = this.village; if (!v) return;
    v.people.forEach((a, k) => {
      if (a.kind === 'cat') return; const old = a.rig, scene = this.g.scene;
      if (a.kind === 'named') a.rig = this.makeNamed(a.id).rig; else if (a.kind === 'dog') a.rig = this.dogRig(); else { const q = a.own ? { ...a.own } : folkLook(a.seed); if (!a.beat) this.dress(q); a.rig = new Folk(q); }
      a.rig.root.position.copy(old.root.position); a.rig.body.rotation.y = old.body.rotation.y; a.rig.root.visible = old.root.visible; scene.remove(old.root); old.dispose(); scene.add(a.rig.root);
      if (a.rig.root.visible && k < 9) this.g.bits.burst(a.pos.x, a.pos.y + 1, a.pos.z, ['#ffce5c', '#fff6e0', '#ff8fb0'], 5, 2);
    });
  }
  private reghost() { const o = this.orrin; if (!o) return; const old = o.a.rig; o.a.rig = this.makeNamed('orrin').rig; o.a.rig.body.rotation.y = old.body.rotation.y; this.g.scene.remove(old.root); old.dispose(); this.g.scene.add(o.a.rig.root); this.bell = 1.5; }
  private drop(a: Agent) { this.g.scene.remove(a.rig.root, a.emote); a.rig.dispose(); }
  private leave() { const v = this.village; if (!v) return; for (const a of v.people) this.drop(a); if (v.statue) { this.g.scene.remove(v.statue); v.statue.geometry.dispose(); } this.village = null; }
  private haunt(s: Structure) {
    const w = this.g.world, q = s.spots?.find(e => e.type === 'npc') ?? { x: s.x + 5, y: s.y, z: s.z }, p = roomNear(w, q.x, q.y, q.z, 5); if (!p) return;
    const a = this.makeNamed('orrin'); a.put(p); a.spot = p; a.pace = 0.7; this.g.scene.add(a.rig.root, a.emote); this.orrin = { a, s };
  }
  /** Thrain's surprise: the hero and Lumi in stone, on a real block so nobody walks through it. */
  private statue() {
    const v = this.village; if (!v || v.statue) return; const g = this.g, w = g.world, k = 'statue:' + v.s.id;
    if (!this.flag(k)) {
      let p: P3 | null = null;
      for (let i = 0; i < 40 && !p; i++) { const a = i * 0.9, r = 3.2 + i * 0.16, x = Math.floor(v.hearth[0] + Math.sin(a) * r), z = Math.floor(v.hearth[2] + Math.cos(a) * r); if (Math.hypot(g.hero.pos.x - x - 0.5, g.hero.pos.z - z - 0.5) < 1.6 || v.people.some(q => Math.hypot(q.pos.x - x - 0.5, q.pos.z - z - 0.5) < 1.1) || (v.s.spots ?? []).some(q => Math.hypot(q.x - x - 0.5, q.z - z - 0.5) < 2)) continue; const f = standable(w, x, z, Math.round(v.hearth[1]), 1); if (f >= 0 && [0, 1, 2, 3].every(d => standable(w, x + DX[d], z + DZ[d], f, 0) === f)) p = [x, f, z]; }
      if (!p) return; this.setFlag(k); this.setFlag('stX', p[0]); this.setFlag('stY', p[1]); this.setFlag('stZ', p[2]);
    }
    const x = this.flag('stX'), y = this.flag('stY'), z = this.flag('stZ'); if (!w.get(x, y, z)) w.set(x, y, z, B.stone_brick);
    const a = '#a3a7b5', b = '#8c909f', d = '#74788a', l = '#c3c7d2', q: Box[] = [[-0.42, 0, -0.42, 0.84, 0.1, 0.84, l], [-0.22, 0.1, -0.12, 0.2, 0.5, 0.24, b], [0.02, 0.1, -0.12, 0.2, 0.5, 0.24, d], [-0.25, 0.58, -0.15, 0.5, 0.52, 0.3, a], [-0.26, 1.0, -0.17, 0.52, 0.12, 0.34, l], [-0.28, 1.12, -0.25, 0.56, 0.48, 0.52, a], [-0.31, 1.4, -0.3, 0.62, 0.26, 0.58, b], [-0.17, 1.24, 0.26, 0.09, 0.12, 0.02, d], [0.08, 1.24, 0.26, 0.09, 0.12, 0.02, d], [-0.06, 1.2, 0.26, 0.12, 0.1, 0.1, l], [0.26, 0.98, -0.08, 0.16, 0.6, 0.16, b], [-0.42, 0.62, -0.08, 0.16, 0.46, 0.16, b], [0.22, 1.62, -0.12, 0.26, 0.26, 0.26, '#ffe9a8'], [0.28, 1.56, -0.06, 0.14, 0.38, 0.14, '#fff6e0'], [-0.38, 0.1, 0.26, 0.3, 0.05, 0.12, '#7f9a62'], [0.2, 0.1, 0.3, 0.16, 0.06, 0.1, '#ff8fb0']];
    const m = new THREE.Mesh(geo(q), actorMat); m.position.set(x + 0.5, y + 1, z + 0.5); m.rotation.y = Math.PI / 4; m.castShadow = m.receiveShadow = true; g.scene.add(m); v.statue = m;
  }

  /* ---------- daily life ---------- */
  private hour(a: Agent): 'work' | 'gather' | 'bed' {
    if (a.beat || (a.id === 'king' && this.g.time > 0.24 && this.g.time < 0.95)) return 'work';
    const t = this.g.time, late = a.kind === 'named' ? 0.95 : 0.87;
    if ((t > late || t < 0.235) && !(a.kind === 'named' && this.g.save.quest <= 5) && !a.pet) return 'bed'; // someone always waits up for the first meeting
    return t > 0.7 || t < 0.235 ? 'gather' : 'work';
  }
  /** Choose what to do next. `now` places the villager there at once (used when the hero walks into view). */
  private next(a: Agent, now = false) {
    const v = this.village, w = this.g.world; if (!v) return; let to: P3 | null = null, doing: Doing = 'wander', face: P3 | undefined; const h = this.hour(a), r = v.r;
    if (a.beat) { to = pick(a.beat); doing = 'work'; }
    else if (ROYALS.includes(a.id) && h === 'work') { to = a.spot; doing = 'work'; }
    else if (h === 'bed') { to = a.home; doing = 'bed'; }
    else if (h === 'gather') { const an = a.seat / 11 * Math.PI * 2 + 0.3, R = 3 + (a.seat * 2 % 3) * 0.6; to = roomNear(w, v.hearth[0] + Math.sin(an) * R, v.hearth[1], v.hearth[2] + Math.cos(an) * R, 2); doing = 'gather'; face = v.hearth; }
    else if (a.spot && Math.random() < (a.kind === 'named' ? 0.78 : a.pet ? 0.2 : 0.5)) { to = a.spot; doing = 'work'; }
    else if (!a.pet && Math.random() < 0.45) { const o = pick(v.people.filter(q => q !== a && !q.asleep && !q.delay && q.speed < 0.1)); if (o) { const an = Math.random() * 6.28; to = roomNear(w, o.pos.x + Math.sin(an) * 1.5, o.pos.y, o.pos.z + Math.cos(an) * 1.5, 2); doing = 'visit'; face = [o.pos.x, o.pos.y, o.pos.z]; } }
    if (!to) { const an = Math.random() * 6.28, d = (0.25 + Math.random() * 0.6) * r; to = roomNear(w, v.hearth[0] + Math.sin(an) * d, v.s.y, v.hearth[2] + Math.cos(an) * d, 3); doing = 'wander'; }
    if (!to) { a.wait = 4; return; }
    if (now) { a.put(to); this.arrive(a, doing, face ?? null); } else a.plan = { x: to[0], y: to[1], z: to[2], doing, face };
  }
  private arrive(a: Agent, doing: Doing, face: P3 | null) {
    a.doing = doing; a.face = face; a.way = []; a.speed = 0; a.stuck = a.tries = 0;
    if (doing === 'bed') { a.asleep = true; a.wait = 2; } else a.wait = doing === 'work' ? 10 + Math.random() * 14 : doing === 'gather' ? 14 + Math.random() * 20 : 3 + Math.random() * 5;
    if (face) a.yaw = Math.atan2(face[0] - a.pos.x, face[2] - a.pos.z);
    if (doing === 'visit') a.show(pick(['dots', a.icon, 'laugh'] as Emote[]));
  }
  private restPose(a: Agent): Pose { return a.pet ? 'sit' : a.talking || a.doing === 'visit' ? 'talk' : a.doing === 'work' ? a.work : a.doing === 'gather' ? 'sit' : 'idle'; }

  update(dt: number) {
    const g = this.g; this.last = performance.now();
    if ((this.scan -= dt) <= 0) { this.scan = 0.8; this.look(); }
    this.planned = false;
    if (this.village) { const P = this.village.people; for (let i = 0; i < P.length; i++) this.live(P[i], dt, P); }
    const o = this.orrin; if (!o) return;
    const a = o.a; a.size = clamp(a.size + (a.gone ? -dt : dt) * 0.6, 0, 1); ghostly.opacity = 0.72 * a.size;
    if (a.gone && a.size <= 0) { this.drop(a); this.orrin = null; return; }
    this.drift(a, o.s, dt); if (this.flag('q:orrin') > 1 && (this.bell -= dt) <= 0) { this.bell = 26; g.sfx('soul', 0.4, a.pos.x, a.pos.z); a.show('note', 2.5); } this.draw(a, dt);
  }
  private drift(a: Agent, s: Structure, dt: number) { // ghosts ignore walls, and are smug about it
    const h = this.g.hero.pos, near = Math.hypot(h.x - a.pos.x, h.z - a.pos.z) < 3.4; a.t += dt; a.wave = Math.max(0, a.wave - dt); a.greetT -= dt;
    if (!near && !a.talking) { const an = a.t * 0.09 + a.seed, r = Math.min(2.5, s.r * 0.3), dx = a.spot![0] + Math.sin(an) * r - a.pos.x, dz = a.spot![2] + Math.cos(an * 1.3) * r - a.pos.z, l = Math.hypot(dx, dz) || 1, v = Math.min(a.pace, l); a.pos.x += dx / l * v * dt; a.pos.z += dz / l * v * dt; if (l > 0.3) a.yaw = Math.atan2(dx, dz); }
    else { a.yaw = Math.atan2(h.x - a.pos.x, h.z - a.pos.z); if (a.greetT <= 0) { a.greetT = 60; a.wave = 1.6; a.show(this.g.save.bonds.orrin ? 'heart' : 'bang'); } }
    const f = this.g.world.floorAt(a.pos.x, a.spot![1] + 2.01, a.pos.z); a.pos.y += (Math.max(f, a.spot![1]) - a.pos.y) * Math.min(1, dt * 2); a.visY = a.pos.y; a.speed = 0; a.headYaw = 0; a.pose = a.talking ? 'talk' : 'idle';
  }

  private live(a: Agent, dt: number, all: Agent[]) {
    const g = this.g, h = g.hero.pos, p = a.pos; a.t += dt; a.wave = Math.max(0, a.wave - dt); a.greetT -= dt;
    if (a.delay > 0) { a.delay -= dt; if (a.delay > 0) return; a.delay = 0; g.bits.burst(p.x, p.y + 0.8, p.z, ['#fff1a8', '#ffce5c', '#8fd8ff'], 8, 2.4); }
    if (a.asleep) {
      a.size = 1; a.speed = 0; a.headYaw = 0; a.wave = 0; a.pose = 'sleep'; if ((a.wait -= dt) <= 0) { a.wait = 4 + Math.random() * 3; a.show('zzz', 2.4); if (this.hour(a) !== 'bed') { a.asleep = false; a.emoteT = 0; this.next(a); } }
      if (Math.hypot(h.x - p.x, h.z - p.z) < 14) this.draw(a, dt); return;
    }
    a.size = Math.min(1, a.size + dt * 3);
    const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz), seeing = d < 5.5 && Math.abs(h.y - p.y) < 3;
    if (seeing && a.greetT <= 0 && !a.talking) { a.greetT = 45 + Math.random() * 40; a.wave = 1.7; a.show(a.pet || (g.save.bonds[a.id] ?? 0) >= 2 ? 'heart' : a.kind === 'named' && !this.flag('met:' + a.id) ? 'bang' : a.icon); }
    // stop for a moment when the hero comes close, so talking is easy
    const held = a.talking || (d < 2.3 && a.pauseT > 0); a.pauseT = d < 2.3 ? a.pauseT - dt : Math.min(5, a.pauseT + dt * 0.3);
    if (a.kind === 'dog' && this.flag('q:dog') > 1) this.heel(a, d, dt);
    if (!held && a.plan && !this.planned) { // at most one search per frame
      this.planned = true; const q = a.plan, r = route(g.world, p.x, p.y, p.z, q.x, q.z); a.way = r.way; a.step = 0; a.plan = null;
      a.doing = r.miss > 2.5 && q.doing !== 'follow' ? 'wander' : q.doing; a.face = q.face ?? null; if (!r.way.length) this.arrive(a, a.doing, a.face);
    }
    let vx = 0, vz = 0; const to = a.way[a.step];
    if (to && !held) {
      const ex = to[0] - p.x, ez = to[2] - p.z, l = Math.hypot(ex, ez), end = a.step === a.way.length - 1;
      if (l < (end ? 0.12 : 0.3)) { if (end) this.arrive(a, a.doing, a.face); else a.step++; a.stuck = 0; }
      else { const v = Math.min(l / Math.max(dt, 0.001), a.pace * (a.doing === 'follow' && d > 6 ? 1.6 : 1) * (g.rain > 0.4 && !a.pet ? 1.35 : 1)); vx = ex / l * v; vz = ez / l * v; a.yaw = Math.atan2(vx, vz); }
    } else if (!a.plan && !held && (a.wait -= dt) <= 0) this.next(a);
    const going = !!to && !held;
    if (!going) for (const o of all) if (o !== a && !o.asleep && !o.delay) { const ox = p.x - o.pos.x, oz = p.z - o.pos.z, l = Math.hypot(ox, oz); if (l > 0.01 && l < 0.55) { vx += ox / l * 0.5; vz += oz / l * 0.5; } } // make room
    if (d < 0.6 && d > 0.01 && Math.abs(h.y - p.y) < 1) { vx -= dx / d * 1.6; vz -= dz / d * 1.6; }
    this.walk(a, vx, vz, dt, going);
    const moving = a.speed > 0.25 && going; a.pose = moving ? 'walk' : this.restPose(a); a.phase += a.speed * dt * (a.pet ? 7 : a.race === 'dwarf' ? 5.4 : 4.4);
    // eyes on the hero
    const look = Math.atan2(dx, dz) - a.rig.body.rotation.y, rel = Math.atan2(Math.sin(look), Math.cos(look)); a.headYaw = seeing && Math.abs(rel) < 2.2 ? clamp(rel, -1.05, 1.05) : 0;
    if (held || (seeing && !moving && d < 3 && a.doing !== 'work')) a.yaw = Math.atan2(dx, dz);
    else if (!moving && a.face) a.yaw = Math.atan2(a.face[0] - p.x, a.face[2] - p.z);
    // small talk
    if (!moving && !a.talking && (a.chatT -= dt) <= 0) {
      a.chatT = 6 + Math.random() * 9; if (a.work === 'hammer' && a.doing === 'work' && d < 14) g.sfx('mine', 0.12, p.x, p.z);
      if (a.emoteT <= 0 && (a.doing === 'gather' || a.doing === 'visit' || Math.random() < 0.35)) a.show(a.pet ? pick(['heart', a.kind === 'cat' ? 'fish' : 'bang', 'zzz'] as Emote[]) : g.rain > 0.4 ? 'drop' : a.doing === 'gather' ? pick(['laugh', 'note', 'flame', 'bread', 'dots'] as Emote[]) : pick([a.icon, 'dots'] as Emote[]));
    }
    this.draw(a, dt);
  }
  private heel(a: Agent, d: number, dt: number) { // a dog with a job
    const v = this.village!, h = this.g.hero.pos; if (Math.hypot(h.x - v.s.x, h.z - v.s.z) > v.s.r + 30) { if (a.doing === 'follow') this.next(a); return; }
    if (d > 3.2) { a.stuck += dt; if (a.doing !== 'follow' || !a.way.length || a.stuck > 1.2) { a.stuck = 0; const an = this.g.hero.yaw + 2.6; a.plan = { x: h.x + Math.sin(an) * 1.4, y: h.y, z: h.z + Math.cos(an) * 1.4, doing: 'follow' }; } } else if (d < 1.9 && a.doing === 'follow') { a.way = []; a.wait = 3; }
  }
  private walk(a: Agent, vx: number, vz: number, dt: number, wants: boolean) {
    const w = this.g.world, p = a.pos, x0 = p.x, z0 = p.z, feet = Math.floor(p.y + 0.05); a.speed = 0;
    if (solidAt(w, p.x, p.y, p.z)) { const q = roomNear(w, p.x, p.y, p.z, 4) ?? a.spot; if (q) { p.set(q[0], q[1], q[2]); a.way = []; a.wait = 0.5; } return; } // somebody built a wall on them
    for (let k = 0; k < 2; k++) {
      const mx = k ? 0 : vx * dt, mz = k ? vz * dt : 0; if (!mx && !mz) continue; const X = p.x + mx, Z = p.z + mz;
      if (!solidAt(w, X, p.y, Z)) { if (wants || (w.floorAt(X, p.y + 0.05, Z) >= p.y - 1.1 && !(p.y < SEA + 0.1 && w.isWater(Math.floor(X), Math.floor(Z))))) { p.x = X; p.z = Z; } }
      else if (wants && !solidAt(w, X, feet + 1, Z) && !solidAt(w, p.x, feet + 1, p.z)) { p.x = X; p.z = Z; p.y = feet + 1; a.vy = 0; }
    }
    let f = 0; for (let i = 0; i < 4; i++) f = Math.max(f, w.floorAt(p.x + (i & 1 ? RAD : -RAD), p.y + 0.05, p.z + (i & 2 ? RAD : -RAD)));
    a.vy = Math.max(-18, a.vy - 20 * dt); p.y += a.vy * dt; if (p.y <= f) { p.y = f; a.vy = 0; }
    a.speed = dt > 0 ? Math.hypot(p.x - x0, p.z - z0) / dt : 0; if (!wants || a.doing === 'follow') return;
    if (a.speed >= a.pace * 0.25) { a.stuck = Math.max(0, a.stuck - dt); return; }
    if ((a.stuck += dt) < 1.1) return; a.stuck = 0; // try another way twice, then simply step over the trouble
    if (++a.tries > 2) { const q = a.way[a.step]; if (q) { p.set(q[0], q[1], q[2]); a.vy = 0; } a.tries = 0; } else { const e = a.way[a.way.length - 1]; if (e) a.plan = { x: e[0], y: e[1], z: e[2], doing: a.doing, face: a.face ?? undefined }; a.way = []; }
  }
  private draw(a: Agent, dt: number) {
    const r = a.rig.root, p = a.pos; a.visY += (p.y - a.visY) * Math.min(1, dt * 14); if (Math.abs(a.visY - p.y) > 1.6) a.visY = p.y;
    r.visible = a.size > 0.02; r.position.set(p.x, a.visY, p.z); a.rig.body.scale.setScalar(a.size < 1 && a.kind !== 'ghost' ? 0.3 + a.size * 0.7 : 1);
    const turn = a.yaw - a.rig.body.rotation.y; a.rig.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9); a.rig.pose(dt, a);
    // speech bubble, or a gold mark when there is something to ask
    a.emoteT -= dt; const ask = a.emoteT <= 0 && !a.talking && !a.asleep && this.wants(a), m = a.emote; m.visible = (a.emoteT > 0 || ask) && r.visible; if (!m.visible) return;
    if (ask) m.geometry = emoteShape('quest'); const yaw = this.g.view?.yaw ?? Math.PI / 4, low = (a.pose === 'sit' || a.pose === 'sleep') && !a.pet ? 0.35 : a.kind === 'ghost' ? -0.42 : 0;
    m.position.set(p.x, a.visY + a.rig.height + 0.24 - low + Math.sin(a.t * 3) * 0.05, p.z); m.rotation.set(-this.g.view.pitch, yaw, 0); m.scale.setScalar((ask ? 1.3 : Math.min(1, a.emoteT * 6 + 0.01)) * (a.pet ? 0.75 : 1));
  }
  private wants(a: Agent): boolean {
    const g = this.g; if (a.kind === 'dog') return this.flag('q:dog') < 2 && this.can('bone', 1); if (a.kind !== 'named' && a.kind !== 'ghost') return false; if (a.id === 'king' && this.flag('met:king')) { const l = dutyLabel(g); if (l && (l.startsWith('Report') || !this.flag('royal:on'))) return true; } if (!this.flag('met:' + a.id)) return a.id === 'brannoc' || ROYALS.includes(a.id) || a.kind === 'ghost' || g.save.quest > 5;
    const s = this.flag('q:' + a.id); return s === 1 ? this.ready(PEOPLE.get(a.id)!.quest) : s === 0 && this.flag('noask:' + a.id) !== g.day + 1;
  }
  private can(id: ItemId, n: number) { return (this.g.count(id) ?? 0) >= n; }
  private ready(q: Quest) { return q.need ? this.can(q.need, q.n ?? 1) : !!q.ready?.(this.g); }

  /* ---------- for main and the map ---------- */
  private awake(): Agent[] { const o = this.village ? this.village.people.filter(a => !a.asleep && !a.delay) : []; if (this.orrin && !this.orrin.a.gone) o.push(this.orrin.a); return o; }
  nearest(x: number, z: number, r: number): NpcInfo | null {
    let b: Agent | null = null, bd = r; const y = this.g.hero.pos.y;
    const see = (a: Agent) => { if (a.delay || a.gone || Math.abs(a.pos.y - y) > 2.5) return; const d = Math.hypot(a.pos.x - x, a.pos.z - z) + (a.pet || a.asleep ? 0.35 : 0); if (d < bd) { bd = d; b = a; } };
    this.village?.people.forEach(see); if (this.orrin) see(this.orrin.a); const a = b as Agent | null;
    return a && { id: a.asleep ? 'door:' + a.id : a.id, name: a.asleep ? `${a.name} (asleep)` : a.name, x: a.pos.x, y: a.pos.y, z: a.pos.z };
  }
  list(): NpcInfo[] { return this.awake().filter(a => a.kind !== 'folk' && a.kind !== 'cat').map(a => ({ id: a.id, name: a.name, x: a.pos.x, y: a.pos.y, z: a.pos.z })); }

  /* =============================== talking =============================== */
  /** Lines come back in a shuffled order, so nothing repeats until all of it was heard. */
  private deal<T>(key: string, a: readonly T[]): T {
    let q = this.bag.get(key); if (!q || !q.length) { q = a.map((_, i) => i); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } this.bag.set(key, q); } return a[Math.min(a.length - 1, q.pop()!)];
  }
  private once(k: string) { if (this.flag(k)) return false; this.setFlag(k); return true; }
  private today(k: string) { if (this.flag(k) === this.g.day + 1) return false; this.setFlag(k, this.g.day + 1); return true; } // +1 so day 0 counts too
  private bond(id: string) { return Math.floor((this.g.save.bonds[id] ?? 0) + 1e-6); }
  private grow(id: string, by: number) {
    const b = this.g.save.bonds, was = this.bond(id); b[id] = Math.min(5, Math.round(((b[id] ?? 0) + by) * 100) / 100); const now = this.bond(id), a = this.find(id); a?.show('heart', 2.6);
    if (now > was) { this.g.sfx('levelup', 0.6); this.g.ui.toast(`${PEOPLE.get(id)?.name ?? id}: bond ${now} of 5`); if (a) this.g.bits.burst(a.pos.x, a.pos.y + 1.6, a.pos.z, ['#ff8a78', '#e2483d', '#ffd0c8'], 12, 2.6); }
  }
  private find(id: string): Agent | null { return this.awake().find(a => a.id === id) ?? null; }
  private pay(items: Partial<Record<ItemId, number>>) { for (const [k, n] of Object.entries(items)) this.g.give(k as ItemId, n); }

  async talk(id: string): Promise<void> {
    if (this.busy) return; const g = this.g;
    if (id.startsWith('door:')) { const p = PEOPLE.get(id.slice(5)), a = this.village?.people.find(q => q.id === id.slice(5)); await g.ui.talk([{ who: a?.name ?? p?.name ?? '', text: p?.door ?? '(Fast asleep. Smiling about something.)', portrait: p?.id ?? (a?.pet ? '' : 'villager:' + a?.name) }]); return; }
    const a = this.find(id); if (!a) return; this.busy = true; a.talking = true; a.wave = 0; a.emoteT = 0;
    const dx = a.pos.x - g.hero.pos.x, dz = a.pos.z - g.hero.pos.z; if (Math.hypot(dx, dz) > 0.2) { g.hero.yaw = Math.atan2(dx, dz); a.yaw = Math.atan2(-dx, -dz); }
    // the world is paused during a talk: keep this one person moving anyway
    let t0 = performance.now(); const live = (t: number) => { if (!a.talking) return; const dt = clamp((t - t0) / 1000, 0, 0.05); t0 = t; if (performance.now() - this.last > 120) { a.t += dt; a.pose = a.pet ? 'sit' : 'talk'; a.speed = 0; this.draw(a, dt); } requestAnimationFrame(live); }; requestAnimationFrame(live);
    try { if (a.pet) await this.petting(a); else if (a.kind === 'folk') await this.folkTalk(a); else await this.namedTalk(PEOPLE.get(id)!, a); } finally { a.talking = false; this.busy = false; a.wait = Math.max(a.wait, 1.5); }
    g.emit({ k: 'talk', npc: id });
  }

  private async petting(a: Agent) {
    const g = this.g, say = (text: string, choices?: string[]) => g.ui.talk([{ who: a.name, portrait: '', text, choices }]); this.setFlag('pets', this.flag('pets') + 1); a.show('heart', 3); a.wave = 2; g.bits.burst(a.pos.x, a.pos.y + 0.7, a.pos.z, ['#ff8a78', '#ffd0c8'], 6, 1.8);
    if (a.kind === 'cat') { await say(this.deal('cat', CATS).replace('%', a.name)); return; }
    if (this.flag('q:dog') < 2) {
      if (!this.can('bone', 1)) { this.setFlag('q:dog'); await say(this.deal('nobone', ['(He sits very straight. He looks at your bag. He would like it to contain a bone.)', '(Wag. Wag. Sniff. No bone. He forgives you, but he will ask again.)'])); return; }
      const c0 = await say('(He has seen the bone. He is trying to be brave about it.)', ['Give him the bone', 'Just pet him']);
      if (c0 === 0 && g.take('bone', 1)) { this.setFlag('q:dog', 2); this.setFlag('favours', this.flag('favours') + 1); this.redress(); g.sfx('levelup', 0.5); g.ui.toast('Captain is your dog now', 'bone'); await say('(He buries it, digs it up, and gives it back. Then he falls in at your heel. That is that.)'); return; }
    }
    await say(this.deal('dog', DOG));
  }

  private async folkTalk(a: Agent) {
    const g = this.g, L = FOLK, small = ((a.own ?? folkLook(a.seed)).size ?? 1) < 0.8, city = this.village?.s.id === 'kingdom'; let line: string | null = null;
    if (city && (a.beat || Math.random() < 0.7)) line = a.beat ? this.deal('cguard', CITY.guard) : small ? this.deal('ckid', CITY.kid) : this.deal('cfolk', CITY.folk);
    else if (small) line = this.deal('kid', L.kid);
    else if (g.save.flags.ended && this.today('f:after')) line = L.after[0];
    else if (g.rain > 0.4 && Math.random() < 0.6) line = this.deal('frain', L.rain); else if (g.night > 0.5 && Math.random() < 0.5) line = this.deal('fnight', L.night);
    else {
      for (const b of ['dragon', 'widow', 'warden'] as const) if (!line && g.save.bosses.includes(b) && this.once('f:' + b)) line = L[b][0];
      if (!line && this.flag('q:nessa') > 1 && this.once('f:flowers')) line = L.flowers[0]; if (!line && this.flag('q:bruna') > 1 && this.once('f:scarf')) line = L.scarf[0]; if (!line && this.village?.statue && this.once('f:statue')) line = L.statue[0]; if (!line && g.save.lit.length > 1 && this.once('f:lit')) line = L.lit[0];
    }
    await g.ui.talk([{ who: a.name, portrait: 'villager:' + a.name, text: line ?? this.deal('any' + a.race, [...L.any, ...(a.race === 'dwarf' ? L.dwarf : a.race === 'elf' ? L.elf : a.race === 'cat' ? L.cat : [])]) }]);
    if (this.today('fg:' + a.id) && Math.random() < 0.3) { const it = pick(['apple', 'berries', 'fiber', 'coin', 'mushroom'] as ItemId[]); g.give(it, it === 'coin' ? 2 : 1); a.show('heart'); }
  }

  private greeting(p: Person): string {
    const g = this.g, b = this.bond(p.id), id = p.id, k = b >= 4 ? 2 : b >= 2 ? 1 : 0;
    if (g.hp <= g.maxHp * 0.35) return p.hurt;
    if (g.save.flags.ended && this.once(`after:${id}`)) return p.after;
    for (const q of ['dragon', 'widow', 'warden'] as BossId[]) if (g.save.bosses.includes(q) && this.once(`b:${id}:${q}`)) return p.boss[q];
    const n = g.save.lit.length; if (n >= 4 && this.once(`l4:${id}`)) return p.lit[1]; if (n >= 2 && n < 4 && this.once(`l2:${id}`)) return p.lit[0];
    if (g.rain > 0.4 && this.today(`r:${id}`)) return p.rain; if (g.night > 0.5 && this.today(`n:${id}`)) return p.night;
    return this.deal(`hi${id}${k}`, p.hi[k]);
  }
  private async namedTalk(p: Person, a: Agent) {
    const g = this.g, id = p.id, say = (t: string[], choices?: string[]) => g.ui.talk(t.map((text, i): Line => ({ who: p.name, text, portrait: id, choices: i === t.length - 1 ? choices : undefined })));
    const met = !this.once('met:' + id); let open: string[] = met ? [this.greeting(p)] : p.intro, talked = false;
    if (this.today('talk:' + id)) this.grow(id, 0.35);
    if (this.bond(id) >= 5 && this.once('top:' + id)) { await say(p.top.lines); if (p.top.cards) await g.ui.cards(p.top.cards); if (p.top.give) this.pay(p.top.give); if (id === 'idris') for (let i = 0; i < 4; i++) this.reveal(true); return; }
    for (let round = 0; round < 12; round++) {
      const opts: [string, () => Promise<boolean>][] = [], q = p.quest, qs = this.flag('q:' + id);
      opts.push([talked ? 'Tell me more' : 'Talk', async () => { const b = this.bond(id), k = b >= 4 ? 2 : b >= 2 ? 1 : 0; talked = true; await say(this.deal(`chat${id}${k}`, p.chat[k])); return true; }]);
      if (id === 'nessa' && g.hp < g.maxHp) opts.push(['Patch me up', async () => { g.heal(g.maxHp); g.sfx('levelup', 0.5); await say([this.deal('patch', ['There. Good as old. New is not what we do here.', 'Done. You may cry now, or say thank you. Same price.'])]); return true; }]);
      if (id === 'idris') { const fee = this.bond(id) >= 3 || !this.flag('hint') ? 0 : 5; opts.push([`Where to go? (${fee ? fee + ' coins' : 'free'})`, async () => { if (fee && !g.take('coin', fee)) { await say(['Five coins. Pencils do not grow on trees. Well. They do. But it takes ages.']); return true; } const t = this.reveal(); if (t) this.setFlag('hint', this.flag('hint') + 1); else if (fee) g.give('coin', fee, true); await say([t ?? 'You know more than my map does. I am proud, and slightly out of work.']); return true; }]); }
      if (p.shop) opts.push(['Trade', async () => { const cut = this.bond(id) >= 3 ? 0.8 : 1; g.ui.trade(p.shopName ?? p.name, p.shop!(g, this.bond(id)).map(o => (o.give.coin ? { ...o, give: { ...o.give, coin: Math.max(1, Math.round(o.give.coin * cut)) } } : o))); return false; }]);
      if (id === 'king') { const l = dutyLabel(g); if (l) opts.push([l, async () => { await duty(g, say, i => this.pay(i)); return true; }]); }
      if (id === 'captain') opts.push(['What do they call me here?', async () => { await say([`On the roll? You are "${titleOf(g)}". ${(g.save.flags.royal ?? 0) < 5 ? 'The mayor has more for you to do. He always does.' : 'There is nothing above that. I checked. I was jealous.'}`]); return true; }]);
      if (id === 'brannoc' || id === 'captain') opts.push(['Socket a core', async () => { g.ui.socket(); return false; }]);
      if (qs < 2) opts.push([qs ? q.label : 'Need any help?', async () => {
        if (!qs) { const c0 = await say(q.ask, ['I will do it', 'Not today']); if (c0 === 0) { this.setFlag('q:' + id); await say([q.yes]); } else this.setFlag('noask:' + id, g.day + 1); return true; }
        if (!this.ready(q) || (q.need && !g.take(q.need, q.n ?? 1))) { await say([q.wait]); return true; }
        this.setFlag('q:' + id, 2); this.setFlag('favours', this.flag('favours') + 1); g.sfx('quest'); if (id === 'thrain') this.statue(); if (a.kind === 'ghost') this.reghost(); else this.redress(); await say(q.done); this.pay(q.pay); g.ui.toast(q.toast); this.grow(id, 1); return true;
      }]);
      const have = this.flag('gift:' + id) !== g.day + 1 ? this.presents(p) : [];
      if (have.length) opts.push(['Give a present', async () => {
        const c0 = await say([this.deal('gift', ['Is that for me?', 'What have you got there?'])], [...have.map(k => g.def(k)?.name ?? k), 'Never mind']), k = have[c0]; if (!k || !g.take(k, 1)) return true;
        this.setFlag('gift:' + id, g.day + 1); const like = p.likes.includes(k); g.sfx('soul', 0.4); await say([like ? p.love : p.thanks]); this.grow(id, like ? 0.7 : 0.25); return true;
      }]);
      opts.push(['Goodbye', async () => { await say([this.deal('bye' + id, p.bye)]); return false; }]);
      const c0 = await say(open, opts.map(o => o[0])), o = opts[c0] ?? opts[opts.length - 1]; if (!(await o[1]())) return; open = [this.deal('menu' + id, p.menu)];
    }
  }
  /** Up to four things in the bag worth giving; what they like comes first (a quiet hint). */
  private presents(p: Person): ItemId[] {
    const have = new Set<ItemId>(); for (const s of this.g.save.inv?.slots ?? []) if (s && s.n > 0 && !['coin', 'soil', 'sand', 'snow'].includes(s.id) && !/^(sword|dagger|axe|spear|bow|pick|armor|core)_|^(shadowbane|widow_cutlass|heatstrike|skyreach|ashura|dawnpiercer|warden_link|drowned_pearl|dragon_heart|first_light|glider|arrow|chest|table|forge)$/.test(s.id)) have.add(s.id);
    return [...have].sort((a, b) => Number(p.likes.includes(b)) - Number(p.likes.includes(a))).slice(0, 4);
  }
  /** Idris marks the nearest place you have not seen. Returns what he says, or null when nothing is left. */
  private reveal(quiet = false): string | null {
    const g = this.g, h = g.hero.pos, seen = g.save.seen; let s: Structure | null = null, bd = 1e9;
    for (const r of [150, 320, 640]) { for (const q of this.places(h.x, h.z, r)) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < bd && d > 24 && !seen.includes(q.id) && !['keep', 'galleon', 'nest'].includes(q.kind)) { bd = d; s = q; } } if (s) break; }
    if (!s) return null; const dx = s.x - h.x, dz = s.z - h.z; seen.push(s.id); g.ui.toast(`On your map: ${s.name}`); if (quiet) return s.name;
    const way = (Math.abs(dz) > Math.abs(dx) * 0.45 ? (dz < 0 ? 'north' : 'south') : '') + (Math.abs(dx) > Math.abs(dz) * 0.45 ? (dx < 0 ? 'west' : 'east') : ''), far = Math.max(10, Math.round(bd / 10) * 10);
    const tip: Partial<Record<Structure['kind'], string>> = { beacon: 'A dead beacon. Take light shards.', kingdom: 'A walled town! With a mayor in it. Comb your hair.', keep: 'Bring a friend. Or two swords.', nest: 'It is warm there. Too warm.', galleon: 'A ship, on dry land. I checked twice.', greattree: 'A tree so big I drew it on two pages.', cavemouth: 'A hole. A good one.', ruin: 'Lovely by day. Talkative by night.', camp: 'Bandits. They steal pencils.', village: 'Empty houses. For now.' };
    return `${s.name}, ${far} steps ${way || 'that way'}. ${tip[s.kind] ?? ''}`.trim();
  }
}
