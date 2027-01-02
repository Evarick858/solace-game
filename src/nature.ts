// The living air: wind, rain, water, insects, birds and far animals of each land, hour, season and weather.
// Beds are long loops cut from field recordings, two different lengths of each side by side. Singers are single animals: one chooses a place, sings its few songs with its own pauses, and falls silent.
import type { Pack } from './pack'; import type { SoundState } from './sound'; import type { Biome } from './world'; import type { SeasonId } from './seasons';
const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, rnd = (a: number, b: number) => a + Math.random() * (b - a), db = (v: number) => 10 ** (v / 20);
interface Bed { gain: GainNode; lp: BiquadFilterNode; src: AudioBufferSourceNode | null; want: number; hz: number; rate: number; idle: number; busy: boolean; pan: StereoPannerNode }
type Air = { night: number; day: number; edge: number; warm: number; wet: number; gale: number };
interface Kind {
  clip: string; /** how common in each land */ in: Partial<Record<Biome, number>>; /** new singers per minute when everything suits */ per: number; /** seconds from song to song */ pace: [number, number]; /** how many songs */ songs: [number, number];
  vol: number; /** 0 near .. 1 edge of hearing */ far: [number, number]; when: (a: Air) => number; year?: Partial<Record<SeasonId, number>>; /** semitones */ pitch?: number; vary?: number; /** several throats: every call from another place */ pack?: boolean; /** hushed by rain and fear */ shy?: boolean;
}
interface Singer { k: Kind; pan: number; far: number; rate: number; left: number; next: number }
const DAY = (a: Air) => a.day * (1 + a.edge * 1.6), NIGHT = (a: Air) => a.night, SONG: Partial<Record<SeasonId, number>> = { spring: 1.5, summer: 0.8, autumn: 0.28, winter: 0.03, starveil: 0.1 };
const KINDS: Kind[] = [
  { clip: 'bird/sparrow', in: { meadow: 1, blossom: 1, forest: 0.3, savanna: 0.1 }, per: 1, pace: [8, 16], songs: [3, 7], vol: 0.34, far: [0.1, 0.75], when: DAY, year: SONG, shy: true },
  { clip: 'bird/lark', in: { meadow: 1, savanna: 0.5, blossom: 0.3 }, per: 0.7, pace: [10, 20], songs: [2, 5], vol: 0.36, far: [0.2, 0.85], when: DAY, year: SONG, vary: 1.2, shy: true },
  { clip: 'bird/thrush', in: { forest: 1.2, blossom: 0.5 }, per: 0.8, pace: [3.4, 6.5], songs: [3, 8], vol: 0.34, far: [0.3, 0.9], when: a => a.day * (0.4 + a.edge * 2.4), year: SONG, shy: true },
  { clip: 'bird/vireo', in: { forest: 1, blossom: 0.7, meadow: 0.25 }, per: 1, pace: [5, 11], songs: [2, 5], vol: 0.3, far: [0.2, 0.8], when: DAY, year: { ...SONG, autumn: 0.1, winter: 0 }, shy: true },
  { clip: 'bird/chickadee', in: { forest: 1, snow: 0.16, meadow: 0.2 }, per: 1, pace: [3.5, 8], songs: [2, 5], vol: 0.3, far: [0.15, 0.7], when: DAY, year: { spring: 1, summer: 0.7, autumn: 0.7, winter: 0.35, starveil: 0.3 }, shy: true },
  { clip: 'bird/pecker', in: { forest: 1, blossom: 0.2 }, per: 0.7, pace: [9, 22], songs: [1, 4], vol: 0.36, far: [0.35, 0.9], when: a => a.day, year: { spring: 1.3, summer: 0.6, autumn: 0.4, winter: 0.25, starveil: 0.2 }, shy: true },
  { clip: 'bird/far', in: { meadow: 0.5, forest: 0.8, marsh: 0.5, blossom: 0.4 }, per: 1.1, pace: [4, 11], songs: [1, 4], vol: 0.26, far: [0.35, 0.9], when: DAY, year: SONG, shy: true },
  { clip: 'bird/raven', in: { forest: 0.5, snow: 0.8, desert: 0.35, ash: 0.5, crystal: 0.3, meadow: 0.1 }, per: 0.55, pace: [3, 9], songs: [1, 3], vol: 0.34, far: [0.5, 1], when: a => a.day, year: { winter: 1.3, autumn: 1.3 }, shy: true },
  { clip: 'squirrel', in: { forest: 0.8 }, per: 0.4, pace: [3, 7], songs: [1, 3], vol: 0.3, far: [0.3, 0.8], when: a => a.day, year: { winter: 0.2, starveil: 0.2, autumn: 1.4 }, shy: true },
  { clip: 'bird/marsh', in: { marsh: 1 }, per: 1.5, pace: [4, 10], songs: [2, 6], vol: 0.32, far: [0.2, 0.8], when: a => a.day + a.edge * 0.5, year: SONG, shy: true },
  { clip: 'bird/crane', in: { marsh: 1 }, per: 0.25, pace: [9, 20], songs: [1, 2], vol: 0.32, far: [0.8, 1], when: a => a.edge, year: { spring: 1, summer: 0, autumn: 1, winter: 0, starveil: 0 }, shy: true },
  { clip: 'night/poorwill', in: { forest: 0.6, meadow: 0.5, desert: 0.5, savanna: 0.3 }, per: 1.2, pace: [2.9, 3.6], songs: [3, 9], vol: 0.24, far: [0.5, 0.95], when: NIGHT, year: { spring: 1, summer: 1.3, autumn: 0.3, winter: 0, starveil: 0.3 }, shy: true },
  { clip: 'night/owl', in: { forest: 1, blossom: 0.3, snow: 0.3, meadow: 0.25 }, per: 1.3, pace: [9, 20], songs: [1, 4], vol: 0.36, far: [0.4, 0.95], when: NIGHT, shy: true },
  { clip: 'night/wolf', in: { snow: 1, forest: 0.6 }, per: 0.7, pace: [2.6, 6], songs: [2, 4], vol: 0.36, far: [0.75, 1], when: NIGHT, year: { winter: 1.6, starveil: 1.3 }, pack: true },
  { clip: 'night/coyotes', in: { desert: 0.8, savanna: 0.3 }, per: 0.3, pace: [12, 20], songs: [1, 2], vol: 0.3, far: [0.7, 1], when: NIGHT },
  { clip: 'night/elk', in: { forest: 0.5, meadow: 0.15, snow: 0.2 }, per: 0.5, pace: [10, 22], songs: [1, 3], vol: 0.3, far: [0.7, 1], when: a => a.edge + a.night * 0.5, year: { spring: 0.3, summer: 0.5, autumn: 2.4, winter: 0.2, starveil: 0.8 } },
  { clip: 'night/loon', in: { marsh: 1, glowwood: 0.25 }, per: 0.9, pace: [5, 13], songs: [1, 4], vol: 0.34, far: [0.45, 0.95], when: a => a.night + a.edge * 0.6, year: { winter: 0.1 }, shy: true },
  { clip: 'frog/close', in: { marsh: 1, jungle: 0.5 }, per: 1.8, pace: [4, 11], songs: [1, 4], vol: 0.26, far: [0.1, 0.7], when: a => (0.15 + a.night) * a.warm },
  { clip: 'frog/tree', in: { jungle: 1, marsh: 0.5, glowwood: 0.4 }, per: 1.7, pace: [2.2, 5], songs: [2, 6], vol: 0.24, far: [0.2, 0.85], when: a => (0.3 + a.night * 0.7) * a.warm, vary: 2 },
  { clip: 'frog/pig', in: { marsh: 0.9, jungle: 0.3 }, per: 1.3, pace: [1.6, 6], songs: [2, 5], vol: 0.26, far: [0.3, 0.85], when: a => (0.2 + a.night) * a.warm, vary: 1.5 },
  { clip: 'bug/hopper', in: { savanna: 1.2, meadow: 0.6, desert: 0.25, blossom: 0.2 }, per: 2.6, pace: [1.9, 5], songs: [2, 7], vol: 0.2, far: [0.1, 0.6], when: a => a.day * a.warm, year: { spring: 0.35, summer: 1.3, autumn: 0.6, winter: 0, starveil: 0 }, vary: 2, shy: true },
  { clip: 'bug/cricket', in: { desert: 0.8, snow: 0, forest: 0.5, meadow: 0.5 }, per: 1.6, pace: [2, 5], songs: [3, 9], vol: 0.16, far: [0.2, 0.7], when: a => a.night * a.warm, vary: 1.5, shy: true },
  { clip: 'jungle/flute', in: { jungle: 1 }, per: 1.8, pace: [5, 12], songs: [2, 5], vol: 0.34, far: [0.35, 0.95], when: a => a.day + a.edge * 0.6, vary: 1.5, shy: true },
  { clip: 'jungle/whoop', in: { jungle: 1 }, per: 1.1, pace: [2, 6], songs: [2, 5], vol: 0.32, far: [0.45, 1], when: a => a.day * 0.6 + a.edge + a.night * 0.3, pack: true, vary: 1.5, shy: true },
  { clip: 'jungle/squawk', in: { jungle: 1 }, per: 1, pace: [0.7, 4], songs: [1, 4], vol: 0.26, far: [0.35, 0.9], when: a => a.day, vary: 2, shy: true },
  { clip: 'ice/call', in: { crystal: 1, glowwood: 0.5, snow: 0.12 }, per: 2.4, pace: [6, 15], songs: [1, 2], vol: 0.34, far: [0.3, 0.9], when: () => 1, vary: 2.5, pack: true }
];
const NOW = (over: Partial<Kind>): Kind => ({ clip: '', in: {}, per: 0, pace: [1, 1], songs: [1, 1], vol: 0.3, far: [0, 0.5], when: () => 1, ...over }), DRIP = NOW({ clip: 'drip', vol: 0.36, vary: 4 }), ROLL = NOW({ clip: 'thunder/far', vol: 0.55, far: [0.3, 0.8], vary: 2 });
/** how much wind a land has on a quiet day, and how much of its top is left */
const WIND: Record<Biome, [number, number]> = { meadow: [0.42, 4200], forest: [0.5, 3000], desert: [0.7, 7000], snow: [0.5, 900], blossom: [0.38, 3600], jungle: [0.2, 1600], marsh: [0.34, 2600], savanna: [0.55, 5200], glowwood: [0.2, 800], crystal: [0.62, 8000], ash: [0.4, 1500], grave: [0.44, 900] };
const CRICKETS: Partial<Record<Biome, number>> = { meadow: 1, forest: 0.7, blossom: 0.9, savanna: 1.1, jungle: 1.2, marsh: 0.5 }, LEAVES = new Set<Biome>(['forest', 'jungle', 'glowwood', 'blossom']);
const WARM: Record<SeasonId, number> = { spring: 0.65, summer: 1, autumn: 0.45, winter: 0, starveil: 0.25 }, MOSTBEDS = 7, MOSTSONGS = 4;

