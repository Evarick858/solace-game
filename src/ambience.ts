// Weather and small life around the hero. Every speck is a coloured box in one of seven instanced meshes, so all of this costs seven draw calls at most.
import * as THREE from 'three';
import type { Game, Sfx, WeatherId } from './api';
import { B, Biome, CS, H, WATER_Y, clamp, inAbyss, smooth } from './world';
import { SKY_N, uniforms } from './pixel';
import { Fall } from './fall';
import { SeasonId, blend, seasonAt } from './seasons';
import { localWeather, pickWeather, WEATHERS } from './weather';
export { weatherEffect } from './weather';

const cube = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), TAU = Math.PI * 2;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
const cols = (...l: string[]) => l.map(c => new THREE.Color(c));

export type CloudKind = 'solid' | 'flat' | 'glow' | 'soft' | 'add' | 'halo' | 'mist';
const card = new THREE.PlaneGeometry(1, 1);
/** square glows that face the camera and fade toward the rim in a few hard steps */
const cardMat = (light: boolean) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: 'varying vec2 vF;varying vec3 vC;void main(){vC=instanceColor;vF=position.xy*2.;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));gl_Position=projectionMatrix*c;}',
  fragmentShader: `varying vec2 vF;varying vec3 vC;void main(){vec2 a=abs(vF);float d=${light ? 'max(max(a.x,a.y),(a.x+a.y)*.72)' : 'max(a.x,a.y)'},f=1.-d;if(f<=0.)discard;f=ceil(f*${light ? '4.' : '3.'})/${light ? '4.' : '3.'};gl_FragColor=${light ? 'vec4(vC*f*f,1.)' : 'vec4(vC,f*.42)'};}`,
});
/** Boxes that are drawn again from scratch every frame: begin(), add(...) as often as you like, end().
 *  solid = lit, gets outlines; flat = lit, no outlines; glow = full bright; soft = see-through; add = light (fade it by darkening the colour); halo = a stepped square of light; mist = the same as a dull puff. */
export class Cloud {
  mesh: THREE.InstancedMesh; n = 0; private m: Float32Array; private c: Float32Array;
  constructor(scene: THREE.Scene, kind: CloudKind, private max: number) {
    const o = { transparent: kind !== 'solid', depthWrite: kind === 'solid' };
    const round = kind === 'halo' || kind === 'mist', mat = round ? cardMat(kind === 'halo') : kind === 'solid' || kind === 'flat' ? new THREE.MeshLambertMaterial(o) : new THREE.MeshBasicMaterial({ ...o, opacity: kind === 'soft' ? 0.45 : 1, blending: kind === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending });
    const e = this.mesh = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(round ? card : cube, mat, max); e.frustumCulled = false; e.renderOrder = kind === 'solid' ? 0 : kind === 'add' || kind === 'halo' ? 4 : 3; e.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    e.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); e.instanceColor.setUsage(THREE.DynamicDrawUsage); e.count = 0; e.visible = false;
    this.m = e.instanceMatrix.array as Float32Array; this.c = e.instanceColor.array as Float32Array; scene.add(e);
  }
  begin() { this.n = 0; }
  /** centre, size, colour, brightness, then turn (y), pitch (x) and roll (z) */
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, k = 1, ry = 0, rx = 0, rz = 0) {
    if (this.n >= this.max) return; const i = this.n++, a = this.m, j = i * 16;
    if (ry || rx || rz) M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(w, h, d)).toArray(a, j);
    else { a.fill(0, j, j + 16); a[j] = w; a[j + 5] = h; a[j + 10] = d; a[j + 12] = x; a[j + 13] = y; a[j + 14] = z; a[j + 15] = 1; }
    this.c[i * 3] = c.r * k; this.c[i * 3 + 1] = c.g * k; this.c[i * 3 + 2] = c.b * k;
  }
  end() {
    const e = this.mesh, n = e.count = this.n; e.visible = n > 0; if (!n) return;
    const a = e.instanceMatrix, c = e.instanceColor!; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true;
  }
}

/* ---------- birds, shared with the beacon show ---------- */
interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; st: 0 | 1 | 2; t: number; c: number; tx: number; ty: number; tz: number }
const FEATHER = cols('#e8dcc8', '#6d86b8', '#d8745a', '#8b6b58'), WING = cols('#c9b9a0', '#4f6596', '#a94f43', '#6b4f42'), BEAK = cols('#f0a63c')[0], INK = cols('#22202e')[0];
export class Birds {
  l: Bird[] = [];
  /** birds that burst up and away from a point */
  launch(x: number, y: number, z: number, n: number) { for (let i = 0; i < n && this.l.length < 26; i++) { const a = (i / n) * TAU + Math.random(), v = rnd(2.5, 5); this.l.push({ x: x + Math.sin(a) * 0.8, y: y + Math.random(), z: z + Math.cos(a) * 0.8, vx: Math.sin(a) * v, vy: rnd(3.5, 6), vz: Math.cos(a) * v, yaw: a, st: 1, t: Math.random() * 3, c: i % 4, tx: 0, ty: 0, tz: 0 }); } }
  /** one bird that glides in and lands */
  arrive(x: number, y: number, z: number, c: number) { const a = Math.random() * TAU; this.l.push({ x: x - Math.sin(a) * 14, y: y + 10, z: z - Math.cos(a) * 14, vx: 0, vy: 0, vz: 0, yaw: a, st: 2, t: Math.random() * 3, c, tx: x, ty: y, tz: z }); }
  scare(hx: number, hz: number, r: number): number {
    let n = 0; for (const b of this.l) if (b.st !== 1 && Math.hypot(b.x - hx, b.z - hz) < r) { const a = Math.atan2(b.x - hx, b.z - hz) + rnd(-0.5, 0.5); b.st = 1; b.vx = Math.sin(a) * 4; b.vz = Math.cos(a) * 4; b.vy = rnd(3, 5); b.yaw = a; n++; }
    return n;
  }
  update(dt: number, o: Cloud, fy: number) {
    for (let i = this.l.length - 1; i >= 0; i--) {
      const b = this.l[i]; b.t += dt; let flap = 0, dip = 0;
      if (b.st === 1) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy += (2.6 - b.vy) * dt; b.vx *= 1 + dt * 0.35; b.vz *= 1 + dt * 0.35; flap = Math.sin(b.t * 26) * 0.9; if (b.y > fy + 17) { this.l.splice(i, 1); continue; } }
      else if (b.st === 2) { const dx = b.tx - b.x, dy = b.ty - b.y, dz = b.tz - b.z, d = Math.hypot(dx, dy, dz), v = Math.min(1, (Math.min(6.5, d * 2 + 0.6) * dt) / (d || 1)); b.x += dx * v; b.y += dy * v; b.z += dz * v; flap = d < 3 ? Math.sin(b.t * 28) * 0.9 : 0.15 + Math.sin(b.t * 5) * 0.1; if (d < 0.08) { b.st = 0; b.y = b.ty; } }
      else { const k = b.t % 3.4; dip = k < 1 ? Math.max(0, Math.sin(k * 19)) : 0; if (k > 2.2 && k < 2.35) { b.x += Math.sin(b.yaw) * dt * 2; b.z += Math.cos(b.yaw) * dt * 2; b.y = b.ty + Math.sin((k - 2.2) / 0.15 * Math.PI) * 0.12; } else b.y = b.ty; if (k > 3.3) b.yaw += dt * rnd(-14, 14); }
      this.draw(o, b, flap, dip);
    }
  }
  private draw(o: Cloud, b: Bird, flap: number, dip: number) {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), y = b.y + 0.16, F = FEATHER[b.c], W = WING[b.c], at = (f: number, u: number, w: number, h: number, d: number, k: THREE.Color) => o.add(b.x + s * f, y + u, b.z + c * f, w, h, d, k, 1, b.yaw);
    at(0, 0, 0.2, 0.19, 0.32, F); at(-0.23, 0.03, 0.12, 0.06, 0.2, W); at(0.19 + dip * 0.05, 0.14 - dip * 0.2, 0.17, 0.17, 0.17, F); at(0.31 + dip * 0.04, 0.12 - dip * 0.24, 0.06, 0.06, 0.09, BEAK); at(0.2 + dip * 0.05, 0.17 - dip * 0.2, 0.185, 0.05, 0.05, INK);
    const fly = b.st !== 0, w = fly ? 0.34 : 0.05;
    for (const q of [-1, 1]) { const r = fly ? flap * q : 0, off = 0.1 + (w / 2) * Math.cos(r); o.add(b.x + c * off * q, y + 0.04 + (fly ? Math.sin(flap) * w * 0.5 : 0), b.z - s * off * q, w, fly ? 0.05 : 0.13, 0.22, W, 1, b.yaw, 0, r); }
  }
}

/* ---------- a field of drifting specks that wraps around the hero ---------- */
class Field {
  x: Float32Array; y: Float32Array; z: Float32Array; a: Float32Array; s: Float32Array; f: Float32Array;
  constructor(public n: number, public r: number) { const m = () => new Float32Array(n); this.x = m(); this.y = m(); this.z = m(); this.a = m(); this.s = m(); this.f = m(); for (let i = 0; i < n; i++) { this.x[i] = rnd(-r, r); this.z[i] = rnd(-r, r); this.y[i] = -99; this.a[i] = Math.random() * TAU; } }
  /** keep inside the square around the hero; true when it jumped to the other side */
  wrap(i: number, hx: number, hz: number): boolean { const r = this.r, d = r * 2; let j = false; if (Math.abs(this.x[i] - hx) > r) { this.x[i] = hx + ((((this.x[i] - hx + r) % d) + d) % d) - r; j = true; } if (Math.abs(this.z[i] - hz) > r) { this.z[i] = hz + ((((this.z[i] - hz + r) % d) + d) % d) - r; j = true; } return j; }
  /** ease the size in or out, so amounts change without popping */
  size(i: number, amount: number, dt: number) { const to = i < this.n * amount ? 1 : 0; return (this.s[i] += clamp(to - this.s[i], -dt * 1.2, dt * 1.2)); }
}

