// Turns world data into triangles. Everything is vertex-coloured; the pixel look comes later in pixel.ts.
import * as THREE from 'three';
import { B, CS, Chunk, H, Prop, PropType, SEA, WATER_Y, WAYS, World, hash } from './world';
import { buildProp, buildString, looks, fenceShape } from './props';
import { FLORA } from './flora';

const col = (h: string) => new THREE.Color(h);
/** Brighter than white: reads as its own light, even at night. */
const glow = (h: string, k: number) => col(h).multiplyScalar(k);
type RGB = THREE.Color;

export class Builder {
  pos: number[] = []; nor: number[] = []; col: number[] = []; sway: number[] = []; idx: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], cs: RGB[], sway = [0, 0, 0, 0], flip = false) {
    const i = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { this.nor.push(n[0], n[1], n[2]); const q = cs[k] || cs[0]; this.col.push(q.r, q.g, q.b); this.sway.push(sway[k]); }
    if (flip) this.idx.push(i + 1, i + 2, i + 3, i + 1, i + 3, i); else this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Axis-aligned box from a minimum corner. mask: 1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: RGB, mask = 63, sw: (y: number) => number = () => 0) {
    const X = x + w, Y = y + h, Z = z + d, s0 = sw(y), s1 = sw(Y), cs = [c];
    if (mask & 1) this.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], [1, 0, 0], cs, [s0, s0, s1, s1]);
    if (mask & 2) this.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0], cs, [s0, s0, s1, s1]);
    if (mask & 4) this.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], [0, 1, 0], cs, [s1, s1, s1, s1]);
    if (mask & 8) this.quad([x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0], cs, [s0, s0, s0, s0]);
    if (mask & 16) this.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1], cs, [s0, s0, s1, s1]);
    if (mask & 32) this.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], [0, 0, -1], cs, [s0, s0, s1, s1]);
  }
  /** A lumpy ball made of small cubes, only the visible faces. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, s: number, shade: (y: number, r: number) => RGB, seed: number, sw: (y: number) => number) {
    const nx = Math.ceil(rx / s), ny = Math.ceil(ry / s), nz = Math.ceil(rz / s);
    const inside = (i: number, j: number, k: number) => {
      const d = ((i + 0.5) * s / rx) ** 2 + ((j + 0.5) * s / ry) ** 2 + ((k + 0.5) * s / rz) ** 2;
      return d < 0.82 + hash(i * 7 + seed, k * 13 + j * 31, 5) * 0.34;
    };
    for (let j = -ny; j < ny; j++) for (let k = -nz; k < nz; k++) for (let i = -nx; i < nx; i++) {
      if (!inside(i, j, k)) continue;
      const m = (inside(i + 1, j, k) ? 0 : 1) | (inside(i - 1, j, k) ? 0 : 2) | (inside(i, j + 1, k) ? 0 : 4) | (inside(i, j - 1, k) ? 0 : 8) | (inside(i, j, k + 1) ? 0 : 16) | (inside(i, j, k - 1) ? 0 : 32);
      if (m) this.box(cx + i * s, cy + j * s, cz + k * s, s, s, s, shade((j + 0.5) * s / ry, hash(i + seed, j * 17 + k, 9)), m, sw);
    }
  }
  add(o: Builder, x: number, y: number, z: number, rot: number, tint: number, shake = 0) {
    const i0 = this.pos.length / 3, c = [1, 0, -1, 0][rot & 3], s = [0, 1, 0, -1][rot & 3], b = 0.9 + tint * 0.2;
    for (let k = 0; k < o.pos.length; k += 3) {
      const px = o.pos[k], pz = o.pos[k + 2], nx = o.nor[k], nz = o.nor[k + 2];
      this.pos.push(x + px * c + pz * s + shake * o.pos[k + 1] * 0.05, y + o.pos[k + 1], z - px * s + pz * c);
      this.nor.push(nx * c + nz * s, o.nor[k + 1], -nx * s + nz * c);
      this.col.push(o.col[k] * b, o.col[k + 1] * b, o.col[k + 2] * b);
    }
    for (const v of o.sway) this.sway.push(v);
    for (const v of o.idx) this.idx.push(i0 + v);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.sway, 1));
    g.setIndex(this.idx);
    return g;
  }
}

/* ---------- block colours ---------- */
// two shades per block: the ground drifts slowly between them, so there is no checkerboard
const two = (a: string, b: string): [RGB, RGB] => [col(a), col(b)], ROCK2 = two('#8b98b4', '#6c7a9f');
const PAL: Record<number, [RGB, RGB]> = {
  [B.grass]: two('#94c06c', '#66a876'), [B.forest]: two('#5a9f7c', '#3d816f'), [B.petal_grass]: two('#9fcf9c', '#efc0cc'), [B.dirt]: two('#a96a55', '#8f5550'), [B.stone]: ROCK2, [B.sand]: two('#f0cf9c', '#e6b48f'), [B.snow]: two('#f1f3fd', '#d5def6'),
  [B.plank]: two('#c98f5f', '#b67a56'), [B.copper]: ROCK2, [B.iron]: ROCK2, [B.coal]: ROCK2, [B.diamond]: ROCK2, [B.bedrock]: two('#3b3a4c', '#2f2e40'), [B.obsidian]: two('#3a2a5c', '#291d47'),
  [B.stone_brick]: two('#a9a49d', '#918d89'), [B.mossy_brick]: two('#979a88', '#7f8878'), [B.dark_brick]: two('#54515c', '#434049'), [B.thatch]: two('#b99a66', '#a08152'), [B.glass]: two('#8fd0dc', '#7ab8dc'),
  [B.log]: two('#8a5f58', '#744b4c'), [B.leaves]: two('#5fa866', '#3c8a68'), [B.path]: two('#b98f7c', '#a57a70'), [B.farmland]: two('#7d4a50', '#693c48'), [B.wet_soil]: two('#4f2f3c', '#402634'), [B.elder_wood]: two('#8d7468', '#6c5458'), [B.rope_bridge]: two('#b08a5c', '#8d6b48'), [B.basalt]: two('#675b70', '#544c60'),
  [B.lava]: [glow('#ff6a1c', 2.3), glow('#ff4412', 2)], [B.roof_red]: two('#94503f', '#7c4038'), [B.roof_blue]: two('#4a5876', '#3b4762'), [B.wool]: two('#d9cdb6', '#c9bba2'), [B.gold]: two('#c9a04c', '#ad8439'),
  [B.plaster_cream]: two('#d8c9ab', '#c8b694'), [B.plaster_rose]: two('#bf9a86', '#ab8677'), [B.plaster_sage]: two('#9ca588', '#88927a'), [B.plaster_sky]: two('#98a5ab', '#84929b'),
  [B.roof_teal]: two('#44665f', '#365350'), [B.roof_plum]: two('#5e4854', '#4b3a46'), [B.roof_amber]: two('#a8743f', '#8f5f36'), [B.slate]: two('#626a76', '#525a66'), [B.marble]: two('#cbc6c0', '#b6b1ad'),
  [B.paver]: two('#a89b8a', '#94887b'), [B.timber]: two('#6a4a38', '#573c30'), [B.hedge]: two('#4b9164', '#377a5c'), [B.amber_lamp]: [glow('#ffb648', 2.1), glow('#ff9a3a', 2)], [B.stained_glass]: two('#d886a8', '#c479b8'),
  // 4.0
  [B.grave_turf]: two('#7f8d72', '#566a5f'), [B.grave_soil]: two('#665159', '#4b3b46'),
  [B.lush_turf]: two('#47b455', '#1a8262'), [B.mud]: two('#8a6a5c', '#6a5058'), [B.gold_turf]: two('#e8c47a', '#d49a5c'), [B.myco_turf]: two('#5b4aa2', '#33588e'), [B.prism_rock]: two('#b69cf0', '#7f9ae2'), [B.ash_sand]: two('#8d8290', '#6d6270'), [B.ice]: two('#c4ebf6', '#9ccbea'),
  [B.bamboo_wall]: two('#d8cc74', '#b4bc62'), [B.crystal_block]: [glow('#8050ff', 1.55), glow('#3c94ff', 1.55)], [B.shroom_block]: two('#cf5f94', '#8f55b4'), [B.shroom_stem]: two('#f3e8da', '#dccdd6'), [B.palm_log]: two('#c69a72', '#ab7f60'),
  // 4.2: the Hollow Keep, drab on purpose
  [B.gloom_stone]: two('#3d3c40', '#2b2a2f'), [B.gloom_floor]: two('#4a4642', '#37342f'), [B.rust_iron]: two('#4b362d', '#33251f'), [B.old_bone]: two('#aba088', '#877c66'), [B.blood_cloth]: two('#571c1a', '#3b1212'), [B.ember_vein]: two('#2f2928', '#211c1d'),
};
const NB = 80, PA = new Float32Array(NB * 6); for (const k in PAL) PAL[k].forEach((c, i) => PA.set([c.r, c.g, c.b], +k * 6 + i * 3));
const flatC = (h: string, k = 1) => { const c = glow(h, k); return [c.r, c.g, c.b]; };
// earth lies in layers: every block shows two of them, and the line between wanders on from block to block
const STRATA = ['#6d4058', '#9c5a50', '#c58a55', '#a9644f', '#7d4a56', '#d3a063', '#94554f'].map(h => flatC(h)), TOMB = ['#3f3240', '#5b4750', '#4b3b46', '#6c5660', '#46363f', '#7a6a66', '#54424c'].map(h => flatC(h)), DUNE = ['#e3a985', '#f2cfa0', '#eabd8e', '#f6dcb4', '#dd9f80'].map(h => flatC(h));
const PEBBLE = [flatC('#d9c6b8'), flatC('#8b7f96'), flatC('#efe2cf')], ROOT = flatC('#5a3546'), QUARTZ = flatC('#dcebf7', 1.05), PETAL = [flatC('#ffd0de'), flatC('#fff1f4'), flatC('#f49dbb')], CLOVER = flatC('#3f8f6c'), MOSS = flatC('#7fae7e'), MOSS2 = flatC('#5f9475');
const LEAD = flatC('#4a4460'), WARM = flatC('#ffc56a', 1.5), WARM2 = flatC('#ff9f6a', 1.35), COOL = flatC('#7fd0d8', 1.05), COOL2 = flatC('#6fa4d8', 1.02), ROSE = flatC('#f08aa0', 1.15), VIOLET = flatC('#a582dc', 1.1), GILT = flatC('#ffd98a', 1.25), PEG = flatC('#6e4038'), CREAM = flatC('#fff0d2'), AMBER = flatC('#ffc45a', 2.2);
const LAMPLIT = flatC('#ffcf6a', 1.9), CORE = flatC('#fff2b8', 2.8), BLOSSOM = flatC('#ffc4d6');
const LUSH = [flatC('#8fe06a'), flatC('#1c7a5c'), flatC('#c6ee7a')], TROPIC = [flatC('#ff8a5a'), flatC('#ffd45e'), flatC('#ff7aa8')], WET = flatC('#b99a8c'), STRAW = [flatC('#f8dc98'), flatC('#bd8448')], THREAD = flatC('#7f74d0'), SPARK = flatC('#7ff0e0', 1.7), SPARK2 = flatC('#ff9ae8', 1.6), IRIS = [flatC('#ffc8ec', 1.05), flatC('#b8f4ff', 1.08), flatC('#f0e6ff', 1.1)], EMBER = flatC('#ff7a2a', 2.1), FROST = flatC('#f4fdff', 1.08), ROPE = flatC('#8a4f42'), NODE = flatC('#f2e89a'), SPOT = flatC('#ffe9d2', 1.12), GILLS = flatC('#c9a3b4'), CUTP = flatC('#f0d3a4');

