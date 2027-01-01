// Plays a little script through the real engine, faster than life, and hands back the samples. Driven by listen.mjs.
import { Sound, type SoundState } from '../src/sound'; import type { Sfx } from '../src/api';
interface Step { t: number; state?: Partial<SoundState>; sfx?: [string, number?, number?, number?]; every?: number; until?: number }
const CALM: SoundState = { night: 0, dark: 0, biome: 'meadow', danger: 0, boss: false, underground: 0, rain: 0, title: false, dream: false, siege: false, season: 'spring', weather: 'clear', gale: 0 }, W = (ms: number) => new Promise(r => setTimeout(r, ms));
(window as unknown as { listen: unknown }).listen = async (o: { pack: string; secs: number; steps: Step[]; music?: number; effects?: number; seed?: number }) => {
  if (o.seed) { let a = o.seed; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const c = new OfflineAudioContext(2, 48000 * o.secs, 48000), s = new Sound(c, await (await fetch(o.pack)).arrayBuffer()); s.clock = 0; s.music = o.music ?? 0.6; s.effects = o.effects ?? 0.8; await s.pack.loaded; const st = { ...CALM };
  const todo = o.steps.flatMap(q => q.every ? Array.from({ length: Math.ceil(((q.until ?? o.secs) - q.t) / q.every) }, (_, i) => ({ ...q, t: q.t + i * q.every! })) : [q]).sort((a, b) => a.t - b.t), settle = async () => { await W(0); for (let i = 0; i < 400 && s.pack.waiting; i++) await W(3); }, log: string[] = [];
  s.pack.want(...s.pack.names().filter(n => !n.startsWith('music/') && !n.startsWith('air/')).slice(0, 400)); await W(50); await settle();
  const tick = async (t: number, dt: number) => { s.clock = t; while (todo.length && todo[0].t <= t + 1e-6) { const q = todo.shift()!; if (q.state) Object.assign(st, q.state); if (q.sfx) { const [n, v, p, f] = q.sfx; s.sfx(n as Sfx, v, p, f); } } s.update(dt, st); await settle(); };
  await tick(0, 0.05); for (let t = 0.05; t < o.secs - 0.05; t += 0.05) void c.suspend(t).then(async () => { await tick(c.currentTime, 0.05); void c.resume(); });
  const b = await c.startRendering(), n = b.length, d = new Int16Array(n * 2), l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0; i < n; i++) { d[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; d[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767; }
  const u = new Uint8Array(d.buffer); let x = ''; for (let i = 0; i < u.length; i += 32768) x += String.fromCharCode(...u.subarray(i, i + 32768)); return { pcm: btoa(x), memory: s.pack.memory, log };
};
