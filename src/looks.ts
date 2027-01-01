// The hero's looks: what can be chosen, how old saves are repaired, and the wardrobe where you choose it.
import * as THREE from 'three';
import { Hero, actorMat } from './actors';
import { Clay, DEFAULT_LOOK } from './figure';
import type { Look } from './api';
export { DEFAULT_LOOK };

/* =============================== what there is =============================== */
/** [value, friendly name] */
export type Option = readonly [string, string];
export const SKINS: Option[] = [['#fbe0cf', 'Milk'], ['#f0bf98', 'Peach'], ['#e2ab7c', 'Honey'], ['#cf9460', 'Toffee'], ['#b87a4f', 'Almond'], ['#96603c', 'Chestnut'], ['#744729', 'Walnut'], ['#50301f', 'Ebony'], ['#8fb573', 'Moss'], ['#a4b6e8', 'Moonlit'], ['#b08ad0', 'Dusk'], ['#dd7a62', 'Ember']];
export const HAIRS: Option[] = [['short', 'Neat'], ['messy', 'Tousled'], ['curly', 'Curls'], ['afro', 'Afro'], ['braids', 'Braids'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['bun', 'Top bun'], ['bob', 'Bob'], ['mohawk', 'Mohawk'], ['undercut', 'Undercut'], ['twin', 'Two tails'], ['hijab', 'Hijab'], ['bald', 'Bald']];
export const HAIR_COLORS: Option[] = [['#2b2430', 'Soot'], ['#4a3030', 'Coffee'], ['#7a4a2f', 'Bark'], ['#a8642f', 'Fox'], ['#d46a35', 'Copper'], ['#b8402f', 'Rust'], ['#d9a441', 'Straw'], ['#f0d890', 'Butter'], ['#f3eee4', 'Snow'], ['#9a97a8', 'Ash'], ['#e88aa8', 'Peony'], ['#8a63c8', 'Violet'], ['#4a86d0', 'River'], ['#3fae9a', 'Sea glass'], ['#7fae5a', 'Fern'], ['#f0c8a0', 'Champagne']];
export const EYES: Option[] = [['bright', 'Bright'], ['dot', 'Plain'], ['sleepy', 'Sleepy'], ['sharp', 'Sharp'], ['lash', 'Lashes'], ['starry', 'Wide']];
export const EYE_COLORS: Option[] = [['#6b4028', 'Brown'], ['#b8762e', 'Amber'], ['#6f9a3f', 'Olive'], ['#3f9a58', 'Leaf'], ['#3fae9a', 'Teal'], ['#4a8fd8', 'Sky'], ['#3f5fb0', 'Deep water'], ['#8a8fa0', 'Grey'], ['#8a5ac8', 'Violet'], ['#d0485a', 'Cherry']];
export const FACES: Option[] = [['none', 'Nothing'], ['freckles', 'Freckles'], ['blush', 'Blush'], ['scar', 'Scar'], ['beard', 'Beard'], ['moustache', 'Moustache'], ['glasses', 'Glasses'], ['paint', 'War paint']];
export const TOPS: Option[] = [['tunic', 'Tunic'], ['hoodie', 'Hoodie'], ['coat', 'Long coat'], ['robe', 'Robe'], ['dress', 'Dress'], ['vest', 'Vest'], ['sweater', 'Sweater'], ['jerkin', 'Jerkin'], ['sailor', 'Sailor'], ['overalls', 'Overalls']];
export const LEGS: Option[] = [['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirt', 'Skirt'], ['baggy', 'Baggy'], ['leggings', 'Leggings'], ['patched', 'Patched']];
export const SHOES: Option[] = [['boots', 'Boots'], ['tall', 'Tall boots'], ['sandals', 'Sandals'], ['runners', 'Runners'], ['pointy', 'Pointed boots'], ['furry', 'Fur boots']];
export const BACKS: Option[] = [['none', 'Nothing'], ['satchel', 'Satchel'], ['scarf', 'Scarf'], ['shortcape', 'Short cape'], ['longcape', 'Long cape'], ['quiver', 'Quiver'], ['wings', 'Small wings'], ['lantern', 'Lantern pack']];
export const HATS: Option[] = [['none', 'Nothing'], ['straw', 'Straw hat'], ['wizard', 'Wizard hat'], ['beret', 'Beret'], ['hood', 'Hood'], ['flowers', 'Flower crown'], ['bandana', 'Bandana'], ['explorer', 'Explorer'], ['crown', 'Crown'], ['cat', 'Wolf hood']];
export const CLOTHS: Option[] = [['#d0ccc2', 'Linen'], ['#ada28c', 'Oat'], ['#c2aa7b', 'Honey'], ['#dba578', 'Ember'], ['#ad6c62', 'Brick'], ['#90565e', 'Berry'], ['#c18a97', 'Peony'], ['#6c485a', 'Plum'], ['#836e97', 'Heather'], ['#57577e', 'Midnight'], ['#647d9e', 'Lake'], ['#5c8480', 'Lagoon'], ['#3a5855', 'Pine sea'], ['#6e845a', 'Moss'], ['#455c48', 'Forest'], ['#775948', 'Leather'], ['#483f3b', 'Peat'], ['#666972', 'Slate'], ['#2b2930', 'Ink'], ['#d0b88c', 'Brass']];

const set = (name: string, blurb: string, look: Look) => ({ name, blurb, look });
/** Whole outfits, for people who would rather start walking. */
export const PRESETS = [
  set('Wayfarer', 'Came out of the sea with nothing', DEFAULT_LOOK),
  set('Hedge wizard', 'Reads what others burn', { skin: '#fbe0cf', hair: 'long', hairColor: '#f3eee4', eyes: 'sleepy', eyeColor: '#8a5ac8', face: 'beard', top: 'robe', topColor: '#57577e', trimColor: '#c2aa7b', legs: 'baggy', legsColor: '#483f3b', shoes: 'pointy', shoesColor: '#90565e', back: 'none', backColor: '#57577e', hat: 'wizard', hatColor: '#57577e' }),
  set('Meadow walker', 'Knows every path by foot', { skin: '#96603c', hair: 'afro', hairColor: '#2b2430', eyes: 'lash', eyeColor: '#b8762e', face: 'none', top: 'dress', topColor: '#c2aa7b', trimColor: '#d0ccc2', legs: 'leggings', legsColor: '#775948', shoes: 'boots', shoesColor: '#775948', back: 'satchel', backColor: '#775948', hat: 'flowers', hatColor: '#c18a97' }),
  set('Deckhand', 'Left the sea on good terms', { skin: '#e2ab7c', hair: 'bob', hairColor: '#7a4a2f', eyes: 'bright', eyeColor: '#4a8fd8', face: 'freckles', top: 'sailor', topColor: '#d0ccc2', trimColor: '#4f607e', legs: 'shorts', legsColor: '#4f607e', shoes: 'runners', shoesColor: '#ad6c62', back: 'none', backColor: '#ad6c62', hat: 'none', hatColor: '#4f607e' }),
  set('Keeper of maps', 'Draws what is left', { skin: '#cf9460', hair: 'hijab', hairColor: '#4f9a92', eyes: 'bright', eyeColor: '#6b4028', face: 'none', top: 'coat', topColor: '#ada28c', trimColor: '#d0ccc2', legs: 'skirt', legsColor: '#3a5855', shoes: 'tall', shoesColor: '#483f3b', back: 'lantern', backColor: '#775948', hat: 'none', hatColor: '#775948' }),
  set('Night watch', 'Sees you first', { skin: '#744729', hair: 'curly', hairColor: '#2b2430', eyes: 'sharp', eyeColor: '#6f9a3f', face: 'none', top: 'hoodie', topColor: '#514f5f', trimColor: '#c18a97', legs: 'patched', legsColor: '#666972', shoes: 'furry', shoesColor: '#514f5f', back: 'none', backColor: '#514f5f', hat: 'cat', hatColor: '#514f5f' }),
  set('Hill fighter', 'Came down for the winter, stayed', { skin: '#f0bf98', hair: 'mohawk', hairColor: '#b8402f', eyes: 'sharp', eyeColor: '#b8762e', face: 'paint', top: 'jerkin', topColor: '#775948', trimColor: '#ada28c', legs: 'baggy', legsColor: '#455c48', shoes: 'furry', shoesColor: '#483f3b', back: 'shortcape', backColor: '#90565e', hat: 'none', hatColor: '#90565e' }),
  set('Moon moth', 'Drawn to lamps', { skin: '#a4b6e8', hair: 'twin', hairColor: '#f3eee4', eyes: 'starry', eyeColor: '#8a5ac8', face: 'blush', top: 'tunic', topColor: '#836e97', trimColor: '#d0ccc2', legs: 'leggings', legsColor: '#57577e', shoes: 'pointy', shoesColor: '#57577e', back: 'wings', backColor: '#c4bed4', hat: 'none', hatColor: '#c4bed4' }),
];

const LISTS: Partial<Record<keyof Look, Option[]>> = { hair: HAIRS, eyes: EYES, face: FACES, top: TOPS, legs: LEGS, shoes: SHOES, back: BACKS, hat: HATS };
/** Cloth of 4.9 and before, and the quieter dye it became in 5.0. */
const OLD_DYE: Record<string, string> = { '#f2ead8': '#d0ccc2', '#c9b48c': '#ada28c', '#e2b45c': '#c2aa7b', '#ff9a45': '#dba578', '#c9503c': '#ad6c62', '#a83a4a': '#90565e', '#e07a92': '#c18a97', '#7d3b5c': '#6c485a', '#8a63b0': '#836e97', '#4a4a92': '#57577e', '#4a7ab8': '#647d9e', '#4f9a92': '#5c8480', '#2f6660': '#3a5855', '#6f9a4a': '#6e845a', '#3f6b45': '#455c48', '#8a5232': '#775948', '#54433c': '#483f3b', '#6f7484': '#666972', '#2e2a38': '#2b2930', '#f2c573': '#d0b88c', '#e0cfae': '#c1b8a6' };
/** Whatever an old save holds, a complete look comes out. */
export function fixLook(x: unknown): Look {
  const out = { ...DEFAULT_LOOK }, q = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  for (const k of Object.keys(out) as (keyof Look)[]) { const v = q[k], l = LISTS[k]; if (typeof v === 'string' && (l ? l.some(o => o[0] === v) : /^#[0-9a-f]{6}$/i.test(v))) out[k] = v.startsWith('#') ? (/^(top|trim|legs|shoes|back|hat)Color$/.test(k) && OLD_DYE[v.toLowerCase()]) || v.toLowerCase() : v; }
  return out;
}
/** Colours that get along: main, trim, legs, extra. */
const PALETTES = [['#6c485a', '#d0b88c', '#ada28c', '#dba578'], ['#5c8480', '#d0ccc2', '#483f3b', '#ad6c62'], ['#455c48', '#c2aa7b', '#775948', '#ada28c'], ['#57577e', '#c2aa7b', '#666972', '#c18a97'], ['#ad6c62', '#d0ccc2', '#2b2930', '#c2aa7b'], ['#d0ccc2', '#647d9e', '#57577e', '#ad6c62'], ['#c2aa7b', '#90565e', '#483f3b', '#3a5855'], ['#836e97', '#d0ccc2', '#57577e', '#d0b88c'], ['#775948', '#ada28c', '#455c48', '#90565e'], ['#c18a97', '#d0ccc2', '#6c485a', '#5c8480'], ['#3a5855', '#dba578', '#ada28c', '#6c485a'], ['#666972', '#dba578', '#2b2930', '#ad6c62'], ['#90565e', '#d0b88c', '#483f3b', '#647d9e'], ['#6e845a', '#d0ccc2', '#775948', '#c2aa7b']];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)], id = (a: Option[]) => pick(a)[0];
export function randomLook(): Look {
  const p = pick(PALETTES), hair = id(HAIRS), odd = Math.random() < 0.15;
  return { skin: pick(odd ? SKINS.slice(8) : SKINS.slice(0, 8))[0], hair, hairColor: hair === 'hijab' ? pick([p[1], p[3], '#4f9a92', '#7d3b5c', '#c9b48c']) : pick(Math.random() < 0.7 ? HAIR_COLORS.slice(0, 10) : HAIR_COLORS)[0], eyes: id(EYES), eyeColor: id(EYE_COLORS), face: Math.random() < 0.4 ? 'none' : id(FACES), top: id(TOPS), topColor: p[0], trimColor: p[1], legs: id(LEGS), legsColor: p[2], shoes: id(SHOES), shoesColor: pick(['#8a5232', '#54433c', p[3], p[2]]), back: Math.random() < 0.3 ? 'none' : id(BACKS), backColor: pick([p[3], p[1], '#8a5232']), hat: Math.random() < 0.5 ? 'none' : id(HATS), hatColor: pick([p[3], p[0]]) };
}

/* =============================== the little theatre =============================== */
const TILT = 0.4, FAR = 140, THUMB = 72;
type Shot = { y: number; h: number; yaw: number };
/** One small renderer for the big preview and all the thumbnails. Same edge rules as the game, on a clear background. */
class Theatre {
  private r = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' }); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, FAR); private scene = new THREE.Scene(); private base: THREE.Mesh;
  private rts = new Map<string, THREE.WebGLRenderTarget>(); private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private qs = new THREE.Scene(); private W = THUMB; private H = THUMB; private sun = new THREE.DirectionalLight('#fff0d2', 2.9);
  star = new Hero(undefined, false); private model = new Hero(undefined, false); lost = false;
  constructor() {
    this.r.setPixelRatio(1); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.BasicShadowMap; this.r.setSize(THUMB, THUMB, false); this.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    const s = this.sun; s.position.set(9, 15, 12); s.castShadow = true; s.shadow.mapSize.set(512, 512); Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -2, near: 1, far: 50 }); s.shadow.bias = -0.002; s.shadow.normalBias = 0.02;
    const k = new Clay().p(0, -0.16, 0, 1.3, 0.16, 1.3, '#6b9a45').p(0, -0.36, 0, 1.24, 0.22, 1.24, '#5b4a48').p(0, -0.5, 0, 0.96, 0.16, 0.96, '#3f3438'); // a round piece of meadow to stand on
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.62 + ((i * 7) % 5) * 0.055, x = Math.sin(a) * r, z = Math.cos(a) * r; k.p(x, 0, z, 0.06, 0.1 + (i % 3) * 0.04, 0.05, i % 2 ? '#84b553' : '#4f7f3f', 0.3, 0.4, 1, 0, ((i % 5) - 2) * 0.12); if (i % 4 === 0) k.p(x * 1.02, 0.11, z * 1.02, 0.1, 0.08, 0.1, ['#ffd45e', '#ff9ab4', '#f4f1ff', '#ffb454'][i / 4], 0.4); if (i % 5 === 2) k.p(x, -0.2, z, 0.2, 0.14, 0.18, '#7c6c68', 0.35); }
    this.base = new THREE.Mesh(k.geometry(), actorMat); this.base.receiveShadow = true;
    this.scene.add(s, s.target, new THREE.HemisphereLight('#d5e2ff', '#a08a78', 1.9), this.base, this.star.root, this.model.root);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, uniforms: { tC: { value: null }, tD: { value: null }, uR: { value: new THREE.Vector2() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tC,tD;uniform vec2 uR;float D(ivec2 p){return texelFetch(tD,clamp(p,ivec2(0),ivec2(uR)-1),0).r*${FAR - 1}.;}
        float bay(vec2 p){ivec2 q=ivec2(p)&3;int i=q.x+q.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}
        void main(){ivec2 p=ivec2(gl_FragCoord.xy);float d=D(p),l=D(p-ivec2(1,0)),r=D(p+ivec2(1,0)),u=D(p+ivec2(0,1)),b=D(p-ivec2(0,1));if(d>${FAR - 2}.){gl_FragColor=vec4(0.);return;}
          vec3 c=texelFetch(tC,p,0).rgb;float far=max(max(l,r),max(u,b))-d,near=d-min(min(l,r),min(u,b)),bend=max(l+r-2.*d,u+b-2.*d);if(far>.5)c*=.45;else if(near<.5&&bend>.035)c*=1.15;
          c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=floor(c*48.+bay(vec2(p)))/48.;gl_FragColor=vec4(c,1.);}` }));
    this.quad.frustumCulled = false; this.qs.add(this.quad); this.star.root.rotation.order = 'YXZ';
  }
  private draw(w: number, h: number, s: Shot, big: boolean) {
    const key = w + 'x' + h; let rt = this.rts.get(key); if (!rt) { if (this.rts.size > 3) { for (const q of this.rts.values()) { q.depthTexture?.dispose(); q.dispose(); } this.rts.clear(); } rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.rts.set(key, rt); }
    if (w > this.W || h > this.H) { this.W = Math.max(w, this.W); this.H = Math.max(h, this.H); this.r.setSize(this.W, this.H, false); }
    const c = this.cam, a = (s.h / 2) * (w / h); c.left = -a; c.right = a; c.top = s.h / 2; c.bottom = -s.h / 2; c.updateProjectionMatrix(); c.position.set(0, s.y + Math.sin(TILT) * 60, Math.cos(TILT) * 60); c.lookAt(0, s.y, 0);
    this.star.root.visible = this.base.visible = big; this.model.root.visible = !big; (big ? this.star : this.model).root.rotation.y = s.yaw; if (big) this.base.rotation.y = s.yaw * 0.999;
    const u = this.quad.material.uniforms; this.r.setRenderTarget(rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(this.scene, c); u.tC.value = rt.texture; u.tD.value = rt.depthTexture; u.uR.value.set(w, h); this.r.setRenderTarget(null); this.r.setViewport(0, 0, w, h); this.r.setScissor(0, 0, w, h); this.r.setScissorTest(true); this.r.render(this.qs, c); this.r.setScissorTest(false);
  }
  private copy(to: HTMLCanvasElement, w: number, h: number) { const x = to.getContext('2d')!; if (to.width !== w || to.height !== h) { to.width = w; to.height = h; } x.imageSmoothingEnabled = false; x.clearRect(0, 0, w, h); x.drawImage(this.r.domElement, 0, this.H - h, w, h, 0, 0, w, h); }
  show(to: HTMLCanvasElement, w: number, h: number, s: Shot) { if (this.lost) return; this.draw(w, h, s, true); this.copy(to, w, h); }
  thumb(to: HTMLCanvasElement, look: Look, s: Shot) { if (this.lost) return; this.model.setLook(look); this.model.animate(0.0001, 0); this.draw(THUMB, THUMB, s, false); this.copy(to, THUMB, THUMB); }
  close() { for (const q of this.rts.values()) { q.depthTexture?.dispose(); q.dispose(); } this.star.dispose(); this.model.dispose(); this.base.geometry.dispose(); this.quad.geometry.dispose(); this.quad.material.dispose(); this.sun.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}

/* =============================== the wardrobe =============================== */
type Pic = { kind: 'pic'; key: keyof Look; title: string; list: Option[]; shot: Shot; plain?: Partial<Look> };
type Dye = { kind: 'dye'; key: keyof Look; title: string; list: Option[]; /** pointless while this part is not worn */ needs?: keyof Look };
type Group = Pic | Dye | { kind: 'sets' };
const HEAD: Shot = { y: 1.2, h: 1.25, yaw: 0.45 }, svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const TABS: { name: string; icon: string; view: Shot; groups: Group[] }[] = [
  { name: 'Ready-made', icon: 'M12 3l2.2 5.6 6 .4-4.6 3.9 1.5 5.8L12 15.5 6.900 18.700l1.500-5.800L3.800 9l6-.4z', view: { y: 0.82, h: 2.5, yaw: 0 }, groups: [{ kind: 'sets' }] },
  { name: 'Face', icon: 'M12 3.500a8 8.500 0 1 0 .01 0zM9 10.500v1.500M15 10.500v1.500M9 15.500c1.800 1.500 4.200 1.500 6 0', view: { y: 1.12, h: 1.5, yaw: 0 }, groups: [{ kind: 'dye', key: 'skin', title: 'Skin', list: SKINS }, { kind: 'pic', key: 'face', title: 'Marks and extras', list: FACES, shot: { y: 1.12, h: 0.82, yaw: 0.25 }, plain: { hat: 'none', back: 'none' } }] },
  { name: 'Eyes', icon: 'M2.500 12c5-7.500 14-7.500 19 0-5 7.500-14 7.500-19 0zM12 8.800a3.200 3.200 0 1 0 .01 0z', view: { y: 1.12, h: 1.3, yaw: 0 }, groups: [{ kind: 'pic', key: 'eyes', title: 'Shape', list: EYES, shot: { y: 1.13, h: 0.66, yaw: 0.1 }, plain: { hat: 'none', back: 'none', face: 'none' } }, { kind: 'dye', key: 'eyeColor', title: 'Colour', list: EYE_COLORS }] },
  { name: 'Hair', icon: 'M5 20c-2-9 0-16 7-16s9 7 7 16M8.500 11c3-.5 5-2 6-4 .3 2 1.200 3.300 2.500 4M8 12v3.500a4 4 0 0 0 8 0V12', view: { y: 1.1, h: 1.7, yaw: 0 }, groups: [{ kind: 'pic', key: 'hair', title: 'Style', list: HAIRS, shot: { y: 1.2, h: 1.32, yaw: 0.6 }, plain: { hat: 'none', back: 'none' } }, { kind: 'dye', key: 'hairColor', title: 'Colour', list: HAIR_COLORS }] },
  { name: 'Top', icon: 'M8.500 4L3 7.500l2 4 2.500-1V20h9v-9.500l2.500 1 2-4L15.500 4c-1.500 2.500-5.500 2.500-7 0z', view: { y: 0.8, h: 2.1, yaw: 0 }, groups: [{ kind: 'pic', key: 'top', title: 'Cut', list: TOPS, shot: { y: 0.62, h: 1.02, yaw: 0.4 }, plain: { back: 'none', hat: 'none', hair: 'short', face: 'none' } }, { kind: 'dye', key: 'topColor', title: 'Cloth', list: CLOTHS }, { kind: 'dye', key: 'trimColor', title: 'Trim', list: CLOTHS }] },
  { name: 'Legs', icon: 'M7 4h10l1.500 16h-4.500L12 9.500 10 20H5.500zM7 7h10', view: { y: 0.7, h: 2.1, yaw: 0 }, groups: [{ kind: 'pic', key: 'legs', title: 'Cut', list: LEGS, shot: { y: 0.34, h: 0.86, yaw: 0.4 }, plain: { top: 'vest', back: 'none', shoes: 'sandals', hair: 'short' } }, { kind: 'dye', key: 'legsColor', title: 'Cloth', list: CLOTHS }] },
  { name: 'Shoes', icon: 'M7 4h6v8.500l6 2.500c1.500.6 2 2 2 4.500H7zM7 16.500h5M7 8h6', view: { y: 0.7, h: 2.1, yaw: 0 }, groups: [{ kind: 'pic', key: 'shoes', title: 'Pair', list: SHOES, shot: { y: 0.18, h: 0.62, yaw: 0.7 }, plain: { top: 'vest', legs: 'leggings', back: 'none' } }, { kind: 'dye', key: 'shoesColor', title: 'Colour', list: CLOTHS }] },
  { name: 'Back', icon: 'M9 6V4.500h6V6M6.500 6h11c1.200 0 2 .8 2 2v12h-15V8c0-1.200.8-2 2-2zM4.500 13h15M10.500 13v3h3v-3', view: { y: 0.8, h: 2.2, yaw: Math.PI - 0.5 }, groups: [{ kind: 'pic', key: 'back', title: 'Carried', list: BACKS, shot: { y: 0.72, h: 1.5, yaw: Math.PI - 0.6 }, plain: { hat: 'none', hair: 'short' } }, { kind: 'dye', key: 'backColor', title: 'Colour', list: CLOTHS, needs: 'back' }] },
  { name: 'Hat', icon: 'M2.500 17c6 3 13 3 19 0-1.500-1.600-3-2.300-4.500-2.600C16.500 9 15.500 5.500 12 5.500S7.500 9 7 14.400C5.500 14.700 4 15.400 2.500 17zM7 14.400c3.300 1.100 6.700 1.100 10 0', view: { y: 1.14, h: 1.9, yaw: 0 }, groups: [{ kind: 'pic', key: 'hat', title: 'Worn', list: HATS, shot: { y: 1.32, h: 1.5, yaw: 0.45 }, plain: { back: 'none' } }, { kind: 'dye', key: 'hatColor', title: 'Colour', list: CLOTHS, needs: 'hat' }] },
];
const CSS = `
.lk{--ink:#10181d;--ink2:#18252c;--brass:#c79a4b;--ember:#ffb454;--cream:#fbf0d9;--page:#e9d6ab;--dark:#2a2018;position:fixed;inset:0;z-index:900;display:grid;background:radial-gradient(90% 80% at 24% 46%,#2b4247 0,#18252c 52%,#0c1317 100%);color:var(--cream);font:17px/1.25 Barlow,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;
grid-template:"head tabs" auto "stage body" minmax(0,1fr) "poses foot" auto/minmax(260px,39%) minmax(0,1fr);padding:max(10px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));gap:0 14px;animation:lkin .28s ease-out}
@keyframes lkin{from{opacity:0}}
.lk *{box-sizing:border-box;margin:0}.lk button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
.lk button:focus-visible,.lk label:focus-within{outline:2px solid var(--ember);outline-offset:2px}.lk [hidden]{display:none!important}
.lk-head{grid-area:head;display:flex;align-items:center;gap:12px;min-width:0;padding:2px 0 6px}.lk-head h2{font:400 38px/1 Pirata,serif;letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:2px 0 4px}
.lk-x{width:44px;height:44px;flex:none;display:grid;place-items:center;border:1px solid #c79a4b88!important;background:#10181dcc!important;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% calc(100% - 7px),calc(100% - 7px) 100%,7px 100%,0 calc(100% - 7px),0 7px)}
.lk svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}
.lk-stage{grid-area:stage;position:relative;min-height:0;min-width:0;cursor:grab;touch-action:none}.lk-stage:active{cursor:grabbing}.lk-stage canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.lk-note{position:absolute;left:0;right:0;bottom:4px;text-align:center;color:#d9cba9;font-size:15px;pointer-events:none;text-shadow:0 1px 3px #0c1317}
.lk-poses{grid-area:poses;display:flex;justify-content:center;gap:8px;padding-top:10px}
.lk-btn{min-height:44px;padding:0 16px!important;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#10181dd9!important;box-shadow:inset 0 0 0 1px #c79a4b80;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% calc(100% - 7px),calc(100% - 7px) 100%,7px 100%,0 calc(100% - 7px),0 7px);white-space:nowrap;transition:background .15s,color .15s}
.lk-btn svg{width:20px;height:20px}.lk-btn[aria-pressed=true],.lk-tab[aria-selected=true]{background:var(--page)!important;color:var(--dark)!important;box-shadow:none}.lk-btn:disabled{opacity:.4;cursor:default}
.lk-go{background:var(--ember)!important;color:#2a1a08!important;box-shadow:none;padding:0 28px!important;font-size:21px!important;min-height:50px;margin-left:auto}
.lk-tabs{grid-area:tabs;display:flex;gap:4px;align-self:end;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;min-width:0}.lk-tabs::-webkit-scrollbar{display:none}
.lk-tab{flex:1 0 46px;min-height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:14px!important;color:#cdbf9f!important;background:#10181da6!important;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% 100%,0 100%,0 7px);transition:background .15s,color .15s}
.lk-body{grid-area:body;background:linear-gradient(#18252cf2,#10181df2);border:1px solid var(--brass);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:14px 16px 18px;scrollbar-width:thin;scrollbar-color:#c79a4b66 transparent;clip-path:polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,10px 100%,0 calc(100% - 10px));min-height:0}
.lk-g+.lk-g{margin-top:18px}.lk-g h3{font:400 23px/1 Pirata,serif;display:flex;align-items:baseline;gap:10px;margin-bottom:8px}.lk-g h3 span{font:15px Barlow;color:var(--ember)}.lk-g.off{opacity:.45}
.lk-pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.lk-pic{display:flex!important;flex-direction:column;align-items:center;background:#0e1519!important;box-shadow:inset 0 0 0 1px #c79a4b3d;padding:4px 4px 6px!important;font-size:15px!important;line-height:1.05!important;clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% calc(100% - 7px),calc(100% - 7px) 100%,7px 100%,0 calc(100% - 7px),0 7px);min-width:0;transition:background .15s}
.lk-pic canvas{width:72px;height:72px;image-rendering:pixelated;display:block}.lk-pic small{font-size:13px;opacity:.75;text-align:center}.lk-pic[aria-checked=true]{background:var(--page)!important;color:var(--dark)!important;box-shadow:none}
.lk-sets{grid-template-columns:repeat(auto-fill,minmax(148px,1fr))}.lk-sets canvas{width:108px;height:108px}
.lk-dyes{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:4px 2px}.lk-dye{height:46px;display:grid!important;place-items:center;position:relative}.lk-dye i{width:36px;height:36px;display:grid;place-items:center;background:var(--c);box-shadow:inset 0 -5px 0 #0000002e,inset 0 2px 0 #ffffff38;clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px)}
.lk-dye[aria-checked=true]::before{content:"";position:absolute;width:44px;height:44px;background:var(--page);clip-path:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px)}.lk-dye[aria-checked=true] i{position:relative;box-shadow:inset 0 0 0 2px var(--dark)}
.lk-own{position:relative;cursor:pointer}.lk-own input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.lk-own i{background:conic-gradient(#e2574a,#ffb454,#e8e070,#5aa85a,#4a9ad0,#8a63c8,#e2574a)}.lk-own[data-on] i{background:var(--c)}.lk-own svg{width:18px;height:18px;color:#fff;filter:drop-shadow(0 0 2px #000)}
.lk-foot{grid-area:foot;display:flex;gap:8px;align-items:center;padding-top:10px}
@media (hover:hover){.lk-btn:not([aria-pressed=true]):not(:disabled):not(.lk-go):hover,.lk-pic:not([aria-checked=true]):hover,.lk-tab:not([aria-selected=true]):hover{background:#24363e!important;color:var(--cream)!important}.lk-go:hover{background:#ffc878!important}}
@media (max-height:480px) and (orientation:landscape){.lk{grid-template-columns:minmax(220px,34%) minmax(0,1fr);padding-top:max(6px,env(safe-area-inset-top));padding-bottom:max(6px,env(safe-area-inset-bottom));gap:0 10px}.lk-head{padding:0 0 2px;gap:8px}.lk-head h2{font-size:27px}.lk-tab{min-height:44px}.lk-tab span{display:none}.lk-body{padding:9px 10px 12px}.lk-foot,.lk-poses{padding-top:6px}.lk-go{min-height:44px;font-size:19px!important;padding:0 20px!important}.lk-btn{padding:0 11px!important}.lk-poses{gap:5px}.lk-g h3{font-size:20px;margin-bottom:5px}.lk-g+.lk-g{margin-top:12px}.lk-pics{grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:6px}.lk-sets{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}.lk-sets canvas{width:88px;height:88px}}
@media (orientation:portrait){.lk{grid-template:"head" auto "stage" minmax(150px,34%) "tabs" auto "body" minmax(0,1fr) "foot" auto/minmax(0,1fr);padding-left:max(10px,env(safe-area-inset-left));padding-right:max(10px,env(safe-area-inset-right));background:radial-gradient(120% 50% at 50% 22%,#2b4247 0,#18252c 60%,#0c1317 100%)}.lk-poses{grid-area:stage;align-self:end;justify-self:end;flex-direction:column;z-index:1;padding:0 0 8px}.lk-poses .lk-btn{padding:0 12px!important}.lk-note{right:90px;text-align:left}}
@media (max-width:560px){.lk{font-size:16px}.lk-head h2{font-size:31px}.lk-tab{min-height:46px}.lk-tab span{display:none}.lk-pics{grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:6px}.lk-sets{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}.lk-body{padding:12px 10px 16px}.lk-foot .lk-btn:not(.lk-go) span{display:none}.lk-foot .lk-btn:not(.lk-go){min-width:46px;padding:0 11px!important}}
@media (prefers-reduced-motion:reduce){.lk,.lk *{animation:none!important;transition:none!important}}`;
const I = { x: 'M6 6l12 12M18 6L6 18', dice: 'M5 5h14v14H5zM9 9v.01M15 9v.01M12 12v.01M9 15v.01M15 15v.01', undo: 'M8 5L4 9l4 4M4 9h9.500a5.500 5.500 0 0 1 0 11H9', reset: 'M20 12a8 8 0 1 1-2.500-5.800M20 3.500V7.500h-4', drop: 'M7 17l9-9M14.500 5.500l4 4M5 19l1-4 3 3z' };

// keys are caught at the window before anything else hears them; the listener is there from the start so it comes first
let keys: ((e: KeyboardEvent) => void) | null = null;
if (typeof window !== 'undefined') for (const n of ['keydown', 'keyup', 'keypress'] as const) window.addEventListener(n, e => { if (keys) { if (n === 'keydown') keys(e); e.stopImmediatePropagation(); } }, true);
/** True while the wardrobe is open. */
export const editorOpen = () => !!keys;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const HAIR_IDS = new Set(HAIR_COLORS.map(q => q[0]));

/** Opens the wardrobe over everything else. Resolves with the new look, or null when the player backs out. */
export function openEditor(look: Look, opts: { title?: string; done?: string } = {}): Promise<Look | null> {
  if (keys) return Promise.resolve(null);
  const start = fixLook(look), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, before = document.activeElement as HTMLElement | null; let cur: Look = { ...start }, tab = 0, was: Look[] = [], stage: Theatre;
  try { stage = new Theatre(); } catch { return Promise.resolve(null); } // no second WebGL context to be had
  if (!document.getElementById('lk-css')) { const s = el('style'); s.id = 'lk-css'; s.textContent = CSS; document.head.append(s); }
  const root = el('div', 'lk'), title = opts.title ?? 'Who are you, then?'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', title);
  const head = el('header', 'lk-head'), h2 = el('h2'), shut = el('button', 'lk-x', svg(I.x)), box = el('div', 'lk-stage'), big = el('canvas'), note = el('p', 'lk-note'), poses = el('div', 'lk-poses'), tabs = el('div', 'lk-tabs'), body = el('div', 'lk-body'), foot = el('footer', 'lk-foot');
  h2.textContent = title; shut.setAttribute('aria-label', 'Back, change nothing'); shut.title = 'Back'; head.append(shut, h2); big.setAttribute('role', 'img'); big.setAttribute('aria-label', 'Your hero. Drag to turn.'); box.append(big, note); tabs.setAttribute('role', 'tablist'); body.setAttribute('role', 'tabpanel');
  const btn = (label: string, icon: string, f: () => void, cls = '') => { const b = el('button', 'lk-btn ' + cls, icon ? svg(icon) : ''), s = el('span'); s.textContent = label; b.append(s); b.title = label; b.setAttribute('aria-label', label); b.onclick = f; return b; };
  const dice = btn('Surprise me', I.dice, () => change(randomLook())), back = btn('Undo', I.undo, () => { const l = was.pop(); if (l) { cur = l; refresh(); } }), redo = btn('Start over', I.reset, () => change({ ...start })), go = btn(opts.done ?? "That's me", '', () => close({ ...cur }), 'lk-go');
  foot.append(dice, back, redo, go); root.append(head, tabs, box, body, poses, foot);

  /* ---- poses ---- */
  let act: '' | 'walk' | 'swing' = '', beat = 0, combo = 0; const star = stage.star, poseB: Record<string, HTMLButtonElement> = {};
  const pose = (p: typeof act) => { act = act === p ? '' : p; beat = 0; star.cancel(); star.speed = act === 'walk' ? 3 : 0; star.equip(act === 'swing' ? { id: 'sword_copper', n: 1 } : null); for (const k of ['walk', 'swing']) poseB[k].setAttribute('aria-pressed', String(act === k)); wake = 3; };
  poseB.walk = btn('Walk', '', () => pose('walk')); poseB.swing = btn('Swing', '', () => pose('swing')); poseB.walk.setAttribute('aria-pressed', 'false'); poseB.swing.setAttribute('aria-pressed', 'false');
  poses.append(poseB.walk, poseB.swing, btn('Cheer', '', () => { if (act) pose(act); star.cheer(1.8); wake = 3; }));

  /* ---- choices ---- */
  let own = false, lastHair = HAIR_IDS.has(start.hairColor) ? start.hairColor : '#4a3030', lastCloth = start.hair === 'hijab' ? start.hairColor : '#4f9a92';
  function change(patch: Partial<Look>, quiet = false) {
    const n = { ...cur, ...patch }; // hair colour doubles as the colour of the scarf, so swap it along
    if (patch.hair && !patch.hairColor && (patch.hair === 'hijab') !== (cur.hair === 'hijab')) { if (patch.hair === 'hijab') { lastHair = cur.hairColor; n.hairColor = lastCloth; } else { lastCloth = cur.hairColor; n.hairColor = lastHair; } }
    if ((Object.keys(n) as (keyof Look)[]).every(k => n[k] === cur[k])) return; if (!quiet) { was.push(cur); if (was.length > 80) was.shift(); } const swap = (n.hair === 'hijab') !== (cur.hair === 'hijab') && TABS[tab].name === 'Hair'; cur = n; if (swap) { const y = body.scrollTop; fill(); body.scrollTop = y; const c = patch.hair && body.querySelector<HTMLElement>(`[data-k="hair"][data-v="${patch.hair}"]`); if (c) c.focus({ preventScroll: true }); } refresh();
  }
  const cache = new Map<string, HTMLCanvasElement>(); let queue: { to: HTMLCanvasElement; look: Look; shot: Shot; key: string }[] = [], pics: { to: HTMLCanvasElement; make: () => Look; shot: Shot; key: string }[] = [];
  function refresh() {
    const T = TABS[tab], off = T.name === 'Hair' && cur.hat !== 'none'; star.setLook(off ? { ...cur, hat: 'none' } : cur); note.textContent = off ? 'Hat off while we do the hair.' : ''; back.disabled = !was.length; wake = Math.max(wake, 1);
    for (const b of body.querySelectorAll<HTMLElement>('[data-k]')) { const on = b.dataset.k === '*' ? Object.entries(PRESETS[+b.dataset.v!].look).every(([k, v]) => cur[k as keyof Look] === v) : cur[b.dataset.k as keyof Look] === b.dataset.v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
    for (const g of body.querySelectorAll<HTMLElement>('.lk-pics,.lk-dyes')) if (!g.querySelector('[data-k][tabindex="0"]')) { const f = g.querySelector<HTMLElement>('[data-k]'); if (f) f.tabIndex = 0; }
    T.groups.forEach((g, i) => { if (g.kind === 'sets') return; const s = body.children[i] as HTMLElement, v = cur[g.key], n = dyes(g).find(q => q[0] === v)?.[1]; s.querySelector('h3 span')!.textContent = n ?? 'Your own mix'; if (g.kind === 'dye') { s.classList.toggle('off', !!g.needs && cur[g.needs] === 'none'); const o = s.querySelector<HTMLElement>('.lk-own')!; o.toggleAttribute('data-on', !n); o.style.setProperty('--c', v); o.querySelector('input')!.value = v; } });
    queue = []; for (const p of pics) { const l = p.make(), k = JSON.stringify([l, p.shot]); if (k === p.key) continue; const c = cache.get(k); if (c) { paint(p.to, c); p.key = k; } else { p.key = ''; queue.push({ to: p.to, look: l, shot: p.shot, key: k }); } }
  }
  const paint = (to: HTMLCanvasElement, c: HTMLCanvasElement) => { to.width = c.width; to.height = c.height; to.getContext('2d')!.drawImage(c, 0, 0); };
  const dyes = (g: Pic | Dye) => (g.key === 'hairColor' && cur.hair === 'hijab' ? CLOTHS : g.list);
  function fill() {
    body.replaceChildren(); pics = [];
    for (const g of TABS[tab].groups) {
      const s = el('section', 'lk-g'), list = el('div', g.kind === 'dye' ? 'lk-dyes' : 'lk-pics'); list.setAttribute('role', 'radiogroup');
      const pic = (k: string, v: string, name: string, make: () => Look, shot: Shot, small = '') => { const b = el('button', 'lk-pic'), c = el('canvas'), t = el('span'); c.width = c.height = THUMB; t.textContent = name; b.append(c, t); if (small) { const q = el('small'); q.textContent = small; b.append(q); } b.dataset.k = k; b.dataset.v = v; b.setAttribute('role', 'radio'); list.append(b); pics.push({ to: c, make, shot, key: '' }); return b; };
      if (g.kind === 'sets') { list.classList.add('lk-sets'); list.setAttribute('aria-label', 'Ready-made looks'); PRESETS.forEach((p, i) => { pic('*', String(i), p.name, () => p.look, { y: 0.86, h: 2.05, yaw: 0.4 }, p.blurb).onclick = () => change({ ...p.look }); }); s.append(list); body.append(s); continue; }
      const cloth = g.key === 'hairColor' && cur.hair === 'hijab', name = cloth ? 'Cloth' : g.title, h = el('h3'); h.append(name, el('span')); list.setAttribute('aria-label', name); s.append(h, list);
      if (g.kind === 'pic') for (const [v, n] of g.list) pic(g.key, v, n, () => ({ ...cur, ...g.plain, ...(g.key !== 'hair' && cur.hair === 'hijab' ? { hair: 'hijab' } : {}), [g.key]: v, ...(g.key === 'hair' && (v === 'hijab') !== (cur.hair === 'hijab') ? { hairColor: v === 'hijab' ? lastCloth : lastHair } : {}) }), g.shot).onclick = () => change({ [g.key]: v });
      else {
        for (const [v, n] of dyes(g)) { const b = el('button', 'lk-dye', '<i></i>'); b.style.setProperty('--c', v); b.title = n; b.setAttribute('aria-label', n); b.setAttribute('role', 'radio'); b.dataset.k = g.key; b.dataset.v = v; b.onclick = () => change({ [g.key]: v }); list.append(b); }
        const o = el('label', 'lk-dye lk-own', `<i>${svg(I.drop)}</i>`), i = el('input'); i.type = 'color'; i.setAttribute('aria-label', name + ': mix your own'); o.title = 'Mix your own'; i.oninput = () => { change({ [g.key]: i.value.toLowerCase() }, own); own = true; }; i.onchange = () => { own = false; }; o.append(i); list.append(o);
      }
      body.append(s);
    }
  }
  function open(i: number, focus = false) { tab = (i + TABS.length) % TABS.length; [...tabs.children].forEach((b, k) => { b.setAttribute('aria-selected', String(k === tab)); (b as HTMLElement).tabIndex = k === tab ? 0 : -1; }); const b = tabs.children[tab] as HTMLElement; tabs.scrollLeft = b.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; if (focus) b.focus({ preventScroll: true }); body.setAttribute('aria-label', TABS[tab].name); fill(); body.scrollTop = 0; if (!held) spin = near(TABS[tab].view.yaw); refresh(); if (calm) { eye.y = TABS[tab].view.y; eye.h = TABS[tab].view.h; } }
  TABS.forEach((t, i) => { const b = el('button', 'lk-tab', svg(t.icon)), s = el('span'); s.textContent = t.name; b.append(s); b.setAttribute('role', 'tab'); b.title = t.name; b.setAttribute('aria-label', t.name); b.onclick = () => open(i); tabs.append(b); });

  /* ---- turning ---- */
  let yaw = 0.3, spin = 0.3, held = false, hand = -1, x0 = 0, idle = 0, wake = 3; const eye: Shot = { y: 0.82, h: 2.5, yaw: 0 }, near = (a: number) => yaw + Math.atan2(Math.sin(a + 0.3 - yaw), Math.cos(a + 0.3 - yaw));
  box.onpointerdown = e => { if (hand >= 0 || e.button) return; hand = e.pointerId; x0 = e.clientX; held = true; box.setPointerCapture(hand); };
  box.onpointermove = e => { if (e.pointerId !== hand) return; spin += (e.clientX - x0) * 0.012; x0 = e.clientX; yaw = spin; wake = 1; }; box.onpointerup = box.onpointercancel = e => { if (e.pointerId === hand) { hand = -1; idle = 0; held = false; } };
  for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'dblclick', 'contextmenu'] as const) root.addEventListener(n, e => { e.stopPropagation(); if (n === 'contextmenu') e.preventDefault(); }, { passive: n !== 'contextmenu' });

  /* ---- time ---- */
  let raf = 0, last = performance.now(), t = 0, shown = '';
  function frame(now: number) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; idle += dt; const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    if (act === 'swing' && (beat -= dt) <= 0) { const m = (['slash0', 'slash1', 'spin'] as const)[combo++ % 3]; star.play(m, m === 'spin' ? 0.6 : 0.38); beat = m === 'spin' ? 1.5 : 0.62; }
    const v = TABS[tab].view, k = 1 - Math.exp(-dt * 7), full = act === 'swing'; eye.y += ((full ? 0.86 : v.y) - eye.y) * k; eye.h += ((full ? 2.9 : v.h) - eye.h) * k; if (calm) { eye.y = full ? 0.86 : v.y; eye.h = full ? 2.9 : v.h; } yaw += (spin - yaw) * (calm ? 1 : k);
    // narrow stages: keep the shoulders in the picture
    const dpr = Math.min(devicePixelRatio || 1, 3), px = Math.max(1, Math.round((H * dpr) / 190)), w = Math.ceil((W * dpr) / px), h = Math.ceil((H * dpr) / px), hh = Math.max(eye.h, (1.45 * h) / w), sway = calm || held || idle < 2.5 ? 0 : Math.sin((idle - 2.5) * 0.55) * 0.42, size = w + 'x' + h;
    if (calm && !act && star.swing >= 1) { if (wake <= 0 && size === shown) { work(); return; } wake -= dt; } // stand still, please
    star.animate(dt, calm && !act && wake <= 0 ? 0 : t); shown = size; stage.show(big, w, h, { y: eye.y, h: hh, yaw: yaw + sway }); work();
  }
  function work() { // two thumbnails a frame, so a phone never holds its breath
    for (let i = 0; i < 2; i++) { const q = queue.shift(); if (!q) return; const c = el('canvas'); stage.thumb(c, q.look, q.shot); if (cache.size > 220) cache.delete(cache.keys().next().value!); cache.set(q.key, c); paint(q.to, c); const p = pics.find(a => a.to === q.to); if (p) p.key = q.key; }
  }

  /* ---- keys ---- */
  const inside = () => [...root.querySelectorAll<HTMLElement>('button:not(:disabled),input')].filter(b => b.tabIndex >= 0 && b.offsetParent);
  function key(e: KeyboardEvent) {
    const a = document.activeElement as HTMLElement | null, typing = a instanceof HTMLInputElement, c = e.code, stop = () => e.preventDefault();
    if (c === 'Escape') { stop(); close(null); return; } if (c === 'Tab') { const l = inside(), i = l.indexOf(a!); if (!l.length) return; if (i < 0 || (e.shiftKey ? i === 0 : i === l.length - 1)) { stop(); l[i < 0 ? 0 : e.shiftKey ? l.length - 1 : 0].focus(); } return; }
    if ((e.ctrlKey || e.metaKey) && c === 'KeyZ') { stop(); back.click(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 } as Record<string, number>)[c];
    if (dir && !typing) {
      const g = a?.closest('.lk-pics,.lk-dyes'); stop();
      if (g) { const l = [...g.querySelectorAll<HTMLElement>('[data-k]')], i = l.indexOf(a!), cols = Math.max(1, l.filter(b => b.offsetTop === l[0].offsetTop).length), j = i + (Math.abs(dir) === 2 ? Math.sign(dir) * cols : dir); if (l[j]) { l[j].click(); const n = body.querySelector<HTMLElement>(`[data-k="${l[j].dataset.k}"][data-v="${l[j].dataset.v}"]`); n?.focus(); n?.scrollIntoView({ block: 'nearest' }); } }
      else if (a?.closest('.lk-tabs')) { if (dir === 2) body.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); else open(tab + Math.sign(dir), true); } else { spin -= Math.sign(dir) * 0.4; idle = 0; wake = 1; } return;
    }
    if (typing || e.repeat) return; if (c === 'KeyQ') open(tab - 1, !!a?.closest('.lk-tabs')); else if (c === 'KeyE') open(tab + 1, !!a?.closest('.lk-tabs')); else if (c === 'KeyR') dice.click(); else if (c === 'KeyZ') back.click(); else if (c === 'KeyA') { spin -= 0.4; idle = 0; wake = 1; } else if (c === 'KeyD') { spin += 0.4; idle = 0; wake = 1; } else if (c === 'Enter' && (!a || a === document.body || a === root)) { stop(); go.click(); }
  }
  let done: (l: Look | null) => void = () => {}, closed = false;
  function close(l: Look | null) { if (closed) return; closed = true; keys = null; cancelAnimationFrame(raf); root.remove(); stage.close(); cache.clear(); before?.focus?.({ preventScroll: true }); done(l); }
  shut.onclick = () => close(null); keys = key; document.body.append(root); open(0); root.tabIndex = -1; root.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
  return new Promise(r => { done = r; });
}