/* ---------- soft edges ---------- */
// Blocks of a kind that lean on open air have their top edge cut back: how far in, how far down. Collision stays a plain cube.
const CLS = new Uint8Array(NB), INS = [0, 0.11, 0, 0.14, 0.1, 0.14], DRP = [0, 0.13, 0, 0.14, 0.1, 0.14];
for (const b of [B.grass, B.forest, B.petal_grass, B.dirt, B.stone, B.sand, B.snow, B.path, B.farmland, B.wet_soil, B.basalt, B.copper, B.iron, B.coal, B.diamond, B.obsidian, B.lush_turf, B.mud, B.gold_turf, B.myco_turf, B.prism_rock, B.ash_sand, B.ice, B.grave_turf, B.grave_soil]) CLS[b] = 1;
CLS[B.leaves] = 3; CLS[B.hedge] = 4; CLS[B.amber_lamp] = 5; CLS[B.shroom_block] = 3; CLS[B.crystal_block] = 4;
const CAP = new Uint8Array(NB); CAP[B.grass] = CAP[B.forest] = CAP[B.petal_grass] = CAP[B.snow] = CAP[B.lush_turf] = CAP[B.gold_turf] = CAP[B.myco_turf] = CAP[B.grave_turf] = 1; // a skin of moss or snow over earth
const TURF = new Uint8Array(NB); TURF[B.grass] = TURF[B.forest] = TURF[B.petal_grass] = TURF[B.snow] = TURF[B.sand] = TURF[B.lush_turf] = TURF[B.gold_turf] = TURF[B.myco_turf] = TURF[B.mud] = TURF[B.ash_sand] = TURF[B.grave_turf] = 1;

const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], o: [0, 1, 1] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1] }, { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0] },
];
const AO = [0.52, 0.72, 0.87, 1];

/** Typed scratch space shared by all chunk building; geometry() copies out exactly what was used. */
class Sheet {
  pos = new Float32Array(60000); nor = new Int8Array(60000); col = new Float32Array(60000); sway = new Float32Array(20000); idx = new Uint32Array(30000); n = 0; i = 0;
  room(v: number, i: number) {
    while ((this.n + v) * 3 > this.pos.length) { const g = <T extends Float32Array | Int8Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b; }; this.pos = g(this.pos); this.nor = g(this.nor); this.col = g(this.col); this.sway = g(this.sway); }
    while (this.i + i > this.idx.length) { const b = new Uint32Array(this.idx.length * 2); b.set(this.idx); this.idx = b; }
  }
  reset() { this.n = this.i = 0; }
  /** one corner; returns its number */
  dot(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    const n = this.n++, o = n * 3, p = this.pos, q = this.nor, c = this.col; p[o] = x; p[o + 1] = y; p[o + 2] = z; q[o] = nx * 127; q[o + 1] = ny * 127; q[o + 2] = nz * 127; c[o] = r; c[o + 1] = g; c[o + 2] = b; this.sway[n] = 0; return n;
  }
  tri(a: number, b: number, c: number) { const o = this.i, x = this.idx; x[o] = a; x[o + 1] = b; x[o + 2] = c; this.i += 3; }
  quad(a: number, b: number, c: number, d: number, flip = false) { if (flip) { this.tri(b, c, d); this.tri(b, d, a); } else { this.tri(a, b, c); this.tri(a, c, d); } }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), v = this.n * 3;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, v), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, v), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, v), 3)); g.setAttribute('sway', new THREE.BufferAttribute(this.sway.slice(0, this.n), 1));
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? new Uint16Array(this.idx.subarray(0, this.i)) : this.idx.slice(0, this.i), 1));
    return g;
  }
}
const sheet = new Sheet();

