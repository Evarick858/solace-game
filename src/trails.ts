// Small things beside the way: smoke, footprints, cairns, empty tents, carved stones, somebody who is lost, birds over a far place, and a song at night.
// None of it is world: only meshes in the scene, placed by the seed, so every old and new world has them and no block ever moves.
import * as THREE from 'three';
import type { Box } from './actors';
import { Cloud } from './ambience';
import { Builder, meshProps } from './mesh';
import { Folk, emoteShape, folkLook, type Mover } from './npcs';
import { uniforms, worldMaterial } from './pixel';
import { Pen } from './props';
import { BIOME_NAME, SEA, SOLID_PROP, clamp, hash, lerp, smooth, type Prop } from './world';
import type { Game, ItemId, Structure } from './api';

export interface TrailHooks { /** the boss-map region being followed, if any: middle and radius */ chart(): { x: number; z: number; r: number; kind: string } | null; /** give something to the hero */ give(id: ItemId, n: number): void }
type Use = { label: string; go: () => void } | null;
export type WayKind = 'smoke' | 'prints' | 'cairn' | 'tent' | 'stone' | 'trader';
/** What one square of the map holds. s: a number of its own for every small choice. */
interface Spot { key: string; kind: WayKind; x: number; y: number; z: number; yaw: number; s: number; /** footprints: x, z, way they look */ path: [number, number, number][] }
interface Live { s: Spot; m: THREE.Mesh; /** how long ago it was opened: 0 never, 1 today, 2 a while */ st: number; aim: Structure | null; folk: Person | null }
interface Job { gen: Generator<undefined, unknown>; done: (v: never) => void }

const CELL = 120, REFILL = 12, MOST = 6, COME = 60, GO = 80, SEE = 215;
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** the same rule as events.ts: +x is east, -z is north */
export const compass = (dx: number, dz: number) => COMPASS[(Math.round(Math.atan2(dx, -dz) / 0.7854) + 8) % 8];
const howFar = (d: number) => (d < 90 ? 'close enough to shout at' : d < 220 ? 'a short walk' : d < 480 ? 'a good walk' : d < 900 ? 'half a day on foot' : d < 1700 ? 'a whole day on foot' : 'very far, and then a bit');
const K = (h: string, k = 1) => new THREE.Color(h).multiplyScalar(k), TAU = Math.PI * 2, rnd = (a: number, b: number) => a + Math.random() * (b - a), one = <T,>(l: readonly T[], r = Math.random()): T => l[Math.min(l.length - 1, Math.floor(r * l.length))];
/** Places nothing may point at: some are found by bought maps only, some everybody knows, some are only holes in a hill. */
const SECRET = new Set<string>(['beacon', 'keep', 'galleon', 'nest', 'abyss', 'evening', 'evebeacon', 'threshold', 'cavemouth']);

/* =============================== words =============================== */
const CAMP_NOTES = ['"Gone to look at a hill. If I am not back, it was a good hill."', '"Help yourself. I made too much. I always make too much. There used to be five of us."', '"Do not let the fire go out. It is not for me. It is for whoever is cold next."', '"I heard footsteps and hid. They were mine. I am leaving now, with dignity."', '"The stew is fine. The mushrooms in it are PROBABLY fine."', '"Sat here an hour and nobody wanted anything from me. Ten out of ten."', '"If you are Marrow: I went on ahead. If you are not Marrow: have you seen Marrow?"'];
const TENT_NOTES = ['"Day 9. I have told the kettle everything. It is a good listener, until it boils."', '"Went to find water. Found a very nice view instead. Still thirsty."', '"To whoever finds this tent: it leaks on the left. I slept on the right. I miss sleeping on the left."', '"I packed for two out of habit. Take the other half."', '"Map says road. There is no road. I have started to suspect the map of being a drawing."', '"My feet and I are no longer speaking."', '"I said I would be home before the first snow. I did not say which one."', '"Three rules for the road. Dry socks. Dry socks. I forgot the third, my feet were wet."', '"She asked me to bring back something blue. Everything out here is blue in the evening. I could not fit it in the bag."', '"The Dark came close tonight. I sang to it, badly. It left. I choose to be offended."', '"If this tent is still standing, then I finally learned the knot. Tell my father."', '"I am not lost. I am somewhere else first."', '"Walked back to check that I had put the fire out. I had. Walked back again. I had."', '"Left the lantern lit. It costs oil, I know. But somebody might be looking for a light."'];
const LORE = ['"Before the beacons there was one candle, and a long queue."', '"A keeper does not guard the light from the Dark. A keeper guards the people from forgetting it."', '"They built the towers so that each could see two others. Nobody was ever meant to burn alone."', '"On the last evening all the keepers rang at once. Then, one by one, they did not."', '"The Dark was not always hungry. Something taught it."', '"One light in the chain burned higher than the rest. She had a name. The moss has it now."', '"When a beacon dies its stones stay warm for a year. We checked. We went on checking."', '"Here the wood carriers rested. Forty logs to a winter, uphill, and they sang the whole way. Badly."', '"If you light one again, stand back a little. It will be very glad to see you."'];
const WHO: Record<string, string> = { keep: 'The one who counts the bell', galleon: 'The one who will not leave without him', nest: 'The one who burns what is left' };
const LUMI: Record<string, string> = {
  prints: 'Lumi: Footprints! Somebody walked here, carrying something heavy. Look how deep. ...We are going to follow them. Of course we are.', cairn: 'Lumi: Somebody stacked stones, and put the longest one on top, like an arrow. People do love to point.', tent: 'Lumi: Hello? ...Nobody home. The blanket is still folded. I hope they are only late.',
  stone: 'Lumi: The stone is humming. Very low, like a cat that knows something.', trader: 'Lumi: There is a person! Just sitting there! Be nice. Say hello. Do NOT lead with the sword.',
};
const NAMES = ['Perrin', 'Sorrel', 'Hobble', 'Wren', 'Fennick', 'Ansel', 'Thistle', 'Corwin', 'Marlow', 'Quill'];
const MEET = ['Oh, a person! I have been lost since Tuesday. I think it was Tuesday. I am also lost in the week.', 'Do not mind me. I am resting. I have been resting for two days, because I do not know which way to stop.', 'I sell maps. Yes. Go on. Laugh. Everybody does, and then nobody buys one.', 'I followed a goose. It seemed so sure of itself.'];
const YES = ['Bless you. I walk quietly and complain only uphill.', 'Wonderful. You go first. If something jumps out, you will know before I do.', 'Good! I will be right behind you. Like a shadow, but with a pan.'];
const ROADSIDE = ['I know this tree. No. I know a different tree.', 'Is it always this dark out here, or is it something I did?', 'My pack is mostly spoons. I made one bad deal in spring, and here we are.', 'You walk fast for somebody carrying a whole sword.', 'Before the Dark I could do this road asleep. I did, once. That is how I got the pan.', 'Your little light keeps looking at me. Should I tip her?', 'If I sell this lot, I am buying a door. I miss having a door.', 'I am not out of breath. I am breathing on purpose.', 'Left here used to go to the mill. Now left just goes left.'];

/* =============================== shapes: everything stands at 0, 0 and looks at +z =============================== */
const put = (b: Builder, x: number, y: number, z: number, w: number, h: number, d: number, c: string, k = 1, sw?: (y: number) => number) => b.box(x, y, z, w, h, d, K(c, k), 63, sw);
const WOOD = '#8a5f43', WOOD2 = '#6b4631', PAPER = '#fff3d6', IRON = '#3c394e';

function camp(b: Builder, p: Pen, fire: boolean, meal: boolean, note: boolean) {
  put(b, -0.62, 0, -0.62, 1.24, 0.035, 1.24, '#6a5148'); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.52; put(b, x - 0.13, 0, z - 0.13, 0.26, 0.17 + (k % 3) * 0.04, 0.26, ['#9a9eac', '#7d8194', '#b3b5bd'][k % 3]); }
  if (fire) { p.limb([-0.38, 0.1, -0.12], 0.08, [0.36, 0.18, 0.14], 0.07, WOOD2); p.limb([-0.1, 0.12, 0.38], 0.08, [0.12, 0.2, -0.36], 0.07, '#543526'); const f = (y: number) => Math.max(0, y - 0.3) * 0.13; put(b, -0.24, 0.2, -0.24, 0.48, 0.28, 0.48, '#ff6a1c', 2.7, f); put(b, -0.17, 0.44, -0.15, 0.32, 0.3, 0.3, '#ffa33a', 3, f); put(b, -0.08, 0.7, -0.08, 0.17, 0.28, 0.17, '#ffe58a', 3, f); put(b, 0.16, 0.34, -0.2, 0.13, 0.3, 0.13, '#ff8a2a', 2.8, f); }
  else { put(b, -0.36, 0.03, -0.34, 0.72, 0.06, 0.68, '#4b4650'); put(b, -0.18, 0.08, -0.2, 0.4, 0.05, 0.36, '#8f8a94'); p.limb([-0.34, 0.1, -0.1], 0.07, [0.3, 0.13, 0.12], 0.05, '#2f2a30'); p.limb([-0.02, 0.1, 0.3], 0.06, [0.1, 0.14, -0.26], 0.045, '#3a333a'); }
  // three poles and a small pot that swings above the flames
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; p.limb([Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86], 0.05, [-Math.cos(a) * 0.1, 1.72, -Math.sin(a) * 0.1], 0.04, k ? WOOD : '#a87450'); } p.limb([0, 1.6, 0], 0.018, [0, 1.3, 0], 0.018, IRON); p.turn(0, 0, [[0.1, 1.0, IRON], [0.18, 1.08, IRON], [0.18, 1.26, '#565268'], [0.2, 1.3, '#6f6a84']]);
  // the seat: a trunk with pale ends and a folded blanket, and a stump for somebody else
  p.limb([-1.0, 0.22, -1.5], 0.23, [0.95, 0.22, -1.42], 0.21, '#7a5240'); put(b, -1.05, 0.06, -1.66, 0.05, 0.32, 0.32, '#e0b98a'); put(b, 0.94, 0.07, -1.57, 0.05, 0.3, 0.3, '#e0b98a'); put(b, -0.2, 0.4, -1.72, 0.66, 0.1, 0.5, '#b5535a'); put(b, -0.05, 0.41, -1.73, 0.12, 0.1, 0.52, '#f1d9a8'); put(b, 0.24, 0.41, -1.73, 0.12, 0.1, 0.52, '#f1d9a8'); put(b, -0.2, 0.06, -1.74, 0.66, 0.36, 0.05, '#9c444c');
  p.turn(1.42, 0.35, [[0.26, 0, '#7a5240'], [0.23, 0.36, '#e0b98a']]); put(b, 1.34, 0.36, 0.27, 0.16, 0.012, 0.16, '#b98a5c');
  // the meal on its flat stone
  p.turn(-1.25, 0.45, [[0.38, 0, '#8f93a4'], [0.34, 0.2, '#b9bcc8']]); if (meal) { p.turn(-1.25, 0.45, [[0.1, 0.2, '#8a4f36'], [0.2, 0.36, '#b06a44']]); put(b, -1.38, 0.355, 0.32, 0.26, 0.03, 0.26, '#e0893c'); put(b, -1.3, 0.38, 0.4, 0.09, 0.03, 0.08, '#8fc06a'); put(b, -1.22, 0.38, 0.5, 0.07, 0.03, 0.07, '#fff0d2'); p.limb([-1.16, 0.36, 0.42], 0.025, [-0.92, 0.56, 0.34], 0.025, '#e8d5b8'); } else { put(b, -1.38, 0.2, 0.34, 0.26, 0.05, 0.24, '#8a4f36'); put(b, -1.02, 0.2, 0.42, 0.05, 0.03, 0.26, '#e8d5b8'); }
  if (note) { put(b, -0.78, 0.44, -1.62, 0.34, 0.02, 0.28, PAPER); put(b, -0.7, 0.455, -1.55, 0.18, 0.01, 0.03, '#8d8290'); put(b, -0.7, 0.455, -1.47, 0.13, 0.01, 0.03, '#8d8290'); put(b, -0.5, 0.45, -1.44, 0.1, 0.09, 0.1, '#8f93a4'); }
}

