// The hero, Lumi, block-shaped particles and the shared base (Unit) of everything that can be fought.
import { SLOTS4, nothingOn } from './armor';
import * as THREE from 'three';
import { Builder } from './mesh';
import { SEA, SOLID_PROP, World } from './world';
import { heldModel, weaponClass } from './weapons';
import { isExtreme } from './arms';
import { DEFAULT_LOOK, buildFigure } from './figure';
import { GLIDER, LIGHT, MOVES, P, WINDUP, carry, sample, splitLimb, type Clip, type Move } from './motion';
import type { Worn, Hit, Look, Stack, WeaponClass } from './api';

const c = (h: string) => new THREE.Color(h);
export const actorMat = new THREE.MeshLambertMaterial({ vertexColors: true });
// drawn only where something at least ~1.75 units nearer (more than any weapon reaches) hides the hero, so they never get lost behind a cliff
/** how close the camera is: 1 = far enough for the silhouette behind walls, 0 = in your face */ let near = 1; export const setNear = (dist: number) => { near = Math.min(1, dist / 7); };
const pull = { value: 1.75 }, ghostMat = new THREE.MeshBasicMaterial({ color: '#8fdcff', depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true });
// moved towards the camera in the shader: polygonOffset means something else on every graphics chip (139 = depth range of the camera)
ghostMat.onBeforeCompile = s => { s.uniforms.uPull = pull; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPull;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 gp=mvPosition;gp.z+=uPull;gp=projectionMatrix*gp;gl_Position.z=gp.z/gp.w*gl_Position.w;}'); };
const flashMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

/* ---------- box models ---------- */
/** x, y, z (minimum corner), w, h, d, colour. A colour that starts with '*' glows in the dark (needs a BodyMat). */
export type Box = [number, number, number, number, number, number, string];
export function boxGeo(boxes: Box[], scale = 1): THREE.BufferGeometry {
  const b = new Builder();
  for (const [x, y, z, w, h, d, k] of boxes) { const glow = k[0] === '*'; b.box(x * scale, y * scale, z * scale, w * scale, h * scale, d * scale, c(glow ? k.slice(1) : k), 63, glow ? () => 1 : undefined); }
  return b.geometry();
}
export type BodyMat = THREE.MeshLambertMaterial & { u: { uFade: { value: number }; uFlash: { value: number }; uTint: { value: THREE.Vector4 } } };
/** Lambert plus glowing boxes, white hit flash, a colour wash (frozen, burning) and a dithered fade. One program, cheap to clone. */
export function bodyMat(): BodyMat {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }) as BodyMat;
  m.u = { uFade: { value: 1 }, uFlash: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=sway;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uFade,uFlash;uniform vec4 uTint;varying float vGlow;
      float bay(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(uFade<bay(gl_FragCoord.xy))discard;')
      .replace('#include <opaque_fragment>', 'outgoingLight=max(outgoingLight,diffuseColor.rgb*vec3(.27,.29,.36));outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.5,vGlow);outgoingLight=mix(outgoingLight,uTint.rgb*(.35+dot(outgoingLight,vec3(.6))),uTint.a);outgoingLight=mix(outgoingLight,vec3(1.8),uFlash);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'solace-body';
  return m;
}
/** Shared by weapons, loot and shots: never faded or flashed. */
export const itemMat = bodyMat();
export function part(boxes: Box[], mat: THREE.Material = actorMat): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo(boxes), mat); m.castShadow = true; m.receiveShadow = true; return m;
}

/* ---------- hero poses ---------- */
export type Tool = 'sword' | 'axe' | 'pick' | 'block';
export type Act = 'slash0' | 'slash1' | 'spin' | 'spin2' | 'stab0' | 'stab1' | 'chop' | 'slam' | 'thrust' | 'sweep' | 'shoot' | 'pick' | 'poke' | 'eat'
  | Move /* the Extreme weapons */ | 'hsSlam' | 'hsQuake' | 'hsMolten' | 'skThrust' | 'skWhirl' | 'skCrush' | 'skWinter' | 'asSweep' | 'asSpin' | 'asStorm' | 'asClash' | 'asFan' | 'asSpread' | 'asYank' | 'asCutR' | 'asCutL' | 'asHush' | 'asOnce' | 'dpSky';
