// Lantern elders: trees big enough to live in. A winding trunk on spread roots, broad level boughs to build on, and leaves in flat tiers like parasols.
// The wood is real blocks, so it can be climbed, cut and built on; the leaves are props. Used for wild ones (world.ts) and for planted ones (grove.ts).
import { B, H, hash, type PropType } from './world';

export interface Elder { x: number; y: number; z: number; cells: [number, number, number, number][]; crowns: [PropType, number, number, number, number][]; /** height of the lower boughs */ deck: number; top: number }
/** y = the ground it stands on. size 1 = a wild one, 0.72 = one you planted. */
export function growElder(x: number, y: number, z: number, seed: number, size = 1): Elder {
  let n = 0; const rnd = () => hash(x * 7 + ++n, z * 3, seed + 900), put = new Map<string, [number, number, number, number]>(), crowns: Elder['crowns'] = [], W = B.elder_wood;
  const b = (u: number, h: number, v: number) => { const Y = y + h; if (Y > 0 && Y < H) put.set(`${x + u},${Y},${z + v}`, [x + u, Y, z + v, W]); };
  const disc = (cx: number, h: number, cz: number, r: number) => { const R = Math.ceil(r); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) if (u * u + v * v <= r * r + 0.3) b(Math.round(cx) + u, h, Math.round(cz) + v); };
  const crown = (u: number, h: number, v: number) => { u = Math.round(u); v = Math.round(v); if (y + h < H - 2) crowns.push(['canopy', x + u, y + h, z + v, Math.floor(rnd() * 4)]); };
  const top = Math.round((13 + rnd() * 2) * size), low = Math.round((7 + rnd()) * size), a0 = rnd() * 6.283, lean = (1.6 + rnd() * 1.4) * size, at = (h: number): [number, number] => { const t = h / top, s = Math.sin(t * 3.3) * lean; return [Math.cos(a0) * s, Math.sin(a0) * s]; };
  for (let h = -3; h <= top; h++) { const [u, v] = at(Math.max(0, h)), t = Math.max(0, h) / top; disc(u, h, v, (t < 0.14 ? 2.3 - t * 5 : 1.5 - t * 0.2) * (size < 1 ? 0.85 : 1)); }
  for (let k = 0; k < 6; k++) { // roots, running out over the ground
    const a = a0 + k * 1.047 + (rnd() - 0.5) * 0.5, L = (4 + rnd() * 2.4) * size, bend = (rnd() - 0.5) * 0.9; for (let d = 1.2; d <= L; d += 0.5) { const q = a + bend * d / L, u = Math.round(Math.cos(q) * d), v = Math.round(Math.sin(q) * d), h = Math.round(3.4 * size * (1 - d / L) ** 1.6); for (let j = -3; j <= h; j++) b(u, j, v); }
  }
  for (let k = 0; k < 3; k++) { // three boughs, each ending in a level floor
    const a = a0 + 0.9 + k * 2.094 + (rnd() - 0.5) * 0.5, L = (7 + rnd() * 2) * size, h0 = low + k % 2, [u0, v0] = at(h0), C = Math.cos(a), S = Math.sin(a), e = h0 + 1, r = 2.6 * size + 0.3;
    for (let d = 1; d <= L; d += 0.5) { const h = h0 + Math.round(Math.min(1, d / L * 1.6)); disc(u0 + C * d, h, v0 + S * d, 1); }
    disc(u0 + C * L, e, v0 + S * L, r); const rim = L + r - 0.4, u = u0 + C * rim, v = v0 + S * rim; for (let j = 0; j <= 4; j++) b(Math.round(u + C * j * 0.22), e + j, Math.round(v + S * j * 0.22)); crown(u + C, e + 5, v + S);
  }
  { const [u, v] = at(top), r = 3.6 * size; disc(u, top, v, r); // the high floor, with five thin limbs holding the roof of leaves above it
    for (let k = 0; k < 5; k++) { const a = a0 + k * 1.257 + 0.4, C = Math.cos(a), S = Math.sin(a), tall = 4 + (k & 1); for (let j = 0; j <= tall; j++) b(Math.round(u + C * (r - 0.3 + j * 0.3)), top + j, Math.round(v + S * (r - 0.3 + j * 0.3))); crown(u + C * (r + 1.2), top + tall + 1, v + S * (r + 1.2)); } crown(u, top + 6, v); }
  return { x, y, z, cells: [...put.values()], crowns, deck: y + low + 2, top: y + top + 1 };
}

/** A wreck run aground on a shoal: half a hull, heeled over, with its chest still dry on the high end of the deck. */
export function sunk(x: number, z: number, seed: number): { x: number; z: number; cells: [number, number, number, number][]; chest: [number, number, number]; rot: number } {
  const put = new Map<string, [number, number, number, number]>(), rot = Math.floor(hash(x, z, seed + 970) * 4), r = (q: number) => hash(x + q * 7, z - q * 3, seed + 971), S = 12, b = (u: number, y: number, v: number, id: number) => { let a = u, c = v; for (let k = rot; k > 0; k--) [a, c] = [c, -a]; put.set(`${a},${y},${c}`, [x + a, y, z + c, id]); };
  for (let v = -7; v <= 6; v++) { const w = v > 2 ? 3 - Math.floor((v - 2) * 0.7) : v < -5 ? 2 : 3, deck = S + Math.round((v + 3) * 0.3); if (v === -1 || v === -2) { for (const u of [-3, 3]) for (let y = 4; y < S - 1 - (r(v + u) > 0.5 ? 1 : 0); y++) b(u, y, v, B.timber); continue; } // her back is broken
    for (let u = -w; u <= w; u++) { const edge = Math.abs(u) === w, tilt = Math.round(u * 0.22); for (let y = 4; y < deck + tilt; y++) if (edge || v === 6 || v === -7) b(u, y, v, y % 3 ? B.plank : B.timber); if (r(u * 3 + v * 11) > (edge ? 0.05 : 0.2)) b(u, deck + tilt, v, edge ? B.timber : B.plank); if (edge && r(u + v * 5) > 0.45) b(u, deck + tilt + 1, v, B.timber); } }
  for (let y = S; y < S + 7; y++) b(0, y, 1, B.timber); for (let u = -2; u <= 2; u++) b(u, S + 5, 1, B.timber); for (const [u, y] of [[-2, 4], [-1, 4], [1, 4], [1, 3], [2, 4], [-2, 3], [2, 3], [2, 2]]) if (r(u * 5 + y) > 0.3) b(u, S + y, 1, B.wool); const deck = S + Math.round(7 * 0.3); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { b(i, deck, 4 + j, B.plank); } let a = 0, c = 4; for (let k = rot; k > 0; k--) [a, c] = [c, -a];
  for (const k of [`${a},${deck + 1},${c}`]) put.delete(k); return { x, z, cells: [...put.values()], chest: [x + a, deck + 1, z + c], rot };
}