const CANVAS: [string, string, string][] = [['#d9a05a', '#c4854a', '#8a5638'], ['#c0665e', '#a8524f', '#743a40'], ['#7f8fb8', '#6a789f', '#474f78'], ['#d8cbb0', '#c2b294', '#8f7d68'], ['#a07ab0', '#876498', '#5a4270']];
function tent(b: Builder, p: Pen, s: number, note: boolean) {
  const [A, B2, D] = CANVAS[Math.floor(s * 97) % CANVAS.length], w = 1.12, h = 1.52, f = 1.1, e = -1.35, n = 6, both = (q: number[][], c: string, inner = D) => { p.quad(q, K(c)); p.quad([...q].reverse(), K(inner)); };
  put(b, -w + 0.06, 0, e + 0.06, w * 2 - 0.12, 0.04, f - e + 0.1, '#5a4a4c');
  for (const x of [-1, 1]) for (let k = 0; k < n; k++) { const z0 = e + (f - e) * k / n, z1 = e + (f - e) * (k + 1) / n, c = k % 2 ? A : B2, q = [[x * w, 0.02, z0], [x * w, 0.02, z1], [0, h, z1], [0, h, z0]]; both(x > 0 ? q.reverse() : q, c); const t = 0.14, hem = [[x * (w + 0.012), 0.02, z0], [x * (w + 0.012), 0.02, z1], [x * (w * (1 - t) + 0.012), h * t, z1], [x * (w * (1 - t) + 0.012), h * t, z0]]; p.quad(x > 0 ? hem.reverse() : hem, K(D)); }
  p.tri([[-w, 0.02, e], [0, h, e], [w, 0.02, e]], K(B2)); p.tri([[w, 0.02, e], [0, h, e], [-w, 0.02, e]], K(D)); put(b, 0.28, 0.42, e - 0.03, 0.3, 0.3, 0.04, D); put(b, 0.33, 0.47, e - 0.045, 0.2, 0.2, 0.03, '#f1d9a8'); // a patch, sewn on at the back
  for (const x of [-1, 1]) { const q = [[0, h, f], [x * w, 0.02, f], [x * (w + 0.1), 0.02, f + 0.34], [x * 0.5, h * 0.55, f + 0.12]]; both(x > 0 ? q : q.reverse(), A, B2); } // the flaps, tied open
  for (const z of [f + 0.02, e - 0.02]) { for (const x of [-1, 1]) p.limb([x * (w + 0.06), 0, z], 0.045, [-x * 0.16, h + 0.26, z], 0.038, x > 0 ? WOOD : '#a87450'); } p.limb([0, h + 0.03, e - 0.2], 0.04, [0, h + 0.03, f + 0.26], 0.04, WOOD2);
  for (const x of [-1, 1]) for (const z of [e + 0.3, f - 0.25]) { p.limb([x * w * 0.45, h * 0.57, z], 0.013, [x * (w + 0.62), 0.04, z + 0.06], 0.013, '#f1e6cf'); put(b, x * (w + 0.62) - 0.04, 0, z + 0.02, 0.08, 0.16, 0.08, WOOD2); }
  // inside: the bed, half out of the door so that it can be seen
  put(b, -0.42, 0.04, -1.1, 0.84, 0.13, 2.3, '#4f7f9a'); for (let k = 0; k < 4; k++) put(b, -0.43, 0.05, -0.9 + k * 0.52, 0.86, 0.13, 0.16, '#e8c77a'); put(b, -0.34, 0.15, 1.18, 0.68, 0.16, 0.36, '#d8cbb8'); put(b, -0.36, 0.13, 1.2, 0.72, 0.08, 0.3, '#b9a896');
  // the lantern on its own pole, a pack, and a pair of boots that nobody is in
  p.limb([1.5, 0, 1.62], 0.055, [1.5, 1.42, 1.62], 0.045, WOOD2); p.limb([1.52, 1.36, 1.62], 0.035, [1.14, 1.46, 1.62], 0.03, WOOD2); p.lantern(1.18, 1.46, 1.62, 1.25);
  put(b, -1.72, 0, 1.0, 0.56, 0.56, 0.4, '#9a6a48'); put(b, -1.75, 0.44, 0.97, 0.62, 0.18, 0.46, '#7a4f38'); put(b, -1.6, 0.1, 1.39, 0.32, 0.24, 0.09, '#b58258'); put(b, -1.47, 0.36, 1.42, 0.07, 0.12, 0.04, '#ffce5c'); p.limb([-1.84, 0.7, 1.18], 0.11, [-1.04, 0.7, 1.22], 0.11, '#b5535a');
  for (const x of [0.66, 0.9]) { put(b, x, 0, 1.56, 0.17, 0.3, 0.17, '#5f4034'); put(b, x, 0, 1.6, 0.17, 0.13, 0.28, '#744e3c'); put(b, x + 0.02, 0.28, 1.58, 0.13, 0.03, 0.13, '#33262a'); }
  if (note) { put(b, -0.17, 0.315, 1.24, 0.32, 0.02, 0.25, PAPER); put(b, -0.1, 0.33, 1.29, 0.18, 0.01, 0.03, '#8d8290'); put(b, -0.1, 0.33, 1.37, 0.12, 0.01, 0.03, '#8d8290'); }
}

function cairn(b: Builder, p: Pen, s: number, points: boolean) {
  const C = ['#8b8ea3', '#686c84', '#a09fae', '#7c7680'], r = (k: number) => hash(Math.floor(s * 1e6), k, 31); let y = 0; put(b, -0.72, 0, -0.66, 1.4, 0.05, 1.3, '#7b7468');
  [[0.62, 0.3], [0.5, 0.25], [0.42, 0.22], [0.31, 0.19], [0.23, 0.17]].forEach(([w, h], k) => { const x = (r(k) - 0.5) * 0.12, z = (r(k + 9) - 0.5) * 0.12, v = w * (0.86 + r(k + 20) * 0.2); put(b, x - w, y, z - v, w * 2, h, v * 2, C[k % 4]); put(b, x - w * 0.9, y + h, z - v * 0.9, w * 1.8, 0.035, v * 1.8, C[(k + 2) % 4], 1.06); y += h + 0.02; });
  put(b, -0.8, 0, 0.18, 0.3, 0.2, 0.28, C[3]); put(b, 0.55, 0, -0.5, 0.28, 0.17, 0.3, C[1]); put(b, -0.62, 0.28, -0.3, 0.05, 0.08, 0.32, '#7f9a7a'); put(b, -0.3, 0.56, -0.44, 0.34, 0.05, 0.1, '#7f9a7a');
  if (points) { // the long one, whitewashed, with two red bands and a tip, like the hand of a clock
    put(b, -0.2, y, -0.85, 0.4, 0.17, 1.75, '#eee6da'); put(b, -0.27, y - 0.01, -0.95, 0.54, 0.2, 0.34, '#d6cdc4'); put(b, -0.205, y - 0.005, 0.3, 0.41, 0.18, 0.15, '#d24a3c'); put(b, -0.205, y - 0.005, 0.62, 0.41, 0.18, 0.15, '#d24a3c'); put(b, -0.34, y, 0.88, 0.68, 0.17, 0.16, '#eee6da'); put(b, -0.24, y, 1.04, 0.48, 0.17, 0.16, '#eee6da'); put(b, -0.13, y, 1.2, 0.26, 0.17, 0.18, '#d24a3c');
    for (const [z, q] of [[1.75, 0.17], [2.35, 0.14], [2.9, 0.11]]) put(b, -q, 0, z, q * 2, q * 1.2, q * 2, '#eee6da');
  }
  else { put(b, -0.17, y, -0.16, 0.34, 0.5, 0.3, '#d8d3cf'); put(b, -0.13, y + 0.5, -0.12, 0.26, 0.09, 0.22, '#fff3e0'); }
}

const RUNES = [['..#..', '.###.', '#.#.#', '..#..', '..#..', '#...#', '.###.'], ['#...#', '##.##', '#.#.#', '..#..', '..#..', '.#.#.', '#...#'], ['.###.', '#...#', '#.#.#', '#...#', '.###.', '..#..', '.###.'], ['..#..', '.#.#.', '#...#', '.#.#.', '..#..', '..#..', '#####'], ['#.#.#', '#.#.#', '.###.', '..#..', '.###.', '#...#', '#...#'], ['####.', '...#.', '.###.', '.#...', '.####', '..#..', '..#..']];
function stone(b: Builder, p: Pen, s: number, glow: string) {
  const A = '#4b4f68', B2 = '#3d4058', C = '#5d6179'; put(b, -0.82, 0, -0.56, 1.64, 0.05, 1.12, '#6d675e'); put(b, -0.64, 0, -0.34, 1.28, 0.34, 0.68, B2); put(b, -0.57, 0.3, -0.28, 1.14, 1.25, 0.56, A); put(b, -0.5, 1.55, -0.26, 1.02, 0.42, 0.5, C); put(b, -0.34, 1.97, -0.23, 0.72, 0.26, 0.42, A); put(b, -0.08, 2.23, -0.2, 0.38, 0.14, 0.34, C);
  put(b, -0.6, 0.6, -0.2, 0.05, 0.5, 0.26, C); put(b, 0.555, 0.95, -0.14, 0.04, 0.3, 0.3, B2); put(b, -0.6, 0.3, -0.31, 0.5, 0.18, 0.64, '#7f9a7a'); put(b, 0.18, 0.26, 0.24, 0.46, 0.13, 0.12, '#8fae80'); put(b, 0.1, 1.97, -0.25, 0.3, 0.05, 0.48, '#8fae80');
  const g = RUNES[Math.floor(s * 61) % RUNES.length], u = 0.125; for (const f of [1, -1]) g.forEach((row, j) => [...row].forEach((q, i) => { const x = (i - 2.5) * u, y = 1.66 - j * u; if (q === '#') put(b, x, y, f > 0 ? 0.27 : -0.3, u, u, 0.03, glow, 2.3); }));
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + s * 6, d = 1.25 + (k % 2) * 0.16, q = 0.13 + hash(k, Math.floor(s * 999), 7) * 0.09; put(b, Math.cos(a) * d - q, 0, Math.sin(a) * d - q, q * 2, q * 1.3, q * 2, k % 2 ? B2 : C); } void p;
}