// rows: time, arm R x y z, tool pitch, twist, lean, arm L x z, hop, whole turns. Row by row: wind-up, blow, overshoot, settle.
export const ACTS: Record<Act, Clip> = {
  ...MOVES,
  slash0: { hit: 0.25, k: [[0, -0.7, -0.6, 0, 0.8, -0.2, 0, 0, 0.1, 0, 0], [0.2, -1.35, -1.9, 0, 0.9, -0.7, -0.06, 0.4, 0.3, 0, 0], [0.42, -1.5, 1.0, 0, 1.45, 0.6, 0.16, 0.6, 0.6, 0, 0], [0.62, -1.45, 1.35, 0, 1.6, 0.75, 0.12, 0.7, 0.5, 0, 0], [1, -0.7, 0.8, 0, 0.9, 0.3, 0, 0.1, 0.15, 0, 0]] },
  slash1: { hit: 0.23, k: [[0, -1.0, 1.0, 0, 1, 0.4, 0, 0, 0.2, 0, 0], [0.18, -1.7, 1.6, 0, 0.9, 0.75, -0.06, 0.4, 0.3, 0, 0], [0.4, -1.4, -1.0, 0, 1.45, -0.6, 0.16, -0.4, 0.7, 0, 0], [0.6, -1.3, -1.5, 0, 1.6, -0.75, 0.1, -0.5, 0.5, 0, 0], [1, -0.7, -0.6, 0, 0.8, -0.2, 0, 0, 0.1, 0, 0]] },
  spin: { hit: 0.36, k: [[0, -1.1, -1.2, 0, 1, -0.4, 0.1, 0, 0.2, 0, 0], [0.2, -1.2, -2.0, 0, 1.1, -0.8, 0.22, 0.4, 0.4, -0.1, -0.06], [0.6, -1.55, -0.9, 0, 1.55, -0.2, 0, 0.3, 1.5, 0.3, 0.9], [0.74, -1.5, 0.2, 0, 1.55, 0.3, 0.2, 0.4, 1.1, -0.1, 1.06], [1, -0.8, 0.3, 0, 0.9, 0.1, 0, 0, 0.2, 0, 1]] },
  spin2: { hit: 0.2, k: [[0, -1.2, -2.0, 0, 1.1, -0.8, 0.25, 0.4, 0.4, -0.14, 0], [0.12, -1.55, -1.2, 0, 1.55, -0.4, 0, 0.3, 1.5, 0.25, 0.3], [0.7, -1.55, -0.6, 0, 1.55, 0, 0, 0.3, 1.6, 0.3, 2.7], [0.82, -1.5, 0.6, 0, 1.6, 0.4, 0.25, 0.4, 1.2, -0.12, 3.05], [1, -0.8, 0.3, 0, 0.9, 0.1, 0, 0, 0.2, 0, 3]] },
  stab0: { hit: 0.32, k: [[0, -0.5, -0.4, 0, 1, -0.3, 0, 0, 0.1, 0, 0], [0.2, 0.5, -0.5, 0, 1.9, -0.6, 0.05, -0.5, 0.3, -0.05, 0], [0.42, -1.6, -0.6, 0, 1.6, 0.7, 0.28, 0.7, 0.4, 0, 0], [0.7, -1.5, -0.45, 0, 1.55, 0.55, 0.2, 0.6, 0.3, 0, 0], [1, -0.6, 0, 0, 0.9, 0, 0, 0, 0.1, 0, 0]] },
  stab1: { hit: 0.32, k: [[0, -1, 0.8, 0, 1, 0.3, 0, 0, 0.1, 0, 0], [0.2, -1.7, 1.5, 0, 1.5, 0.6, 0, 0.4, 0.3, -0.05, 0], [0.44, -1.3, -0.9, 0, 1.5, -0.5, 0.22, -0.6, 0.6, 0, 0], [0.7, -1.2, -1.2, 0, 1.5, -0.6, 0.1, -0.5, 0.4, 0, 0], [1, -0.6, -0.3, 0, 0.9, 0, 0, 0, 0.1, 0, 0]] },
  chop: { hit: 0.5, k: [[0, -1.2, 0, 0, 0.6, 0, 0, -1, 0, 0, 0], [0.34, -3.0, 0.15, 0, 0.5, -0.25, -0.24, -2.8, -0.25, 0.08, 0], [0.52, -0.75, -0.1, 0, 1.3, 0.25, 0.42, -0.9, -0.3, -0.1, 0], [0.66, -0.9, -0.05, 0, 1.25, 0.2, 0.34, -0.95, -0.3, -0.06, 0], [1, -0.6, 0, 0, 0.8, 0, 0, -0.3, 0.1, 0, 0]] },
  slam: { hit: 0.52, k: [[0, -2.9, 0.1, 0, 0.4, -0.1, -0.3, -2.8, -0.2, -0.1, 0], [0.3, -3.2, 0.1, 0, 0.3, 0, -0.3, -3.1, -0.2, 0.95, 0], [0.5, -0.6, 0.3, 0, 1.4, 0, 0.6, -0.7, -0.3, -0.2, 0], [0.75, -0.65, 0.3, 0, 1.35, 0, 0.5, -0.7, -0.3, -0.18, 0], [1, -0.5, 0, 0, 0.8, 0, 0, 0, 0.1, 0, 0]] },
  thrust: { hit: 0.36, k: [[0, -0.8, -0.2, 0, 1.2, -0.4, 0, -1, 0, 0, 0], [0.26, -0.5, 0.8, 0, 1.95, -0.9, -0.06, -1.4, -0.2, -0.05, 0], [0.42, -1.55, -0.85, 0, 1.52, 0.9, 0.32, -0.5, 0.2, 0, 0], [0.68, -1.5, -0.75, 0, 1.5, 0.8, 0.26, -0.4, 0.2, 0, 0], [1, -0.8, 0, 0, 1.2, 0, 0, -0.4, 0.1, 0, 0]] },
  sweep: { hit: 0.3, k: [[0, -1, 1.0, 0, 1.3, 0.4, 0, -1, 0, 0, 0], [0.24, -1.5, 1.8, 0, 1.4, 0.9, -0.05, -1.3, 0, -0.06, 0], [0.52, -1.45, -1.3, 0, 1.5, -0.8, 0.15, -1.1, 0.5, 0.05, 0], [0.7, -1.4, -1.6, 0, 1.5, -0.9, 0.1, -1, 0.5, 0, 0], [1, -0.8, 0, 0, 1.2, 0, 0, -0.4, 0.1, 0, 0]] },
  shoot: { hit: 0.05, k: [[0, -1.5, 0.6, 0, 0, -0.5, 0, -0.9, 0.3, 0, 0], [0.18, -1.75, 0.2, 0, 0.3, -0.2, -0.14, 0.7, 0.9, 0, 0], [0.5, -1.45, 0.2, 0, 0, -0.1, 0.02, 0.4, 0.5, 0, 0], [1, -0.7, 0, 0, 0, 0, 0, 0, 0.1, 0, 0]] },
  pick: { hit: 0.46, k: [[0, -1.2, 0, 0, 0.5, 0, 0, -0.6, 0, 0, 0], [0.3, -2.8, 0.1, 0, 0.35, -0.2, -0.2, -2.0, -0.2, 0.05, 0], [0.48, -0.85, -0.05, 0, 1.25, 0.2, 0.34, -0.9, -0.2, -0.07, 0], [0.62, -1.25, -0.05, 0, 1.05, 0.15, 0.22, -0.9, -0.2, -0.03, 0], [1, -0.6, 0, 0, 0.6, 0, 0, -0.2, 0.1, 0, 0]] },
  poke: { hit: 0.4, k: [[0, -0.5, 0, 0, 0.3, 0, 0, 0, 0.1, 0, 0], [0.22, -0.4, -0.3, 0, 0.3, -0.25, 0, 0, 0.1, 0, 0], [0.45, -1.4, -0.15, 0, 0.3, 0.3, 0.16, 0.3, 0.2, 0, 0], [1, -0.4, 0, 0, 0, 0, 0, 0, 0.1, 0, 0]] },
  eat: { hit: 0.72, k: [[0, -0.8, 0.2, 0, 0, 0, 0, 0, 0.1, 0, 0], [0.2, -2.0, 0.75, 0, -0.4, 0.1, -0.05, 0, 0.1, 0, 0], [0.35, -2.15, 0.8, 0, -0.4, 0.1, 0.08, 0, 0.1, 0, 0], [0.5, -2.0, 0.75, 0, -0.4, 0.1, -0.03, 0, 0.1, 0, 0], [0.65, -2.15, 0.8, 0, -0.4, 0.1, 0.08, 0, 0.1, 0, 0], [0.8, -2.0, 0.7, 0, -0.4, 0, -0.08, -0.3, 0.4, 0.05, 0], [1, -0.4, 0, 0, 0, 0, 0, 0, 0.1, 0, 0]] },
  // Heatstrike: everything the hero has goes into it. The molten one is a leap
  hsSlam: { hit: 0.52, k: [[0, -0.9, 0.7, 0, 0.9, 0.35, 0, -0.9, 0, 0, 0], [0.18, -1.9, 1.1, 0, 0.4, 0.6, -0.12, -1.9, -0.3, -0.14, 0], [0.4, -3.25, 0.15, 0, 0.15, 0, -0.36, -3.1, -0.3, 0.45, 0], [0.52, -0.55, -0.05, 0, 1.35, 0.1, 0.62, -0.65, -0.3, -0.2, 0], [0.74, -0.6, -0.05, 0, 1.3, 0.1, 0.52, -0.7, -0.3, -0.15, 0], [1, -0.7, 0.2, 0, 0.9, 0.1, 0.05, -0.5, 0, 0, 0]] },
  hsQuake: { hit: 0.55, k: [[0, -1.2, 1.2, 0, 1.4, 0.4, 0.1, -1.1, 0.2, -0.1, 0], [0.3, -1.6, 0.6, 0, 1.5, 0.2, 0.05, -1.4, 0.4, 0.1, 0.7], [0.44, -3.25, 0.1, 0, 0.15, 0, -0.4, -3.1, -0.3, 0.8, 1], [0.55, -0.5, -0.05, 0, 1.4, 0, 0.7, -0.6, -0.3, -0.24, 1], [0.8, -0.55, -0.05, 0, 1.35, 0, 0.6, -0.65, -0.3, -0.2, 1], [1, -0.8, 0, 0, 0.9, 0, 0.05, -0.5, 0, 0, 1]] },
  hsMolten: { hit: 0.6, k: [[0, -0.9, 0.5, 0, 1.2, 0.3, 0.2, -0.9, 0, -0.1, 0], [0.24, -0.4, 0.9, 0, 1.7, 0.5, 0.5, -0.4, 0.2, -0.34, 0], [0.38, -3.0, 0.1, 0, 0.3, 0, -0.3, -2.9, -0.3, 1.7, 0], [0.5, -3.3, 0.1, 0, 0.05, 0, -0.5, -3.2, -0.3, 2.3, 0], [0.6, -0.5, 0, 0, 1.4, 0, 0.8, -0.6, -0.3, -0.35, 0], [0.86, -0.5, 0, 0, 1.4, 0, 0.7, -0.6, -0.3, -0.3, 0], [1, -0.8, 0, 0, 0.9, 0, 0.05, -0.5, 0, 0, 0]] },
  // Skyreach is drawn apart from the hand: these only say what the arms do
  skThrust: { hit: 0.3, k: [[0, -1, 0.6, 0, 1.5, -0.4, 0, -1.2, -0.2, 0, 0], [0.26, -0.6, 0.9, 0, 1.6, -0.9, -0.12, -1.5, -0.3, -0.12, 0], [0.38, -1.6, -0.6, 0, 1.6, 0.7, 0.36, -1.5, -0.35, -0.05, 0], [0.7, -1.55, -0.6, 0, 1.55, 0.6, 0.3, -1.45, -0.35, -0.05, 0], [1, -1, 0, 0, 1.4, 0, 0, -1, 0, 0, 0]] },
  skWhirl: { hit: 0.14, k: [[0, -1.4, 0.6, 0, 1.5, -0.4, 0.05, -1.3, 0.3, -0.1, 0], [0.12, -1.55, 0.3, 0, 1.55, -0.3, 0.1, -1.3, 0.8, 0.1, 0], [0.86, -1.55, -0.3, 0, 1.55, 0.2, 0.05, -1.3, 1.3, 0.3, 2], [1, -1, 0, 0, 1.4, 0, 0, -1, 0, 0, 2]] },
  skCrush: { hit: 0.66, k: [[0, -1.4, 0, 0, 1, 0, 0.1, -1.4, -0.2, -0.16, 0], [0.18, -2.9, 0.1, 0, 0.2, 0, -0.2, -2.9, -0.25, 0.1, 0], [0.52, -3.2, 0.1, 0, 0, 0, -0.3, -3.15, -0.25, 0.3, 0], [0.66, -0.9, 0, 0, 1.2, 0, 0.6, -0.9, -0.3, -0.2, 0], [0.86, -0.95, 0, 0, 1.2, 0, 0.5, -0.95, -0.3, -0.16, 0], [1, -1, 0, 0, 1.4, 0, 0, -1, 0, 0, 0]] },
  // both arms up, the staff turning over the head and growing; then everything comes down at once
  skWinter: { hit: 0.84, k: [[0, -1, 0, 0, 1.2, 0, 0.1, -1, 0, -0.12, 0], [0.12, -2.95, 0.15, 0, 0.3, 0, -0.18, -2.95, -0.25, 0.08, 0], [0.2, -2.8, 0.2, 0, 1.5, 0, -0.08, -2.8, -0.25, 0.1, 0.05], [0.78, -2.8, 0.2, 0, 1.5, 0, -0.06, -2.8, -0.25, 0.14, 2], [0.84, -3.1, 0.1, 0, 0.6, 0, -0.3, -3.1, -0.2, 0.5, 2], [0.88, -0.6, 0, 0, 1.4, 0, 0.62, -0.7, -0.3, -0.24, 2], [0.95, -0.65, 0, 0, 1.4, 0, 0.5, -0.75, -0.3, -0.2, 2], [1, -1, 0, 0, 1.4, 0, 0, -1, 0, 0, 2]] },
  // Ashura: both arms at once, always. From behind, one turn, two turns, and the clap that throws them open again
  // a long breath with both fists closed on nothing much, and one short pull
  asSweep: { hit: 0.6, k: [[0, -1.1, -1.5, 0, 1.3, 0, 0.05, -1.1, 1.5, 0, 0], [0.24, -0.9, -2.2, 0, 1.4, 0, -0.24, -0.9, 2.2, 0.06, 0], [0.66, -1.5, 0.2, 0, 1.5, 0, 0.36, -1.5, -0.2, -0.12, 0], [0.84, -1.5, 0.4, 0, 1.5, 0, 0.3, -1.5, -0.4, -0.08, 0], [1, -1.4, 0, 0, 1.4, 0, 0.1, -1.4, 0, 0, 0]] },
  asSpin: { hit: 0.3, k: [[0, -1.4, 0.2, 0, 1.4, -0.3, 0.1, -1.4, -0.2, -0.08, 0], [0.16, -1.45, -1.2, 0, 1.5, 0, 0.05, -1.45, 1.2, -0.05, 0.1], [0.8, -1.5, -1.5, 0, 1.5, 0, 0, -1.5, 1.5, 0.1, 0.94], [1, -1.45, -1.4, 0, 1.5, 0, 0.05, -1.45, 1.4, 0, 1]] },
  asStorm: { hit: 0.3, k: [[0, -1.5, -1.5, 0, 1.5, 0, 0.1, -1.5, 1.5, -0.2, 0], [0.14, -1.5, -1.6, 0, 1.5, 0, 0.16, -1.5, 1.6, -0.16, 0.2], [0.5, -1.55, -1.6, 0, 1.5, 0, -0.05, -1.55, 1.6, 0.42, 0.95], [0.86, -1.5, -1.6, 0, 1.5, 0, 0.1, -1.5, 1.6, 0, 1.85], [1, -1.45, -1.5, 0, 1.5, 0, 0.1, -1.45, 1.5, -0.1, 2]] },
  asClash: { hit: 0.39, k: [[0, -1.4, -1.5, 0, 1.4, 0, 0, -1.4, 1.5, -0.05, 0], [0.14, -0.8, -2.25, 0, 1.4, 0, -0.34, -0.8, 2.25, 0.08, 0], [0.39, -1.55, 0.45, 0, 1.5, 0, 0.5, -1.55, -0.45, -0.18, 0], [0.45, -1.55, 0.5, 0, 1.5, 0, 0.46, -1.55, -0.5, -0.18, 0], [0.58, -1.5, -1.5, 0, 1.5, 0, -0.3, -1.5, 1.5, 0.1, 0], [0.78, -0.5, -2.3, 0, 1.4, 0, -0.4, -0.5, 2.3, 0, 0], [0.9, -0.55, -2.2, 0, 1.4, 0, -0.3, -0.55, 2.2, 0, 0], [1, -0.9, -1.9, 0, 1.4, 0, -0.05, -0.9, 1.9, 0, 0]] },
  // All Six: folded in and then the chest opens; arms out; the pull; cut upon cut; (asHush: silence); one turn
  asFan: { hit: 0.9, k: [[0, -0.9, 0.3, 0, 1, 0, 0.1, -0.9, -0.3, 0, 0], [0.2, -1.3, 1.0, 0, 1, 0, 0.5, -1.3, -1.0, -0.22, 0], [0.5, -0.5, -1.0, 0, 1, 0, -0.24, -0.5, 1.0, 0.06, 0], [0.86, -0.45, -1.1, 0, 1, 0, -0.28, -0.45, 1.1, 0.04, 0], [1, -0.9, -0.8, 0, 1, 0, -0.1, -0.9, 0.8, 0, 0]] },
  asSpread: { hit: 0.2, k: [[0, -1.3, 0.4, 0, 1.2, 0, 0.2, -1.3, -0.4, -0.1, 0], [0.22, -1.5, -1.5, 0, 1.5, 0, 0.1, -1.5, 1.5, -0.14, 0], [0.8, -1.5, -1.6, 0, 1.5, 0, 0.14, -1.5, 1.6, -0.16, 0], [1, -1.5, -1.2, 0, 1.5, 0, 0.3, -1.5, 1.2, -0.16, 0]] },
  asYank: { hit: 0.3, k: [[0, -1.6, -0.3, 0, 1.5, 0, 0.45, -1.6, 0.3, -0.2, 0], [0.3, 0.9, -0.9, 0, 1.2, 0, -0.45, 0.9, 0.9, 0.05, 0], [0.7, 0.8, -1.0, 0, 1.2, 0, -0.35, 0.8, 1.0, -0.06, 0], [1, -0.6, -1.0, 0, 1.2, 0, -0.1, -0.6, 1.0, 0, 0]] },
  asCutR: { hit: 0.2, k: [[0, -1.7, -1.8, 0, 1.3, -0.9, -0.1, 0.6, 0.8, 0.04, 0], [0.45, -1.3, 1.1, 0, 1.5, 0.9, 0.34, 0.8, 0.8, -0.1, 0], [1, -1.0, 0.9, 0, 1.3, 0.7, 0.24, -0.6, 1.2, -0.06, 0]] },
  asCutL: { hit: 0.2, k: [[0, 0.6, -0.8, 0, 1.3, 0.9, -0.1, -1.7, 1.8, 0.04, 0], [0.45, 0.8, -0.8, 0, 1.3, -0.9, 0.34, -1.3, -1.1, -0.1, 0], [1, -0.6, -1.2, 0, 1.3, -0.7, 0.24, -1.0, -0.9, -0.06, 0]] },
  asOnce: { hit: 0.3, k: [[0, -1.4, 0.6, 0, 1.4, -0.5, 0.3, -1.4, -0.6, -0.24, 0], [0.14, -1.5, -1.4, 0, 1.5, 0, 0.1, -1.5, 1.4, -0.1, 0.25], [0.5, -1.5, -1.6, 0, 1.5, 0, 0, -1.5, 1.6, 0.1, 1], [0.66, -1.5, -1.6, 0, 1.5, 0, 0.2, -1.5, 1.6, -0.2, 1.03], [1, -1.2, -1.5, 0, 1.4, 0, 0.2, -1.2, 1.5, -0.16, 1]] },
  asHush: { hit: 0.46, k: [[0, -0.8, 0.1, 0, 1, 0, 0.05, -0.8, -0.1, 0, 0], [0.16, -1.35, 0.5, 0, 1, 0, 0.16, -1.35, -0.5, -0.06, 0], [0.44, -1.35, 0.5, 0, 1, 0, 0.18, -1.35, -0.5, -0.07, 0], [0.5, -0.1, -1.0, 0, 1, 0, -0.14, -0.1, 1.0, 0, 0], [0.8, -0.1, -0.9, 0, 1, 0, -0.08, -0.1, 0.9, 0, 0], [1, -0.4, -0.2, 0, 0.8, 0, 0, -0.4, 0.2, 0, 0]] },
  dpSky: { hit: 0.5, k: [[0, -1.6, 0.6, 0, 0, -0.5, -0.05, -1.3, -0.3, 0, 0], [0.3, -2.75, 0.25, 0, 0, -0.25, -0.38, -2.4, -0.3, -0.12, 0], [0.5, -2.85, 0.2, 0, 0, -0.2, -0.42, -1.9, -0.2, -0.16, 0], [0.56, -2.95, 0.1, 0, 0.1, 0, -0.3, -0.6, 0.9, 0.16, 0], [0.8, -2.7, 0.1, 0, 0, 0, -0.2, -0.3, 0.6, 0, 0], [1, -0.7, 0, 0, 0, 0, 0, 0, 0.1, 0, 0]] },
};
const ELBOW = -0.18, KNEE = -0.25, IDLE_ACT: Record<WeaponClass, Act> = { sword: 'swA', dagger: 'dgA', axe: 'axA', spear: 'spA', bow: 'bwA', pick: 'mine0', hoe: 'hoe', sickle: 'scythe' };
const LEGACY: Record<Tool, Stack> = { sword: { id: 'sword_copper', n: 1 }, axe: { id: 'axe_copper', n: 1 }, pick: { id: 'pick_copper', n: 1 }, block: { id: 'plank', n: 1 } };

