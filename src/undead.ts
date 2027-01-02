// 6.2, The Unburied: three kinds of dead and the hand that sends them. The small ones come in crowds, so their bodies are drawn all at once (see Crowd); knights and giants are ordinary foes. Their stats sit in enemies.ts with everybody else's.
import * as THREE from 'three';
import { H, clamp } from './world';
import { boxGeo, itemMat, type Box } from './actors';
import type { Enemies, Foe } from './enemies';
import type { EnemyId, Game } from './api';

type P = Record<string, THREE.Group>;
type N = number;
const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), ease = (t: N) => 1 - (1 - t) * (1 - t);
export type DeadId = 'undead' | 'undead_knight' | 'undead_giant';
export const isDead = (id: EnemyId): id is DeadId => id === 'undead' || id === 'undead_knight' || id === 'undead_giant';
const EYE = '*#9ffbe8', G = '#93a889', D = '#70876f', BONE = '#e2dac6', DARK = '#2a2230', SOIL = '#5b4750', LILY = '#d8243e', LILY2 = '#ff5a6c', DIRT = ['#5b4750', '#6c5660', '#8c9a7c'];
/** the flower that grows on everything here: a red wheel, in four boxes */
const lily = (x: N, y: N, z: N, q = 1): Box[] => [[x - 0.02 * q, y - 0.1 * q, z - 0.02 * q, 0.04 * q, 0.12 * q, 0.04 * q, '#6f8f5c'], [x - 0.11 * q, y, z - 0.03 * q, 0.22 * q, 0.05 * q, 0.06 * q, LILY], [x - 0.03 * q, y, z - 0.11 * q, 0.06 * q, 0.05 * q, 0.22 * q, LILY], [x - 0.07 * q, y + 0.04 * q, z - 0.07 * q, 0.14 * q, 0.05 * q, 0.14 * q, LILY2]];

/* ================= bodies ================= */
/** Three people, once: one still in the shroud, a farmhand, and somebody's uncle in his good coat. */
const TORSO: Box[][] = [
  [[-0.23, 0, -0.14, 0.46, 0.5, 0.28, '#cbbd9d'], [-0.25, 0.4, -0.16, 0.5, 0.12, 0.32, '#b5a684'], [-0.24, 0.08, -0.15, 0.48, 0.06, 0.3, '#a3946f'], [-0.24, 0.25, -0.15, 0.3, 0.05, 0.3, '#a3946f'], [0.0, 0.1, 0.135, 0.2, 0.28, 0.02, DARK], [0.01, 0.14, 0.15, 0.18, 0.04, 0.02, BONE], [0.01, 0.22, 0.15, 0.18, 0.04, 0.02, BONE], [0.01, 0.3, 0.15, 0.16, 0.04, 0.02, BONE], [-0.25, -0.16, -0.14, 0.18, 0.18, 0.26, '#b5a684'], [-0.04, -0.24, -0.15, 0.14, 0.26, 0.1, '#a3946f'], [0.1, -0.1, 0.02, 0.14, 0.12, 0.12, '#cbbd9d'], ...lily(-0.2, 0.56, -0.02, 0.95)],
  [[-0.22, 0, -0.13, 0.44, 0.48, 0.26, '#8a5046'], [-0.24, 0.02, -0.15, 0.17, 0.5, 0.3, '#57402f'], [0.07, 0.02, -0.15, 0.17, 0.5, 0.3, '#57402f'], [-0.24, -0.04, -0.15, 0.48, 0.08, 0.3, '#33282e'], [-0.05, -0.04, 0.14, 0.1, 0.08, 0.03, '#c9a04c'], [-0.19, 0.12, 0.145, 0.1, 0.1, 0.02, '#a8764a'], [0.08, 0.38, -0.16, 0.18, 0.15, 0.32, G], [-0.25, 0.46, -0.13, 0.14, 0.06, 0.26, '#8a5046'], [-0.22, -0.13, -0.13, 0.15, 0.1, 0.1, '#8a5046'], [0.0, 0.2, 0.13, 0.05, 0.16, 0.02, DARK]],
  [[-0.24, 0, -0.14, 0.48, 0.5, 0.28, '#46587a'], [-0.27, 0.4, -0.17, 0.54, 0.13, 0.34, '#5f76a0'], [-0.06, 0.06, 0.135, 0.12, 0.44, 0.02, '#c9bfa6'], [-0.07, 0.36, 0.15, 0.14, 0.12, 0.03, '#a83244'], [0.09, 0.1, 0.14, 0.04, 0.04, 0.02, '#c9a04c'], [0.09, 0.22, 0.14, 0.04, 0.04, 0.02, '#c9a04c'], [-0.25, -0.26, -0.15, 0.19, 0.28, 0.12, '#3a4a68'], [0.05, -0.34, -0.15, 0.17, 0.36, 0.12, '#46587a'], [-0.25, -0.06, -0.15, 0.5, 0.08, 0.3, '#33384a'], [-0.15, 0.1, -0.165, 0.2, 0.22, 0.03, DARK], [-0.15, 0.16, -0.18, 0.2, 0.04, 0.02, BONE]],
];
const HEADS: Box[][] = [
  [[-0.2, 0, -0.18, 0.4, 0.38, 0.38, G], [-0.17, -0.07, 0.0, 0.34, 0.1, 0.2, D], [-0.12, -0.01, 0.195, 0.24, 0.05, 0.02, DARK], [-0.1, 0.0, 0.205, 0.05, 0.04, 0.02, BONE], [0.04, 0.0, 0.205, 0.05, 0.04, 0.02, BONE], [-0.15, 0.13, 0.19, 0.13, 0.12, 0.02, DARK], [0.04, 0.14, 0.19, 0.11, 0.1, 0.02, DARK], [-0.12, 0.16, 0.2, 0.07, 0.07, 0.02, EYE], [0.075, 0.17, 0.2, 0.05, 0.05, 0.02, EYE], [-0.215, 0.27, -0.195, 0.43, 0.14, 0.41, '#cbbd9d'], [-0.22, 0.2, -0.2, 0.44, 0.06, 0.38, '#a3946f'], [0.1, 0.05, -0.2, 0.12, 0.2, 0.3, '#b5a684']],
  [[-0.2, 0, -0.18, 0.4, 0.38, 0.38, D], [-0.17, -0.12, 0.02, 0.34, 0.1, 0.18, G], [-0.13, -0.05, 0.16, 0.26, 0.07, 0.03, DARK], [-0.11, -0.05, 0.185, 0.05, 0.04, 0.02, BONE], [0.02, -0.05, 0.185, 0.05, 0.04, 0.02, BONE], [-0.14, 0.14, 0.19, 0.11, 0.1, 0.02, DARK], [0.03, 0.12, 0.19, 0.13, 0.13, 0.02, DARK], [-0.11, 0.17, 0.2, 0.05, 0.05, 0.02, EYE], [0.06, 0.15, 0.2, 0.07, 0.07, 0.02, EYE], [-0.31, 0.33, -0.28, 0.62, 0.05, 0.56, '#b8975c'], [-0.19, 0.38, -0.17, 0.38, 0.13, 0.34, '#a5834a'], [-0.2, 0.37, -0.18, 0.4, 0.05, 0.36, '#7a3a3a'], [0.2, 0.3, 0.1, 0.12, 0.04, 0.16, '#a5834a']],
  [[-0.2, 0, -0.18, 0.4, 0.38, 0.38, G], [0.01, 0.02, 0.02, 0.2, 0.35, 0.19, BONE], [-0.16, -0.06, 0.0, 0.32, 0.08, 0.2, BONE], [-0.13, 0.0, 0.2, 0.26, 0.04, 0.02, DARK], [-0.15, 0.14, 0.19, 0.12, 0.11, 0.02, DARK], [0.04, 0.13, 0.205, 0.13, 0.13, 0.02, DARK], [-0.12, 0.17, 0.2, 0.06, 0.06, 0.02, EYE], [0.08, 0.17, 0.215, 0.06, 0.06, 0.02, EYE], [-0.215, 0.32, -0.2, 0.3, 0.1, 0.36, '#3b3342'], [-0.215, 0.02, -0.215, 0.43, 0.34, 0.1, '#3b3342'], [-0.225, 0.08, -0.16, 0.06, 0.28, 0.16, '#4c4354'], [0.08, 0.34, -0.2, 0.13, 0.05, 0.2, '#4c4354']],
];
const ARM: Box[] = [[-0.07, -0.2, -0.075, 0.14, 0.26, 0.15, '#6a5d66'], [-0.075, -0.26, -0.08, 0.1, 0.08, 0.12, '#574b55'], [-0.05, -0.42, -0.055, 0.1, 0.24, 0.11, G], [-0.06, -0.5, -0.05, 0.12, 0.1, 0.12, D], [-0.055, -0.58, 0.0, 0.03, 0.1, 0.04, BONE], [-0.01, -0.6, 0.01, 0.03, 0.11, 0.04, BONE], [0.035, -0.57, 0.0, 0.03, 0.09, 0.04, BONE]];
const LEG: Box[] = [[-0.085, -0.3, -0.09, 0.17, 0.32, 0.18, '#4f4856'], [-0.09, -0.35, -0.09, 0.1, 0.08, 0.1, '#413a48'], [-0.055, -0.5, -0.05, 0.11, 0.22, 0.11, D], [-0.07, -0.56, -0.07, 0.14, 0.08, 0.24, '#5c6f5d']];
let turn = 0;