/* ---------- painting on a face ---------- */
// The face being painted: four corners (lower left, lower right, upper right, upper left), its normal, its light and its colour.
const Q = new Float32Array(12); let qx = 0, qy = 0, qz = 0, light = 1, cr = 1, cg = 1, cb = 1, dice = 0;
const bend = (c: number, a: number, e: number) => { const l = Q[c] + (Q[c + 3] - Q[c]) * a, h = Q[c + 9] + (Q[c + 6] - Q[c + 9]) * a; return l + (h - l) * e; };
const mark4 = (a: number, e: number, off: number, r: number, g: number, b: number) => sheet.dot(bend(0, a, e) + qx * off, bend(1, a, e) + qy * off, bend(2, a, e) + qz * off, qx, qy, qz, r, g, b);
/** A flat patch with four corners in face coordinates. m = brightness against the block colour, or a fixed colour. */
function patch(a0: number, e0: number, a1: number, e1: number, a2: number, e2: number, a3: number, e3: number, m: number | number[], off = 0.012) {
  let r: number, g: number, b: number; if (typeof m === 'number') { r = cr * m; g = cg * m; b = cb * m; } else { r = m[0] * light; g = m[1] * light; b = m[2] * light; }
  sheet.quad(mark4(a0, e0, off, r, g, b), mark4(a1, e1, off, r, g, b), mark4(a2, e2, off, r, g, b), mark4(a3, e3, off, r, g, b));
}
const bar = (a0: number, e0: number, a1: number, e1: number, m: number | number[], off = 0.012) => patch(a0, e0, a1, e0, a1, e1, a0, e1, m, off);
const rhomb = (a: number, e: number, ra: number, re: number, m: number | number[], off = 0.014) => patch(a, e - re, a + ra, e, a, e + re, a - ra, e, m, off);
/** Next number of this face's own dice, 0..1 */
const roll = () => { dice = Math.imul(dice ^ (dice >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; dice ^= dice >>> 12; return ((Math.imul(dice, 0x297a2d39) >>> 8) & 0xffff) / 65536; };
/** A shard growing out of the face: base half width w, height h, its tip leaning (la, le). */
function shard(a: number, e: number, w: number, h: number, la: number, le: number, c: number[], blunt = 0) {
  const s = sheet, K = [[-w, -w * 0.8], [w * 0.8, -w], [w, w * 0.8], [-w * 0.8, w]], sh = [0.78, 1.12, 1.3, 0.92], tx = bend(0, a + la, e + le) + qx * h, ty = bend(1, a + la, e + le) + qy * h, tz = bend(2, a + la, e + le) + qz * h;
  for (let k = 0; k < 4; k++) {
    const p = K[k], q = K[(k + 1) & 3], m = sh[k], x0 = bend(0, a + p[0], e + p[1]), y0 = bend(1, a + p[0], e + p[1]), z0 = bend(2, a + p[0], e + p[1]), x1 = bend(0, a + q[0], e + q[1]), y1 = bend(1, a + q[0], e + q[1]), z1 = bend(2, a + q[0], e + q[1]);
    let nx = (x0 + x1) / 2 - tx + qx * h * 1.5, ny = (y0 + y1) / 2 - ty + qy * h * 1.5, nz = (z0 + z1) / 2 - tz + qz * h * 1.5; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const r = c[0] * m, g = c[1] * m, b = c[2] * m;
    if (!blunt) { s.tri(s.dot(x0, y0, z0, nx, ny, nz, r * 0.8, g * 0.8, b * 0.8), s.dot(x1, y1, z1, nx, ny, nz, r * 0.8, g * 0.8, b * 0.8), s.dot(tx, ty, tz, nx, ny, nz, r * 1.2, g * 1.2, b * 1.2)); continue; }
    const f = (o: number, t: number) => o + (t - o) * (1 - blunt); s.quad(s.dot(x0, y0, z0, nx, ny, nz, r, g, b), s.dot(x1, y1, z1, nx, ny, nz, r, g, b), s.dot(f(x1, tx), f(y1, ty), f(z1, tz), nx, ny, nz, r, g, b), s.dot(f(x0, tx), f(y0, ty), f(z0, tz), nx, ny, nz, r, g, b));
  }
  if (blunt) { const ids = K.map(([i, j]) => { const f = (c2: number, t: number) => { const o = bend(c2, a + i, e + j); return o + (t - o) * (1 - blunt); }; return s.dot(f(0, tx), f(1, ty), f(2, tz), qx, qy, qz, c[0] * 1.35, c[1] * 1.35, c[2] * 1.35); }); s.quad(ids[0], ids[1], ids[2], ids[3]); }
}

const ORE: Record<number, number[][]> = {
  [B.copper]: [flatC('#e8794a'), flatC('#ffb27a'), flatC('#4fb3a0')], [B.iron]: [flatC('#e6d6cf'), flatC('#b98a78')], [B.coal]: [flatC('#2a2838'), flatC('#454259')], [B.diamond]: [flatC('#58dfee', 1.5), flatC('#b7f6ff', 1.5)], [B.obsidian]: [flatC('#8a63e8', 1.1), flatC('#5a3f9c')],
};
/** Ores grow out of the rock, each in its own way. */
function grow(id: number) {
  const c = ORE[id];
  if (id === B.copper) { // a knotted vein with green bloom at its ends
    const e = 0.25 + roll() * 0.3, t = roll() * 0.35; patch(0.02, e, 0.5, e + t * 0.5, 0.5, e + t * 0.5 + 0.17, 0.02, e + 0.13, c[0], 0.014); patch(0.5, e + t * 0.5, 0.98, e + t, 0.98, e + t + 0.12, 0.5, e + t * 0.5 + 0.17, c[1], 0.014);
    shard(0.24, e + 0.1, 0.13, 0.26, 0.03, 0.04, c[0], 0.55); shard(0.66, e + t * 0.6 + 0.1, 0.16, 0.3, -0.04, 0.02, c[1], 0.5); rhomb(0.88, e + t + 0.2, 0.07, 0.06, c[2]);
  } else if (id === B.iron) { // stacked plates, like the pages of a book
    const e = 0.12 + roll() * 0.12; for (let k = 0; k < 3; k++) { const a = 0.2 + roll() * 0.4; patch(a - 0.17, e + k * 0.26, a + 0.4, e + k * 0.26 + 0.05, a + 0.33, e + k * 0.26 + 0.13, a - 0.1, e + k * 0.26 + 0.1, c[1], 0.012); shard(a + 0.1, e + k * 0.26 + 0.1, 0.11 + roll() * 0.05, 0.24, 0.02, 0.1, c[0], 0.7); }
  } else if (id === B.coal) { // a black seam with broken, blunt lumps
    const e = 0.3 + roll() * 0.2; patch(0, e - 0.16, 0.55, e - 0.22, 1, e - 0.05, 1, e + 0.18, c[0], 0.012); shard(0.3, e + 0.1, 0.17, 0.26, 0.05, 0.05, c[1], 0.62); shard(0.68, e + 0.06, 0.13, 0.2, -0.03, 0.08, c[0], 0.6); patch(0.05, e + 0.24, 0.3, e + 0.2, 0.36, e + 0.3, 0.12, e + 0.36, c[0], 0.012);
  } else { // glass-sharp fans: tall for diamond, blade-like for obsidian
    const D = id === B.diamond, a = 0.38 + roll() * 0.2, e = 0.36 + roll() * 0.18; shard(a, e, D ? 0.12 : 0.1, D ? 0.5 : 0.4, 0.05, 0.12, c[0]); shard(a + 0.22, e - 0.1, 0.09, 0.32, 0.2, 0.02, c[1]); shard(a - 0.2, e - 0.06, 0.09, 0.28, -0.18, 0.06, c[1]); shard(a + 0.06, e + 0.24, 0.07, 0.24, 0.02, 0.2, c[0]);
  }
}

const rowOfScales = (e: number, h: number, half: boolean, n: number, lo: number, hi: number) => { // overlapping rounded tiles, narrow at the foot
  const w = 1 / n; for (let k = half ? -0.5 : 0; k < n; k++) { const a = k * w, m = lo + roll() * (hi - lo), A = Math.max(0, a + 0.02), Z = Math.min(1, a + w - 0.02); if (Z - A < 0.06) continue; patch(Math.max(0, Math.min(1, a + w * 0.28)), e + h * 0.08, Math.max(0, Math.min(1, a + w * 0.72)), e + h * 0.08, Z, e + h * 0.62, A, e + h * 0.62, m); }
};
const PANES = [flatC('#9fb4b8'), flatC('#8aa3ad'), flatC('#b8b79a'), flatC('#7f98a6')], pane = (k: number) => PANES[k & 3];

/** Motifs per block. side: 0 wall, 1 top, 2 slope. x, y, z = the block. */
function motif(id: number, side: number, x: number, y: number, z: number, above: number, below: number) {
  const r = roll();
  switch (id) {
    case B.stone: case B.bedrock:
      if (r < 0.3) { patch(0, 0.12, 0.62, 0, 1, 0.26, 0.4, 0.55, 1.13); if (r < 0.14) patch(0.4, 0.55, 1, 0.26, 1, 0.86, 0.62, 1, 0.87); }
      else if (r < 0.5) patch(0.1, 0.5, 0.58, 0.08, 0.9, 0.5, 0.3, 0.96, r < 0.4 ? 0.88 : 1.12);
      else if (r < 0.54) patch(0, 0.28, 1, 0.6, 1, 0.71, 0, 0.4, QUARTZ);
      return;
    case B.copper: case B.iron: case B.coal: case B.diamond: case B.obsidian: if (side !== 2) grow(id); return;
    case B.grass: case B.forest: case B.petal_grass: {
      if (side === 2) return; const P = id === B.petal_grass;
      if (P && r < 0.62) { const n = r < 0.3 ? 4 : 2; for (let k = 0; k < n; k++) rhomb(0.12 + roll() * 0.76, 0.12 + roll() * 0.76, 0.06, 0.045, PETAL[k % 3]); return; }
      if (r < 0.2) { patch(0.1, 0.3, 0.55, 0.1, 0.68, 0.22, 0.2, 0.44, 1.09); patch(0.4, 0.72, 0.9, 0.52, 0.94, 0.64, 0.52, 0.86, 0.92); } // brush strokes
      else if (r < 0.27) { const a = 0.3 + roll() * 0.4, e = 0.3 + roll() * 0.4; rhomb(a - 0.08, e, 0.07, 0.06, CLOVER); rhomb(a + 0.08, e, 0.07, 0.06, CLOVER); rhomb(a, e + 0.11, 0.06, 0.07, CLOVER); }
      else if (r < 0.31 && id === B.grass) { rhomb(0.3 + roll() * 0.4, 0.3 + roll() * 0.4, 0.05, 0.04, PETAL[1]); rhomb(0.2 + roll() * 0.5, 0.6, 0.05, 0.04, PETAL[0]); }
      return;
    }
    case B.sand: if (side === 1 && r < 0.4) { patch(0, 0.28, 0.5, 0.36, 0.5, 0.42, 0, 0.35, 0.93); patch(0.5, 0.36, 1, 0.28, 1, 0.35, 0.5, 0.42, 0.93); } return;
    case B.snow: if (side === 1 && r < 0.22) patch(0.12, 0.3, 0.7, 0.18, 0.86, 0.34, 0.3, 0.5, 0.965); return;
    case B.path: { if (side !== 1) return; // pale stepping stones set in whatever grows around them
      const t = roll() * 0.08; patch(0.1 + t, 0.32, 0.42, 0.12 + t, 0.42, 0.62, 0.06, 0.6, PAVE[(r * 3) | 0]); patch(0.42, 0.12 + t, 0.66, 0.22, 0.64, 0.56, 0.42, 0.62, PAVE[(r * 3) | 0]);
      patch(0.6 - t, 0.72, 0.84, 0.64, 0.95, 0.84, 0.7, 0.93, PAVE[((r * 3) + 1) % 3 | 0]); if (r > 0.6) rhomb(0.26, 0.82, 0.09, 0.07, PAVE[2]); return; }
    case B.wet_soil: case B.farmland: { if (side !== 1) return; // curved raised beds, drawn on from cell to cell
      const s = sheet, c = (e: number) => Math.sin((z + 1 - e) * 0.85 + x * 0.4) * 0.07; for (const b of [0.27, 0.76]) { const K = [[-0.2, 0, 0.92], [-0.1, 0.15, 1.3], [0.08, 0.15, 1.42], [0.2, 0, 0.92]]; for (let k = 0; k < 3; k++) { const p = K[k], q = K[k + 1], nx = (k - 1) * 0.7, m = (p[2] + q[2]) / 2, R2 = cr * m, G2 = cg * m, B2 = cb * m, v = (u: number, h: number, e: number) => { const a = b + u + c(e) + Math.sin(x * 0.4 + z * 0.85) * 0; return s.dot(bend(0, a, e), bend(1, a, e) + h, bend(2, a, e), nx, 0.75, 0, R2, G2, B2); }; s.quad(v(p[0], p[1], 0), v(q[0], q[1], 0), v(q[0], q[1], 1), v(p[0], p[1], 1)); } }
      return; }
    case B.basalt: if (side === 0) { patch(0, 0, 0.3, 0, 0.3, 0.8, 0, 0.92, 1.18); patch(0.62, 0, 1, 0, 1, 1, 0.62, 0.9, 0.82); } else if (side === 1 && r < 0.7) { patch(0.12, 0.3, 0.5, 0.08, 0.5, 0.92, 0.12, 0.7, 1.13); patch(0.5, 0.08, 0.88, 0.3, 0.88, 0.7, 0.5, 0.92, 0.92); } return;
    case B.lava: patch(0, 0.2, 0.55, 0.36, 0.6, 0.56, 0, 0.42, CORE); patch(0.5, 0.7, 1, 0.55, 1, 0.68, 0.52, 0.86, AMBER); return;
    case B.plank:
      if (side === 0) { const o = (r * 3) | 0; for (let k = 0; k < 3; k++) { if (k) bar(k / 3 - 0.02, 0, k / 3 + 0.02, 1, 0.68); } bar(o / 3 + 0.02, 0, o / 3 + 0.31, 1, 1.1, 0.008); if (r < 0.6) rhomb(o / 3 + 0.165, 0.14, 0.045, 0.045, PEG); if (r > 0.3) rhomb(((o + 1) % 3) / 3 + 0.165, 0.86, 0.045, 0.045, PEG); }
      else { const f = (x + z) & 1; for (let k = 0; k < 4; k++) { const a = k * 0.5 - 0.5; if (f) { const A = Math.max(0, a), E = Math.max(0, -a), A2 = Math.min(1, a + 1), E2 = Math.min(1, 1 - a); if (A2 > A) patch(A, E, A + 0.05, E, A2, E2 - 0.05, A2, E2, 0.7); } else { const A = Math.max(0, a), E = Math.min(1, 1 + a), A2 = Math.min(1, a + 1), E2 = Math.max(0, a); if (A2 > A) patch(A, E - 0.05, A2, E2, A2, E2 + 0.05, A, E, 0.7); } } if (r < 0.35) rhomb(0.5, 0.5, 0.05, 0.05, PEG); } // herringbone
      return;
    case B.timber: if (side === 1) { bar(0.1, 0, 0.17, 1, 0.8); bar(0.83, 0, 0.9, 1, 0.8); bar(0.4, 0.1, 0.46, 0.9, 1.12); return; }
      bar(0.1, 0, 0.17, 1, 0.68); bar(0.83, 0, 0.9, 1, 0.68); if ((y & 3) === 1) { bar(0, 0.34, 1, 0.66, 0.84, 0.014); bar(0.44, 0.44, 0.56, 0.56, 0.5, 0.018); } else { bar(0.32, 0.06, 0.68, 0.94, 1.14); } return;
    case B.log: if (side === 1) { for (let k = 0; k < 3; k++) { const q = k * 2.09 + r * 2; patch(0.5, 0.5, 0.5 + Math.cos(q) * 0.42, 0.5 + Math.sin(q) * 0.42, 0.5 + Math.cos(q + 0.6) * 0.46, 0.5 + Math.sin(q + 0.6) * 0.46, 0.5 + Math.cos(q + 1.2) * 0.42, 0.5 + Math.sin(q + 1.2) * 0.42, k & 1 ? 1.45 : 1.62); } return; } // split like a cake, not ringed
      patch(0.08, 0, 0.26, 0, 0.34, 1, 0.2, 1, 0.74); patch(0.56, 0, 0.66, 0, 0.8, 1, 0.62, 1, 0.76); if (r < 0.3) patch(0.38, 0.2, 0.5, 0.16, 0.54, 0.66, 0.44, 0.74, 1.24); else if (r < 0.4) patch(0.36, 0.3, 0.56, 0.24, 0.6, 0.4, 0.42, 0.48, MOSS); return;
    case B.leaves: for (let k = 0; k < 3; k++) { const a = 0.18 + roll() * 0.6, e = 0.18 + roll() * 0.6; patch(a, e - 0.17, a + 0.13, e, a, e + 0.17, a - 0.13, e, k & 1 ? 0.78 : 1.24); } return;
    case B.hedge: for (let k = 0; k < 3; k++) { const a = 0.16 + k * 0.31, e = 0.2 + roll() * 0.6; patch(a, e - 0.16, a + 0.14, e, a, e + 0.16, a - 0.14, e, k & 1 ? 0.8 : 1.22); } if (r < 0.5) { rhomb(0.3 + r, 0.7, 0.06, 0.06, BLOSSOM); rhomb(0.7 - r * 0.6, 0.32, 0.05, 0.05, PETAL[1]); } return;
    case B.thatch: { for (let k = 0; k < 3; k++) { bar(0, k / 3, 1, k / 3 + 0.06, 0.72); for (let q = 0; q < 3; q++) { const a = (q + ((k * 0.37 + r) % 1) * 0.6) / 3; bar(a, k / 3 + 0.1, a + 0.05, k / 3 + 0.33, q & 1 ? 0.84 : 1.16, 0.008); } } return; } // bundles of straw
case B.roof_red: case B.roof_blue: case B.roof_teal: case B.roof_plum: case B.roof_amber: { for (let k = 0; k < 2; k++) { const e = k * 0.5, o = ((k + y + (side ? z : 0)) & 1) * 0.25; bar(0, e, 1, e + 0.07, 0.68); for (const a of [0.125, 0.625]) bar(a + o, e + 0.07, a + o + 0.06, e + 0.5, 0.76); bar(0.2 + o, e + 0.38, 0.62 + o, e + 0.45, 1.16, 0.014); } if (r < 0.25) bar(0.3, 0.1, 0.5, 0.34, 1.12, 0.008); return; } // square shingles, each course shifted by half
    case B.wool: if (side !== 1) { patch(0, 0.04, 0.5, 0.14, 0.5, 0.2, 0, 0.1, 0.86); patch(0.5, 0.14, 1, 0.04, 1, 0.1, 0.5, 0.2, 0.86); } return;
    case B.glass: case B.stained_glass: { const S = id === B.stained_glass, k = (x + y * 2 + z) & 3; // leaded lattice, warm and cool panes
      cr = LEAD[0] * light; cg = LEAD[1] * light; cb = LEAD[2] * light; bar(0, 0, 1, 1, 1, 0.004); const p = S ? [ROSE, WARM, VIOLET, COOL] : [pane(k), pane(k + 1), pane(k + 2), pane(k + 3)];
      if (S) { bar(0.08, 0.06, 0.46, 0.94, [0.34, 0.16, 0.14], 0.012); bar(0.54, 0.06, 0.92, 0.94, [0.16, 0.2, 0.32], 0.012); bar(0.3, 0.36, 0.7, 0.64, [0.5, 0.36, 0.16], 0.016); return; }
      void p; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) bar(0.07 + i * 0.47, 0.06 + j * 0.47, 0.46 + i * 0.47, 0.47 + j * 0.47, pane(k + i + j), 0.012); return; } // four plain panes in a dark frame
    case B.stone_brick: case B.mossy_brick: case B.dark_brick: { // fitted stones, no two alike; now and then one carries a carved lantern
      const jt = id === B.dark_brick ? 0.66 : 0.7, v = (r * 4) | 0, w = 0.055;
      if (v === 0) { patch(0, 0.42, 1, 0.56, 1, 0.56 + w, 0, 0.42 + w, jt); patch(0.56, 0.5, 0.56 + w, 0.51, 0.44 + w, 1, 0.44, 1, jt); patch(0.26, 0, 0.26 + w, 0, 0.36 + w, 0.48, 0.36, 0.47, jt); patch(0.62, 0.56, 1, 0.61, 1, 1, 0.5, 1, 1.1, 0.008); }
      else if (v === 1) { patch(0.38, 0, 0.38 + w, 0, 0.3 + w, 1, 0.3, 1, jt); patch(0.34 + w, 0.62, 1, 0.46, 1, 0.46 + w, 0.33 + w, 0.62 + w, jt); patch(0, 0.3, 0.36, 0.38, 0.36, 0.38 + w, 0, 0.3 + w, jt); patch(0.44, 0, 1, 0, 1, 0.46, 0.4, 0.6, 0.92, 0.008); }
      else if (v === 2) { patch(0, 0.66, 1, 0.54, 1, 0.54 + w, 0, 0.66 + w, jt); patch(0.66, 0, 0.66 + w, 0, 0.54 + w, 0.6, 0.54, 0.6, jt); patch(0.24, 0.66, 0.24 + w, 0.65, 0.3 + w, 1, 0.3, 1, jt); patch(0, 0, 0.64, 0, 0.53, 0.58, 0, 0.64, 1.07, 0.008); }
      else { patch(0, 0.5, 0.5, 0.34, 0.5, 0.34 + w, 0, 0.5 + w, jt); patch(0.5, 0.34, 1, 0.62, 1, 0.62 + w, 0.5, 0.34 + w, jt); patch(0.48, 0.36, 0.48 + w, 0.36, 0.62 + w, 1, 0.62, 1, jt); }
      if (id === B.mossy_brick) { patch(0.04, 0.02, 0.5, 0.04, 0.42, 0.2, 0.1, 0.28, MOSS, 0.018); if (r < 0.6) patch(0.55, 0.62, 0.86, 0.56, 0.94, 0.78, 0.64, 0.84, MOSS2, 0.018); }
      return; }
    case B.gold: patch(0, 0.1, 0.5, 0.24, 0.5, 0.32, 0, 0.18, 0.74); patch(0.5, 0.24, 1, 0.1, 1, 0.18, 0.5, 0.32, 0.74); rhomb(0.5, 0.64, 0.24, 0.24, 1.35); rhomb(0.5, 0.64, 0.1, 0.1, 0.72, 0.018); return;
    case B.plaster_cream: case B.plaster_rose: case B.plaster_sage: case B.plaster_sky: // limewash, darker at the foot
      if (side !== 0) return; if (below < B.plaster_cream || below > B.plaster_sky) bar(0, 0, 1, 0.08, 0.8); if (r < 0.45) patch(0.15, 0.5, 0.7, 0.36, 0.84, 0.5, 0.3, 0.66, r < 0.2 ? 0.92 : 1.05); return;
    case B.slate: for (let k = 0; k < 3; k++) { const o = roll() * 0.3; patch(0, k / 3 + 0.02, 1, k / 3 + 0.05, 1, k / 3 + 0.1, 0, k / 3 + 0.07, 0.74); patch(0.1 + o, k / 3 + 0.13, 0.5 + o, k / 3 + 0.14, 0.56 + o, k / 3 + 0.3, 0.04 + o, k / 3 + 0.28, k & 1 ? 1.16 : 1.08, 0.009); } return;
    case B.marble: patch(0, 0.3 + r * 0.2, 0.4, 0.5, 0.42, 0.55, 0, 0.36 + r * 0.2, 0.84); patch(0.4, 0.5, 1, 0.34 + r * 0.3, 1, 0.38 + r * 0.3, 0.42, 0.55, 0.86); return;
    case B.paver: { cr *= 0.74; cg *= 0.74; cb *= 0.74; const n = (x & 1) ^ (z & 1); rowOfScales(0, 0.8, n === 1, 1, 1.3, 1.42); rowOfScales(0.5, 0.8, n === 0, 1, 1.3, 1.42); return; }
    /* ----- 4.0: the new lands ----- */
    case B.grave_turf: if (side !== 1) return; // trodden flat by people who were not in a hurry
      if (r < 0.34) for (let k = 0; k < 2; k++) { const a = 0.08 + roll() * 0.55, e = 0.14 + k * 0.4 + roll() * 0.16; patch(a, e, a + 0.08, e - 0.03, a + 0.34, e + 0.07, a + 0.26, e + 0.1, k ? 1.14 : 0.86); }
      else if (r < 0.42) { const a = 0.24 + roll() * 0.3, e = 0.24 + roll() * 0.3; patch(a, e, a + 0.3, e - 0.04, a + 0.36, e + 0.26, a + 0.06, e + 0.32, 0.72); } else if (r < 0.455) { const a = 0.2 + roll() * 0.5, e = 0.2 + roll() * 0.5; bar(a, e, a + 0.2, e + 0.07, GILLS); bar(a - 0.03, e - 0.03, a + 0.04, e + 0.1, GILLS); bar(a + 0.16, e - 0.03, a + 0.23, e + 0.1, GILLS); } return;
    case B.grave_soil: if (side !== 1) return; // turned over, and not by a spade
      if (r < 0.5) { const a = 0.1 + roll() * 0.4, e = 0.14 + roll() * 0.4; patch(a, e, a + 0.3, e - 0.05, a + 0.36, e + 0.18, a + 0.05, e + 0.24, 1.2); patch(a + 0.3, e + 0.3, a + 0.52, e + 0.26, a + 0.5, e + 0.42, a + 0.26, e + 0.44, 0.78); } else if (r < 0.6) for (let k = 0; k < 3; k++) { const a = 0.25 + k * 0.16; patch(a, 0.2, a + 0.05, 0.2, a + 0.12, 0.74, a + 0.07, 0.74, 0.66); } return;
    case B.lush_turf: if (side !== 1) return; // broad leaves pressed flat, two by two
      if (r < 0.42) { const a = 0.3 + roll() * 0.4, e = 0.3 + roll() * 0.4, k = LUSH[r < 0.12 ? 0 : r < 0.38 ? 1 : 2]; patch(a, e, a + 0.12, e + 0.03, a + 0.26, e + 0.26, a + 0.05, e + 0.2, k); patch(a, e, a - 0.05, e + 0.2, a - 0.26, e + 0.26, a - 0.12, e + 0.03, k); if (r < 0.1) patch(a - 0.02, e - 0.22, a + 0.1, e - 0.14, a + 0.02, e, a - 0.1, e - 0.08, LUSH[1]); }
      else if (r < 0.52) { const a = 0.3 + roll() * 0.4, k = TROPIC[(r * 97) % 3 | 0]; bar(a, 0.44, a + 0.12, 0.56, k); bar(a + 0.04, 0.36, a + 0.08, 0.64, k); } return;
    case B.mud: if (side !== 1) return; // it never dries: wet shine, and something breathing underneath
      if (r < 0.24) { const e = 0.2 + roll() * 0.45, a = roll() * 0.3; patch(a, e, a + 0.5, e - 0.06, a + 0.62, e + 0.05, a + 0.1, e + 0.1, WET); if (r < 0.12) patch(a + 0.2, e + 0.2, a + 0.5, e + 0.17, a + 0.54, e + 0.24, a + 0.24, e + 0.27, 1.2); }
      else if (r < 0.62) { bar(0.4, 0.4, 0.62, 0.6, 0.7); bar(0.44, 0.44, 0.58, 0.56, 1.25, 0.016); } else if (r < 0.72) patch(0.12, 0.62, 0.8, 0.5, 0.9, 0.66, 0.2, 0.84, 0.86); return;
    case B.gold_turf: if (side !== 1) return; // combed by one wind, always the same way
      if (r < 0.62) for (let k = 0; k < 3; k++) { const a = 0.08 + roll() * 0.5, e = 0.1 + k * 0.28 + roll() * 0.1; patch(a, e, a + 0.06, e - 0.02, a + 0.4, e + 0.14, a + 0.34, e + 0.16, k === 1 ? STRAW[1] : STRAW[0]); } return;
    case B.myco_turf: if (side !== 1) return; // pale threads run from cell to cell, with a light where they meet
      if (r < 0.15) { const e = 0.35 + roll() * 0.2; patch(0, e, 0.5, 0.48, 0.5, 0.54, 0, e + 0.05, THREAD); patch(0.5, 0.48, 1, e + 0.1, 1, e + 0.15, 0.5, 0.54, THREAD); if (r < 0.09) patch(0.47, 0.52, 0.53, 0.52, 0.72, 1, 0.67, 1, THREAD); if (r < 0.07) bar(0.42, 0.43, 0.57, 0.58, r < 0.045 ? SPARK : SPARK2, 0.018); }
      else if (r < 0.22) { const a = 0.2 + roll() * 0.5, e = 0.2 + roll() * 0.5; bar(a, e, a + 0.09, e + 0.09, SPARK); if (r < 0.18) bar(a + 0.2, e + 0.14, a + 0.27, e + 0.21, SPARK2); } return;
    case B.prism_rock: // cut like a gem: big flat facets, now and then a seam of colour
      if (r < 0.4) { patch(0, 0, 0.56, 0, 0.36, 0.52, 0, 0.7, 1.14); patch(0.56, 0, 1, 0, 1, 0.42, 0.36, 0.52, 0.88); if (r < 0.2) patch(0.36, 0.52, 1, 0.42, 1, 1, 0.62, 1, 1.2); } else if (r < 0.66) { patch(0.5, 0.12, 0.88, 0.5, 0.5, 0.5, 0.12, 0.5, 0.86); patch(0.12, 0.5, 0.5, 0.5, 0.88, 0.5, 0.5, 0.88, 1.18); }
      else if (r < 0.74) patch(0, 0.3, 1, 0.56, 1, 0.66, 0, 0.38, IRIS[(r * 131) % 3 | 0]); return;
    case B.ash_sand: if (side === 1) { if (r < 0.3) { patch(0, 0.3, 0.5, 0.42, 0.5, 0.48, 0, 0.36, 1.16); patch(0.5, 0.42, 1, 0.3, 1, 0.36, 0.5, 0.48, 1.16); } else if (r < 0.42) { const a = 0.2 + roll() * 0.5, e = 0.2 + roll() * 0.5; bar(a, e, a + 0.12, e + 0.1, 0.7); } else if (r < 0.455) { const a = 0.2 + roll() * 0.5; bar(a, 0.4, a + 0.09, 0.49, EMBER); } } else if (side === 0) { bar(0, 0.3, 1, 0.42, 0.82); if (r < 0.4) bar(0, 0.68, 1, 0.76, 1.14); } return;
    case B.ice: if (side === 1) { if (r < 0.5) { patch(0.12, 0.2, 0.24, 0.2, 0.6, 0.62, 0.48, 0.62, FROST); patch(0.42, 0.16, 0.48, 0.16, 0.72, 0.44, 0.66, 0.44, FROST); } else if (r < 0.72) { patch(0, 0.5, 0.45, 0.42, 0.45, 0.48, 0, 0.56, 0.84); patch(0.42, 0.42, 0.48, 0.44, 0.7, 1, 0.64, 1, 0.84); patch(0.45, 0.42, 1, 0.2, 1, 0.25, 0.45, 0.48, 0.84); } } else if (side === 0) { bar(0, 0.62, 1, 0.8, FROST); patch(0.2, 0, 0.36, 0, 0.5, 0.6, 0.34, 0.6, 1.14); } return;
    case B.bamboo_wall: if (side === 1) { for (let k = 0; k < 4; k++) { bar(k / 4 + 0.03, 0.06, k / 4 + 0.22, 0.94, k & 1 ? 1.12 : 0.92); } bar(0, 0.4, 1, 0.52, ROPE, 0.018); return; }
      for (let k = 0; k < 4; k++) { const a = k / 4, e = 0.18 + ((k * 7 + x * 3 + z * 5 + y * 2) & 3) * 0.17; bar(a, 0, a + 0.05, 1, 0.62); bar(a + 0.09, 0, a + 0.14, 1, 1.2, 0.008); bar(a + 0.05, e, a + 0.25, e + 0.06, NODE); bar(a + 0.05, e - 0.05, a + 0.25, e, 0.74); } if (above !== id) { bar(0, 0.8, 1, 0.93, ROPE, 0.018); for (let k = 0; k < 4; k++) bar(k / 4 + 0.1, 0.8, k / 4 + 0.16, 0.93, GILT, 0.022); } return;
    case B.crystal_block: { const k = (x + y + z) & 1; patch(0, 0, 0.5, 0, 0.32, 0.4, 0, 0.55, k ? 1.35 : 0.7); patch(0.5, 0, 1, 0, 1, 0.5, 0.32, 0.4, k ? 0.74 : 1.25); patch(0, 0.55, 0.32, 0.4, 0.6, 1, 0, 1, 0.86); if (side !== 2) patch(0.44, 0.44, 0.8, 0.52, 0.86, 0.86, 0.62, 0.78, CORE_ICE, 0.018); return; }
    case B.shroom_block: if (side === 2) return; { const k = roll(); if (r < 0.7) { const a = 0.12 + roll() * 0.4, w = 0.18 + k * 0.16; bar(a, 0.3, a + w, 0.3 + w, SPOT); bar(a + 0.03, 0.27, a + w - 0.03, 0.33 + w, SPOT); } if (r < 0.36) bar(0.72, 0.7, 0.86, 0.84, SPOT); if (side === 0 && below !== id) { bar(0, 0, 1, 0.12, GILLS); for (let q = 0; q < 5; q++) bar(q / 5 + 0.07, 0, q / 5 + 0.13, 0.12, 0.6, 0.016); } return; }
    case B.shroom_stem: if (side === 1) { bar(0.14, 0.14, 0.86, 0.86, GILLS); bar(0.24, 0.24, 0.76, 0.76, 1.04, 0.018); bar(0.4, 0.4, 0.6, 0.6, GILLS, 0.022); return; } if (side === 0) { for (let k = 0; k < 3; k++) { const a = 0.1 + k * 0.3 + roll() * 0.08; patch(a, 0, a + 0.06, 0, a + 0.1, 1, a + 0.04, 1, k & 1 ? 1.06 : 0.86); } if (above === B.shroom_block || (r < 0.12 && above !== 0)) { bar(0, 0.72, 1, 0.84, 1.08, 0.02); bar(0, 0.66, 1, 0.72, 0.72, 0.02); } } return;
    case B.palm_log: if (side === 1) { bar(0.12, 0.12, 0.88, 0.88, CUTP); for (let k = 0; k < 6; k++) bar(0.22 + (k % 3) * 0.24, 0.26 + (k > 2 ? 0.34 : 0), 0.3 + (k % 3) * 0.24, 0.34 + (k > 2 ? 0.34 : 0), 0.82, 0.018); return; } // no rings, only dots: a palm is really a very tall grass
      if (side === 0) for (let k = 0; k < 3; k++) { const e = k / 3, o = ((k + y) & 1) * 0.5; bar(0, e, 1, e + 0.07, 0.62); patch(Math.max(0, o - 0.25), e + 0.07, o + 0.25, e + 0.07, o + 0.2, e + 0.22, Math.max(0, o - 0.2), e + 0.22, 1.18, 0.02); if (o === 0) patch(0.75, e + 0.07, 1, e + 0.07, 1, e + 0.22, 0.8, e + 0.22, 1.18, 0.02); } return;
    /* ----- 4.2: the Hollow Keep ----- */
    case B.gloom_stone: { if (side === 2) return; const w = 0.06, o = 0.2 + roll() * 0.5; // big ashlar, split by age
      if (side === 0) { bar(0, 0, 1, w, 0.55); bar(o, w, o + w, 1, 0.6); if (r < 0.3) patch(0.1, 0.9, 0.16, 0.9, 0.5, 0.35, 0.46, 0.33, 0.5, 0.016); else if (r < 0.55) patch(0.55, 0.55, 0.9, 0.5, 0.94, 0.82, 0.6, 0.9, 1.18); }
      else if (r < 0.4) patch(0.1, 0.2, 0.7, 0.14, 0.82, 0.6, 0.2, 0.72, r < 0.2 ? 1.14 : 0.82); return; }
    case B.gloom_floor: { if (side !== 1) { bar(0, 0, 1, 0.07, 0.6); return; } bar(0, 0, 1, 0.045, 0.62); bar(0, 0, 0.045, 1, 0.62); // worn flagstones
      if (r < 0.22) { patch(0.2, 0.05, 0.25, 0.05, 0.62, 0.55, 0.56, 0.57, 0.55, 0.016); patch(0.56, 0.55, 0.62, 0.55, 0.5, 0.96, 0.46, 0.94, 0.55, 0.016); } else if (r < 0.34) patch(0.3, 0.3, 0.8, 0.36, 0.72, 0.8, 0.24, 0.66, 0.84); return; }
    case B.rust_iron: if (side === 2) return; bar(0, 0, 1, 0.08, 0.6); bar(0, 0.92, 1, 1, 1.25); for (const a of [0.12, 0.8]) for (const e of [0.18, 0.74]) bar(a, e, a + 0.08, e + 0.08, 1.45, 0.018); if (r < 0.4) patch(0.3, 0.08, 0.52, 0.08, 0.46, 0.7, 0.4, 0.66, RUST); return;
    case B.old_bone: if (side === 2) return; if (r < 0.45) patch(0.18, 0.2, 0.22, 0.2, 0.7, 0.8, 0.66, 0.82, 0.62); if (side === 0) bar(0, 0, 1, 0.06, 0.66); return;
    case B.blood_cloth: if (side === 1) return; bar(0.18, 0, 0.3, 1, 0.68); bar(0.68, 0, 0.76, 1, 1.22); return;
    case B.ember_vein: { if (side === 2) return; const a = 0.25 + roll() * 0.4; // a crack with fire behind it
      patch(a, 0, a + 0.1, 0, a + 0.22, 0.5, a + 0.14, 0.52, FIRE_IN, 0.016); patch(a + 0.14, 0.5, a + 0.22, 0.5, a, 1, a - 0.07, 1, FIRE_IN, 0.016); if (r < 0.5) patch(a + 0.18, 0.46, a + 0.18, 0.55, 0.96, 0.7, 0.96, 0.66, EMBER_DIM, 0.017); return; }
    case B.amber_lamp: if (side === 2) return; if (side === 0) { bar(0, 0, 1, 0.12, IRONW); bar(0, 0.88, 1, 1, IRONW); bar(0, 0, 0.09, 1, IRONW); bar(0.91, 0, 1, 1, IRONW); rhomb(0.5, 0.5, 0.26, 0.34, CORE, 0.016); } else rhomb(0.5, 0.5, 0.4, 0.4, IRONW); return;
  }
}
const CORE_ICE = flatC('#d0b4ff', 2);
const FIRE_IN = flatC('#ff4a1c', 1.9), EMBER_DIM = flatC('#b8260f', 1.4), RUST = flatC('#7a4426');
const PAVE = [flatC('#e6d6c2'), flatC('#d3bfb4'), flatC('#c4b3b6')], TEAL = flatC('#3f9c94'), IRONW = flatC('#4a4460'), STENCIL = [flatC('#d9785c'), flatC('#a84f6c'), flatC('#4f8f7c'), flatC('#4f6fae')];

// the chunk plus a one block border, copied into one flat array: neighbours are plain index steps
const PW = CS + 2, PL = PW * PW, VOL = new Uint8Array(PL * (H + 2)), TONE = new Float32Array((CS + 1) * (CS + 1));
const step = (d: number[]) => d[0] + d[2] * PW + d[1] * PL;
const FS = FACES.map(f => ({ ...f, dn: step(f.n), du: step(f.u), dv: step(f.v) }));
/** where between its two shades the ground is */ export const mixAt = (w: World, x: number, z: number) => Math.min(1, Math.max(0, 0.5 + w.noise(x * 0.09, z * 0.09, 60) * 1.1 + w.noise(x * 0.31, z * 0.31, 61) * 0.5));
// the four corners of a top in the order of FACES[2]: which way they lie
const KX = [0, 1, 1, 0], KZ = [1, 1, 0, 0];

/** Is the top edge of this cell cut back towards d? */
const cut = (at: number, d: number) => !VOL[at + d];
/** Height of that skin at one corner of a cell: the mean of the columns that meet there, drooping a little where they meet the open. */

export function meshChunk(w: World, c: Chunk): THREE.BufferGeometry {
  const ox = c.cx * CS, oz = c.cz * CS, s = sheet; s.reset();
  VOL.fill(1, 0, PL); VOL.fill(0, PL * (H + 1));
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const b = (dx || dz ? w.chunk(c.cx + dx, c.cz + dz) : c).blocks, i0 = dx < 0 ? CS - 1 : 0, i1 = dx > 0 ? 1 : CS, j0 = dz < 0 ? CS - 1 : 0, j1 = dz > 0 ? 1 : CS, ti = 1 + dx * CS, tj = 1 + dz * CS;
    for (let y = 0; y < H; y++) for (let j = j0; j < j1; j++) { const to = (y + 1) * PL + (j + tj) * PW + ti, from = (y * CS + j) * CS; for (let i = i0; i < i1; i++) VOL[to + i] = b[from + i] === B.rope_bridge ? 0 : b[from + i]; }
  }
  for (let j = 0; j <= CS; j++) for (let i = 0; i <= CS; i++) TONE[j * (CS + 1) + i] = mixAt(w, ox + i, oz + j);
  const ao = [0, 0, 0, 0], tn = [0, 0, 0, 0], aoT = [0, 0, 0, 0], tnT = [0, 0, 0, 0], ring = new Float32Array(16 * 2), rk = new Float32Array(16);
  const shine = (at: number, id: number, F: typeof FS[0], f: number, i: number, j: number, A: number[], T: number[]) => { // corner shading and ground tone of one face
    const q = at + F.dn; for (let k = 0; k < 4; k++) { const a = k === 1 || k === 2 ? 1 : 0, e = k >= 2 ? 1 : 0, U = a ? F.du : -F.du, V = e ? F.dv : -F.dv, li = i + F.o[0] + F.u[0] * a + F.v[0] * e, lz = j + F.o[2] + F.u[2] * a + F.v[2] * e; T[k] = TONE[lz * (CS + 1) + li]; if (f === 3 || id === B.lava || id === B.amber_lamp || id === B.crystal_block) { A[k] = 1; continue; } const s1 = VOL[q + U] ? 1 : 0, s2 = VOL[q + V] ? 1 : 0; A[k] = AO[s1 && s2 ? 0 : 3 - s1 - s2 - (VOL[q + U + V] ? 1 : 0)]; }
  };
  const paint = (base: number, t: number) => { cr = (PA[base] + (PA[base + 3] - PA[base]) * t) * light; cg = (PA[base + 1] + (PA[base + 4] - PA[base + 1]) * t) * light; cb = (PA[base + 2] + (PA[base + 5] - PA[base + 2]) * t) * light; };
  for (let y = 0; y < H; y++) for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
    const at = (y + 1) * PL + (j + 1) * PW + i + 1, id = VOL[at]; if (!id) continue;
    if (VOL[at + 1] && VOL[at - 1] && VOL[at + PW] && VOL[at - PW] && VOL[at + PL] && VOL[at - PL]) continue; // buried
    const x = ox + i, z = oz + j, up = VOL[at + PL] === 0, cl = up ? CLS[id] : 0, drop = DRP[cl], under = VOL[at - PL], skin = CAP[id] === 1, rock = under === B.stone || under === B.prism_rock || under === B.basalt ? under : 0;
    const oE = cut(at, 1), oW = cut(at, -1), oS = cut(at, PW), oN = cut(at, -PW), iX = Math.min(INS[cl], oE && oW ? 0.5 : 1), iZ = Math.min(INS[cl], oS && oN ? 0.5 : 1), y1 = y + 1, yL = y1 - drop;
    /* ----- walls and underside ----- */
    for (let f = 0; f < 6; f++) {
      if (f === 2) continue; const F = FS[f]; if (VOL[at + F.dn]) continue; s.room(260, 400); shine(at, id, F, f, i, j, ao, tn);
      const top = f === 3 ? y + F.o[1] : (f === 0 ? oE : f === 1 ? oW : f === 4 ? oS : oN) ? yL : y1; for (let k = 0; k < 4; k++) { const a = k === 1 || k === 2 ? 1 : 0, e = k >= 2 ? 1 : 0; Q[k * 3] = x + F.o[0] + F.u[0] * a + F.v[0] * e; Q[k * 3 + 1] = f === 3 ? top : e ? top : y; Q[k * 3 + 2] = z + F.o[2] + F.u[2] * a + F.v[2] * e; }
      qx = F.n[0]; qy = F.n[1]; qz = F.n[2]; light = (ao[0] + ao[1] + ao[2] + ao[3]) / 4; dice = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(y * 8 + f, 83492791);
      const earth = f !== 3 && (skin || id === B.dirt || id === B.farmland || id === B.wet_soil || id === B.path || id === B.sand || id === B.mud || id === B.grave_soil);
      if (earth && !(skin && rock && up)) { // two layers of earth; under turf the upper one is the moss itself, rolling over the edge in one smooth line
        const L = id === B.sand ? DUNE : id === B.grave_turf || id === B.grave_soil ? TOMB : STRATA, n = L.length, band = (k: number) => L[(((y * 2 + k) % n) + n) % n], wave = (t: number) => { const q = t * 5.3 + y * 0.31, m = q - Math.floor(q); return Math.abs(m - 0.5) * 2; };
        const cap = skin && up, e0 = cap ? 0.8 - wave(tn[0]) * 0.3 : 0.28 + wave(tn[0]) * 0.44, e1 = cap ? 0.8 - wave(tn[1]) * 0.3 : 0.28 + wave(tn[1]) * 0.44, lo = band(0), hi = band(1);
        const put = (a: number, e: number, q: number[], m: number) => s.dot(bend(0, a, e), bend(1, a, e), bend(2, a, e), qx, qy, qz, q[0] * m, q[1] * m, q[2] * m);
        s.quad(put(0, 0, lo, ao[0]), put(1, 0, lo, ao[1]), put(1, e1, lo, ao[1]), put(0, e0, lo, ao[0])); let tC = hi; if (cap) { const p = id * 6, t = tn[0]; tC = [0, 1, 2].map(q => (PA[p + q] + (PA[p + 3 + q] - PA[p + q]) * t) * 0.84); }
        s.quad(put(0, e0, tC, ao[0]), put(1, e1, tC, ao[1]), put(1, 1, tC, ao[2]), put(0, 1, tC, ao[3]));
        const r = roll(); if (id !== B.sand) { if (r < 0.2) { const a = 0.15 + roll() * 0.5, e = 0.08 + roll() * 0.18; patch(a, e, a + 0.13, e - 0.03, a + 0.18, e + 0.1, a + 0.04, e + 0.14, PEBBLE[(r * 15) | 0]); if (r < 0.1) rhomb(a + 0.36, e + 0.14, 0.05, 0.05, PEBBLE[1]); } else if (cap && r < 0.42) { const a = 0.2 + roll() * 0.6; patch(a, 0.16, a + 0.05, 0.2, a + 0.12, 0.62, a + 0.04, 0.62, ROOT); if (r < 0.3) patch(a + 0.22, 0.34, a + 0.26, 0.36, a + 0.2, 0.62, a + 0.14, 0.62, ROOT); } }
        continue;
      }
      const base = (skin && f !== 3 ? rock || B.stone : id) * 6, v = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const t = tn[k], m = ao[k]; v[k] = s.dot(Q[k * 3], Q[k * 3 + 1], Q[k * 3 + 2], qx, qy, qz, (PA[base] + (PA[base + 3] - PA[base]) * t) * m, (PA[base + 1] + (PA[base + 4] - PA[base + 1]) * t) * m, (PA[base + 2] + (PA[base + 5] - PA[base + 2]) * t) * m); }
      s.quad(v[0], v[1], v[2], v[3], ao[0] + ao[2] < ao[1] + ao[3]); if (f === 3) continue; // undersides are never seen, they only stop the sun
      paint(base, tn[0]); motif(skin ? rock || B.stone : id, 0, x, y, z, VOL[at + PL], under);
    }
    if (!up) continue;
    /* ----- the top, cut back where it meets the open ----- */
    s.room(400, 700); shine(at, id, FS[2], 2, i, j, aoT, tnT); let base = id * 6; const t0 = (tnT[0] + tnT[2]) / 2;
    if (id === B.path) for (const d of [1, -1, PW, -PW]) if (TURF[VOL[at + d]]) { base = VOL[at + d] * 6; break; } // stepping stones lie in the grass around them
    const shade = (px: number, pz: number, k: number) => { // px, pz 0..1 inside the cell
      const a = (aoT[0] * (1 - px) + aoT[1] * px) * pz + (aoT[3] * (1 - px) + aoT[2] * px) * (1 - pz), t = (tnT[0] * (1 - px) + tnT[1] * px) * pz + (tnT[3] * (1 - px) + tnT[2] * px) * (1 - pz), m = a * k; cr = (PA[base] + (PA[base + 3] - PA[base]) * t) * m; cg = (PA[base + 1] + (PA[base + 4] - PA[base + 1]) * t) * m; cb = (PA[base + 2] + (PA[base + 5] - PA[base + 2]) * t) * m;
    };
    let rn = 0; const put = (px: number, pz: number) => { ring[rn * 2] = px; ring[rn * 2 + 1] = pz; rn++; };
    for (let k = 0; k < 4; k++) {
      const X = KX[k], Z = KZ[k], sx = X ? 1 : -1, sz = Z ? PW : -PW, openX = X ? oE : oW, openZ = Z ? oS : oN, ax = X ? 1 - iX : iX, az = Z ? 1 - iZ : iZ;
      if (!cl) { put(X, Z); continue; } if (openX && openZ) { put(ax, az); continue; } if (openX) { put(ax, Z); continue; } if (openZ) { put(X, az); continue; }
      if (!VOL[at + sx + sz] && CLS[VOL[at + sx]] === cl && CLS[VOL[at + sz]] === cl && !VOL[at + sx + PL] && !VOL[at + sz + PL] && cut(at + sz, sx) && cut(at + sx, sz)) { // an inner corner: a small valley, meeting both neighbours' slopes
        const bx = Math.min(INS[cl], cut(at + sz, -sx) ? 0.5 : 1), bz = Math.min(INS[cl], cut(at + sx, -sz) ? 0.5 : 1), P1 = [X ? 1 - bx : bx, Z], P2 = [X, Z ? 1 - bz : bz]; // P1 on the edge shared with the z neighbour, P2 with the x neighbour
        const first = k === 1 || k === 3 ? P1 : P2, second = k === 1 || k === 3 ? P2 : P1; put(first[0], first[1]); put(second[0], second[1]);
        const n = 0.5, NX = X ? n : -n, NZ = Z ? n : -n; shade(first[0], first[1], 1); const a = s.dot(x + first[0], y1, z + first[1], NX, 0.7, NZ, cr, cg, cb); shade(X, Z, 0.88); const b = s.dot(x + X, yL, z + Z, NX, 0.7, NZ, cr, cg, cb); shade(second[0], second[1], 1); const d = s.dot(x + second[0], y1, z + second[1], NX, 0.7, NZ, cr, cg, cb); s.tri(a, b, d); continue;
      }
      put(X, Z);
    }
    const v0 = s.n; for (let k = 0; k < rn; k++) { shade(ring[k * 2], ring[k * 2 + 1], 1); s.dot(x + ring[k * 2], y1, z + ring[k * 2 + 1], 0, 1, 0, cr, cg, cb); }
    if (rn === 4) s.quad(v0, v0 + 1, v0 + 2, v0 + 3, aoT[0] + aoT[2] < aoT[1] + aoT[3]); else for (let k = 1; k < rn - 1; k++) s.tri(v0, v0 + k, v0 + k + 1);
    const l0 = cl && oW ? iX : 0, l1 = cl && oE ? 1 - iX : 1, m0 = cl && oN ? iZ : 0, m1 = cl && oS ? 1 - iZ : 1, tL = (aoT[0] + aoT[1] + aoT[2] + aoT[3]) / 4;
    if (l1 - l0 > 0.3 && m1 - m0 > 0.3) {
      Q[0] = x + l0; Q[2] = z + m1; Q[3] = x + l1; Q[5] = z + m1; Q[6] = x + l1; Q[8] = z + m0; Q[9] = x + l0; Q[11] = z + m0; Q[1] = Q[4] = Q[7] = Q[10] = y1; qx = qz = 0; qy = 1; light = tL; dice = Math.imul(x, 40503) ^ Math.imul(z, 65599) ^ Math.imul(y, 104729); paint(base, t0); motif(id, 1, x, y, z, 0, under);
    }
    if (!cl || !(oE || oW || oS || oN)) continue;
    /* ----- slopes along the open sides ----- */
    for (let f = 0; f < 6; f++) {
      if (f === 2 || f === 3) continue; const F = FS[f], open = f === 0 ? oE : f === 1 ? oW : f === 4 ? oS : oN; if (!open) continue;
      const alongX = f > 3, ins = alongX ? iZ : iX, side = f === 0 || f === 4 ? 1 : 0, T0 = -F.u[0] - F.u[2] * PW, len = alongX ? iX : iZ; // T0: index step towards the left end of this side
      const oL = f === 0 ? oS : f === 1 ? oN : f === 4 ? oW : oE, oR = f === 0 ? oN : f === 1 ? oS : f === 4 ? oE : oW, l = oL ? len : 0, r = oR ? 1 - len : 1, k = 0.7, nx = F.n[0] * k, nz = F.n[2] * k;
      const pt = (a: number, e: number): [number, number] => { const inw = e * ins, p = side ? 1 - inw : inw; const tU = (alongX ? F.u[0] : F.u[2]) > 0 ? a : 1 - a; return alongX ? [tU, p] : [p, tU]; };
      const A = pt(0, 0), C = pt(1, 0), D = pt(r, 1), E = pt(l, 1), kk = 0.93;
      const cn = (p: [number, number], yy: number, m: number) => { shade(p[0], p[1], m); return s.dot(x + p[0], yy, z + p[1], nx, k, nz, cr, cg, cb); };
      s.quad(cn(A, yL, kk), cn(C, yL, kk), cn(D, y1, 1.04), cn(E, y1, 1.04));
      if (cl !== 1) { [A, C, D, E].forEach((p, q) => { Q[q * 3] = x + p[0]; Q[q * 3 + 1] = q < 2 ? yL : y1; Q[q * 3 + 2] = z + p[1]; }); qx = nx; qy = k; qz = nz; light = Math.min(1, tL + 0.12); dice = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(y * 8 + f, 6271); paint(base, t0); motif(id, 2, x, y, z, 0, under); }
      // close the little triangle where the neighbour along this side is not cut the same way
      for (let e = 0; e < 2; e++) {
        const st = e ? -T0 : T0; if (e ? oR : oL) continue; const nb = at + st; let has = 0;
        if (CLS[VOL[nb]] === cl && !VOL[nb + PL]) { if (cut(nb, F.dn)) has = Math.min(INS[cl], cut(nb, -F.dn) ? 0.5 : 1); else if (VOL[nb + F.dn] && CLS[VOL[nb + F.dn]] === cl && !VOL[nb + F.dn + PL] && cut(nb + F.dn, -T0 * (e ? -1 : 1))) has = ins; }
        if (has >= ins - 0.001) continue; const g = pt(e, 0), h = pt(e, has ? has / ins : 0), q = pt(e, 1), tx = -F.u[0] * (e ? 1 : -1), tz = -F.u[2] * (e ? 1 : -1), B2 = (skin || base !== id * 6 ? base / 6 : id) * 6, lm = tL * 0.8; cr = PA[B2] * lm; cg = PA[B2 + 1] * lm; cb = PA[B2 + 2] * lm;
        const a = s.dot(x + g[0], yL, z + g[1], tx, 0, tz, cr, cg, cb), b = s.dot(x + h[0], y1, z + h[1], tx, 0, tz, cr, cg, cb), d = s.dot(x + q[0], y1, z + q[1], tx, 0, tz, cr, cg, cb); if (e) s.tri(a, b, d); else s.tri(a, d, b);
      }
    }
  }
  for (let k = 0; k < c.blocks.length; k++) if (c.blocks[k] === B.rope_bridge) bridge(w, ox + (k & 15), k >> 8, oz + ((k >> 4) & 15));
  return s.geometry();
}
const PLANKS = [flatC('#b8905e'), flatC('#9c7449'), flatC('#c9a271')], TWINE = flatC("#d8c08c");
/** One step of a rope bridge: three loose boards on two ropes, with a hand line on each open side. Solid as a block to everything that walks. */
function bridge(w: World, x: number, y: number, z: number) {
  const s = sheet, on = (i: number, j: number) => w.get(x + i, y, z + j) !== 0, span = (i: number, j: number) => w.get(x + i, y, z + j) === B.rope_bridge, e = +span(1, 0) + +span(-1, 0), n = +span(0, 1) + +span(0, -1), X = e !== n ? e > n : on(1, 0) || on(-1, 0) ? !(on(0, 1) && on(0, -1)) : false; s.room(400, 620);
  const box = (a: number, b: number, c: number, A: number, B2: number, C: number, k: number[]) => { // along, up, across
    const x0 = x + (X ? a : c), x1 = x + (X ? A : C), z0 = z + (X ? c : a), z1 = z + (X ? C : A), y0 = y + b, y1 = y + B2, q = (p: number[][], nx: number, ny: number, nz: number, m: number) => { const d = p.map(v => s.dot(v[0], v[1], v[2], nx, ny, nz, k[0] * m, k[1] * m, k[2] * m)); s.quad(d[0], d[1], d[2], d[3]); };
    q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 1, 0, 1); q([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 1, 0, 0, 0.8); q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], -1, 0, 0, 0.8); q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 0, 1, 0.86); q([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0, 0, -1, 0.86); q([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, -1, 0, 0.6);
  };
  for (let k = 0; k < 3; k++) { const r = hash(x * 3 + k, z * 5 + y, 91), t = (r - 0.5) * 0.06; box(k / 3 + 0.03, 0.88 + t, 0.05 + r * 0.05, k / 3 + 0.3, 0.98 + t, 0.95 - r * 0.04, PLANKS[(x + z + k) % 3 & 3] ?? PLANKS[0]); }
  for (const q of [0.06, 0.9]) { box(0, 0.8, q, 1, 0.86, q + 0.05, TWINE); const i = q < 0.5 ? -1 : 1; if (X ? on(0, i) : on(i, 0)) continue; box(0, 1.56, q, 1, 1.62, q + 0.05, TWINE); box(0.47, 0.86, q, 0.52, 1.58, q + 0.04, TWINE); }
}

