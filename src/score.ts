// The music: which piece belongs to which moment, and how one gives way to the next. Every piece is a recording of written music (pack names music/<piece>).
// Out walking, a piece is played once and then nature has the word for a while. Fights and lords go round in a loop until they are over.
import type { Pack } from './pack'; import type { SoundState } from './sound';
export interface FightState { /** who is being fought, '' when nobody is */ lord: string; /** 1..3 */ act: number }
/** seconds: where the loop starts and ends, how long a bar is, ends of phrases (good places to leave) */
interface Sheet { loop?: [number, number]; bar?: number; ends?: number[]; /** -7.5 when not said: walking music stays under birds and steps */ db?: number; /** seconds of fade in, for bows already on the string */ soft?: number }
const SHEETS: Record<string, Sheet> = {
  ash: { ends: [4.7, 17.8, 34.5, 54.9, 73.6], soft: 0.5 },
  beacon_lit: { soft: 0.3, db: -3 },
  blossom: { ends: [5.3, 18.1, 34.0, 44.4, 54.7, 71.2] },
  boss_fell: { db: -5 },
  cave: { ends: [9.2, 22.3, 35.2, 48.6, 62.9], db: -6 },
  crystal: { ends: [9.8, 27.9, 41.1, 59.8] },
  dark: { ends: [9.3, 18.2, 31.2, 44.0, 56.8, 70.8], soft: 0.5, db: -6 },
  desert: { ends: [8.5, 16.4, 24.3, 32.1, 39.9, 47.6, 55.4, 63.3] },
  dragon1: { loop: [5.2103, 41.4172], bar: 1.8103, db: -4 },
  dragon2: { loop: [5.2103, 41.4172], bar: 1.8103, db: -4 },
  dragon3: { loop: [5.2103, 41.4172], bar: 1.8103, db: -4 },
  dream: { ends: [7.4, 21.5, 32.4, 43.5, 57.7, 69.2] },
  fight: { loop: [5.0822, 45.4561], bar: 1.6822, db: -4 },
  forest: { ends: [7.3, 18.3, 29.1, 39.7, 50.4, 61.3, 73.1, 86.4] },
  glowwood: { ends: [5.2, 15.0, 25.0, 35.2, 42.7, 50.0, 60.2, 71.6] },
  jungle: { ends: [6.2, 18.5, 30.7, 39.9, 49.1, 61.5, 73.8] },
  lord_dark1: { loop: [6.1532, 39.3447], bar: 2.5532, db: -4 },
  lord_dark2: { loop: [6.1532, 39.3447], bar: 2.5532, db: -4 },
  lord_dark3: { loop: [6.1532, 49.5574], bar: 2.5532, db: -4 },
  marsh: { ends: [1.3, 16.8, 32.5, 48.0, 65.2] },
  meadow: { ends: [6.8, 13.2, 21.9, 28.4, 37.1, 43.6, 54.3, 60.7, 69.4] },
  night: { ends: [7.9, 22.9, 42.1, 60.8, 76.8] },
  savanna: { ends: [0.6, 8.3, 14.1, 25.6, 33.3, 40.9, 48.6, 54.7] },
  siege: { loop: [6.7333, 46.7333], bar: 3.3333, db: -4.5 },
  snow: { ends: [7.0, 26.8, 46.2, 62.9, 81.7] },
  title: { ends: [7.7, 17.3, 29.1, 38.8, 51.7, 61.8, 73.3], db: -6 },
  warden1: { loop: [6.2302, 40.1925], bar: 2.8302, db: -4 },
  warden2: { loop: [6.2302, 40.1925], bar: 2.8302, db: -4 },
  warden3: { loop: [6.2302, 40.1925], bar: 2.8302, db: -4 },
  widow1: { loop: [5.2750, 44.6500], bar: 1.8750, db: -4 },
  widow2: { loop: [5.2750, 44.6500], bar: 1.8750, db: -4 },
  widow3: { loop: [5.2750, 44.6500], bar: 1.8750, db: -4 },
};
interface Track { n: string; src: AudioBufferSourceNode; g: GainNode; /** ctx seconds of its first bar */ from: number; /** fade in: begins, ends, and how loud then */ rise: [number, number, number]; /** silent and gone by then */ end: number; leaving: boolean }
const LORD: Record<string, string> = { warden: 'warden', widow: 'widow', dragon: 'dragon', dark: 'lord_dark' }, FIRE = /^(fight|siege|warden|widow|dragon|lord_dark)/, db = (v: number) => 10 ** (v / 20), rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Music {
  private live: Track[] = []; private now_: Track | null = null; private store = new Map<string, { b: AudioBuffer | null; used: number; busy: boolean }>();
  private heard = new Map<string, number>(); private rest = 0; private last = ''; private off = 0; private hot = 0; private cool = 0; private fighting = false; private dark = false; private under = false; private night = false; private odd = false; private lordDown = false; private lit = -99; private won = -99; private door = -1; private fell = false; /** a walking piece a fight broke off: where, when */ private cut: { n: string; p: number; t: number } | null = null; private cue: { n: string; at: number } | null = null; private t = 0;
  constructor(private c: BaseAudioContext, private out: AudioNode, private pack: Pack, private now: () => number) {}

  /* ---- recordings: only what is playing or about to be stays unpacked ---- */
  private need(n: string): AudioBuffer | null {
    const h = this.store.get(n); if (h) { h.used = this.t; return h.b; } const e = { b: null as AudioBuffer | null, used: this.t, busy: true }; this.store.set(n, e);
    void this.pack.loan('music/' + n).then(b => { e.b = b; e.busy = false; }); return null;
  }
  private tidy() {
    this.live = this.live.filter(x => { if (this.t < x.end) return true; x.g.disconnect(); if (this.now_ === x) this.over(this.t); return false; });
    for (const [n, h] of this.store) if (!h.busy && n !== 'beacon_lit' && this.t - h.used > 5 && !this.live.some(x => x.n === n)) this.store.delete(n);
  }
  /* ---- playing ---- */
  private start(n: string, at: number, soft = 0.02, skip = 0): boolean {
    const b = this.need(n); if (!b) return false; const s = SHEETS[n] ?? {}, up = at + (skip ? soft : s.soft ?? soft), src = this.c.createBufferSource(), g = this.c.createGain(), v = db(s.db ?? -7.5); src.buffer = b; if (s.loop) { src.loop = true; [src.loopStart, src.loopEnd] = s.loop; }
    g.gain.value = 0; /* or the first samples slip out at full level: a click */ g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, up); src.connect(g).connect(this.out); src.start(at, skip); this.now_ = { n, src, g, from: at - skip, rise: [at, up, v], end: s.loop ? Infinity : at + b.duration - skip, leaving: false }; this.live.push(this.now_); this.last = n; this.heard.set(n, at); this.off = 0; return true;
  }
  /** the fight comes in at one of its three strains, never the same one twice running */
  private attack(at: number) { const k = this.door < 0 ? Math.floor(rnd(0, 3)) : (this.door + 1 + Math.floor(rnd(0, 2))) % 3; if (this.start('fight', at, 0.03, [1, 9, 17][k] * SHEETS.fight.bar!)) this.door = k; }
  /** the fight is over: on the next bar its own opening chord, as a full stop */
  private close(x: Track, t: number) {
    const bar = SHEETS[x.n].bar!, at = x.from + Math.ceil((t + 0.06 - x.from) / bar) * bar, src = this.c.createBufferSource(), g = this.c.createGain(), v = db((SHEETS[x.n].db ?? -4) - 5); this.leave(x, at, 0.35);
    src.buffer = x.src.buffer; g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.01); g.gain.setValueAtTime(v, at + 0.45); g.gain.linearRampToValueAtTime(0, at + 1.05); src.connect(g).connect(this.out); src.start(at, 0, 1.1); this.live.push({ n: x.n, src, g, from: at, rise: [at, at, v], end: at + 1.2, leaving: true });
  }
  /** let go of a piece: from `at`, over about `secs` */
  private leave(x: Track | null, at: number, secs: number) {
    if (!x || (x.leaving && x.end <= at + secs * 1.5)) return; x.leaving = true; const p = x.g.gain, [a, b, v] = x.rise; at = Math.max(at, a + 0.01); p.cancelScheduledValues(at); if (at < b) p.linearRampToValueAtTime(v * (at - a) / (b - a), at); /* still on its way up: from there */ p.setTargetAtTime(0, at, secs / 4.5); x.end = Math.min(x.end, at + secs * 1.5); try { x.src.stop(x.end); } catch { /* over already */ } if (this.now_ === x) this.now_ = null;
  }
  /** the next moment the piece takes a breath, if that is soon; otherwise now */
  private breath(x: Track): number { const p = this.t - x.from, e = SHEETS[x.n]?.ends?.find(q => q > p + 0.8); return e !== undefined && e - p < 13 ? x.from + e - 0.5 : this.t; }

  /* ---- what the moment asks for ---- */
  private mood(dt: number, s: SoundState, f: FightState): string {
    const t = this.t;
    const sw = (on: boolean, v: number, up: number, down: number) => (on ? v > down : v > up); this.dark = sw(this.dark, s.dark, 0.6, 0.35); this.under = sw(this.under, s.underground, 0.6, 0.35); this.night = sw(this.night, s.night, 0.65, 0.35);
    if (t - this.lit < 12) { this.hot = 0; this.fighting = false; } else if (s.danger > 0.6) { this.hot += dt * (s.danger > 0.9 ? 1.25 : 1); this.cool = 0; } else { this.hot = Math.max(0, this.hot - dt * 2); if (s.danger < 0.3) this.cool += dt; }
    if (!this.fighting && this.hot > (t - this.won < 15 ? 1 : 2.5)) this.fighting = true; else if (this.fighting && this.cool > 4) { this.fighting = false; this.hot = 0; this.won = t; } // a slime in passing is no battle; one wolf running off and coming back is one fight
    if (!f.lord) this.lordDown = false; if (s.title) { this.fighting = false; return 'title'; }
    if (f.lord && !this.lordDown) return (LORD[f.lord] ?? 'warden') + Math.min(3, Math.max(1, f.act)); if (s.siege) return 'siege'; if (this.fighting && !f.lord) return 'fight'; if (s.dream) return 'dream'; if (this.under) return 'cave'; if (this.dark) return 'dark';
    return this.night && !this.odd ? 'night' : s.biome; // at night every second piece is the land's own
  }

  update(dt: number, s: SoundState, f: FightState) {
    const t = this.t = this.now(); this.tidy(); this.need('beacon_lit'); const want = this.mood(dt, s, f), x = this.now_;
    if (s.danger > 0.35 && !f.lord) this.need('fight'); if (f.lord) { this.need('boss_fell'); if (f.act < 3 && x?.n === want && t - x.from > 5) this.need((LORD[f.lord] ?? 'warden') + (f.act + 1)); }
    if (s.down && !s.title) { if (!this.fell) { this.fell = true; this.cue = null; this.cut = null; for (const q of this.live) this.leave(q, t, 2.5); } this.fighting = false; this.hot = this.cool = 0; this.rest = t + 12; return; } this.fell = false; // she has fallen: nothing but quiet
    if (this.cue) { if (t >= this.cue.at && this.start(this.cue.n, t + 0.02)) { this.rest = t + 20 + rnd(25, 45); this.cue = null; } else if (t > this.cue.at + 4) this.cue = null; return; }
    if (FIRE.test(want)) { // danger does not wait for the end of a phrase
      if (x?.n === want || (x?.n === 'beacon_lit' && !f.lord && t - this.lit < 12)) return; if (!this.need(want)) return; const bar = x && SHEETS[x.n]?.bar;
      if (x && bar && want.slice(0, -1) === x.n.slice(0, -1)) { const k = Math.ceil((t + 0.06 - x.from) / bar), at = x.from + k * bar; this.leave(x, at, 0.35); this.start(want, at); return; } // the next act begins on the next bar
      if (x && SHEETS[x.n]?.ends && x.n !== 'title' && x.n !== 'dream' && t - x.from > 25) this.cut = { n: x.n, p: t - x.from, t }; for (const q of this.live) this.leave(q, t, 1); if (want === 'fight') this.attack(t + 0.02); else this.start(want, t + 0.02); return;
    }
    if (x && FIRE.test(x.n)) { if (x.n === 'fight') this.close(x, t); else this.leave(x, t, 4); this.rest = t + rnd(14, 26); return; }
    if (x) { // something peaceful is playing; is this still the place for it?
      if (x.n === want || (x.n === 'night' && this.night && want === s.biome) || x.n === 'beacon_lit' || x.n === 'boss_fell') { this.off = 0; if (x.end - t < 0.1) this.over(t); return; }
      this.off += dt; const big = want === 'dark' || want === 'cave' || want === 'dream' || want === 'title' || x.n === 'title' || x.n === 'dream';
      if (x.n === 'title') { this.leave(x, t, 4); this.rest = t + 9; } else if (this.off > (big ? 3 : 15)) { const at = big ? t : this.breath(x); this.leave(x, at, at > t ? 2.5 : 5); this.rest = at + (big ? rnd(6, 10) : rnd(10, 20)); this.odd = false; }
      if (x.end - t < 0.1) this.over(t); return;
    }
    const c = this.cut; if (c && (c.n === want || (c.n === s.biome && this.night)) && t - c.t < 240) { // the piece the fight broke off goes on from its last breath
      if (t < this.rest - 2) return; const b = this.need(c.n), from = SHEETS[c.n].ends!.filter(q => q <= c.p).pop() ?? 0; if (b && t >= this.rest) { this.cut = null; if (b.duration - from > 15) this.start(c.n, t + 0.02, 1.5, from); } return;
    }
    if (want === 'title' && this.last !== 'title') this.rest = Math.min(this.rest, t); if (want !== 'title') this.rest = Math.max(this.rest, (this.heard.get(want) ?? -999) + 125); /* a fight in between is no reason to begin again at the first bar */ if (t < this.rest - 2) return; this.need(want); if (t >= this.rest) this.start(want, t + 0.02, 0.05);
  }
  /** a piece has ended by itself: now listen to the land */
  private over(t: number) { const n = this.last; this.now_ = null; this.odd = n === 'night'; this.rest = t + (n === 'title' ? rnd(6, 9) : n === 'dark' || n === 'cave' ? rnd(45, 90) : rnd(35, 80)); }

  /** a beacon was lit, a boss fell: the music has to do something */
  event(n: 'beacon_lit' | 'boss_die' | 'boss_phase', vol = 1) {
    const t = this.t = this.now(), x = this.now_; if (n === 'boss_phase') return; // the act comes with update()
    if (n === 'boss_die') { if (x && /\d$/.test(x.n)) { this.lordDown = true; this.fighting = false; this.hot = 0; this.leave(x, t, 1.2); this.cue = { n: 'boss_fell', at: t + 2.4 }; } return; }
    if (vol < 0.7 || t - this.lit < 30 || (x && /\d$/.test(x.n))) return; /* only a lord is louder; the vigil's own fight is what the light ends */ this.lit = t; this.fighting = false; this.hot = this.cool = 0; for (const q of this.live) this.leave(q, t, 1.2); this.cue = { n: 'beacon_lit', at: t + 0.1 };
  }
}