interface Speck { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; d: number; s: number; c: THREE.Color; g: number; f: number }
interface Ring { x: number; y: number; z: number; t: number; d: number; r: number; k: number }
interface Fly { x: number; y: number; z: number; tx: number; ty: number; tz: number; t: number; rest: number; yaw: number; c: number; s: number }
type Ground = 'grass' | 'stone' | 'sand' | 'snow' | 'wood';
const GROUND: Ground[] = []; for (const [k, v] of Object.entries(B)) GROUND[v as number] = /sand/.test(k) ? 'sand' : /snow|^ice$/.test(k) ? 'snow' : /plank|wood|thatch|log|bark|bamboo|shroom|timber/.test(k) ? 'wood' : /grass|forest|dirt|soil|moss|leaf|leaves|turf|mud|hedge/.test(k) ? 'grass' : 'stone';

const LEAF = cols('#e0a13c', '#c8622f', '#8cb84a', '#d8c04e'), BUTTER = cols('#ffd34f', '#7ec8ff', '#ff9ac0', '#fff3dc'), WHITE = cols('#ffffff')[0], RAIN = cols('#bfe0f5')[0], RING = cols('#8fc8d8')[0], POLLEN = cols('#fff0a8')[0], DUST = cols('#a9a3c4')[0],
  FIRE = cols('#d8ff6a')[0], FIRE2 = cols('#7fae2c')[0], SAND = cols('#fffaf0', '#b98a4c'), SNOW = cols('#ffffff', '#a9c4ea'), ASH = cols('#4c4560', '#2f2a40', '#6a6284'), EMBER = cols('#b56bff', '#ff8a4a'), WISP = cols('#120a24', '#1d1138'), EYE = cols('#d9a6ff')[0], BOLT = cols('#fffbe0')[0], BOLT2 = cols('#6a7cff')[0], WEED = cols('#a07a45', '#7d5c34'),
  FISH = cols('#ff9a5c', '#9fc3d8', '#f2d06a'), PUFF: Record<Ground, THREE.Color[]> = { grass: cols('#a3b566', '#8a7a52'), stone: cols('#a9acb8'), sand: cols('#f0d9a0', '#dcbc80'), snow: cols('#ffffff', '#dfeaf6'), wood: cols('#cfa673') }, PRINT: Partial<Record<Ground, THREE.Color>> = { sand: cols('#b9955a')[0], snow: cols('#a3b8d6')[0] };

const FLAKE = new THREE.Color(), PETALS = cols('#ffb0cb', '#fff1f4', '#ff8fb4', '#ffd0e0'), FALL = cols('#e0a13c', '#c8622f', '#b8433a', '#d8b04e'), HAIL = cols('#f4fbff', '#c4dcf2'), GUST = cols('#f3f7ff')[0], WHITE2 = cols('#dbe7f7')[0], CINDER = cols('#ff7a2c', '#ffb04a'), GREY = cols('#6d6670', '#4b4550', '#8d868c'),
  SPORE = cols('#6ff0d0', '#b8ff8a', '#ff9ae0'), GLINT = cols('#d8f4ff', '#c9b0ff')[0], GNAT = cols('#2a2a30')[0], VEIL = cols('#7ff0ff', '#c8a0ff', '#fff0c0'), STAR = cols('#fff4d0', '#a8e4ff', '#e0b8ff'), SEED = cols('#ffffff')[0], WINGS = cols('#3d4660', '#59637e');
/* ---------- a map of the columns around the hero, for the shader: height of the highest block, warmth, and how the year shows there ---------- */
/** [how strongly the seasons colour the green, how well snow lies] */
const CLIME: Record<Biome, [number, number]> = { meadow: [1, 1], forest: [1, 1], blossom: [0.75, 1], marsh: [0.85, 1], savanna: [0.45, 0.3], jungle: [0.3, 0], glowwood: [0.4, 0.75], crystal: [0.5, 0.9], ash: [0.12, 0], desert: [0.12, 0], snow: [0.55, 1], grave: [0.16, 0.9] };
class SkyMap {
  private data = new Uint8Array(SKY_N * SKY_N * 4); private tex = new THREE.DataTexture(this.data, SKY_N, SKY_N); private kx = new Int32Array(SKY_N * SKY_N).fill(1e9); private kz = new Int32Array(SKY_N * SKY_N).fill(1e9); private row = 0; private hx = 1e9; private hz = 1e9;
  constructor(private g: Game) { this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true; uniforms.uSky.value = this.tex; }
  /** a few rows per frame; everything after a jump */
  update() {
    const N = SKY_N, h = this.g.hero.pos, X0 = Math.floor(h.x) - N / 2, Z0 = Math.floor(h.z) - N / 2, w = this.g.world, d = this.data, jump = Math.abs(X0 - this.hx) + Math.abs(Z0 - this.hz) > 12; let news = false; if (jump) { this.hx = X0; this.hz = Z0; } else { this.hx += clamp(X0 - this.hx, -2, 2); this.hz += clamp(Z0 - this.hz, -2, 2); }
    const L = uniforms.uLamp.value, me = uniforms.uLumi.value;
    for (let k = jump ? N : 4; k > 0; k--) {
      const tz = (this.row = (this.row + 1) % N), z = Z0 + ((((tz - Z0) % N) + N) % N), cz = Math.floor(z / CS); let cx = 1e9, bl: Uint8Array | null = null;
      for (let i = 0; i < N; i++) {
        const x = X0 + i, tx = ((x % N) + N) % N, c = Math.floor(x / CS), t = tz * N + tx, o = t * 4; if (c !== cx) { cx = c; bl = w.chunk(cx, cz).blocks; }
        let y = H - 1, at = (y * CS + z - cz * CS) * CS + x - cx * CS; while (y >= 0 && !bl![at]) { y--; at -= CS * CS; } y++;
        let heat = 0; for (let j = 0; j < L.length; j++) { const q = L[j]; if (q.w <= 0 || Math.abs(q.x - x) > 9 || Math.abs(q.z - z) > 9) continue; if ((Math.abs(q.x - me.x) < 0.1 && Math.abs(q.z - me.z) < 0.1) || (Math.abs(q.x - h.x) < 0.3 && Math.abs(q.z - h.z) < 0.3)) continue; heat = Math.max(heat, 1 - Math.hypot(q.x - x - 0.5, q.z - z - 0.5) / (q.w * 0.62)); }
        const hb = clamp(heat, 0, 1) * 255 | 0; if (d[o] !== y || Math.abs(d[o + 1] - hb) > 6) { d[o] = y; d[o + 1] = hb; news = true; }
        if (this.kx[t] !== x || this.kz[t] !== z) { this.kx[t] = x; this.kz[t] = z; const q = CLIME[w.biome(x, z)] ?? CLIME.meadow; d[o + 2] = q[0] * 255; d[o + 3] = q[1] * 255; news = true; }
      }
    }
    if (news) this.tex.needsUpdate = true;
  }
  /** snow can lie here: 0..1 */
  lies(x: number, y: number, z: number) { const o = ((((Math.floor(z) % SKY_N) + SKY_N) % SKY_N) * SKY_N + (((Math.floor(x) % SKY_N) + SKY_N) % SKY_N)) * 4; return y > this.data[o] - 0.95 ? this.data[o + 3] / 255 - this.data[o + 1] / 255 : 0; }
}

