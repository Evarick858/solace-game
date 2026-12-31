import * as THREE from 'three';
import { clamp, lerp } from './world';
import { type Box, bodyMat, boxGeo } from './actors';
import { Boss, type J, TAU, out3, rnd } from './boss';
import { PALS, type Vx } from './vfx';
import type { Mark } from './weapons';
import type { Enemies } from './enemies';
import type { Hit } from './api';

/* ================= the Hollow Warden ================= */
/** Heights of the hips, so that pose and collapse agree. */
const HIP = 2.45, LEG = 2.4;
/** how far from the middle it may stand, and how far its floor reaches */ const RIM = 15, FLOOR = 16.8;
const STONES = ['#5a4a44', '#3a3034', '#7a5a48', '#2b2a2f'], RED = '#ff4a1c', FORCE = ['#240a06', '#8a2c0e', '#ff8a2e', '#ffd890', '#ffffff'], CHAIN = 13;
/** s: 0 resting, 1 circling, 2 aiming, 3 flying out, 4 in the floor, 5 called back, 6 flying home */
interface Piece { g: J; s: number; t: number; a: number; len: number; x: number; z: number; hit: boolean }
interface Ring { r: number; q: Vx[]; hit: boolean }
export class Warden extends Boss {
  private b: J; private head: J; private jaw: J; private armL: J; private armR: J; private sword: J; private cape: J; private legL: J; private legR: J; private rage: J[] = []; private pose0 = new Float32Array(8); private combo = 0; private stride = 0; private foot = 0;
  /** what does not turn with the body */ private out = new THREE.Group(); private ghost = bodyMat(); private bell: J; private clap: J; private links: THREE.InstancedMesh; private hook: J; private bits6: Piece[] = []; private holds: Vx[] = []; private rings: Ring[] = []; private due: string[] = []; private since: Record<string, number> = {}; private reach = 0; private caught = false; private fire: Vx | null = null; private ache = 0; private mourn = false; private swung = 0; private step = 0; private o3 = new THREE.Object3D(); private wall = 0;
  constructor(E: Enemies, x: number, y: number, z: number) {
    super('warden', E, x, y, z); this.title = 'The Hollow Warden'; this.sub = 'It still guards a door that is gone'; this.max = this.hp = 840; this.r = 1.3; this.h = 5.6; this.introTime = 3.4; this.glow = ['#ffc9a0', '#ff4a1c', '#4a0e06']; this.names = [['It remembers the chain', 'Something on the other end still pulls'], ['The door stands open', 'It was guarding us from the inside']]; this.loot = [['shadowbane', 1], ['core_soul', 1], ['coin', 30], ['light_shard', 3]];
    const I = '#34333a', P = '#52505a', E2 = '#8a8378', R = '#6e4434', N = '#c9bc9c', Nd = '#968a70', C = '#451614', Cd = '#2c0e0e', V = '#08070a', F = '*#ff5a1e', Fh = '*#ffb45a';
    // trunk: an empty suit, split open down the front; only ribs and one coal inside
    this.b = this.joint([
      [-0.6, -0.15, -0.42, 1.2, 0.45, 0.84, P], [-0.66, 0.2, -0.46, 1.32, 0.14, 0.92, R], [-0.24, -0.6, 0.34, 0.48, 0.8, 0.12, C], [-0.14, -1.0, 0.36, 0.28, 0.42, 0.08, Cd],
      [-0.16, 0.3, -0.34, 0.32, 1.6, 0.2, Nd], // spine
      [-0.62, 0.34, -0.3, 1.24, 0.9, 0.14, V], [-1.0, 1.1, -0.4, 2.0, 0.9, 0.16, V],
      [-0.72, 0.5, 0.2, 0.52, 0.13, 0.2, N], [0.2, 0.5, 0.2, 0.52, 0.13, 0.2, N], [-0.82, 0.82, 0.24, 0.64, 0.13, 0.22, N], [0.18, 0.82, 0.24, 0.64, 0.13, 0.22, N], [-0.9, 1.14, 0.26, 0.7, 0.14, 0.24, N], [0.2, 1.14, 0.26, 0.7, 0.14, 0.24, N],
      [-0.26, 0.74, -0.12, 0.52, 0.52, 0.34, F], [-0.14, 0.86, 0.18, 0.28, 0.28, 0.12, Fh],
      [-0.95, 0.34, -0.45, 0.36, 1.2, 0.9, P], [0.59, 0.34, -0.45, 0.36, 1.2, 0.9, P], [-1.25, 1.4, -0.55, 0.62, 0.72, 1.12, I], [0.63, 1.4, -0.55, 0.62, 0.72, 1.12, I],
      [-1.3, 1.98, -0.6, 2.6, 0.28, 0.55, P], [-1.3, 1.98, -0.05, 0.85, 0.2, 0.68, E2], [0.45, 1.98, -0.05, 0.85, 0.2, 0.68, E2],
      [-0.5, 1.7, -0.72, 0.22, 0.95, 0.22, R], [0.28, 1.7, -0.72, 0.22, 0.95, 0.22, R], [-0.11, 2.1, -0.82, 0.22, 1.1, 0.22, I], [-0.07, 3.2, -0.8, 0.14, 0.3, 0.16, E2],
      // chains across the hips
      [-0.72, 0.02, 0.44, 0.16, 0.2, 0.08, E2], [-0.52, -0.1, 0.45, 0.2, 0.12, 0.08, I], [-0.3, -0.18, 0.46, 0.16, 0.2, 0.08, E2], [-0.08, -0.22, 0.47, 0.2, 0.12, 0.08, I], [0.16, -0.18, 0.46, 0.16, 0.2, 0.08, E2], [0.36, -0.1, 0.45, 0.2, 0.12, 0.08, I], [0.56, 0.02, 0.44, 0.16, 0.2, 0.08, E2],
      // a skull hangs at the belt
      [0.6, -0.5, 0.3, 0.36, 0.34, 0.32, N], [0.66, -0.4, 0.62, 0.09, 0.09, 0.02, V], [0.82, -0.4, 0.62, 0.09, 0.09, 0.02, V], [0.68, -0.6, 0.36, 0.2, 0.12, 0.22, Nd],
    ], 0, HIP);
    // the head sits low between the shoulders, horned, with nothing in it
    this.head = this.joint([
      [-0.46, 0, -0.42, 0.92, 0.16, 0.86, R], [-0.44, 0.14, -0.42, 0.88, 0.76, 0.7, I], [-0.5, 0.74, -0.46, 1.0, 0.24, 0.94, P], [-0.34, 0.18, 0.26, 0.68, 0.56, 0.08, V], [-0.5, 0.2, 0.16, 0.18, 0.62, 0.3, P], [0.32, 0.2, 0.16, 0.18, 0.62, 0.3, P], [-0.07, 0.56, 0.34, 0.14, 0.5, 0.18, E2], [-0.07, 0.98, -0.3, 0.14, 0.24, 0.7, R],
      [-0.3, 0.48, 0.34, 0.18, 0.09, 0.05, F], [0.12, 0.48, 0.34, 0.18, 0.09, 0.05, F], [-0.26, 0.5, 0.39, 0.08, 0.05, 0.02, Fh], [0.18, 0.5, 0.39, 0.08, 0.05, 0.02, Fh],
      // horns: out, up, then hooked forward
      [-0.82, 0.62, -0.2, 0.36, 0.3, 0.34, Nd], [-1.08, 0.82, -0.18, 0.32, 0.4, 0.3, N], [-1.22, 1.14, -0.14, 0.24, 0.46, 0.24, N], [-1.18, 1.54, -0.02, 0.18, 0.34, 0.2, N], [-1.12, 1.78, 0.14, 0.12, 0.2, 0.22, Nd],
      [0.46, 0.62, -0.2, 0.36, 0.3, 0.34, Nd], [0.76, 0.82, -0.18, 0.32, 0.4, 0.3, N], [0.98, 1.14, -0.14, 0.24, 0.46, 0.24, N], [1.0, 1.54, -0.02, 0.18, 0.34, 0.2, N], [1.0, 1.78, 0.14, 0.12, 0.2, 0.22, Nd],
    ], 0, 2.1, 0.22, this.b);
    this.jaw = this.joint([[-0.32, -0.2, 0.0, 0.64, 0.14, 0.42, Nd], [-0.32, -0.08, 0.34, 0.08, 0.2, 0.08, N], [-0.17, -0.08, 0.36, 0.07, 0.13, 0.06, N], [0.1, -0.08, 0.36, 0.07, 0.13, 0.06, N], [0.24, -0.08, 0.34, 0.08, 0.2, 0.08, N]], 0, 0.18, -0.02, this.head);
    // arms: long, the forearms heavier than the legs of a man
    const arm = (s: number): Box[] => [
      [-0.26, -0.95, -0.26, 0.52, 0.95, 0.52, I], [-0.34, -1.14, -0.34, 0.68, 0.26, 0.68, R], [-0.08 + s * 0.3, -1.12, -0.5, 0.16, 0.22, 0.2, E2],
      [-0.36, -1.95, -0.36, 0.72, 0.85, 0.72, P], [-0.42, -1.72, -0.42, 0.84, 0.12, 0.84, I], [-0.42, -2.0, -0.42, 0.84, 0.14, 0.84, R],
      [-0.34, -2.42, -0.3, 0.68, 0.42, 0.64, I], [-0.34, -2.72, 0.14, 0.14, 0.34, 0.16, N], [-0.07, -2.8, 0.18, 0.14, 0.42, 0.16, N], [0.2, -2.72, 0.14, 0.14, 0.34, 0.16, N], [-s * 0.44 - 0.07, -2.5, -0.1, 0.14, 0.3, 0.14, N],
    ];
    // shoulders are not a pair: one carries a crown of blades, the other the skull of something large
    const bladed: Box[] = [[-0.5, -0.2, -0.62, 1.24, 0.72, 1.24, P], [-0.56, -0.34, -0.68, 1.36, 0.18, 1.36, R], [-0.3, 0.5, -0.46, 0.92, 0.22, 0.92, I], [0.3, 0.68, -0.4, 0.24, 0.9, 0.24, I], [0.36, 1.5, -0.36, 0.12, 0.42, 0.14, E2], [-0.04, 0.68, 0.0, 0.2, 0.66, 0.2, I], [0.0, 1.3, 0.04, 0.11, 0.3, 0.11, E2], [0.52, 0.4, 0.14, 0.62, 0.2, 0.2, I], [1.1, 0.44, 0.18, 0.3, 0.12, 0.12, E2]];
    const skull: Box[] = [[-0.74, -0.2, -0.6, 1.22, 0.62, 1.2, P], [-0.8, -0.34, -0.66, 1.34, 0.18, 1.32, R], [-0.78, 0.4, -0.4, 0.86, 0.68, 0.84, N], [-0.68, 0.64, 0.44, 0.22, 0.24, 0.03, V], [-0.3, 0.64, 0.44, 0.22, 0.24, 0.03, V], [-0.46, 0.46, 0.44, 0.14, 0.16, 0.03, V], [-0.66, 0.26, 0.2, 0.62, 0.2, 0.3, Nd], [-1.14, 0.7, -0.16, 0.4, 0.24, 0.24, Nd], [-1.34, 0.9, -0.12, 0.22, 0.52, 0.18, N], [0.0, 0.7, -0.16, 0.4, 0.24, 0.24, Nd]];
    this.armL = this.joint([...arm(1), ...bladed], 1.55, 1.75, 0, this.b); this.armR = this.joint([...arm(-1), ...skull], -1.55, 1.75, 0, this.b); this.armL.rotation.order = this.armR.rotation.order = 'YXZ';
    // a blade taller than a house door, chipped, with fire in its spine
    const blade: Box[] = [[-0.1, -0.1, -0.75, 0.2, 0.2, 1.15, '#2a1d18'], [-0.18, -0.18, -0.98, 0.36, 0.36, 0.26, R], [-0.75, -0.14, 0.34, 1.5, 0.28, 0.24, I], [-0.86, -0.1, 0.5, 0.2, 0.2, 0.46, E2], [0.66, -0.1, 0.5, 0.2, 0.2, 0.46, E2], [-0.38, -0.08, 0.58, 0.76, 0.16, 2.9, '#35333a'], [-0.06, -0.1, 0.7, 0.12, 0.2, 2.6, F]];
    for (let i = 0; i < 7; i++) { const z0 = 0.62 + i * 0.42; blade.push([0.38, -0.05, z0, 0.14 + (i % 3) * 0.05, 0.1, 0.3, E2], [-0.48 - (i & 1) * 0.1, -0.05, z0 + 0.14, 0.12 + (i & 1) * 0.1, 0.1, 0.24, i % 3 ? E2 : R]); }
    blade.push([-0.3, -0.07, 3.48, 0.6, 0.14, 0.36, '#35333a'], [0.02, -0.06, 3.84, 0.34, 0.12, 0.36, '#35333a'], [0.18, -0.05, 4.2, 0.18, 0.1, 0.28, E2]);
    this.sword = this.joint(blade, 0, -2.2, 0.05, this.armR);
    this.cape = this.joint([[-1.15, -1.5, -0.1, 0.5, 1.56, 0.12, Cd], [-0.64, -2.6, -0.14, 0.44, 2.66, 0.12, C], [-0.2, -2.0, -0.1, 0.4, 2.06, 0.12, Cd], [0.2, -3.1, -0.16, 0.42, 3.16, 0.12, C], [0.64, -2.2, -0.1, 0.5, 2.26, 0.12, Cd], [-0.56, -3.0, -0.14, 0.18, 0.44, 0.1, C], [0.34, -3.5, -0.16, 0.16, 0.42, 0.1, C], [-1.2, -0.06, -0.12, 2.4, 0.2, 0.24, R]], 0, 1.95, -0.62, this.b);
    const leg = (s: number): Box[] => [[-0.3, -1.2, -0.32, 0.6, 1.2, 0.64, I], [-0.38, -0.66, -0.36, 0.76, 0.46, 0.78, P], [-0.4, -1.44, -0.36, 0.8, 0.34, 0.82, R], [-0.1, -1.38, 0.42, 0.2, 0.2, 0.34, E2], [-0.34, -2.15, -0.34, 0.68, 0.76, 0.7, P], [-0.06, -2.1, 0.34, 0.12, 0.66, 0.08, E2], [-0.44, -LEG, -0.42, 0.88, 0.3, 1.04, I], [-0.34 + s * 0.05, -LEG, 0.6, 0.18, 0.16, 0.24, N], [0.14 + s * 0.05, -LEG, 0.6, 0.18, 0.16, 0.24, N]];
    this.legL = this.joint(leg(1), 0.56, LEG); this.legR = this.joint(leg(-1), -0.56, LEG);
    // what only shows once it is angry: the armour cracks and the fire gets out
    this.rage = [
      this.joint([[-0.92, 0.5, 0.46, 0.07, 0.5, 0.02, F], [-0.86, 0.96, 0.46, 0.07, 0.4, 0.02, F], [0.72, 0.62, 0.46, 0.07, 0.62, 0.02, F], [0.8, 0.44, 0.46, 0.14, 0.07, 0.02, F], [-1.1, 1.6, 0.58, 0.07, 0.4, 0.02, F], [1.0, 1.55, 0.58, 0.07, 0.46, 0.02, F], [-0.34, 0.66, 0.12, 0.68, 0.68, 0.06, F], [-0.45, 2.24, -0.5, 0.9, 0.3, 0.3, F], [-0.3, 2.5, -0.46, 0.18, 0.5, 0.18, Fh], [0.14, 2.5, -0.46, 0.18, 0.34, 0.18, Fh]], 0, 0, 0, this.b),
      this.joint([[-1.13, 1.96, 0.15, 0.14, 0.24, 0.24, F], [0.99, 1.96, 0.15, 0.14, 0.24, 0.24, F], [-0.05, 1.2, -0.2, 0.1, 0.34, 0.5, Fh]], 0, 0, 0, this.head),
    ];
    // the last phase: a crown and a mane of coal, the chest wide open
    this.rage.push(this.joint([[-1.5, 2.2, -0.9, 0.3, 1.1, 0.3, F], [-1.42, 3.2, -0.84, 0.16, 0.5, 0.16, Fh], [1.2, 2.2, -0.9, 0.3, 0.9, 0.3, F], [1.28, 3.0, -0.84, 0.16, 0.6, 0.16, Fh], [-0.85, 2.3, -1.0, 0.26, 1.5, 0.26, F], [0.6, 2.3, -1.0, 0.26, 1.7, 0.26, F], [0.66, 3.9, -0.95, 0.14, 0.4, 0.14, Fh], [-0.5, 0.4, 0.3, 1.0, 1.0, 0.1, F], [-0.3, 0.55, 0.38, 0.6, 0.66, 0.06, Fh], [-1.26, 1.36, -0.6, 0.64, 0.07, 1.22, F], [0.62, 1.36, -0.6, 0.64, 0.07, 1.22, F]], 0, 0, 0, this.b));
    for (const g of this.rage) g.visible = false;
    // the chain: one link many times, and a hook as big as a man
    this.links = new THREE.InstancedMesh(boxGeo([[-0.21, -0.07, -0.33, 0.12, 0.14, 0.66, '#2b2a30'], [0.09, -0.07, -0.33, 0.12, 0.14, 0.66, '#2b2a30'], [-0.21, -0.08, -0.36, 0.42, 0.16, 0.13, '#4a4a55'], [-0.21, -0.08, 0.23, 0.42, 0.16, 0.13, '#4a4a55'], [-0.08, -0.04, -0.2, 0.16, 0.08, 0.4, F]]), this.mat, 40); this.links.count = 0; this.links.frustumCulled = false; this.links.castShadow = true; this.root.add(this.links);
    this.hook = this.joint([[-0.13, -0.13, -0.6, 0.26, 0.26, 1.2, '#35333a'], [-0.3, -0.2, -0.75, 0.6, 0.4, 0.3, R], [-0.9, -0.12, 0.45, 1.8, 0.24, 0.32, I], [-1.05, -0.12, -0.15, 0.3, 0.24, 0.75, I], [0.75, -0.12, -0.15, 0.3, 0.24, 0.75, I], [-1.0, -0.09, -0.5, 0.18, 0.18, 0.4, E2], [0.82, -0.09, -0.5, 0.18, 0.18, 0.4, E2], [-0.75, -0.15, 0.68, 1.5, 0.3, 0.12, F], [-0.14, -0.1, 0.72, 0.28, 0.2, 0.5, E2], [-0.05, -0.15, -0.5, 0.1, 0.3, 1.1, F]]); this.hook.visible = false;
    // the bell that is not there
    this.ghost.u.uFade.value = 0; const K = '#3a1c1a', K2 = '#54302a', G = '*#ff6a2a', Gh = '*#ffc47a', bell: Box[] = [[-0.3, -0.1, -0.3, 0.6, 0.5, 0.6, K2], [-1.6, 0.2, -0.22, 3.2, 0.34, 0.44, K], [-0.75, -0.6, -0.75, 1.5, 0.55, 1.5, K], [-1.05, -1.1, -1.05, 2.1, 0.55, 2.1, K2], [-1.12, -1.22, -1.12, 2.24, 0.14, 2.24, G], [-1.15, -2.2, -1.15, 2.3, 1.0, 2.3, K], [-1.35, -2.7, -1.35, 2.7, 0.52, 2.7, K2], [-1.55, -2.96, -1.55, 3.1, 0.28, 3.1, G]];
    for (const q of [-1, 1]) bell.push([q * 1.4 - 0.09, 0.5, -0.09, 0.18, 6, 0.18, K], [q * 1.4 - 0.16, 1.2, -0.05, 0.32, 0.3, 0.1, G], [q * 1.4 - 0.16, 2.4, -0.05, 0.32, 0.3, 0.1, G], [-0.5, -2.1, q * 1.17 - 0.03, 0.16, 0.8, 0.06, Gh], [-0.36, -1.75, q * 1.17 - 0.03, 0.5, 0.14, 0.06, Gh], [0.1, -2.0, q * 1.17 - 0.03, 0.14, 0.6, 0.06, Gh], [q * 1.17 - 0.03, -2.05, -0.3, 0.06, 0.14, 0.7, Gh], [q * 1.17 - 0.03, -2.0, 0.1, 0.06, 0.7, 0.14, Gh]);
    this.bell = this.joint(bell, 0, 0, 0, this.out); this.clap = this.joint([[-0.09, -2.4, -0.09, 0.18, 2.2, 0.18, K], [-0.4, -3.2, -0.4, 0.8, 0.7, 0.8, G], [-0.25, -3.4, -0.25, 0.5, 0.25, 0.5, Gh]], 0, 0, 0, this.bell); for (const o of [this.bell, this.clap]) { const m = o.children[0] as THREE.Mesh; m.material = this.ghost; m.castShadow = false; } this.bell.visible = false;
    // the sword in six pieces
    for (let i = 0; i < 6; i++) { const w = 0.34 + (i % 3) * 0.05, g = this.joint([[-w, -0.1, -0.8, w * 2, 0.2, 1.1, '#35333a'], [-w * 0.75, -0.09, 0.3, w * 1.5, 0.18, 0.5, '#4a4650'], [-w * 0.4, -0.08, 0.8, w * 0.8, 0.16, 0.45, E2], [-0.09, -0.14, -0.7, 0.18, 0.28, 1.5, Fh], [-w - 0.1, -0.06, -0.7, 0.12, 0.12, 0.9, F], [w - 0.02, -0.06, -0.5, 0.12, 0.12, 0.7, F], [-w * 0.8, -0.13, -0.95, w * 1.6, 0.26, 0.2, F]], 0, 0, 0, this.out); g.rotation.order = 'YXZ'; g.scale.setScalar(1.6); g.visible = false; this.bits6.push({ g, s: 0, t: 0, a: 0, len: 0, x: 0, z: 0, hit: false }); }
    E.g.scene.add(this.out);
    this.pose(1);
  }
  /* ---------- odds and ends ---------- */
  protected roar(power = 0.6) { const p = this.pos; this.cry('roar'); this.g.shake(power); this.v.wave(p.x, p.y, p.z, 0.8, 8.5, 2, 0.8, PALS.ember); this.v.wave(p.x, p.y, p.z, 0.4, 5, 1.3, 0.6, PALS.blood); this.v.smoke(p.x, p.y, p.z, 7, 3, 1.1, 1); this.v.debris(p.x, p.y + 0.2, p.z, 14, 6, STONES, 0.24, 0.7); }
  protected enrage() {
    this.wipe(); this.E.fx.clearMarks(); this.E.fx.clearShots(); this.E.calm(); this.timers = []; super.enrage(); this.cry('phase'); this.go('roar'); this.done = 0; this.due = (this.phase === 2 ? ['chain', 'toll'] : ['shatter', 'collapse']).concat((this.phase === 2 ? ['sweep', 'slam', 'blades', 'dash'] : ['sweep', 'slam', 'blades', 'dash', 'chain', 'toll']).sort(() => Math.random() - 0.5)); const n = this.names[this.phase - 2]; if (n) this.g.ui.banner(n[0], n[1]);
    const p = this.pos; this.rage[0].visible = this.rage[1].visible = true; this.rage[2].visible = this.phase > 2; this.v.blast(p.x, p.y + 3.2, p.z, this.phase > 2 ? 4.4 : 3.4, 0.7, PALS.ember, 0.7); this.v.pillar(p.x, p.y, p.z, 1.6, 9, 0.8, PALS.fire); this.v.decal('crack', p.x, p.y, p.z, 5, 4, PALS.ember); this.g.flash(0.25); this.g.hitStop(0.12);
  }
  /** Nothing of an unfinished attack stays behind. */
  private wipe() { this.signs = []; for (const q of this.holds) q.end(); this.holds.length = 0; for (const r of this.rings) for (const q of r.q) q.t = q.d; this.rings.length = 0; this.fire = null; this.caught = false; this.reach = 0; this.links.count = 0; this.hook.visible = this.bell.visible = false; this.ghost.u.uFade.value = 0; this.sword.visible = true; for (const q of this.bits6) { q.s = 0; q.g.visible = false; } }
  struck() { super.struck(); if (this.dead) this.wipe(); }
  touched() { if (this.ache <= 0) { this.ache = 0.6; this.cry('hurt', 0.7); } }
  cleanup() { this.wipe(); super.cleanup(); this.g.scene.remove(this.out); this.out.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.links.dispose(); this.ghost.dispose(); }
  /** A mark that is put away at the blow, so that its last white flash hides nothing. */
  private sign(...a: Parameters<Boss['mark']>) { const m = this.mark(...a); this.signs.push(m); return m; } private signs: Mark[] = []; private hush() { if (this.signs.length) this.signs = this.signs.filter(m => { if (m.t < m.d - 0.045) return true; m.cancel(); return false; }); }
  private hold(q: Vx) { this.holds.push(q); return q; }
  /** One of the moves that have waited longest, the new ones of a phase first. */
  private pick(l: [string, number][]): string { const s = this.since; if (this.due[0] === 'sweep' && this.dist > 6 && this.due.length > 1) this.due.push(this.due.shift()!); const m = this.due.length ? (this.last = this.due.shift()!) : this.choose(l.map(([k, w]) => [k, w * (0.4 + (s[k] ?? 2) ** 1.7)])); for (const [k] of l) s[k] = (s[k] ?? 2) + 1; s[m] = 0; return m; }
  /** A blade of the fallen comes up through the floor. */
  private pierce(x: number, y: number, z: number, loud = true) {
    const v = this.v; for (let i = 0; i < 3; i++) { const s = this.E.fx.shoot('blade', x + Math.sin(i * 2.1) * 0.5 * (i ? 1 : 0), y, z + Math.cos(i * 2.1) * 0.5 * (i ? 1 : 0), 0, 0, 0, 0.75, 0, false); s.m.scale.set(1.7, i ? 1.25 : 1.75, 1.7); }
    v.pillar(x, y, z, 0.75, 3.4, 0.42, PALS.ember); v.star(x, y + 0.7, z, 1.3, 0.16, PALS.fire); v.decal('crack', x, y, z, 1.5, 1.4, PALS.ember); v.debris(x, y + 0.2, z, 6, 5, STONES, 0.2, 0.6, 1.3); if (loud) this.cry('blades_hit', 0.8); this.g.shake(0.1); this.E.circle(x, z, 1.0, 2, 7, y);
  }
  private blades(n: number, spread: number) {
    const h = this.g.hero.pos; for (let i = 0; i < n; i++) this.later(i * 0.14 + 0.001, () => { const on = i % 3 === 0, x = h.x + (on ? 0 : rnd(spread, -spread)), z = h.z + (on ? 0 : rnd(spread, -spread)), y = this.floor(x, z, h.y); this.mark('circle', x, y, z, 0, 1.0, 0, 0.9, RED); this.v.smoke(x, y, z, 1, 0.3, 0.4, 0.7); this.later(0.9, () => this.pierce(x, y, z)); });
  }
  /** The great swing: three crescents over each other, and the floor burns where the tip went. */
  private swing(dir: number, power = 1) {
    const p = this.pos, v = this.v, a = this.aim; this.cry('sweep_hit'); this.g.shake(0.32); this.g.hitStop(0.04);
    v.arc(p.x, p.y + 1.05, p.z, a, 2.9, 2.6, 6.2, dir, 0.62, PALS.blood, -0.05, 0.3); v.arc(p.x, p.y + 1.75, p.z, a, 3.05, 1.5, 6.6, dir, 0.52, PALS.ember, 0.07, 0.6); v.arc(p.x, p.y + 2.5, p.z, a, 2.4, 3.6, 6.3, dir, 0.36, PALS.fire, 0.13, 0.25);
    for (let i = 0; i < 6; i++) this.later(0.04 + i * 0.03, () => { const q = a - dir * (1.2 - i * 0.48), x = p.x + Math.sin(q) * 5, z = p.z + Math.cos(q) * 5, y = this.floor(x, z); if (i % 2) v.decal('scorch', x, y, z, 1.5, 2.6, PALS.ember); else v.pillar(x, y, z, 0.6, 2.1, 0.4, PALS.ember); v.debris(x, y + 0.2, z, 4, 5, STONES, 0.2, 0.7); });
    v.smoke(p.x + Math.sin(a) * 4, p.y, p.z + Math.cos(a) * 4, 4, 2.4, 0.8, 0.8); this.E.cone(this, a, 6, 1.25, 2 * power, 11);
  }
  /* ---------- the chain ---------- */
  private world(lx: number, lz: number): [number, number] { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [this.pos.x + lx * c + lz * s, this.pos.z - lx * s + lz * c]; }
  /** Lays the links from the left hand to the hook (local space), hanging a little. */
  private lay(hx: number, hy: number, hz: number, tx: number, ty: number, tz: number, sag: number, turn = 0) {
    const o = this.o3, n = Math.min(40, Math.max(2, Math.ceil(Math.hypot(tx - hx, ty - hy, tz - hz) / 0.46))), at = (t: number, v: THREE.Vector3) => v.set(lerp(hx, tx, t), lerp(hy, ty, t) - Math.sin(t * Math.PI) * sag + (turn ? Math.sin(t * 9 + this.t * 30) * turn : 0), lerp(hz, tz, t)), A = V0, C = V1;
    for (let i = 0; i < n; i++) { at((i + 0.5) / n, A); at(Math.min(1, (i + 0.6) / n), C); o.position.copy(A); o.up.set(0, 1, 0); o.lookAt(C); o.rotateZ(i % 2 ? 0.8 : -0.75); o.scale.setScalar(1); o.updateMatrix(); this.links.setMatrixAt(i, o.matrix); }
    this.links.count = n; this.links.instanceMatrix.needsUpdate = true; this.hook.visible = true; this.hook.position.set(tx, ty, tz); at(0.94, C); this.hook.rotation.set(-Math.atan2(ty - C.y, Math.hypot(tx - C.x, tz - C.z)), Math.atan2(tx - C.x, tz - C.z), 0, 'YXZ');
  }
  private burning(hx: number, hy: number, hz: number, tx: number, ty: number, tz: number) { const [a, b] = this.world(hx, hz), [c, d] = this.world(tx, tz), y = this.visY; if (!this.fire) this.fire = this.hold(this.v.beam(a, y + hy, b, c, y + ty, d, 0.85, 0, PALS.ember)); this.fire.aim(a, y + hy, b, c, y + ty, d); }
  private unchain() { if (this.fire) { this.fire.end(); this.holds = this.holds.filter(q => q !== this.fire); this.fire = null; } this.links.count = 0; this.hook.visible = false; this.reach = 0; this.caught = false; }
  /** Swings again at whatever is close; `wait` seconds of warning. */
  private follow(wait: number) { this.aim = this.yaw = this.bearing; this.go('swing'); this.swung = wait; this.cry('sweep'); this.sign('cone', this.pos.x, this.pos.y, this.pos.z, this.aim, 6, 1.25, wait); }
  /* ---------- the bell ---------- */
  /** at its shoulder as you see it, low enough for a phone */ private beside(): [number, number] { const y = this.g.view.yaw; return [this.pos.x + Math.cos(y) * 3.9 + Math.sin(y) * 0.8, this.pos.z - Math.sin(y) * 3.9 + Math.cos(y) * 0.8]; }
  private toll(k: number, last: boolean) {
    const p = this.pos, v = this.v, w = this.g.world; this.cry('toll_hit'); this.g.shake(0.5); this.g.flash(0.12); this.rings.push({ r: 1.4, hit: false, q: [v.wave(p.x, p.y, p.z, 1.4, 1.4, 1.15, 5, FORCE), v.wave(p.x, p.y, p.z, 0.8, 0.8, 0.95, 4, PALS.ember), v.wave(p.x, p.y, p.z, 0.4, 0.4, 0.65, 3.4, PALS.blood)] });
    { const [x, z] = this.beside(); v.star(x, p.y + 3.4, z, 3, 0.24, PALS.fire, 11); } v.blast(p.x, p.y + 0.5, p.z, 2.2, 0.4, PALS.ember, 0.5, 0.6); v.decal('crack', p.x, p.y, p.z, 3.4 + k * 0.7, last ? 3 : 1.6, PALS.ember); v.debris(p.x, p.y + 0.3, p.z, 12, 7, STONES, 0.22, 0.6); this.E.circle(p.x, p.z, 2.2, 2, 10, p.y);
    for (let i = 0; i < 14; i++) { const q = rnd(TAU), r = rnd(16, 8), x = Math.floor(p.x + Math.sin(q) * r), z = Math.floor(p.z + Math.cos(q) * r), o = w.propAt(x, z); if (o && /torch|lantern|brazier|fire|lamp/.test(o.type)) { v.smoke(x + 0.5, o.y + 1, z + 0.5, 2, 0.2, 0.5, 1.1); this.g.bits.burst(x + 0.5, o.y + 1.2, z + 0.5, ['#ff8a3c', '#2b2a2f'], 5, 2); } }
  }
  /** Rings of force on their way out: jump, or roll through. */
  private roll(dt: number) {
    if (!this.rings.length) return; const p = this.home, h = this.g.hero.pos; let gone = false;
    for (const k of this.rings) { k.r += 8.2 * dt; const c = k.q[0].m.position, d = Math.hypot(h.x - c.x, h.z - c.z); k.q.forEach((q, i) => { const A = q.m.material.uniforms.uA.value as THREE.Vector4; A.x = A.y = Math.max(0.3, k.r - i * 0.5); }); if (!k.hit && Math.abs(d - k.r) < 0.42 && this.E.hitHero(2, c.x, c.z, 9, p.y, 0.7)) k.hit = true; if (Math.random() < dt * 40) { const q = rnd(TAU); this.g.bits.spark?.(c.x + Math.sin(q) * k.r, p.y + 0.3, c.z + Math.cos(q) * k.r, Math.sin(q) * 5, rnd(4, 1), Math.cos(q) * 5, '#ffb23e', 0.5, 0.15); } if (k.r > FLOOR) { gone = true; for (const q of k.q) q.t = q.d; } }
    if (gone) this.rings = this.rings.filter(k => k.r <= FLOOR);
  }
  /* ---------- the six pieces ---------- */
  private fling(i: number) {
    const q = this.bits6[i], p = this.pos, a = this.bearing, d = this.dist; q.s = 2; q.t = 0; q.a = a; q.hit = false; let len = clamp(d + 3.5, 6, 15); while (len > 5 && Math.hypot(p.x + Math.sin(a) * len - this.home.x, p.z + Math.cos(a) * len - this.home.z) > FLOOR - 0.6) len -= 0.5; q.len = len; this.mark('line', p.x, p.y, p.z, a, len, 1.3, 0.85, RED).stay = 0.34; /* while it flies */ this.cry('shatter', 0.5);
  }
  private pieces(dt: number) {
    const p = this.pos, v = this.v, h = this.g.hero.pos, b = this.g.bits; for (let i = 0; i < 6; i++) {
      const q = this.bits6[i], g = q.g; if (!q.s) continue; q.t += dt; g.visible = true; const o = this.t * 2.6 + (i * TAU) / 6, ox = p.x + Math.sin(o) * 3.1, oz = p.z + Math.cos(o) * 3.1, oy = this.visY + 3.1 + Math.sin(this.t * 3 + i * 2) * 0.35; const S = Math.sin(q.a), C = Math.cos(q.a);
      if (q.s === 1) { const k = out3(q.t * 2.5); g.position.set(lerp(p.x, ox, k), lerp(this.visY + 5, oy, k), lerp(p.z, oz, k)); g.rotation.set(0.35, o + 1.57, this.t * 5); if (Math.random() < dt * 22) b.spark?.(ox, oy, oz, 0, 0.6, 0, '#ff7a2a', 0.5, 0.16); }
      else if (q.s === 2) { const k = out3(q.t * 3), x = p.x + S * 1.9, z = p.z + C * 1.9; g.position.x += (x - g.position.x) * k; g.position.z += (z - g.position.z) * k; g.position.y += (this.visY + 3.4 - g.position.y) * k; g.rotation.set(0.28, q.a, q.t * q.t * 30); b.spark?.(g.position.x + rnd(0.5, -0.5), g.position.y + rnd(0.5, -0.5), g.position.z + rnd(0.5, -0.5), 0, 0, 0, '#ffd052', 0.2, 0.14);
        if (q.t >= 0.85) { q.s = 3; q.t = 0; this.cry('shatter_hit'); this.g.shake(0.16); v.lance(p.x, p.y + 1.1, p.z, q.a, 1, q.len, 2.1, 0.5, PALS.ember); v.lance(p.x, p.y + 1.5, p.z, q.a, 1.5, q.len - 1, 1.0, 0.36, PALS.fire); v.star(g.position.x, g.position.y, g.position.z, 1.7, 0.16, PALS.fire); } }
      else if (q.s === 3 || q.s === 6) { // out along the marked line, or home along it
        const k = Math.min(1, q.t / (q.s === 3 ? 0.36 : 0.42)), l = q.s === 3 ? lerp(1.9, q.len, k) : lerp(q.len, 1.2, k * k), x = p.x + S * l, z = p.z + C * l; q.x = x; q.z = z; g.position.set(x, p.y + (q.s === 3 ? lerp(3.4, 0.7, Math.min(1, k * 2.2)) : 0.9 + k * k * 2.5), z); g.rotation.set(0.1, q.s === 3 ? q.a : q.a + Math.PI, q.t * 34); b.spark?.(x, g.position.y, z, 0, 0, 0, '#ff5a1e', 0.4, 0.2);
        if (!q.hit && Math.hypot(h.x - x, h.z - z) < 0.9 && this.E.hitHero(2, x - S * (q.s === 3 ? 1 : -1), z - C * (q.s === 3 ? 1 : -1), 8, p.y)) q.hit = true;
        if (k >= 1) { q.t = 0; if (q.s === 3) { q.s = 4; const y = this.floor(x, z); g.position.set(x, y + 0.75, z); g.rotation.set(1.15, q.a, 0.3); v.blast(x, y + 0.5, z, 1.3, 0.4, PALS.ember, 0.8); v.decal('crack', x, y, z, 1.9, 4, PALS.ember); v.debris(x, y + 0.2, z, 8, 5.5, STONES, 0.22, 0.6, 1.2); this.g.shake(0.18); } else { q.s = 0; g.visible = false; v.star(p.x, p.y + 3.6, p.z, 1.4, 0.14, PALS.fire); } } }
      else if (q.s === 4) { if (Math.random() < dt * 16) b.spark?.(q.x + rnd(0.5, -0.5), g.position.y, q.z + rnd(0.5, -0.5), 0, 2, 0, '#ff8a3c', 0.6, 0.15); }
      else if (q.s === 5) { g.position.y += dt * 0.6; g.rotation.x += (0.1 - g.rotation.x) * dt * 6; g.rotation.y = q.a + Math.PI; g.rotation.z = Math.sin(this.t * 60) * 0.15; if (q.t >= 1) { q.s = 6; q.t = 0; q.hit = false; v.lance(p.x + S * q.len, p.y + 0.9, p.z + C * q.len, q.a + Math.PI, 0, q.len - 1, 1.9, 0.5, PALS.ember); if (!i) { this.cry('shatter_hit'); this.g.shake(0.3); } } }
    }
  }
  /* ---------- the floor ---------- */
  /** Every second strip of the floor, `odd` picks which. The others stay safe. */
  private strips(a: number, odd: number, wait: number) {
    const H0 = this.home, s = Math.sin(a), c = Math.cos(a), h = this.g.hero.pos, W = 3.3, lat = (x: number, z: number) => (x - H0.x) * c - (z - H0.z) * s, al = (x: number, z: number) => (x - H0.x) * s + (z - H0.z) * c, v = this.v, at = clamp(al(h.x, h.z), -9, 9), rows: number[] = [];
    for (let i = -5; i <= 5; i++) if ((i & 1) === odd && Math.abs(i * W) < FLOOR - 2) rows.push(i * W); const half = (q: number) => Math.sqrt(FLOOR * FLOOR - q * q);
    this.later(wait - 1.1, () => this.cry('collapse')); /* it ends when the floor goes */ for (const q of rows) { const l = half(q), x = H0.x + c * q, z = H0.z - s * q; this.sign('line', x - s * l, H0.y, z - c * l, a, l * 2, W, wait, RED); if (Math.abs(q - lat(h.x, h.z)) < 9) for (const k of [-3.4, 3.4]) { const X = x + s * (at + k), Z = z + c * (at + k); if (Math.hypot(X - H0.x, Z - H0.z) < FLOOR - 1) v.decal('crack', X, H0.y, Z, 2.7, wait + 1.3, PALS.ember, a); } }
    for (let i = 1; i < 6; i++) this.later((wait * i) / 6, () => { const q = rows[Math.floor(rnd(rows.length))], k = rnd(7, -7) + at, x = H0.x + c * q + s * k, z = H0.z - s * q + c * k; v.debris(x, this.floor(x, z) + 0.1, z, 3, 3, STONES, 0.18, 0.8); v.smoke(x, H0.y, z, 1, 0.6, 0.6, 0.7); this.g.shake(0.06 + i * 0.02); });
    this.later(wait, () => {
      this.cry('collapse_hit'); this.g.shake(0.75); this.g.hitStop(0.05); const hl = lat(h.x, h.z), ha = al(h.x, h.z); for (const q of rows) {
        const l = half(q), x = H0.x + c * q, z = H0.z - s * q; for (const e of [-1, 1]) v.wall(x + c * e * 0.75, H0.y, z - s * e * 0.75, a + Math.PI / 2, l * 2, e > 0 ? 3.1 : 2.3, 0.5, e > 0 ? PALS.ember : PALS.blood); if (Math.abs(q - hl) > 10) continue; v.lance(x + s * (ha - 11), H0.y + 0.25, z + c * (ha - 11), a, 0, 22, 4, 0.75, PALS.ember);
        for (const e of [-6, 0, 6]) { const k = ha + e + rnd(1.5, -1.5), X = x + s * k, Z = z + c * k; if (Math.hypot(X - H0.x, Z - H0.z) > FLOOR) continue; v.pillar(X, H0.y, Z, 1.35, 6 + rnd(2), 0.62, PALS.ember); v.debris(X, H0.y + 0.3, Z, 7, 7, STONES, 0.3, 0.9, 1.4); }
      }
      for (const q of rows) if (Math.abs(q - hl) < W / 2 - 0.05) { const L0 = Math.sign(q - hl) || 1; this.E.hitHero(3, h.x + c * L0, h.z - s * L0, 5, H0.y); }
    });
  }
  /** Four lines through the middle at once. */
  private cross(a: number, wait: number) {
    const p = this.pos, x0 = p.x, y0 = p.y, z0 = p.z; for (let i = 0; i < 4; i++) { const q = a + (i * Math.PI) / 2, s = Math.sin(q), c = Math.cos(q); this.mark('line', x0 + s * 0.8, y0, z0 + c * 0.8, q, 11, 1.7, wait, RED); this.later(wait, () => { for (let m = 0; m < 4; m++) { const x = x0 + s * (2 + m * 2.7), z = z0 + c * (2 + m * 2.7); this.later(m * 0.03 + 0.001, () => { const y = this.floor(x, z); this.v.pillar(x, y, z, 0.8, 3.6 - m * 0.3, 0.45, PALS.ember); const b = this.E.fx.shoot('blade', x, y, z, 0, 0, 0, 0.6, 0, false); b.m.scale.set(1.7, 1.6, 1.7); }); } this.v.wall(x0 + s * 6, y0, z0 + c * 6, q + Math.PI / 2, 11, 1.7, 0.4, PALS.blood); if (!i) { this.cry('slam_hit'); this.g.shake(0.45); } this.E.line(x0 + s * 0.8, z0 + c * 0.8, q, 11, 1.7, 2, 9, y0); }); }
  }
  /* ---------- the mind ---------- */
  private next() { this.done++; if (this.done >= (this.phase === 1 ? 4 : 5)) { this.done = 0; this.go('tired'); } else { this.go('chase'); this.cd = this.phase === 1 ? rnd(1.25, 0.8) : this.phase === 2 ? rnd(0.9, 0.5) : rnd(0.75, 0.4); } }
  private start(m: string) {
    const p = this.pos, a = this.bearing; this.aim = this.yaw = a; this.combo = 0; this.step = 0; this.go(m); if (m !== 'chain' && m !== 'collapse' && m !== 'blades') this.cry(m);
    if (m === 'sweep') this.sign('cone', p.x, p.y, p.z, a, 6, 1.25, 0.86); if (m === 'slam') this.sign('line', p.x, p.y, p.z, a, 10, 2.7, 1.05); if (m === 'dash') this.mark('line', p.x, p.y, p.z, a, 12.5, 2.6, 0.95).stay = 0.4; if (m === 'chain') this.aimChain(); if (m === 'toll') this.mark('circle', p.x, p.y, p.z, 0, 2.3, 0, 1.2, RED);
  }
  private aimChain() { this.aim = this.yaw = this.bearing; this.n = 0; this.st = 0; this.caught = false; this.reach = 0; this.cry('chain'); this.mark('line', this.pos.x, this.pos.y, this.pos.z, this.aim, CHAIN, 1.6, 1.0, '#ff7a2a').stay = 0.34; }
  protected act(dt: number) {
    const g = this.g, w = g.world, d = this.dist, a = this.bearing, ph = this.phase, p = this.pos, v = this.v, h = g.hero, S = Math.sin(this.aim), C = Math.cos(this.aim); this.vx = this.vz = 0; this.cd -= dt; this.ache -= dt; const X = p.x, Z = p.z;
    if (this.state === 'chase') {
      this.face(a, dt, 5); if (d > 3.6) { const s = (ph === 1 ? 2.9 : ph === 2 ? 3.7 : 4.1) * (this.frost > 0.4 ? 0.7 : 1); this.vx = Math.sin(a) * s; this.vz = Math.cos(a) * s; }
      if (this.cd <= 0) { const l: [string, number][] = [['sweep', d < 6 ? 5 : 0], ['slam', d < 8 ? 3 : 0.5], ['blades', 2], ['dash', d > 5.5 ? 5 : 1]]; if (ph > 1) l.push(['chain', d > 4 ? 4 : 1.5], ['toll', 2.5]); if (ph > 2) l.push(['shatter', 2.5], ['collapse', 3]); this.start(this.pick(l)); }
    } else if (this.state === 'sweep') {
      const at = this.combo ? 0.82 : 0.86; if (!this.n && this.st >= at) { this.n = 1; this.swing(this.combo % 2 ? -1 : 1); }
      if (this.st > at + 0.42) { if (this.combo < (ph === 1 ? 0 : ph === 2 ? 1 : 2) && d < 7.5) { this.combo++; this.aim = this.yaw = a; this.st = 0; this.n = 0; this.slide(w, Math.sin(a) * 1.5, Math.cos(a) * 1.5); this.cry('sweep'); this.sign('cone', p.x, p.y, p.z, a, 6, 1.25, 0.82); } else if (this.st > at + 0.85) this.next(); }
    } else if (this.state === 'swing') { if (!this.n && this.st >= this.swung) { this.n = 1; this.unchain(); this.swing(1); } if (this.st > this.swung + 0.9) this.next(); }
    else if (this.state === 'slam') {
      if (!this.n && this.st >= 1.05) {
        this.n = 1; this.cry('slam_hit'); g.shake(0.8); g.hitStop(0.07); v.lance(p.x, p.y + 0.3, p.z, this.aim, 0.6, 10, 4, 0.6, PALS.ember); v.wall(p.x + S * 5.4, p.y, p.z + C * 5.4, this.aim + Math.PI / 2, 9.4, 2.3, 0.5, PALS.blood); v.blast(p.x + S * 4.4, p.y + 0.9, p.z + C * 4.4, 2.7, 0.55, PALS.ember, 0.9, 0.85); v.wave(p.x + S * 4.4, p.y, p.z + C * 4.4, 0.8, 4.6, 1.5, 0.5, PALS.fire); v.star(p.x + S * 4.4, p.y + 1.4, p.z + C * 4.4, 3.6, 0.2, PALS.fire, 9);
        for (let i = 0; i < 5; i++) this.later(i * 0.05 + 0.001, () => { const k = 1.8 + i * 2, x = X + S * k, z = Z + C * k, y = this.floor(x, z); v.pillar(x, y, z, 0.95, 3 + i * 0.6, 0.5, PALS.ember); if (i % 2 === 0) v.decal('crack', x, y, z, 2.6, 3, PALS.ember); v.debris(x, y + 0.2, z, 8, 6.5, STONES, 0.3, 0.8, 1.3); v.smoke(x, y, z, 1, 1, 0.8, 0.9); }); this.E.line(p.x, p.z, this.aim, 10, 2.7, 3, 10, p.y);
        if (ph > 1) for (let i = 1; i < 4; i++) for (const q of [-1, 1]) { const x = p.x + S * i * 2.6 + C * q * 2.9, z = p.z + C * i * 2.6 - S * q * 2.9, y = this.floor(x, z), t = 0.75 + i * 0.1; this.mark('circle', x, y, z, 0, 0.95, 0, t, RED); this.later(t, () => this.pierce(x, y, z, q > 0)); }
      }
      if (ph > 2 && this.n === 1 && this.st > 2.1) { this.n = 2; this.cry('slam', 0.7); this.cross(this.bearing, 0.95); } if (this.st > (ph > 2 ? 3.5 : 2)) this.next();
    } else if (this.state === 'blades') { if (!this.n && this.st > 0.5) { this.n = 1; this.cry('step'); this.cry('blades'); g.shake(0.35); v.blast(p.x + S * 1.6, p.y + 0.3, p.z + C * 1.6, 1.8, 0.45, PALS.ember, 0.8, 0.7); v.wave(p.x, p.y, p.z, 0.8, 5.5, 1.1, 0.5, PALS.ember); v.decal('crack', p.x + S * 1.6, p.y, p.z + C * 1.6, 3.4, 2.4, PALS.ember); v.debris(p.x + S * 1.6, p.y + 0.2, p.z + C * 1.6, 12, 6, STONES, 0.24, 0.6); this.blades([8, 12, 15][ph - 1], ph === 1 ? 3.2 : 4.2); } if (this.st > [2.3, 2.7, 3][ph - 1]) this.next(); }
    else if (this.state === 'dash') {
      if (this.st >= 0.95) {
        const k = this.st - 0.95; if (!this.n) { this.n = 1; this.cry('dash_hit'); g.shake(0.3); v.lance(p.x, p.y + 1.9, p.z, this.aim, 0, 12.5, 3.6, 0.7, PALS.ember); v.lance(p.x, p.y + 0.7, p.z, this.aim, 0, 12, 4.6, 0.8, PALS.blood); v.blast(p.x - S, p.y + 1.4, p.z - C, 2.4, 0.5, PALS.ember, 0.9); v.debris(p.x, p.y + 0.2, p.z, 12, 7, STONES, 0.26, 0.6); }
        if (k < 0.46) { const bump = this.slide(w, S * 25 * dt, C * 25 * dt); for (let i = 0; i < 2; i++) g.bits.spark?.(p.x + rnd(0.9, -0.9), p.y + rnd(4.5), p.z + rnd(0.9, -0.9), 0, 0, 0, i ? '#ffb23e' : RED, 0.5, 0.2); if (Math.random() < dt * 14) { v.smoke(p.x, p.y, p.z, 1, 0.8, 1, 0.7); v.decal('scorch', p.x, p.y, p.z, 1.7, 2.4, PALS.ember); } const al = (h.pos.x - p.x) * S + (h.pos.z - p.z) * C; if (al > -0.8 && al < 1.8 && Math.abs((h.pos.x - p.x) * C - (h.pos.z - p.z) * S) < 1.5 && this.n < 2 && this.E.hitHero(3, p.x, p.z, 13, p.y, 4)) this.n = 2; if (bump || Math.hypot(p.x - this.home.x, p.z - this.home.z) > RIM) this.st = 0.95 + 0.46; }
        else if (this.n < 3) { this.n = 3; v.wave(p.x, p.y, p.z, 0.8, 3.6, 1.2, 0.4, PALS.ember); v.smoke(p.x, p.y, p.z, 4, 1.8, 0.9, 0.8); g.shake(0.25); } else if (k > 0.62) { if (this.combo < ph - 1) { this.combo++; this.aim = this.yaw = this.bearing; this.go('dash'); this.st = 0.1; this.cry('dash', 0.8); this.mark('line', p.x, p.y, p.z, this.aim, 12.5, 2.6, 0.85).stay = 0.4; } else if (k > 1.15) this.next(); }
      }
    } else if (this.state === 'chain') this.throwing(dt);
    else if (this.state === 'toll') {
      const T = ph > 2 ? [1.2, 2.15, 3.4, 4.3] : [1.2, 2.4, 3.6], B0 = this.bell; if (!this.step && this.st > 0.5) { this.step = 1; g.shake(0.3); v.blast(p.x + S * 1.5, p.y + 0.3, p.z + C * 1.5, 1.6, 0.4, PALS.ember, 0.8, 0.7); v.debris(p.x + S * 1.5, p.y + 0.2, p.z + C * 1.5, 9, 5, STONES, 0.22, 0.6); this.hold(v.decal('sigil', p.x, p.y, p.z, 4.6, 0, PALS.ember)); }
      const end = T[T.length - 1], k = clamp((this.st - 0.35) * 1.8, 0, 1) * clamp((end + 1.2 - this.st) * 2.5, 0, 1); this.ghost.u.uFade.value = k * 0.6; B0.visible = k > 0; { const [x, z] = this.beside(); B0.position.set(x, this.visY + 5.2 - out3(k) * 0.6, z); } let sw = 0; for (const t of T) { const q = this.st - t; if (q > -0.7 && q < 0) sw = Math.sin(((q + 0.7) / 0.7) * Math.PI) * -0.5; else if (q >= 0 && q < 0.5) sw = Math.sin((q / 0.5) * Math.PI) * 0.6 * (1 - q); } B0.rotation.set(0, g.view.yaw, sw); this.clap.rotation.z = -sw * 1.7;
      if (this.n < T.length && this.st >= T[this.n]) { const last = this.n === T.length - 1; this.toll(this.n++, last); if (!last) { this.mark('circle', p.x, p.y, p.z, 0, 2.3, 0, T[this.n] - T[this.n - 1], RED); } }
      if (this.st > end + 1.3) { for (const q of this.holds) q.end(); this.holds.length = 0; B0.visible = false; this.next(); }
    } else if (this.state === 'shatter') {
      if (!this.step && this.st > 0.9) { this.step = 1; this.sword.visible = false; this.cry('shatter_hit'); g.shake(0.6); g.hitStop(0.1); g.flash(0.2); const y = this.visY + 6.2; v.star(p.x, y, p.z, 4, 0.22, PALS.fire, 12); v.blast(p.x, y - 0.4, p.z, 2.8, 0.5, PALS.ember, 0.7); v.debris(p.x, y, p.z, 26, 7, ['#35333a', '#8a8378', '#6e4434'], 0.26, 1, 0.5); v.wave(p.x, p.y, p.z, 0.8, 5, 1.2, 0.45, PALS.ember); this.bits6.forEach(q => { q.s = 1; q.t = 0; }); }
      if (this.step === 1) { this.face(a, dt, 4); if (this.n < 6 && this.st > 1.6 + this.n * 0.55) this.fling(this.n++); if (this.n === 6 && this.bits6.every(q => q.s === 4) && this.st > 5.9) { this.step = 2; this.st = 6; this.cry('shatter'); for (const q of this.bits6) { q.s = 5; q.t = 0; this.mark('line', q.x, p.y, q.z, q.a + Math.PI, q.len, 1.3, 1.0, RED).stay = 0.4; } } }
      if (this.step === 2 && this.bits6.every(q => !q.s)) { this.step = 3; this.st = 8; this.sword.visible = true; g.shake(0.4); v.blast(p.x, p.y + 3.4, p.z, 2.6, 0.45, PALS.fire, 0.3); v.wave(p.x, p.y, p.z, 0.6, 4, 1.2, 0.4, PALS.ember); } if (this.step === 3 && this.st > 8.5) { this.done = 0; this.go('tired'); }
    } else if (this.state === 'collapse') {
      if (!this.step && this.st > 0.8) { this.step = 1; g.shake(0.9); g.hitStop(0.08); this.cry('collapse_hit', 0.45); const [x, z] = this.world(-0.6, 1.1); v.impact(x, p.y, z, 2.3, PALS.ember, STONES); this.wall = rnd(TAU); }
      const L = 1.75; if (this.step && this.n < 3 && this.st > 0.95 + this.n * L) { const k = this.n++; if (k === 2) this.wall += Math.PI / 2; this.strips(this.wall, k & 1, 1.3); } if (this.st > 0.95 + 2 * L + 2.1) { this.done = 0; this.go('tired'); }
    } else if (this.state === 'tired') { if (!this.n) { this.n = 1; this.cry('step'); g.shake(0.2); v.smoke(p.x, p.y, p.z, 5, 1.8, 0.9, 1); } if (Math.random() < dt * 3) v.smoke(p.x + S, p.y + 2.6, p.z + C, 1, 0.5, 0.5, 0.9); if (this.st > 3.2) { this.go('chase'); this.cd = 0.4; } }
    else if (this.state === 'roar') { if (Math.random() < dt * 9) { const q = rnd(TAU); v.pillar(p.x + Math.sin(q) * 2.4, p.y, p.z + Math.cos(q) * 2.4, 0.6, 3, 0.5, PALS.ember); } g.shake(0.06); if (this.st > 2.2) { this.go('chase'); this.cd = 0.5; } }
    this.hush(); this.roll(dt); this.pieces(dt); this.physics(w, dt); const ex = p.x - this.home.x, ez = p.z - this.home.z, e = Math.hypot(ex, ez); if (e > RIM) { p.x = this.home.x + (ex / e) * RIM; p.z = this.home.z + (ez / e) * RIM; this.sync(); }
    // every step lands like a dropped bell
    if (this.state === 'chase' && (this.vx || this.vz)) { const f = Math.floor(this.stride / Math.PI); if (f !== this.foot) { this.foot = f; const [x, z] = this.world(f & 1 ? 0.6 : -0.6, 0); g.bits.burst(x, p.y + 0.15, z, ['#6b655c', '#3d3c40'], 9, 2.6); if (ph > 1) v.decal('scorch', x, p.y, z, 0.9, 1.4, PALS.ember); g.shake(0.09); this.cry('step', 0.8); } }
    if (Math.random() < dt * [9, 30, 60][ph - 1]) g.bits.spark?.(p.x + rnd(0.9, -0.9), this.visY + rnd(ph > 1 ? 5 : 2, 2), p.z + rnd(0.9, -0.9), rnd(0.4, -0.4), rnd(2, 0.8), rnd(0.4, -0.4), Math.random() < 0.6 ? '#ff5a1e' : '#2b2a2f', 0.9, 0.14); void h;
  }
  private throwing(dt: number) {
    const g = this.g, p = this.pos, v = this.v, h = g.hero, S = Math.sin(this.aim), C = Math.cos(this.aim), end = CHAIN - 0.6, hx = 1.5, hy = 4.1, hz = 1.9;
    if (this.n === 0) { // round and round over its head
      const q = this.t * 11, r = 1.2 + Math.min(1, this.st * 2) * 1.7, x = 1.2 + Math.sin(q) * r, z = Math.cos(q) * r; this.lay(1.3, 5.6, 0, x, 6 + Math.sin(q) * 0.25, z, 0); this.burning(1.3, 5.6, 0, x, 6, z); if (Math.random() < dt * 30) { const [a, b] = this.world(x, z); g.bits.spark?.(a, this.visY + 6, b, 0, -1, 0, '#ffb23e', 0.5, 0.18); }
      if (this.st >= 1) { this.n = 1; this.st = 1; this.cry('chain_hit'); g.shake(0.3); v.lance(p.x, p.y + 1.2, p.z, this.aim, 1.5, CHAIN - 1, 2.4, 0.5, PALS.ember); v.star(p.x + S * 2, p.y + 3.6, p.z + C * 2, 1.8, 0.16, PALS.fire); }
    } else if (this.n === 1) {
      const was = this.reach; this.reach = Math.min(end, this.reach + 36 * dt); const k = this.reach / end, dx = h.pos.x - p.x, dz = h.pos.z - p.z, al = dx * S + dz * C, side = Math.abs(dx * C - dz * S); this.lay(hx, hy, hz, 0, lerp(3.6, 0.8, k), this.reach, 0.2, 0.18); this.burning(hx, hy, hz, 0, lerp(3.6, 0.8, k), this.reach);
      if (al > was - 0.5 && al < this.reach + 0.5 && side < 0.95 && this.E.hitHero(1, p.x, p.z, 0, p.y)) { this.caught = true; this.n = 2; this.st = 0; g.shake(0.4); g.hitStop(0.1); v.star(h.pos.x, h.pos.y + 0.9, h.pos.z, 2.4, 0.2, PALS.fire, 9); v.blast(h.pos.x, h.pos.y + 0.8, h.pos.z, 1.3, 0.35, PALS.ember, 0.5); }
      else if (this.reach >= end) { this.n = 3; this.st = 0; const x = p.x + S * end, z = p.z + C * end, y = this.floor(x, z); g.shake(0.35); v.impact(x, y, z, 1.4, PALS.ember, STONES); }
    } else if (this.n === 2) { // caught: in you come
      const d = this.dist, u = this.st; const lx = (h.pos.x - p.x) * C - (h.pos.z - p.z) * S; this.lay(hx, hy, hz - 0.6, lx, h.pos.y - this.visY + 0.8, Math.max(1.6, d), 0, 0.1); this.burning(hx, hy, hz - 0.6, lx, h.pos.y - this.visY + 0.8, Math.max(1.6, d)); if (Math.random() < dt * 24) v.smoke(h.pos.x, h.pos.y, h.pos.z, 1, 0.3, 0.5, 0.5);
      if (u > 0.12 && d > 2.9) { const s = -17 / Math.max(0.1, d); h.push.set((h.pos.x - p.x) * s, 0, (h.pos.z - p.z) * s); } if ((u > 0.2 && d <= 2.9) || u > 1.1) { h.push.set(0, 0, 0); this.unchain(); this.follow(0.85); }
    } else { // missed: it has to pull the hook out of the floor
      const k = clamp((this.st - 0.7) / 0.35, 0, 1), r = lerp(end, 1.8, k * k), y = lerp(0.35, 3.4, k); this.lay(hx, hy, hz, 0, y, r, this.st < 0.7 ? 0.9 : 0.1, k ? 0.2 : 0); this.burning(hx, hy, hz, 0, y, r); if (k >= 1) { this.unchain(); if (this.phase > 2 && !this.combo) { this.combo = 1; this.aimChain(); } else if (this.dist < 5.5) this.follow(0.85); else this.next(); }
    }
  }
  guard(dmg: number, _h: Hit) { return this.state === 'intro' ? dmg * 0.2 : this.state === 'roar' ? dmg * 0.1 : this.state === 'tired' ? dmg * 1.35 : dmg; }
  protected pose(dt: number) {
    const s = this.state, u = this.st, moving = Math.hypot(this.vx, this.vz) > 0.3; if (moving) this.stride += dt * (this.phase > 1 ? 5.4 : 4.2); const walk = moving ? Math.sin(this.stride) : 0, T = this.want; T[0] = -0.2 + walk * 0.14; T[1] = -0.12; T[2] = 0.72; T[3] = 0.14; T[4] = 0; T[5] = 0; T[6] = 0.14; T[7] = 0.08; let kneel = 0, lift = 0, jaw = 0.08 + Math.sin(this.t * 1.3) * 0.05; // arm R x,y, sword pitch, lean, twist, arm L x, arm L z, head x
    const plant = (a: number, up: boolean) => { if (up) { T[0] = -2.6; T[2] = 2.6; T[5] = -2.4; T[3] = -0.15; } else { T[0] = -0.95; T[2] = 2.4; T[5] = -1.1; T[3] = a; } jaw = 0.6; };
    if (s === 'sweep' || s === 'swing') { const at = s === 'swing' ? this.swung : this.combo ? 0.82 : 0.86, dir = s === 'sweep' && this.combo % 2 ? -1 : 1; if (u < at) { T[0] = -1.25; T[1] = -1.9 * dir; T[2] = 1.35; T[4] = -0.7 * dir; T[6] = 0.5; } else { T[0] = -0.9; T[1] = 1.5 * dir; T[2] = 1.25; T[4] = 0.8 * dir; T[3] = 0.3; T[6] = 0.6; } jaw = 0.4; }
    if (s === 'slam') { if (u < 1.05) { T[0] = -3.0; T[2] = 0.5; T[3] = -0.25; T[5] = -2.6; T[7] = -0.25; jaw = 0.55; } else { T[0] = -0.7; T[2] = 1.0; T[3] = 0.55; T[5] = -0.8; if (this.phase > 2 && u > 2.1) plant(0.42, u < 2.9); } }
    if (s === 'blades') plant(0.4, u < 0.5); if (s === 'toll') { plant(0.32 + Math.sin(this.t * 24) * 0.015, u < 0.5); if (u > 0.5) T[7] = -0.35; }
    if (s === 'dash') { if (u < 0.95) { T[0] = 0.35; T[1] = -0.5; T[2] = 1.45; T[3] = 0.45; T[4] = -0.8; T[5] = -1.0; T[7] = -0.3; } else { T[0] = -1.4; T[2] = 1.45; T[3] = 0.55; T[4] = 0.4; T[5] = 0.7; jaw = 0.5; } }
    if (s === 'chain') { T[0] = 0.2; T[1] = -0.5; T[2] = 0.9; jaw = 0.45; if (this.n === 0) { T[5] = -2.9 + Math.sin(this.t * 11) * 0.2; T[4] = 0.35 + Math.sin(this.t * 11) * 0.12; T[3] = -0.15; T[6] = 0.25; } else if (this.n === 1) { T[5] = -1.5; T[4] = -0.6; T[3] = 0.45; T[6] = 0; } else { T[5] = -1.05 + Math.sin(this.t * 26) * 0.06; T[4] = 0.55; T[3] = -0.3; T[6] = 0.1; } }
    if (s === 'shatter') { if (this.step === 0) { T[0] = -2.95; T[1] = 0.2; T[2] = 1.55; T[5] = -2.8; T[3] = -0.2; T[7] = -0.4; jaw = 0.75; } else { let f = 0; for (const q of this.bits6) if (q.s === 2) f = Math.max(f, q.t < 0.65 ? 0.5 : 1); T[0] = f === 1 ? -1.5 : -0.6 - f; T[1] = f ? 0.1 : -0.9; T[2] = 0.7; T[5] = this.step === 2 ? -2.5 : -0.5; T[6] = 1.1; T[3] = f === 1 ? 0.3 : -0.12; T[7] = -0.1; jaw = 0.5; if (this.step === 2) { T[0] = -2.5; T[1] = -0.5; T[3] = -0.25; } } }
    if (s === 'collapse') { jaw = 0.7; if (u < 0.8) { lift = Math.min(1, u * 2.4); T[0] = -1.6; T[1] = -1.1; T[5] = -1.4; T[6] = 1.2; T[3] = -0.28; T[7] = 0.3; } else { const k = (u - 0.95) % 1.75, up = k > 0 && k < 1.25; T[0] = up ? -2.5 : -0.5; T[1] = up ? -0.6 : 0; T[2] = up ? 0.6 : 1.4; T[5] = up ? -2.7 : -0.6; T[6] = up ? 0.6 : 0.3; T[3] = up ? -0.22 : 0.5; T[7] = up ? -0.4 : 0.2; } }
    if (s === 'tired') { kneel = Math.min(1, u * 4, (3.2 - u) * 3); T[0] = -0.75; T[2] = 1.7; T[3] = 0.5; T[5] = -0.3; T[7] = 0.45 + Math.sin(this.t * 6) * 0.05; }
    if (s === 'roar' || s === 'intro') { const k = s === 'intro' ? clamp((u - 0.9) * 1.6, 0, 1) : 1; T[0] = -0.35 - 0.5 * k; T[1] = -1.0 * k; T[5] = -0.7 * k; T[6] = 1.05 * k; T[3] = 0.14 - 0.42 * k; T[7] = 0.4 - 0.8 * k; jaw = 0.75 * k + Math.sin(this.t * 34) * 0.05 * k; if (s === 'intro') kneel = 1 - clamp((u - 0.5) * 0.9, 0, 1); }
    const C = this.pose0, m = 1 - Math.exp(-dt * (u > 0.45 ? 22 : 9)); for (let i = 0; i < 8; i++) C[i] += (T[i] - C[i]) * m; this.lift += (lift - this.lift) * Math.min(1, dt * (lift ? 9 : 40));
    const breath = Math.sin(this.t * 1.5) * 0.05, L = this.lift;
    this.armR.rotation.set(C[0], C[1], -0.12); this.sword.rotation.x = C[2]; this.b.rotation.set(C[3], C[4], L * 0.14); this.armL.rotation.set(C[5] - walk * 0.3, 0, C[6]); this.head.rotation.set(C[7], -C[4] * 0.6 + Math.sin(this.t * 0.7) * 0.12, Math.sin(this.t * 0.43) * 0.07); this.jaw.rotation.x = jaw; this.cape.rotation.x = 0.1 + Math.sin(this.t * 1.7) * 0.05 + (s === 'dash' && u > 0.95 ? 0.9 : 0) + Math.abs(walk) * 0.12; const fl = this.rage[2]; if (fl.visible) fl.scale.y = 1 + Math.sin(this.t * 19) * 0.03;
    this.legL.rotation.x = walk * 0.42 - kneel * 1.2; this.legR.rotation.x = -walk * 0.42 + kneel * 0.45 - L * 1.15; this.b.position.y = HIP + breath + Math.abs(walk) * 0.1 - kneel * 1.05; this.legL.position.y = LEG - kneel * 0.95; this.legR.position.y = LEG - kneel * 0.95 + L * 0.5; this.root.position.set(this.pos.x, this.visY, this.pos.z); this.root.rotation.y = this.yaw;
  }
  private want = [0, 0, 0, 0, 0, 0, 0, 0]; private lift = 0;
  protected collapse(u: number, dt: number) { if (!this.mourn) { this.mourn = true; this.cry('die'); this.wipe(); const p = this.pos; this.v.blast(p.x, p.y + 3, p.z, 4, 0.7, PALS.ember, 0.8); this.v.decal('crack', p.x, p.y, p.z, 6, 4, PALS.ember); } this.st < 0.1 && this.pose(dt); this.b.position.y = HIP - 0.8 * out3(u * 3) + u * u * 2.4; this.b.rotation.set(-0.4 * u, u * u * 7, 0); this.head.position.y = 2.1 + u * 1.8; this.head.rotation.y = u * 6; this.jaw.rotation.x = u * 1.4; this.armL.position.x = 1.55 + u * 1.8; this.armR.position.x = -1.55 - u * 1.8; this.armL.position.y = this.armR.position.y = 1.75 + u * 1.1; this.sword.rotation.x = 1.3 + u * 5; this.legL.rotation.z = u * 0.9; this.legR.rotation.z = -u * 0.9; }
}
const V0 = new THREE.Vector3(), V1 = new THREE.Vector3();