/** height of the hips and, from there, of the neck */
const HIP = 0.6, NECK = 0.475, HEAD = [0.72, 0.755, 0.75] as const, LEG = HIP / 0.49, ARM = 1.13; // grown-up proportions: longer legs and arms under a smaller head, same height as before
export class Hero {
  /** touch: the way the thumb pushes, which is also the way blows go; null when it rests */ steer: number | null = null;
  root = new THREE.Group(); body = new THREE.Group(); private squash = new THREE.Group(); private pivot = new THREE.Group(); private rig = new THREE.Group(); private upper = new THREE.Group();
  private torso = new THREE.Group(); private head = new THREE.Group(); private armL = new THREE.Group(); private armR = new THREE.Group(); private legL = new THREE.Group(); private legR = new THREE.Group();
  private foreL = new THREE.Group(); private foreR = new THREE.Group(); private shinL = new THREE.Group(); private shinR = new THREE.Group(); private kite: THREE.Mesh | null = null;
  private hand = new THREE.Group(); private lids!: THREE.Mesh; private scarf = new THREE.Group(); private cape = new THREE.Group(); private wingL = new THREE.Group(); private wingR = new THREE.Group(); private skins: THREE.Mesh[] = [];
  private helds = new Map<string, THREE.Mesh>(); private heldNow: THREE.Mesh | null = null; private string: THREE.Line; private nock: THREE.Mesh;
  readonly mat = bodyMat();
  pos = new THREE.Vector3(); vy = 0; yaw = 0; visY = 0; grounded = true; swimming = false; walk = 0; speed = 0; /** 0..1 progress of the current action, 1 = free */ swing = 1; inv = 0; push = new THREE.Vector3();
  /** what is in the hand */ stack: Stack | null = null; cls: WeaponClass | null = null; /** armour, piece by piece */ worn: Worn = nothingOn(); /** helmet on, but not shown */ bare = false;
  /** 0..1 held charge (bow: how far it is drawn) */ charge = 0; /** seconds left of a dash roll */ rolling = 0; private rollLen = 0.3; private rollInv = false;
  /** height of the saddle above the feet, 0 = on foot (set by Mount), its bounce and how far the rider leans forward */ riding = 0; rideBob = 0; rideLean = 0; /** on a chair or bench */ seated = false;
  /** rod pose, set by Fishing: 0 none, 1 wind-up, 2 waiting, 3 a fish pulls, 4 the big pull. The hero faces fishYaw meanwhile. */ fishing: 0 | 1 | 2 | 3 | 4 = 0; fishYaw = 0;
  /** an enemy attack passed through a roll: set by HeroCombat */ onDodge: (() => void) | null = null;
  /* Extreme weapons (extreme.ts): */ /** the weapon is drawn elsewhere for a moment, right hand and left */ hideHeld = false; hideOff = false; /** x size of what is held */ grow = 1; private grown = 1; private handL = new THREE.Group(); private offs = new Map<string, THREE.Mesh>(); private offNow: THREE.Mesh | null = null; private heldSize = 1; /** their own skin, so that it can glow without touching other things: uTint */ readonly hotMat = bodyMat();
  private act: Act = 'slash0'; private dur = 0.3; private cur = new Float32Array(P); private tgt = new Float32Array(P); private flinch = 0; private wasInv = 0; private cheerT = 0; private lying = false; private lieK = 0; private sq = 0; private air = false; private fall = 0; private idle = 0; private fidget = 0; private blink = 2;