export const DEAD_LOOK: Record<DeadId, (f: Foe, p: P) => void> = {
  undead(f, p) {
    const k = (turn = (turn + 1) % 3); p.b = f.joint(TORSO[k], 0, 0.56, 0, f.root, 'dead_b' + k); p.h = f.joint(HEADS[k], 0, 0.53, 0.03, p.b, 'dead_h' + k);
    p.l = f.joint(ARM, 0.29, 0.43, 0, p.b, 'dead_a'); p.r = f.joint(ARM, -0.29, 0.43, 0, p.b, 'dead_a'); p.a = f.joint(LEG, 0.12, 0.56, 0, f.root, 'dead_l'); p.c = f.joint(LEG, -0.12, 0.56, 0, f.root, 'dead_l'); p.l.rotation.x = -1.3; p.r.rotation.x = -0.9; p.h.rotation.z = 0.14;
  },
  undead_knight(f, p) {
    const I = '#565260', L = '#85818d', K = '#34313d', T = '#c39a54', R = '#a8213c', R2 = '#76162c';
    p.b = f.joint([[-0.33, 0.08, -0.2, 0.66, 0.5, 0.4, I], [-0.36, 0.34, -0.23, 0.72, 0.26, 0.46, L], [-0.05, 0.08, 0.2, 0.1, 0.5, 0.05, L], [-0.36, 0.56, -0.23, 0.72, 0.05, 0.46, T], [0.1, 0.16, 0.2, 0.18, 0.2, 0.02, DARK], [0.11, 0.2, 0.215, 0.16, 0.04, 0.02, BONE], [0.11, 0.28, 0.215, 0.16, 0.04, 0.02, BONE], [-0.31, -0.02, -0.19, 0.62, 0.12, 0.38, K], [-0.07, -0.03, 0.18, 0.14, 0.13, 0.05, T],
      [-0.13, -0.5, 0.2, 0.26, 0.52, 0.04, R], [-0.13, -0.6, 0.2, 0.09, 0.12, 0.04, R2], [0.03, -0.57, 0.2, 0.1, 0.09, 0.04, R], [-0.04, -0.3, 0.235, 0.08, 0.2, 0.02, T], [-0.09, -0.22, 0.235, 0.18, 0.06, 0.02, T], [-0.36, -0.24, -0.16, 0.14, 0.26, 0.34, I], [0.22, -0.24, -0.16, 0.14, 0.26, 0.34, I], [-0.37, -0.14, -0.17, 0.15, 0.04, 0.36, T], [0.22, -0.14, -0.17, 0.15, 0.04, 0.36, T],
      [0.3, 0.38, -0.27, 0.34, 0.24, 0.54, L], [0.34, 0.6, -0.22, 0.28, 0.1, 0.44, I], [0.3, 0.36, -0.28, 0.35, 0.05, 0.56, T], [0.42, 0.68, -0.12, 0.08, 0.24, 0.08, BONE], [0.5, 0.64, 0.06, 0.08, 0.18, 0.08, BONE], [-0.6, 0.38, -0.23, 0.3, 0.2, 0.46, I], [-0.61, 0.36, -0.24, 0.31, 0.05, 0.48, T], ...lily(-0.44, 0.68, -0.06, 1.1)], 0, 0.76, 0, f.root, 'dkn');
    p.h = f.joint([[-0.18, 0.0, -0.16, 0.36, 0.34, 0.36, BONE], [-0.14, -0.06, 0.02, 0.28, 0.08, 0.18, '#cfc5ae'], [-0.14, 0.13, 0.195, 0.12, 0.12, 0.02, DARK], [0.02, 0.13, 0.195, 0.12, 0.12, 0.02, DARK], [-0.11, 0.16, 0.205, 0.07, 0.06, 0.02, EYE], [0.05, 0.16, 0.205, 0.07, 0.06, 0.02, EYE], [-0.12, 0.02, 0.195, 0.24, 0.05, 0.02, DARK], [-0.08, 0.02, 0.205, 0.04, 0.05, 0.02, BONE], [0.0, 0.02, 0.205, 0.04, 0.05, 0.02, BONE], [-0.25, 0.27, -0.24, 0.5, 0.2, 0.5, I], [-0.27, 0.27, -0.26, 0.54, 0.07, 0.54, T], [-0.26, -0.02, -0.23, 0.1, 0.32, 0.4, I], [0.16, -0.02, -0.23, 0.1, 0.32, 0.4, I], [-0.25, -0.02, -0.25, 0.5, 0.32, 0.1, I], [-0.035, 0.08, 0.21, 0.07, 0.24, 0.06, L],
      [-0.25, 0.47, 0.17, 0.08, 0.16, 0.07, T], [-0.04, 0.47, 0.19, 0.08, 0.24, 0.07, T], [0.17, 0.47, 0.17, 0.08, 0.12, 0.07, T], [-0.26, 0.47, -0.1, 0.07, 0.13, 0.08, T], [0.19, 0.47, -0.1, 0.07, 0.18, 0.08, T], [-0.05, 0.46, -0.28, 0.1, 0.12, 0.36, R], [-0.05, 0.3, -0.42, 0.1, 0.26, 0.18, R], [-0.04, 0.02, -0.44, 0.08, 0.3, 0.1, R2]], 0, 0.62, 0.03, p.b, 'dknh');
    const arm: Box[] = [[-0.09, -0.3, -0.1, 0.18, 0.36, 0.2, K], [-0.12, -0.3, -0.13, 0.24, 0.1, 0.26, L], [-0.11, -0.5, -0.12, 0.22, 0.2, 0.24, I], [-0.12, -0.54, -0.13, 0.24, 0.05, 0.26, T], [-0.08, -0.64, -0.08, 0.16, 0.12, 0.17, BONE]]; p.l = f.joint(arm, 0.46, 0.46, 0, p.b, 'dkna'); p.r = f.joint(arm, -0.46, 0.46, 0, p.b, 'dkna');
    p.w = f.joint([[-0.04, -0.04, -0.34, 0.08, 0.08, 0.44, '#4a2a30'], [-0.07, -0.07, -0.44, 0.14, 0.14, 0.12, T], [-0.27, -0.05, 0.1, 0.54, 0.1, 0.1, T], [-0.3, -0.07, 0.08, 0.08, 0.14, 0.14, T], [0.22, -0.07, 0.08, 0.08, 0.14, 0.14, T], [-0.1, -0.035, 0.2, 0.2, 0.07, 0.94, '#a9b2c2'], [-0.1, -0.025, 0.2, 0.05, 0.05, 1.0, '#dfe8f2'], [0.05, -0.025, 0.3, 0.05, 0.05, 0.3, '#8d6a58'], [-0.02, -0.045, 0.28, 0.04, 0.09, 0.66, EYE], [-0.07, -0.03, 1.14, 0.14, 0.06, 0.14, '#dfe8f2'], [-0.04, -0.025, 1.28, 0.08, 0.05, 0.12, '#ffffff'], [0.07, -0.03, 0.72, 0.05, 0.06, 0.1, '#a9b2c2']], 0, -0.58, 0.02, p.r, 'dknw');
    p.t = f.joint([[-0.34, -0.5, -0.03, 0.68, 0.56, 0.06, R], [-0.36, -0.82, -0.03, 0.22, 0.34, 0.06, R2], [-0.12, -0.96, -0.03, 0.16, 0.48, 0.06, R], [0.06, -0.72, -0.03, 0.12, 0.24, 0.06, R2], [0.2, -0.9, -0.03, 0.15, 0.42, 0.06, R]], 0, 0.56, -0.26, p.b, 'dknt');
    const leg: Box[] = [[-0.11, -0.38, -0.12, 0.22, 0.4, 0.24, K], [-0.13, -0.42, -0.14, 0.26, 0.14, 0.29, L], [-0.12, -0.68, -0.13, 0.24, 0.28, 0.27, I], [-0.13, -0.76, -0.14, 0.26, 0.1, 0.4, L], [-0.13, -0.46, 0.13, 0.26, 0.04, 0.03, T]]; p.a = f.joint(leg, 0.18, 0.76, 0, f.root, 'dknl'); p.c = f.joint(leg, -0.18, 0.76, 0, f.root, 'dknl');
  },
  undead_giant(f, p) { // the hill came along
    const S = '#a2a89c', S2 = '#757c76', C = '#5d5867', TURF = '#8c9a7c', T2 = '#6f8474', rib: Box[] = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) rib.push([s > 0 ? 0.1 : -0.5, 0.72 + i * 0.2, 0.6, 0.4, 0.09, 0.12, BONE]);
    p.b = f.joint([[-0.78, -0.16, -0.5, 1.56, 0.62, 1.0, '#6b5a52'], [-0.82, 0.3, -0.54, 1.64, 0.12, 1.08, '#4a3a3c'], [-0.84, 0.4, -0.52, 1.68, 0.36, 1.06, D], [-1.06, 0.66, -0.62, 2.12, 1.0, 1.2, G], [-1.2, 1.3, -0.56, 2.4, 0.46, 1.04, D], [-0.5, 0.66, 0.56, 1.0, 0.84, 0.05, DARK], [-0.2, 0.86, 0.58, 0.4, 0.44, 0.08, '*#2fbfae'], [-0.11, 0.96, 0.63, 0.22, 0.24, 0.06, '*#c8fff4'], ...rib, [-0.06, 0.66, 0.66, 0.12, 0.84, 0.08, BONE],
      [-0.9, 0.5, 0.56, 0.3, 0.14, 0.06, '#5e745f'], [0.62, 1.16, 0.58, 0.3, 0.12, 0.04, '#5e745f'], [-0.3, -0.5, 0.46, 0.5, 0.5, 0.08, '#7f6b60'], [0.3, -0.34, 0.46, 0.3, 0.3, 0.08, '#6b5a52'], [-0.7, -0.44, -0.56, 0.6, 0.5, 0.08, '#6b5a52'],
      // its own churchyard
      [-1.12, 1.64, -0.98, 2.24, 0.42, 1.26, SOIL], [-0.94, 0.9, -0.98, 1.88, 0.8, 0.4, SOIL], [-1.02, 2.04, -0.9, 2.04, 0.12, 1.08, TURF], [-0.8, 2.14, -0.76, 1.2, 0.1, 0.76, T2], [-1.16, 1.9, -0.7, 0.1, 0.24, 0.6, TURF], [1.06, 1.84, -0.8, 0.1, 0.3, 0.5, TURF],
      [-0.72, 2.2, -0.5, 0.46, 0.5, 0.14, S], [-0.64, 2.7, -0.5, 0.3, 0.1, 0.14, '#bfc4b2'], [-0.53, 2.36, -0.37, 0.08, 0.24, 0.02, '#464b50'], [0.44, 2.14, -0.64, 0.14, 0.66, 0.13, S], [0.3, 2.5, -0.64, 0.42, 0.13, 0.13, S], [0.0, 2.16, -0.2, 0.36, 0.26, 0.13, S2], [0.14, 2.42, -0.2, 0.18, 0.12, 0.13, S2],
      [0.84, 2.1, -0.3, 0.08, 0.74, 0.08, C], [0.84, 2.78, -0.3, 0.08, 0.07, 0.36, C], [0.77, 2.46, -0.1, 0.22, 0.26, 0.22, '*#9ffbe8'], [0.75, 2.7, -0.12, 0.26, 0.06, 0.26, C], [0.75, 2.42, -0.12, 0.26, 0.05, 0.26, C], [-0.98, 2.1, -0.8, 0.1, 0.7, 0.1, '#dcd6c6'], [-1.24, 2.56, -0.8, 0.3, 0.08, 0.08, '#dcd6c6'], [-1.24, 2.6, -0.8, 0.08, 0.3, 0.08, '#dcd6c6'], [-0.92, 2.7, -0.8, 0.3, 0.08, 0.08, '#b5ad9f'], [-0.7, 2.74, -0.8, 0.08, 0.34, 0.08, '#dcd6c6'],
      ...lily(-0.2, 2.34, -0.5, 1.7), ...lily(0.16, 2.3, -0.72, 1.4), ...lily(-0.88, 2.28, -0.2, 1.6), ...lily(0.62, 2.24, -0.12, 1.3), ...lily(0.9, 1.9, 0.3, 1.2), [-1.1, 0.6, 0.6, 0.16, 0.16, 0.08, C], [-0.86, 0.72, 0.62, 0.16, 0.16, 0.08, C], [-1.2, 1.1, -0.64, 0.12, 0.14, 1.28, C]], 0, 1.24, 0, f.root, 'dgi');
    p.h = f.joint([[-0.4, 0, -0.34, 0.8, 0.66, 0.74, G], [-0.44, 0.44, -0.38, 0.88, 0.2, 0.82, D], [-0.34, -0.26, -0.1, 0.68, 0.26, 0.56, D], [-0.3, -0.04, 0.36, 0.6, 0.14, 0.06, DARK], [-0.26, -0.06, 0.41, 0.1, 0.13, 0.05, BONE], [-0.1, -0.06, 0.41, 0.08, 0.09, 0.05, BONE], [0.12, -0.06, 0.41, 0.1, 0.15, 0.05, BONE], [-0.32, 0.2, 0.39, 0.26, 0.2, 0.03, DARK], [0.06, 0.2, 0.39, 0.26, 0.2, 0.03, DARK], [-0.24, 0.25, 0.41, 0.12, 0.1, 0.03, EYE], [0.14, 0.25, 0.41, 0.12, 0.1, 0.03, EYE], [-0.38, 0.4, 0.36, 0.76, 0.1, 0.1, '#5e745f'], [-0.05, 0.1, 0.4, 0.1, 0.1, 0.04, DARK], [-0.45, 0.62, -0.3, 0.5, 0.08, 0.6, BONE], [0.1, 0.63, -0.26, 0.16, 0.05, 0.4, DARK], ...lily(-0.22, 0.76, 0.0, 1.5)], 0, 1.36, 0.56, p.b, 'dgih');
    const arm: Box[] = [[-0.34, -0.3, -0.34, 0.68, 0.62, 0.68, D], [-0.27, -1.0, -0.28, 0.54, 0.8, 0.56, G], [-0.34, -1.86, -0.35, 0.68, 0.92, 0.72, D], [-0.36, -1.3, -0.37, 0.72, 0.12, 0.76, C], [-0.36, -1.56, -0.37, 0.72, 0.1, 0.76, C], [-0.36, -2.24, -0.34, 0.72, 0.42, 0.74, G], [-0.33, -2.42, 0.1, 0.15, 0.3, 0.3, BONE], [-0.08, -2.46, 0.12, 0.15, 0.34, 0.3, BONE], [0.17, -2.42, 0.1, 0.15, 0.3, 0.3, BONE]];
    p.l = f.joint(arm, 1.34, 1.5, 0.06, p.b, 'dgia'); p.r = f.joint(arm, -1.34, 1.5, 0.06, p.b, 'dgia'); p.g = f.joint(STONE, 0, -2.5, 0.35, p.r, 'dgig'); p.g.visible = false;
    const leg: Box[] = [[-0.35, -0.7, -0.36, 0.7, 0.78, 0.72, '#6b5a52'], [-0.3, -1.06, -0.3, 0.6, 0.42, 0.62, D], [-0.38, -1.24, -0.38, 0.76, 0.24, 0.98, '#5e745f'], [-0.34, -0.74, -0.38, 0.68, 0.1, 0.76, '#4a3a3c']]; p.a = f.joint(leg, 0.5, 1.24, 0, f.root, 'dgil'); p.c = f.joint(leg, -0.5, 1.24, 0, f.root, 'dgil');
  },
};
/** what the giant throws: somebody's headstone, with the address still on it */
const STONE: Box[] = [[-0.42, -0.5, -0.12, 0.84, 0.86, 0.24, '#a2a89c'], [-0.3, 0.36, -0.12, 0.6, 0.14, 0.24, '#bfc4b2'], [-0.5, -0.62, -0.24, 1.0, 0.18, 0.48, '#757c76'], [-0.05, -0.2, 0.12, 0.1, 0.44, 0.02, '#464b50'], [-0.17, 0.02, 0.12, 0.34, 0.1, 0.02, '#464b50'], [-0.38, -0.76, -0.2, 0.7, 0.16, 0.4, SOIL]];

