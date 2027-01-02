// Everything the hero swings: weapon and item models, combat effects (slashes, warning marks, numbers, shots) and HeroCombat.
import * as THREE from 'three';
import { SEA, WATER_Y, World } from './world';
import { ACTS, Act, Box, boxGeo, itemMat } from './actors';
import { PALS, Vfx, ramp, type Vx } from './vfx';
import { WeaponFx, styleOf, type Matter } from './weapon-fx';
import type { CoreId, Game, Hit, ItemId, Stack, Stats, WeaponClass } from './api';

/** What the stars do to a fight; mocks without g.stats fight like a hero without stars. */
const PLAIN: Stats = { dmg: 1, crit: 0, critDmg: 0, haste: 1, speed: 1, rollCost: 1, breath: 1, guard: 0, leech: 0, magnet: 1, luck: 1, gather: 1, glow: 0, power: 1, charge: 1, arrow: 1 };
export const statsOf = (g: Game): Stats => g.stats || PLAIN;

export { weaponClass, weaponTier } from './arms';
export { heldModel, itemMesh } from './weapon-models';
import { isExtreme, themeOf, weaponClass, weaponTier } from './arms';
import { ExtremeCombat } from './extreme';

/* ================= effects ================= */
const NOISE = 'float bay(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}';
/** A warning drawn on the ground. */
export interface Mark { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; d: number; x: number; y: number; z: number; done: boolean; /** seconds it stays, burnt out, after the blow began: for blows that travel */ stay?: number; cancel(): void }
export type ShotKind = 'arrow' | 'bolt' | 'bone' | 'orb' | 'web' | 'shard' | 'ball' | 'fire' | 'wave' | 'blade' | 'eye';
export interface Shot { kind: ShotKind; m: THREE.Mesh; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; age: number; dmg: number; r: number; good: boolean; pierce: boolean; skip: Set<object>; core: CoreId | null; real: boolean; dead: boolean; /** turns after the hero, radians a second */ home: number; /** the foe that threw it */ by: object | null; /** weapon that shot it: colours and trail */ from?: Stack; trail?: Vx; trailGen?: number }
const SHOT: Record<ShotKind, Box[]> = {
  arrow: [[-0.03, -0.03, -0.4, 0.06, 0.06, 0.75, '#c98a4e'], [-0.07, -0.05, 0.3, 0.14, 0.1, 0.16, '#f4f8ff'], [-0.1, -0.02, -0.44, 0.2, 0.05, 0.18, '#ff8a78']], bolt: [[-0.05, -0.05, -0.36, 0.1, 0.1, 0.7, '*#8fe3ff'], [-0.09, -0.09, 0.05, 0.18, 0.18, 0.22, '*#e6fbff']],
  bone: [[-0.03, -0.03, -0.4, 0.07, 0.07, 0.75, '#efe6d2'], [-0.08, -0.06, 0.28, 0.16, 0.12, 0.17, '*#ff6a5a'], [-0.1, -0.02, -0.42, 0.2, 0.05, 0.16, '#8a86a0']], orb: [[-0.13, -0.13, -0.13, 0.26, 0.26, 0.26, '*#a45cff'], [-0.18, -0.07, -0.07, 0.36, 0.14, 0.14, '*#7a35e0'], [-0.07, -0.18, -0.07, 0.14, 0.36, 0.14, '*#7a35e0'], [-0.07, -0.07, -0.19, 0.14, 0.14, 0.38, '*#d9b8ff']],
  web: [[-0.16, -0.03, -0.16, 0.32, 0.06, 0.32, '#f0f0fa'], [-0.03, -0.16, -0.16, 0.06, 0.32, 0.32, '#d2d4e6'], [-0.22, -0.02, -0.03, 0.44, 0.04, 0.06, '#ffffff'], [-0.03, -0.02, -0.22, 0.06, 0.04, 0.44, '#ffffff']], shard: [[-0.07, -0.07, -0.26, 0.14, 0.14, 0.4, '*#8fe3ff'], [-0.04, -0.04, 0.12, 0.08, 0.08, 0.18, '*#f0fdff'], [-0.12, -0.04, -0.2, 0.24, 0.08, 0.14, '*#5cc0f0']],
  eye: [[-0.15, -0.15, -0.15, 0.3, 0.3, 0.3, '*#2fc7a4'], [-0.2, -0.08, -0.08, 0.4, 0.16, 0.16, '*#7affd8'], [-0.08, -0.2, -0.08, 0.16, 0.4, 0.16, '*#7affd8'], [-0.08, -0.08, -0.21, 0.16, 0.16, 0.42, '*#f0fffa'], [-0.04, -0.05, 0.21, 0.08, 0.1, 0.02, '#12081a']],
  ball: [[-0.2, -0.2, -0.2, 0.4, 0.4, 0.4, '#23222e'], [-0.26, -0.13, -0.13, 0.52, 0.26, 0.26, '#2e2d3c'], [-0.13, -0.26, -0.13, 0.26, 0.52, 0.26, '#2e2d3c'], [-0.13, -0.13, -0.26, 0.26, 0.26, 0.52, '#2e2d3c'], [-0.08, 0.24, -0.08, 0.16, 0.1, 0.16, '*#4df0c8']], fire: [[-0.16, -0.16, -0.16, 0.32, 0.32, 0.32, '*#ff8a3c'], [-0.09, -0.09, -0.24, 0.18, 0.18, 0.5, '*#ffd45e'], [-0.22, -0.08, -0.08, 0.44, 0.16, 0.16, '*#e2483d']],
  wave: [[-0.62, -0.7, -0.25, 1.24, 0.5, 0.5, '*#1f8f88'], [-0.55, -0.25, -0.1, 1.1, 0.45, 0.42, '*#35c9b0'], [-0.6, 0.15, 0.08, 1.2, 0.22, 0.42, '*#8ffbe0'], [-0.45, 0.3, 0.3, 0.26, 0.16, 0.24, '*#eafff9'], [0.1, 0.32, 0.32, 0.34, 0.14, 0.2, '*#eafff9']], blade: [[-0.1, 0, -0.05, 0.2, 1.3, 0.1, '#2a282c'], [-0.16, 0, -0.03, 0.05, 1.15, 0.06, '*#ff4a1c'], [0.11, 0, -0.03, 0.05, 1.15, 0.06, '*#ff4a1c'], [-0.06, 1.3, -0.04, 0.12, 0.22, 0.08, '#5a3a2c'], [-0.02, 0.1, -0.06, 0.04, 1.1, 0.12, '#6e4434']],
};
/** Arrows wear the colours of their bow: point and feathers, or the whole of an arrow made of light. */
const dressed = (kind: ShotKind, P: readonly string[]): Box[] => kind === 'arrow' ? [[-0.03, -0.03, -0.4, 0.06, 0.06, 0.75, '#c98a4e'], [-0.07, -0.05, 0.3, 0.14, 0.1, 0.16, '*' + P[3]], [-0.1, -0.02, -0.44, 0.2, 0.05, 0.18, P[2]], [-0.025, -0.1, -0.44, 0.05, 0.2, 0.18, P[2]]] : [[-0.05, -0.05, -0.36, 0.1, 0.1, 0.7, '*' + P[2]], [-0.09, -0.09, 0.05, 0.18, 0.18, 0.22, '*' + P[3]], [-0.04, -0.04, 0.27, 0.08, 0.08, 0.16, '*' + P[4]]];
const GLYPH: Record<string, string[]> = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '011', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'], '!': ['010', '010', '010', '000', '010'], B: ['110', '101', '110', '101', '110'], C: ['111', '100', '100', '100', '111'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'], G: ['111', '100', '101', '101', '111'], K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'], O: ['111', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'], R: ['110', '101', '110', '101', '101'], T: ['111', '010', '010', '010', '010'], N: ['110', '101', '101', '101', '101'], U: ['101', '101', '101', '101', '111'], S: ['111', '100', '111', '001', '111'], A: ['111', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'], '.': ['000', '000', '000', '000', '010'], '+': ['000', '010', '111', '010', '000'], H: ['101', '101', '111', '101', '101'], M: ['10001', '11011', '10101', '10001', '10001'], V: ['101', '101', '101', '101', '010'], W: ['10001', '10001', '10101', '11011', '10001'], X: ['101', '101', '010', '101', '101'], Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'] };
interface Word { m: THREE.Mesh; t: number; d: number; vy: number; vx: number; big: number }

