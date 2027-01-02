// What the big ones of the Extreme weapons are painted with: circles of light in the air, a sheet of real ice, and a hail of arrows.
import * as THREE from 'three';
import { Swarm, TAU, clamp, fast, rnd, type Kit } from './extreme-core';
import { uniforms } from './pixel';
import type { Box, Unit } from './actors';

const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
  float bay(){ivec2 q=ivec2(gl_FragCoord.xy)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return(m[i]+.5)/16.;}`;

/* ================= circles in the sky ================= */
/** Draw it once, far too small to see, the moment the weapon is taken in hand: then its shader is ready when it counts. */
const warm = (m: THREE.Mesh) => { m.visible = true; m.onAfterRender = () => { m.onAfterRender = () => undefined; m.visible = false; }; };
type Ring = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
/** Drawn line by line, as by somebody in a hurry: two rims, a band of letters nobody can read, a star that turns the other way. */
export class Circles {
  private list: Ring[] = [];
  constructor(scene: THREE.Scene, readonly n: number, deep = '#a8440a', pale = '#ffa632') {
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2); for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uSpin: { value: 0 }, uN: { value: 40 }, uSeed: { value: i * 7.31 }, uHot: { value: 0 }, uA: { value: new THREE.Color(deep) }, uB: { value: new THREE.Color(pale) } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 vP;uniform float uK,uSpin,uN,uSeed,uHot;uniform vec3 uA,uB;${NOISE}
          float tri(vec2 q,float a){float d=-9.;for(int i=0;i<3;i++){float b=a+float(i)*2.0944;d=max(d,dot(q,vec2(sin(b),cos(b))));}return d;}
          void main(){vec2 q=(floor(vP*uN)+.5)/uN;float r=length(q),a=atan(q.y,q.x),w=.75/uN;if(r>1.)discard;
            float turn=fract((a+3.14159)/6.28318+uSeed*.37);if(turn>uK*1.06)discard;float L=0.,H=0.;
            L+=step(abs(r-.965),w*1.5)+step(abs(r-.885),w);L+=step(abs(r-.7),w*1.2);H+=step(abs(r-.27),w*1.2);
            float n=uN>50.?30.:uN>34.?20.:14.,s=fract((a+uSpin)/6.28318)*n,c=floor(s),f=fract(s);vec2 g=vec2(floor(f*4.),floor((r-.73)/.13*4.));if(r>.73&&r<.86&&g.x<3.)H+=step(.46,h1(vec2(c*3.7+g.x+uSeed,g.y*5.1+c)));
            float b=-uSpin*1.6,t1=tri(q,b),t2=tri(q,b+3.14159);if(r<.7)L+=step(abs(t1-.345),w)+step(abs(t2-.345),w);if(r<.27)H+=step(abs(tri(q,b*2.)-.11),w);
            for(int i=0;i<6;i++){float e=b+float(i)*1.0472;vec2 o=vec2(sin(e),cos(e))*.52;float d=length(q-o);if(d<.1){L=step(abs(d-.085),w);H+=step(d,.03);}}
            float veil=step(bay(),(.09+.05*uHot)*(1.-r*.5));if(L+H+veil<.5)discard;vec3 k=H>.5?uB*1.25:L>.5?mix(uA,uB,.45+.4*uHot):uA*.6;if(turn>uK*1.06-.03&&uK<.97)k=vec3(1.5,1.35,1.);gl_FragColor=vec4(k*(1.+uHot*.7),1.);}` }));
      m.frustumCulled = false; m.visible = false; m.rotation.order = 'YXZ'; m.scale.setScalar(0.001); scene.add(m); this.list.push(m); if (!i) warm(m);
    }
  }
  /** open 0..1: how much of it is written; hot 0..1: it is about to do something */
  set(i: number, x: number, y: number, z: number, yaw: number, tilt: number, r: number, open: number, spin: number, hot: number) { const m = this.list[i]; if (!m) return; m.visible = open > 0.01 && r > 0.03; if (!m.visible) return; m.position.set(x, y, z); m.rotation.set(tilt, yaw, 0); m.scale.setScalar(r); const u = m.material.uniforms; u.uK.value = open; u.uSpin.value = spin; u.uHot.value = hot; u.uN.value = Math.round(clamp(12 + r * 15, 24, 84)); }
  hide() { for (const m of this.list) m.visible = false; }
}