export function meshWater(w: World, c: Chunk): THREE.BufferGeometry | null {
  const pos: number[] = [], nor: number[] = [], shore: number[] = [], depth: number[] = [], idx: number[] = [];
  for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
    if (c.ground[j * CS + i] >= SEA) continue;
    const x = c.cx * CS + i, z = c.cz * CS + j, n = pos.length / 3;
    for (const [a, e] of [[0, 1], [1, 1], [1, 0], [0, 0]]) {
      let land = 0, d = 0;
      for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const g = w.groundOf(x + a + p, z + e + q); if (g >= SEA) land = 1; d += Math.max(0, SEA - g); }
      pos.push(x + a, WATER_Y, z + e); nor.push(0, 1, 0); shore.push(land); depth.push(d / 4);
    }
    // split along the diagonal that keeps the foam symmetrical
    if (shore[n] + shore[n + 2] > shore[n + 1] + shore[n + 3]) idx.push(n + 1, n + 2, n + 3, n + 1, n + 3, n); else idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('shore', new THREE.Float32BufferAttribute(shore, 1)); g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
  g.setIndex(idx);
  return g;
}

/* ---------- props ---------- */
const MODELS = new Map<string, Builder>();
const ramp = (cs: string[]) => { const p = cs.map(col); return (y: number, r: number) => p[Math.min(p.length - 1, Math.max(0, Math.floor(((y + 1) / 2 + (r - 0.5) * 0.35) * p.length)))]; };
const soft = (y: number) => Math.max(0, y - 0.8) * 0.045;