export class Nature {
  private beds = new Map<string, Bed>(); private singers: Singer[] = []; /** when a kind of singer may come again */ private rest = new Map<string, number>(); private tick = 0; private ending: number[] = []; /** steps and wings are unpacked ahead: the first one must not be missing */ private feet = false;
  /** 0 when the Dark has silenced everything, 1 when the land is well */ private life = 1; /** voices back since the last healing; 4 = all */ private back = 4; private fear = 0; private soaked = 0; private out_ = 1; private breeze = 0.5; private breezeTo = 0.5; private breezeT = 0;
  constructor(private c: BaseAudioContext, private out: AudioNode, private wet: AudioNode, private pack: Pack, private now: () => number) {}

  update(dt: number, s: SoundState) {
    if ((this.tick += dt) < 0.2 || !this.pack.ready) return; const d = Math.min(1, this.tick); this.tick = 0; if (!this.feet) { this.feet = true; this.pack.want('step_grass', 'step_stone', 'step_sand', 'step_snow', 'step_wood', 'splash', 'wings', 'alarm'); } const t = this.now(), W = s.weather ?? 'clear', gale = s.gale ?? 0, b = s.biome, yr = s.season ?? 'spring', quiet = s.title ? 0.6 : s.dream ? 0 : 1;
    // the Dark takes a land in a breath; it comes back over a quarter of a minute, one voice after the other
    const well = clamp(1.25 - s.dark * 2); this.life += clamp(well - this.life, -d * 0.7, d / 15); if (this.life < 0.2) this.back = 0; this.fear = s.danger > 0.3 ? 7 : Math.max(0, this.fear - d); this.soaked = Math.max(s.rain, this.soaked - d / 70); this.out_ += clamp(1 - s.underground - this.out_, -d * 1.5, d * 1.5);
    const open = clamp(this.out_), in_ = 1 - open, rain = clamp(s.rain), L = this.life, heat = W === 'heat' ? 1.35 : 1, warm = Math.min(1.3, WARM[yr] * heat) * (b === 'snow' || b === 'crystal' ? 0 : b === 'jungle' || b === 'savanna' ? Math.max(1, heat) : 1);
    const a: Air = { night: s.night, day: 1 - clamp(s.night * 1.4), edge: clamp(1 - Math.abs(s.night - 0.38) * 3.2), warm: b === 'jungle' || b === 'savanna' ? Math.max(0.6, warm) : warm, wet: rain, gale }, hush = (1 - rain * 0.95) * (1 - gale * 0.7) * (this.fear > 0 ? 0 : 1);

    // ---- beds: [level, top in Hz, speed]
    const want: Record<string, [number, number, number?]> = {}, put = (n: string, v: number, hz = 20000, rate = 1) => { if (v > 0.015) want[n] = [v, hz, rate]; };
    if ((this.breezeT -= d) < 0) { this.breezeT = rnd(3, 9); this.breezeTo = Math.random() ** 1.5; } this.breeze += (this.breezeTo - this.breeze) * Math.min(1, d * 0.35); // wind comes and goes
    const rough = W === 'storm' || W === 'blizzard' || W === 'sandstorm' || W === 'wind' ? Math.max(0.45, gale) : gale * 0.8, blow = 0.17 + this.breeze * 0.55, [base, top] = WIND[b], inside = (hz: number) => hz * (0.12 ** in_), q = (1 - in_ * 0.72) * quiet;
    const calm = base * blow * (1 - rough * 0.8) * (W === 'fog' ? 0.45 : W === 'snowfall' ? 0.6 : 1) * q, thin = b === 'crystal' ? 1.3 : b === 'desert' ? 1.1 : 1; put('wind_a', calm * (s.dark > 0.5 ? 0.5 : 1), inside(top), thin); put('wind_b', calm * 0.85 * (s.dark > 0.5 ? 0.4 : 1), inside(top * 0.85), thin * 0.97);
    if (rough > 0.15) { const cold = W === 'blizzard', k = rough * (W === 'storm' || cold || W === 'sandstorm' ? 1.5 : 1.1) * (0.7 + this.breeze * 0.6) * q; put('gust_a', k, inside(cold ? 9000 : 6000), cold ? 1.25 : 1); put('gust_b', k * 0.9, inside(cold ? 7000 : 5000), cold ? 1.12 : 1); }
    put('sand', (W === 'sandstorm' ? 0.75 * rough : b === 'desert' ? 0.09 * (0.3 + this.breeze) * (1 - rain) : W === 'blizzard' ? 0.5 * rough : 0) * q, inside(W === 'blizzard' ? 7000 : 6000));
    if (rain > 0.03) { const under = LEAVES.has(b) ? 1 : 0, r = 0.8 * rain ** 0.8 * (1 - in_ * 0.5) * quiet, hz = 16000 * (0.03 ** in_); if (under) { put('leaf_a', r * 1.15, hz); put('leaf_b', r, hz); } else { put('rain_a', r, hz); put('rain_b', r * 0.85, hz); } put('pour', clamp((rain - 0.6) * 2.5) * (W === 'storm' ? 1.1 : 0.6) * (1 - in_ * 0.5) * quiet, hz * (under ? 0.5 : 1)); }
    put('hail', W === 'hail' ? 0.8 * (0.4 + gale * 0.6) * q : 0, 9000 * (0.06 ** in_));
    const bugs = (CRICKETS[b] ?? 0) * a.warm * L * (1 - rain) * (1 - gale * 0.6) * (this.fear > 0 ? 0.45 : 1) * open * quiet, chirr = b === 'jungle' ? 0.35 + a.night * 0.4 : b === 'savanna' ? a.day * 0.22 * a.warm + a.night * 0.7 : a.night * 0.7; put('cricket_a', bugs * chirr * 0.34, b === 'jungle' ? 7000 : 12000, b === 'jungle' ? 0.84 : 1); put('cricket_b', bugs * chirr * 0.3, 10000, b === 'jungle' ? 1.17 : b === 'savanna' ? 1.1 : 1);
    const frogs = (b === 'marsh' ? 0.1 + a.night * 0.34 : b === 'jungle' ? 0.08 + a.night * 0.16 : b === 'glowwood' ? 0.1 : b === 'blossom' ? a.night * 0.12 : 0) * (b === 'glowwood' ? 1 : Math.max(0, a.warm - 0.1)) * L * (this.fear > 0 ? 0.4 : 1) * open * quiet; put('frogs_a', frogs, b === 'glowwood' ? 1900 : 9000, b === 'jungle' ? 0.9 : 1); put('frogs_b', frogs * 0.85, b === 'glowwood' ? 1700 : 7000, b === 'jungle' ? 1.06 : 1);
    if (b === 'ash') { put('vent_a', 0.36 * q, inside(7000)); put('vent_b', 0.3 * q, inside(6000)); put('mud', 0.34 * q, inside(3000)); put('fire', 0.24 * q * (1 - rain), inside(9000)); }
    const sing = ((b === 'crystal' ? 0.2 : b === 'glowwood' ? 0.15 : 0) * (0.35 + 0.65 * L) + (W === 'aurora' ? 0.12 : 0)) * open * quiet + (s.dream ? 0.22 : 0); put('ice_a', sing, s.dream ? 700 : 6000, b === 'glowwood' ? 0.84 : 1); put('ice_b', sing * 0.9, s.dream ? 600 : 6000, b === 'glowwood' ? 0.8 : 0.94);
    const deep = Math.max(s.dark * 0.4 * open, in_ * 0.34) * (s.dream ? 0.3 : quiet); put('low_a', deep, 600); put('low_b', deep * 0.9, 600);
    this.blend(want, d, t);

    // ---- singers
    this.ending = this.ending.filter(e => e > t); if (s.title || !s.dream) this.sing(d, t, b, yr, a, L * L * open * quiet, hush);
    // ---- drops, and thunder behind the hills
    const drops = in_ > 0.5 ? 0.42 : b === 'glowwood' ? 0.16 : LEAVES.has(b) && rain < 0.25 ? this.soaked * 0.9 : 0; if (drops && quiet && Math.random() < drops * d) { const far = rnd(0.05, 0.7), pan = rnd(-0.9, 0.9); this.call(DRIP, pan, far, 1, 1, in_ > 0.5 ? 1 : 0.5); if (Math.random() < 0.25) this.call(DRIP, pan, far, 1.05, 0.5, 0.5, rnd(0.13, 0.4)); }
    if (W === 'storm' && quiet && Math.random() < d / 19) this.call(ROLL, rnd(-0.8, 0.8), rnd(0.3, 0.8) + in_ * 0.2, 1, 1 - in_ * 0.5);
  }