/* ================= minds ================= */
type Mind = (f: Foe, E: Enemies, dt: N, d: N, a: N) => void;
const sway = (f: Foe, k: N, amp: N) => { const s = Math.sin(f.t * k) * Math.min(1, Math.hypot(f.vx, f.vz) / 0.7) * amp; f.p.a.rotation.x = s; f.p.c.rotation.x = -s; return s; };
/** how the crowd walks: a step, a drag, a step. Shared by those who hunt and those who have only heard something. */
export function shamble(f: Foe, dt: N, reach: N) {
  const p = f.p, s = sway(f, 5.2, 0.62), m = Math.min(1, dt * 7), q = f.aimless; p.b.rotation.x = 0.14 + Math.abs(s) * 0.14; p.b.rotation.z = Math.sin(f.t * 2.6 + q) * 0.09; p.b.rotation.y = s * 0.22; p.h.rotation.z = 0.16 * Math.sin(q * 7) + Math.sin(f.t * 1.7 + q) * 0.08; p.h.rotation.x = -0.1 * reach;
  p.l.rotation.x += (-0.2 - reach * (1.15 + 0.3 * Math.sin(q * 3)) - s * 0.3 - p.l.rotation.x) * m; p.r.rotation.x += (-0.2 - reach * (1.15 - 0.45 * Math.sin(q * 3)) + s * 0.3 - p.r.rotation.x) * m; p.l.rotation.z = 0.1; p.r.rotation.z = -0.1;
}
export const DEAD_MIND: Record<DeadId, Mind> = {
  undead(f, E, dt, d, a) {
    const p = f.p;
    if (f.state === 'bite') { f.vx *= 0.8; f.vz *= 0.8; f.face(f.aim, dt, 8); const u = Math.min(1, f.st / 0.42), on = f.st > 0.56; p.l.rotation.x = p.r.rotation.x = on ? -0.9 : -2.7 * u; p.b.rotation.x = on ? 0.55 : -0.24 * u; p.h.rotation.x = on ? 0.2 : -0.35 * u;
      if (on && !f.n) { f.n = 1; f.vx = Math.sin(f.aim) * 2.6; f.vz = Math.cos(f.aim) * 2.6; if (E.cone(f, f.aim, 1.25, 0.8, f.dmg, 2.5)) E.g.hero.inv = Math.min(E.g.hero.inv, 0.5); E.g.sfx('swing', 0.25, f.pos.x, f.pos.z); } if (f.st > 1.0) { f.n = 0; f.wait = rnd(2.2, 1.1); f.go('hunt'); } return; }
    f.wait -= dt; f.face(a, dt, 3.4); shamble(f, dt, d < 7 ? 1 : 0.45); if (d < 1.15 && f.wait <= 0 && E.horde.turnTo()) { f.aim = a; f.n = 0; f.go('bite'); if (Math.random() < 0.35) E.g.sfx('foe:undead_growl', 0.5, f.pos.x, f.pos.z); return; }
    const lurch = 0.76 + 0.76 * Math.max(0, Math.sin(f.t * 5.2)); E.walk(f, a + Math.sin(f.t * 0.7 + f.aimless) * (d > 3 ? 0.5 : 0.15), d < 0.85 ? 0 : f.speed * lurch, dt); if (Math.random() < dt * 0.025) E.g.sfx('foe:undead_growl', 0.35, f.pos.x, f.pos.z);
  },
  /** Sword and manners: a sweep, sometimes the way back, and a thrust for those who keep their distance. */
  undead_knight(f, E, dt, d, a) {
    const p = f.p, g = E.g, s = sway(f, 5.6, 0.5), m = Math.min(1, dt * 15), st = f.state; let X = -0.55 + s * 0.2, Y = 0, Z = 0, P = 0.15, lean = 0.06, twist = 0; f.face(st === 'hunt' || st === 'tired' ? a : f.aim, dt, st === 'tired' ? 1.5 : 5);
    if (st === 'wind') { f.vx *= 0.7; f.vz *= 0.7; const u = Math.min(1, f.st / 0.4); X = -1.45; Y = -1.5 * u * f.side; Z = 0; P = 0; twist = -0.8 * u * f.side; lean = -0.08; if (Math.random() < dt * 14) g.bits.spark?.(f.pos.x + rnd(0.7, -0.7), f.pos.y + rnd(1.7, 0.6), f.pos.z + rnd(0.7, -0.7), 0, 0.7, 0, '#9ffbe8', 0.35, 0.08); if (f.st > (f.n ? 0.5 : 0.72)) { f.go('cut'); f.n++; f.vx = Math.sin(f.aim) * 3.4; f.vz = Math.cos(f.aim) * 3.4; E.fx.slash(f.pos.x + Math.sin(f.aim) * 0.5, f.pos.y + 0.95, f.pos.z + Math.cos(f.aim) * 0.5, f.aim, 2.9, 0.8, 2.5, f.side, 0.28, ['#ffffff', '#9ffbe8', '#2f7f78'], 0.1); g.sfx('fx:blade_0', 0.8, f.pos.x, f.pos.z); E.cone(f, f.aim, 2.75, 1.1, f.dmg, 9); } }
    else if (st === 'cut') { f.vx *= Math.exp(-dt * 7); f.vz *= Math.exp(-dt * 7); X = -1.35; P = 0; Y = 1.3 * f.side; twist = 0.7 * f.side; lean = 0.2; if (f.st > 0.42) { if (f.n < 2 && d < 3.4) { f.aim = a; f.side *= -1; f.go('wind'); f.mk = E.fx.mark('cone', f.pos.x, f.pos.y, f.pos.z, a, 2.75, 1.1, 0.5); } else { f.n = 0; f.go('tired'); } } }
    else if (st === 'aim') { f.vx = f.vz = 0; const u = Math.min(1, f.st / 0.4); X = 0.5 * u - 0.5; P = 0; twist = -0.9 * u; lean = 0.16 * u; if (f.st > 0.85) { f.go('lash'); f.n = 0; E.fx.streak(f.pos.x, f.pos.y + 0.9, f.pos.z, f.aim, 0.2, 3.9, 0.8, 0.28, ['#ffffff', '#9ffbe8', '#2f7f78']); g.sfx('swing', 0.8, f.pos.x, f.pos.z); f.vx = Math.sin(f.aim) * 6.5; f.vz = Math.cos(f.aim) * 6.5; E.line(f.pos.x, f.pos.z, f.aim, 3.8, 1, f.dmg, 10, f.pos.y); } }
    else if (st === 'lash') { f.vx *= Math.exp(-dt * 9); f.vz *= Math.exp(-dt * 9); X = -1.5; P = 0; twist = 0.5; lean = 0.38; if (f.st > 0.5) f.go('tired'); }
    else if (st === 'tired') { f.vx = f.vz = 0; X = -0.5; P = 1.0; lean = 0.34 + Math.sin(f.t * 7) * 0.05; if (f.st > 1.15) { f.wait = rnd(1.5, 0.7); f.go('hunt'); } }
    else { f.wait -= dt; if (f.wait <= 0 && E.token(f)) { if (d < 2.4) { f.aim = a; f.n = 0; f.side = Math.random() < 0.5 ? 1 : -1; f.go('wind'); f.mk = E.fx.mark('cone', f.pos.x, f.pos.y, f.pos.z, a, 2.75, 1.1, 0.72); g.sfx('foe:undead_knight_growl', 0.6, f.pos.x, f.pos.z); return; } if (d > 2.7 && d < 4.1 && E.sees(f)) { f.aim = a; f.go('aim'); f.mk = E.fx.mark('line', f.pos.x, f.pos.y, f.pos.z, a, 4.6, 1, 0.85); g.sfx('foe:undead_knight_growl', 0.6, f.pos.x, f.pos.z); return; } } E.walk(f, d < 1.6 ? a + 1.5 * f.side : a, f.speed, dt); }
    p.r.rotation.x += (X - p.r.rotation.x) * m; p.r.rotation.y += (Y - p.r.rotation.y) * m; p.r.rotation.z += (Z - p.r.rotation.z) * m; p.w.rotation.x = P - p.r.rotation.x + (st === 'hunt' ? -0.9 : 0); p.l.rotation.x += ((st === 'wind' ? -0.7 : -0.15 - s * 0.5) - p.l.rotation.x) * m; p.b.rotation.x += (lean - p.b.rotation.x) * m; p.b.rotation.y += (twist - p.b.rotation.y) * m; p.h.rotation.y = -p.b.rotation.y * 0.9; p.h.rotation.z = Math.sin(f.t * 1.9) * 0.05; p.t.rotation.x = 0.1 + Math.abs(s) * 0.35 + Math.sin(f.t * 2.2) * 0.05 + (st === 'lash' ? 0.9 : 0);
  },
  /** Slow, and everything else that comes with the size. Both fists on the ground, one arm round the whole yard, or a headstone for whoever runs. */
  undead_giant(f, E, dt, d, a) {
    const p = f.p, g = E.g, s = sway(f, 2.5, 0.42), m = Math.min(1, dt * 7), st = f.state, x = f.pos.x, z = f.pos.z; let L = -0.1 - s, R = -0.1 + s, lz = 0.12, ly = 0, ry = 0, lean = 0.22, twist = s * 0.12, head = -0.1;
    if (st === 'wind') { f.vx = f.vz = 0; f.face(f.aim, dt, 3); const u = ease(Math.min(1, f.st / 0.8)); L = R = -2.9 * u; lz = 0.12 - 0.3 * u; lean = 0.2 - 0.5 * u; head = 0.2; if (f.st > 1.25) { f.go('slam'); const X = f.tx, Z = f.tz; g.shake(0.55); g.sfx('boss_slam', 1, X, Z); E.fx.ring(X, f.pos.y + 0.14, Z, 0.5, 3.7, 1.6, 0.5, ['#ffffff', '#9ffbe8', '#5b4750']); E.fx.ring(X, f.pos.y + 0.3, Z, 0.3, 2.3, 1, 0.34, ['#ffffff', '#c8b8a0', '#5b4750']); g.bits.burst(X, f.pos.y + 0.4, Z, DIRT, 34, 8); E.fx.v.debris(X, f.pos.y + 0.3, Z, 10, 6, ['#5b4750', '#757c76', '#a2a89c'], 0.3); E.fx.v.smoke(X, f.pos.y, Z, 6, 1.6, 0.8, 0.9, ['#a8a090', '#7a6c70', '#5b4750']); E.circle(X, Z, 2.9, f.dmg, 15, f.pos.y); } }
    else if (st === 'slam') { f.vx = f.vz = 0; L = R = -0.75; lean = 0.72; head = -0.4; if (f.st > 1.5) { f.wait = rnd(1.6, 0.8); f.go('hunt'); } }
    else if (st === 'aim') { f.vx = f.vz = 0; f.face(f.aim, dt, 3); const u = ease(Math.min(1, f.st / 0.7)); R = -1.25; ry = -1.35 * u; L = 0.3; twist = -0.85 * u; lean = 0.3; if (f.st > 1.05) { f.go('cut'); g.sfx('heavy', 1, x, z); g.shake(0.25); E.fx.slash(x, f.pos.y + 0.9, z, f.aim, 5, 1.2, 2.9, 1, 0.42, ['#ffffff', '#b9c9ae', '#5e745f'], 0.1); E.cone(f, f.aim, 4.6, 1.25, Math.max(1, f.dmg - 1), 16); } }
    else if (st === 'cut') { f.vx = f.vz = 0; R = -1.2; ry = 1.25; twist = 0.85; L = 0.4; lean = 0.42; if (f.st > 1) { f.wait = rnd(1.5, 0.8); f.go('hunt'); } }
    else if (st === 'cast') { f.vx = f.vz = 0; f.face(f.st < 1 ? a : f.aim, dt, 3); const u = f.st, up = ease(clamp((u - 0.35) / 0.55, 0, 1)); p.g.visible = u > 0.3 && u < 1.3; R = u < 1.3 ? 0.3 - 3.1 * up : -0.9; L = -0.6; lean = u < 0.35 ? 0.6 : u < 1.3 ? -0.14 : 0.5; twist = u < 1.3 ? -0.4 * up : 0.4; if (u > 0.3 && f.n < 1) { f.n = 1; g.sfx('break', 0.8, x, z); g.bits.burst(x - Math.cos(f.yaw) * 1.3, f.pos.y + 0.4, z + Math.sin(f.yaw) * 1.3, DIRT, 16, 4); }
      if (u > 1.0 && f.n < 2) { f.n = 2; f.aim = a; const h = g.hero, k = Math.min(5, h.speed) * 0.42; f.tx = h.pos.x + Math.sin(h.yaw) * k; f.tz = h.pos.z + Math.cos(h.yaw) * k; f.mk = E.fx.mark('circle', f.tx, g.world.floorAt(f.tx, h.pos.y + 1.5, f.tz), f.tz, 0, 1.9, 0, 1.25); } if (u > 1.3 && f.n < 3) { f.n = 3; f.mk = null; g.sfx('swing', 1, x, z); E.horde.hurl(f); } if (u > 1.9) { f.n = 0; f.wait = rnd(3, 1.8); f.go('hunt'); } }
    else { f.face(a, dt, 2); p.g.visible = false; f.wait -= dt; f.power -= dt; if (f.wait <= 0 && E.token(f)) { if (d < 4.1) { f.aim = a; f.n = 0; g.sfx('foe:undead_giant_growl', 1, x, z); if (Math.random() < 0.55 || d > 3.4) { f.tx = x + Math.sin(a) * 2.1; f.tz = z + Math.cos(a) * 2.1; f.go('wind'); f.mk = E.fx.mark('circle', f.tx, f.pos.y, f.tz, 0, 2.9, 0, 1.25); } else { f.go('aim'); f.mk = E.fx.mark('cone', x, f.pos.y, z, a, 4.6, 1.25, 1.05); } return; } if (d > 5.5 && d < 17 && f.power <= 0) { f.power = rnd(8, 5); f.n = 0; f.go('cast'); g.sfx('foe:undead_giant_growl', 0.9, x, z); return; } } E.walk(f, a, d < 2 ? 0 : f.speed, dt);
      if (Math.hypot(f.vx, f.vz) > 0.4 && Math.floor(f.t * 0.8) !== Math.floor((f.t - dt) * 0.8)) { g.sfx('step_stone', 1, x, z); g.shake(d < 12 ? 0.1 : 0.04); g.bits.burst(x, f.pos.y + 0.1, z, DIRT, 5, 2); } }
    p.l.rotation.x += (L - p.l.rotation.x) * m * (st === 'slam' ? 3 : 1); p.r.rotation.x += (R - p.r.rotation.x) * m * (st === 'slam' || st === 'cut' ? 3 : 1); p.r.rotation.y += (ry - p.r.rotation.y) * m * (st === 'cut' ? 3 : 1); p.l.rotation.y = ly; p.l.rotation.z = lz; p.r.rotation.z = -lz; p.b.rotation.x += (lean - p.b.rotation.x) * m * (st === 'slam' ? 3 : 1); p.b.rotation.y += (twist - p.b.rotation.y) * m * (st === 'cut' ? 2.5 : 1); p.b.rotation.z = s * 0.1; p.h.rotation.x += (head - p.b.rotation.x * 0.5 - p.h.rotation.x) * m; p.h.rotation.z = Math.sin(f.t * 1.1) * 0.08;
  },
};

