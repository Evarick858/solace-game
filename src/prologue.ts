// Why the world is dark: a short film before a new story. First the whole planet (planet.ts), then, without a cut, the very meadow where the game begins.
// Nobody is seen in it. Somebody small is there at the end. Its music (music/intro in the sound pack) keeps the time: every fire in it belongs to a player.
import * as THREE from 'three';
import { wait } from './uikit';
import type { Reel, SoundApi } from './api';
import { Planet, R } from './planet';

/** What game.ts needs while the film runs. space: draw this instead of the world. land: where the camera stands in the world. lumi: where she is. */
export interface Film { on: boolean; space: ((gl: THREE.WebGLRenderer) => void) | null; land: { x: number; y: number; z: number; yaw: number; pitch: number; dist: number } | null; lumi: THREE.Vector3 | null; night: number | null; /** the machine cannot keep up: draw it coarser */ coarse: boolean }
export const film: Film = { on: false, space: null, land: null, lumi: null, night: null, coarse: false };

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a: number, b: number, v: number) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const on = (lon: number, lat: number, r: number) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return V(Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r); };
/** the first fire goes out; the dive through the smoke ends; the film ends */ export const BORN = 6.4, DOWN = 22.6, END = 30;
/** when, where the camera is (longitude, latitude, height), what it looks at, how wide, and how much "up" is away from the ground */
const KEYS: [number, number, number, number, number, number, number, number, number][] = [
  [0, -70, 2, 44, -20, 12, 0, 40, 1], [6, -57, 9, 42, -22, 15, 2, 40, 1], [8.8, -50, 15, 56, -22, 15, 2, 42, 0.9], [12.5, -16, 18, 128, -2, 8, -40, 44, 0.2], [17, 15, 6, 176, 15, 2, -76, 44, 0], [19.9, 31, -5, 122, 30, -6, -32, 42, 0], [21.5, 39, -9.5, 42, 40, -12, 0, 42, 0], [DOWN, 40.4, -11.3, 11, 40, -12, 3, 42, 0]];