function bundle(b: Builder, p: Pen, open: boolean) {
  p.turn(0, 0, [[0.78, 0, '#7d5a4c'], [0.56, 0.12, '#94695a'], [0.3, 0.19, '#7d5a4c']]); put(b, 0.42, 0, 0.36, 0.22, 0.12, 0.2, '#94695a'); put(b, -0.74, 0, -0.3, 0.18, 0.1, 0.22, '#7d5a4c'); p.limb([-0.62, 0.02, 0.42], 0.045, [0.36, 1.05, -0.5], 0.04, '#a87450'); // the stick it was carried on
  if (open) { put(b, -0.48, 0.16, -0.42, 0.96, 0.04, 0.84, '#c2685c'); put(b, -0.36, 0.19, -0.3, 0.72, 0.03, 0.6, '#8f474a'); for (const [x, z] of [[-0.6, -0.5], [0.42, -0.52], [-0.58, 0.34], [0.44, 0.36]]) put(b, x, 0.12, z, 0.2, 0.07, 0.18, '#dd8a70'); put(b, -0.1, 0.22, -0.02, 0.34, 0.04, 0.05, '#f1e6cf'); }
  else { put(b, -0.4, 0.1, -0.34, 0.8, 0.36, 0.68, '#c2685c'); put(b, -0.31, 0.44, -0.27, 0.62, 0.15, 0.54, '#dd8a70'); put(b, -0.42, 0.24, -0.1, 0.84, 0.09, 0.2, '#f1e6cf'); put(b, -0.1, 0.13, -0.36, 0.2, 0.34, 0.72, '#f1e6cf'); for (const q of [-1, 1]) put(b, q > 0 ? 0.05 : -0.3, 0.58, -0.08, 0.25, 0.2, 0.16, '#f0a080'); put(b, -0.09, 0.56, -0.09, 0.18, 0.13, 0.18, '#f1e6cf'); put(b, -0.06, 0.28, 0.33, 0.12, 0.12, 0.05, '#ffce5c', 1.3); }
}

function crossroad(b: Builder, p: Pen) { // what somebody lost sits beside
  p.limb([-1.15, 0, -0.5], 0.08, [-1.08, 1.75, -0.46], 0.065, WOOD2); put(b, -1.62, 1.25, -0.44, 1.05, 0.24, 0.07, '#c99a66'); put(b, -0.57, 1.3, -0.44, 0.13, 0.14, 0.07, '#c99a66'); put(b, -1.66, 0.92, -0.56, 0.98, 0.22, 0.07, '#b3845a'); put(b, -1.78, 0.97, -0.56, 0.12, 0.12, 0.07, '#b3845a'); // two boards, two ways, and the rain took both names
  for (const [x, y, w] of [[-1.5, 1.35, 0.2], [-1.2, 1.35, 0.1], [-1.5, 1.01, 0.12], [-1.28, 1.01, 0.24]]) put(b, x, y, y > 1.2 ? -0.365 : -0.485, w, 0.04, 0.01, '#8f6a4c');
  put(b, 0.72, 0, -0.35, 0.62, 0.44, 0.52, '#b27a4c'); put(b, 0.69, 0.4, -0.38, 0.68, 0.07, 0.58, '#d6a264'); put(b, 0.69, 0.14, -0.38, 0.68, 0.06, 0.58, '#8a5a40'); put(b, 0.9, 0.47, -0.2, 0.17, 0.12, 0.17, '#cdd6e2'); put(b, 0.95, 0.59, -0.15, 0.07, 0.05, 0.07, '#8f93a4');
  put(b, -0.05, 0.02, 0.95, 0.66, 0.025, 0.48, PAPER); put(b, 0.03, 0.045, 1.02, 0.2, 0.01, 0.05, '#c2685c'); put(b, 0.2, 0.045, 1.07, 0.05, 0.01, 0.22, '#c2685c'); put(b, 0.33, 0.045, 1.24, 0.18, 0.01, 0.05, '#7f9fc8'); put(b, 0.28, 0.02, 0.95, 0.02, 0.03, 0.48, '#dccdb0');
}

/* =============================== somebody lost =============================== */
const PACK: Box[] = [[-0.28, -0.04, -0.58, 0.56, 0.5, 0.38, '#8a5f43'], [-0.3, 0.34, -0.6, 0.6, 0.15, 0.42, '#6b4631'], [-0.18, 0.02, -0.66, 0.36, 0.24, 0.1, '#a87450'], [-0.04, 0.2, -0.68, 0.08, 0.1, 0.05, '#ffce5c'], [-0.38, 0.49, -0.52, 0.76, 0.2, 0.25, '#b5535a'], [-0.22, 0.48, -0.53, 0.07, 0.22, 0.27, '#f1d9a8'], [0.15, 0.48, -0.53, 0.07, 0.22, 0.27, '#f1d9a8'], [0.28, 0.02, -0.52, 0.05, 0.28, 0.28, '#4b4a6b'], [0.285, 0.28, -0.41, 0.045, 0.22, 0.06, '#3c394e'], [-0.2, 0.0, 0.15, 0.07, 0.4, 0.05, '#5b3a29'], [0.13, 0.0, 0.15, 0.07, 0.4, 0.05, '#5b3a29']];
const signMat = new THREE.MeshBasicMaterial({ vertexColors: true });
class Person {
  rig: Folk; name: string; pos = new THREE.Vector3(); yaw = 0; mv: Mover = { pose: 'sit', speed: 0, phase: 0, t: Math.random() * 9, headYaw: 0, wave: 0 }; bubble: THREE.Mesh; private visY = 0;
  constructor(scene: THREE.Scene, x: number, y: number, z: number, yaw: number, s: number) {
    let n = Math.floor(s * 9973), l = folkLook(n); while ((l.size ?? 1) < 0.9) l = folkLook(++n); this.name = one(NAMES, (s * 7.31) % 1);
    this.rig = new Folk({ ...l, cape: undefined, apron: undefined, scarf: '#e8a040', hold: undefined, extra: PACK as never }); this.pos.set(x, y, z); this.visY = y; this.yaw = yaw; scene.add(this.rig.root);
    this.bubble = new THREE.Mesh(emoteShape('quest'), signMat); this.bubble.position.y = this.rig.height + 0.2; this.rig.root.add(this.bubble);
  }
  face(x: number, z: number, dt: number, r = 6) { const e = Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw; this.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * r); }
  look(x: number, z: number) { const e = Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw; this.mv.headYaw = clamp(Math.atan2(Math.sin(e), Math.cos(e)), -1.1, 1.1); }
  draw(dt: number) { const m = this.mv, r = this.rig.root; m.t += dt; m.phase += dt * m.speed * 2.5; m.wave = Math.max(0, m.wave - dt); this.visY += (this.pos.y - this.visY) * Math.min(1, dt * 14); if (Math.abs(this.visY - this.pos.y) > 2) this.visY = this.pos.y; r.position.set(this.pos.x, this.visY, this.pos.z); r.rotation.y = this.yaw; this.rig.pose(dt, m); if (this.bubble.visible) { this.bubble.position.y = this.rig.height * (m.pose === 'sit' && m.speed < 0.2 ? 0.68 : 1) + 0.25 + Math.sin(m.t * 2.4) * 0.05; this.bubble.rotation.y = uniforms.uView.value.lengthSq() ? Math.atan2(-uniforms.uView.value.x, -uniforms.uView.value.z) - this.yaw : 0; } }
  free(scene: THREE.Scene) { scene.remove(this.rig.root); this.rig.dispose(); }
}
/** The one walking behind the hero. */
interface Mate { p: Person; key: string; /** where the hero walked */ way: [number, number, number][]; stuck: number; lost: number; lastD: number; chat: number; look: number; line: number; /** they are where they wanted to be */ home: Structure | null; paid: boolean }

/* =============================== a song, far away =============================== */
/** One recording of the pack, played from a spot in the dark: thin and dull from afar, clear and full close by. */
class Voice {
  private constructor(private c: AudioContext, private src: AudioBufferSourceNode, private out: GainNode, private lp: BiquadFilterNode, private pan: StereoPannerNode) {}
  static async start(sound: unknown, clip: string): Promise<Voice | null> {
    try {
      const s = sound as { ctx: AudioContext | null; pack?: { ready: boolean; has(n: string): boolean; loan(n: string): Promise<AudioBuffer | null> }; fx?: AudioNode; send?: AudioNode }, c = s.ctx; if (!c || !s.pack?.ready || !s.fx || !s.pack.has(clip)) return null; const b = await s.pack.loan(clip); if (!b) return null;
      const src = c.createBufferSource(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), out = c.createGain(), pan = c.createStereoPanner(); src.buffer = b; src.loop = true; hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4; out.gain.value = 0; // without its low strings only the melody is left
      src.connect(hp).connect(lp).connect(out).connect(pan); pan.connect(s.fx); if (s.send) { const w = c.createGain(); w.gain.value = 0.7; pan.connect(w).connect(s.send); } src.start(); return new Voice(c, src, out, lp, pan);
    } catch { return null; }
  }
  set(v: number, near: number, pan: number) { const t = this.c.currentTime; this.out.gain.setTargetAtTime(v, t, 0.35); this.lp.frequency.setTargetAtTime(900 * 9 ** near, t, 0.4); this.pan.pan.setTargetAtTime(pan, t, 0.15); }
  stop(secs: number) { const t = this.c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, secs / 4); try { this.src.stop(t + secs * 1.4); } catch { /* over already */ } this.src.onended = () => this.pan.disconnect(); }
}
interface Song { x: number; y: number; z: number; yaw: number; voice: Voice | null; gone: boolean; t: number; right: number; mesh: THREE.Mesh | null; taken: number; mote: number; said: boolean }