  /** how this hero looks; change it with setLook() */ look: Look = { ...DEFAULT_LOOK };

  /** ghost = also draw the pale outline that shows the hero behind walls (the character editor does not need it) */
  constructor(look?: Look, private ghost = true) {
    if (look) this.look = { ...look };
    for (const g of [this.torso, this.head, this.head, this.armL, this.armR, this.legL, this.legR, this.scarf, this.cape, this.wingL, this.wingR, this.foreL, this.foreR, this.shinL, this.shinR]) { const m = this.solid(new THREE.BufferGeometry(), this.mat, ghost); g.add(m); this.skins.push(m); } this.lids = this.skins[2]; this.dress(); this.lids.visible = false; { const k = this.skins; k[0].scale.set(1.04, 1.09, 1); k[3].scale.y = k[4].scale.y = ARM; k[5].scale.y = k[6].scale.y = LEG; for (const i of [11, 12]) { k[i].scale.y = ARM; k[i].position.y = -ELBOW * ARM; } for (const i of [13, 14]) { k[i].scale.y = LEG; k[i].position.y = -KNEE * LEG; } this.foreL.position.y = this.foreR.position.y = ELBOW * ARM; this.shinL.position.y = this.shinR.position.y = KNEE * LEG; this.armL.add(this.foreL); this.armR.add(this.foreR); this.legL.add(this.shinL); this.legR.add(this.shinR); this.head.scale.set(...HEAD); }
    this.wingL.scale.setScalar(1.45); this.wingR.scale.setScalar(1.45);
    for (const a of [this.armL, this.armR]) a.rotation.order = 'YXZ'; // raise first, then swing around the body
    this.armL.position.set(0.285, 0.385, 0); this.armR.position.set(-0.285, 0.385, 0); this.legL.position.set(0.12, HIP, 0); this.legR.position.set(-0.12, HIP, 0); this.head.position.y = NECK; this.scarf.position.set(0.02, 0.45, -0.18); this.cape.position.set(0, 0.4, -0.2); this.wingL.position.set(0.05, 0.2, -0.22); this.wingR.position.set(-0.05, 0.2, -0.22);
    for (const [h, f] of [[this.hand, this.foreR], [this.handL, this.foreL]]) { h.position.set(0, (-0.37 - ELBOW) * ARM, 0.04); f.add(h); }
    this.string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.LineBasicMaterial({ color: '#fff6e0' })); this.string.frustumCulled = false;
    this.nock = new THREE.Mesh(boxGeo([[-0.025, -0.9, -0.025, 0.05, 0.9, 0.05, '#b98150'], [-0.05, -1.0, -0.05, 0.1, 0.13, 0.1, '#f4f8ff'], [-0.06, -0.12, -0.015, 0.12, 0.14, 0.03, '#ff8a78']]), itemMat); this.string.visible = this.nock.visible = false; this.hand.add(this.string, this.nock);
    this.upper.position.y = HIP; this.upper.add(this.torso, this.head, this.armL, this.armR, this.scarf, this.cape, this.wingL, this.wingR);
    this.pivot.position.y = 0.65; this.rig.position.y = -0.65; this.rig.add(this.upper, this.legL, this.legR); this.pivot.add(this.rig); this.squash.add(this.pivot); this.body.add(this.squash); this.root.add(this.body);
  }
  /** Change the whole appearance. Cheap enough for every tap in the editor. */
  setLook(look: Look) { this.look = { ...look }; this.dress(); }
  /** Free everything that belongs to this hero alone. */
  dispose() { for (const m of this.skins) m.geometry.dispose(); this.mat.dispose(); this.hotMat.dispose(); this.string.geometry.dispose(); }
  private dress() {
    const f = buildFigure(this.look, this.worn, this.bare), [aL, fL] = splitLimb(f.armL!, ELBOW), [aR, fR] = splitLimb(f.armR!, ELBOW), [th, sh] = splitLimb(f.leg!, KNEE), parts = [f.torso, f.head, f.lids, aL, aR, th, th, f.scarf, f.cape, f.wingL, f.wingR, fL, fR, sh, sh], old = new Set(this.skins.map(m => m.geometry)); for (const g of old) g.dispose(); for (const g of [f.armL, f.armR, f.leg]) g!.dispose();
    this.skins.forEach((m, i) => { const g = parts[i]; if (g) { m.geometry = g; const q = m.children[0] as THREE.Mesh | undefined; if (q) q.geometry = g; } if (m !== this.lids) m.visible = !!g; });
  }
  /** A mesh with its see-through twin. */
  private solid(g: THREE.BufferGeometry, mat: THREE.Material = this.mat, ghost = true) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; if (!ghost) return m; const q = new THREE.Mesh(g, ghostMat); q.renderOrder = 5; m.add(q); return m; }

  /* the old four-tool switch, kept for simple callers */
  /** under the glider, and how steeply it is steered (set by game.ts) */ gliding = false; private glideK = 0; private swimK = 0; private bank = 0; private stepT = 0; private low = 0; private lastY = 0; private landed = 0;
  /** A small everyday movement, if the hands are free. */
  gesture(a: Act, secs: number) { if (this.swing < 1 || this.charge > 0 || this.rolling > 0 || this.seated || this.riding > 0.05 || this.fishing || this.swimming) return; this.play(a, secs); }
  /** sprinting: set by game.ts */ sprinting = false; private hardK = 0; private rest = 1; /** pitch of the left blade */ private offW = 0;
  get tool(): Tool { return this.cls === 'axe' ? 'axe' : this.cls === 'pick' ? 'pick' : this.cls || !this.stack ? 'sword' : 'block'; }
  set tool(t: Tool) { this.equip(LEGACY[t]); }

  equip(s: Stack | null) {
    if (s && this.stack && s.id === this.stack.id && (s.core || null) === (this.stack.core || null)) { this.stack = s; return; }
    this.stack = s; this.cls = s ? weaponClass(s.id) : null; if (this.heldNow) this.heldNow.visible = false; this.heldNow = null; if (this.offNow) this.offNow.visible = false; this.offNow = null; this.hideHeld = this.hideOff = false; this.grow = this.grown = 1; this.charge = 0;
    if (!s) return;
    const key = s.id + (s.core || ''); let m = this.helds.get(key);
    if (!m) { const src = heldModel(s) as THREE.Mesh; m = this.solid(src.geometry, isExtreme(s.id) ? this.hotMat : itemMat, false); m.scale.copy(src.scale); this.helds.set(key, m); this.hand.add(m); }
    m.visible = true; this.heldNow = m; this.heldSize = (heldModel(s) as THREE.Mesh).scale.x; m.scale.setScalar(this.heldSize);
    if (s.id === 'ashura') { let o = this.offs.get(key); if (!o) { o = this.solid(m.geometry, this.hotMat, false); this.offs.set(key, o); this.handL.add(o); } o.scale.setScalar(this.heldSize); o.visible = true; this.offNow = o; }
    this.sq = Math.max(this.sq, 0.25);
  }
  /** Compared piece by piece, so calling it often costs nothing and it can never miss a change. */
  setArmor(w: Worn, bare = false) {
    if (bare === this.bare && SLOTS4.every(s => w[s] === this.worn[s])) return; this.worn = { ...w }; this.bare = bare; this.dress();
  }
  /** Start an action; `swing` runs 0..1 over `secs`. */
  play(a: Act, secs: number) { this.act = a; this.dur = secs; this.swing = 0; this.cheerT = 0; this.idle = 0; }
  /** the movement under way */ get doing(): Act { return this.act; }
  cancel() { this.swing = 1; this.charge = 0; }
  roll(secs: number) { this.cancel(); this.rolling = this.rollLen = secs; if (this.inv < secs + 0.06) { this.inv = secs + 0.06; this.rollInv = true; } this.wasInv = this.inv; this.cheerT = 0; }
  /** Both arms up! */
  cheer(secs = 2) { this.cheerT = secs; }
  /** Flat on the back, eyes shut. lie(false) gets up slowly. */
  lie(on: boolean) { this.lying = on; if (on) this.lieK = 1; }
  /** World position of the weapon's business end. */
  tip(out: THREE.Vector3, along = 0.9) { out.set(0, this.cls === 'bow' ? -0.2 : 0, this.cls === 'bow' ? 0 : along); return this.hand.localToWorld(out); }

  /** The same for the left hand. */
  tipL(out: THREE.Vector3, along = 0.9) { return this.handL.localToWorld(out.set(0, 0, along)); }

  /** World position of the end of a held fishing rod. */
  rodTip(out: THREE.Vector3) { return this.hand.localToWorld(out.set(0, 0, 1.52)); }

  animate(dt: number, t: number) {
    if (this.fishing) this.yaw = this.fishYaw; const ride = this.riding > 0.05 || this.seated; pull.value = (ride ? 2.7 : 1.75) * near; ghostMat.visible = near > 0.55; // the mount's own neck and antlers must not count as cover
    this.visY += (this.pos.y - this.visY) * Math.min(1, dt * 16); if (Math.abs(this.visY - this.pos.y) > 1.6) this.visY = this.pos.y;
    this.root.position.set(this.pos.x, this.visY, this.pos.z);
    // a fresh short invulnerability means the hero was just hit (longer ones are story moments)
    if (this.inv > this.wasInv + 0.05 && this.inv <= 1.2) { this.flinch = 1; this.rollInv = false; this.cheerT = 0; }
    this.wasInv = this.inv = Math.max(0, this.inv - dt); if (this.inv <= 0) this.rollInv = false;
    this.flinch = Math.max(0, this.flinch - dt * 3.2); this.mat.u.uFlash.value = this.flinch > 0.72 ? 0.9 : 0;
    let d = this.yaw - this.body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); const turn = d * Math.min(1, dt * (this.swing < 1 || this.charge > 0 ? 30 : this.gliding ? 4 : 13)); this.body.rotation.y += turn;
    const air = !this.grounded && !this.swimming && !ride, k = ride ? 0 : Math.min(1, this.speed / 3), run = ride || air ? 0 : Math.max(0, Math.min(1, (this.speed - 1.6) / 2.6)), T = this.tgt, C = this.cur;
    if (!ride) this.walk += dt * this.speed * (this.speed > 3 ? 2.55 - 0.3 * this.hardK : 2.9); const s = Math.sin(this.walk), c = Math.cos(this.walk), ease = (v: number, to: number, r: number) => v + (to - v) * Math.min(1, dt * r);
    this.bank = ease(this.bank, Math.max(-0.55, Math.min(0.55, dt > 0 ? (turn / dt) * (this.gliding ? 0.3 : 0.035) * Math.max(run, this.gliding ? 1 : 0) : 0)), this.gliding ? 4 : 9); this.glideK = ease(this.glideK, this.gliding && air ? 1 : 0, 9); this.swimK = ease(this.swimK, this.swimming ? 1 : 0, 6);
    if (this.grounded && this.pos.y - this.lastY > 0.5 && this.pos.y - this.lastY < 1.2) this.stepT = 1; this.lastY = this.pos.y; this.stepT = Math.max(0, this.stepT - dt * 4.5);
    if (air) this.fall = Math.min(this.fall, this.vy); else { if (this.air && !this.swimming && this.fall < -3) this.landed = Math.min(1, -this.fall / 13); this.fall = 0; } this.air = air; this.landed = Math.max(0, this.landed - dt * 3.4);
    this.sq = Math.max(0, this.sq - dt * 4.5);
    // standing, walking, running: each kind of weapon is carried in its own way
    const twin = !!this.offNow, hard = (this.hardK += ((this.sprinting && run > 0.5 ? 1 : 0) - this.hardK) * Math.min(1, dt * 7));
    carry(T, twin ? 'twin' : this.cls, !this.cls && !!this.stack, k * (0.35 + 0.65 * run), s, c, t); { const A = (0.5 + 0.38 * run) * k, B = (0.55 + 1.05 * run) * k, hip = (q: number, w: number) => q * A - 0.12 * run + Math.max(0, -w) * -0.12 * k, knee = (w: number) => Math.max(0, -w) * B + 0.1 * k + 0.12 * run; T[10] += hip(s, c); T[11] += hip(-s, -c); T[12] += knee(c); T[13] += knee(-c); T[16] = this.bank; if (hard > 0.01) { T[5] += 0.17 * hard; T[10] += (hip(s, c) * 0.28 - 0.08) * hard; T[11] += (hip(-s, -c) * 0.28 - 0.08) * hard; T[12] += Math.max(0, -c) * 0.3 * hard; T[13] += Math.max(0, c) * 0.3 * hard; if (!this.cls) { T[0] *= 1 + 0.3 * hard; T[6] *= 1 + 0.3 * hard; } } }
    let hx = 0, hy = 0;
    // idle: breathe, look around, now and then a stretch or a look at the tool
    this.idle = k > 0.05 || air || ride || this.fishing > 0 || this.swing < 1 || this.charge > 0 ? 0 : this.idle + dt; if (this.idle > 6) { this.idle = 1; this.fidget = 2.4; } if (k > 0.05 || ride || this.fishing > 0 || this.swing < 1) this.fidget = 0;
    if (this.fidget > 0) { this.fidget -= dt; const u = Math.max(0, Math.min(1, this.fidget * 2, (2.4 - this.fidget) * 3)), to = (i: number, v: number) => { T[i] += (v - T[i]) * u; }; if (Math.floor(t / 9) % 2) { to(0, -1.05); to(1, 0.5); to(14, 1.1); to(3, 0.9 + Math.sin(t * 5) * 0.22); hx = 0.22 * u; hy = -0.25 * u; } else { to(6, -2.3); to(7, 0.5); to(15, 1.3); to(5, -0.12); to(16, 0.08); hx = -0.2 * u; } } else if (this.idle > 1.5) { hy = Math.sin(t * 0.8) * 0.4; T[16] += Math.sin(t * 0.55) * 0.025; }
    if (this.stepT > 0) { const u = Math.sin(this.stepT * Math.PI); if (s > 0) { T[10] -= 0.7 * u; T[12] += 0.9 * u; } else { T[11] -= 0.7 * u; T[13] += 0.9 * u; } T[5] += 0.18 * u; }
    if (air) { // up: one knee leads. Down: arms out, legs reach for the ground
      const up = Math.max(0, Math.min(1, this.vy / 5)), dn = Math.max(0, Math.min(1, -this.vy / 9)), lead = s > 0 ? 1 : 0; T[10 + lead] = -0.95 * up - 0.35 * (1 - up); T[12 + lead] = 1.35 * up + 0.7 * (1 - up) - 0.35 * dn; T[11 - lead] = 0.35 * up + 0.1; T[13 - lead] = 0.5 + 0.25 * up - 0.3 * dn; T[7] = 0.35 + 0.9 * dn; T[6] = -0.9 * up - 0.5 - 0.5 * dn + Math.sin(t * 13) * 0.22 * dn; T[15] = 0.9 - 0.5 * dn; T[5] = 0.12 * up - 0.05 * dn; if (!this.cls) { T[2] = -0.35 - 0.8 * dn; T[0] = -0.7 - Math.sin(t * 13) * 0.22 * dn; T[14] = 0.7; } else T[2] = -0.25 * dn;
    }
    if (this.glideK > 0.02) { // hanging from the bar, legs trailing, body swinging into the turns
      const g = this.glideK, to = (i: number, v: number) => { T[i] += (v - T[i]) * g; }, sw = Math.sin(t * 1.7) * 0.06; to(0, -2.72); to(1, 0); to(2, 0.04); to(6, -2.72); to(7, -0.04); to(14, 0.14); to(15, 0.14); to(4, 0); to(5, 0.06); to(10, 0.42 + sw); to(11, 0.58 - sw); to(12, 0.42 - sw); to(13, 0.7 + sw); to(16, 0); hx = -0.55 * g;
    }
    if (this.swimming) { // moving: a crawl with a steady kick. Still: treading water
      const m = Math.min(1, this.speed / 1.6), a = t * (3.6 + this.speed * 0.9), st = (q: number) => -1.55 - Math.sin(q) * 1.45, kick = Math.sin(t * 11), tr = Math.sin(t * 3.2), L = (x: number, y: number) => x + (y - x) * m;
      T[0] = L(-0.85 + tr * 0.25, st(a)); T[6] = L(-0.85 - tr * 0.25, st(a + Math.PI)); T[1] = 0; T[2] = L(-0.75 - tr * 0.3, -0.12); T[7] = L(0.75 + tr * 0.3, 0.12); T[14] = L(0.5, 0.35 + Math.max(0, Math.cos(a)) * 0.9); T[15] = L(0.5, 0.35 + Math.max(0, -Math.cos(a)) * 0.9); T[4] = L(0, Math.cos(a) * 0.3); T[5] = L(0.05, 0.05); T[10] = L(-0.35 + tr * 0.4, kick * 0.28); T[11] = L(-0.35 - tr * 0.4, -kick * 0.28); T[12] = L(0.7 - tr * 0.3, 0.25 - kick * 0.15); T[13] = L(0.7 + tr * 0.3, 0.25 + kick * 0.15); T[8] = Math.sin(t * 2.4) * 0.04; T[16] = 0; hx = L(0, -0.75);
    }
    if (ride) { T[0] = -0.95 - this.rideLean * 0.5; T[1] = 0.22; T[2] = 0; T[3] = this.cls ? 0.2 : 0; T[4] = 0; T[5] = 0.05 + this.rideLean; T[6] = -0.95 - this.rideLean * 0.5; T[7] = -0.2; T[14] = T[15] = 0.45; T[3] += 0.45; T[16] = 0; hx = -this.rideLean * 0.8; }
    if (this.fishing) {
      const f = this.fishing, j = Math.sin(t * 27) * 0.05; T[4] = 0; T[1] = 0.24; T[2] = 0; T[7] = -0.42; T[14] = T[15] = 0.3; T[10] = -0.35; T[11] = 0.3; T[12] = 0.35; T[13] = 0.25; T[16] = 0; // both hands on the rod
      if (f === 1) { T[0] = -2.5; T[3] = -0.25; T[5] = -0.2; T[6] = -2.2; T[10] = 0.3; T[11] = -0.4; T[13] = 0.5; } else if (f === 2) { T[0] = -1.2 + Math.sin(t * 1.7) * 0.03; T[3] = 0.62; T[5] = 0.06; T[6] = -1.1; hx = 0.12; }
      else if (f === 3) { T[0] = -1.55 + j; T[3] = 0.3 - j * 2; T[5] = -0.24 + Math.sin(t * 5) * 0.05; T[6] = -1.4 + j; T[10] = -0.65; T[12] = 0.5; T[11] = 0.35; T[13] = 0.7; } else { T[0] = -2.35; T[3] = 0.1; T[5] = -0.3; T[6] = -2.1; T[10] = -0.7; T[12] = 0.4; T[11] = 0.45; T[13] = 0.6; }
      T[3] += 0.3;
    }
    if (this.cheerT > 0) { this.cheerT -= dt; const b = Math.abs(Math.sin(t * 7)); T[0] = -2.85 + Math.sin(t * 14) * 0.14; T[6] = -2.85 - Math.sin(t * 14) * 0.14; T[2] = -0.3; T[7] = 0.3; T[3] = 1.5; T[8] = b * 0.32; T[4] = Math.sin(t * 3.5) * 0.3; hx = -0.3; T[10] = -b * 0.5; T[12] = b * 0.9; T[11] = b * 0.2; T[13] = b * 0.5; T[14] = T[15] = 0.15 + (1 - b) * 0.5; T[5] = -0.1; T[16] = 0; }
    let rate = 18;
    if (this.charge > 0 && this.cls) { const q = WINDUP[this.cls], sh = this.charge >= 1 ? Math.sin(t * 60) * 0.03 : 0, h = [T[10], T[11], T[12], T[13]]; for (let i = 0; i < P; i++) T[i] = q[i]; T[0] += sh; T[4] += sh; for (let i = 0; i < 4; i++) T[10 + i] += (h[i] - T[10 + i]) * k * 0.7; if (this.cls === 'bow') { T[6] = -1.3 + this.charge * 0.12; T[7] = -0.35 + this.charge * 0.2; T[15] = 0.25 + this.charge * 1.5; hy = 0.1; } }
    if (this.swing < 1) {
      this.swing = Math.min(1, this.swing + dt / this.dur); const u = this.swing, L = [T[10], T[11], T[12], T[13]], K = ACTS[this.act], light = LIGHT.has(this.act), n = sample(K, u, T);
      if (n < P) { T[14] = T[15] = 0.14; T[3] += 0.14; T[16] = 0; const st = light ? 0 : Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.6, lo = Math.max(0, -T[8]) * 2.4; T[10] = L[0] * 0.4 - st - lo; T[11] = L[1] * 0.4 + st - lo * 0.4; T[12] = L[2] * 0.4 + st * 0.9 + lo * 1.7; T[13] = L[3] * 0.4 + st * 0.3 + lo * 1.5; }
      else { const q = light ? 1 - (1 - k) * 0.8 : k * 0.45; for (let i = 0; i < 4; i++) T[10 + i] += (L[i] - T[10 + i]) * q; }
      if (air) for (let i = 0; i < 4; i++) T[10 + i] += (L[i] - T[10 + i]) * 0.6;
      rate = 60; if (this.swing >= 1) { this.act = this.cls ? IDLE_ACT[this.cls] : 'jab'; this.dur = this.cls === 'axe' || this.cls === 'pick' ? 0.42 : 0.3; C[9] = 0; T[9] = 0; }
    } else if (C[9]) C[9] = 0;
    const m = 1 - Math.exp(-dt * rate); const ml = 1 - Math.exp(-dt * Math.max(rate, 30)); for (let i = 0; i < P; i++) C[i] += (T[i] - C[i]) * (i > 9 && i < 14 ? ml : m);
    if (this.flinch > 0) { C[5] = -0.42 * this.flinch; C[7] = 0.9 * this.flinch; hx = 0.4 * this.flinch; }
    const roll = this.rolling > 0 ? 1 - this.rolling / this.rollLen : 0; this.rolling = Math.max(0, this.rolling - dt); const tuck = roll > 0 ? Math.sin(roll * Math.PI) : 0;
    this.armR.rotation.set(C[0], C[1], C[2]); this.hand.rotation.x = C[3]; this.foreR.rotation.x = -C[14]; this.foreL.rotation.x = -C[15]; { const calm = this.swing >= 1 && !this.charge && !this.swimming; this.rest = calm ? this.rest + dt : 0; const cut = (this.cls === 'sword' || this.cls === 'dagger') && this.rest > 0.16, q = cut ? (this.cur[0] - this.cur[14] + this.cur[3] > Math.PI / 2 ? 1 : -1) * Math.PI / 2 : (this.cls === 'axe' || this.cls === 'pick') && calm ? 0.7 : 0; /* blades are modelled lying flat: carried, their edge looks down */ this.hand.rotation.z += (q - this.hand.rotation.z) * Math.min(1, dt * (cut || calm ? 14 : 34)); this.handL.rotation.z = this.hand.rotation.z; } this.hand.rotation.y = this.cls === 'bow' && this.charge > 0 ? 0.75 : 0; this.upper.rotation.set(C[5], C[4], 0); this.armL.rotation.set(C[6], 0, C[7]);
    const sit = this.seated ? 1 : Math.min(1, this.riding * 1.6), wide = this.seated ? 0.1 : 0.5, put = (leg: THREE.Group, shin: THREE.Group, hip: number, knee: number, side: number) => { const to = this.seated ? -1.45 : -0.95, kn = this.seated ? 1.45 : 1.0, ld = this.landed * this.landed * (1 - k * 0.5); leg.rotation.set(hip + (to - hip) * sit - tuck * 2 - ld * 0.75, 0, side * (sit * wide + 0.035 * (1 - k))); shin.rotation.x = Math.max(0, knee + (kn - knee) * sit + tuck * 2 + ld * 1.35); };
    put(this.legL, this.shinL, C[10], C[12], 1); put(this.legR, this.shinR, C[11], C[13], -1); this.upper.rotation.z = C[16]; if (tuck) { this.armL.rotation.x = -1.3 * tuck; this.armR.rotation.x = -1.2 * tuck; this.foreL.rotation.x = -1.3 * tuck; this.upper.rotation.x = 0.8 * tuck; } if (this.landed > 0) this.upper.rotation.x += this.landed * this.landed * 0.3;
    // the lower foot stands on the ground: bent knees bring the whole body down
    { const A = -KNEE * LEG, B = HIP - A, foot = (l: THREE.Group, q: THREE.Group) => A * Math.cos(l.rotation.x) + B * Math.cos(l.rotation.x + q.rotation.x), down = air || ride || this.swimming || this.seated || this.lieK > 0 || roll > 0 ? 0 : Math.max(0, HIP - Math.max(foot(this.legL, this.shinL), foot(this.legR, this.shinR))); this.low += (Math.min(0.4, down) - this.low) * Math.min(1, dt * 34); this.rig.position.y = -0.65 - this.low; }
    this.head.position.y = NECK + Math.sin(t * 2.2) * 0.012; this.head.rotation.set(hx - 0.19 + tuck * 0.6, hy - C[4] * 0.6, 0);
    this.lieK = this.lying ? 1 : Math.max(0, this.lieK - dt * 1.4); const l = this.lieK * this.lieK * (3 - 2 * this.lieK);
    if (l > 0) { this.armL.rotation.set(0.1 * l, 0, 0.5 * l); this.armR.rotation.set(0.1 * l, 0, -0.5 * l); this.legL.rotation.x *= 1 - l; this.legR.rotation.x *= 1 - l; this.upper.rotation.x = Math.sin(t * 1.5) * 0.02; this.head.rotation.set(0.12 * l, 0.22 * l, 0); }
    this.pivot.rotation.set(roll * Math.PI * 2 - l * 1.5 + this.swimK * Math.min(1, this.speed / 1.6) * 1.2 + this.glideK * 0.5, C[9] * Math.PI * 2, -this.bank * (this.glideK ? 1 : 0)); this.pivot.position.y = 0.65 - tuck * 0.2 - l * 0.33 + this.swimK * Math.min(1, this.speed / 1.6) * 0.16;
    if (this.glideK > 0.02) { if (!this.kite) { this.kite = this.solid(boxGeo(GLIDER), this.mat, false); this.squash.add(this.kite); } const q = this.glideK; this.kite.visible = true; this.kite.scale.set(0.25 + 0.75 * q, 0.5 + 0.5 * q, 0.4 + 0.6 * q); this.kite.position.set(-this.bank * 0.55, 1.5, 0.5); this.kite.rotation.set(0.06 + Math.sin(t * 2.3) * 0.03, 0, -this.bank); } else if (this.kite) this.kite.visible = false;
    const bob = Math.abs(c) * 0.055 * run, sq = this.sq, str = air ? Math.min(0.12, Math.abs(this.vy) * 0.012) : 0, cr = 0; this.squash.position.y = Math.max(0, bob + C[8]); this.body.position.y = this.seated ? -0.05 : ride ? this.riding + this.rideBob - 0.11 * Math.min(1, this.riding * 1.6) : 0; this.squash.scale.set(1 + sq * 0.24 - cr * 0.5 - str * 0.6, 1 - sq * 0.28 + cr * 0.8 + str, 1 + sq * 0.24 - cr * 0.5 - str * 0.6);
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3; this.lids.visible = this.lieK > 0.45 || this.blink < 0.11 || this.flinch > 0.3 || ((this.act === 'eat' || this.act === 'nibble') && this.swing > 0.6 && this.swing < 1);
    const wind = ride ? Math.min(1.35, this.speed / 5.5) : k; this.scarf.rotation.x = -0.75 + wind * 0.6 + Math.sin(t * (ride ? 14 : 9)) * 0.1 * wind + Math.sin(t * 2) * 0.05; this.cape.rotation.x = 0.1 + wind * 0.62 + Math.sin(t * 8) * 0.07 * wind + Math.sin(t * 1.8) * 0.04 + (air ? Math.max(0, -this.vy * 0.05) : 0) + tuck; { const f = 0.25 + Math.sin(t * (air ? 26 : 2.6)) * (air ? 0.5 : 0.16) + wind * 0.3; this.wingL.rotation.y = f; this.wingR.rotation.y = -f; }
    const shown = !this.swimming && this.lieK < 0.5 && this.glideK < 0.3; if (this.heldNow) { this.heldNow.visible = shown && !this.hideHeld; if (this.grown !== this.grow) { this.grown += (this.grow - this.grown) * Math.min(1, dt * 22); if (Math.abs(this.grown - this.grow) < 0.004) this.grown = this.grow; this.heldNow.scale.setScalar(this.heldSize * this.grown); } } if (this.offNow) { this.offNow.visible = shown && !this.hideOff; this.offW += ((this.swing < 1 || this.charge > 0 ? C[3] : C[0] - C[14] + C[3] - C[6] + C[15]) - this.offW) * Math.min(1, dt * 40); this.handL.rotation.x = this.offW; }
    const bow = this.cls === 'bow' && shown; this.string.visible = bow; this.nock.visible = bow && this.charge > 0 && this.stack?.id !== 'dawnpiercer'; // that one nocks light
    if (bow) { const p = this.string.geometry.attributes.position as THREE.BufferAttribute, pull = 0.16 + this.charge * 0.42; p.setXYZ(0, 0, 0.16, 0.72); p.setXYZ(1, 0, pull, 0); p.setXYZ(2, 0, 0.16, -0.72); p.needsUpdate = true; this.nock.position.y = pull; }
    this.root.visible = this.inv <= 0 || this.inv > 1.2 || this.rollInv || Math.floor(this.inv * 14) % 2 === 0;
  }
}