/* ================= ice ================= */
/** One sheet over the ground, up and down the steps: clouded, cracked, white along the edge that creeps outwards. */
export class IceSheet {
  private m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(scene: THREE.Scene) {
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001) as THREE.BufferGeometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector2() }, uR: { value: 0 }, uMelt: { value: 0 }, uFlash: { value: 0 }, uTime: uniforms.uTime, uNight: uniforms.uNight }, vertexShader: 'varying vec3 vW,vN;void main(){vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vW,vN;uniform vec2 uC;uniform float uR,uMelt,uFlash,uTime,uNight;${NOISE}
        vec2 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
        void main(){vec2 w=floor(vW.xz*14.)/14.;float side=1.-abs(vN.y),d=distance(w,uC),n=vn(w*.8)*.65+vn(w*2.1)*.35;
          float ang=atan(w.y-uC.y,w.x-uC.x),finger=vn(vec2(ang*9.,d*.35))*1.5+n*1.1,edge=uR-d-1.7+finger;if(edge<0.)discard;
          float hole=vn(w*1.3+7.)*.6+vn(w*3.7)*.4;if(hole<uMelt*1.1)discard;
          vec2 p=w*.36+vec2(vn(w*.5),vn(w*.5+31.))*.9,v=cell(p),v2=cell(w*1.05+vn(w)*.5);float big=v.y-v.x,fine=v2.y-v2.x;
          float deep=vn(w*.45+13.)*.7+n*.3+(bay()-.5)*.14;
          vec3 c=mix(vec3(.05,.17,.30),vec3(.13,.38,.55),smoothstep(.25,.5,deep));c=mix(c,vec3(.30,.60,.74),smoothstep(.55,.72,deep));
          float frost=smoothstep(.56,.74,vn(w*1.1+40.)*.6+vn(w*4.3)*.4+(bay()-.5)*.1);c=mix(c,vec3(.62,.82,.90),frost*.75);
          c+=vec3(.10,.16,.18)*step(.9,sin(dot(w,vec2(.9,.62))*1.1+n*5.))*(1.-frost);
          c=mix(c,vec3(.55,.80,.90),step(fine,.035)*.45);c=mix(c,vec3(.02,.09,.18),step(abs(big-.055),.022)*.55);c=mix(c,vec3(.86,.97,1.),step(big,.034));
          c=mix(c,vec3(.80,.94,1.),step(edge,.55+.5*bay())*.9);c+=vec3(.5,.8,1.)*uFlash*(.25+step(big,.06));c+=vec3(.9)*step(.9965,h1(w*3.+floor(uTime*3.)));
          gl_FragColor=vec4(c*.84*mix(1.,.62,side)*mix(vec3(1.),vec3(.4,.66,.92),uNight),1.);}` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 1; scene.add(this.m); warm(this.m);
  }
  /** floor: the ground there, NaN where there is none near this height */
  lay(x: number, z: number, r: number, floor: (x: number, z: number) => number) {
    const P: number[] = [], N: number[] = [], I: number[] = [], f = new Map<string, number>(), at = (i: number, j: number) => { const k = i + ',' + j; let v = f.get(k); if (v === undefined) f.set(k, (v = floor(i, j))); return v; }, quad = (a: number[], n: number[]) => { const b = P.length / 3; P.push(...a); for (let i = 0; i < 4; i++) N.push(...n); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const E = 0.045; for (let j = Math.floor(z - r); j <= z + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { if (Math.hypot(i + 0.5 - x, j + 0.5 - z) > r + 0.7) continue; const y = at(i, j); if (y !== y) continue; const Y = y + E; quad([i, Y, j + 1, i + 1, Y, j + 1, i + 1, Y, j, i, Y, j], [0, 1, 0]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = at(i + dx, j + dz); if (!(o < y - 0.05)) continue; const b = o + E; if (dx) { const X = i + (dx > 0 ? 1 + E : -E); quad([X, b, j, X, b, j + 1, X, Y, j + 1, X, Y, j], [dx, 0, 0]); } else { const Z = j + (dz > 0 ? 1 + E : -E); quad([i, b, Z, i + 1, b, Z, i + 1, Y, Z, i, Y, Z], [0, 0, dz]); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); this.m.geometry.dispose(); this.m.geometry = g; this.m.visible = P.length > 0; const u = this.m.material.uniforms; u.uC.value.set(x, z); u.uR.value = 0; u.uMelt.value = 0; u.uFlash.value = 0;
  }
  set(r: number, melt: number, flash: number) { const u = this.m.material.uniforms; u.uR.value = r; u.uMelt.value = melt; u.uFlash.value = flash; if (melt >= 1) this.m.visible = false; }
  hide() { this.m.visible = false; }
}

/* ================= a hail of arrows ================= */
/** A streak of light, tip at 0, one block along -z. */
const BOLT: Box[] = [[-0.06, -0.06, -0.14, 0.12, 0.12, 0.16, '*#fff6d8'], [-0.12, -0.03, -0.26, 0.24, 0.06, 0.14, '*#ffd36b'], [-0.03, -0.12, -0.26, 0.06, 0.24, 0.14, '*#ffd36b'], [-0.035, -0.035, -0.8, 0.07, 0.07, 0.6, '*#ffc04a'], [-0.09, -0.02, -1, 0.18, 0.04, 0.24, '*#d98a24'], [-0.02, -0.09, -1, 0.04, 0.18, 0.24, '*#d98a24']];
interface Bolt { on: boolean; t: number; d: number; stay: number; ax: number; ay: number; az: number; x: number; y: number; z: number; yaw: number; pitch: number; len: number; u: Unit | null }
/** Hundreds of them, in a single draw. They know where they end; on arrival the weapon is told. */
export class Hail {
  private list: Bolt[] = []; private swarm: Swarm; private at = 0;
  constructor(scene: THREE.Scene, private cap: number, private land: (x: number, y: number, z: number, u: Unit | null) => void) { this.swarm = new Swarm(scene, BOLT, cap, undefined, false); for (let i = 0; i < cap; i++) this.list.push({ on: false, t: 0, d: 1, stay: 0, ax: 0, ay: 0, az: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, len: 1, u: null }); }
  add(ax: number, ay: number, az: number, x: number, y: number, z: number, secs: number, u: Unit | null, len = 1.5) { const q = this.list[this.at]; this.at = (this.at + 1) % this.cap; const dx = x - ax, dy = y - ay, dz = z - az; q.on = true; q.t = 0; q.d = secs; q.stay = rnd(0.9, 0.35); q.ax = ax; q.ay = ay; q.az = az; q.x = x; q.y = y; q.z = z; q.yaw = Math.atan2(dx, dz); q.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); q.len = len * rnd(1.2, 0.85); q.u = u; }
  update(dt: number) { this.swarm.begin(); for (const q of this.list) { if (!q.on) continue; const was = q.t; q.t += dt; const u = q.t / q.d; if (u < 1) { const g = Math.min(1, u * 4); this.swarm.put(q.ax + (q.x - q.ax) * u, q.ay + (q.y - q.ay) * u, q.az + (q.z - q.az) * u, q.yaw, q.pitch, 0, 1.15 * g, 1.15 * g, q.len * 1.9 * g); continue; } if (was < q.d) this.land(q.x, q.y, q.z, q.u); const k = (q.t - q.d) / q.stay; if (k >= 1) { q.on = false; continue; } const s = 1 - fast(k) * k, sh = Math.sin(q.t * 70) * 0.05 * Math.max(0, 1 - k * 4); this.swarm.put(q.x, q.y - 0.12, q.z, q.yaw + sh, q.pitch + sh, 0, 0.9 * s, 0.9 * s, q.len * (0.3 + 0.7 * s)); } this.swarm.end(); }
}

/** Hurts many foes many times without a cloud of numbers: what one foe takes is gathered and told a few times a second. most = the most one foe can take each time. */
export class Tally {
  private m = new Map<Unit, number>(); private t = 0;
  constructor(private k: Kit, private every: number, private color: string) {}
  add(u: Unit, d: number) { this.m.set(u, (this.m.get(u) ?? 0) + d); }
  update(dt: number, most: number, spare = false) { if ((this.t -= dt) > 0) return; this.t = this.every; for (const [u, d] of this.m) if (!u.dead) this.k.sap(u, Math.min(d, most), this.color, spare); this.m.clear(); }
}
export const turn = (i: number) => (i * 2.39996) % TAU;

/* ================= fire on a chain ================= */
/** Cubes of flame that go from white to violet to soot, step by step and never in between. */
export class Embers {
  private m: THREE.InstancedMesh; private list: { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; d: number; s: number; up: number }[] = []; private at = 0; private ramp: THREE.Color[]; private o = new THREE.Object3D();
  constructor(scene: THREE.Scene, private cap: number, colors: readonly [string, number][]) { this.ramp = colors.map(([c, k]) => new THREE.Color(c).multiplyScalar(k)); this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), cap); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.m.count = 0; this.m.visible = false; this.m.setColorAt(0, this.ramp[0]); scene.add(this.m); for (let i = 0; i < cap; i++) this.list.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, d: 1, s: 0.1, up: 0 }); }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, secs: number, size: number, up = 5) { const q = this.list[this.at]; this.at = (this.at + 1) % this.cap; q.on = true; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.t = 0; q.d = secs; q.s = size; q.up = up; }
  update(dt: number) { let n = 0; const o = this.o, drag = Math.exp(-dt * 3.2); for (const q of this.list) { if (!q.on) continue; q.t += dt; const u = q.t / q.d; if (u >= 1) { q.on = false; continue; } q.vx *= drag; q.vz *= drag; q.vy = q.vy * drag + q.up * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const s = q.s * (u < 0.12 ? 0.6 + u * 3.3 : Math.ceil((1 - u) * 5) / 5); o.position.set(Math.round(q.x * 16) / 16, Math.round(q.y * 16) / 16, Math.round(q.z * 16) / 16); o.scale.setScalar(s); o.updateMatrix(); this.m.setMatrixAt(n, o.matrix); this.m.setColorAt(n, this.ramp[Math.min(this.ramp.length - 1, Math.floor(u * this.ramp.length))]); n++; } this.m.count = n; this.m.visible = n > 0; if (n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor!.needsUpdate = true; } }
}
/** A sheet of flame that hangs on a moving line and is blown back by its speed. The faster a link flies, the higher it burns. */
export class FireLine {
  private m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private pos: Float32Array; private tex: Float32Array; private was: THREE.Vector3[] = []; private wind: THREE.Vector3[] = []; private high: number[] = []; private fresh = true;
  constructor(scene: THREE.Scene, private n: number, colors: readonly [string, string, string, string]) {
    this.pos = new Float32Array(n * 6); this.tex = new Float32Array(n * 6); const idx: number[] = []; for (let i = 0; i < n; i++) { this.was.push(new THREE.Vector3()); this.wind.push(new THREE.Vector3(0, 1, 0)); this.high.push(0); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aT', new THREE.BufferAttribute(this.tex, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); const C = colors.map(c => new THREE.Color(c));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uTime: uniforms.uTime, uC0: { value: C[0] }, uC1: { value: C[1] }, uC2: { value: C[2] }, uC3: { value: C[3] } }, vertexShader: 'attribute vec3 aT;varying vec3 vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vT;uniform float uK,uTime;uniform vec3 uC0,uC1,uC2,uC3;${NOISE}
        void main(){float H=max(vT.z,.05);vec2 q=floor(vec2(vT.x,vT.y*H)*13.)/13.;float v=q.y/H,n=vn(vec2(q.x*2.6,q.y*2.2-uTime*8.))*.6+vn(vec2(q.x*6.5,q.y*4.6-uTime*15.))*.4;
          float f=(1.-v)*1.2+(n-.5)*1.75-.36-(1.-uK)*.5;if(f<0.)discard;vec3 c=f>.72?uC3:f>.44?uC2:f>.17?uC1:uC0;gl_FragColor=vec4(c,1.);}` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 4; scene.add(this.m);
  }
  reset() { this.fresh = true; this.m.visible = false; }
  /** standing on the ground instead: points and heights, straight up; a height of 0 breaks the line */
  stand(P: readonly { x: number; y: number; z: number; h: number; l: number }[], k: number) { let any = false; for (let i = 0; i < this.n; i++) { const p = P[Math.min(i, P.length - 1)], h = p ? p.h : 0, a = i * 6; if (!p) { this.m.visible = false; return; } any ||= h > 0.03; this.pos[a] = this.pos[a + 3] = p.x; this.pos[a + 1] = p.y; this.pos[a + 4] = p.y + h; this.pos[a + 2] = this.pos[a + 5] = p.z; this.tex[a] = this.tex[a + 3] = p.l; this.tex[a + 1] = 0; this.tex[a + 4] = 1; this.tex[a + 2] = this.tex[a + 5] = h; } this.m.visible = any; if (!any) return; this.m.material.uniforms.uK.value = k; this.m.geometry.attributes.position.needsUpdate = true; this.m.geometry.attributes.aT.needsUpdate = true; }
  /** k: how hard it burns, 0..1.3; calls out(x,y,z,speed) for every link that moves fast, for sparks */
  update(P: readonly THREE.Vector3[], dt: number, k: number, out?: (x: number, y: number, z: number, vx: number, vy: number, vz: number, v: number) => void) {
    if (k < 0.03 || dt <= 0) { this.m.visible = false; return; } const e = Math.min(1, dt * 14); let L = 0; for (let i = 0; i < this.n; i++) {
      const p = P[i], w = this.was[i], W = this.wind[i]; let vx = (p.x - w.x) / dt, vy = (p.y - w.y) / dt, vz = (p.z - w.z) / dt; if (this.fresh) vx = vy = vz = 0; w.copy(p); const v = Math.hypot(vx, vy, vz), b = Math.min(1, v / 14) / (v || 1); W.x += (-vx * b * 1.15 - W.x) * e; W.y += (0.75 - vy * b * 0.5 - W.y) * e; W.z += (-vz * b * 1.15 - W.z) * e; const end = Math.min(1, i / 2.5), want = k * end * (0.5 + 1.15 * Math.min(1, v / 15)); this.high[i] += (want - this.high[i]) * e; const h = this.high[i], l = W.length() || 1; if (i) L += p.distanceTo(P[i - 1]);
      const a = i * 6; this.pos[a] = p.x - (W.x / l) * 0.06; this.pos[a + 1] = p.y - (W.y / l) * 0.06; this.pos[a + 2] = p.z - (W.z / l) * 0.06; this.pos[a + 3] = p.x + (W.x / l) * h; this.pos[a + 4] = p.y + (W.y / l) * h; this.pos[a + 5] = p.z + (W.z / l) * h; this.tex[a] = this.tex[a + 3] = L; this.tex[a + 1] = 0; this.tex[a + 4] = 1; this.tex[a + 2] = this.tex[a + 5] = h; if (out && i) out(p.x, p.y, p.z, vx, vy, vz, v); }
    this.fresh = false; this.m.visible = true; this.m.material.uniforms.uK.value = Math.min(1, k); this.m.geometry.attributes.position.needsUpdate = true; this.m.geometry.attributes.aT.needsUpdate = true;
  }
}