/** Slash arcs, streaks, shock rings, ground marks, damage numbers and flying things. HeroCombat and Enemies each keep one. */
export class Fx {
  readonly v: Vfx; private marks: Mark[] = []; private words: Word[] = []; private wordGeo = new Map<string, THREE.BufferGeometry>(); private wordMat = new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }); shots: Shot[] = []; private spare = new Map<ShotKind, THREE.Mesh[]>(); private shotGeo = new Map<string, THREE.BufferGeometry>();
  private markMats: THREE.ShaderMaterial[] = [];
  constructor(private scene: THREE.Scene, private world: World, private camera: () => THREE.Camera | undefined) { this.v = new Vfx(scene, world); }
  /** A crescent sweeping over `span` radians. dir 1 = from the right hand to the left. */
  slash(x: number, y: number, z: number, yaw: number, span: number, r0: number, r1: number, dir: number, secs: number, cols: string[], tilt = 0): Vx { const w = r1 - r0; return this.v.arc(x, y, z, yaw, span, Math.max(0.25, r0 - w * 0.12), r1 + w * 0.12, dir, secs * 1.35, ramp(cols), tilt, Math.min(0.6, w * 0.28)); }
  streak(x: number, y: number, z: number, yaw: number, from: number, len: number, width: number, secs: number, cols: string[]): Vx { return this.v.lance(x, y, z, yaw, from, len, width * 1.25, secs * 1.3, ramp(cols)); }
  /** A standing ring that runs outwards; thick is about its height. */
  ring(x: number, y: number, z: number, r0: number, r1: number, thick: number, secs: number, cols: string[]): Vx { return this.v.wave(x, y - 0.05, z, r0, r1, Math.min(1.6, thick * 0.75), secs * 1.1, ramp(cols)); }
  /** Ground warning that follows the terrain. circle: a = radius. ring: a = outer, b = inner. line: a = length, b = width. cone: a = radius, b = half angle. Fills up over `secs`. */
  mark(shape: 'circle' | 'ring' | 'line' | 'cone', x: number, y: number, z: number, yaw: number, a: number, b: number, secs: number, color = '#ff4a32'): Mark {
    const w = this.world, pos: number[] = [], idx: number[] = [], sx = Math.sin(yaw), sz = Math.cos(yaw), line = shape === 'line', cx = line ? x + (sx * a) / 2 : x, cz = line ? z + (sz * a) / 2 : z, R = line ? a / 2 + b / 2 : a;
    for (let j = Math.floor(cz - R); j <= Math.floor(cz + R); j++) for (let i = Math.floor(cx - R); i <= Math.floor(cx + R); i++) {
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz; const D = Math.hypot(dx, dz); if (D > R + 0.75 || (shape === 'ring' && D < b - 0.75)) continue; if (line && Math.abs(dx * sz - dz * sx) > b / 2 + 0.75) continue;
      let f = w.floorAt(i + 0.5, y + 2.4, j + 0.5); if (f < SEA && w.isWater(i, j)) f = WATER_Y; if (Math.abs(f - y) > 4) continue; const n = pos.length / 3, Y = f + 0.05; pos.push(i, Y, j + 1, i + 1, Y, j + 1, i + 1, Y, j, i, Y, j); idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const mat = this.markMats.pop() || new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Vector2() }, uD: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector3() }, uP: { value: 0 }, uK: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec2 uC,uD;uniform vec3 uS,uK;uniform float uP;varying vec3 vW;${NOISE}
        void main(){vec2 p=(floor(vW.xz*12.)+.5)/12.-uC;float al=dot(p,uD),ac=dot(p,vec2(uD.y,-uD.x)),l=length(p),e,f;
        if(uS.x<.5){e=uS.y-l;f=l/uS.y;}else if(uS.x<1.5){e=min(uS.y-l,l-uS.z);f=(l-uS.z)/(uS.y-uS.z);}else if(uS.x<2.5){e=min(min(al,uS.y-al),uS.z*.5-abs(ac));f=al/uS.y;}
        else{float g=acos(clamp(al/max(l,.001),-1.,1.));e=min(uS.y-l,(uS.z-g)*l);f=l/uS.y;}
        if(e<0.)discard;float hot=step(f,uP),b=bay(gl_FragCoord.xy);vec3 c=uK;float a;
        if(e<.14){a=1.;c=mix(uK,vec3(1.,.95,.7),.1+.4*uP*uP);}else a=hot>.5?.66:.26;
        if(uP>1.5){a=e<.14?.8:.2;c=uK;}else if(uP>=1.){a=e<.14?1.:.34;c=vec3(1.7,1.5,1.1);}else if(hot>.5&&f>uP-.1){a=.9;c=mix(uK,vec3(1.,.9,.6),.6);}
        if(a<b)discard;gl_FragColor=vec4(c*1.15,1.);}` });
    const u = mat.uniforms; u.uC.value.set(x, z); u.uD.value.set(sx, sz); u.uS.value.set({ circle: 0, ring: 1, line: 2, cone: 3 }[shape], a, b); u.uP.value = 0; u.uK.value.set(color);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; this.scene.add(m);
    const q: Mark = { m, t: 0, d: Math.max(0.05, secs), x, y, z, done: false, cancel() { this.t = 99; } }; this.marks.push(q); return q;
  }
  private static labels = new Map<string, THREE.BufferGeometry>();
  private letters(text: string, color: string): THREE.BufferGeometry {
      const s = 0.075, back: Box[] = [], front: Box[] = [], wide = (ch: string) => (GLYPH[ch]?.[0].length ?? 3) + 1, w = [...text].reduce((q, ch) => q + wide(ch), -1); let at = 0;
      [...text].forEach(ch => { const n = at; at += wide(ch); (GLYPH[ch] || []).forEach((r, j) => [...r].forEach((q, i) => { if (q === '1') { const X = (n + i - w / 2) * s, Y = (4 - j) * s; back.push([X - s * 0.8, Y - s * 0.8, 0, s * 2.6, s * 2.6, 0.001, '#1b1a2b']); front.push([X, Y, 0.002, s * 1.02, s * 1.02, 0.001, color]); } })); });
    return boxGeo([...back, ...front]);
  }
  /** A pixel name to hang over somebody's head. Geometry is shared for good; the caller adds and removes the mesh. */
  label(text: string, color: string): THREE.Mesh { const key = text + color; let g = Fx.labels.get(key); if (!g) Fx.labels.set(key, g = this.letters(text, color)); const m = new THREE.Mesh(g, this.wordMat); m.renderOrder = 20; m.frustumCulled = false; return m; }
  /** Little pixel text that pops up and floats: damage, BLOCK, PERFECT! */
  word(text: string, x: number, y: number, z: number, color = '#fff6e0', big = 1) {
    const key = text + color; let g = this.wordGeo.get(key);
    if (!g) {
      g = this.letters(text, color); this.wordGeo.set(key, g); if (this.wordGeo.size > 160) { const k = this.wordGeo.keys().next().value!; this.wordGeo.get(k)!.dispose(); this.wordGeo.delete(k); }
    }
    let q = this.words.find(o => !o.m.visible); if (!q) { if (this.words.length < 18) { q = { m: new THREE.Mesh(g, this.wordMat), t: 0, d: 1, vy: 0, vx: 0, big: 1 }; q.m.renderOrder = 20; q.m.frustumCulled = false; this.scene.add(q.m); this.words.push(q); } else q = this.words.reduce((a, b) => (a.t > b.t ? a : b)); }
    q.m.geometry = g; q.m.visible = true; q.m.position.set(x, y, z); q.t = 0; q.d = big > 1.2 ? 0.95 : 0.7; q.vy = 3.4; q.vx = (Math.random() - 0.5) * 1.6; q.big = big;
  }
  shoot(kind: ShotKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, dmg: number, good: boolean, o: Partial<Shot> = {}): Shot {
    const P = o.from && (kind === 'arrow' || kind === 'bolt') ? styleOf(o.from).P : null, key = P ? kind + P[2] : kind; let g = this.shotGeo.get(key); if (!g) this.shotGeo.set(key, g = boxGeo(P ? dressed(kind, P) : SHOT[kind]));
    const m = this.spare.get(kind)?.pop() || new THREE.Mesh(g, itemMat); m.geometry = g; m.visible = true; m.scale.setScalar(1); this.scene.add(m); m.position.set(x, y, z);
    const s: Shot = { kind, m, x, y, z, vx, vy, vz, g: 0, life, age: 0, dmg, r: 0.3, good, pierce: false, skip: new Set(), core: null, real: false, dead: false, home: 0, by: null, ...o }; this.aimShot(s); this.shots.push(s); return s;
  }
  private aimShot(s: Shot) { if (s.kind === 'web' || s.kind === 'orb' || s.kind === 'ball' || s.kind === 'fire') s.m.rotation.set(s.age * 9, s.age * 7, 0); else if (s.kind !== 'blade') s.m.rotation.set(s.kind === 'wave' ? 0 : -Math.atan2(s.vy, Math.hypot(s.vx, s.vz)), Math.atan2(s.vx, s.vz), 0, 'YXZ'); }
  /** step returns true when the shot has done its job. Walls stop shots by themselves (onWall is told). */
  moveShots(dt: number, step: (s: Shot) => boolean, onWall?: (s: Shot) => void) {
    let gone = false;
    for (const s of this.shots) {
      s.age += dt; s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.m.position.set(s.x, s.y, s.z); this.aimShot(s);
      if (s.life <= 0) s.dead = true; else if (step(s)) s.dead = true; else if (s.kind !== 'wave' && s.kind !== 'blade' && this.world.get(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z))) { s.dead = true; onWall?.(s); }
      if (s.dead) { gone = true; if (s.trail && s.trail.gen === s.trailGen) s.trail.end(); this.scene.remove(s.m); let l = this.spare.get(s.kind); if (!l) this.spare.set(s.kind, l = []); l.push(s.m); }
    }
    if (gone) this.shots = this.shots.filter(s => !s.dead);
  }
  update(dt: number) {
    this.v.update(dt);
    let gone = false;
    for (const q of this.marks) { q.t += dt; q.m.material.uniforms.uP.value = q.t > q.d + 0.1 ? 2 : Math.min(1, q.t / q.d); if (q.t > q.d + (q.stay ?? 0.1)) { q.done = gone = true; this.scene.remove(q.m); q.m.geometry.dispose(); this.markMats.push(q.m.material); } }
    if (gone) this.marks = this.marks.filter(q => !q.done);
    const cam = this.camera();
    for (const q of this.words) { if (!q.m.visible) continue; q.t += dt; if (q.t >= q.d) { q.m.visible = false; continue; } q.vy -= 9 * dt; q.m.position.y += Math.max(0.15, q.vy) * dt; q.m.position.x += q.vx * dt; if (cam) q.m.quaternion.copy(cam.quaternion); const k = q.t < 0.09 ? 0.5 + q.t * 10 : Math.max(1, 1.4 - (q.t - 0.09) * 4), e = Math.min(1, (q.d - q.t) * 7); q.m.scale.setScalar(k * e * q.big); }
  }
  clearShots() { for (const s of this.shots) s.life = 0; }
  clearMarks() { for (const m of this.marks) m.cancel(); this.v.clear(); }
}

/* ================= the hero's side of a fight ================= */
/** Hit plus things only our own Enemies understands; other implementations can ignore them. */
export interface HitX extends Hit { /** already hit by this blow */ skip?: Set<object>; /** double damage from behind */ back?: boolean; crit?: boolean; heavy?: boolean; /** half width of a line attack */ wide?: number; shot?: boolean; /** colours of the weapon, for the flash where it bites */ pal?: readonly string[] }
export interface Step { act: Act; /** how the body does it; the picture of the blow follows act */ pose?: Act; dur: number; /** seconds from the start of this blow to the start of the next: what is left after dur is the pause */ beat?: number; mul: number; reach: number; arc: number; kb: number; push?: number; wide?: number; stun?: number; heavy?: boolean }
/* Every weapon has its own rhythm. dagger: a flurry; sword: steady; spear: measured; axe: one heavy blow a second. The four Extreme weapons keep their own time (extreme-*.ts). */
const STEPS: Record<WeaponClass, Step[]> = {
  sword: [{ act: 'slash0', pose: 'swA', dur: 0.5, beat: 0.72, mul: 2.1, reach: 2.1, arc: 0.05, kb: 5, push: 3 }, { act: 'slash1', pose: 'swB', dur: 0.48, beat: 0.72, mul: 2.1, reach: 2.1, arc: 0.05, kb: 5, push: 3 }, { act: 'spin', pose: 'swC', dur: 0.66, beat: 1.15, mul: 3.3, reach: 2.4, arc: -1, kb: 10, push: 4, heavy: true }],
  dagger: [{ act: 'stab0', pose: 'dgA', dur: 0.28, beat: 0.4, mul: 1.8, reach: 1.75, arc: 0.5, kb: 2, push: 5 }, { act: 'stab1', pose: 'dgB', dur: 0.27, beat: 0.4, mul: 1.8, reach: 1.75, arc: 0.4, kb: 2, push: 5 }, { act: 'stab0', pose: 'dgC', dur: 0.27, beat: 0.4, mul: 1.8, reach: 1.75, arc: 0.5, kb: 2, push: 5 }, { act: 'stab1', pose: 'dgD', dur: 0.36, beat: 0.7, mul: 2.8, reach: 1.9, arc: 0.2, kb: 5, push: 7 }],
  axe: [{ act: 'chop', pose: 'axA', dur: 0.74, beat: 1.1, mul: 2.3, reach: 2.05, arc: 0.45, kb: 9, push: 2, stun: 0.25, heavy: true }, { act: 'chop', pose: 'axB', dur: 0.72, beat: 1.1, mul: 2.3, reach: 2.05, arc: 0.45, kb: 9, push: 2, stun: 0.25, heavy: true }, { act: 'chop', pose: 'axC', dur: 0.86, beat: 1.45, mul: 3.45, reach: 2.2, arc: 0.3, kb: 13, push: 3, stun: 0.5, heavy: true }],
  spear: [{ act: 'thrust', pose: 'spA', dur: 0.54, beat: 0.8, mul: 2, reach: 3.4, arc: 0.985, wide: 0.4, kb: 6, push: 2 }, { act: 'thrust', pose: 'spB', dur: 0.52, beat: 0.8, mul: 2, reach: 3.4, arc: 0.985, wide: 0.4, kb: 6, push: 2 }, { act: 'sweep', pose: 'spC', dur: 0.66, beat: 1.15, mul: 2.8, reach: 2.9, arc: -0.1, kb: 11, push: 1, heavy: true }],
  bow: [{ act: 'shoot', pose: 'bwA', dur: 0.34, beat: 0.5, mul: 1.38, reach: 0, arc: 1, kb: 5 }],
  pick: [{ act: 'pick', pose: 'pkA', dur: 0.52, beat: 0.78, mul: 1.95, reach: 1.75, arc: 0.5, kb: 5, stun: 0.15 }, { act: 'pick', pose: 'pkB', dur: 0.52, beat: 0.78, mul: 1.95, reach: 1.75, arc: 0.5, kb: 5, stun: 0.15 }],
  hoe: [{ act: 'pick', pose: 'hoe', dur: 0.6, beat: 0.95, mul: 1.7, reach: 1.85, arc: 0.5, kb: 4 }],
  sickle: [{ act: 'slash0', pose: 'scythe', dur: 0.74, beat: 1.15, mul: 1.45, reach: 2.4, arc: -0.05, kb: 4 }],
};
/** An axe on a tree and a pick on rock: work, as quick as it always was. Everything else keeps the pace of a weapon, so a sword does not race just because there is grass in front of it. */ const WORK: Partial<Record<WeaponClass, number>> = { axe: 0.56, pick: 0.4 };
const CHARGED: Record<WeaponClass, Step> = {
  sword: { act: 'spin2', pose: 'swX', dur: 0.78, beat: 1.5, mul: 1.6, reach: 2.8, arc: -1, kb: 9, push: 6, heavy: true }, dagger: { act: 'stab0', pose: 'dgX', dur: 0.36, beat: 0.9, mul: 3.9, reach: 4.6, arc: 0.99, wide: 0.8, kb: 3, push: 26, heavy: true }, axe: { act: 'slam', pose: 'axX', dur: 0.84, beat: 1.6, mul: 3.3, reach: 3.4, arc: -1, kb: 12, push: 3, stun: 1.2, heavy: true },
  spear: { act: 'thrust', pose: 'spX', dur: 0.55, beat: 1.3, mul: 4.1, reach: 5.4, arc: 0.99, wide: 0.65, kb: 14, push: 15, heavy: true }, bow: { act: 'shoot', pose: 'bwX', dur: 0.42, beat: 0.7, mul: 3.1, reach: 0, arc: 1, kb: 10 }, pick: { act: 'slam', pose: 'pkX', dur: 0.72, beat: 1.25, mul: 3.5, reach: 2.4, arc: -1, kb: 9, push: 2, stun: 0.9, heavy: true },
  hoe: { act: 'slam', pose: 'pkX', dur: 0.72, beat: 1.25, mul: 2.6, reach: 2.2, arc: -1, kb: 7, heavy: true }, sickle: { act: 'spin', pose: 'scythe', dur: 0.8, beat: 1.4, mul: 2.6, reach: 2.7, arc: -1, kb: 7, heavy: true },
};
const BASE: Record<WeaponClass, number> = { sword: 1, dagger: 0.6, axe: 1.4, spear: 0.95, bow: 1.1, pick: 0.6, hoe: 0.5, sickle: 0.6 };
/** how quick a weapon is, in a word, for the bag */
/** what an Extreme weapon is the best of the four at */
export function bestOf(id: string): string | null { return ({ heatstrike: 'One big foe, face to face', skyreach: 'Holding a crowd still', ashura: 'Being surrounded', dawnpiercer: 'Anything far away' } as Record<string, string>)[id] ?? null; }
export function paceOf(id: string): string | null { const c = weaponClass(id); return !c ? null : id === 'ashura' || c === 'dagger' ? 'Very fast' : id === 'dawnpiercer' ? 'Fast' : id === 'heatstrike' ? 'Steady' : c === 'axe' || c === 'sickle' || c === 'hoe' ? 'Slow' : 'Steady'; }
export class HeroCombat {
  /** true while a blow, a roll or a shot is under way. Drawing a bow or charging leaves the hero free to aim. */ busy = false; /** x walking speed while a blow is wound up; game.ts multiplies it in */ slowMul = 1; private blade: Stack | null = null; // what was in the hand when the swing began
  readonly fx: Fx; private down = false; private queued = false; private step: Step | null = null; private landed = true; private ticks = 0; private charged = false; private combo = 0; private idle = 9; private hold = 0; /** the pause after a blow: seconds until the next may begin, and how long it was */ private wait = 0; private waited = 1; /** how long ago the button asked for a blow */ private asked = 0; private fire = false; private ready = false;
  private dx = 0; private dz = 0; private riposte = 0; private cool = 0; /** Shadowbane: seconds left in which the next blow comes out of the dark */ private veil = 0; /** Widow's cutlass: blows that struck */ private tally = 0; private fell = false; private worked = false; private inLand = false;
  readonly art: WeaponFx;
  readonly extreme: ExtremeCombat;
  constructor(private g: Game) {
    this.fx = new Fx(g.scene, g.world, () => g.view?.camera); this.art = new WeaponFx(g, this.fx.v); this.extreme = new ExtremeCombat(g, this.fx, () => this.damage());
    g.hero.onDodge = () => { if (this.riposte > 1.4) return; this.riposte = 1.8; g.hitStop(0.35); g.sfx('fx:perfect'); g.stamina = Math.min(1, g.stamina + 0.35); const p = g.hero.pos; g.bits.sparkle?.(p.x, p.y + 0.8, p.z, ['#8fe3ff', '#ffffff', '#ffce5c'], 26, 5); this.fx.v.wave(p.x, p.y, p.z, 0.4, 3.4, 1.1, 0.5, PALS.frost); this.fx.v.star(p.x, p.y + 0.9, p.z, 1.7, 0.35, PALS.light, 8); this.fx.word('PERFECT!', p.x, p.y + 2, p.z, '#8fe3ff', 1.1); };
  }
  private get cls(): WeaponClass | null { const s = this.g.held(); return s ? weaponClass(s.id) : null; }
  private near(r: number) { const p = this.g.hero.pos; return this.g.enemies?.nearest(p.x, p.z, r) || null; }

  press() { if (isExtreme(this.g.held()?.id)) { this.extreme.press(); return; } this.down = true; this.queued = true; this.asked = 0; if (this.cls === 'bow' && this.g.hero.charge > 0) return; /* a shot is on its way already: this one is for the next */ this.hold = 0; if (this.cls === 'bow') this.fire = false; }
  /** 1 right after a blow, 0 when the next may come */ get rest() { return this.wait > 0 ? Math.min(1, this.wait / this.waited) : 0; }
  private pause(secs: number) { this.wait = this.waited = secs / statsOf(this.g).haste; }
  release() { this.extreme.release(); this.down = false; if (this.cls === 'bow' && this.g.hero.charge > 0) this.fire = true; }

  /** a dash was used and the energy has not filled up again since. Energy burnt by sprinting alone leaves one dash while a third is left. */ spent = false;
  dash(dirX: number, dirZ: number): boolean {
    const g = this.g, h = g.hero, l = Math.hypot(dirX, dirZ); if (h.rolling > 0 || this.cool > 0 || h.swimming || l < 0.01) return false;
    if (this.spent ? g.stamina < 0.999 : g.stamina < 0.35) { g.sfx('deny', 0.5); return false; }
    this.spent = true; g.stamina = 0; /* one dash, then wait: cheaper rolls come back sooner (game.ts) */ this.dx = dirX / l; this.dz = dirZ / l; h.yaw = Math.atan2(this.dx, this.dz); h.roll(0.3); this.veil = 3; this.step = null; this.landed = true; this.fire = false; this.hold = 0; this.cool = 0.42; this.wait = Math.min(this.wait, 0.12); /* a dodge shakes the weight off */ g.sfx('dash');
    g.bits.burst(h.pos.x, h.pos.y + 0.1, h.pos.z, ['#e8dfc6', '#c9bfa4'], 7, 2); this.fx.v.lance(h.pos.x, h.pos.y + 0.45, h.pos.z, h.yaw, -0.3, 3.2, 0.7, 0.3, PALS.steel); this.fx.v.smoke(h.pos.x, h.pos.y, h.pos.z, 3, 0.35, 0.34, 0.45, ['#6f6250', '#8d7d66', '#b5a486', '#d3c4a4', '#eee3c8'], 0.6); return true;
  }

  /** Colours and habits of what is in the hand; null for bare hands, food and blocks. */
  private get style() { const s = this.g.held(); return s && weaponClass(s.id) ? styleOf(s) : null; }
  /** A tree, a rock or a block took a blow: game.ts and build.ts say where (its middle, at the height of the bite), what it is made of and whether it broke. cols: its own colours. */
  work(x: number, y: number, z: number, m: Matter, broke = false, cols?: readonly string[]) { this.worked = true; const S = this.style; this.art.work(S && !isExtreme(S.id) ? S : null, x, y, z, m, broke, cols, !this.inLand); }
  private damage() { const s = this.g.held(); if (!s) return 1; const d = this.g.def?.(s.id)?.dmg, k = statsOf(this.g); return (d || 2.7 * 1.45 ** (weaponTier(s.id) - 2) * BASE[weaponClass(s.id) || 'sword']) * k.dmg * (weaponClass(s.id) === 'bow' ? k.arrow : 1); }

  /** Turn towards a foe that is roughly in front, so thumbs do not need to be precise. */
  private assist(r: number) { const h = this.g.hero, own = h.steer !== null; if (own) h.yaw = h.steer!; const e = this.g.enemies?.aimAt(h.pos.x, h.pos.z, r); if (!e) return; const a = Math.atan2(e.x - h.pos.x, e.z - h.pos.z), d = Math.abs(Math.atan2(Math.sin(a - h.yaw), Math.cos(a - h.yaw))); if (d < (own ? 0.35 : 0.95) || (!own && Math.hypot(e.x - h.pos.x, e.z - h.pos.z) < 1.6)) h.yaw = a; }

  private begin(cls: WeaponClass | null, charged = false) {
    const g = this.g, h = g.hero, s = this.blade = g.held(); if (this.idle > 0.75) this.worked = false; this.queued = false; h.charge = 0; this.ready = false; this.hold = 0; this.ticks = 0; this.fell = false;
    if (!cls) { const food = s && g.def(s.id)?.kind === 'food'; this.step = { act: food ? 'eat' : 'poke', pose: food ? 'nibble' : 'jab', dur: food ? 0.85 : 0.28, mul: 0, reach: 0, arc: 0, kb: 0 }; h.play(this.step.pose!, this.step.dur); this.landed = false; this.charged = false; return; }
    const list = STEPS[cls]; if (this.idle > 0.95) this.combo = 0; const st = charged ? CHARGED[cls] : list[this.combo % list.length]; this.combo = charged ? 0 : (this.combo + 1) % list.length;
    this.assist(st.reach + 1.6); this.step = st; this.charged = charged; this.landed = false; const job = this.toil(cls, st, charged), quick = job && (cls === 'axe' ? /^fell/.test(job) : job !== 'scythe') && !this.near(8) ? WORK[cls] : undefined, secs = quick ?? st.dur; this.pause(quick ? quick * 0.72 : st.beat ?? st.dur); h.play(job ?? st.pose ?? st.act, secs / statsOf(g).haste); g.sfx(cls === 'sword' || cls === 'sickle' ? (st.heavy ? 'fx:blade_2' : st.act === 'slash1' ? 'fx:blade_1' : 'fx:blade_0') : cls === 'spear' ? (st.act === 'sweep' ? 'fx:blade_2' : 'fx:spear') : cls === 'axe' ? 'fx:axe' : cls === 'dagger' ? 'fx:dagger' : st.heavy ? 'heavy' : 'swing', cls === 'dagger' ? 0.5 : 0.8);
    if (st.push && (charged || this.near(5))) { const e = this.near(1.3), k = e && cls !== 'dagger' ? 0.2 : 1; h.push.x += Math.sin(h.yaw) * st.push * k; h.push.z += Math.cos(h.yaw) * st.push * k; }
  }

  /** With nobody to fight, the same tool works: trees are felled from the side, rock is broken from above, grass is mown. */
  private toil(cls: WeaponClass, st: Step, charged: boolean): Act | null {
    if (charged || this.near(st.reach + 1.8)) return null; const k = this.task?.(); if (!k) return null; this.turn = (this.turn + 1) % 2;
    return k === 'tree' ? (this.turn ? 'fell1' : 'fell0') : k === 'soft' ? (cls === 'dagger' || cls === 'spear' ? null : 'scythe') : cls === 'sword' || cls === 'dagger' || cls === 'spear' || cls === 'sickle' ? null : k === 'low' ? 'mineLow' : k === 'high' ? 'mineHigh' : this.turn ? 'mine1' : 'mine0';
  }
  /** what the tool would work on right now; set by game.ts */ task: (() => 'tree' | 'rock' | 'soft' | 'low' | 'high' | null) | null = null; private turn = 0;

  /** The moment a blow connects. */
  private land() {
    const g = this.g, h = g.hero, st = this.step!, p = h.pos, sx = Math.sin(h.yaw), sz = Math.cos(h.yaw), s = g.held(), cls = this.cls, S = this.style, y = h.visY + 0.75;
    if (s?.id !== this.blade?.id || s?.core !== this.blade?.core) return; // changed hands in mid-swing
    if (!cls || !st.mul || !s || !S) { if (st.act === 'poke' && g.enemies.strike({ x: p.x, y: p.y, z: p.z, dirX: sx, dirZ: sz, reach: 1.35, arc: 0.45, dmg: 1.2 * statsOf(g).dmg, kb: 4 })) { g.hitStop(0.03); g.shake(0.06); } else g.useOnWorld(); return; }
    const first = this.ticks === 1, fin = st.act === 'spin' || st.act === 'spin2', id = s.id;
    let ox = p.x, oz = p.z;
    if (st.act === 'slam') { ox += sx * 0.9; oz += sz * 0.9; g.shake(0.34); g.sfx('fx:hammer_hit', 0.8); }
    const rip = this.riposte > 0, dark = id === 'shadowbane' && this.veil > 0, near = dark ? this.near(st.reach + 1.5) : null; let dmg = this.damage() * st.mul * (rip || dark ? 1.6 : 1); /* a perfect dodge and the dark do not add up */ if (st.act === 'spin2') dmg *= 0.8;
    const hit: HitX = { x: ox, y: p.y, z: oz, dirX: sx, dirZ: sz, reach: st.reach, arc: st.arc, dmg, kb: st.kb, core: s.core || null, stun: st.stun, wide: st.wide, back: cls === 'dagger', crit: rip || (this.charged && cls === 'dagger'), heavy: st.heavy, pal: S.P };
    const n = g.enemies.strike(hit); if (rip && n) this.riposte = 0; this.worked = false;
    if (n) { g.hitStop(st.act === 'spin2' ? 0.035 : this.charged || st.act === 'slam' ? 0.1 : st.heavy ? 0.075 : cls === 'dagger' ? 0.03 : 0.05); g.shake(st.heavy ? 0.2 : 0.09); } else if (first) { this.inLand = true; g.useOnWorld(); this.inLand = false; }
    this.art.blow(S, st, p.x, y, p.z, h.yaw, this.charged, this.ticks, this.worked);
    // the two legends
    if (dark && n) { this.veil = 0; this.art.ambush(S, near ? near.x : ox + sx * 1.3, y, near ? near.z : oz + sz * 1.3, h.yaw); g.sfx('soul', 0.6); g.sfx('fx:crit', 0.5); g.hitStop(0.12); g.shake(0.24); }
    if (id === 'shadowbane' && first) { const yaw = h.yaw, again: HitX = { ...hit, dmg: Math.max(1, dmg * 0.25), kb: 3, core: null, stun: 0 }; this.art.after(0.24, () => { this.art.echo(S, ox, y, oz, yaw, st.reach, fin); g.sfx('soul', 0.25); g.enemies.strike(again); }); }
    if (id === 'widow_cutlass' && n && ++this.tally % 5 === 0) this.captain(S);
    if (id === 'widow_cutlass' && fin && first) this.wave(sx, sz, dmg);
  }
  /** Widow's cutlass: a rolling wall of ghost water. */
  private wave(sx: number, sz: number, dmg: number) {
    const p = this.g.hero.pos, skip = new Set<object>(), P = themeOf('widow_cutlass').fx; this.g.sfx('splash', 0.8);
    for (let i = -1; i <= 1; i++) { const s = this.fx.shoot('wave', p.x + sx * 0.8 + sz * i * 1.15, p.y + 0.7, p.z + sz * 0.8 - sx * i * 1.15, sx * 9, 0, sz * 9, 0.85, Math.max(1, dmg * 0.7), true, { r: 0.85, pierce: true, skip }); s.m.visible = false; if (!i) this.art.surf(s, P, Math.atan2(sx, sz)); } // one crest is drawn for all three
  }
  /** Widow's cutlass: every fifth blow that strikes, the Captain steps out beside the hero and slashes too, half as hard. */
  private captain(S: NonNullable<HeroCombat['style']>) {
    const g = this.g, h = g.hero, yaw = h.yaw, sx = Math.sin(yaw), sz = Math.cos(yaw), x = h.pos.x - sz * 1.15, z = h.pos.z + sx * 1.15, y = h.pos.y, dmg = Math.max(1, this.damage() * 0.5); g.sfx('soul', 0.45); g.sfx('splash', 0.5);
    this.art.captain(S, x, y, z, yaw, () => { g.sfx('fx:blade_1', 0.6); if (g.enemies.strike({ x, y, z, dirX: sx, dirZ: sz, reach: 2.4, arc: 0, dmg, kb: 4, core: null, pal: S.P } as HitX)) g.shake(0.08); });
  }
  private loose(power: number, perfect: boolean) {
    const g = this.g, h = g.hero, s = g.held(), S = this.style; if (!s || !S) return; const st = perfect ? CHARGED.bow : STEPS.bow[0], y = h.visY + 0.95; let yaw = h.yaw, vy = 0; h.charge = 0; this.fire = false; this.ready = false; this.hold = 0; this.queued = false;
    const e = g.enemies.aimAt(h.pos.x, h.pos.z, 15), sp = 13 + power * 9; if (e) { const a = Math.atan2(e.x - h.pos.x, e.z - h.pos.z), d = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (Math.abs(d) < 0.38) { yaw = h.yaw = a; const D = Math.hypot(e.x - h.pos.x, e.z - h.pos.z); vy = ((e.y + 0.5 - y) / Math.max(1, D)) * sp; } }
    const real = g.count('arrow') > 0 && g.take('arrow', 1), sx = Math.sin(yaw), sz = Math.cos(yaw), dmg = this.damage() * (0.3 + power) * st.mul * (real ? 1 : 0.5) * (this.riposte > 0 ? 1.6 : 1);
    const shot = this.fx.shoot(real ? 'arrow' : 'bolt', h.pos.x + sx * 0.6, y, h.pos.z + sz * 0.6, sx * sp, vy, sz * sp, 1.3, dmg, true, { pierce: perfect, core: s.core || null, real, r: perfect ? 0.45 : 0.3, from: { ...s } }); this.art.tail(S, shot); this.art.loose(S, shot.x, y, shot.z, yaw, power, perfect);
    this.step = st; this.landed = true; this.pause(st.beat ?? st.dur); h.play(perfect ? 'bwX' : 'bwA', st.dur / statsOf(g).haste); g.sfx('bow', 0.6 + power * 0.4); if (perfect) g.shake(0.08); h.push.x -= sx * power * 3; h.push.z -= sz * power * 3;
  }

  update(dt: number) {
    const g = this.g, h = g.hero, cls = this.cls; this.riposte = Math.max(0, this.riposte - dt); this.cool = Math.max(0, this.cool - dt); this.slowMul = 1; this.wait = Math.max(0, this.wait - dt); if (this.queued && !this.down && (this.asked += dt) > 0.45) this.queued = false; /* an old tap is forgotten */ this.veil = Math.max(0, this.veil - dt); this.art.update(dt);
    const xs = g.held()?.id, xid = isExtreme(xs) ? xs : null; if (!xid || h.rolling > 0 || h.swimming) this.extreme.cancel(); this.extreme.update(dt, h.rolling > 0 || h.swimming ? null : xid);
    if (h.rolling > 0) { const k = h.rolling > 0.06 ? 10.5 : 5; h.push.x = this.dx * k; h.push.z = this.dz * k; if (Math.random() < dt * 30) g.bits.burst(h.pos.x, h.pos.y + 0.05, h.pos.z, ['#e8dfc6', '#c9bfa4'], 1, 1); }
    else if (xid) { this.step = null; this.landed = true; this.queued = false; this.hold = 0; this.idle = 9; this.slowMul = this.extreme.slowMul; }
    else {
      const st = this.step, u = h.swing;
      if (st && !this.landed) {
        const at = ACTS[h.doing].hit; if (!this.fell && (st.act === 'chop' || st.act === 'slam' || (st.act === 'pick' && cls === 'pick')) && u >= at - 0.13) { this.fell = true; const S = this.style; if (S && st.mul) this.art.fall(S, st, h.pos.x, h.visY + 0.75, h.pos.z, h.yaw, this.charged, this.worked); }
        if (st.act === 'spin2') { if (u >= at + this.ticks * 0.17) { this.ticks++; this.land(); if (this.ticks >= 4) this.landed = true; } } else if (u >= at) { this.ticks = 1; this.landed = true; this.land(); }
        if (u >= 1) this.landed = true;
      }
      const free = !st || (this.landed && u >= (st.act === 'eat' || st.act === 'spin2' ? 1 : 0.72)); this.idle = u < 1 && st ? 0 : this.idle + dt;
      if (st && u >= 1) this.step = null;
      if (h.swimming) { this.queued = false; h.charge = 0; }
      else if (free && cls === 'bow') this.bow(dt);
      else if (free) {
        const list = cls ? STEPS[cls] : null, tool = cls === 'axe' || cls === 'pick' || cls === 'hoe' || cls === 'sickle', can = !!cls && !!list && this.combo === list.length - 1 && this.idle < 0.95 && (cls === 'pick' ? !!this.near(4) : !tool || !!this.near(7));
        if (h.charge > 0 && cls) { // winding up the finisher
          this.idle = 0; this.hold += dt * statsOf(g).haste; h.charge = Math.min(1, this.hold / 0.5); this.art.gather(this.style!, dt, h.charge, this.ready);
          if (h.charge >= 1 && !this.ready) { this.ready = true; g.sfx('fx:ready'); this.flare(); }
          if ((!this.down || this.hold > 1.15) && this.wait <= 0) this.begin(cls, this.ready); else this.drag(0.5);
        } else if (this.queued) { if (this.wait <= 0) this.begin(cls); }
        else if (this.down) { if (can && (u >= 1 || !st)) { h.charge = 0.01; this.hold = 0; this.ready = false; } else if (!can && this.wait <= 0) this.begin(cls); }
      }
    }
    if (h.charge <= 0 || cls !== 'bow') this.art.slack();
    this.busy = h.rolling > 0 || (xid ? this.extreme.busy : false) || (h.swing < 0.78 && !!this.step);
    { const S = this.style; if (S && !h.swimming && h.root.visible) this.art.rest(S, dt, h.swing < 1, S.id === 'shadowbane' && this.veil > 0 && h.rolling <= 0); }
    this.fx.moveShots(dt, s => this.fly(s, dt), s => { if (s.kind === 'wave') return; g.sfx('arrow', 0.4, s.x, s.z); if (s.from) this.art.struck(styleOf(s.from), s, false); else g.bits.burst(s.x, s.y, s.z, s.kind === 'bolt' ? ['#8fe3ff', '#e6fbff'] : ['#c98a4e', '#f4f8ff'], 5, 2); if (s.real && Math.random() < 0.6) g.drop(s.x - s.vx * 0.03, s.y + 0.2, s.z - s.vz * 0.03, 'arrow', 1); });
    this.fx.update(dt);
  }
  /** Walking is slower while something is held ready. */
  private drag(k: number) { this.slowMul = 1 - k; }
  private flare() { const S = this.style; if (S) this.art.flare(S); }
  private bow(dt: number) {
    const g = this.g, h = g.hero; if (this.wait > 0 && h.charge <= 0) return; if (this.queued && h.charge <= 0) { this.queued = false; h.charge = 0.02; this.hold = 0; this.ready = false; this.fire = !this.down; }
    if (h.charge <= 0) { if (this.down && !this.queued && this.idle > 0.1) { h.charge = 0.02; this.hold = 0; this.ready = false; this.fire = false; } return; }
    this.idle = 0; this.hold += dt * statsOf(g).haste; h.charge = Math.min(1, 0.02 + this.hold / 0.55); this.drag(0.45); const S = this.style; if (S) this.art.draw(S, dt, h.charge, this.ready);
    if (this.hold > 1 && !this.ready) { this.ready = true; g.sfx('fx:ready'); this.flare(); }
    if (this.hold > 1.7 && this.near(12)) this.fire = true; // a thumb that never lifts still shoots
    if (this.fire && this.hold > 0.34) this.loose(h.charge, this.ready);
  }
  private fly(s: Shot, dt: number): boolean {
    const g = this.g, l = Math.hypot(s.vx, s.vz) || 1;
    if (s.kind === 'wave') { const y = g.world.floorAt(s.x, s.y + 0.8, s.z); if (s.trail && s.trail.gen === s.trailGen) s.trail.m.position.y = y + 0.5; if (Math.random() < dt * 24) g.bits.spark?.(s.x, y + 0.9, s.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, themeOf('widow_cutlass').fx[3], 0.4, 0.09, 8); }
    else if (s.from) this.art.flight(styleOf(s.from), s, dt); else if (Math.random() < dt * 36) g.bits.spark?.(s.x, s.y, s.z, 0, 0, 0, s.kind === 'bolt' ? '#8fe3ff' : '#fff1d0', s.pierce ? 0.4 : 0.2, s.pierce ? 0.12 : 0.06);
    const hit: HitX = { x: s.x, y: s.y - 0.7, z: s.z, dirX: s.vx / l, dirZ: s.vz / l, reach: s.r, arc: -1, dmg: s.dmg, kb: s.pierce ? 8 : 5, core: s.core, skip: s.skip, shot: true, heavy: s.pierce, pal: s.from ? styleOf(s.from).P : undefined }, n = g.enemies.strike(hit) || ((g as unknown as { fauna?: { hitCircle(x: number, z: number, r: number, dmg: number, y: number, fx: number, fz: number): number } }).fauna?.hitCircle(s.x, s.z, s.r + 0.1, s.dmg, s.y - 0.7, s.x - s.vx, s.z - s.vz) ?? 0);
    if (n && s.kind !== 'wave') { if (s.from) this.art.struck(styleOf(s.from), s, true); g.sfx('arrow', 0.7, s.x, s.z); g.hitStop(s.pierce ? 0.05 : 0.025); } return n > 0 && !s.pierce;
  }
}