export class Lumi {
  root = new THREE.Group(); light = new THREE.PointLight('#8fdcff', 0, 11, 1.4); private core: THREE.Mesh; private halo: THREE.Mesh; private bits: THREE.Mesh[] = [];
  constructor() {
    const b = new Builder();
    b.box(-0.17, -0.17, -0.17, 0.34, 0.34, 0.34, c('#aee9ff')); b.box(-0.12, -0.23, -0.12, 0.24, 0.46, 0.24, c('#d8f7ff')); b.box(-0.23, -0.12, -0.12, 0.46, 0.24, 0.24, c('#8fd8ff')); b.box(-0.12, -0.12, -0.23, 0.24, 0.24, 0.46, c('#c6f1ff'));
    b.box(-0.11, -0.04, 0.22, 0.06, 0.11, 0.03, c('#1c2a55')); b.box(0.05, -0.04, 0.22, 0.06, 0.11, 0.03, c('#1c2a55'));
    this.core = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#5cc8ff', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.core.scale.setScalar(0.25); this.root.add(this.core, this.halo, this.light);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#e6fbff' })); this.bits.push(m); this.root.add(m); }
  }
  update(h: Hero, camYaw: number, dt: number, t: number, night: number) {
    const a = camYaw + 2.3 + Math.sin(t * 0.5) * 0.5, to = new THREE.Vector3(h.pos.x + Math.sin(a) * 1.15, h.visY + 1.55 + Math.sin(t * 2) * 0.13, h.pos.z + Math.cos(a) * 1.15);
    this.root.position.lerp(to, this.root.position.distanceTo(to) > 12 ? 1 : 1 - Math.exp(-dt * 3.2));
    this.core.rotation.y = camYaw + Math.sin(t * 0.7) * 0.4; this.halo.scale.setScalar(1 + Math.sin(t * 3) * 0.08 + night * 0.35);
    this.light.intensity = 1.5 + night * 13;
    this.bits.forEach((m, i) => { const p = t * 1.4 + i * 1.57; m.position.set(Math.cos(p) * 0.17, Math.sin(p * 1.7) * 0.09, Math.sin(p) * 0.17); });
  }
}