const C = (h: string) => new THREE.Color(h), SMOKE = C('#f3eef2'), SMOKE2 = C('#a9a4b0'), EMBERLIT = C('#ffb27a'), PRINT = C('#1e1018'), INK = C('#26242f'), INK2 = C('#3a3744'), FIRE = C('#ff8a3c'), GOLD = C('#ffce5c'), ROSE = C('#ff9ac0'), PALE = C('#fff6e0'), BLUE = C('#7ff0e0'), TMP = new THREE.Color();
const RUNE = ['#7ff0e0', '#ffd27a', '#b8a0ff'];

export class Trails {
  /** what shines, for game.ts' light map: lamps.push({ ...q, k: distance }) */ readonly glows: { x: number; y: number; z: number; r: number }[] = [];
  private spots = new Map<string, Spot | null>(); private jobs: Job[] = []; private asked = ''; private live: Live[] = []; private coming = new Set<string>(); /** squares that cannot be used just now, and until when */ private no = new Map<string, number>(); private mat = worldMaterial(false);
  private soft: Cloud; private solid: Cloud; private print: Cloud; private halo: Cloud; private glow: Cloud;
  private t = 0; private scan = 0; private check = 0; private busy = false; private quiet = 4; private todo: { t: number; f: () => void }[] = [];
  private bird = { to: null as Structure | null, next: null as Structure | null, k: 0, ask: 2, told: '', wait: 0 };
  private mate: Mate | null = null; private song: Song | null = null; private songT = rnd(25, 60); private songAsk = false; private hx = 0; private hz = 0; private vx = 0; private vz = 0;

  constructor(private g: Game, private h: TrailHooks) { const s = g.scene; this.soft = new Cloud(s, 'soft', 110); this.solid = new Cloud(s, 'solid', 130); this.print = new Cloud(s, 'soft', 260); this.halo = new Cloud(s, 'halo', 14); this.glow = new Cloud(s, 'glow', 30); }