/** The colour of the air in each weather: thickness, clear radius, streaks. */
const HAZE: [WeatherId, number, number, number, string][] = [['fog', 0.8, 8, 0, '#a9b6c4'], ['blizzard', 0.74, 7, 1, '#9db0ce'], ['sandstorm', 0.72, 7, 0.9, '#cf9a56'], ['snowfall', 0.3, 8, 0.1, '#b4c2d8'], ['ashfall', 0.62, 5, 0.1, '#6e5450'], ['storm', 0.42, 7, 0.25, '#56667e'], ['rain', 0.2, 9, 0, '#8296ab'], ['hail', 0.25, 8, 0.1, '#93a6bc'], ['spores', 0.5, 5, 0, '#4a9c92'], ['heat', 0.16, 9, 0, '#f0c890']];
const HAZE_C = HAZE.map(h => new THREE.Color(h[4])), AIR: [Biome, number, THREE.Color][] = [['jungle', 0.26, new THREE.Color('#9cc4a4')], ['marsh', 0.36, new THREE.Color('#93a48f')], ['glowwood', 0.22, new THREE.Color('#5d8fae')], ['ash', 0.2, new THREE.Color('#7a5a58')], ['grave', 0.42, new THREE.Color('#8fa59c')]];
/** What the light does: [red, green, blue] on the whole picture, and how much sun is left. */
const GRADE: Partial<Record<WeatherId, [number, number, number, number]>> = { rain: [0.93, 0.98, 1.04, 0.85], storm: [0.8, 0.88, 1, 0.6], fog: [0.98, 1, 1.02, 0.5], snowfall: [0.84, 0.9, 1.02, 0.7], blizzard: [0.72, 0.8, 0.95, 0.45], hail: [0.9, 0.96, 1.05, 0.65], sandstorm: [1.12, 0.96, 0.72, 0.6], heat: [1.16, 1.03, 0.8, 1.1], petals: [1.07, 0.97, 1.03, 1], spores: [0.78, 0.98, 0.98, 0.75], ashfall: [0.98, 0.76, 0.7, 0.55], rainbow: [1.03, 1.02, 1, 1.05], starshower: [0.98, 1, 1.1, 1], aurora: [0.95, 1.02, 1.05, 1] };
const LIGHT: Record<SeasonId, [number, number, number]> = { spring: [1.02, 1.03, 0.98], summer: [1.07, 1.02, 0.9], autumn: [1.08, 0.98, 0.88], winter: [0.94, 0.98, 1.07], starveil: [0.92, 0.94, 1.12] };
const BIOMES: Biome[] = ['meadow', 'forest', 'desert', 'snow', 'blossom', 'jungle', 'marsh', 'savanna', 'glowwood', 'crystal', 'ash', 'grave'];
export type Weather = WeatherId;
export class Ambience {
  weather: Weather = 'clear'; private left = rnd(110, 200); private wet = 0; private blow = 0; private gust = 0; private gustT = 5; private w = Object.fromEntries(BIOMES.map(b => [b, 0])) as Record<Biome, number>; /** how much of each weather is in the air */ private on = Object.fromEntries(WEATHERS.map(w => [w, w === 'clear' ? 1 : 0])) as Record<WeatherId, number>; private held = false; private land: Biome = 'meadow'; private fitT = 1; private lay = 0; private harsh = 0; private sky2: SkyMap; private sun: THREE.Light | null = null; private dome: THREE.Light | null = null; private year: Record<SeasonId, number> = { spring: 1, summer: 0, autumn: 0, winter: 0, starveil: 0 }; private dark = 0; private under = 0; private roof = 0; /** nothing falls through this height while the hero is indoors */ private lid = 1e9; private t = 0;
  private clouds: Cloud[]; private solid: Cloud; private flat: Cloud; private glow: Cloud; private soft: Cloud; private add: Cloud; private halo: Cloud; private mist: Cloud; private flash = new THREE.AmbientLight('#cdd8ff', 0); private flashT = 0; private boomT = 0; private boomV = 0; private strikeT = 14;
  private rain = new Field(310, 14); private snow = new Field(300, 15); private hail = new Field(110, 13); private leaves = new Field(150, 14); private motes = new Field(110, 13); private flies = new Field(34, 13); private streaks = new Field(96, 15); private ash = new Field(120, 13); private stars: { x: number; y: number; z: number; t: number; c: THREE.Color }[] = []; private starT = 1; private geese: { x: number; y: number; z: number; t: number } | null = null; private geeseT = 6; private breathT = 1; private share = new Float32Array(8); private wisps = new Field(8, 14);
  private specks: Speck[] = []; private rings: Ring[] = []; private prints: { x: number; y: number; z: number; yaw: number; t: number; c: THREE.Color }[] = []; private bolts: { p: number[]; t: number }[] = [];
  private butter: Fly[] = []; private birds = new Birds(); private flockT = 3; private fishT = 5; private fish: { x: number; z: number; yaw: number; t: number; c: number } | null = null; private weed: { x: number; y: number; z: number; vy: number; t: number } | null = null;
  private foot = 0; private side = 1; private air = false; private swimT = 0; private dripT = 1; private first = true;

  /** the far layers: what falls everywhere you can see. The fields above only add splashes and near flakes. */ private rainAll: Fall; private snowAll: Fall; private hailAll: Fall;
  constructor(private g: Game) {
    this.rainAll = new Fall(g, 3600, { len: 0.75, wide: 0.022, colour: '#bfe0f5', alpha: 0.5, sway: 0 }); this.snowAll = new Fall(g, 2200, { len: 0, wide: 0.055, colour: '#f4f8ff', alpha: 0.9, sway: 0.5 }); this.hailAll = new Fall(g, 700, { len: 0.16, wide: 0.05, colour: '#e8f4ff', alpha: 0.95, sway: 0 });
    const s = g.scene; this.solid = new Cloud(s, 'solid', 200); this.flat = new Cloud(s, 'flat', 560); this.sky2 = new SkyMap(g); this.glow = new Cloud(s, 'glow', 640); this.soft = new Cloud(s, 'soft', 420); this.add = new Cloud(s, 'add', 330); this.halo = new Cloud(s, 'halo', 130); this.mist = new Cloud(s, 'mist', 80); s.add(this.flash); this.clouds = [this.solid, this.flat, this.glow, this.soft, this.add, this.halo, this.mist];
    for (let i = 0; i < 10; i++) this.butter.push({ x: 0, y: -99, z: 0, tx: 0, ty: 0, tz: 0, t: 0, rest: 0, yaw: 0, c: i % 4, s: 0 });
  }

  /** Change the weather now; it still fades in softly. Anything held for very long (the creative menu) stays whatever the land and the hour say. */
  setWeather(w: WeatherId, secs = this.lasts(w)) { this.weather = w; this.left = secs; this.held = secs > 1e5; }
  private lasts(w: WeatherId) { return w === 'clear' ? rnd(90, 200) : w === 'rainbow' ? rnd(35, 55) : w === 'aurora' || w === 'starshower' ? rnd(90, 160) : w === 'blizzard' || w === 'sandstorm' || w === 'hail' ? rnd(40, 80) : rnd(60, 130); }

  private top(x: number, z: number) { return this.g.world.floorAt(x, H, z); }
  private water(x: number, z: number) { return this.g.world.isWater(Math.floor(x), Math.floor(z)); }
  private speck(x: number, y: number, z: number, vx: number, vy: number, vz: number, d: number, s: number, c: THREE.Color, g = 9, f = y - 0.1) { if (this.specks.length < 130) this.specks.push({ x, y, z, vx, vy, vz, t: 0, d, s, c, g, f }); }
  private ring(x: number, y: number, z: number, r: number, d: number, k = 1) { if (this.rings.length < 60) this.rings.push({ x, y, z, t: 0, d, r, k }); }

  /** 0..1: inside a lair the weather holds its breath */ hush = 0;
  update(dt: number) {
    const g = this.g, h = g.hero.pos; if (!(dt >= 0)) return; this.t += dt; const dream = !!g.dreaming || inAbyss(h.x, h.z);
    const first = this.first, ease = first ? 1 : Math.min(1, dt * 0.7); this.first = false;
    let b: Biome = 'meadow'; try { b = g.world.biome(Math.floor(h.x), Math.floor(h.z)); } catch { /* world not ready */ } this.land = b;
    for (const k of BIOMES) this.w[k] += ((k === b ? 1 : 0) - this.w[k]) * ease; const W = this.w, Y = this.year = g.seasons ?? blend(1, 0.4);
    this.dark += (g.dark(h.x, h.z) - this.dark) * Math.min(1, ease * 1.6); this.under += ((g.underground > 0.5 || dream ? 1 : 0) - this.under) * Math.min(1, dt * 3); if (dream) this.under = 1;
    const c = g.world.ceilingAt(h.x, h.y, h.z), inside = c !== null && c !== undefined && c < H; this.roof += ((inside ? 1 : 0) - this.roof) * Math.min(1, dt * 4); this.lid = inside ? h.y + 2.4 : 1e9;
    this.sky(dt, first); if (!dream) this.sky2.update(); this.paint(dt, first, dream);
    for (const c of this.clouds) c.begin(); if (dream) { this.doRain(0, 0); this.doHail(0, 0); this.snowAll.update(0, 0, 0, 0, 0, 0, 0); this.doFeet(); this.doSpecks(dt); for (const c of this.clouds) c.end(); return; }
    const open = 1 - this.under, still = open * (1 - Math.min(1, this.hush * 1.6)), live = (1 - this.dark) * still, day = 1 - g.night, on = this.on, calm = 1 - this.harsh, mild = W.meadow + W.forest + W.blossom, green = mild + W.marsh + W.jungle * 0.8, warm = 1 - Y.winter * (1 - W.jungle);
    this.doRain(dt, (g.rain / (1 - this.roof * 0.6)) * open); this.doHail(dt, on.hail * still); this.doSnow(dt, Math.max(W.snow * 0.2, Y.winter * mild * 0.1, on.snowfall * 0.75, on.blizzard) * still);
    this.doGusts(dt, open, Math.max(on.sandstorm, W.desert * (0.05 + this.gust * 0.4)), on.blizzard, on.wind * 0.34 + (W.crystal + W.savanna) * this.gust * 0.12, on.ashfall * 0.12);
    this.doLeaves(dt, live, ((W.forest + W.jungle * 0.6) * (0.15 + Y.autumn * 0.42) + (W.meadow + W.blossom + W.marsh) * (0.02 + Y.autumn * 0.24) + on.wind * green * 0.16) * (1 - Y.winter * 0.8) + W.savanna * 0.06, on.petals * 0.45 + W.blossom * 0.1 * warm + Y.spring * mild * 0.015);
    // what floats about: pollen, dandelion seeds, cave dust, spores, glitter, gnats, Starveil light, embers
    const s = this.share; s[0] = (W.meadow + W.blossom + W.savanna + W.forest * 0.5) * live * day * calm * 0.34 * warm; s[1] = Y.summer * (W.meadow + W.savanna * 0.5 + W.blossom * 0.6) * live * day * calm * 0.3; s[2] = dream ? 0 : this.under * 0.32; s[3] = (on.spores * 0.75 + W.glowwood * 0.36 + W.marsh * 0.06 * g.night) * open; s[4] = (W.crystal * (0.3 + on.wind * 0.4) + W.snow * calm * day * 0.12) * open; s[5] = (W.marsh * 0.22 + W.jungle * 0.14 + Y.summer * W.marsh * 0.1) * live * calm * warm; s[6] = Y.starveil * open * (0.18 + 0.5 * g.night) * (1 - this.dark * 0.6); s[7] = W.ash * open * (0.16 + 0.25 * on.ashfall); this.doMotes(dt);
    this.doFlies(dt, (mild * (0.3 + Y.summer * 0.7 + Y.spring * 0.25) + W.jungle * 0.5 + W.marsh * 0.8 + W.glowwood) * live * clamp(g.night * 1.6 - 0.6, 0, 1) * calm * warm); this.doButter(dt, Math.round((W.meadow + W.blossom + W.jungle * 0.7 + W.savanna * 0.4 + W.forest * 0.4) * live * day * calm * (Y.spring * 10 + Y.summer * 7 + Y.autumn * 3 + Y.starveil * 6) + W.glowwood * live * 5));
    this.doDark(dt, clamp(this.dark * 2 - 0.9, 0, 1) * open, on.ashfall * open); this.doBirds(dt, live * day * calm * (1 - (W.desert + W.ash + W.crystal) * 0.8) * (1 - Y.winter * 0.5 * (1 - W.jungle))); this.doGeese(dt, Y.autumn * mild * live * day * calm); this.doStars(dt, on.starshower * open * clamp(g.night * 1.5, 0, 1)); this.doBreath(dt, open); this.doDrips(dt, W.jungle * open * (0.35 + g.rain));
    this.doWater(dt); this.doFeet(); this.doSpecks(dt); this.doBolts(dt);
    for (const c of this.clouds) c.end();
  }