export class Slime {
  root = new THREE.Group(); private mesh: THREE.Mesh; pos: THREE.Vector3; vy = 0; vx = 0; vz = 0; hp = 3; wait = Math.random(); flash = 0; dead = false; private sq = 0;
  constructor(x: number, y: number, z: number) {
    this.pos = new THREE.Vector3(x, y, z);
    this.mesh = part([[-0.42, 0, -0.42, 0.84, 0.5, 0.84, '#4fc39a'], [-0.34, 0.5, -0.34, 0.68, 0.14, 0.68, '#7fe3b8'], [-0.47, 0, -0.36, 0.94, 0.26, 0.72, '#3aa784'], [-0.36, 0, -0.47, 0.72, 0.26, 0.94, '#3aa784'], [-0.22, 0.22, 0.41, 0.11, 0.17, 0.04, '#17324a'], [0.11, 0.22, 0.41, 0.11, 0.17, 0.04, '#17324a'], [-0.05, 0.14, 0.41, 0.1, 0.05, 0.04, '#17324a'], [-0.24, 0.63, -0.2, 0.16, 0.03, 0.12, '#d8fff0']]);
    this.root.add(this.mesh);
  }
  update(w: World, h: Hero, dt: number): boolean {
    const dx = h.pos.x - this.pos.x, dz = h.pos.z - this.pos.z, d = Math.hypot(dx, dz), floor = w.floorAt(this.pos.x, this.pos.y + 0.5, this.pos.z), ground = this.pos.y <= floor + 0.01 && this.vy <= 0;
    if (ground) {
      if (this.vy < -2) this.sq = 1;
      this.pos.y = floor; this.vy = 0; this.vx *= 0.8; this.vz *= 0.8; this.wait -= dt;
      if (this.wait <= 0) {
        const chase = d < 8 && !h.swimming, a = chase ? Math.atan2(dx, dz) : Math.random() * 6.28, v = chase ? 3 : 1.8;
        this.vx = Math.sin(a) * v; this.vz = Math.cos(a) * v; this.vy = 6.2; this.wait = chase ? 0.45 + Math.random() * 0.4 : 1.2 + Math.random() * 2; this.root.rotation.y = a;
      }
    } else this.vy -= 20 * dt;
    const nx = this.pos.x + this.vx * dt, nz = this.pos.z + this.vz * dt;
    const free = (x: number, z: number) => !w.get(Math.floor(x), Math.floor(this.pos.y + 0.15), Math.floor(z)) && !w.isWater(Math.floor(x), Math.floor(z));
    if (free(nx, this.pos.z)) this.pos.x = nx; else this.vx = 0;
    if (free(this.pos.x, nz)) this.pos.z = nz; else this.vz = 0;
    this.pos.y = Math.max(this.pos.y + this.vy * dt, w.floorAt(this.pos.x, this.pos.y + 0.5, this.pos.z));
    this.sq = Math.max(0, this.sq - dt * 5); this.flash = Math.max(0, this.flash - dt);
    const st = ground ? -this.sq * 0.35 + Math.sin(performance.now() / 260) * 0.03 : 0.14;
    this.root.scale.set(1 - st * 0.6, 1 + st, 1 - st * 0.6); this.root.position.copy(this.pos); this.mesh.material = this.flash > 0 ? flashMat : actorMat;
    return d < 0.8 && Math.abs(h.pos.y - this.pos.y) < 1;
  }
}

