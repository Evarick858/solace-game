// Test page for sound, ambience, wildlife and beacon light. ?audio skips the picture.
import { Sound } from '../src/sound';
import type { Sfx } from '../src/api';

const state = { night: 0, dark: 0, biome: 'meadow' as any, danger: 0, boss: false, underground: 0, rain: 0, title: false };
const SR = 32000;
/** loudness facts of a rendered buffer */
function facts(b: AudioBuffer) {
  let peak = 0, sum = 0, n = 0, bad = 0, end = 0, jump = 0, prev = 0; const win: number[] = [];
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); let ws = 0; prev = 0; for (let i = 0; i < d.length; i++) { const v = d[i], a = Math.abs(v); if (!Number.isFinite(v)) bad++; if (a > peak) peak = a; if (a > 0.003) end = Math.max(end, i); jump = Math.max(jump, Math.abs(v - prev)); prev = v; sum += v * v; n++; if (!c) { ws += v * v; if (i % 1600 === 1599) { win.push(Math.sqrt(ws / 1600)); ws = 0; } } } }
  return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4), loud: +Math.max(...win).toFixed(3), len: +(end / b.sampleRate).toFixed(2), jump: +jump.toFixed(2), bad };
}
async function one(n: Sfx, secs = 3, vol = 1) { const c = new OfflineAudioContext(2, SR * secs, SR), s = new Sound(c); s.clock = 0; s.music = 0; s.effects = 0.8; s.sfx(n, vol, 0); return c.startRendering(); }
async function allSfx() { const out: Record<string, any> = {}; for (const n of Sound.names()) { try { out[n] = facts(await one(n, n.startsWith('beacon') || n.startsWith('boss') ? 8 : 4)); } catch (e) { out[n] = String(e); } } return out; }
async function song(st: Partial<typeof state>, secs = 30, script?: (t: number, s: typeof state, snd: Sound) => void) {
  const c = new OfflineAudioContext(2, SR * secs, SR), s = new Sound(c), q = { ...state, ...st }; s.music = 0.6; for (let t = 0; t < secs - 0.5; t += 0.05) { s.clock = t; script?.(t, q, s); s.update(0.05, q); } return c.startRendering();
}
async function mix() { return song({ boss: true, rain: 1, danger: 1 }, 8, (t, _q, s) => { if (t > 2) for (const n of ['hit', 'crit', 'boss_slam', 'swing', 'thunder', 'fire', 'boss_roar', 'enemy_die'] as Sfx[]) s.sfx(n, 1); }); }
Object.assign(window, { A: { one, allSfx, song, facts, mix, Sound } });
if (!location.search.includes('audio')) import('./ambience.scene').catch(e => { document.body.append(String(e)); });