  /* ---------- weather ---------- */
  private next(w: WeatherId): WeatherId { // after a shower the sky clears, sometimes with a rainbow
    const g = this.g, wet = w === 'rain' || w === 'storm' || w === 'hail'; if (g.season === 'starveil' && g.night > 0.5) return pickWeather(this.land, g.season, g.night); if (wet && g.night < 0.3 && this.year.winter < 0.5 && Math.random() < 0.45) return 'rainbow'; if (w !== 'clear' && Math.random() < 0.7) return 'clear'; return pickWeather(this.land, g.season, g.night, g.ended);
  }
  private sky(dt: number, first: boolean) {
    const g = this.g, on = this.on; if ((this.left -= dt) <= 0) this.setWeather(this.next(this.weather));
    if (!this.held && (this.fitT -= dt) < 0) { this.fitT = 1.5; if (this.w[this.land] > 0.55) { const w = localWeather(this.weather, this.land, g.season, g.night); if (w !== this.weather) this.weather = w; } if (g.season === 'starveil' && g.night > 0.6 && this.weather !== 'aurora' && this.weather !== 'starshower') this.setWeather(Math.random() < 0.5 ? 'starshower' : 'aurora'); }
    const v = first ? 1 : dt / (this.held ? 2.5 : 8); for (const k of WEATHERS) on[k] += clamp((k === this.weather ? 1 : 0) - on[k], -v, v);
    this.wet = Math.min(1, on.rain * 0.65 + on.storm); this.harsh = clamp(this.wet + on.blizzard + on.hail + on.sandstorm + on.snowfall * 0.6 + on.ashfall * 0.7 + on.fog * 0.35, 0, 1); g.weather = this.weather; g.gale = on[this.weather] * (1 - this.under);
    const parched = this.held ? 0 : (this.w.desert + this.w.snow + this.w.ash) * 1.2 + this.w.savanna * 0.55; g.rain = clamp(this.wet * (1 - parched), 0, 1) * (1 - this.roof * 0.6) * (g.dreaming || inAbyss(g.hero.pos.x, g.hero.pos.z) ? 0 : 1);
    const wild = Math.max(this.wet, on.wind, on.blizzard, on.sandstorm); if ((this.gustT -= dt) < 0) { this.blow = this.blow > 0.5 ? 0 : 1; this.gustT = this.blow ? rnd(2.5, 5) : rnd(4, 11) * (1 - wild * 0.7); } this.gust += (this.blow - this.gust) * Math.min(1, dt * 1.6);
    if (on.storm > 0.72 && this.under < 0.5 && (this.strikeT -= dt) < 0) { // most lightning is only light and a late rumble, sometimes you see it land
      this.strikeT = rnd(11, 30); if (Math.random() < 0.4) { const a = Math.random() * TAU, r = rnd(8, 12); this.bolt(g.hero.pos.x + Math.sin(a) * r, g.hero.pos.z + Math.cos(a) * r); } else { this.flashT = 0.5; this.boomT = rnd(0.5, 1.8); this.boomV = 0.55; }
    }
    if (this.boomT > 0 && (this.boomT -= dt) <= 0) g.sfx('fx:thunder_far', this.boomV);
    this.flashT = Math.max(0, this.flashT - dt); const f = this.flashT; this.flash.intensity = f <= 0 || this.under > 0.5 ? 0 : (f > 0.42 || (f < 0.34 && f > 0.24) ? 3.4 : f * 2.4);
  }
  /** everything the shaders need to know about the year and the sky */
  private paint(dt: number, first: boolean, dream: boolean) {
    const g = this.g, U = uniforms, Y = this.year, on = this.on, real = dream ? 0 : 1, open = 1 - this.under, w = seasonAt(g.day, g.time); U.uSea.value.set(Y.spring, Y.summer, Y.autumn, Y.winter).multiplyScalar(real); U.uVeil.value = Y.starveil * real;
    const deep = Y.winter * (w.s.id === 'winter' ? 0.42 + 0.5 * smooth(0, 2.4, w.into) : 0.86), to = Math.min(1, Math.max(deep, on.snowfall * 0.45, on.blizzard * 0.7) + (on.snowfall * 0.1 + on.blizzard * 0.2) * Y.winter); this.lay = first ? to : this.lay + clamp(to - this.lay, -dt / 30, dt / (this.held ? 8 : 25)); if (Y.winter > 0.9 && this.lay < deep - 0.2) this.lay = deep;
    U.uSnow.value = this.lay * real; U.uWet.value = this.wet * real; U.uWind.value = real * open * clamp(on.wind * (0.45 + 0.55 * this.gust) + on.storm * 0.5 + on.blizzard * 0.9 + on.sandstorm * 0.8 + this.gust * 0.14, 0, 1.2);
    const night = g.night, F = U.uFog.value, C = U.uFogC.value; let clear = 1, sum = 0, rad = 0, st = 0, cr = 0, cg = 0, cb = 0; const mix = (d: number, r: number, s: number, c: THREE.Color) => { if (d < 0.004) return; clear *= 1 - d; sum += d; rad += r * d; st = Math.max(st, s); cr += c.r * d; cg += c.g * d; cb += c.b * d; };
    HAZE.forEach((q, i) => mix(q[1] * on[q[0]], q[2], q[3] * on[q[0]], HAZE_C[i])); for (const [b, d, c] of AIR) mix(d * this.w[b], 7, 0, c); const dawn = smooth(0.2, 0.27, g.time) * smooth(0.36, 0.29, g.time); mix((Y.autumn * 0.4 + Y.spring * 0.16) * dawn * (this.w.meadow + this.w.forest + this.w.marsh), 8, 0, HAZE_C[0]);
    { const p = g.hero.pos, S = g.world.sea(p.x, p.z); if (S > 0.05) mix(S * (0.08 + 0.5 * Math.max(dawn, smooth(0.35, 0.8, Math.sin(g.day * 2.3 + g.time * 4)))), 11, 0, HAZE_C[0]); } // banks of sea fog come and go
    if (sum > 0) { C.setRGB(cr / sum, cg / sum, cb / sum); F.set((1 - clear) * open * real * (1 - this.roof * 0.35), rad / sum, st, 0); } else F.x = 0; const v = 0.05 + this.gust * 0.05 + on.wind * 0.1 + on.storm * 0.2 + on.blizzard * 0.6 + on.sandstorm * 0.5; U.uFogV.value.x = (U.uFogV.value.x - v * dt) % 512; U.uFogV.value.y = (U.uFogV.value.y - v * dt * 0.35) % 512;
    U.uHeat.value = on.heat * (1 - night) * open * real; U.uAurora.value = Math.min(1, on.aurora + on.starshower * 0.3) * smooth(0.25, 0.8, night) * open * real * (1 - this.roof * 0.7); U.uBow.value = on.rainbow * (1 - night) * open * real;
    let r = 1, gr = 1, bl = 1, sun = 1; for (const k in GRADE) { const q = GRADE[k as WeatherId]!, a = on[k as WeatherId]; if (a <= 0) continue; r *= 1 + (q[0] - 1) * a; gr *= 1 + (q[1] - 1) * a; bl *= 1 + (q[2] - 1) * a; sun *= 1 + (q[3] - 1) * a; } for (const k in LIGHT) { const q = LIGHT[k as SeasonId], a = Y[k as SeasonId] * (1 - night * 0.5); r *= 1 + (q[0] - 1) * a; gr *= 1 + (q[1] - 1) * a; bl *= 1 + (q[2] - 1) * a; }
    const o = open * real; U.uTint.value.setRGB(1 + (r - 1) * o, 1 + (gr - 1) * o, 1 + (bl - 1) * o); if (!this.sun) for (const c of g.scene.children) { if ((c as THREE.DirectionalLight).isDirectionalLight) this.sun ??= c as THREE.Light; else if ((c as THREE.HemisphereLight).isHemisphereLight) this.dome ??= c as THREE.Light; }
    if (this.sun) this.sun.intensity *= 1 + (sun - 1) * o; if (this.dome) this.dome.intensity *= 1 + ((1 - sun) * 0.3 + this.lay * 0.12 + U.uAurora.value * 0.35 + Y.starveil * night * 0.3) * o; // game.ts sets both afresh every frame
  }
  /** a visible lightning strike with flash, thunder and a scorched splash */
  bolt(x: number, z: number) {
    const y = this.water(x, z) ? WATER_Y : this.top(x, z), p: number[] = []; let X = x, Z = z, k = y;
    while (k < y + 17) { const n = rnd(0.7, 1.7); const a = Math.random() * TAU, s = rnd(0.4, 1.1), nx = X + Math.sin(a) * s, nz = Z + Math.cos(a) * s; for (let j = 0; j < 5; j++) p.push(X + (nx - X) * j / 5, k + (n * j) / 5, Z + (nz - Z) * j / 5, n / 5); if (k > y + 3 && Math.random() < 0.4) for (let j = 1; j < 6; j++) p.push(X - Math.sin(a) * j * 0.2, k - j * 0.2, Z - Math.cos(a) * j * 0.2, 0.16); X = nx; Z = nz; k += n; }
    this.bolts.push({ p, t: 0 }); this.flashT = 0.5; this.g.sfx('thunder', 1, x, z); this.ring(x, y + 0.05, z, 1.6, 0.4, 1.5); this.g.shake(0.18);
    for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, v = rnd(1, 3.5); this.speck(x, y + 0.2, z, Math.sin(a) * v, rnd(2, 5), Math.cos(a) * v, rnd(0.4, 0.8), 0.1, i % 3 ? ASH[2] : BOLT); }
  }
  private doBolts(dt: number) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i], p = b.p; b.t += dt; if (b.t > 0.32) { this.bolts.splice(i, 1); continue; } if (b.t > 0.1 && b.t < 0.15) continue; const k = 1 - b.t / 0.34;
      for (let j = 0; j < p.length; j += 4) { this.glow.add(p[j], p[j + 1] + p[j + 3] / 2, p[j + 2], 0.13 * k + 0.03, p[j + 3] + 0.1, 0.13 * k + 0.03, BOLT); this.add.add(p[j], p[j + 1] + p[j + 3] / 2, p[j + 2], 0.42, p[j + 3], 0.42, BOLT2, 0.6 * k); }
    }
  }
  private doRain(dt: number, amt: number) {
    this.rainAll.update(dt, amt < 0.02 ? 0 : amt, 19, 2.2 + this.on.storm * 3, 0.5, this.lid, 1 - this.g.night * 0.35);
    const f = this.rain, h = this.g.hero.pos, n = Math.min(f.n, Math.ceil(f.n * amt * 1.05)); if (amt < 0.02) return;
    for (let i = 0; i < n; i++) {
      if (f.wrap(i, h.x, h.z) || f.y[i] < -50) { f.f[i] = this.water(f.x[i], f.z[i]) ? WATER_Y : this.top(f.x[i], f.z[i]); if (f.y[i] < -50) f.y[i] = h.y + rnd(0, 13); }
      f.y[i] -= 19 * dt; f.x[i] += (2.2 + this.on.storm * 3) * dt;
      if (f.y[i] < f.f[i]) { // tiny crown of water where it lands
        const wet = f.f[i] === WATER_Y; if (f.f[i] > this.lid) { /* on the roof, which is cut away */ } else if (wet) this.ring(f.x[i], WATER_Y + 0.03, f.z[i], rnd(0.25, 0.5), 0.5, 0.7); else if (i % 2) { this.speck(f.x[i], f.f[i] + 0.05, f.z[i], rnd(-1, 1), rnd(1, 2), rnd(-1, 1), 0.22, 0.07, RAIN); }
        f.y[i] = h.y + rnd(9, 15); f.x[i] = h.x + rnd(-f.r, f.r); f.z[i] = h.z + rnd(-f.r, f.r); f.f[i] = this.water(f.x[i], f.z[i]) ? WATER_Y : this.top(f.x[i], f.z[i]);
      }
    }
  }
  private doHail(dt: number, amt: number) {
    this.hailAll.update(dt, amt < 0.02 ? 0 : amt, 17, 2.6, 0.4, this.lid, 1.1 - this.g.night * 0.4);
    const f = this.hail, h = this.g.hero.pos, n = Math.ceil(f.n * amt); if (amt < 0.02) return;
    for (let i = 0; i < n; i++) {
      if (f.wrap(i, h.x, h.z) || f.y[i] < -50) { f.f[i] = this.water(f.x[i], f.z[i]) ? WATER_Y : this.top(f.x[i], f.z[i]); if (f.y[i] < -50) f.y[i] = h.y + rnd(0, 13); } f.y[i] -= 17 * dt; f.x[i] += 2.6 * dt; const c = HAIL[i & 1], s = 0.1 + (i % 4) * 0.025;
      if (f.y[i] < f.f[i]) { if (f.f[i] < this.lid) { if (f.f[i] === WATER_Y) this.ring(f.x[i], WATER_Y + 0.03, f.z[i], 0.4, 0.5, 1); else this.speck(f.x[i], f.f[i] + 0.05, f.z[i], rnd(-1.2, 2), rnd(2.2, 4.4), rnd(-1.4, 1.4), rnd(0.6, 1.2), s, c, 13, f.f[i]); } f.y[i] = h.y + rnd(9, 15); f.x[i] = h.x + rnd(-f.r, f.r); f.z[i] = h.z + rnd(-f.r, f.r); f.f[i] = this.water(f.x[i], f.z[i]) ? WATER_Y : this.top(f.x[i], f.z[i]); }
      else if (f.f[i] < this.lid) this.flat.add(f.x[i], f.y[i], f.z[i], s, s * 1.5, s, c, 1.2, i, 0.4, 0.2);
    }
  }
  private doSnow(dt: number, amt: number) {
    const f = this.snow, h = this.g.hero.pos, bz = this.on.blizzard, push = 0.4 + this.gust * 0.8 + bz * (7 + this.gust * 4), fall = 1 + bz * 1.8, lum = 1.08 - this.g.night * 0.62; FLAKE.setRGB(1 - this.lay * 0.72, 1 - this.lay * 0.55, 1 - this.lay * 0.22); // on white ground every other flake is a blue shadow of itself
    this.snowAll.update(dt, amt < 0.02 ? 0 : amt, 1.7 * fall, push, push * 0.35, this.lid, lum); if (amt < 0.02) return;
    for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; if (f.wrap(i, h.x, h.z) || f.y[i] < -50) { f.f[i] = this.top(f.x[i], f.z[i]); if (f.y[i] < -50) f.y[i] = h.y + rnd(0, 11); }
      f.y[i] -= (0.8 + (i % 5) * 0.2) * fall * dt; f.x[i] += (Math.sin(this.t * 1.1 + f.a[i]) * 0.5 + push) * dt; f.z[i] += (Math.cos(this.t * 0.9 + f.a[i]) * 0.4 + push * 0.35) * dt;
      if (f.y[i] < f.f[i]) { f.y[i] = h.y + rnd(8, 12); f.f[i] = this.top(f.x[i], f.z[i]); } if (f.f[i] > this.lid) continue; const k = (i % 3 ? 0.1 : i % 2 ? 0.15 : 0.19) * s; this.glow.add(f.x[i], f.y[i], f.z[i], k * (1 + bz * 1.4), k, k, i % 2 ? FLAKE : SNOW[i % 5 < 2 ? 1 : 0], lum, -0.34);
    }
  }
  /** things the wind carries close to the ground: sand, driven snow, bright threads of air, ash */
  private doGusts(dt: number, open: number, sand: number, snow: number, air: number, ash: number) {
    const f = this.streaks, h = this.g.hero.pos, all = sand + snow + air + ash, amt = Math.min(1, all) * open, force = Math.max(this.on.sandstorm, this.on.blizzard), v = 5.5 + this.gust * 4 + force * 5, dim = 1 - this.g.night * 0.62; if (amt < 0.004 && f.s[0] <= 0) { this.weed = null; return; }
    for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; if (f.wrap(i, h.x, h.z) || f.y[i] < -50 || Math.random() < dt * 2) { f.f[i] = Math.max(WATER_Y, this.top(f.x[i], f.z[i])); if (f.y[i] < -50 || f.y[i] < f.f[i]) f.y[i] = f.f[i] + rnd(0.1, 1); }
      const u = ((i * 0.618) % 1) * all, k = u < sand ? 0 : u < sand + snow ? 1 : u < sand + snow + air ? 2 : 3; f.x[i] += v * (0.8 + (i % 4) * 0.12) * dt; f.z[i] += v * 0.35 * dt; const lift = k === 2 ? 0.5 + (i % 6) * 0.4 : 0.12 + (i % 7) * 0.22; f.y[i] += (f.f[i] + lift - f.y[i]) * Math.min(1, dt * 5) + Math.sin(this.t * 4 + f.a[i]) * 0.3 * dt; if (f.f[i] > this.lid) continue;
      if (k === 2) { const l = 0.7 + (i % 4) * 0.4, d = Math.sin(this.t * 2.4 + f.a[i]) * 0.3; for (let j = 0; j < 3; j++) this.soft.add(f.x[i] - j * l * 0.9, f.y[i] + Math.sin(d + j * 0.8) * 0.1, f.z[i] - j * l * 0.3 + Math.sin(this.t * 2 + f.a[i] - j * 0.7) * 0.16, l, 0.035, 0.035, GUST, s * dim, -0.337); } // a thread of wind, drawn in three strokes
      else this.soft.add(f.x[i], f.y[i], f.z[i], 0.45 + (i % 3) * 0.35, 0.06, 0.06, k === 1 ? WHITE : k === 3 ? GREY[i % 3] : SAND[i % 3 ? 0 : 1], s * dim, -0.337);
    }
    const dry = this.w.desert + this.w.savanna; if (!this.weed && dry > 0.5 && this.gust > 0.7 && Math.random() < dt * 0.25) this.weed = { x: h.x - 16, y: h.y + 1, z: h.z + rnd(-9, 4), vy: 0, t: 0 };
    const q = this.weed; if (q) { q.t += dt; q.x += (2.6 + this.gust * 2) * dt; q.z += 1.1 * dt; q.vy -= 12 * dt; q.y += q.vy * dt; const fl = this.top(q.x, q.z); if (q.y < fl + 0.3) { q.y = fl + 0.3; q.vy = rnd(1.8, 3.8); } this.solid.add(q.x, q.y, q.z, 0.46, 0.46, 0.46, WEED[0], 1, 0.3, 0, -q.t * 5); this.solid.add(q.x, q.y, q.z, 0.42, 0.42, 0.42, WEED[1], 1, 0.9, 0.7, -q.t * 5); if (q.x > h.x + 18) this.weed = null; }
  }
  /** falling stars: a bright head, a tail of squares, a puff of sparks where it lands */
  private doStars(dt: number, amt: number) {
    const h = this.g.hero.pos; if (amt > 0.2 && (this.starT -= dt) < 0 && this.stars.length < 9) { this.starT = rnd(0.08, 0.5) / amt; const a = Math.random() * TAU, r = rnd(3, 14), x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r; this.stars.push({ x, y: this.water(x, z) ? WATER_Y : this.top(x, z), z, t: 0, c: pick(STAR) }); }
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const q = this.stars[i]; q.t += dt / 0.95; const u = q.t; if (u >= 1.5) { this.stars.splice(i, 1); continue; }
      for (let j = 0; j < 11; j++) { const w = Math.min(1, u) - j * 0.026 * (1 + j * 0.05); if (w < 0 || (u > 1 && j / 11 < (u - 1) * 2.4)) continue; const k = 1 - w, s = 0.15 * (1 - j / 13), X = q.x - k * 8, Y = q.y + 0.1 + k * 15, Z = q.z - k * 5; if (j < 2) this.glow.add(X, Y, Z, s, s, s, q.c, 2.2); this.add.add(X, Y, Z, s * 1.5, s * 1.5, s * 1.5, q.c, (1 - j / 11) * 0.8 * amt); }
      if (u < 1) this.halo.add(q.x - (1 - u) * 8, q.y + 0.1 + (1 - u) * 15, q.z - (1 - u) * 5, 1.1, 1.1, 1.1, q.c, 0.5); else this.halo.add(q.x, q.y + 0.2, q.z, 2.4, 2.4, 2.4, q.c, (1.5 - u) * 1.1);
      if (u >= 1 && u - dt / 0.95 < 1) { this.ring(q.x, q.y + 0.04, q.z, 1.1, 0.6, 1.3); for (let n = 0; n < 6; n++) { const a = n * 1.047 + Math.random(); this.speck(q.x, q.y + 0.1, q.z, Math.sin(a) * 1.8, rnd(1.5, 3.2), Math.cos(a) * 1.8, 0.7, 0.09, q.c, 6); } if (Math.random() < 0.22) this.g.sfx('star', 0.12, q.x, q.z); }
    }
  }

  /* ---------- small life ---------- */
  /** leaves and petals: they rock down, lie for a while and are picked up by gusts */
  private doLeaves(dt: number, live: number, leaf: number, petal: number) {
    const f = this.leaves, h = this.g.hero.pos, all = leaf + petal, amt = Math.min(1, all) * live, gale = this.on.wind * (2.2 + this.gust * 3.5) + this.on.storm * 2 + this.on.petals * 0.7, fall = this.year.autumn; for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; if (f.wrap(i, h.x, h.z) || f.y[i] < -50) { f.f[i] = Math.max(WATER_Y, this.top(f.x[i], f.z[i])); if (f.y[i] < -50) f.y[i] = f.f[i] + rnd(0, 5); }
      f.a[i] += dt; const a = f.a[i], pet = ((i * 0.618) % 1) * all < petal, q0 = f.y[i] - f.f[i], down = q0 <= 0.04;
      if (down) { f.y[i] -= dt * (0.012 + gale * 0.004); if (gale > 1.5 && this.gust > 0.5 && Math.random() < dt * 0.8) f.y[i] = f.f[i] + 0.08 + Math.random() * 0.4; else if (f.y[i] < f.f[i] - 0.02) { f.y[i] = h.y + rnd(3.5, 6.5); f.x[i] = h.x + rnd(-f.r, f.r); f.z[i] = h.z + rnd(-f.r, f.r); f.f[i] = Math.max(WATER_Y, this.top(f.x[i], f.z[i])); } }
      else { const swirl = gale * 0.35; f.y[i] -= (0.75 + Math.sin(a * 2.6) * 0.45 - Math.min(0.9, gale * 0.16) * (1 + Math.sin(a * 1.7 + i))) * dt * (pet ? 0.8 : 1); f.x[i] += (Math.cos(a * 1.3) * 0.9 + 0.3 + this.gust * 0.8 + gale + Math.cos(a * 3) * swirl) * dt; f.z[i] += (Math.sin(a * 1.1) * 0.6 + gale * 0.35 + Math.sin(a * 3) * swirl) * dt; if (f.y[i] <= f.f[i] + 0.04) { const q = Math.max(WATER_Y, this.top(f.x[i], f.z[i])); f.f[i] = q; if (Math.abs(q - f.y[i]) < 0.5) f.y[i] = q + 0.03; } else if (f.y[i] > h.y + 9) f.y[i] = h.y + 8; }
      if (f.f[i] > this.lid) continue; const c = pet ? PETALS[(i * 7) % 4] : (i % 10) / 10 < fall ? FALL[(i * 7) % 4] : LEAF[(i * 7) % 4], w = (pet ? 0.13 + this.on.petals * 0.05 : 0.17) * s; this.flat.add(f.x[i], Math.max(f.y[i], f.f[i] + 0.03), f.z[i], w, 0.035, w * 0.72, c, 1, down ? i : a * 1.4 + i, down ? 0 : Math.sin(a * 2.6) * 0.7, down ? 0 : Math.cos(a * 2) * 0.6);
    }
  }
  /** small floating things; this.share says how much of which kind */
  private doMotes(dt: number) {
    const f = this.motes, h = this.g.hero.pos, S = this.share, day = 1 - this.g.night * 0.7; let all = 0; for (let k = 0; k < 8; k++) all += S[k]; const amt = Math.min(1, all), blow = this.gust * 0.6 + this.on.wind * 2.5; if (amt < 0.004 && f.s[0] <= 0) return;
    for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; let u = ((i * 0.618) % 1) * all, k = 0; while (k < 7 && (u -= S[k]) > 0) k++; const rises = k === 3 || k === 6 || k === 7, low = k === 2 ? 2.4 : k === 1 ? 5 : 3.5;
      if (f.wrap(i, h.x, h.z) || Math.abs(f.y[i] - h.y) > 7) f.y[i] = h.y + rnd(0.1, low); const a = this.t * 0.6 + f.a[i]; f.x[i] += (Math.sin(a) * 0.3 + (k === 2 ? 0 : 0.3 + blow * (k === 1 ? 1.5 : 1))) * dt; f.z[i] += (Math.cos(a * 0.8) * 0.3 + (k === 2 ? 0 : blow * 0.35)) * dt; f.y[i] += (rises ? 0.32 + (i % 4) * 0.12 : k === 1 ? Math.sin(a * 0.9) * 0.4 - 0.05 : Math.sin(a * 1.4) * 0.22) * dt; if (rises && f.y[i] > h.y + 5.5) { f.y[i] = h.y - 0.3; f.x[i] = h.x + rnd(-f.r, f.r); f.z[i] = h.z + rnd(-f.r, f.r); }
      const z = (0.055 + (i % 3) * 0.018) * s * (k === 3 || k === 6 ? 1.25 : 1), x = f.x[i], y = f.y[i], q = f.z[i], tw = Math.sin(a * 2.4);
      if (k === 0) this.glow.add(x, y, q, z, z, z, POLLEN, 0.8 + 0.3 * tw); else if (k === 2) this.glow.add(x, y, q, z, z, z, DUST, 0.35 + 0.25 * tw);
      else if (k === 1) { this.glow.add(x, y, q, z * 1.5, z * 0.8, z * 1.5, SEED, 0.95 * day, a); this.glow.add(x, y - z * 1.3, q, z * 0.4, z * 1.8, z * 0.4, WEED[0], day, a); } // a seed under its parasol
      else if (k === 3) { const c = SPORE[i % 3], p = 0.65 + 0.35 * Math.sin(a * 3); this.glow.add(x, y, q, z * 1.2, z * 1.2, z * 1.2, c, 0.5 + p); if (i % 2 === 0) this.halo.add(x, y, q, 0.8, 0.8, 0.8, c, 0.42 * p * s); }
      else if (k === 4) { const p = Math.max(0, Math.sin(a * 5 + i)) ** 6; if (p > 0.04) { this.glow.add(x, y, q, z * (0.7 + p), z * (0.7 + p), z * 0.7, GLINT, 0.6 + p * 1.6); if (p > 0.6) this.add.add(x, y, q, z * 0.6, z * 5 * p, z * 0.6, GLINT, 0.5); } }
      else if (k === 5) { const j = this.t * 9 + i * 1.7, o = 0.22; this.glow.add(x + Math.sin(j) * o, y + Math.sin(j * 1.3) * o, q + Math.cos(j * 0.9) * o, 0.045 * s, 0.045 * s, 0.045 * s, GNAT); }
      else if (k === 6) { const c = VEIL[i % 3], p = 0.7 + 0.3 * tw; this.glow.add(x, y, q, z, z * 1.5, z, c, 0.8 + p); if (i % 2) this.halo.add(x, y, q, 0.5, 0.5, 0.5, c, 0.22 * p * s); }
      else { const c = CINDER[i & 1], p = 0.7 + 0.3 * Math.sin(a * 8); this.glow.add(x, y, q, z, z, z, c, 1.1 * p + 0.4); if (i % 3 === 0) this.halo.add(x, y, q, 0.5, 0.5, 0.5, c, 0.25 * p * s); }
    }
  }
  private doFlies(dt: number, amt: number) {
    const f = this.flies, h = this.g.hero.pos; for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; if (f.wrap(i, h.x, h.z) || f.y[i] < -50) { f.f[i] = Math.max(WATER_Y, this.top(f.x[i], f.z[i])); if (f.y[i] < -50) f.y[i] = f.f[i] + rnd(0.4, 1.8); }
      const a = this.t * 0.8 + f.a[i]; f.x[i] += Math.sin(a * 1.3 + i) * 0.7 * dt; f.z[i] += Math.cos(a + i * 2) * 0.7 * dt; f.y[i] += (f.f[i] + 0.9 + Math.sin(a * 1.7) * 0.6 - f.y[i]) * dt;
      const p = clamp(Math.sin(a * 2.2 + i * 1.7) * 1.6 + 0.35, 0, 1) * s; if (p < 0.03) continue; const k = 0.06 + p * 0.03; this.glow.add(f.x[i], f.y[i], f.z[i], k, k, k, FIRE, 0.4 + p); this.halo.add(f.x[i], f.y[i], f.z[i], 0.62, 0.62, 0.62, FIRE2, p * 0.5);
    }
  }
  private doButter(dt: number, many: number) {
    const h = this.g.hero.pos; for (let n = 0; n < this.butter.length; n++) {
      const b = this.butter[n], on = n < many;
      b.s = clamp(b.s + (on ? dt : -dt), 0, 1); if (b.s <= 0) { b.y = -99; continue; } const far = Math.hypot(b.x - h.x, b.z - h.z);
      if (b.y < -50 || far > 14) { const a = Math.random() * TAU, r = rnd(5, 12); b.x = b.tx = h.x + Math.sin(a) * r; b.z = b.tz = h.z + Math.cos(a) * r; b.y = b.ty = Math.max(WATER_Y, this.top(b.x, b.z)) + 1; b.t = 0; }
      if ((b.t -= dt) < 0 || (b.rest > 0 && far < 1.6)) { b.t = rnd(0.6, 1.6); b.rest = b.rest > 0 || far < 2.4 || Math.random() > 0.25 ? 0 : 1; if (b.rest) b.t = rnd(2, 4); b.tx = b.x + rnd(-2.2, 2.2); b.tz = b.z + rnd(-2.2, 2.2); const y = Math.max(WATER_Y, this.top(b.tx, b.tz)); if (b.rest && !this.water(b.x, b.z)) { b.tx = b.x; b.tz = b.z; b.ty = this.top(b.x, b.z) + 0.12; } else b.ty = y + rnd(0.6, 1.9); }
      const k = Math.min(1, dt * 1.7); b.yaw = Math.atan2(b.tx - b.x || Math.sin(b.yaw), b.tz - b.z || Math.cos(b.yaw)); b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; b.y += (b.ty - b.y) * k + (b.rest ? 0 : Math.sin(this.t * 7 + b.c) * 0.5 * dt);
      const r = b.rest ? 1.1 + Math.sin(this.t * 2) * 0.25 : Math.sin(this.t * 19 + b.c * 2) * 1.05, w = 0.17 * b.s, s = Math.sin(b.yaw), c = Math.cos(b.yaw); this.flat.add(b.x, b.y, b.z, 0.04, 0.05, 0.18 * b.s, INK, 1, b.yaw);
      for (const q of [-1, 1]) { const o = (w / 2 + 0.02) * Math.cos(r); this.flat.add(b.x + c * o * q, b.y + Math.sin(r) * w * 0.5 + 0.02, b.z - s * o * q, w, 0.03, 0.2 * b.s, BUTTER[b.c], 1.2, b.yaw, 0, r * q); }
    }
  }
  private doBirds(dt: number, amt: number) {
    const g = this.g, h = g.hero.pos, B = this.birds; if (amt > 0.5 && B.l.length === 0 && (this.flockT -= dt) < 0) {
      this.flockT = rnd(7, 18); const a = Math.random() * TAU, r = rnd(6, 10), x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r, n = 3 + Math.floor(Math.random() * 3), c = Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) { const X = x + rnd(-1.6, 1.6), Z = z + rnd(-1.6, 1.6), y = this.top(X, Z); if (!this.water(X, Z) && Math.abs(y - h.y) < 4 && !g.world.propAt(Math.floor(X), Math.floor(Z))) B.arrive(X, y, Z, Math.random() < 0.7 ? c : i % 4); }
    }
    if (B.l.length) { const near = B.scare(h.x, h.z, amt < 0.4 ? 99 : 3.1); if (near) { if (amt > 0.3) { B.scare(h.x, h.z, 5.5); g.sfx('bird', 0.7, h.x, h.z); for (let i = 0; i < 3; i++) this.speck(h.x + rnd(-2, 2), h.y + 1, h.z + rnd(-2, 2), rnd(-0.5, 0.5), 0.6, rnd(-0.5, 0.5), 1.4, 0.08, FEATHER[0], 1.2, h.y); } } else if (Math.random() < dt * 0.12 && amt > 0.4) { const b = pick(B.l); g.sfx('fx:chirp', 0.25, b.x, b.z); } B.update(dt, this.solid, h.y); }
  }
  /** a wedge of travellers high above, in autumn */
  private doGeese(dt: number, amt: number) {
    const h = this.g.hero.pos; if (!this.geese) { if (amt > 0.5 && (this.geeseT -= dt) < 0) { this.geeseT = rnd(25, 60); this.geese = { x: h.x - 19, y: h.y + 8, z: h.z + rnd(-3, 9), t: 0 }; this.g.sfx('fx:geese', 0.35, h.x - 8, h.z); } return; }
    const q = this.geese; q.t += dt; q.x += 4.6 * dt; q.z -= 1.4 * dt; if (q.x > h.x + 22 || q.t > 14) { this.geese = null; return; } const yaw = Math.atan2(4.6, -1.4), s = Math.sin(yaw), c = Math.cos(yaw);
    for (let i = 0; i < 9; i++) { const n = Math.ceil(i / 2), o = (i & 1 ? 1 : -1) * n * 0.85, x = q.x - s * n * 0.8 + c * o, z = q.z - c * n * 0.8 - s * o, y = q.y + Math.sin(q.t * 1.3 + i) * 0.12, f = Math.sin(q.t * 7 + i * 0.6) * 0.6; this.solid.add(x, y, z, 0.15, 0.13, 0.5, WINGS[0], 1, yaw); this.solid.add(x + s * 0.34, y + 0.03, z + c * 0.34, 0.09, 0.09, 0.26, WINGS[0], 1, yaw); for (const d of [-1, 1]) this.solid.add(x + c * d * 0.3 * Math.cos(f), y + Math.sin(f) * 0.2, z - s * d * 0.3 * Math.cos(f), 0.5, 0.05, 0.22, WINGS[1], 1, yaw, 0, f * d); }
  }
  /** little clouds at the hero's mouth when it is cold */
  private doBreath(dt: number, open: number) {
    const h = this.g.hero, cold = Math.max(this.year.winter * (this.w.jungle + this.w.desert + this.w.ash > 0.5 ? 0 : 1), this.w.snow, this.on.blizzard) * open * (1 - this.roof); if (cold < 0.5 || h.swimming || (this.breathT -= dt) > 0) return; this.breathT = h.speed > 4 ? 1 : 2.3; const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
    for (let i = 0; i < 4; i++) this.speck(h.pos.x + s * 0.3, h.pos.y + 1.25 + i * 0.03, h.pos.z + c * 0.3, s * (0.5 + i * 0.12) + 0.2, 0.25 + i * 0.05, c * (0.5 + i * 0.12), 0.9 + i * 0.12, 0.1 + (i & 1) * 0.04, WHITE2, -0.4, h.pos.y);
  }
  /** wet leaves let go of a drop now and then */
  private doDrips(dt: number, amt: number) { if (amt < 0.1 || (this.dripT -= dt) > 0) return; this.dripT = rnd(0.1, 0.5) / amt; const h = this.g.hero.pos, x = h.x + rnd(-8, 8), z = h.z + rnd(-8, 8), y = this.water(x, z) ? WATER_Y : this.top(x, z); if (Math.abs(y - h.y) < 5) this.speck(x, y + 4, z, 0, 0, 0, 5, 0.09, RAIN, 11, y + 0.03); }
  private doDark(dt: number, dark: number, fall: number) {
    const amt = Math.max(dark * 0.67, fall), own = fall > dark; if (amt <= 0.02 && this.ash.s[0] <= 0) return; const f = this.ash, h = this.g.hero.pos; for (let i = 0; i < f.n; i++) {
      const s = f.size(i, amt, dt); if (s <= 0) continue; const e = i % 5 === 0; if (f.wrap(i, h.x, h.z) || Math.abs(f.y[i] - h.y) > 8) f.y[i] = h.y + rnd(-0.5, 7); const a = this.t * 0.7 + f.a[i];
      f.x[i] += (Math.sin(a) * 0.4 + 0.45) * dt; f.z[i] += Math.cos(a * 1.2) * 0.4 * dt; f.y[i] += (e ? 0.7 : -0.5 - (i % 4) * 0.1) * dt; if (f.y[i] < h.y - 1) f.y[i] = h.y + 7; else if (f.y[i] > h.y + 7.5) f.y[i] = h.y;
      if (e) { const k = (0.06 + 0.03 * Math.sin(a * 5)) * s, c = own ? CINDER[i & 1] : EMBER[i % 3 ? 0 : 1]; this.glow.add(f.x[i], f.y[i], f.z[i], k, k, k, c); this.halo.add(f.x[i], f.y[i], f.z[i], 0.45, 0.45, 0.45, c, 0.2 * s); } else { const k = (0.07 + (i % 3) * 0.025) * s; this.flat.add(f.x[i], f.y[i], f.z[i], k, k * 0.6, k * (own ? 1.5 : 1), own ? GREY[i % 3] : ASH[i % 3], 1, a, a * 0.7); }
    }
    const w = this.wisps; for (let i = 0; i < w.n; i++) { // slow shapes with eyes that close when you come near
      const s = w.size(i, dark, dt); if (s <= 0) continue; if (w.wrap(i, h.x, h.z) || w.y[i] < -50) { w.f[i] = Math.max(WATER_Y, this.top(w.x[i], w.z[i])); w.y[i] = w.f[i] + 1; w.a[i] = Math.random() * TAU; }
      const a = (w.a[i] += Math.sin(this.t * 0.3 + i) * dt * 0.7), dx = w.x[i] - h.x, dz = w.z[i] - h.z, d = Math.hypot(dx, dz) || 1, shy = clamp((4 - d) / 2, 0, 1); w.x[i] += (Math.sin(a) * 0.55 + (dx / d) * shy * 2) * dt; w.z[i] += (Math.cos(a) * 0.55 + (dz / d) * shy * 2) * dt; w.y[i] += (w.f[i] + 0.9 + Math.sin(this.t + i) * 0.35 - w.y[i]) * dt;
      const k = s * (1 - shy * 0.6); for (let j = 0; j < 5; j++) { const q = 0.95 - j * 0.14, v = Math.sin(this.t * 1.6 + i + j * 0.9) * 0.12 * j; this.mist.add(w.x[i] - Math.sin(a) * j * 0.24 + v, w.y[i] + j * 0.14, w.z[i] - Math.cos(a) * j * 0.24 - v, q * k, q * k, q * k, WISP[j & 1], 1, a); }
      if (i % 2 === 0 && shy < 0.4 && Math.sin(this.t * 0.9 + i * 2) > -0.7) { const c = Math.cos(a), n = Math.sin(a); for (const q of [-1, 1]) this.glow.add(w.x[i] + n * 0.33 + c * q * 0.12, w.y[i] + 0.06, w.z[i] + c * 0.33 - n * q * 0.12, 0.07, 0.1, 0.05, EYE, 1, a); }
    }
  }

  /* ---------- water, caves, feet ---------- */
  private doWater(dt: number) {
    const g = this.g, h = g.hero; if (h.swimming && (this.swimT -= dt) < 0) { this.swimT = h.speed > 0.5 ? 0.4 : 1.2; this.ring(h.pos.x, WATER_Y + 0.03, h.pos.z, 1.1, 1.1, 1); if (h.speed > 0.5) for (let i = 0; i < 3; i++) this.speck(h.pos.x + rnd(-0.3, 0.3), WATER_Y, h.pos.z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(1.4, 2.4), rnd(-1, 1), 0.4, 0.08, RAIN, 9, WATER_Y); }
    if (!this.fish && (this.fishT -= dt) < 0) { this.fishT = 0.8; if (this.under < 0.5 && this.dark < 0.7) for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, r = rnd(3, 10), x = h.pos.x + Math.sin(a) * r, z = h.pos.z + Math.cos(a) * r, yaw = Math.random() * TAU; if (this.water(x, z) && this.water(x + Math.sin(yaw) * 1.6, z + Math.cos(yaw) * 1.6) && this.water(x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8)) { this.fish = { x, z, yaw, t: 0, c: Math.floor(Math.random() * 3) }; this.fishT = rnd(5, 13); this.splash(x, z, 0.16); break; } } }
    const f = this.fish; if (f) { f.t += dt / 0.8; const u = f.t, d = u * 1.6, x = f.x + Math.sin(f.yaw) * d, z = f.z + Math.cos(f.yaw) * d, y = WATER_Y + Math.sin(u * Math.PI) * 1.15, p = -Math.cos(u * Math.PI) * 1.1; this.solid.add(x, y, z, 0.15, 0.24, 0.42, FISH[f.c], 1, f.yaw, p); this.solid.add(x - Math.sin(f.yaw) * 0.27 * Math.cos(p), y + Math.sin(p) * 0.27, z - Math.cos(f.yaw) * 0.27 * Math.cos(p), 0.06, 0.28, 0.14, FISH[f.c], 0.8, f.yaw, p); if (u >= 1) { this.fish = null; this.splash(x, z, 0.22); } }
    if (this.under > 0.6 && (this.dripT -= dt) < 0) { this.dripT = rnd(0.5, 2); const x = h.pos.x + rnd(-6, 6), z = h.pos.z + rnd(-6, 6), y = g.world.floorAt(x, h.pos.y + 1.5, z); if (Math.abs(y - h.pos.y) < 2.5) this.speck(x, y + 3, z, 0, 0, 0, 5, 0.09, RAIN, 11, y + 0.03); }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; const u = r.t / r.d; if (u >= 1) { this.rings.splice(i, 1); continue; } const s = r.r * (0.25 + 0.75 * Math.sqrt(u)), k = (1 - u) * 0.6 * r.k, w = 0.07; this.add.add(r.x + s, r.y, r.z, w, 0.02, s * 1.5, RING, k); this.add.add(r.x - s, r.y, r.z, w, 0.02, s * 1.5, RING, k); this.add.add(r.x, r.y, r.z + s, s * 1.5, 0.02, w, RING, k); this.add.add(r.x, r.y, r.z - s, s * 1.5, 0.02, w, RING, k); }
  }
  private splash(x: number, z: number, vol: number) { this.ring(x, WATER_Y + 0.03, z, 0.9, 0.8, 1.2); this.g.sfx('splash', vol, x, z); for (let i = 0; i < 6; i++) this.speck(x, WATER_Y, z, rnd(-1.3, 1.3), rnd(1.5, 3), rnd(-1.3, 1.3), 0.5, 0.09, RAIN, 9, WATER_Y); }
  private doFeet() {
    const h = this.g.hero, p = h.pos, w = this.g.world, st = Math.floor((h.walk - Math.PI / 2) / Math.PI), bare = (): Ground => GROUND[w.get(Math.floor(p.x), Math.floor(p.y - 0.5), Math.floor(p.z))] ?? 'grass', kind = () => { const k = bare(); return k !== 'sand' && this.lay > 0.5 && this.sky2.lies(p.x, p.y, p.z) > 0.6 ? 'snow' : k; };
    if (h.swimming) { this.air = false; this.foot = st; return; }
    if (this.air && h.grounded) { const k = kind(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; this.speck(p.x + Math.sin(a) * 0.25, p.y + 0.08, p.z + Math.cos(a) * 0.25, Math.sin(a) * 1.7, 0.7, Math.cos(a) * 1.7, 0.4, 0.13, pick(PUFF[k]), 1.5, p.y); } } this.air = !h.grounded && Math.abs(h.vy) > 3;
    if (st === this.foot) return; this.foot = st; if (!h.grounded || h.speed < 1) return;
    const k = kind(), s = Math.sin(h.yaw), c = Math.cos(h.yaw), q = (this.side = -this.side) * 0.13, x = p.x + c * q, z = p.z - s * q; this.g.sfx(('step_' + k) as Sfx, k === 'grass' ? 0.3 : 0.36);
    const n = k === 'sand' || k === 'snow' ? 3 : k === 'stone' || k === 'wood' ? 1 : 2; for (let i = 0; i < n; i++) this.speck(x - s * 0.15, p.y + 0.07, z - c * 0.15, -s * rnd(0.3, 1) + rnd(-0.3, 0.3), rnd(0.5, 1.1), -c * rnd(0.3, 1) + rnd(-0.3, 0.3), 0.38, 0.11, pick(PUFF[k]), 2.5, p.y);
    if (h.speed > 5.5) this.speck(x, p.y + 0.1, z, -s, 0.9, -c, 0.5, 0.17, pick(PUFF[k]), 1.5, p.y);
    const col = PRINT[k]; if (col) { if (this.prints.length > 38) this.prints.shift(); this.prints.push({ x, y: p.y + 0.012, z, yaw: h.yaw, t: 0, c: col }); }
    if (this.g.rain > 0.4 && this.roof < 0.5) this.ring(x, p.y + 0.03, z, 0.3, 0.3, 0.6);
  }
  private doSpecks(dt: number) {
    for (let i = this.prints.length - 1; i >= 0; i--) { const q = this.prints[i]; q.t += dt * (1 + this.wet * 1.5); const k = Math.min(1, (9 - q.t) / 3); if (k <= 0) { this.prints.splice(i, 1); continue; } this.flat.add(q.x, q.y, q.z, 0.17 * k, 0.02, 0.29 * k, q.c, 1, q.yaw); }
    for (let i = this.specks.length - 1; i >= 0; i--) {
      const q = this.specks[i]; q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < q.f) { q.y = q.f; q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; if (q.d === 5) { this.ring(q.x, q.f, q.z, 0.45, 0.6, 0.9); this.g.sfx('splash', 0.07, q.x, q.z); q.t = 9; } }
      if (q.t >= q.d) { this.specks.splice(i, 1); continue; } const s = q.s * Math.min(1, (1 - q.t / q.d) * 2.2); this.flat.add(q.x, q.y + s / 2, q.z, s, s, s, q.c);
    }
  }
}