export class Bits {
  /** lit cubes; the glowing sparks travel along as its child */
  mesh: THREE.InstancedMesh; private glow: THREE.InstancedMesh; private p: Bit[] = []; private q: Bit[] = []; private n = 0; private k = 0; private m = new THREE.Matrix4(); private cols = new Map<string, THREE.Color>();
  constructor(private max = 220, private sparks = 420) {
    const make = (mat: THREE.Material, n: number, list: Bit[]) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) { list.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, s: 0, floor: 0, g: 14 }); m.setColorAt(i, c('#fff')); m.setMatrixAt(i, this.m.makeScale(0, 0, 0)); } return m; };
    this.mesh = make(new THREE.MeshLambertMaterial(), max, this.p); this.mesh.castShadow = true; this.glow = make(new THREE.MeshBasicMaterial(), sparks, this.q); this.mesh.add(this.glow);
  }
  private colour(h: string) { let q = this.cols.get(h); if (!q) this.cols.set(h, q = c(h)); return q; }
  burst(x: number, y: number, z: number, colors: string[], n = 10, power = 3) {
    for (let k = 0; k < n; k++) {
      const i = this.n++ % this.max, a = Math.random() * 6.28, v = Math.random() * power, q = this.p[i];
      q.x = x + (Math.random() - 0.5) * 0.5; q.y = y + (Math.random() - 0.3) * 0.5; q.z = z + (Math.random() - 0.5) * 0.5; q.vx = Math.cos(a) * v; q.vy = 2 + Math.random() * power; q.vz = Math.sin(a) * v; q.t = 0.5 + Math.random() * 0.5; q.s = 0.08 + Math.random() * 0.11; q.floor = y - 0.6; q.g = 14;
      this.mesh.setColorAt(i, this.colour(colors[k % colors.length]));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  /** One glowing spark with its own course. g = gravity (negative rises). */
  spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: string, life = 0.5, size = 0.09, g = 0) {
    const i = this.k++ % this.sparks, q = this.q[i]; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.t = life; q.s = size; q.floor = -99; q.g = g;
    this.glow.setColorAt(i, this.colour(color)); if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
  }
  /** A ring or puff of sparks. */
  sparkle(x: number, y: number, z: number, colors: string[], n = 10, power = 3, g = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = power * (0.4 + Math.random() * 0.6), e = Math.random() - 0.35; this.spark(x, y, z, Math.cos(a) * v, e * v, Math.sin(a) * v, colors[i % colors.length], 0.3 + Math.random() * 0.4, 0.07 + Math.random() * 0.07, g); } }
  private run(mesh: THREE.InstancedMesh, list: Bit[], dt: number) {
    let any = false;
    for (let i = 0; i < list.length; i++) {
      const q = list[i]; if (q.t <= 0) continue; any = true; q.t -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.floor) { q.y = q.floor; q.vy *= -0.4; q.vx *= 0.6; q.vz *= 0.6; }
      const s = q.t <= 0 ? 0 : q.s * Math.min(1, q.t * 4); mesh.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(q.x, q.y, q.z));
    }
    if (any) mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number) { this.run(this.mesh, this.p, dt); this.run(this.glow, this.q, dt); }
}
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; s: number; floor: number; g: number }