function curve(t: number, k: number) { const n = KEYS.length; let i = 0; while (i < n - 2 && t > KEYS[i + 1][0]) i++; const a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(n - 1, i + 2)], h = c[0] - b[0], u = cl((t - b[0]) / h), m0 = i ? (c[k] - a[k]) / (c[0] - a[0]) * h : (c[k] - b[k]) * 0.7, m1 = i < n - 2 ? (d[k] - b[k]) / (d[0] - b[0]) * h : (c[k] - b[k]) * 1.2, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; }
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export function orbit(t: number, aspect: number) {
  const q = (k: number) => curve(t, k), tall = aspect < 1 ? 1 : 0, far = q(3), wide = far > 40 ? ss(60, 120, far) : 0, pos = on(q(1), q(2), R + far + tall * wide * (120 + 170 * cl((0.6 - aspect) / 0.14))), look = on(q(4), q(5), R + q(6)), up = V(0, 1, 0).multiplyScalar(1 - q(8)).addScaledVector(pos.clone().normalize(), q(8)).normalize();
  const s = t - BORN; if (s > 0.3 && s < 4 && !calm()) { const a = 0.34 * ss(0.3, 0.7, s) * (1 - ss(1.2, 4, s)); look.x += Math.sin(t * 47) * a; look.y += Math.sin(t * 61) * a; } // the ground shudders
  return { pos, look, up, fov: q(7) + tall * 16 * (1 - wide) };
}
/** the way down to her: turning slowly, steep at first */
const descent = (t: number, yaw: number) => { const fall = 1 - Math.pow(1 - cl((t - DOWN) / (END - DOWN) / 0.72), 3.2); return { yaw: yaw + 0.9 * (1 - fall) + (t - DOWN) * 0.02, pitch: 1.35 - 1.03 * fall, dist: 2.05 + 52 * (1 - fall) }; };
/** The side to come down from: where neither tree nor hill gets between her and the camera. block(x, y, z) = something stands there. */
export function clearSide(l: V3, block: (x: number, y: number, z: number) => boolean): number {
  let best = Math.PI / 4, least = 1e9; for (let k = 0; k < 32; k++) { const yaw = Math.PI / 4 + (k & 1 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 16; let c = k * 0.02; for (let i = 0; i < 22; i++) { const q = descent(DOWN + 0.6 + i * 0.3, yaw), h = Math.cos(q.pitch), x = Math.sin(q.yaw) * h, y = Math.sin(q.pitch), z = Math.cos(q.yaw) * h; for (let d = Math.min(q.dist, 26); d > 0.6; d -= 0.7) if (block(l.x + x * d, l.y + y * d, l.z + z * d)) { c += i > 12 ? 3 : 1; break; } } if (c < least) { least = c; best = yaw; } } return best;
}
/** the smoke closes over the lens, and opens again below */ const cover = (t: number) => 0.86 * ss(DOWN - 1.2, DOWN - 0.05, t);
const SAY: [number, number, string][] = [[1.4, 5.6, 'Every hill used to have a light.'], [19, 21.9, 'Something stopped here.']];

/** Lumi tells it, though nobody knows yet who is talking. The part she leaves out is the end of the story. */
export const BEFORE = ['Let me tell you about the night it all went dark.', 'I am going to leave one part out.', 'Ask me again at the end.'], AFTER = ['Everybody went home and locked the door.', 'I went looking for you.', '...Wait. Did you just move?'];

let planet: Planet | null = null, made: Promise<boolean> | null = null;
/** Start early: it takes a moment to build a world. False: it could not be built, or nobody wants it any more. */
export function prepare(): Promise<boolean> { if (made) return made; const p = planet = new Planet(); let last = performance.now(); return made = p.build(async () => { if (planet !== p) throw new Error('skipped'); if (performance.now() - last > 12) { await new Promise(r => setTimeout(r, 0)); last = performance.now(); } }).then(() => true, e => { if (planet === p) console.error('the film could not be made', e); return false; }); }
/** draws one moment of the part in space */ export function paint(gl: THREE.WebGLRenderer, t: number, aspect: number, dim = 1, clock = t) { planet?.draw(gl, t, BORN, orbit(t, aspect), cover(t), dim * (1 - ss(0, 1.3, t)), clock); }

/** for tests: hold the film at this second */ export const hold = { t: null as number | null };
/** Plays until it ends or is skipped. `lumi` = where she waits, `hide` lays a dark page over everything. */
export async function prologue(sound: SoundApi | undefined, root: HTMLElement, lumi: V3, yaw: number, skip: HTMLButtonElement, turn: (next: () => void) => void): Promise<void> {
  const el = document.createElement('div'), smoke = document.createElement('i'), line = document.createElement('p'); el.className = 'film'; el.append(smoke, line, skip); root.append(el); let done = false, said = ''; let stop = () => {}; const skipped = new Promise<boolean>(r => { stop = () => r(false); }); skip.onclick = e => { e.stopPropagation(); done = true; stop(); }; let go = () => {}; turn(() => go()); let reel: Reel | null = null; const told = document.createElement('p'); told.className = 'told'; el.append(told);
  const turnedAway = () => { const r = document.getElementById('rot'); return !!r && getComputedStyle(r).display !== 'none'; };
  /** her words on the dark page, one line at a time; a tap or a key goes on */
  const tell = async (lines: string[]) => { let next = false; go = () => { next = true; }; el.onclick = () => { sound?.resume(); next = true; }; await wait(0.5); next = false; for (const l of lines) { if (done) break; told.textContent = l; told.classList.add('on'); sound?.sfx('lumi', 0.3); let t = 0, last = performance.now(); const most = 1.9 + l.length * 0.045; while (t < most && !done && !(next && t > 0.35)) { const now = await new Promise<number>(r => requestAnimationFrame(r)); if (!turnedAway()) t += Math.min(0.1, Math.max(0, now - last) / 1000); last = now; } next = false; told.classList.remove('on'); if (!done) await wait(0.55); } go = () => {}; el.onclick = null; }; film.on = true; film.night = 0.93; smoke.style.opacity = '1';
  try {
    const music = (sound?.reel?.('music/intro') ?? Promise.resolve(null)).catch(() => null); const ready = prepare(); await tell(BEFORE); const built = done ? false : await Promise.race([ready, skipped]); if (!done && built) await Promise.race([music.then(q => { reel = q; }), skipped, wait(4)]);
    const turned = document.getElementById('rot'), flat = () => !!turned && getComputedStyle(turned).display !== 'none', frame = () => new Promise<number>(r => requestAnimationFrame(r)); let t = built ? 0 : END /* no planet: only her words */, last = performance.now(), slow = 0, seen = 0, dim = 1, held = false;
    if (reel && !(reel as Reel).awake && !done) { // the browser lets nothing be heard before the first touch: the planet waits, half in the dark
      const q = reel as Reel, t0 = performance.now(); await wait(0.25); if (!q.awake) { dim = 0.6; line.textContent = said = document.body.classList.contains('touch') ? 'Tap to begin' : 'Press any key'; line.classList.add('on'); smoke.style.opacity = '0'; el.onclick = () => sound!.resume(); while (!q.awake && !done) { film.space = gl => paint(gl, 0, innerWidth / innerHeight, dim, (performance.now() - t0) / 1000); await frame(); } line.classList.remove('on'); said = ''; el.onclick = null; last = performance.now(); }
    }
    if (!done && built) (reel as Reel | null)?.play(0);
    while (t < END && !done) {
      const now = await frame(); const step = Math.max(0, now - last); last = now; const q = reel as Reel | null, wait4 = flat(); if (wait4 !== held) { held = wait4; if (held) q?.pause(); else q?.play(t); }
      if (hold.t !== null) t = hold.t; else if (!held) { const heard = q?.time() ?? null; t += Math.min(0.12, step / 1000); if (heard !== null) t = Math.abs(heard - t) > 0.09 ? Math.max(0, heard) : t + (heard - t) * 0.08; }
      if (t > 0.3 && seen < 40 && step < 400) { slow += step; if (++seen === 40 && slow / 40 > 42) film.coarse = true; }
      if (t < DOWN) { film.space = gl => paint(gl, t, innerWidth / innerHeight, dim); film.land = null; smoke.style.opacity = '0'; }
      else { film.space = null; const y = lumi.y + Math.sin(t * 2.4) * 0.14; film.lumi = V(lumi.x, y, lumi.z); film.land = { x: lumi.x, y, z: lumi.z, ...descent(t, yaw) }; smoke.style.opacity = String(Math.max(1 - ss(DOWN - 0.1, DOWN + 0.7, t), ss(END - 0.9, END - 0.1, t))); }
      const say = SAY.find(q => t >= q[0] && t < q[1])?.[2] ?? ''; if (say !== said) { said = say; line.classList.toggle('on', !!say); if (say) line.textContent = say; }
    }
  } finally { smoke.style.opacity = '1'; line.classList.remove('on'); if (done) (reel as Reel | null)?.stop(1.2); sound?.hush?.(done ? 5 : 16); await wait(0.15); Object.assign(film, { on: false, space: null, land: null, lumi: null, night: null, coarse: false }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); planet?.dispose(); planet = null; made = null; if (!done) await tell(AFTER); skip.remove(); el.classList.add('bye'); void wait(1.2).then(() => el.remove()); }
}