  /* ---------- what lies in a square ---------- */
  private r(i: number, j: number, n: number) { return hash(i * 1009 + n * 7919, j * 31 + n * 17, this.g.world.seed + 970); }
  /** level and dry, R cells each way, and nothing that grows in the way */
  private level(x: number, z: number, R: number): number { const w = this.g.world, h = w.landHeight(x, z); if (h <= SEA || h > SEA + 22 || w.sea(x, z) >= 0.1) return 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if ((a || b) && w.landHeight(x + a, z + b) !== h) return 0; return h; }
  private *clean(x: number, z: number, R: number, h: number): Generator<undefined, boolean> { const w = this.g.world; for (let b = -R; b <= R; b++) { yield; for (let a = -R; a <= R; a++) { const X = x + a, Z = z + b, bio = w.biome(X, Z); if (w.goneProps.has(X + ',' + Z)) return false; const p = w.growth(X, Z, h, bio, w.skin(X, Z, h, bio, [])); if (p && (SOLID_PROP[p.type] || p.type === 'pool')) return false; } } return true; }
  private free(x: number, z: number): boolean { const w = this.g.world; return !w.structures(x, z, 60).some(s => Math.hypot(s.x - x, s.z - z) - s.r < 15) && !w.elders(x - 6, z - 6, x + 6, z + 6).length; }
  /** The find of a square, worked out a little at a time. The same seed always gives the same answer. */
  private *survey(i: number, j: number): Generator<undefined, Spot | null> {
    const r = (n: number) => this.r(i, j, n), w = this.g.world; if (r(0) >= 0.6) return null; const q = r(1), sp = w.findSpawn(); let kind: WayKind = q < 0.23 ? 'smoke' : q < 0.47 ? 'prints' : q < 0.58 ? 'cairn' : q < 0.81 ? 'tent' : q < 0.93 ? 'stone' : 'trader', R = kind === 'smoke' || kind === 'tent' ? 2 : 1;
    for (let k = 0; k < 96; k++) {
      if (k === 72 && (R > 1 || kind === 'prints')) { kind = r(2) < 0.5 ? 'cairn' : 'stone'; R = 1; } // steep or crowded country: something that needs less room
      const x = i * CELL + 8 + Math.floor(r(10 + k) * (CELL - 16)), z = j * CELL + 8 + Math.floor(r(200 + k) * (CELL - 16)); if (Math.hypot(x - sp[0], z - sp[2]) < 72) continue; if (k % 3 === 2) yield;
      const y = this.level(x, z, R); if (!y) continue; yield; if (!this.free(x, z)) continue; yield; if (!(yield* this.clean(x, z, k < 40 ? R + 1 : R, y))) continue; yield;
      const s: Spot = { key: `way:${i},${j}`, kind, x: x + 0.5, y, z: z + 0.5, yaw: r(3) * TAU, s: r(4), path: [] }; if (kind !== 'prints') return s;
      // somebody walked here: a wandering line over dry ground that ends where they stopped. Three ways are tried from every start
      for (let v = 0; v < 3; v++) {
        s.path.length = 0; const n = 14 + Math.floor(r(5) * 9), step = (35 + r(6) * 20) / n; let a = (r(300 + k) + v / 3) * TAU, turn = 0, X = x + 0.5, Z = z + 0.5, last = y, ok = true;
        for (let m = 0; m < n && ok; m++) { s.path.push([X, Z, a]); turn = clamp(turn + (r(500 + k * 30 + m) - 0.5) * 0.5, -0.42, 0.42); a += turn; X += Math.sin(a) * step; Z += Math.cos(a) * step; const h = w.landHeight(Math.floor(X), Math.floor(Z)); ok = h > SEA && Math.abs(h - last) < 4 && w.sea(X, Z) < 0.1; last = h; if (m % 5 === 4) yield; }
        if (!ok) continue; const X0 = Math.floor(X), Z0 = Math.floor(Z), h = this.level(X0, Z0, 1); if (!h || Math.hypot(X0 - sp[0], Z0 - sp[2]) < 72 || !this.free(X0, Z0)) continue; yield; if (!(yield* this.clean(X0, Z0, 2, h))) continue;
        // the square answers to where the bundle lies; the first print is path[0]
        s.x = X0 + 0.5; s.z = Z0 + 0.5; s.y = h; s.yaw = a; return s;
      }
    }
    return null;
  }
  /** The nearest big place nobody has seen yet, asked for in growing circles so that no single frame pays for all of it. */
  private *seek(x: number, z: number, most = 650): Generator<undefined, Structure | null> {
    for (const R of [160, 330, most + 50]) { const seen = this.g.save.seen, s = this.g.world.structures(x, z, R).filter(q => !SECRET.has(q.kind) && !seen.includes(q.id)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (s && Math.hypot(s.x - x, s.z - z) <= Math.min(R, most)) return s; yield; } return null;
  }
  private work() { const t = performance.now(); while (this.jobs.length && performance.now() - t < 0.35) { const j = this.jobs[0], q = j.gen.next(); if (q.done) { this.jobs.shift(); (j.done as (v: unknown) => void)(q.value); } } }
  /** Ask for the nearest square not looked at yet; when all around is known, bring in what is near. */
  private around(px: number, pz: number) {
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL); if (!this.asked) { let best = '', bi = 0, bj = 0, bd = SEE + CELL * 0.5; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = ci + i + ',' + (cj + j), d = Math.hypot((ci + i + 0.5) * CELL - px, (cj + j + 0.5) * CELL - pz); if (d < bd && !this.spots.has(k)) { bd = d; best = k; bi = ci + i; bj = cj + j; } } if (best) { this.asked = best; this.jobs.push({ gen: this.survey(bi, bj), done: ((s: Spot | null) => { this.spots.set(best, s); this.asked = ''; }) as never }); } }
    if (this.spots.size > 260) for (const k of this.spots.keys()) { const [i, j] = k.split(',').map(Number); if (Math.abs(i - ci) > 4 || Math.abs(j - cj) > 4) this.spots.delete(k); }
    for (let n = this.live.length - 1; n >= 0; n--) if (this.reach(this.live[n].s, px, pz) > GO) this.drop(this.live[n]);
    if (this.live.length + this.coming.size >= MOST) return; let s: Spot | null = null, sd = COME;
    for (const q of this.spots.values()) { if (!q || this.coming.has(q.key) || (this.no.get(q.key) ?? 0) > this.t || this.live.some(l => l.s === q)) continue; const d = this.reach(q, px, pz); if (d < sd) { sd = d; s = q; } }
    if (!s) return; if (!this.allowed(s)) { this.no.set(s.key, this.t + 20); return; } const q = s;
    if (q.kind === 'cairn') { this.coming.add(q.key); this.jobs.push({ gen: this.seek(q.x, q.z), done: ((a: Structure | null) => { if (this.coming.delete(q.key)) this.raise(q, a); }) as never }); } else this.raise(q, null);
  }
  private reach(s: Spot, x: number, z: number) { let d = Math.hypot(s.x - x, s.z - z); for (let k = 0; k < s.path.length; k += 4) d = Math.min(d, Math.hypot(s.path[k][0] - x, s.path[k][1] - z)); return d; }
  /** the ground, whether or not its chunk is there */
  private floor(x: number, z: number) { const w = this.g.world, X = Math.floor(x), Z = Math.floor(z), h = w.landHeight(X, Z); return w.chunks.has((X >> 4) + ',' + (Z >> 4)) ? w.floorAt(x, h, z) || h : h; }
  /** nobody built or dug here, and whoever was lost here is not on their way already */
  private allowed(s: Spot): boolean {
    const w = this.g.world; if (s.kind === 'trader' && (this.g.save.flags[s.key] || this.mate?.key === s.key)) return false; const a = Math.floor(s.x), b = Math.floor(s.z);
    for (let j = (b - 4) >> 4; j <= (b + 4) >> 4; j++) for (let i = (a - 4) >> 4; i <= (a + 4) >> 4; i++) if (w.editsIn(i, j)?.length) return false; if (w.addedProps.some(p => Math.abs(p[1] - a) < 6 && Math.abs(p[3] - b) < 6)) return false; return this.firm(s);
  }
  private firm(s: Spot) { for (const [a, b] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (Math.abs(this.floor(s.x + a, s.z + b) - s.y) > 0.1) return false; return true; }
  /** 0 untouched (or refilled), 1 opened today, 2 opened a while ago */
  private age(s: Spot) { const d = this.g.save.flags[s.key]; if (d === undefined) return 0; const n = this.g.day - d; return n < 1 ? 1 : n < REFILL ? 2 : 0; }
  private noted(s: Spot) { return s.kind === 'tent' || (s.kind === 'smoke' && (s.s * 13) % 1 < 0.6); }

  /* ---------- putting them there ---------- */
  private shape(l: Live): THREE.BufferGeometry {
    const b = new Builder(), p = new Pen(b), s = l.s; let yaw = s.yaw;
    if (s.kind === 'smoke') camp(b, p, l.st < 2, l.st === 0, this.noted(s)); else if (s.kind === 'tent') tent(b, p, s.s, true); else if (s.kind === 'stone') stone(b, p, s.s, one(RUNE, (s.s * 5) % 1)); else if (s.kind === 'prints') bundle(b, p, l.st > 0); else if (s.kind === 'trader') crossroad(b, p);
    else { cairn(b, p, s.s, !!l.aim); if (l.aim) yaw = Math.atan2(l.aim.x - s.x, l.aim.z - s.z); }
    const g = b.geometry(); g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(s.x, s.y, s.z)); return g; // in world coordinates: the material of the plants reads light, snow and the Dark from there
  }
  private raise(s: Spot, aim: Structure | null) {
    const l: Live = { s, m: new THREE.Mesh(undefined, this.mat), st: this.age(s), aim, folk: null }; l.m.geometry.dispose(); l.m.geometry = this.shape(l); l.m.castShadow = l.m.receiveShadow = true; this.g.scene.add(l.m); if (s.kind === 'trader') l.folk = new Person(this.g.scene, s.x, s.y, s.z, s.yaw, s.s); this.live.push(l);
  }
  private dress(l: Live) { l.m.geometry.dispose(); l.m.geometry = this.shape(l); }
  private drop(l: Live) { this.g.scene.remove(l.m); l.m.geometry.dispose(); l.folk?.free(this.g.scene); l.folk = null; const i = this.live.indexOf(l); if (i >= 0) this.live.splice(i, 1); }
  private tend(l: Live) { if (!this.firm(l.s)) { const s = l.s; this.g.bits.burst(s.x, s.y + 0.4, s.z, ['#a87450', '#c9b98e', '#8f93a4'], 14, 3); this.no.set(s.key, this.t + 60); this.drop(l); return; } const a = this.age(l.s); if (a !== l.st) { l.st = a; this.dress(l); } }

  /* ---------- what the hero can do ---------- */
  find(): Use {
    if (this.busy) return null; const p = this.g.hero.pos, near = (x: number, y: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) < r && Math.abs(y - p.y) < 2.2;
    const S = this.song; if (S?.mesh && !S.taken && near(S.x, S.y, S.z, 1.9)) return { label: 'Take what the song left', go: () => this.gift(S) };
    const m = this.mate; if (m && near(m.p.pos.x, m.p.pos.y, m.p.pos.z, m.home ? 2.8 : 2.1)) { if (m.home && !m.paid) return { label: `Talk to ${m.p.name}`, go: () => void this.thanks(m) }; if (!m.home) return { label: `Talk to ${m.p.name}`, go: () => { this.mutter(m); } }; }
    for (const l of this.live) {
      const s = l.s, r = s.kind === 'tent' ? 2.9 : s.kind === 'smoke' || s.kind === 'stone' ? 2.8 : 2.5;
      if (s.kind === 'prints' && !l.st && s.path.length && !near(s.x, s.y, s.z, 9) && near(s.path[0][0], this.floor(s.path[0][0], s.path[0][1]), s.path[0][1], 1.7)) return { label: 'Follow the prints', go: () => { const d = Math.hypot(s.x - p.x, s.z - p.z); this.g.sfx('lumi', 0.5); this.trace(s); this.g.say(`Lumi: They go ${compass(s.path[3][0] - s.path[0][0], s.path[3][1] - s.path[0][1])} first. ${d > 30 ? 'Then it gets creative.' : 'Then round and round. Like somebody looking for a good place.'}`, 4); } };
      if (!near(s.x, s.y, s.z, r)) continue;
      if (s.kind === 'trader') return l.folk ? { label: `Talk to ${l.folk.name}`, go: () => void this.meet(l) } : null;
      if (s.kind === 'cairn') return { label: 'Read the cairn', go: () => this.readCairn(l) }; if (s.kind === 'stone') return { label: 'Read the stone', go: () => this.readStone(l) };
      if (s.kind === 'prints') { if (!l.st) return { label: 'Open the bundle', go: () => this.unpack(l) }; continue; } if (s.kind === 'smoke' && !l.st) return { label: 'Take the warm meal', go: () => this.eat(l) };
      if (this.noted(s)) return { label: 'Read the note', go: () => void this.note(l) };
    }
    return null;
  }
  private spend(l: Live) { const g = this.g; g.save.flags[l.s.key] = g.day; l.st = this.age(l.s); this.dress(l); g.xp(8); g.log('ways'); g.ui.refresh(); }
  private paper(text: string, who = 'A note') { this.g.sfx('click'); return this.g.ui.talk([{ who, portrait: '', text }]); }
  private trace(s: Spot) { s.path.forEach(([x, z], k) => this.after(k * 0.11, () => { const y = this.floor(x, z); for (let q = 0; q < 3; q++) this.g.bits.spark(x + rnd(-0.2, 0.2), y + 0.15, z + rnd(-0.2, 0.2), 0, rnd(0.6, 1.5), 0, '#ffe9a8', 1.1, 0.1, -0.4); })); }

  private unpack(l: Live) {
    const g = this.g, s = l.s, day = g.save.flags[s.key] ?? 0, r = (n: number) => hash(Math.floor(s.s * 1e6) + n, day, 977); this.spend(l); g.sfx('chest', 0.7); g.bits.burst(s.x, s.y + 0.4, s.z, ['#94695a', '#c2685c', '#f1e6cf'], 12, 3); g.bits.sparkle(s.x, s.y + 0.6, s.z, ['#ffe9a8', '#ffffff'], 14, 3);
    const goods: [ItemId, number][] = [['feather', 3], ['resin', 3], ['honey', 2], ['shell', 2], ['silk', 2], ['horn', 2], ['crystal_shard', 2], ['moonfluff', 2]], a = Math.floor(r(1) * goods.length), b = (a + 1 + Math.floor(r(2) * (goods.length - 1))) % goods.length;
    this.h.give(goods[a][0], goods[a][1] + Math.floor(r(3) * 2)); if (r(4) < 0.6) this.h.give(goods[b][0], 1 + Math.floor(r(5) * 2)); this.h.give('coin', 4 + Math.floor(r(6) * 8));
    this.after(1.2, () => g.say(one(['Lumi: They buried it, so they could come back for it. ...We will say thank you very loudly.', 'Lumi: The prints stop here. They do not go on. They do not go back. I am choosing not to think about it.', 'Lumi: Somebody got tired of carrying this. I know the feeling. I have no arms, but I know it.'], r(7)), 5));
  }
  private eat(l: Live) {
    const g = this.g, s = l.s, day = g.save.flags[s.key] ?? 0, k = hash(Math.floor(s.s * 1e6), day, 978); this.spend(l); g.sfx('pickup', 0.7); this.h.give(one<ItemId>(['hunter_stew', 'porridge', 'fish_chowder', 'kale_soup', 'miners_pie', 'roast_poultry', 'steak', 'smoked_meat'], k), 1);
    this.after(0.8, () => g.say(one(['Lumi: It is still warm. They cannot be far. ...They can be a LITTLE far.', 'Lumi: One bowl, and one clean spoon next to it. I think it was for whoever came.', 'Lumi: We should leave something too. ...We are leaving a good impression.'], k), 4.5));
  }
  private async note(l: Live) {
    const s = l.s, g = this.g, list = s.kind === 'tent' ? TENT_NOTES : CAMP_NOTES; this.busy = true; try { await this.paper(one(list, (s.s * 29) % 1)); } finally { this.busy = false; } if (s.kind !== 'tent' || l.st || !this.live.includes(l)) return;
    const day = g.save.flags[s.key] ?? 0, k = hash(Math.floor(s.s * 1e6), day, 979); this.spend(l); g.sfx('pickup', 0.6); g.bits.sparkle(s.x + Math.sin(s.yaw) * 1.3, s.y + 0.5, s.z + Math.cos(s.yaw) * 1.3, ['#ffe9a8', '#ffffff'], 10, 2);
    if (k < 0.55) this.h.give(one<ItemId>(['flatbread', 'cheese', 'berry_jam', 'apple', 'honey_cake', 'smoked_meat'], k / 0.55), 2); else this.h.give('coin', 7 + Math.floor((k - 0.55) * 24)); this.after(0.7, () => g.say(one(['Lumi: The bed is made. Nobody makes a bed they are not coming back to.', 'Lumi: They left the rest for us. Well, for anybody. We are very good at being anybody.', 'Lumi: I am going to leave the lantern on. Just in case.'], hash(day + 3, Math.floor(s.s * 1e5), 5)), 4.5));
  }
  private first(l: Live) { if (this.g.save.flags[l.s.key] === undefined) { this.g.save.flags[l.s.key] = this.g.day; this.g.xp(8); this.g.log('ways'); } }
  private readCairn(l: Live) {
    const s = l.s, a = l.aim; this.first(l); if (!a) { void this.paper('"The top stone stands straight up. There is nothing more to find around here, and somebody was rather proud of it."', 'A cairn'); return; }
    const d = compass(a.x - s.x, a.z - s.z), far = howFar(Math.hypot(a.x - s.x, a.z - s.z)); void this.paper(one([`It points ${d}. Somebody thought that was worth carrying stones for.`, `The long stone points ${d}. Scratched under it, very small: "${far[0].toUpperCase() + far.slice(1)}. Wear the good boots."`, `It points ${d}. There is a fresh pebble on top. People still add one when they pass.`, `${d[0].toUpperCase() + d.slice(1)}, says the long stone. Stones do not exaggerate. It must be something.`], (s.s * 17) % 1), 'A cairn'); this.g.say(`Lumi: ${d[0].toUpperCase() + d.slice(1)}. ${far[0].toUpperCase() + far.slice(1)}, I think.`, 4);
  }
  private readStone(l: Live) {
    const s = l.s, g = this.g, q = this.h.chart(); this.first(l); g.sfx('soul', 0.35); g.bits.sparkle(s.x, s.y + 1.3, s.z, [one(RUNE, (s.s * 5) % 1), '#ffffff'], 18, 2.4); if (!q) { void this.paper(one(LORE, (s.s * 41) % 1), 'The stone'); return; }
    const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz), who = WHO[q.kind] ?? 'What you are looking for', X = Math.round(q.x), Z = Math.round(q.z), land = g.world.sea(X, Z) > 0.3 ? 'The Long Water' : BIOME_NAME[g.world.biome(X, Z)], dir = compass(dx, dz);
    void this.paper(d < q.r * 0.6 ? `The rune is so bright it hurts. "${who} is HERE. All around you. Look up from the map." The land is called ${land}.` : `The rune turns under your hand, like a needle. "${who} lies ${dir} of this stone. It is ${howFar(d)}. The land there is called ${land}."`, 'The stone');
  }

  /* ---------- somebody lost ---------- */
  private async meet(l: Live) {
    const g = this.g, f = l.folk!; this.busy = true; f.mv.wave = 1; const to = g.world.structures(f.pos.x, f.pos.z, 400).find(s => (s.kind === 'village' || s.kind === 'kingdom') && g.save.seen.includes(s.id)), P = `villager:${f.name}`;
    const where = to ? `I was on my way to ${to.name}. I think it is ${compass(to.x - f.pos.x, to.z - f.pos.z)} of here. I have been wrong before. I am wrong NOW, look at me.` : 'Any village will do. Or a beacon, if it burns. Anywhere with a light and a chair.';
    try { const k = await g.ui.talk([{ who: f.name, portrait: P, text: one(MEET, (l.s.s * 23) % 1) }, { who: f.name, portrait: P, text: where }, { who: f.name, portrait: P, text: 'May I walk behind you? I am good at behind.', choices: ['Come along', 'Not now'] }]); if (k !== 0) { g.say(`${f.name}: No, no, I understand. I will be here. That is rather the problem.`, 4); return; }
      if (!l.folk) return; this.dismiss(false); l.folk = null; f.bubble.visible = false; f.mv.pose = 'idle'; f.mv.wave = 1.4; this.mate = { p: f, key: l.s.key, way: [], stuck: 0, lost: 0, lastD: 0, chat: rnd(18, 30), look: 0, line: Math.floor(l.s.s * 50), home: null, paid: false }; g.sfx('quest', 0.6); g.say(`${f.name}: ${one(YES, (l.s.s * 31) % 1)}`, 4.5); g.ui.toast(`${f.name} walks with you`);
    } finally { this.busy = false; }
  }
  private mutter(m: Mate) { m.p.mv.wave = 0.8; this.g.say(`${m.p.name}: ${ROADSIDE[m.line++ % ROADSIDE.length]}`, 4.5); m.chat = rnd(45, 75); }
  /** They go: kindly, and back to where they were found unless they got home. */
  private dismiss(say: boolean) { const m = this.mate; if (!m) return; this.mate = null; m.p.free(this.g.scene); if (say) { this.no.set(m.key, this.t + 40); this.g.say(`Lumi: We lost ${m.p.name}. They will go back to the signpost and wait. They are very practised at it.`, 5.5); } }
  private async thanks(m: Mate) {
    const g = this.g, P = `villager:${m.p.name}`, s = m.home!, v = s.kind !== 'beacon', dark = g.dark(s.x, s.z) > 0.5; this.busy = true; m.p.mv.pose = 'talk'; m.p.bubble.visible = false;
    try { await g.ui.talk([{ who: m.p.name, portrait: P, text: !v ? 'Fire. Real fire. I can see my own hands! They are filthy. What a wonderful day.' : dark ? 'It is dark here. But these are walls, and I know which one has the biscuits behind it.' : `${s.name}! There are PEOPLE. One of them is already waving the wrong way. I am home.` }, { who: m.p.name, portrait: P, text: 'Here. No, take it. You let me walk behind you the whole way, and you never once sighed.' }]); } finally { this.busy = false; }
    if (m.paid) return; m.paid = true; m.p.mv.pose = 'idle'; m.p.mv.wave = 4; g.save.flags[m.key] = g.day; g.log('ways'); g.log('guided'); g.xp(45); g.sfx('levelup', 0.5); g.bits.sparkle(m.p.pos.x, m.p.pos.y + 1, m.p.pos.z, ['#ffce5c', '#fff6e0'], 24, 4);
    const k = hash(m.line, g.day, 971), [id, n] = one<[ItemId, number]>([['light_shard', 2], ['stardust', 2], ['diamond', 1], ['moonfluff', 3], ['silk', 4], ['crystal_shard', 4]], k); this.h.give('coin', 25 + Math.floor(hash(g.day, m.line, 972) * 16)); this.h.give(id, n); this.after(1.5, () => g.say('Lumi: We could do that as a job. Walking in front of people.', 4));
  }
  private stand(x: number, y: number, z: number): number { // height to stand at, or -1
    const w = this.g.world, f = w.floorAt(x, y + 1.05, z), X = Math.floor(x), Z = Math.floor(z); if (f > y + 1.05 || f < y - 4 || f < 1 || w.get(X, f, Z) || w.get(X, f + 1, Z) || (f < SEA && w.isWater(X, Z))) return -1; const p = w.propAt(X, Z, f), r = p && SOLID_PROP[p.type]; return r && Math.abs(p.y - f) < 1.2 && Math.hypot(p.x + 0.5 - x, p.z + 0.5 - z) < r + 0.22 ? -1 : f;
  }
  private walk(m: Mate, dt: number) {
    const g = this.g, h = g.hero, p = m.p, q = p.pos, dx = h.pos.x - q.x, dz = h.pos.z - q.z, d = Math.hypot(dx, dz); p.look(h.pos.x, h.pos.z);
    if (g.hp <= 0 || (d > 60 && d - m.lastD > 25)) { if (m.paid) { this.mate = null; p.free(g.scene); } else this.dismiss(g.hp > 0); return; } m.lastD = d;
    if (m.home) { p.mv.speed = 0; p.face(h.pos.x, h.pos.z, dt); if (!m.paid && p.mv.wave <= 0 && d < 14) p.mv.wave = 2; p.draw(dt); if (m.paid ? d > 32 : d > 70) { if (m.paid) { this.mate = null; p.free(g.scene); } else this.dismiss(true); } return; }
    if ((m.look -= dt) <= 0) { m.look = 0.5; const s = g.world.structures(q.x, q.z, 30).find(s => s.kind === 'village' || s.kind === 'kingdom' || (s.kind === 'beacon' && g.save.lit.includes(s.id) && Math.hypot(s.x - q.x, s.z - q.z) < 14)); if (s) { m.home = s; p.bubble.visible = true; p.mv.wave = 3; g.sfx('quest', 0.5); g.say(`${p.name}: Oh! Oh, this is it! Come here, you. I want to say thank you properly.`, 5); p.draw(dt); return; } }
    const w = m.way, e = w[w.length - 1]; if (h.grounded && !h.swimming && (!e || Math.hypot(e[0] - h.pos.x, e[2] - h.pos.z) > 0.9)) { w.push([h.pos.x, h.pos.y, h.pos.z]); if (w.length > 48) w.shift(); } // they walk where the hero walked, so doors and bends look after themselves
    while (w.length > 1 && Math.hypot(w[0][0] - q.x, w[0][2] - q.z) < 0.7) w.shift(); for (let k = w.length - 1; k > 0; k--) if (Math.hypot(w[k][0] - q.x, w[k][2] - q.z) < 0.7) { w.splice(0, k); break; }
    let v = 0; if (d > 2.7) { const t = w[0] ?? [h.pos.x, h.pos.y, h.pos.z], a = Math.atan2(t[0] - q.x, t[2] - q.z), max = clamp(1.6 + (d - 2.7) * 1.3, 1.8, 8.5), s = max * dt; for (const o of [0, 0.5, -0.5, 1.1, -1.1, 1.7, -1.7]) { const A = a + o, X = q.x + Math.sin(A) * s, Z = q.z + Math.cos(A) * s; if (this.stand(q.x + Math.sin(A) * (s + 0.25), q.y, q.z + Math.cos(A) * (s + 0.25)) < 0) continue; const f = this.stand(X, q.y, Z); if (f < 0) continue; q.x = X; q.z = Z; q.y = f; p.face(X + Math.sin(A), Z + Math.cos(A), dt, 9); v = max; break; } } else p.face(h.pos.x, h.pos.z, dt, 3);
    p.mv.speed += (v - p.mv.speed) * Math.min(1, dt * 8); const back = m.stuck; m.stuck = d > 5 && (v === 0 || d > 12) ? back + dt : Math.max(0, back - dt * 2); if (!v && w.length > 1 && m.stuck > 0.5) w.shift();
    if (d > 25 || m.stuck > 3) { let ok = false; if (!h.swimming && h.grounded) for (let k = 0; k < 8 && !ok; k++) { const A = h.yaw + Math.PI + (k % 2 ? 1 : -1) * k * 0.4, R = 5.5 - (k >> 1) * 0.8, X = h.pos.x + Math.sin(A) * R, Z = h.pos.z + Math.cos(A) * R, f = this.stand(X, h.pos.y, Z); if (f > 0) { q.set(X, f, Z); w.length = 0; m.stuck = 0; ok = true; } } if (!ok && d > 45 && (m.lost += dt) > 30) { this.dismiss(true); return; } } else m.lost = 0;
    if ((m.chat -= dt) <= 0 && d < 9 && g.danger < 0.3 && !g.ui.open) this.mutter(m); p.draw(dt);
  }

  /* ---------- the song ---------- */
  private nightOf() { return this.g.time > 0.5 ? this.g.day + 1 : this.g.day; }
  private *place(px: number, py: number, pz: number): Generator<undefined, Song | null> {
    const w = this.g.world; for (let k = 0; k < 180; k++) { const a = Math.random() * TAU, d = rnd(62, 106), x = Math.floor(px + Math.sin(a) * d), z = Math.floor(pz + Math.cos(a) * d); yield; const y = this.level(x, z, 2); if (!y || Math.abs(y - py) > 12 || w.editsIn(x >> 4, z >> 4)?.length) continue; yield; let wet = 0; for (let q = 1; q < 8; q++) if (w.landHeight(Math.floor(lerp(px, x, q / 8)), Math.floor(lerp(pz, z, q / 8))) < SEA) wet++; if (wet > 1 || !this.free(x, z)) continue; yield; if (!(yield* this.clean(x, z, 3, y))) continue; if (k < 130 && w.chunk(x >> 4, z >> 4).props.filter(q => Math.abs(q.x - x) < 4 && Math.abs(q.z - z) < 4).length > 7) { yield; continue; } /* not in the tall grass, where nobody would see the ring */ return { x: x + 0.5, y, z: z + 0.5, yaw: a, voice: null, gone: false, t: 0, right: 0, mesh: null, taken: 0, mote: 1, said: false }; } return null;
  }
  private sing(dt: number) {
    const g = this.g, p = g.hero.pos, f = g.save.flags, n = this.nightOf(); let s = this.song;
    if (!s) {
      if (this.songAsk || g.night < 0.6 || f['way:song'] === n || !f.lumi || hash(n, 5, g.world.seed + 973) > 0.5) return; if (g.underground > 0.3 || g.danger > 0.25 || g.siege > 0.1 || g.rain > 0.5 || g.enemies.boss || g.ui.open || (g.time > 0.1 && g.time < 0.4)) { this.songT = Math.max(this.songT, 12); return; }
      if ((this.songT -= dt) > 0) return; if (g.enemies.nearest(p.x, p.z, 18)) { this.songT = 8; return; } this.songT = rnd(25, 60); this.songAsk = true;
      this.jobs.push({ gen: this.place(p.x, p.y, p.z), done: ((q: Song | null) => { this.songAsk = false; if (!q) { this.songT = 15; return; } this.song = q; f['way:song'] = n; g.sound.hush(140); void Voice.start(g.sound, g.world.biome(Math.floor(q.x), Math.floor(q.z)) === 'crystal' ? 'music/snow' : 'music/crystal').then(v => { if (q.gone) v?.stop(0.5); else q.voice = v; }); const known = f['wayk:song']; f['wayk:song'] = 1; this.after(4.5, () => { if (!q.gone) g.say(known ? 'Lumi: There. Again. Somebody is singing in the dark.' : 'Lumi: Shh. Do you hear that? Singing. Very far away. ...Nobody lives out here. Walk a little. When it gets louder, we are going the right way.', 6.5); }); }) as never }); return;
    }
    s.t += dt; const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, v = Math.hypot(this.vx, this.vz), right = v > 1 ? (this.vx * dx + this.vz * dz) / (v * d) : 0; s.right += (right - s.right) * Math.min(1, dt * 1.6); const near = clamp(1 - (d - 3) / 112, 0, 1);
    if (s.voice) { const yaw = g.view.yaw, side = clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d, -1, 1) * smooth(1, 10, d), loud = s.taken ? 0 : lerp(0.035, 0.42, near ** 1.6) * (1 + s.right * 0.45) * Math.min(1, s.t / 5) * (1 - g.underground * 0.8); s.voice.set(loud, near * near, side); }
    if (!s.taken && d > 9 && (s.mote -= dt * (1 + Math.max(0, s.right))) <= 0) { s.mote = 1.5; g.bits.spark(p.x + rnd(-0.5, 0.5), p.y + rnd(1.1, 1.8), p.z + rnd(-0.5, 0.5), dx / d * 2.6, 0.5, dz / d * 2.6, Math.random() < 0.5 ? '#ffb3d4' : '#ffe9a8', 1.6, 0.11, -0.1); } // for whoever plays without sound
    if (!s.mesh && d < 75) this.bloom(s); if (s.taken) s.taken += dt;
    if (!s.said && d < 7) { s.said = true; g.sfx('lumi', 0.6); g.say('Lumi: Oh. It was the flowers. They do it when they think nobody is coming.', 5.5); }
    if (d > 190 || g.night < 0.3 || g.siege > 0.3 || (s.taken > 3 && d > 60)) { if (!s.taken && d <= 190 && g.siege < 0.3) g.say('Lumi: It stopped. The morning is too loud for it.', 4); this.hush(); }
  }
  private bloom(s: Song) {
    const l: Prop[] = []; for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + s.yaw, r = 1.75 + (k % 2) * 0.16, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; l.push({ type: 'lanternflower', x: x - 0.5, y: this.floor(x, z), z: z - 0.5, rot: k & 3, tint: (k * 0.137) % 1, hp: 1, shake: 0 }); } for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4, r = 2.25; const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; l.push({ type: 'glowshroom', x: x - 0.5, y: this.floor(x, z), z: z - 0.5, rot: k, tint: k * 0.2, hp: 1, shake: 0 }); }
    s.mesh = new THREE.Mesh(meshProps(l), this.mat); s.mesh.castShadow = true; this.g.scene.add(s.mesh);
  }
  private gift(s: Song) {
    const g = this.g, n = this.nightOf(); s.taken = 0.01; s.voice?.stop(5); s.voice = null; g.sfx('star', 0.8); g.sfx('beacon_lit', 0.16); g.flash(0.18); g.bits.sparkle(s.x, s.y + 1, s.z, ['#ffb3d4', '#ffe9a8', '#ffffff'], 46, 5, -1); this.h.give(hash(n, 9, g.world.seed) < 0.5 ? 'moonfluff' : 'stardust', 2 + Math.floor(hash(n, 10, g.world.seed) * 2)); g.xp(30); g.log('songs'); g.hero.cheer(1.2);
    this.after(2.2, () => g.say(one(['Lumi: I knew that song. I do not know from where. I knew the next note before it came.', 'Lumi: It stopped when you picked it up. I think that was the last verse. I think it was ours.', 'Lumi: If I ever go very quiet, sing something. Anything. I will find the way back to it.']), 6));
  }
  private hush() { const s = this.song; if (!s) return; s.gone = true; s.voice?.stop(4); if (s.mesh) { this.g.scene.remove(s.mesh); s.mesh.geometry.dispose(); } this.song = null; }

  /* ---------- every frame ---------- */
  private after(t: number, f: () => void) { this.todo.push({ t, f }); }
  private remark(k: string, text: string): boolean { const f = this.g.save.flags; if (f['wayk:' + k] || !f.lumi || this.quiet > 0 || this.g.danger > 0.4 || this.g.ui.open) return false; f['wayk:' + k] = 1; this.quiet = 9; this.g.say(text, 6.5); return true; }
  update(dt: number): void {
    const g = this.g, p = g.hero.pos; if (Math.abs(p.x) > 7000 && Math.abs(p.z) > 7000) { this.clear(); return; } this.t += dt; this.quiet -= dt; if (dt > 0) { const k = Math.min(1, dt * 5), vx = (p.x - this.hx) / dt, vz = (p.z - this.hz) / dt; if (Math.abs(vx) + Math.abs(vz) < 60) { this.vx += (vx - this.vx) * k; this.vz += (vz - this.vz) * k; } this.hx = p.x; this.hz = p.z; }
    for (let i = this.todo.length - 1; i >= 0; i--) if ((this.todo[i].t -= dt) <= 0) this.todo.splice(i, 1)[0].f();
    this.work(); if ((this.scan -= dt) <= 0) { this.scan = 0.12; this.around(p.x, p.z); } if ((this.check -= dt) <= 0 && this.live.length) { this.check = 0.4; this.turn = (this.turn + 1) % this.live.length; this.tend(this.live[this.turn]); }
    const under = g.underground > 0.5, day = 1 - g.night; this.glows.length = 0; for (const c of [this.soft, this.solid, this.print, this.halo, this.glow]) c.begin();
    for (const l of this.live) this.show(l, dt, under); if (this.mate) this.walk(this.mate, dt); if (!under) this.columns(day); this.flock(dt, day, under); this.sing(dt); if (this.song?.mesh) this.ring(this.song);
    if (this.mate && g.night > 0.4) { const q = this.mate.p.pos; this.halo.add(q.x, q.y + 0.9, q.z, 1.5, 1.5, 1.5, FIRE, 0.28 * g.night); }
    for (const c of [this.soft, this.solid, this.print, this.halo, this.glow]) c.end();
  }
  private turn = 0;
  /** the parts that move: prints that come up as you walk, steam, sparks, light at night */
  private show(l: Live, dt: number, under: boolean) {
    const g = this.g, s = l.s, p = g.hero.pos, d = Math.hypot(s.x - p.x, s.z - p.z), n = g.night, t = this.t, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), X = (x: number, z: number) => s.x + x * cs + z * sn, Z = (x: number, z: number) => s.z - x * sn + z * cs; if (under) { l.folk?.draw(dt); return; }
    if (s.kind === 'smoke' && l.st < 2) { const f = 1 + Math.sin(t * 11 + s.s * 9) * 0.07 + Math.sin(t * 23) * 0.04; this.halo.add(s.x, s.y + 0.6, s.z, 3.4 * f, 3.4 * f, 1, FIRE, 0.2 + n * 0.22); this.glows.push({ x: s.x, y: s.y + 0.6, z: s.z, r: 7.5 }); if (d < 30 && Math.random() < dt * 5) g.bits.spark(s.x + rnd(-0.2, 0.2), s.y + 0.7, s.z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(1.2, 2.4), rnd(-0.4, 0.4), one(['#ffb648', '#ff7a3c', '#ffe58a']), 0.9, 0.07, -0.5); if (!l.st && d < 26) for (let k = 0; k < 3; k++) { const u = (t * 0.45 + k / 3) % 1, w = 0.1 + u * 0.14; this.soft.add(X(-1.25, 0.45) + Math.sin(t * 2 + k * 2) * 0.05, s.y + 0.45 + u * 0.75, Z(-1.25, 0.45), w * (1 - u * u), w, w * (1 - u * u), SMOKE, 1 - n * 0.5); } }
    else if (s.kind === 'tent') { const x = X(1.18, 1.62), z = Z(1.18, 1.62), k = 0.12 + n * 0.5; this.halo.add(x, s.y + 1.12, z, 2.2, 2.2, 1, GOLD, k * (1 + Math.sin(t * 7 + s.s * 20) * 0.05)); if (n > 0.3) this.glows.push({ x: X(2.1, 2.3), y: s.y + 2.1, z: Z(2.1, 2.3), r: 6.5 * n }); }
    else if (s.kind === 'stone') { TMP.set(one(RUNE, (s.s * 5) % 1)); const k = (0.06 + 0.12 * n) * (0.75 + 0.25 * Math.sin(t * 1.6 + s.s * 9)); for (const f of [1, -1]) this.halo.add(X(0, f * 0.4), s.y + 1.28, Z(0, f * 0.4), 1.9, 2.3, 1, TMP, k); if (d < 20 && Math.random() < dt * 1.6) g.bits.spark(X(rnd(-0.6, 0.6), rnd(0.3, 0.7)), s.y + rnd(0.2, 1.2), Z(rnd(-0.6, 0.6), rnd(0.3, 0.7)), 0, rnd(0.3, 0.8), 0, one(RUNE, (s.s * 5) % 1), 1.5, 0.07, -0.1); }
    else if (s.kind === 'prints') { for (let k = 0; k < s.path.length; k++) { const q = s.path[k], e = Math.hypot(q[0] - p.x, q[1] - p.z), u = smooth(19, 11, e); if (u <= 0) continue; const S = Math.sin(q[2]), D = Math.cos(q[2]); for (const f of [-1, 1]) { const ox = f * 0.23, oz = f * 0.4, x = q[0] + ox * D + oz * S, z = q[1] - ox * S + oz * D, y = this.floorOf(s, k, f, x, z) + 0.03; const foot = (a: number, w: number, D0: number, h: number) => this.print.add(x + S * a, y + h, z + D * a, w * u, 0.03, D0 * u, PRINT, 0.7, q[2]); foot(0.12, 0.31, 0.44, 0); foot(0.14, 0.21, 0.31, 0.012); foot(-0.25, 0.25, 0.21, 0); foot(-0.25, 0.17, 0.12, 0.012); } } if (!l.st && d < 40 && Math.random() < dt * 1.2) g.bits.spark(s.x + rnd(-0.4, 0.4), s.y + 0.6, s.z + rnd(-0.4, 0.4), 0, rnd(0.5, 1), 0, '#ffe9a8', 0.9, 0.08, -0.3); }
    else if (l.folk) { const f = l.folk; if (d < 9) f.look(p.x, p.z); else f.mv.headYaw = Math.sin(t * 0.4) * 0.8; if (d < 8 && f.mv.wave <= 0 && Math.random() < dt * 0.35) f.mv.wave = 1.3; f.draw(dt); }
    const r = s.kind === 'prints' ? this.reach(s, p.x, p.z) : d; if (s.kind !== 'smoke' && r < (s.kind === 'prints' ? 6 : 9) && LUMI[s.kind]) this.remark(s.kind, LUMI[s.kind]);
  }
  /** heights under the prints, remembered: they only change when somebody digs */
  private feet = new Map<string, number>(); private floorOf(s: Spot, k: number, f: number, x: number, z: number) { const key = s.key + k * f + (f > 0 ? '+' : '-'); let y = this.feet.get(key); if (y === undefined) { if (this.feet.size > 400) this.feet.clear(); this.feet.set(key, (y = this.floor(x, z))); } return y; }
  /** Smoke over every fire that burns, as far as 200 blocks. From far away it is solid, or the haze would eat it, and drawn a little nearer than it is. */
  private columns(day: number) {
    const g = this.g, p = g.hero.pos, cam = g.view.camera?.position, edge = uniforms.uEdge.value, near: { s: Spot; d: number }[] = this.fires; near.length = 0;
    for (const s of this.spots.values()) if (s && s.kind === 'smoke' && this.age(s) < 2 && !((this.no.get(s.key) ?? 0) > this.t)) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < SEE) near.push({ s, d }); } if (near.length > 3) { near.sort((a, b) => a.d - b.d); near.length = 3; }
    const bright = lerp(0.2, 1, day), blow = 0.16 + (g.gale ?? 0) * 0.5;
    for (const { s, d } of near) {
      const far = smooth(48, 78, d), N = 36, H = 46, q = Math.min(1, Math.max(40, edge * 0.34) / Math.max(1, d)), bx = p.x + (s.x - p.x) * q, bz = p.z + (s.z - p.z) * q, end = smooth(SEE, SEE - 20, d);
      for (let k = 0; k < N; k++) {
        const u = (k / N + this.t * 0.018) % 1, h = u ** 1.15 * H, j = hash(k, 3, 5), w = (0.45 + u * 2.7 + j * 0.5) * smooth(0, 0.05, u) * (1 - smooth(0.78, 1, u)), ox = h * blow + Math.sin(this.t * 0.35 + k * 1.7 + u * 5) * (0.2 + u * 1.1), oz = h * blow * 0.45 + Math.cos(this.t * 0.31 + k * 2.3) * (0.15 + u * 0.9); TMP.copy(SMOKE).lerp(SMOKE2, u * 0.7); if (u < 0.16) TMP.lerp(EMBERLIT, (0.16 - u) * 4 * (1 - day * 0.7));
        if (far < 1) { const x = s.x + ox, y = s.y + 1 + h, z = s.z + oz; let m = (1 - far) * w * lerp(0.5, 1, smooth(14, 46, d)); if (cam && d < 46) m *= smooth(7, 17, Math.hypot(cam.x - x, cam.y - y, cam.z - z)); if (m > 0.05) this.soft.add(x, y, z, m, m * 1.15, m, TMP, bright * (0.92 + j * 0.16), j * 2 + u); }
        if (far > 0 && end > 0 && (q > 0.98 || h > 7)) { const m = far * end * (w * 1.25 + 0.75 * smooth(0, 0.1, u) * (1 - smooth(0.85, 1, u))) * q; if (m > 0.05) this.solid.add(bx + ox * q, p.y + (s.y + 1 - p.y + h) * q, bz + oz * q, m, m * 1.25, m, TMP, bright * 1.5, j * 2 + u); }
      }
      if (d > 26 && d < 175 && day > 0.6 && !g.save.flags['wayk:smoke']) this.remark('smoke', `Lumi: Smoke! Over there, ${compass(s.x - p.x, s.z - p.z)}. A thin line of it. Smoke means fire, and fire means somebody, or at least soup.`);
    }
  }
  private fires: { s: Spot; d: number }[] = [];
  /** Birds turn over the nearest place the hero has never seen. */
  private flock(dt: number, day: number, under: boolean) {
    const g = this.g, b = this.bird, p = g.hero.pos, ok = day > 0.65 && !under && g.rain < 0.6 && g.siege < 0.1; b.wait -= dt;
    if ((b.ask -= dt) <= 0) { b.ask = 4; if (ok && !this.jobs.length) this.jobs.push({ gen: this.seek(p.x, p.z), done: ((s: Structure | null) => { b.next = s; }) as never }); } const show = ok && b.to && b.to === b.next && !g.save.seen.includes(b.to.id); b.k = clamp(b.k + (show ? dt : -dt) * 0.5, 0, 1); if (b.k <= 0 && b.to !== b.next) b.to = b.next; if (!b.to || b.k <= 0) return;
    const dx = b.to.x - p.x, dz = b.to.z - p.z, d = Math.hypot(dx, dz) || 1, D = Math.min(d, 180, Math.max(46, uniforms.uEdge.value * 0.27)), x0 = p.x + dx / d * D, z0 = p.z + dz / d * D, y0 = Math.max(SEA, p.y) + 15 + D * 0.075, n = 5 + Math.floor(hash(b.to.x | 0, b.to.z | 0, 7) * 3), S = (0.7 + D / 90) * smooth(0, 1, b.k);
    for (let k = 0; k < n; k++) {
      const w = 0.34 + (k % 3) * 0.05, a = this.t * w + k * TAU / n, R = 6.5 + (k * 2.7) % 5 + D * 0.03, x = x0 + Math.cos(a) * R, z = z0 + Math.sin(a) * R, y = y0 + Math.sin(this.t * 0.4 + k * 2) * 1.6 + (k % 4) * 1.5, yaw = -a, glide = Math.sin(this.t * 0.7 + k * 1.9) > 0.15, fl = glide ? 0.22 + Math.sin(this.t * 3 + k) * 0.05 : Math.sin(this.t * 9 + k * 2) * 0.75, sy = Math.sin(yaw), cy = Math.cos(yaw);
      this.solid.add(x, y, z, 0.3 * S, 0.24 * S, 0.95 * S, INK, 1, yaw); this.solid.add(x + sy * 0.55 * S, y + 0.06 * S, z + cy * 0.55 * S, 0.22 * S, 0.2 * S, 0.26 * S, INK2, 1, yaw); for (const q of [-1, 1]) { const o = 0.62 * S * Math.cos(fl); this.solid.add(x + cy * o * q, y + 0.62 * S * Math.sin(fl), z - sy * o * q, 1.1 * S, 0.1 * S, 0.44 * S, INK, 1.1, yaw, 0, fl * q); }
    }
    if (b.k > 0.9 && d > 40 && b.wait <= 0 && b.told !== b.to.id) { const dir = compass(dx, dz), id = b.to.id; if (!g.save.flags['wayk:birds'] ? this.remark('birds', `Lumi: Look up. Birds, going round and round, over there, ${dir}. They only do that above something interesting. Or above lunch.`) : this.quiet <= 0 && g.danger < 0.3 && b.told !== '') { if (b.told) { g.say(`Lumi: Birds again. ${dir[0].toUpperCase() + dir.slice(1)}, this time.`, 4); this.quiet = 9; } b.told = id; b.wait = 420; } else if (!b.told && g.save.flags['wayk:birds']) b.told = id; }
  }
  private ring(s: Song) {
    const g = this.g, n = Math.max(0.35, g.night), k = s.taken ? Math.max(0, 1 - s.taken / 3) : 1, t = this.t; this.halo.add(s.x, s.y + 0.5, s.z, 7, 4.6, 1, ROSE, 0.1 * n * (0.4 + 0.6 * k) * (1 + Math.sin(t * 1.3) * 0.12));
    if (k > 0) { const y = s.y + 0.95 + Math.sin(t * 1.7) * 0.12, w = 0.34 * k; this.glow.add(s.x, y, s.z, w, w, w, PALE, 1.05, t * 0.9, t * 0.6); this.glow.add(s.x, y, s.z, w * 0.75, w * 1.3, w * 0.75, ROSE, 1.1, -t * 0.7, 0.5); this.halo.add(s.x, y, s.z, 1.7 * k, 1.7 * k, 1, GOLD, 0.3 * k); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * (0.16 + (i % 3) * 0.05), r = 1.5 + Math.sin(t * 0.5 + i * 2) * 0.6, w = 0.07 + 0.03 * Math.sin(t * 4 + i * 3); this.glow.add(s.x + Math.cos(a) * r, s.y + 0.7 + (i % 4) * 0.35 + Math.sin(t * 0.9 + i) * 0.25, s.z + Math.sin(a) * r, w, w, w, i % 2 ? GOLD : i % 3 ? ROSE : BLUE, 1.5, a); }
  }
  /** Hide and forget everything, e.g. when leaving the overworld. Nothing that was opened is forgotten: that is in the save. */
  clear(): void {
    while (this.live.length) this.drop(this.live[0]); this.coming.clear(); this.jobs.length = 0; this.asked = ''; this.songAsk = false; this.todo.length = 0; this.no.clear(); this.feet.clear(); this.glows.length = 0; const m = this.mate; this.mate = null; m?.p.free(this.g.scene); this.hush(); this.bird.to = this.bird.next = null; this.bird.k = 0; for (const c of [this.soft, this.solid, this.print, this.halo, this.glow]) { c.begin(); c.end(); }
  }
}