/* ---------- anything that can be fought ---------- */
/** One hittable cylinder. A big boss has several. */
export interface Orb { x: number; y: number; z: number; r: number; h: number }
/** Body, physics and ailments shared by enemies and bosses. The rules of damage live in enemies.ts. */
export class Unit {
  root = new THREE.Group(); mat = bodyMat(); pos = new THREE.Vector3(); vx = 0; vy = 0; vz = 0; /** knockback, fades by itself */ kx = 0; kz = 0; yaw = 0; visY = 0;
  hp = 1; max = 1; r = 0.4; h = 1; dead = false; /** cannot be hit right now */ hidden = false; grounded = true; flies = false; /** too big to walk round a headstone */ crush = false; gravity = 20; kbMul = 1; armour = 0;
  stun = 0; frost = 0; frozen = 0; /** until this moment (g.t) every blow counts double: Deep Winter */ brittle = 0; burn = 0; flash = 0; orbs: Orb[] = [{ x: 0, y: 0, z: 0, r: 0.4, h: 1 }]; core = 0;
  joint(boxes: Box[], x = 0, y = 0, z = 0, parent: THREE.Object3D = this.root, key?: string): THREE.Group {
    let geo = key ? Unit.geos.get(key) : undefined; if (!geo) { geo = boxGeo(boxes); if (key) Unit.geos.set(key, geo); }
    const g = new THREE.Group(), m = new THREE.Mesh(geo, this.mat); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(x, y, z); parent.add(g); return g;
  }
  private static geos = new Map<string, THREE.BufferGeometry>();
  place(x: number, y: number, z: number) { this.pos.set(x, y, z); this.visY = y; this.sync(); }
  sync() { const o = this.orbs[0]; o.x = this.pos.x; o.y = this.pos.y; o.z = this.pos.z; o.r = this.r; o.h = this.h; }
  /** Last word on incoming damage: shields, weak spots. `orb` is the index of the part that was struck. */
  guard(dmg: number, _hit: Hit, _orb: number): number { return dmg; }
  /** Can the body stand at this spot (feet at y)? */
  free(w: World, x: number, y: number, z: number): boolean {
    const r = Math.min(this.r, 0.9), n = r > 0.5 ? 2 : 1, y0 = Math.floor(y + 0.05), y1 = Math.floor(y + Math.min(this.h, 2.6) - 0.1);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const X = Math.floor(x - r + (2 * r * i) / n), Z = Math.floor(z - r + (2 * r * j) / n); for (let k = y0; k <= y1; k++) if (w.get(X, k, Z)) return false; }
    if (this.flies) return true;
    const cx = Math.floor(x), cz = Math.floor(z), f = w.floorAt(x, y + 0.6, z); if (f < y - 4.2 || (f < SEA && w.isWater(cx, cz))) return false; // no swimming, no leaping into pits
    if (this.crush) return true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = w.propAt(cx + i, cz + j), s = p && SOLID_PROP[p.type]; if (p && s && Math.abs(p.y - y) < 1.2) { const d = Math.hypot(x - p.x - 0.5, z - p.z - 0.5); if (d < s + r * 0.8 && d < Math.hypot(this.pos.x - p.x - 0.5, this.pos.z - p.z - 0.5)) return false; } }
    return true;
  }
  /** Slide by (dx, dz), hopping up single blocks. True when something was in the way. */
  slide(w: World, dx: number, dz: number, climb = true): boolean {
    const p = this.pos; let bump = false;
    for (let a = 0; a < 2; a++) {
      const mx = a ? 0 : dx, mz = a ? dz : 0; if (!mx && !mz) continue; const up = Math.floor(p.y + 0.05) + 1;
      if (this.free(w, p.x + mx, p.y, p.z + mz)) { p.x += mx; p.z += mz; } else if (climb && (this.grounded || this.flies) && this.free(w, p.x + mx, up, p.z + mz)) { p.x += mx; p.z += mz; p.y = up; } else bump = true;
    }
    return bump;
  }
  /** Gravity, velocity and knockback. */
  physics(w: World, dt: number): boolean {
    const f = Math.exp(-dt * 6); this.kx *= f; this.kz *= f;
    const bump = this.slide(w, (this.vx + this.kx) * dt, (this.vz + this.kz) * dt);
    if (!this.flies) { const r = Math.min(this.r, 0.9) * 0.8, p = this.pos; let fl = 0; for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) fl = Math.max(fl, w.floorAt(p.x + a * r, p.y + 0.5, p.z + b * r)); this.vy = Math.max(-20, this.vy - this.gravity * dt); p.y += this.vy * dt; if (p.y <= fl && this.vy <= 0) { p.y = fl; this.vy = 0; this.grounded = true; } else if (p.y > fl + 0.03) this.grounded = false; }
    this.visY += (this.pos.y - this.visY) * Math.min(1, dt * (this.grounded ? 14 : 40)); if (Math.abs(this.visY - this.pos.y) > 2) this.visY = this.pos.y;
    this.sync(); return bump;
  }
  face(yaw: number, dt: number, speed = 9) { let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * speed); }
}