  /** who starts to sing now, and whose next song is due */
  private sing(d: number, t: number, b: Biome, yr: SeasonId, a: Air, well: number, hush: number) {
    if (this.singers.length < MOSTSONGS && well > 0.02) for (const k of KINDS) {
      const r = (k.in[b] ?? 0) * (k.year?.[yr] ?? 1) * k.when(a) * well * (k.shy ? hush : hush > 0 ? 0.4 + hush * 0.6 : 0.2) * k.per / 60; if (!r || t < (this.rest.get(k.clip) ?? 0) || Math.random() > r * d * 1.6) continue;
      this.singers.push({ k, pan: rnd(-1, 1), far: rnd(...k.far), rate: 2 ** (((k.pitch ?? 0) + rnd(-1, 1) * (k.vary ?? 0.7)) / 12), left: Math.round(rnd(...k.songs)), next: t + rnd(0, 1.5) }); if (this.singers.length >= MOSTSONGS) break;
    }
    if (this.back < 4 && hush > 0.5 && well > (0.36 + this.back * 0.17) ** 2) { // healed: the first voice answers after some seconds, then the next
      this.back++; const fit = KINDS.map(k => (k.in[b] ?? 0) * (k.year?.[yr] ?? 1) * k.when(a) * k.per), sum = fit.reduce((x, y) => x + y, 0); let n = Math.random() * sum; const k = sum > 0.15 ? KINDS[fit.findIndex(f => (n -= f) < 0)] : undefined;
      if (k) this.singers.push({ k, pan: rnd(-0.9, 0.9), far: k.far[0] + (k.far[1] - k.far[0]) * clamp(0.8 - this.back * 0.2), rate: 2 ** (rnd(-1, 1) * (k.vary ?? 0.7) / 12), left: Math.max(2, Math.round(rnd(...k.songs))), next: t });
    }
    for (let i = this.singers.length - 1; i >= 0; i--) {
      const s = this.singers[i], k = s.k; if (well < 0.15 || (k.shy && hush < 0.12)) { this.singers.splice(i, 1); continue; } if (t < s.next) continue; // frightened, or the land fell dark
      if (!this.call(k, k.pack ? rnd(-1, 1) : s.pan, k.pack ? clamp(s.far + rnd(-0.12, 0.12)) : s.far, s.rate * rnd(0.992, 1.008), 0.6 + 0.4 * well)) { s.next = t + 0.3; continue; }
      if (--s.left <= 0) { this.singers.splice(i, 1); if (k.clip.startsWith('bird/')) this.rest.set(k.clip, t + rnd(20, 50)); } else s.next = t + rnd(...k.pace) * (Math.random() < 0.15 ? 2.2 : 1);
    }
  }