const TALL = new Set<string>(['oak', 'pine', 'snowpine', 'birch', 'deadtree', 'autumn', 'blossom', 'willow']), isTall = (t: string) => TALL.has(t) || !!FLORA[t]?.tree;
function model(type: PropType, v: number): Builder {
  const key = type + v; let b = MODELS.get(key); if (b) return b;
  b = shape(type, v); if (isTall(type)) for (let i = 1; i < b.pos.length; i += 3) b.pos[i] *= 1.2; // trees stand a fifth taller since 5.1
  MODELS.set(key, b); return b;
}
/** How high something stands, in blocks: trees and posts count as out of reach, the rest is measured from its model. */
const HIGH = new Map<string, number>();
export function propHigh(type: PropType): number { let h = HIGH.get(type); if (h === undefined) { h = 0; const b = model(type, 0); for (let i = 1; i < b.pos.length; i += 3) h = Math.max(h, b.pos[i]); h = isTall(type) || h > 1.4 ? Math.max(3, h) : Math.max(0.3, h); HIGH.set(type, h); } return h; }
function shape(type: PropType, v: number): Builder {
  const b = new Builder();
  const bark = col('#6b4631'), barkD = col('#543526');
  if (buildProp(b, type, v)) return b;
  if (type === 'deadtree') {
    const w = col('#7d6b66'), d = col('#5f504f'); b.box(-0.17, 0, -0.17, 0.34, 1.7, 0.34, w); b.box(-0.27, 0, -0.1, 0.54, 0.16, 0.2, d); b.box(0.1, 1, -0.09, 0.55, 0.17, 0.18, d); b.box(0.5, 1.1, -0.09, 0.16, 0.55, 0.18, w); b.box(-0.6, 1.4, -0.08, 0.5, 0.16, 0.16, d); b.box(-0.68, 1.5, -0.08, 0.16, 0.5, 0.16, w); b.box(-0.08, 1.7, -0.08, 0.17, 0.5, 0.17, d); if (v) b.box(-0.08, 1.2, 0.1, 0.16, 0.16, 0.5, d);
  } else if (type === 'lily') {
    const g = col('#4f9d57'), l = col('#6fbb62'); b.box(-0.34, 0.02, -0.28, 0.6, 0.05, 0.56, g); b.box(-0.24, 0.02, -0.36, 0.42, 0.06, 0.72, l); if (v) { b.box(-0.12, 0.08, -0.12, 0.24, 0.1, 0.24, col('#ffb3cd')); b.box(-0.06, 0.18, -0.06, 0.12, 0.08, 0.12, col('#fff2b8')); }
  } else if (type === 'reeds') {
    for (let k = 0; k < 6; k++) { const x = hash(k, v, 13) * 0.8 - 0.4, z = hash(k, v, 14) * 0.8 - 0.4, h = 1.25 + hash(k, v, 15) * 0.7; b.box(x, 0, z, 0.08, h, 0.08, col(k & 1 ? '#7fa94f' : '#5f8f4a'), 63 - 8, y => y * 0.09); if (k % 2 === 0) b.box(x - 0.035, h - 0.1, z - 0.035, 0.15, 0.34, 0.15, col('#7a4a2f'), 63, y => y * 0.09); }
  } else if (type === 'beacon') { // a cold brazier on a stone crown: the fire is drawn by someone else, at about y 2.1
    const g = col('#9a98a8'), d = col('#6f6d82'), l = col('#b9b7c6'), i = col('#3c394e'), au = col('#b9924a');
    b.box(-0.85, 0, -0.85, 1.7, 0.3, 1.7, d); b.box(-0.65, 0.3, -0.65, 1.3, 0.25, 1.3, g); b.box(-0.38, 0.55, -0.38, 0.76, 0.85, 0.76, l); b.box(-0.42, 0.85, -0.42, 0.84, 0.14, 0.84, au); b.box(-0.6, 1.35, -0.6, 1.2, 0.2, 1.2, g);
    b.box(-0.8, 1.55, -0.8, 1.6, 0.14, 1.6, i); for (const q of [-1, 1]) { b.box(q > 0 ? 0.66 : -0.8, 1.69, -0.8, 0.14, 0.3, 1.6, i); b.box(-0.8, 1.69, q > 0 ? 0.66 : -0.8, 1.6, 0.3, 0.14, i); for (const r of [-1, 1]) { b.box(q * 0.78 - 0.13, 1.5, r * 0.78 - 0.13, 0.26, 0.85, 0.26, g); b.box(q * 0.78 - 0.08, 2.35, r * 0.78 - 0.08, 0.16, 0.16, 0.16, au); } }
    b.box(-0.55, 1.7, -0.5, 0.95, 0.12, 0.25, col('#4a3630')); b.box(-0.2, 1.72, -0.55, 0.25, 0.14, 1.05, col('#57413a')); b.box(0.15, 1.7, 0.1, 0.35, 0.1, 0.35, col('#77727f'));
  } else if (type === 'campfire') {
    for (let k = 0; k < 8; k++) b.box(Math.cos(k * 0.785) * 0.4 - 0.09, 0, Math.sin(k * 0.785) * 0.4 - 0.09, 0.19, 0.16, 0.19, col(k & 1 ? '#8c909f' : '#74788a')); b.box(-0.32, 0.1, -0.08, 0.64, 0.14, 0.16, bark); b.box(-0.08, 0.18, -0.32, 0.16, 0.14, 0.64, barkD);
    const f = (y: number) => Math.max(0, y - 0.35) * 0.12; b.box(-0.2, 0.28, -0.2, 0.4, 0.28, 0.4, glow('#ff6a1c', 2.8), 63, f); b.box(-0.13, 0.5, -0.13, 0.26, 0.28, 0.26, glow('#ffa33a', 3), 63, f); b.box(-0.07, 0.72, -0.07, 0.14, 0.24, 0.14, glow('#ffe58a', 3), 63, f);
  } else if (type === 'altar') {
    const g = col('#c9c4d6'), d = col('#9893ad'); b.box(-0.55, 0, -0.45, 1.1, 0.16, 0.9, d); b.box(-0.38, 0.16, -0.3, 0.76, 0.5, 0.6, g); b.box(-0.52, 0.66, -0.42, 1.04, 0.16, 0.84, g); b.box(-0.2, 0.3, 0.29, 0.4, 0.22, 0.04, glow('#8fe3ff', 1.7)); b.box(-0.1, 0.82, -0.1, 0.2, 0.24, 0.2, glow('#a8ecff', 2)); b.box(-0.4, 0.82, -0.3, 0.12, 0.16, 0.12, col('#fff6e0')); b.box(0.28, 0.82, 0.12, 0.12, 0.2, 0.12, col('#fff6e0'));
  } else if (type === 'crystal') {
    const a = v ? glow('#c08bff', 1.7) : glow('#6fd9ff', 1.7), d = v ? glow('#7b4fd0', 1.3) : glow('#3b9fd8', 1.3); b.box(-0.4, 0, -0.36, 0.8, 0.14, 0.72, col('#6d7183')); b.box(-0.17, 0.1, -0.17, 0.34, 0.85, 0.34, a); b.box(-0.09, 0.95, -0.09, 0.18, 0.2, 0.18, glow('#eafcff', 1.9)); b.box(0.14, 0.1, 0.04, 0.24, 0.5, 0.24, d); b.box(-0.38, 0.1, -0.02, 0.22, 0.4, 0.22, d); b.box(-0.05, 0.1, 0.18, 0.18, 0.3, 0.18, a); b.box(0.06, 0.1, -0.36, 0.2, 0.42, 0.2, d);
  } else if (type === 'mushroom' || type === 'glowshroom') {
    const gl = type === 'glowshroom', st = gl ? glow('#a8e8ff', 1) : col('#f0e4cd'), cap = gl ? glow('#3fd6e8', 1.8) : col(v ? '#c98a4e' : '#d9453a'), dot = gl ? glow('#d8fbff', 2.2) : col('#fff6e0');
    for (const [x, z, h, r] of gl ? [[-0.12, -0.08, 0.5, 0.27], [0.24, 0.16, 0.3, 0.18], [-0.24, 0.26, 0.2, 0.14]] : [[-0.1, 0, 0.26, 0.2], [0.2, 0.14, 0.16, 0.13]]) { b.box(x - 0.06, 0, z - 0.06, 0.12, h, 0.12, st); b.box(x - r, h, z - r, r * 2, r * 0.6, r * 2, cap); b.box(x - r * 0.65, h + r * 0.6, z - r * 0.65, r * 1.3, r * 0.45, r * 1.3, cap); b.box(x - r * 0.3, h + r * 1.05, z - r * 0.3, r * 0.5, 0.03, r * 0.5, dot); b.box(x + r - 0.02, h + 0.03, z - 0.04, 0.04, 0.07, 0.09, dot); }
  } else if (type === 'bones') {
    const w = col('#ece3cf'), d = col('#c4b89e'), k0 = col('#3a3344'); b.box(-0.36, 0, -0.3, 0.34, 0.3, 0.32, w); b.box(-0.32, 0.1, 0.01, 0.09, 0.1, 0.03, k0); b.box(-0.15, 0.1, 0.01, 0.09, 0.1, 0.03, k0); b.box(0.02, 0, -0.06, 0.44, 0.1, 0.1, d); for (const x of [0.1, 0.24, 0.38]) { b.box(x, 0.05, -0.24, 0.07, 0.22, 0.07, w); b.box(x, 0.05, 0.12, 0.07, 0.22, 0.07, w); b.box(x, 0.22, -0.24, 0.07, 0.07, 0.43, w); } b.box(-0.3, 0, 0.24, 0.45, 0.09, 0.1, d);
  } else if (type === 'tallgrass') {
    for (let k = 0; k < 7; k++) { const x = hash(k, v, 13) * 0.84 - 0.42, z = hash(k, v, 14) * 0.84 - 0.42; b.box(x, 0, z, 0.09, 0.5 + hash(k, v, 15) * 0.42, 0.09, col(['#8fc455', '#6fae4c', '#a5d163'][k % 3]), 63 - 8, y => y * 0.22); }
  } else {
    const cs = (type === 'drygrass' ? ['#c9a35a', '#b88f4b'] : ['#8fc455', '#6fae4c', '#a5d163']).map(col), n = type === 'flower' ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const a = hash(k, v, 3), e = hash(k, v, 4), h = 0.22 + hash(k, v, 5) * 0.24, x = a * 0.8 - 0.4, z = e * 0.8 - 0.4;
      b.box(x, 0, z, 0.075, h, 0.075, cs[k % cs.length], 63 - 8, y => y * 0.3);
      if (type === 'flower') { b.box(x - 0.06, h, z - 0.06, 0.19, 0.11, 0.19, col(['#ffd45e', '#ff8fb0', '#f4f1ff', '#9fa8ff'][v % 4]), 63, y => y * 0.3); b.box(x, h + 0.11, z, 0.075, 0.04, 0.075, col('#fff4c4'), 63, y => y * 0.3); }
    }
  }
  return b;
}
/** One prop on its own, standing at the origin: for previews and held items. */
export const propGeometry = (type: PropType, v = 0): THREE.BufferGeometry => model(type, v).geometry();

