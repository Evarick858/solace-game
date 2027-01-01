// Everything you hear. All of it is recorded: clips come from pack.ts, cues.ts says which belong to what, nature.ts breathes, score.ts plays.
import { intro } from './intro';
import type { Reel, Sfx, SoundApi, WeatherId } from './api'; import type { Biome } from './world'; import type { SeasonId } from './seasons';
import { Pack } from './pack'; import { cueOf, type Cue } from './cues'; import { Nature } from './nature'; import { Music } from './score';
export interface SoundState { night: number; dark: number; biome: Biome; danger: number; boss: boolean; underground: number; rain: number; title: boolean; dream?: boolean; siege?: boolean; season?: SeasonId; weather?: WeatherId; gale?: number; /** the lord in the fight, if the game knows */ foe?: string; /** the hero has fallen */ down?: boolean }
const db = (v: number) => 10 ** (v / 20), LORDS = /^(warden|widow|dragon|dark)_/, MOST = 26;
interface Live { n: string; rank: number; end: number; out: GainNode; src: AudioBufferSourceNode[] }
type Room = 'open' | 'cave';

export class Sound implements SoundApi {
  private ctx: BaseAudioContext | null = null; /** set by tests that run on an OfflineAudioContext */ clock: number | null = null;
  private master!: GainNode; private mus!: GainNode; private duck!: GainNode; private air!: GainNode; private airDuck!: GainNode; private fx!: GainNode; private send!: GainNode; private rooms = {} as Record<Room, GainNode>;
  pack!: Pack; nature!: Nature; score!: Music; private live: Live[] = []; private last = new Map<string, number>(); private vm = 0.6; private ve = 0.8; private under = 0; private lord = ''; private act = 1; private since = 99; private late: { n: string; vol: number; pan: number; far: number; till: number }[] = [];
  /** @param src a pack for tests */ constructor(ctx?: BaseAudioContext, private src?: ArrayBuffer) { if (ctx) this.build(ctx); }
  get music() { return this.vm; } set music(v: number) { this.vm = Math.min(1, Math.max(0, v || 0)); this.volumes(); }
  get effects() { return this.ve; } set effects(v: number) { this.ve = Math.min(1, Math.max(0, v || 0)); this.volumes(); }
  private volumes() { if (!this.ctx) return; const t = this.now(), e = this.ve ** 1.5; this.mus.gain.setTargetAtTime(this.vm ** 1.5 * 1.7, t, 0.05); for (const g of [this.fx, this.air, this.send]) g.gain.setTargetAtTime(e, t, 0.03); }
  private now = () => this.clock ?? this.ctx!.currentTime;
  /** Call on every user gesture; cheap when already running. */
  resume() {
    if (intro.on || (typeof document !== 'undefined' && document.hidden)) return; try {
      if (!this.ctx) { if (typeof AudioContext === 'undefined') return; this.build(new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 })); }
      const c = this.ctx as AudioContext; if (c.state !== 'running' && c.resume) c.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  async reel(name: string): Promise<Reel | null> {
    if (this.vm <= 0) return null; try { if (!this.ctx) { if (typeof AudioContext === 'undefined') return null; this.build(new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 })); } } catch { this.ctx = null; return null; }
    const c = this.ctx as AudioContext; c.resume?.().catch(() => {}); await this.pack.loaded; const b = await this.pack.loan(name); if (!b) return null; const out = c.createGain(); out.gain.value = db(-2); out.connect(this.mus); let src: AudioBufferSourceNode | null = null, at = 0;
    const drop = () => { const q = src; src = null; if (q) { q.onended = null; try { q.stop(); } catch { /* over already */ } q.disconnect(); } };
    return { get awake() { return c.state === 'running'; }, play(from) { drop(); if (from >= b.duration) return; const q = src = c.createBufferSource(); q.buffer = b; q.connect(out); q.onended = () => { if (src === q) { src = null; out.disconnect(); } }; at = c.currentTime + 0.03 - from; q.start(c.currentTime + 0.03, from); }, pause: drop, time: () => (src && c.state === 'running' ? c.currentTime - at - (c.outputLatency || c.baseLatency || 0) : null), stop(secs) { const q = src; if (!q) return; out.gain.setTargetAtTime(0, c.currentTime, secs / 4); q.stop(c.currentTime + secs * 1.3); } };
  }
  hush(secs: number) { if (this.ctx) this.score.hush(secs); }
  /** hidden tab: let the whole thing sleep */ sleep(on: boolean) { const c = this.ctx as AudioContext | null; if (!c) return; if (on) c.suspend?.().catch(() => {}); else this.resume(); }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx; const g = (v: number) => { const n = ctx.createGain(); n.gain.value = v; return n; }, e = this.ve ** 1.5;
    this.master = g(1); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.16;
    const safe = ctx.createWaveShaper(), k = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); k[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18)); } safe.curve = k; // untouched until 0.8, then it bends and never passes 0.98
    const half = g(0.5); this.master.connect(lim).connect(half).connect(safe).connect(ctx.destination);
    this.mus = g(this.vm ** 1.5 * 1.7); this.duck = g(1); this.duck.connect(this.mus).connect(this.master);
    this.air = g(e); this.airDuck = g(1); this.airDuck.connect(this.air).connect(this.master); this.fx = g(e); this.fx.connect(this.master); this.send = g(e);
    for (const r of ['open', 'cave'] as Room[]) { const on = this.rooms[r] = g(r === 'open' ? 1 : 0), v = ctx.createConvolver(); this.send.connect(on).connect(v).connect(this.master); v.normalize = false; (this as unknown as Record<string, ConvolverNode>)['ir_' + r] = v; }
    this.pack = new Pack(ctx, this.src); this.nature = new Nature(ctx, this.airDuck, this.send, this.pack, this.now); this.score = new Music(ctx, this.duck, this.pack, this.now);
    void this.pack.loaded.then(async () => { for (const r of ['open', 'cave']) { const b = await this.pack.loan('room/' + r); if (b) (this as unknown as Record<string, ConvolverNode>)['ir_' + r].buffer = b; } this.pack.want(...this.pack.names().filter(n => /^(hand\/|beacon|boss_die|boss_slam|chest|levelup|fire)/.test(n))); });
  }

  /** @param pan -1..1 @param far 0 here .. 1 at the edge of hearing: distance takes the top away before it takes the sound */
  sfx(name: Sfx, vol = 1, pan = 0, far = 0) {
    const c = this.ctx; if (!c || this.ve <= 0 || !(vol > 0.004) || (this.clock === null && c.state !== 'running')) return;
    const n = name.startsWith('fx:') ? name.slice(3) : name, q = cueOf(n); if (LORDS.test(n)) this.met(n); if (!q) return;
    const t = this.now(); if (t - (this.last.get(n) ?? -1e9) < (q.gap ?? 0.045)) return;
    if (n === 'beacon_lit' || n === 'boss_die') this.score.event(n, vol); else if (/_phase$/.test(n)) this.score.event('boss_phase'); // the music hears of it even when the clip is still being unpacked
    this.last.set(n, t); if (q.duck) this.dip(...q.duck);
    if (!this.play(n, q, vol, pan, far, t)) { if ((q.rank ?? 3) >= 4 && this.late.length < 8) this.late.push({ n, vol, pan, far, till: t + 0.25 }); }
  }
  /** false when its recordings are still being unpacked */
  private play(n: string, q: Cue, vol: number, pan: number, far: number, t: number): boolean {
    const c = this.ctx!, rank = q.rank ?? 3, got = q.layers.filter(l => l.chance === undefined || Math.random() < l.chance).map(l => ({ l, b: this.pack.next(l.clip) })); const have = got.filter(x => x.b); if (!have.length || (have.length < got.length && rank >= 4 && !have.some(x => x.l === q.layers[0]))) return false;
    let w = 0, same = 0; for (const x of this.live) if (x.end > t) { this.live[w++] = x; if (x.n === n) same++; } this.live.length = w;
    if (same >= (q.most ?? 4)) this.stop(this.live.find(x => x.n === n)!, t);
    if (this.live.length >= MOST) { let low = this.live[0]; for (const x of this.live) if (x.rank < low.rank || (x.rank === low.rank && x.end < low.end)) low = x; if (low.rank > rank) return true; this.stop(low, t); }
    const out = c.createGain(), p = c.createStereoPanner(), s = c.createGain(), lp = c.createBiquadFilter(); out.gain.value = Math.min(1.5, vol) * db(q.db ?? 0); p.pan.value = Math.max(-1, Math.min(1, pan || 0)) * 0.8; s.gain.value = db((q.wet ?? -14) + far * 7);
    lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = 20000 * (0.11 ** Math.min(1, far)); out.connect(lp).connect(p); p.connect(this.fx); p.connect(s).connect(this.send);
    const src: AudioBufferSourceNode[] = []; let end = t;
    for (const { l, b } of have) {
      const x = c.createBufferSource(), a = c.createGain(), r = 2 ** (((l.pitch ?? 0) + (Math.random() * 2 - 1) * (l.vary ?? 0.5)) / 12), at = t + 0.001 + (l.at ?? 0); x.buffer = b!; x.playbackRate.value = r; a.gain.value = db((l.db ?? 0) + (Math.random() * 2 - 1) * (l.loose ?? 1)); let head: AudioNode = x;
      for (const [type, f] of [['highpass', l.hp], ['lowpass', l.lp]] as [BiquadFilterType, number | undefined][]) if (f) { const k = c.createBiquadFilter(); k.type = type; k.frequency.value = f; head.connect(k); head = k; }
      head.connect(a).connect(out); x.start(at); src.push(x); end = Math.max(end, at + b!.duration / r);
    }
    const me: Live = { n, rank, end, out, src }; this.live.push(me); let left = src.length; for (const x of src) x.onended = () => { if (--left === 0) { out.disconnect(); lp.disconnect(); p.disconnect(); s.disconnect(); } }; return true;
  }
  private stop(x: Live, t: number) { this.live.splice(this.live.indexOf(x), 1); x.out.gain.setTargetAtTime(0, t, 0.02); for (const s of x.src) try { s.stop(t + 0.14); } catch { /* already gone */ } }
  /** music and nature step back: how far, how long, how slowly they return */
  private dip(d: number, hold: number, back: number) { const t = this.now(); for (const [g, k] of [[this.duck, 1], [this.airDuck, 0.6]] as [GainNode, number][]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(db(d * k), t, 0.05); g.gain.setTargetAtTime(1, t + hold, back / 3); } }
  /** have this lord's recordings at hand */ meet(id: string) { if (this.ctx && this.pack.ready) this.pack.want(...this.pack.names().filter(k => k.startsWith('boss/' + id))); }
  /** a lord spoke: now we know who is being fought */
  private met(n: string) { const id = n.slice(0, n.indexOf('_')); if (id !== this.lord) { this.lord = id; this.act = 1; this.meet(id); } if (/_phase$/.test(n)) this.act = Math.min(3, this.act + 1); this.since = 0; }

  update(dt: number, s: SoundState) {
    const c = this.ctx; if (!c || !this.pack.ready || (this.clock === null && c.state !== 'running')) return; const t = this.now();
    if (Math.abs(s.underground - this.under) > 0.04) { this.under = s.underground; this.rooms.open.gain.setTargetAtTime(1 - this.under, t, 0.4); this.rooms.cave.gain.setTargetAtTime(this.under, t, 0.4); }
    if (this.late.length) this.late = this.late.filter(l => { if (t > l.till) return false; const q = cueOf(l.n); return !q || !this.play(l.n, q, l.vol, l.pan, l.far, t); });
    if (s.boss && s.foe && s.foe !== this.lord) { this.lord = s.foe; this.act = 1; this.meet(s.foe); }
    if (s.boss) this.since = 0; else if ((this.since += dt) > 6 && this.lord) { this.lord = ''; this.act = 1; }
    this.nature.update(dt, s); this.score.update(dt, s, { lord: s.boss ? this.lord || 'warden' : '', act: this.act });
  }
}