  /** one animal, one drop: a place in the width, a distance that takes the top and hands the rest to the valley. false when it is not unpacked yet */
  private call(k: Kind, pan: number, far: number, rate: number, vol = 1, room = 1, at = 0): boolean {
    if (this.ending.length >= 6) return true; const b = this.pack.next(k.clip), c = this.c; if (!b) return !this.pack.has(k.clip);
    const t = this.now() + 0.005 + at, x = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(), p = c.createStereoPanner(), w = c.createGain(); x.buffer = b; x.playbackRate.value = rate * 2 ** (rnd(-1, 1) * (k === DRIP || k === ROLL ? k.vary! : 0) / 12);
    g.gain.value = 0.62 * k.vol * vol * db(rnd(-1.5, 1.5) - far * 8); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = 15000 * 0.17 ** far; p.pan.value = clamp(pan, -1, 1) * (0.85 - far * 0.25); w.gain.value = db(-15 + far * 12) * room;
    x.connect(lp).connect(g).connect(p).connect(this.out); p.connect(w).connect(this.wet); x.start(t); this.ending.push(t + b.duration / x.playbackRate.value); x.onended = () => { g.disconnect(); lp.disconnect(); p.disconnect(); w.disconnect(); }; return true;
  }

  /** move every bed towards its level; the quietest wait when there are too many */
  private blend(want: Record<string, [number, number, number?]>, d: number, t: number) {
    const on = Object.keys(want).sort((x, y) => want[y][0] - want[x][0]).slice(0, MOSTBEDS);
    for (const n of on) {
      const [v, hz, rate] = want[n]; let k = this.beds.get(n);
      if (!k) {
        const c = this.c, gain = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner(); gain.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = hz; pan.pan.value = /_a$/.test(n) ? -0.6 : /_b$/.test(n) ? 0.6 : 0; lp.connect(gain).connect(pan).connect(this.out); k = { gain, lp, pan, src: null, want: 0, hz, rate: rate ?? 1, idle: 0, busy: true }; this.beds.set(n, k); const me = k;
        void this.pack.loan('air/' + n).then(b => { me.busy = false; if (!b || this.beds.get(n) !== me) return; const x = me.src = c.createBufferSource(); x.buffer = b; x.loop = true; x.playbackRate.value = me.rate; x.connect(lp); x.start(this.now(), Math.random() * b.duration * 0.95); me.want = -1; });
      }
      k.idle = 0; if (!k.src) { k.hz = hz; continue; }
      if (Math.abs(v - k.want) > 0.012 * (1 + v)) { const up = v > k.want; k.gain.gain.setTargetAtTime(v, t, k.want < 0 ? 1.2 : up ? 1.1 : 0.7); k.want = v; } if (Math.abs(hz - k.hz) > k.hz * 0.04) { k.hz = hz; k.lp.frequency.setTargetAtTime(Math.min(20000, hz), t, 0.5); } if (rate && Math.abs(rate - k.rate) > 0.01) { k.rate = rate; k.src.playbackRate.setTargetAtTime(rate, t, 1.5); }
    }
    for (const [n, k] of this.beds) if (!on.includes(n)) { if (k.want !== 0) { k.want = 0; k.gain.gain.setTargetAtTime(0, t, 0.8); } if ((k.idle += d) > 6) { try { k.src?.stop(); } catch { /* never began */ } k.src?.disconnect(); k.lp.disconnect(); k.gain.disconnect(); k.pan.disconnect(); this.beds.delete(n); } } // and its memory goes with it
  }
}