interface Frozen { pos: Float32Array; nor: Float32Array; col: Float32Array; sway: Float32Array; idx: Uint32Array }
const FROZEN = new Map<Builder, Frozen>();
const frozen = (b: Builder) => { let f = FROZEN.get(b); if (!f) FROZEN.set(b, (f = { pos: new Float32Array(b.pos), nor: new Float32Array(b.nor), col: new Float32Array(b.col), sway: new Float32Array(b.sway), idx: new Uint32Array(b.idx) })); return f; };

/** A fence as it stands: a post, and half a hurdle towards every neighbour. */
const RAILS = new Map<number, Builder>();
function railing(m: number): Builder {
  let b = RAILS.get(m); if (b) return b; b = new Builder(); fenceShape(b, WAYS.flatMap(([i, j], k) => { const v = (m >> (k * 2)) & 3; return v ? [[i, j, v === 2 ? 1 : v === 3 ? -1 : 0]] : []; })); RAILS.set(m, b); return b;
}
export function meshProps(props: Prop[], w?: World): THREE.BufferGeometry {
  const s = sheet; s.reset();
  for (const p of props) {
    const v = p.type === 'oak' ? (p.tint > 0.93 ? 2 : p.tint > 0.3 ? 1 : 0) : Math.floor(p.tint * 40) % looks(p.type);
    const join = w && p.type === 'fence' ? w.fenceJoin(p) : 0, o = frozen(join ? railing(join) : model(p.type, v)), n = o.sway.length, m = o.idx.length; s.room(n, m);
    const { pos, nor, col, sway, idx } = s, R = join ? 0 : p.rot & 3, c = [1, 0, -1, 0][R], q = [0, 1, 0, -1][R], b = 0.9 + ((p.tint * 7) % 1) * 0.2, X = p.x + 0.5, Z = p.z + 0.5, sh = p.shake * 0.05, n0 = s.n;
    for (let k = 0, t = n0 * 3; k < n * 3; k += 3, t += 3) {
      const px = o.pos[k], py = o.pos[k + 1], pz = o.pos[k + 2], nx = o.nor[k], nz = o.nor[k + 2];
      pos[t] = X + px * c + pz * q + sh * py; pos[t + 1] = p.y + py; pos[t + 2] = Z - px * q + pz * c;
      nor[t] = (nx * c + nz * q) * 127; nor[t + 1] = o.nor[k + 1] * 127; nor[t + 2] = (nz * c - nx * q) * 127;
      col[t] = o.col[k] * b; col[t + 1] = o.col[k + 1] * b; col[t + 2] = o.col[k + 2] * b;
    }
    sway.set(o.sway, n0); for (let k = 0; k < m; k++) idx[s.i + k] = n0 + o.idx[k];
    s.n += n; s.i += m;
    for (const l of p.links ?? []) { // strings of lanterns to the next post
      const g = new Builder(); buildString(g, X, p.y + 2.5, Z, ...l); const n1 = s.n, k = g.sway.length; s.room(k, g.idx.length); s.pos.set(g.pos, n1 * 3); s.col.set(g.col, n1 * 3); s.sway.set(g.sway, n1); for (let q = 0; q < k * 3; q++) s.nor[n1 * 3 + q] = g.nor[q] * 127; for (let q = 0; q < g.idx.length; q++) s.idx[s.i + q] = n1 + g.idx[q]; s.n += k; s.i += g.idx.length;
    }
  }
  return s.geometry();
}