/* ================= drawing a crowd ================= */
/** One body part of everybody at once. */
class Batch {
  readonly m: THREE.InstancedMesh; private n = 0;
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, private cap: N) { this.m = new THREE.InstancedMesh(geo, itemMat, cap); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.setColorAt(0, WHITE); this.m.instanceColor!.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.count = 0; this.m.visible = false; scene.add(this.m); }
  put(at: THREE.Matrix4, c: THREE.Color) { if (this.n >= this.cap) return; this.m.setMatrixAt(this.n, at); this.m.setColorAt(this.n++, c); }
  end() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor!.needsUpdate = true; } this.n = 0; }
}
const WHITE = new THREE.Color(1, 1, 1);
interface Flung { x: N; y: N; z: N; X: N; Y: N; Z: N; t: N; T: N; dmg: N; f: Foe }

/** how many small ones are up around the hero, and how many knights walk among them */ const MANY = 88, KNIGHTS = 4;
export class Horde {
  private parts = new Map<THREE.BufferGeometry, Batch>(); private next = 0; /** seconds spent in this land until the next giant; they are an event, not company */ private big = rnd(150, 70); private knight = 4; private here = false; /** how many this machine can take */ private room = 80; private lag = 0.016; private flung: Flung[] = []; private stone: Batch | null = null; private was = 0; private said = 0;
  constructor(private E: Enemies) {}
  private get g(): Game { return this.E.g; }
  /** the small ones, and how many of them are up */ count(id: EnemyId) { let n = 0; for (const f of this.E.foes) if (f.id === id && !f.dying && !f.fading) n++; return n; }
  /** Not all of them can bite at once; there is only so much of you. */
  turnTo() { let n = 0; for (const f of this.E.foes) if (f.state === 'bite' && !f.dying) n++; return n < 5 && this.g.hp > 0; }
  /** The body of a small one is taken off its bones: the bones stay, the Batches draw the rest. */
  strip(f: Foe) { for (const j of Object.values(f.p)) { const m = j.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh); if (m) { j.userData.geo = m.geometry; j.remove(m); } } f.aimless = Math.random() * TAU; f.speed *= rnd(1.14, 0.86); const k = rnd(1.1, 0.9); f.hue.setRGB(k * rnd(1.05, 0.95), k, k * rnd(1.06, 0.92)); f.lame = Math.random() < 0.2; }

  /** Out of the ground, hands first. quick: already standing, for those too far off to be seen arriving. */
  raise(id: DeadId, x: N, z: N, tier?: N, quick = false): Foe | null {
    const g = this.g, w = g.world, y = w.floorAt(x, H, z), X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); if (Math.abs(y - g.hero.pos.y) > 12 || y < 1 || w.isWater(X, Z) || w.get(X, Y, Z) || w.get(X, Y + 1, Z)) return null; const q = w.propAt(X, Z) as { type: string } | null; if (q && q.type !== 'spiderlily' && q.type !== 'tallgrass' && q.type !== 'drygrass' && q.type !== 'opengrave') return null;
    const f = this.E.make(id, x, y, z, false, 1, tier ?? undefined); f.born = 0.02; f.called = false; f.yaw = Math.atan2(g.hero.pos.x - x, g.hero.pos.z - z) + rnd(0.8, -0.8); if (quick) return f; f.up = 0; f.slowUp = id === 'undead' ? rnd(1.5, 1) : id === 'undead_knight' ? 1.5 : 3; g.bits.burst(x, y + 0.1, z, DIRT, id === 'undead' ? 7 : 18, id === 'undead' ? 2.6 : 5); if (id === 'undead_giant') { g.shake(0.4); g.sfx('boss_slam', 0.7, x, z); g.sfx('foe:undead_giant_growl', 1, x, z); } else if (Math.random() < 0.3) g.sfx('break', 0.25, x, z); return f;
  }
  /** still climbing? true while it is */
  climb(f: Foe, dt: N): boolean { if (f.up >= 1) return false; f.up = Math.min(1, f.up + dt / f.slowUp); f.vx = f.vz = 0; const p = f.p, u = f.up; if (f.id === 'undead') { p.l.rotation.x = -3 + Math.sin(f.t * 9) * 0.25 * (1 - u) + 1.7 * u * u; p.r.rotation.x = -3 - Math.sin(f.t * 9) * 0.25 * (1 - u) + 1.9 * u * u; p.b.rotation.x = 0.3 * (1 - u); } if (Math.random() < dt * (f.id === 'undead' ? 5 : 22)) this.g.bits.burst(f.pos.x + rnd(f.r, -f.r), f.pos.y + 0.1, f.pos.z + rnd(f.r, -f.r), DIRT, 2, f.id === 'undead_giant' ? 3.5 : 1.6); if (u >= 1) f.wait = rnd(0.9, 0.3); return true; }
  /** how deep it still stands in the earth */ sunk(f: Foe) { return f.up >= 1 ? 0 : (1 - ease(f.up)) * (f.id === 'undead_giant' ? 4.4 : f.h * 1.15); }

  /** Who is about in the land of the unburied. Returns true when this land is looked after here, so that nobody else walks in it. */
  direct(dt: N): boolean {
    const E = this.E, g = this.g, w = g.world, p = g.hero.pos, was = this.here; this.lag += (Math.min(dt, 0.08) - this.lag) * Math.min(1, dt * 1.5); this.here = g.underground < 0.5 && !g.dreaming && w.biome(Math.floor(p.x), Math.floor(p.z)) === 'grave'; if (!this.here) return false;
    this.room = clamp(this.room + (this.lag < 0.021 ? 3 : this.lag > 0.042 ? -5 : 0) * dt, 48, 90); if (E.boss || E.quiet || g.hp <= 0) return true;
    /* Day or night, beacon or none, healed world or not: always the same crowd. Nothing but the machine itself makes it smaller. */ const most = Math.round(Math.min(this.room, MANY)), n = this.count('undead');
    this.next -= dt; this.big -= dt; this.knight -= dt; if (this.next > 0) return true; const thin = n < most * 0.6; this.next = thin ? 0.12 : rnd(1, 0.5); if (!was) { this.next = 0.05; this.was = g.t; }
    if (n < most) { const a = g.hero.speed > 1 && Math.random() < 0.6 ? g.hero.yaw + rnd(1, -1) : rnd(TAU), r = thin ? rnd(28, 11) : rnd(25, 13), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (w.biome(Math.floor(x), Math.floor(z)) === 'grave' && !E.safe(x, p.y, z, false, false)) for (let i = 0, k = Math.min(most - n, 3 + Math.floor(Math.random() * 4)); i < k; i++) { const b = rnd(TAU), q = Math.sqrt(Math.random()) * 3.2; this.raise('undead', x + Math.sin(b) * q, z + Math.cos(b) * q, undefined, r > 21); } }
    const spot = (r0: N, r1: N): [N, N] | null => { for (let k = 0; k < 8; k++) { const a = rnd(TAU), r = rnd(r1, r0), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (w.biome(Math.floor(x), Math.floor(z)) === 'grave' && !E.safe(x, p.y, z, false, false)) return [x, z]; } return null; };
    if (this.knight <= 0) { this.knight = rnd(9, 4); if (this.count('undead_knight') < KNIGHTS) { const s = spot(11, 18); if (s) this.raise('undead_knight', s[0], s[1]); } }
    if (this.big <= 0 && g.t - this.was > 10) { this.big = 20; if (!this.count('undead_giant')) { const s = spot(13, 19); if (s && this.raise('undead_giant', s[0], s[1])) { this.big = rnd(390, 240); if (!this.said && !g.save.flags['l:giant']) { this.said = 1; g.save.flags['l:giant'] = 1; g.say('Lumi: That was not an earthquake. That was somebody getting up.', 5); } } } }
    return true;
  }
  /** One of the three has been put back. */
  fell(f: Foe) { const p = f.pos, g = this.g; if (f.id !== 'undead_giant') return; g.shake(0.6); g.sfx('boss_slam', 0.9, p.x, p.z); g.hitStop(0.1); this.E.fx.ring(p.x, p.y + 0.15, p.z, 0.5, 5, 1.6, 0.6, ['#ffffff', '#9ffbe8', '#5b4750']); this.E.fx.v.debris(p.x, p.y + 1.6, p.z, 22, 7, ['#5b4750', '#8c9a7c', '#a2a89c', '#d8243e'], 0.34); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rnd(0.5), x = p.x + Math.sin(a) * 1.9, z = p.z + Math.cos(a) * 1.9; this.E.after(0.35 + i * 0.16, () => { this.raise('undead', x, z, f.tier); }); } this.big = Math.max(this.big, 200); }

  /* ---------- headstones in the air ---------- */
  hurl(f: Foe) { const g = this.g, s = Math.sin(f.yaw), c = Math.cos(f.yaw), x = f.pos.x - c * 1.2 + s * 0.8, z = f.pos.z + s * 1.2 + c * 0.8; this.flung.push({ x, y: f.pos.y + 4.4, z, X: f.tx, Y: g.world.floorAt(f.tx, g.hero.pos.y + 1.5, f.tz), Z: f.tz, t: 0, T: 0.95, dmg: Math.max(1, f.dmg - 1.5), f }); }
  private fly(dt: number) {
    if (!this.flung.length) { this.stone?.end(); return; } const g = this.g, E = this.E; if (!this.stone) this.stone = new Batch(g.scene, boxGeo(STONE), 8);
    for (const q of this.flung) { q.t += dt; const k = Math.min(1, q.t / q.T); M.makeRotationFromEuler(R.set(q.t * 7, q.t * 2.4, 0)); M.setPosition(q.x + (q.X - q.x) * k, q.y + (q.Y + 0.5 - q.y) * k + Math.sin(k * Math.PI) * 2.6, q.z + (q.Z - q.z) * k); this.stone.put(M, WHITE);
      if (k >= 1) { E.fx.ring(q.X, q.Y + 0.14, q.Z, 0.3, 2.4, 1, 0.36, ['#ffffff', '#c8b8a0', '#5b4750']); E.fx.v.debris(q.X, q.Y + 0.4, q.Z, 12, 6, ['#a2a89c', '#757c76', '#bfc4b2'], 0.24); g.bits.burst(q.X, q.Y + 0.3, q.Z, DIRT, 18, 6); g.shake(0.3); g.sfx('boss_slam', 0.7, q.X, q.Z); E.circle(q.X, q.Z, 1.9, q.dmg, 11, q.Y); if (!q.f.dead && this.count('undead') < 90) this.raise('undead', q.X, q.Z, q.f.tier); } } // it lands with its owner
    this.stone.end(); this.flung = this.flung.filter(q => q.t < q.T);
  }
  /** Everybody's bones into the Batches, once a frame. */
  paint(dt: number) {
    this.fly(dt); for (const f of this.E.foes) { if (f.id !== 'undead' || !f.root.visible) continue; f.root.updateMatrixWorld(true); const c = f.flash > 0 || f.dying ? FLASH : f.frozen > 0 ? COLD.setRGB(0.5, 1.8, 3.2) : f.burn > 0 ? COLD.setRGB(1.9, 0.9, 0.5) : f.frost > 0 ? COLD.setRGB(0.8, 1, 1.35) : f.hue;
      for (const k of KEYS) { if (k === 'l' && f.lame) continue; const j = f.p[k], geo = j?.userData.geo as THREE.BufferGeometry | undefined; if (!geo) continue; let b = this.parts.get(geo); if (!b) this.parts.set(geo, b = new Batch(this.g.scene, geo, k === 'a' || k === 'c' || k === 'l' || k === 'r' ? 260 : 130)); b.put(j.matrixWorld, c); } }
    for (const b of this.parts.values()) b.end();
  }
}
const KEYS = ['b', 'h', 'l', 'r', 'a', 'c'] as const, FLASH = new THREE.Color(3.2, 3.2, 3.2), COLD = new THREE.Color(), M = new THREE.Matrix4(), R = new THREE.Euler();