/* ---------- the distance ---------- */
/** two shades of a block, six numbers from k * 6 */ export const SHADES = PA;
/** the average colour of cut earth, sand and rock */ export const CUT: Record<number, number[]> = { [B.dirt]: flatC('#96584f'), [B.sand]: flatC('#eabf93'), [B.grave_soil]: flatC('#54424c') };
/** does a wall of this block show the earth under its skin? */ export const skinned = (id: number) => CAP[id] === 1;
export interface Far { h: number; boxes: [number, number, number, number, number, number, number, number, number, number][] }
const FARS = new Map<string, Far | null>();
/** A prop from far away: a few boxes, cut from the real model. fine = more of them, for what stands just past the real land. null = too small to bother. */
export function farModel(p: Prop, fine = false): Far | null {
  const v = p.type === 'oak' ? (p.tint > 0.93 ? 2 : p.tint > 0.3 ? 1 : 0) : Math.floor(p.tint * 40) % looks(p.type), key = p.type + v + (fine ? '+' : ''); let f = FARS.get(key); if (f !== undefined) return f;
  const o = model(p.type, v); let H1 = 0; for (let k = 1; k < o.pos.length; k += 3) H1 = Math.max(H1, o.pos[k]);
  if (H1 < 1.7) f = null; else {
    // slices of a sixth, then neighbours of about the same width become one box
    const N = fine ? 9 : 6, sl = Array.from({ length: N }, () => ({ x: 0, X: 0, z: 0, Z: 0, r: 0, g: 0, b: 0, n: 0 }));
    for (let q = 0; q < o.pos.length; q += 12) { let y0 = 1e9, y1 = -1e9; for (let k = 0; k < 4; k++) { y0 = Math.min(y0, o.pos[q + k * 3 + 1]); y1 = Math.max(y1, o.pos[q + k * 3 + 1]); } const a = Math.max(0, Math.min(N - 1, Math.floor(y0 / H1 * N + 0.01))), e = Math.max(a, Math.min(N - 1, Math.ceil(y1 / H1 * N - 0.01) - 1));
      for (let s = a; s <= e; s++) { const S = sl[s]; for (let k = 0; k < 4; k++) { const x = o.pos[q + k * 3], z = o.pos[q + k * 3 + 2]; S.x += Math.max(0, -x); S.X += Math.max(0, x); S.z += Math.max(0, -z); S.Z += Math.max(0, z); S.r += o.col[q + k * 3]; S.g += o.col[q + k * 3 + 1]; S.b += o.col[q + k * 3 + 2]; S.n++; } } }
    const out: Far['boxes'] = []; let from = 0; const at = sl.map(S => S.n ? { x: S.x / S.n * 2.35, X: S.X / S.n * 2.35, z: S.z / S.n * 2.35, Z: S.Z / S.n * 2.35, r: S.r / S.n, g: S.g / S.n, b: S.b / S.n } : null);
    const wide = (k: number) => at[k] ? at[k]!.x + at[k]!.X + at[k]!.z + at[k]!.Z : 0;
    for (let k = 1; k <= N; k++) if (k === N || Math.abs(wide(k) - wide(from)) > (fine ? 0.16 : 0.35) * Math.max(wide(k), wide(from))) { let n = 0; const a = [0, 0, 0, 0, 0, 0, 0]; for (let s = from; s < k; s++) { const q = at[s]; if (!q) continue; n++; [q.x, q.X, q.z, q.Z, q.r, q.g, q.b].forEach((t, i) => (a[i] += t)); } if (n) out.push([-a[0] / n, H1 / N * from, -a[2] / n, Math.max(0.3, (a[0] + a[1]) / n), H1 / N * (k - from), Math.max(0.3, (a[2] + a[3]) / n), a[4] / n, a[5] / n, a[6] / n, 0]); from = k; }
    f = { h: H1, boxes: out };
  }
  FARS.set(key, f); return f;
}
