// All audio, synthesised: sound effects, generative music, rain and wind. No files.
// Everything is written on the AudioContext clock a little ahead of time, so a slow frame never makes the music stumble.
import type { Sfx, SoundApi, WeatherId } from './api';
import type { Biome } from './world';
import type { SeasonId } from './seasons';
import { MOVES, Voices } from './voices';

type State = Parameters<SoundApi['update']>[1];
type Wave = OscillatorType;
type Inst = 'pluck' | 'box' | 'wood' | 'oud' | 'flute' | 'glass' | 'brass' | 'stacc' | 'thumb' | 'chime' | 'drop';
type Mood = 'title' | 'dream' | 'siege' | 'night' | 'dark' | 'cave' | 'boss' | Biome;
type Note = [step: number, degree: number, len: number];
type Section = 'A' | 'B' | 'walk' | 'rest' | 'frag' | 'drive' | 'theme';
interface Track { bpm: number; scale: number[]; root: number; lead: Inst; arp: Inst | null; pad: number; bright: number; bass: number; vel: number; plan: Section[]; /** soft hands under the tune, one letter per sixteenth: d drum, w wood, s shaker */ beat?: string }

const ION = [0, 2, 4, 5, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10], LYD = [0, 2, 4, 6, 7, 9, 11], PHD = [0, 1, 4, 5, 7, 8, 10], AEO = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], HUN = [0, 2, 3, 6, 7, 8, 11], LUX = [0, 2, 4, 6, 8, 9, 11];

/* Lumi's motif in scale degrees: a rising fourth, two steps up, then home. Played in major it is warm; the same degrees in a dark mode sound lost. */
const A: Note[][] = [
  [[0, -3, 4], [4, 0, 4], [8, 1, 2], [10, 2, 8]], [[0, 1, 4], [4, 0, 4], [8, -2, 2], [10, -3, 6]],
  [[0, -3, 4], [4, 0, 4], [8, 1, 2], [10, 4, 8]], [[2, 2, 4], [6, 1, 2], [8, 0, 8]]];
const A_CH = [0, 3, 5, 4];
const BB: Note[][] = [[[0, 4, 6], [6, 3, 2], [8, 2, 8]], [[0, 1, 4], [4, 2, 4], [8, 0, 8]], [[0, -2, 4], [4, 0, 4], [8, 1, 8]], [[0, 2, 4], [4, 1, 10]]];
const B_CH = [3, 0, 1, 4];
const FRAG: Note[][] = [[[0, -3, 6], [6, 0, 8]], [], [[4, 1, 4], [8, 2, 10]], []];
const CELLS: number[][] = [[0, 6, 8], [0, 4, 10], [2, 8], [0, 8, 12], [4, 6, 8], [0]];

const TRACKS: Record<Mood, Track> = {
  title: { bpm: 74, scale: ION, root: 74, lead: 'flute', arp: 'pluck', pad: 1, bright: 1100, bass: 1, vel: 1, plan: ['rest', 'A', 'B', 'A', 'walk', 'B', 'A', 'rest'] },
  meadow: { bpm: 80, scale: ION, root: 74, lead: 'pluck', arp: null, pad: 0.75, bright: 900, bass: 0.7, vel: 0.9, plan: ['A', 'walk', 'rest', 'B', 'A', 'rest', 'walk', 'rest', 'rest'] },
  forest: { bpm: 72, scale: MIX, root: 74, lead: 'wood', arp: null, pad: 0.8, bright: 700, bass: 0.7, vel: 1, plan: ['walk', 'A', 'rest', 'walk', 'B', 'rest', 'rest'] },
  desert: { bpm: 76, scale: PHD, root: 74, lead: 'oud', arp: null, pad: 0.65, bright: 800, bass: 0.8, vel: 0.85, plan: ['walk', 'walk', 'rest', 'A', 'rest', 'walk', 'rest'] },
  snow: { bpm: 66, scale: LYD, root: 74, lead: 'box', arp: null, pad: 0.8, bright: 1200, bass: 0.4, vel: 0.8, plan: ['A', 'rest', 'walk', 'B', 'rest', 'rest'] },
  blossom: { bpm: 70, scale: LYD, root: 74, lead: 'flute', arp: 'pluck', pad: 0.8, bright: 1000, bass: 0.5, vel: 0.85, plan: ['walk', 'A', 'rest', 'B', 'walk', 'rest', 'rest'] },
  // warm rain on big leaves: a wooden tune over a rolling hand drum
  jungle: { bpm: 86, scale: MIX, root: 71, lead: 'wood', arp: 'thumb', pad: 0.55, bright: 760, bass: 0.8, vel: 0.95, plan: ['walk', 'A', 'rest', 'walk', 'B', 'rest'], beat: 'd..s.wd...s.w.s.' },
  // slow water: glass over a minor that never quite turns sad, with drops falling into it
  marsh: { bpm: 56, scale: DOR, root: 69, lead: 'drop', arp: null, pad: 0.95, bright: 430, bass: 0.7, vel: 0.85, plan: ['rest', 'walk', 'rest', 'A', 'rest', 'frag', 'rest'] },
  // wide and golden: thumb piano, a lazy heartbeat, a lot of air
  savanna: { bpm: 90, scale: MIX, root: 72, lead: 'thumb', arp: null, pad: 0.5, bright: 1000, bass: 0.8, vel: 1, plan: ['walk', 'A', 'rest', 'walk', 'B', 'walk', 'rest'], beat: 'd...s.d...w.s...' },
  // lights under the leaves: a music box that is answered from below
  glowwood: { bpm: 64, scale: LYD, root: 76, lead: 'box', arp: 'drop', pad: 0.9, bright: 980, bass: 0.5, vel: 0.8, plan: ['A', 'rest', 'walk', 'rest', 'B', 'rest'] },
  // bright, cold, a little out of this world
  crystal: { bpm: 60, scale: LUX, root: 74, lead: 'chime', arp: null, pad: 1, bright: 1700, bass: 0.45, vel: 0.8, plan: ['walk', 'rest', 'A', 'rest', 'walk', 'rest', 'rest'] },
  // embers: a tired lute and a drum far down
  ash: { bpm: 60, scale: HUN, root: 69, lead: 'oud', arp: null, pad: 0.85, bright: 460, bass: 1.1, vel: 0.7, plan: ['rest', 'walk', 'rest', 'frag', 'walk', 'rest'], beat: 'd.......d.d.....' },
  night: { bpm: 58, scale: ION, root: 74, lead: 'box', arp: null, pad: 0.8, bright: 520, bass: 0.5, vel: 0.65, plan: ['rest', 'A', 'rest', 'walk', 'rest', 'B', 'rest', 'rest'] },
  dark: { bpm: 52, scale: PHR, root: 62, lead: 'glass', arp: null, pad: 0.9, bright: 380, bass: 1, vel: 0.8, plan: ['rest', 'frag', 'rest', 'rest', 'frag', 'rest'] },
  cave: { bpm: 60, scale: AEO, root: 62, lead: 'glass', arp: null, pad: 0.7, bright: 420, bass: 0.9, vel: 0.7, plan: ['rest', 'walk', 'rest', 'frag', 'rest'] },
  dream: { bpm: 92, scale: LYD, root: 74, lead: 'box', arp: 'pluck', pad: 1, bright: 1500, bass: 0.8, vel: 0.9, plan: ['walk', 'A', 'walk', 'B'] },
  siege: { bpm: 112, scale: PHR, root: 62, lead: 'brass', arp: 'stacc', pad: 1, bright: 700, bass: 1.2, vel: 0.7, plan: ['frag', 'walk', 'frag', 'theme'] },
  boss: { bpm: 142, scale: AEO, root: 74, lead: 'brass', arp: 'stacc', pad: 0.6, bright: 1300, bass: 1, vel: 1, plan: ['drive', 'theme', 'drive', 'theme', 'theme'] },
};
/** each lord bends the battle music his own way; each phase plays it faster and higher */
const LORDLY: Record<string, { scale: number[]; root: number }> = { warden: { scale: AEO, root: 74 }, widow: { scale: HUN, root: 73 }, dragon: { scale: PHR, root: 74 }, dark: { scale: PHR, root: 71 } };
const FASTER = [0, 8, 18], HIGHER = [0, 2, 3];
const CHORDS: Record<Section, number[]> = { A: A_CH, B: B_CH, walk: [0, 5, 3, 4], rest: [0, 3, 0, 4], frag: [0, 1, 0, 1], drive: [0, 0, 5, 6], theme: [0, 5, 3, 4] };

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(l: T[]): T => l[Math.floor(Math.random() * l.length)];
const mod = (a: number, n: number) => ((a % n) + n) % n;
const deg = (sc: number[], d: number) => 12 * Math.floor(d / 7) + sc[mod(d, 7)];
const BIG = new Set<Sfx>(['power', 'meteor', 'horn', 'star', 'whistle', 'beacon_lit', 'beacon_charge', 'boss_roar', 'boss_die', 'levelup', 'quest', 'hurt', 'parry']);
const VOICES = 18;
const LOUDSKY = new Set<WeatherId>(['storm', 'rain', 'blizzard', 'hail', 'sandstorm', 'wind', 'snowfall']), CRICKETS = new Set<Biome>(['meadow', 'forest', 'blossom', 'savanna', 'marsh', 'jungle']), YEARLIGHT: Record<SeasonId, number> = { spring: 1.1, summer: 1.2, autumn: 0.78, winter: 0.9, starveil: 1.6 };
/** makes up for how quiet some of them come out */
const LOUD: Partial<Record<Sfx, number>> = { swing: 3, chop: 4, mine: 4, hit: 3.6, crit: 3.2, hurt: 3.2, break: 3.4, place: 3.2, jump: 3, land: 3, dash: 3.4, eat: 2.6, pickup: 3.4, step_grass: 6, step_stone: 6, step_sand: 5, step_snow: 5.5, step_wood: 5, talk: 4, click: 4.5, sheep: 5, bird: 3, open: 2.6, close: 2.6, bow: 3.6, arrow: 3.2, enemy_growl: 3, enemy_die: 3, equip: 3, fire: 2.8, zap: 2.8, ice: 2.8, splash: 2.8, boss_roar: 1.8, boss_slam: 3, beacon_charge: 1.7, beacon_lit: 2.3, thunder: 2.4, fell: 2 };

/** plain names that sound better made by hand, when those are ready */
const HAND: Partial<Record<Sfx, string>> = { hit: 'flesh', crit: 'crit' };
/** small moments that borrow a neighbour's voice */ const LIKE: Record<string, string> = { dragon_tired: 'dragon_hurt', dragon_gust_rim: 'dragon_gust_hit', dragon_burn: 'dragon_strafe_hit', dark_dash: 'dark_swarm', dark_tired: 'dark_hurt', dark_eclipse_bite: 'dark_bite_hit' };
/** what to play in the first moments, before the made ones exist */
const FALL: Record<string, Sfx> = { blade_0: 'swing', heat_slam: 'boss_slam', heat_molten: 'boss_slam', sky_thrust: 'swing', sky_crush: 'boss_slam', ashura_chain: 'swing', ashura_slam: 'heavy', dawn_shot: 'bow', dawn_great: 'bow', blade_1: 'swing', blade_2: 'heavy', axe: 'heavy', spear: 'swing', dagger: 'swing', hammer_hit: 'boss_slam', flesh: 'hit', armor: 'hit', crit: 'crit', perfect: 'parry' };

export class Sound implements SoundApi {
  private ctx: BaseAudioContext | null = null;
  /** set by tests to run on an OfflineAudioContext */ clock: number | null = null;
  private master!: GainNode; private mus!: GainNode; private duck!: GainNode; private fx!: GainNode; private wet!: GainNode; private echo!: GainNode; private combat!: GainNode;
  private rainG!: GainNode; private rainF!: BiquadFilterNode; private windG!: GainNode; private windF!: BiquadFilterNode; private white!: AudioBuffer;
  private o!: AudioNode; private at = 0; private end = 0; private p = 1; // where, when and how high the sound being built goes
  private voices: number[] = []; private last = new Map<string, number>();
  private hush!: GainNode; private vox!: GainNode; /** the made sounds, see voices.ts */ made: Voices | null = null; private lord = ''; /** phase of the fight, 1..3 */ private act = 1; private actAt = -9; private inFight = false; private after = 0; private scores = new Map<string, Track>();
  private vm = 0.6; private ve = 0.8;
  private mood: Mood | null = null; private bus: GainNode | null = null; private wish: Mood | null = null; private wishT = 0;
  private next = 0; private step = 0; private bar = 0; private sec = 0; private notes: Note[][] = [[], [], [], []]; private cd = 0; private walkAt = 0;
  private howlG!: GainNode; private howlF!: BiquadFilterNode; private hissG!: GainNode; private hissF!: BiquadFilterNode; private when = new Map<string, number>(); private season: SeasonId = 'spring'; private outside = 1; private cricket = 3; private isDark = false; private isNight = false; private chirps = 0; private bedT = 0;

  constructor(ctx?: BaseAudioContext) { if (ctx) this.build(ctx); }
  get music() { return this.vm; } set music(v: number) { this.vm = Math.min(1, Math.max(0, v || 0)); this.volumes(); }
  get effects() { return this.ve; } set effects(v: number) { this.ve = Math.min(1, Math.max(0, v || 0)); this.volumes(); }
  private volumes() { if (!this.ctx) return; const t = this.now(); this.mus.gain.setTargetAtTime(this.vm ** 1.5 * 1.7, t, 0.05); this.fx.gain.setTargetAtTime(this.ve ** 1.5, t, 0.03); this.vox.gain.setTargetAtTime(this.ve ** 1.5, t, 0.03); }
  private now() { return this.clock ?? this.ctx!.currentTime; }

  /** Call on every user gesture; cheap when already running. */
  resume() {
    if (typeof document !== 'undefined' && document.hidden) return; try {
      if (!this.ctx) { if (typeof AudioContext === 'undefined') return; this.build(new AudioContext({ latencyHint: 'interactive' })); }
      const c = this.ctx as AudioContext; if (c.state !== 'running' && c.resume) c.resume().catch(() => {});
    } catch { this.ctx = null; }
  }

  /** hidden tab: let the whole thing sleep, rain and wind included */
  sleep(on: boolean) { const c = this.ctx as AudioContext | null; if (!c) return; if (on) c.suspend?.().catch(() => {}); else this.resume(); }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx; const g = (v: number) => { const n = ctx.createGain(); n.gain.value = v; return n; }, sr = ctx.sampleRate;
    this.white = ctx.createBuffer(1, sr * 2, sr); const w = this.white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    // master: gain -> compressor (glue) -> tanh curve that can never pass 0.96
    this.master = g(0.62); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.18;
    const pre = g(0.5), clip = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) curve[i] = Math.tanh((i / 1024 - 1) * 2) * 0.96; clip.curve = curve;
    this.master.connect(comp).connect(pre).connect(clip).connect(ctx.destination);
    // small warm hall: decaying noise that gets duller with time
    const len = Math.floor(sr * 2.1), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const u = i / len, k = 0.55 * (1 - u) ** 1.5 + 0.05; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * (1 - u) ** 3.2 * Math.min(1, i / (sr * 0.006)); } }
    const verb = ctx.createConvolver(); verb.buffer = ir; const back = g(0.9); this.hush = g(1); this.hush.connect(this.master); verb.connect(back).connect(this.hush);
    this.mus = g(this.vm ** 1.5 * 1.7); this.duck = g(1); this.duck.connect(this.mus).connect(this.hush); const ms = g(0.42); this.mus.connect(ms).connect(verb);
    this.fx = g(this.ve ** 1.5); this.fx.connect(this.hush); this.vox = g(this.ve ** 1.5); this.vox.connect(this.master); const awake = ctx.createConstantSource(); awake.offset.value = 0; awake.connect(this.vox); awake.start(); /* an idle bus misses volume changes */ this.wet = g(1); const fw = g(this.ve); this.wet.connect(fw).connect(verb);
    this.echo = g(0.5); const dl = ctx.createDelay(1), fb = g(0.38), lp = ctx.createBiquadFilter(); dl.delayTime.value = 0.41; lp.type = 'lowpass'; lp.frequency.value = 2200; this.echo.connect(dl).connect(lp).connect(this.duck); lp.connect(fb).connect(dl);
    this.combat = g(0); this.combat.connect(this.duck);
    const bed = (type: BiquadFilterType, f: number, q: number): [GainNode, BiquadFilterNode] => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), v = g(0); s.buffer = this.white; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(v).connect(this.fx); s.start(0, Math.random()); return [v, k]; };
    [this.rainG, this.rainF] = bed('lowpass', 5200, 0.3); [this.windG, this.windF] = bed('bandpass', 420, 1.6); [this.howlG, this.howlF] = bed('bandpass', 620, 11); [this.hissG, this.hissF] = bed('highpass', 3600, 0.5);
    this.made = new Voices(ctx, this.vox, this.fx, this.wet, () => this.now());
  }

  /* ---------- building blocks ---------- */
  /** a pitched layer: from f to `to` in d seconds */
  private T(type: Wave, f: number, to: number, d: number, v: number, at = 0, a = 0.004, dest = this.o) {
    const c = this.ctx!, s = c.createOscillator(), g = c.createGain(), t = this.at + at; s.type = type;
    s.frequency.setValueAtTime(Math.min(20000, Math.max(20, f * this.p)), t); if (to !== f) s.frequency.exponentialRampToValueAtTime(Math.min(20000, Math.max(20, to * this.p)), t + d);
    this.env(g.gain, t, a, d, v); s.connect(g).connect(dest); s.start(t); s.stop(t + d + 0.03); s.onended = () => { s.disconnect(); g.disconnect(); }; this.end = Math.max(this.end, t + d); return s;
  }
  /** a filtered noise layer */
  private N(type: BiquadFilterType, f: number, to: number, q: number, d: number, v: number, at = 0, a = 0.003, dest = this.o) {
    const c = this.ctx!, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(), t = this.at + at; s.buffer = this.white; s.loop = true; k.type = type; k.Q.value = q;
    k.frequency.setValueAtTime(f * this.p, t); if (to !== f) k.frequency.exponentialRampToValueAtTime(to * this.p, t + d);
    this.env(g.gain, t, a, d, v); s.connect(k).connect(g).connect(dest); s.start(t, Math.random() * 1.9); s.stop(t + d + 0.03); s.onended = () => { s.disconnect(); k.disconnect(); g.disconnect(); }; this.end = Math.max(this.end, t + d);
  }
  private env(p: AudioParam, t: number, a: number, d: number, v: number) { p.value = 0; /* or the first sample slips through at full volume */ v = Math.max(0.0002, v); a = Math.min(a, d * 0.9); p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(0.0001, t + d); }
  private bell(f: number, d: number, v: number, at = 0) { this.T('sine', f, f, d, v, at); this.T('sine', f * 2.01, f * 2.01, d * 0.6, v * 0.35, at); this.T('sine', f * 5.4, f * 5.4, d * 0.18, v * 0.18, at); }
  private crackle(n: number, over: number, f: number, v: number) { for (let i = 0; i < n; i++) this.N('bandpass', f * rnd(0.6, 1.6), f * 0.6, 3, rnd(0.02, 0.05), v * rnd(0.4, 1), Math.random() * over); }

  /* ---------- effects ---------- */
  sfx(n: Sfx, vol = 1, pan = 0) {
    const c = this.ctx; if (!c || this.ve <= 0 || !(vol > 0.01) || (this.clock === null && c.state !== 'running')) return;
    if (n.startsWith('fx:')) { const k = n.slice(3); if (!this.voice(k, vol, pan) && FALL[k]) this.sfx(FALL[k], vol, pan); return; }
    const hand = HAND[n]; if (hand && this.made!.ready(hand)) { this.voice(hand === 'flesh' && this.inFight && this.lord === 'warden' ? 'armor' : hand, vol, pan); return; }
    const t = this.now(), big = BIG.has(n); if (t - (this.last.get(n) ?? -1) < 0.035) return;
    let w = 0; for (const e of this.voices) if (e > t) this.voices[w++] = e; this.voices.length = w; if (w >= VOICES && !big) return;
    this.last.set(n, t);
    const g = c.createGain(), pn = c.createStereoPanner(); g.gain.value = Math.min(1.5, vol) * (LOUD[n] ?? 2.2); pn.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(pn); pn.connect(this.fx);
    const send = c.createGain(); send.gain.value = big ? 0.7 : 0.16; pn.connect(send).connect(this.wet);
    this.o = g; this.at = t + 0.002; this.end = t; this.p = big ? 1 : rnd(0.94, 1.06); (FX[n] as (() => void) | undefined)?.call(this); this.p = 1; this.voices.push(this.end);
    // let go of the chain when it has rung out
    const off = c.createConstantSource(); off.offset.value = 0; off.connect(g); off.start(t); off.stop(this.end + 0.1); off.onended = () => { g.disconnect(); pn.disconnect(); send.disconnect(); };
    if (n === 'beacon_charge') this.dip(0.02, 0.7, 4.2); else if (n === 'beacon_lit') { this.dip(0.02, 0.05, 6.2); this.sec = 0; this.bar = 0; this.step = 0; } else if (n === 'boss_die') this.dip(0.05, 0.1, 4);
  }
  /** one of the made sounds; the lords also push everything else aside for a moment */
  private voice(n: string, vol: number, pan: number): boolean {
    n = LIKE[n] ?? n;
    const V = this.made!, i = n.indexOf('_'), id = n.slice(0, i), what = n.slice(i + 1); if (!V.has(n)) return false; if (!V.play(n, vol, pan)) return false; if (!MOVES[id]) return true;
    const t = this.now(); this.lord = id; if (vol < 0.4) return true;
    if (what === 'phase') { if (t - this.actAt > 2) { this.actAt = t; this.act = Math.min(3, this.act + 1); this.dip(0.08, 0.06, 1); if (this.mood === 'boss') { this.sec = 1; this.bar = this.step = 0; this.next = t + 1.15; } } }
    else if (what === 'die') this.dip(0.03, 0.25, 4.6);
    else if (what === 'roar') this.press(0.5, t, 0.8, 0.5);
    else if (what.endsWith('_hit')) this.press(0.55, t, 0.1, 0.28);
    else if (MOVES[id].includes(what)) { const d = V.length(n) || 0.95; this.press(0.7, t, d, 0.3, 0.08); if (id === 'dark') this.press(0.02, t + d - 0.24, 0.22, 0.12, 0.035, true); } // make room for the warning; before the Dark strikes the world holds its breath
    return true;
  }
  /** everything but the lord himself goes quiet, then comes back */
  private press(to: number, at: number, hold: number, back: number, speed = 0.012, keep = false) { const p = this.hush.gain; p.cancelScheduledValues(keep ? at : this.now()); p.setTargetAtTime(to, at, speed); p.setTargetAtTime(1, at + hold, back); }
  /** pull the music down and let it come back after `hold` seconds */
  private dip(to: number, speed: number, hold: number) { const p = this.duck.gain, t = this.now(); p.cancelScheduledValues(t); p.setTargetAtTime(to, t, speed); p.setTargetAtTime(1, t + hold, 1.4); }

  static readonly names = () => Object.keys(FX) as Sfx[];

  /* ---------- instruments ---------- */
  private play(i: Inst, midi: number, t: number, len: number, v: number, dest: AudioNode) {
    const f = hz(midi), c = this.ctx!; this.at = t; this.p = 1;
    if (i === 'pluck') { this.T('triangle', f, f, 1.5, v * 0.5, 0, 0.005, dest); this.T('sine', f * 2, f * 2, 0.7, v * 0.16, 0, 0.004, dest); this.T('sine', f * 3, f * 3, 0.16, v * 0.09, 0, 0.002, dest); }
    else if (i === 'box') { this.T('sine', f * 2, f * 2, 2.1, v * 0.3, 0, 0.003, dest); this.T('sine', f, f, 1.4, v * 0.16, 0, 0.004, dest); this.T('sine', f * 8.2, f * 8.2, 0.12, v * 0.06, 0, 0.001, dest); }
    else if (i === 'wood') { this.T('sine', f / 2, f / 2, 0.9, v * 0.55, 0, 0.003, dest); this.T('sine', f * 2, f * 2, 0.22, v * 0.22, 0, 0.002, dest); this.T('triangle', f * 4.9, f * 4.9, 0.05, v * 0.08, 0, 0.001, dest); }
    else if (i === 'thumb') { this.T('sine', f, f, 0.95, v * 0.5, 0, 0.003, dest); this.T('sine', f * 2.76, f * 2.76, 0.16, v * 0.16, 0, 0.001, dest); this.T('triangle', f * 5.4, f * 5.4, 0.05, v * 0.08, 0, 0.001, dest); }
    else if (i === 'chime') { this.T('sine', f * 2, f * 2, 2.4, v * 0.24, 0, 0.002, dest); if (f < 1500) this.T('sine', f * 5.52, f * 5.52, 0.9, v * 0.07, 0, 0.002, dest); this.T('sine', f, f, 1.6, v * 0.14, 0, 0.02, dest); }
    else if (i === 'drop') { this.T('sine', f * 0.82, f, 0.75, v * 0.5, 0, 0.004, dest); this.T('sine', f * 2.02, f * 2, 0.3, v * 0.12, 0.01, 0.004, dest); }
    else if (i === 'glass') { const s = this.T('sine', f * 2, f * 2, 2.6, v * 0.26, 0, 0.12, dest), q = this.T('sine', f * 2.012, f * 2.012, 2.6, v * 0.2, 0, 0.16, dest); s.detune.value = -9; q.detune.value = 7; }
    else {
      const k = c.createBiquadFilter(); k.type = 'lowpass'; k.connect(dest); const n = i === 'oud' ? 0.9 : i === 'stacc' ? 0.16 : Math.max(0.35, len); setTimeout(() => k.disconnect(), this.clock === null ? (t - this.now() + n + 1) * 1000 : 1e6);
      if (i === 'oud') { k.frequency.setValueAtTime(3400, t); k.frequency.exponentialRampToValueAtTime(500, t + 0.35); k.Q.value = 2; this.T('sawtooth', f * 0.5 * 1.012, f * 0.5, 0.9, v * 0.3, 0, 0.003, k); this.T('triangle', f, f, 0.7, v * 0.22, 0, 0.003, k); }
      else if (i === 'stacc') { k.frequency.value = 1900; this.T('sawtooth', f, f, n, v * 0.2, 0, 0.008, k); this.T('sawtooth', f * 1.006, f * 1.006, n, v * 0.2, 0, 0.008, k); }
      else if (i === 'flute') {
        k.frequency.value = 2400; for (const [w, m, q] of [['triangle', 1, 0.34], ['sine', 2, 0.07]] as const) {
          const s = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), dp = c.createGain(); s.type = w; s.frequency.value = f * m; lfo.frequency.value = 5; dp.gain.setValueAtTime(0, t); dp.gain.linearRampToValueAtTime(9, t + 0.5);
          lfo.connect(dp).connect(s.detune); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * q, t + 0.07); g.gain.setTargetAtTime(v * q * 0.7, t + 0.07, 0.3); g.gain.setTargetAtTime(0, t + n, 0.12); s.connect(g).connect(k); s.start(t); lfo.start(t); s.stop(t + n + 0.7); lfo.stop(t + n + 0.7);
        }
        this.N('bandpass', f * 2, f * 2, 3, 0.14, v * 0.05, 0, 0.02, k);
      } else { k.frequency.setValueAtTime(500, t); k.frequency.linearRampToValueAtTime(2300, t + 0.09); k.frequency.setTargetAtTime(1100, t + 0.09, 0.25); for (const [m, q] of [[0.5, 0.16], [1, 0.2], [1.007, 0.16]]) { const g = c.createGain(), s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * q, t + 0.04); g.gain.setTargetAtTime(0, t + n * 0.9, 0.09); s.connect(g).connect(k); s.start(t); s.stop(t + n + 0.6); } }
    }
  }
  /** soft chord: two slightly detuned waves per note behind one slowly opening filter */
  private pad(ms: number[], t: number, d: number, v: number, bright: number, dest: AudioNode, a = 0.9) {
    const c = this.ctx!, k = c.createBiquadFilter(), g = c.createGain(); k.type = 'lowpass'; k.Q.value = 0.4; k.frequency.setValueAtTime(bright * 0.5, t); k.frequency.linearRampToValueAtTime(bright, t + d * 0.5); k.frequency.linearRampToValueAtTime(bright * 0.5, t + d + 0.8);
    a = Math.min(a, d * 0.45); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + d - 0.1); g.gain.linearRampToValueAtTime(0, t + d + 1); k.connect(g).connect(dest);
    let left = ms.length * 2; for (const m of ms) for (const s of [-6, 6]) { const q = c.createOscillator(); q.type = s < 0 ? 'sawtooth' : 'triangle'; q.frequency.value = hz(m); q.detune.value = s + rnd(-2, 2); q.connect(k); q.start(t); q.stop(t + d + 1.05); q.onended = () => { q.disconnect(); if (!--left) { k.disconnect(); g.disconnect(); } }; }
  }
  private drum(k: 'taiko' | 'low' | 'hat' | 'snare', t: number, v: number, dest: AudioNode) {
    this.at = t; this.p = rnd(0.98, 1.02);
    if (k === 'hat') this.N('highpass', 7000, 7000, 0.7, 0.05, v * 0.12, 0, 0.001, dest);
    else if (k === 'snare') { this.N('bandpass', 1700, 1200, 0.7, 0.16, v * 0.3, 0, 0.001, dest); this.T('triangle', 210, 150, 0.1, v * 0.2, 0, 0.001, dest); }
    else { const f = k === 'low' ? 95 : 140; this.T('sine', f, f * 0.42, 0.36, v * 0.6, 0, 0.002, dest); this.N('lowpass', 900, 200, 0.7, 0.07, v * 0.3, 0, 0.001, dest); }
  }

  /* ---------- music ---------- */
  update(dt: number, s: State) {
    const c = this.ctx; if (!c || (this.clock === null && c.state !== 'running')) return;
    const t = this.now(), soft = (p: AudioParam, v: number, k: number) => { p.setTargetAtTime(v, t, k); };
    // rain and wind
    const ug = s.underground, wild = s.title ? 0 : (1 - ug) * (0.018 + (s.biome === 'snow' ? 0.05 : s.biome === 'desert' ? 0.035 : 0) + s.dark * 0.045 + s.rain * 0.03);
    if ((this.bedT -= dt) < 0) { this.bedT = 0.1; soft(this.rainG.gain, s.rain * (ug > 0.5 ? 0.05 : 0.16), 0.4); soft(this.rainF.frequency, ug > 0.5 ? 500 : 5200, 0.3);
    const a = s.title || s.dream ? 0 : (s.gale ?? 0) * (1 - ug), W = s.weather, bz = W === 'blizzard' ? a : 0, sd = W === 'sandstorm' ? a : 0, wd = W === 'wind' ? a : 0, hush = W === 'fog' || W === 'snowfall' ? 1 - a * 0.65 : 1, gust = 0.6 + 0.4 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1);
    soft(this.howlG.gain, (bz * 0.5 + wd * 0.1 + (W === 'storm' ? a * 0.12 : 0)) * gust, 0.5); soft(this.howlF.frequency, (bz ? 640 : 480) * (1 + 0.32 * Math.sin(t * 0.43) + 0.16 * Math.sin(t * 1.07)), 0.35);
    soft(this.hissG.gain, (sd * 0.05 + bz * 0.02 + (W === 'ashfall' ? a * 0.006 : 0) + (W === 'snowfall' ? a * 0.003 : 0)) * (0.7 + 0.5 * gust), 0.4); soft(this.hissF.frequency, sd ? 2600 + 900 * Math.sin(t * 0.7) : 4200, 0.4);
    const wild2 = (wild + bz * 0.12 + sd * 0.1 + wd * 0.075 + (W === 'ashfall' ? a * 0.03 : 0)) * hush; soft(this.windG.gain, wild2 * (1.1 + Math.sin(t * 0.37) * 0.5 + Math.sin(t * 0.83) * 0.35) * 2.2, 0.5); soft(this.windF.frequency, (s.dark > 0.5 ? 260 : 430) * (1 + 0.45 * Math.sin(t * 0.29) + 0.2 * Math.sin(t * 0.71)), 0.5); soft(this.combat.gain, this.cd < 0.08 ? 0 : this.cd, 0.2); }
    this.season = s.season ?? 'spring'; this.outside = s.dream ? 0 : 1 - ug;
    if (s.night > 0.6 && s.dark < 0.4 && ug < 0.5 && s.rain < 0.3 && !s.title && !s.dream && this.season !== 'winter' && (s.weather === undefined || !LOUDSKY.has(s.weather)) && CRICKETS.has(s.biome) && (this.cricket -= dt * (this.season === 'summer' ? 2.4 : 1)) < 0) this.crickets(t);
    if (!s.title && !s.dream && ug < 0.5) this.outdoors(dt, s, t);

    // a fight begins: have the roars ready. A while after it ends: give the memory back
    if (s.boss !== this.inFight) { this.inFight = s.boss; if (s.boss) { this.act = 1; this.lord = ''; this.made!.brace(); } else this.after = 14; } if (!s.boss && this.after > 0 && (this.after -= dt) <= 0) this.made!.forget();
    const ph = (s as { phase?: number }).phase; if (ph && s.boss) this.act = Math.min(3, Math.max(1, ph));
    // which track fits; switches wait a moment so walking along a border does not flip back and forth
    this.isDark = s.dark > (this.isDark ? 0.4 : 0.55); this.isNight = s.night > (this.isNight ? 0.4 : 0.6);
    const m: Mood = s.title ? 'title' : s.boss ? 'boss' : s.dream ? 'dream' : s.siege ? 'siege' : ug > 0.5 ? 'cave' : this.isDark ? 'dark' : this.isNight ? 'night' : s.biome;
    if (m !== this.wish) { this.wish = m; this.wishT = 0; } this.wishT += dt;
    if (m !== this.mood && (this.wishT > (m === 'boss' || m === 'title' || m === 'dream' || !this.mood ? 0 : m === s.biome && this.mood !== 'dark' ? 3 : 1.2) || this.mood === 'title')) this.change(m, t);
    this.cd += ((s.boss || s.title ? 0 : s.danger) - this.cd) * Math.min(1, dt * (s.danger > this.cd ? 1.4 : 0.35));
    if (!this.mood || this.vm <= 0) { this.next = t + 0.2; return; }
    if (this.next < t - 0.1) this.next = t + 0.08; // came back from a hidden tab
    for (let i = 0; i < 16 && this.next < t + 0.45; i++) this.tick();
  }
  /** true when the named small sound is due; then it waits lo..hi seconds */
  private due(k: string, dt: number, lo: number, hi: number, rate = 1) { const v = (this.when.get(k) ?? rnd(0, hi)) - dt * rate; if (v > 0) { this.when.set(k, v); return false; } this.when.set(k, rnd(lo, hi)); return true; }
  /** play something somewhere around the hero, with a little hall */
  private around(t: number, secs: number, hall: number, f: () => void) {
    const c = this.ctx!, g = c.createStereoPanner(), w = c.createGain(); g.pan.value = rnd(-0.85, 0.85); w.gain.value = hall; g.connect(this.fx); g.connect(w).connect(this.wet); const o = this.o; this.o = g; this.at = t + 0.02; this.p = 1; f(); this.o = o; if (this.clock === null) setTimeout(() => { g.disconnect(); w.disconnect(); }, secs * 1000 + 400);
  }
  /** what the weather, the season and the land say by themselves */
  private outdoors(dt: number, s: State, t: number) {
    const W = s.weather, a = s.gale ?? 0, b = s.biome, day = s.night < 0.4, quiet = s.rain < 0.3 && s.dark < 0.4 && !(W && LOUDSKY.has(W) && a > 0.3);
    if (W === 'hail' && a > 0.1) for (let k = 0; k < 2; k++) if (this.due('hail' + k, dt, 0.03, 0.22, a)) this.around(t, 0.2, 0.1, () => { const f = rnd(1700, 5200); this.N('bandpass', f, f * 0.7, 3, 0.03, rnd(0.2, 0.6), rnd(0, 0.05), 0.001); this.T('sine', f * 0.5, f * 0.4, 0.03, 0.06); });
    if (W === 'storm' && a > 0.4 && this.due('far', dt, 9, 22)) this.around(t, 5, 0.6, () => { this.N('lowpass', 210, 70, 0.8, 3.6, rnd(0.3, 0.55), 0, 0.7); this.N('lowpass', 150, 60, 0.8, 2, 0.35, 1.1, 0.5); });
    if (W === 'fog' && a > 0.5 && this.due('horn', dt, 16, 34)) this.around(t, 5, 1, () => { this.T('sine', 110, 109, 3.4, 0.06, 0, 1); this.T('triangle', 165, 164, 3, 0.018, 0.1, 1.1); }); // somebody, somewhere, is also lost
    if ((W === 'aurora' || W === 'starshower') && a > 0.3 && s.night > 0.4 && this.due('sky', dt, 1.6, 4.5)) this.around(t, 4, 1, () => { const m = 86 + pick([0, 2, 4, 7, 9, 12]), v = 0.018; this.T('sine', hz(m), hz(m), 3, v, 0, 0.5); this.T('sine', hz(m + 7) * 1.003, hz(m + 7), 2.6, v * 0.6, 0.35, 0.6); });
    if ((W === 'ashfall' && a > 0.3) || b === 'ash') if (this.due('ember', dt, 0.8, 3.5)) this.around(t, 1, 0.3, () => this.crackle(4, 0.35, 1900, 0.08));
    if (W === 'spores' && a > 0.3 && this.due('spore', dt, 1.5, 4)) this.around(t, 1, 0.8, () => { const f = rnd(420, 760); this.T('sine', f, f * 1.5, 0.12, 0.05, 0, 0.03); });
    if (!quiet) return;
    if (day && b !== 'snow' && b !== 'crystal' && b !== 'ash' && ((this.season === 'summer' && b !== 'forest') || b === 'savanna' || b === 'jungle' || W === 'heat') && this.due('cicada', dt, 4, 13, W === 'heat' ? 2 : 1)) this.around(t, 3, 0.2, () => { const f = rnd(4300, 5600), n = 18 + Math.floor(Math.random() * 14); for (let i = 0; i < n; i++) this.N('bandpass', f, f, 9, 0.05, 0.055 * Math.sin((i + 0.5) / n * Math.PI), i * 0.062, 0.02); });
    if (b === 'jungle' && this.due('parrot', dt, 4, 12)) this.around(t, 2, 0.9, () => { const f = rnd(900, 1500), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { this.T('sine', f, f * 1.7, 0.16, 0.06, i * 0.26, 0.03); this.T('triangle', f * 1.7, f * 1.1, 0.12, 0.03, i * 0.26 + 0.13, 0.02); } });
    if (b === 'marsh' && this.season !== 'winter' && this.due('frog', dt, 1.2, 6, day ? 0.4 : 1.4)) this.around(t, 1.5, 0.5, () => { const f = rnd(150, 260), n = 2 + Math.floor(Math.random() * 3); for (let j = 0; j < n; j++) for (let i = 0; i < 5; i++) this.T('triangle', f * (1 + j * 0.03), f * 0.86, 0.035, 0.075, j * 0.34 + i * 0.034, 0.006); });
    if (b === 'crystal' && this.due('ting', dt, 2, 7)) this.around(t, 2, 1, () => { const m = pick([91, 93, 98, 100, 103]); this.bell(hz(m), 1.4, 0.022); if (Math.random() < 0.4) this.bell(hz(m + 5), 1.2, 0.015, 0.16); });
    if (b === 'glowwood' && this.due('hum', dt, 3, 8)) this.around(t, 3, 1, () => { const m = pick([57, 62, 64, 69]); this.T('sine', hz(m), hz(m), 2.2, 0.035, 0, 0.8); this.T('sine', hz(m) * 1.006, hz(m), 2.2, 0.03, 0, 0.9); });
  }
  private crickets(t: number) { // a few short trills, then quiet
    const p = this.chirps++ % 3 ? 0.4 : rnd(1.5, 5), f = rnd(3900, 4500), g = this.ctx!.createStereoPanner(); g.pan.value = rnd(-0.8, 0.8); g.connect(this.fx); this.cricket = p + 0.3; this.p = 1; this.at = t;
    for (let i = 0; i < 4; i++) this.T('sine', f, f * 0.98, 0.04, 0.022, i * 0.055, 0.01, g); if (this.clock === null) setTimeout(() => g.disconnect(), 1500);
  }
  private change(m: Mood, t: number) {
    const old = this.bus, c = this.ctx!; if (old) { const f = m === 'boss' ? 0.35 : 1.3; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, f); if (this.clock === null) setTimeout(() => old.disconnect(), 12000); }
    this.bus = c.createGain(); this.bus.gain.setValueAtTime(0.0001, t); this.bus.gain.setTargetAtTime(1, t, m === 'boss' ? 0.1 : 1); this.bus.connect(this.duck);
    this.mood = m; this.step = this.bar = this.sec = 0; this.next = t + (m === 'boss' ? 0.15 : 0.5);
  }

  /** the battle music of this lord in this phase */
  private score(): Track { const k = this.lord + this.act; let t = this.scores.get(k); if (!t) { const b = TRACKS.boss, l = LORDLY[this.lord] ?? b; this.scores.set(k, t = { ...b, scale: l.scale, root: l.root + HIGHER[this.act - 1], bpm: b.bpm + FASTER[this.act - 1], bright: b.bright + this.act * 250 - 250 }); } return t; }
  /** one sixteenth note of everything */
  private tick() {
    const tr = this.mood === 'boss' ? this.score() : TRACKS[this.mood!], bus = this.bus!, cd = this.mood === 'boss' ? 0 : this.cd, t = this.next, bpm = tr.bpm + (124 - tr.bpm) * Math.min(1, cd * 1.2) * (tr.bpm < 124 ? 1 : 0), sd = 15 / bpm, year = this.outside > 0.5 && this.mood !== 'boss' && this.mood !== 'siege' && this.mood !== 'dark' && this.mood !== 'cave' ? this.season : null, kind = tr.plan[this.sec % tr.plan.length], st = this.step, bar = this.bar;
    const sc = cd > 0.4 && tr.scale !== PHR ? AEO : tr.scale, ch = CHORDS[kind][bar], calm = 1 - Math.min(0.85, cd * 1.3), low = tr.root > 70 ? tr.root - 24 : tr.root - 12, barLen = sd * 16;
    if (!st && !bar) this.notes = kind === 'A' ? A : kind === 'B' ? BB : kind === 'frag' ? FRAG : kind === 'walk' ? this.improvise(CHORDS.walk, tr) : kind === 'theme' ? A : [[], [], [], []];
    if (!st) { // chord and bass
      const v = 0.055 * tr.pad * (0.55 + calm * 0.45), ms = [0, 2, 4].map(k => 55 + mod(tr.root + deg(sc, ch + k) - 55, 12)); if (this.mood !== 'dark' && this.mood !== 'boss' && Math.random() < 0.5) ms.push(55 + mod(tr.root + deg(sc, ch + 1) - 55, 12) + 12);
      this.pad(ms, t, barLen, v, tr.bright * (year ? YEARLIGHT[year] : 1), bus);
      this.at = t; this.p = 1; const b = hz(low - 12 + mod(deg(sc, ch) + 5, 12) - 5 + (tr.root > 70 ? 0 : 0)); if (tr.bass && this.mood !== 'boss') { this.T('sine', b, b, barLen * 0.95, 0.15 * tr.bass, 0, 0.05, bus); this.T('triangle', b * 2, b * 2, barLen * 0.6, 0.045 * tr.bass, 0, 0.05, bus); }
      if (this.mood === 'dark' && bar % 2 === 1) this.N('bandpass', 180, 520, 4, barLen * 0.9, 0.09, 0, barLen * 0.75, bus); // something breathes in, far away
    }
    for (const [s0, d, len] of this.notes[bar]) if (s0 === st) {
      const hum = this.mood === 'boss' ? 0 : rnd(0, 0.018), lone = this.mood === 'dark', m = tr.root + deg(sc, d) - (lone && Math.random() < 0.25 ? 1 : 0), v = 0.17 * tr.vel * calm * rnd(0.85, 1.05);
      this.play(tr.lead, m, t + hum, len * sd, this.mood === 'boss' ? 0.3 : v, bus);
      if (tr.lead !== 'flute' && tr.lead !== 'brass') this.play(tr.lead, m, t + hum, len * sd, v * (this.mood === 'cave' || lone ? 0.8 : 0.35), this.echo);
      if (kind === 'A' && this.sec > 2 && s0 % 8 === 0 && calm > 0.7) this.play(this.mood === 'title' ? 'box' : tr.lead, tr.root + deg(sc, d - 2) - 12, t + 0.02, len * sd, v * 0.45, bus);
    }
    if (year && calm > 0.5) this.colour(year, t, st, bar, sd, ch, sc, tr, bus);
    if (tr.beat && kind !== 'rest' && calm > 0.4) { const q = tr.beat[st]; if (q === 'd') this.drum('low', t, 0.13, bus); else if (q !== '.') { this.at = t; this.p = 1; if (q === 'w') { this.T('sine', 760, 700, 0.06, 0.035, 0, 0.002, bus); this.T('sine', 1890, 1890, 0.03, 0.012, 0, 0.001, bus); } else this.N('highpass', 5200, 5200, 0.6, 0.07, 0.013, 0, 0.02, bus); } }
    if (tr.arp && tr.arp !== 'stacc' && st % 2 === 0 && calm > 0.5) { const k = [0, 2, 4, 7, 9, 7, 4, 2][st / 2]; this.play(tr.arp, tr.root - 12 + deg(sc, ch + k), t + rnd(0, 0.01), sd * 2, 0.075 * (st % 8 ? 0.8 : 1.1), bus); }
    if (this.mood === 'title' && kind !== 'rest' && st % 8 === 4 && Math.random() < 0.5) this.play('box', tr.root + 12 + deg(sc, ch + pick([0, 2, 4])), t, 1, 0.05, this.echo);
    if (this.mood === 'boss') this.bossStep(t, st, bar, sd, ch, sc, tr.root, bus);
    else if (cd > 0.08) this.fight(t, st, cd, ch, low);
    this.next += sd; if (++this.step > 15) { this.step = 0; if (++this.bar > 3) { this.bar = 0; this.sec++; } }
  }
  /** a few notes that belong to the time of year, laid over whatever the land plays */
  private colour(y: SeasonId, t: number, st: number, bar: number, sd: number, ch: number, sc: number[], tr: Track, bus: AudioNode) {
    const hi = (d: number, v: number, i: Inst, o = 12, dest: AudioNode = bus) => this.play(i, tr.root + o + deg(sc, ch + d), t + rnd(0, 0.012), sd * 2, v, dest);
    if (y === 'winter') { if (st % 4 === 0 && (bar & 1 || st % 8 === 0)) hi([0, 4, 2, 4][st / 4], 0.045, 'box'); if (st % 4 === 0 || st % 8 === 6) { this.at = t; this.p = 1; this.N('bandpass', 7600, 7600, 5, 0.09, st % 8 ? 0.02 : 0.035, 0, 0.002, bus); this.T('sine', 4180, 4180, 0.12, 0.005, 0, 0.002, bus); } } // small bells on somebody's sleigh
    else if (y === 'starveil') { if (st % 2 === 0) hi([0, 2, 4, 7, 9, 11, 9, 7][st / 2] - 7, 0.05, 'chime', 12); if (st === 12 && Math.random() < 0.4) hi(4, 0.05, 'box', 24, this.echo); }
    else if (y === 'spring') { if ((st === 6 || st === 14) && Math.random() < 0.35) { hi(2, 0.035, 'pluck'); this.play('pluck', tr.root + 12 + deg(sc, ch + 4), t + sd, sd * 2, 0.03, this.echo); } }
    else if (y === 'summer') { if (st % 8 === 4 && Math.random() < 0.5) hi(pick([0, 2, 4]), 0.035, 'thumb', 0); }
    else if (st === 8 && bar & 1) { hi(0, 0.05, 'wood', -12); hi(-3, 0.035, 'flute', 0, this.echo); }
  }
  private bossStep(t: number, st: number, bar: number, sd: number, ch: number, sc: number[], root: number, bus: AudioNode) {
    const hot = this.sec % 5, b = root - 36 + deg(sc, ch); this.at = t;
    if ('x.xxx.xxx.xxx.xx'[st] === 'x') { this.p = 1; this.play('stacc', b + 12, t, sd, 0.42 * (st % 4 ? 0.75 : 1), bus); this.T('triangle', hz(b), hz(b), 0.18, 0.22, 0, 0.004, bus); }
    if ('x..x..x.x..x.xx.'[st] === 'x') this.drum(st % 8 ? 'taiko' : 'low', t, st % 8 ? 0.42 : 0.7, bus);
    if (st % 8 === 4) this.drum('snare', t, 0.5, bus); if (st % 2 === 0) this.drum('hat', t, st % 4 ? 0.7 : 0.4, bus);
    if (hot && st % 2 === 0) this.play('stacc', root - 12 + deg(sc, ch + [0, 2, 4, 7, 4, 2, 4, 2][st / 2]), t, sd, 0.2, bus);
    if (bar === 3 && st >= 8) this.drum(st < 12 ? 'taiko' : 'low', t, 0.25 + (st - 8) * 0.05, bus); // fill
    if (!st && !bar) this.N('highpass', 4500, 2500, 0.5, 1.6, 0.12, 0, 0.003, bus);
    if (this.act < 2) return; // second phase: voices behind it, a second drummer, and the lord's own instrument
    const L = this.lord, len = sd * 16; if (!st) this.pad([b + 24, b + 31, b + 36], t, len, 0.014 + this.act * 0.004, 900 + this.act * 400, bus);
    if ('..xx..x...xx..xx'[st] === 'x') this.drum('taiko', t, 0.12 + this.act * 0.05, bus);
    this.at = t; this.p = 1;
    if (L === 'warden') { if (!st && !(bar & 1)) { const f = hz(b + 12); for (const [q, v, d] of [[1, 0.16, 2.6], [2, 0.13, 2.2], [2.4, 0.1, 1.8], [3, 0.06, 1.4], [4.03, 0.07, 1], [5.4, 0.04, 0.6]]) this.T('sine', f * q, f * q, d, v, 0, 0.003, bus); } }
    else if (L === 'widow') { if (st % 4 === 2) this.play('glass', root + deg(sc, ch + [0, 4, 2, 5][st >> 2]), t, sd * 3, 0.12, this.echo); }
    else if (L === 'dragon') { if (st === 0 || st === 6 || st === 10) for (const k of [12, 19]) this.play('brass', b + k, t, sd * 2, 0.17, bus); }
    else if (L === 'dark' && !st) { this.N('bandpass', 260, 1500, 2.5, len, 0.16, 0, len * 0.92, bus); this.T('sine', hz(b + 1), hz(b), len, 0.16, 0, len * 0.5, bus); }
    if (this.act < 3) return; // third: strings that will not sit still, a roll into every turn, a rising wind
    this.play('stacc', root + deg(sc, ch + (st & 1 ? 4 : bar === 3 ? 8 : 7)), t, sd, st % 4 ? 0.075 : 0.12, bus);
    if (bar === 3) this.drum(st & 1 ? 'taiko' : 'low', t, 0.12 + st * 0.018, bus); if (!st && bar === 2) { this.at = t; this.N('bandpass', 380, 4200, 1.4, len * 2, 0.2, 0, len * 1.9, bus); }
    if (!st && !(bar & 1)) { this.at = t; this.N('highpass', 3800, 2200, 0.5, 1.2, 0.08, 0, 0.003, bus); }
  }
  /** pulse and drums laid over whatever plays, stronger with danger */
  private fight(t: number, st: number, cd: number, ch: number, low: number) {
    const r = low - 12 + deg(AEO, 0) + (ch === 5 ? -4 : ch === 6 ? -2 : 0), o = this.combat;
    if ('x..x..x...x.x...'[st] === 'x') this.drum(st ? 'taiko' : 'low', t, st ? 0.3 : 0.5, o);
    if (st % 2 === 0) { this.at = t; this.p = 1; const f = hz(r + (st === 6 || st === 14 ? 12 : 0)); this.T('triangle', f * 2, f * 2, 0.2, 0.15, 0, 0.006, o); if (cd > 0.3) this.drum('hat', t, 0.5, o); }
    if (cd > 0.45 && (st === 3 || st === 6 || st === 11)) for (const k of [0, 3, 7]) this.play('stacc', r + 36 + k, t, 0.1, 0.13, o);
    if (cd > 0.65 && st % 8 === 4) this.drum('snare', t, 0.35, o);
  }
  /** four bars that lean on chord notes and mostly move by step, ending at rest */
  private improvise(ch: number[], tr: Track): Note[][] {
    let d = this.walkAt; const cell = pick(CELLS), out = ch.map((c, b) => {
      const cs = b === 2 ? cell : b === 3 ? [0, 6] : b ? pick(CELLS) : cell;
      return cs.map((s, i): Note => { if (i === 0) { let best = c, bd = 99; for (const k of [-7, -5, -3, 0, 2, 4]) { const e = Math.abs(c + k - d) + Math.random() * 1.5; if (c + k > -5 && c + k < 6 && e < bd) { bd = e; best = c + k; } } d = best; } else d += pick([-1, 1, 1, -1, 2, -2]); d = Math.max(-4, Math.min(6, d)); return [s, d, (cs[i + 1] ?? 16) - s]; });
    });
    this.walkAt = d; if (tr.scale === PHD) for (const b of out) if (b[0] && Math.random() < 0.5) b.push([b[0][0] + 1, b[0][1] + 1, 1], [b[0][0] + 2, b[0][1], 2]); // ornament
    return out;
  }
}

/* ---------- the effects themselves ---------- */
type S = { T(type: Wave, f: number, to: number, d: number, v: number, at?: number, a?: number): OscillatorNode; N(type: BiquadFilterType, f: number, to: number, q: number, d: number, v: number, at?: number, a?: number): void; bell(f: number, d: number, v: number, at?: number): void; crackle(n: number, over: number, f: number, v: number): void; pad(ms: number[], t: number, d: number, v: number, bright: number, dest: AudioNode, a?: number): void; o: AudioNode; at: number; end: number };
const run = (s: S, ms: number[], gap: number, d: number, v: number, at = 0) => ms.forEach((m, i) => s.bell(hz(m), d, v, at + i * gap));
const swell = (s: S, ms: number[], at: number, d: number, v: number, bright: number, a: number) => { s.pad(ms, s.at + at, d, v, bright, s.o, a); s.end = Math.max(s.end, s.at + at + d + 1.1); };

const FX: Record<Sfx, (this: any) => void> = {
  star() { run(this, [81, 86, 90, 93], 0.06, 0.9, 0.13); this.T('sine', hz(105), hz(105), 0.7, 0.03, 0.2); },
  power() { this.N('bandpass', 500, 5200, 0.9, 0.5, 0.4, 0, 0.12); this.T('sine', 110, 440, 0.4, 0.35); run(this, [74, 81, 86, 93], 0.035, 1.1, 0.11, 0.12); this.T('sine', 90, 34, 0.7, 0.5, 0.18); },
  meteor() { this.N('bandpass', 3800, 300, 0.7, 1.1, 0.3, 0, 0.5); this.T('sine', 110, 28, 1.2, 0.8, 0.95); this.N('lowpass', 2600, 160, 0.7, 1.1, 0.6, 0.95); run(this, [86, 90, 93, 98], 0.08, 1.3, 0.08, 1.2); },
  cast() { this.N('bandpass', 900, 3200, 1.6, 0.22, 0.35, 0, 0.09); this.crackle(5, 0.25, 3200, 0.16); },
  bite() { this.T('sine', 520, 980, 0.09, 0.4); this.T('sine', 520, 980, 0.09, 0.4, 0.12); this.N('lowpass', 2200, 500, 0.7, 0.16, 0.3); },
  reel() { for (let i = 0; i < 4; i++) this.N('bandpass', 3000 + i * 160, 2600, 4, 0.025, 0.4, i * 0.045); },
  gallop() { this.T('sine', 150, 75, 0.07, 0.4); this.N('bandpass', 900, 500, 1.2, 0.05, 0.3); this.T('sine', 130, 68, 0.06, 0.3, 0.085); },
  whistle() { this.T('sine', 1180, 1760, 0.2, 0.2, 0, 0.03); this.T('sine', 1760, 1400, 0.3, 0.2, 0.24, 0.03); this.N('bandpass', 1700, 1700, 6, 0.5, 0.05, 0, 0.05); },
  horn() { for (const [m, v] of [[38, 0.3], [45, 0.22], [50, 0.14]]) { this.T('sawtooth', hz(m) * 0.97, hz(m), 2.4, v * 0.5, 0, 0.5); this.T('triangle', hz(m), hz(m), 2.6, v, 0, 0.4); } this.N('lowpass', 500, 200, 0.7, 2.2, 0.16, 0, 0.6); },
  swing() { this.N('bandpass', 700, 2600, 1.2, 0.16, 0.4, 0, 0.05); this.T('sine', 420, 180, 0.1, 0.05); },
  heavy() { this.N('bandpass', 380, 1500, 1.1, 0.3, 0.6, 0, 0.13); this.T('triangle', 170, 70, 0.26, 0.18, 0.03, 0.08); },
  hit() { this.N('lowpass', 2600, 400, 0.8, 0.09, 0.55); this.T('square', 230, 85, 0.11, 0.17); this.T('sine', 140, 55, 0.16, 0.4); },
  crit() { this.N('lowpass', 4200, 500, 0.8, 0.13, 0.6); this.T('sine', 170, 42, 0.26, 0.55); this.T('square', 320, 90, 0.13, 0.16); this.bell(1568, 0.4, 0.12, 0.015); this.bell(2349, 0.35, 0.08, 0.05); },
  hurt() { this.T('sawtooth', 300, 95, 0.24, 0.2); this.T('sine', 130, 48, 0.28, 0.5); this.N('lowpass', 1500, 300, 0.7, 0.12, 0.4); },
  die() { [62, 58, 55, 50].forEach((m, i) => { this.T('triangle', hz(m), hz(m) * 0.985, 0.7, 0.24, i * 0.2); this.T('sine', hz(m - 12), hz(m - 12), 0.7, 0.2, i * 0.2); }); this.N('lowpass', 700, 120, 0.7, 1, 0.25, 0.1, 0.05); },
  chop() { this.T('square', 190, 85, 0.07, 0.16); this.T('triangle', 420, 210, 0.05, 0.3); this.N('bandpass', 1500, 700, 1.3, 0.07, 0.55); },
  fell() { this.crackle(9, 0.35, 1300, 0.5); this.N('lowpass', 900, 300, 0.7, 0.7, 0.3, 0.1, 0.4); this.T('sine', 95, 38, 0.4, 0.6, 0.62); this.N('lowpass', 1600, 200, 0.7, 0.4, 0.5, 0.62); },
  mine() { this.T('triangle', 1250, 900, 0.07, 0.24); this.bell(2100, 0.16, 0.08); this.N('bandpass', 2600, 1300, 1.2, 0.06, 0.5); this.T('sine', 180, 90, 0.07, 0.25); },
  break() { this.crackle(6, 0.12, 1700, 0.5); this.N('lowpass', 2400, 300, 0.7, 0.2, 0.5); this.T('sine', 160, 60, 0.15, 0.4); },
  place() { this.T('sine', 220, 120, 0.09, 0.5); this.T('triangle', 520, 300, 0.05, 0.2); this.N('lowpass', 1500, 500, 0.7, 0.05, 0.3); },
  pickup() { this.T('triangle', 620, 940, 0.08, 0.24); this.T('sine', 1240, 1500, 0.12, 0.14, 0.05); },
  eat() { for (let i = 0; i < 3; i++) { this.N('bandpass', rnd(900, 1500), 500, 1.6, 0.07, 0.5, i * 0.13); this.T('sine', 260, 170, 0.05, 0.16, i * 0.13); } },
  jump() { this.T('sine', 250, 470, 0.13, 0.24); this.N('bandpass', 700, 1500, 1, 0.09, 0.14); },
  land() { this.T('sine', 130, 60, 0.1, 0.45); this.N('lowpass', 900, 300, 0.7, 0.09, 0.4); },
  dash() { this.N('bandpass', 500, 3400, 0.9, 0.24, 0.5, 0, 0.05); this.T('sine', 300, 720, 0.18, 0.1); },
  splash() { this.N('lowpass', 3200, 500, 0.6, 0.42, 0.55, 0, 0.012); this.N('highpass', 3000, 5000, 0.7, 0.3, 0.12, 0.06, 0.05); for (let i = 0; i < 4; i++) { const f = rnd(420, 900); this.T('sine', f, f * 1.7, 0.06, 0.13, 0.08 + i * rnd(0.04, 0.08)); } },
  step_grass() { this.N('bandpass', 1900, 1100, 0.9, 0.09, 0.3, 0, 0.02); this.N('highpass', 4000, 4000, 0.7, 0.05, 0.05, 0.02, 0.015); },
  step_stone() { this.N('bandpass', 1500, 900, 1.6, 0.045, 0.42); this.T('sine', 210, 120, 0.05, 0.2); },
  step_sand() { this.N('bandpass', 2700, 1500, 0.7, 0.14, 0.24, 0, 0.045); },
  step_snow() { for (let i = 0; i < 4; i++) this.N('bandpass', rnd(1200, 2000), 900, 2, 0.045, 0.34, i * 0.022, 0.008); this.N('lowpass', 500, 300, 0.7, 0.1, 0.2); },
  step_wood() { this.T('triangle', 190, 120, 0.07, 0.4); this.T('sine', 380, 260, 0.04, 0.16); this.N('lowpass', 1100, 500, 0.7, 0.04, 0.25); },
  open() { this.T('triangle', 392, 392, 0.13, 0.2); this.T('triangle', 587, 587, 0.2, 0.2, 0.06); this.N('bandpass', 1500, 2600, 0.8, 0.12, 0.12, 0, 0.04); },
  close() { this.T('triangle', 587, 587, 0.1, 0.18); this.T('triangle', 392, 392, 0.18, 0.2, 0.06); },
  click() { this.T('triangle', 880, 700, 0.045, 0.26); this.N('bandpass', 2600, 2000, 1.5, 0.02, 0.2); },
  craft() { for (let i = 0; i < 3; i++) { this.T('triangle', 900 + i * 60, 700, 0.07, 0.24, i * 0.12); this.N('bandpass', 2200, 1200, 1.2, 0.05, 0.4, i * 0.12); this.T('sine', 180, 90, 0.07, 0.3, i * 0.12); } run(this, [74, 78, 81], 0.06, 0.6, 0.15, 0.38); },
  equip() { this.N('bandpass', 1800, 4200, 2.5, 0.16, 0.34, 0, 0.06); this.bell(1175, 0.35, 0.12, 0.09); this.T('sine', 210, 130, 0.07, 0.25); },
  deny() { this.T('square', 185, 180, 0.09, 0.12); this.T('square', 139, 133, 0.17, 0.12, 0.11); this.T('sine', 139, 133, 0.17, 0.2, 0.11); },
  bow() { this.T('triangle', 240, 420, 0.05, 0.16); this.T('sawtooth', 330, 150, 0.14, 0.14, 0.03); this.N('bandpass', 1500, 3400, 1.2, 0.15, 0.4, 0.03, 0.01); },
  arrow() { this.T('sine', 260, 110, 0.09, 0.45); this.N('bandpass', 2300, 1000, 1.4, 0.05, 0.5); this.T('triangle', 150, 138, 0.22, 0.16, 0.02); },
  fire() { this.N('lowpass', 700, 2200, 0.8, 0.5, 0.55, 0, 0.08); this.T('sawtooth', 90, 55, 0.4, 0.12, 0, 0.05); this.crackle(6, 0.45, 2400, 0.3); },
  ice() { [2093, 2637, 3136, 3951].forEach((f, i) => this.bell(f * rnd(0.98, 1.02), 0.45, 0.09, i * 0.035)); this.N('highpass', 5200, 3000, 0.8, 0.22, 0.26); this.N('bandpass', 1200, 500, 1, 0.1, 0.3); },
  zap() { for (let i = 0; i < 5; i++) this.T('sawtooth', rnd(900, 2200), rnd(120, 400), 0.05, 0.13, i * 0.038); this.N('highpass', 3500, 1800, 0.7, 0.22, 0.35); this.T('sine', 120, 50, 0.16, 0.35); },
  soul() { this.T('sine', 330, 660, 0.7, 0.2, 0, 0.2); this.T('sine', 334, 990, 0.8, 0.13, 0.05, 0.25); this.T('triangle', 165, 247, 0.6, 0.12, 0, 0.2); this.N('bandpass', 900, 2400, 5, 0.7, 0.25, 0, 0.35); },
  chest() { this.T('sawtooth', 130, 190, 0.26, 0.06, 0, 0.08); this.N('bandpass', 800, 1300, 4, 0.26, 0.3, 0, 0.1); this.T('sine', 120, 70, 0.1, 0.4, 0.27); run(this, [69, 74, 76, 78, 81, 86], 0.075, 0.9, 0.15, 0.34); },
  talk() { const f = pick([330, 370, 392, 440]); this.T('triangle', f, f * rnd(0.9, 1.15), 0.06, 0.22); this.T('sine', f * 2, f * 2, 0.04, 0.07); },
  lumi() { const [a, b] = pick([[81, 86], [86, 88], [88, 90], [81, 90]]); this.bell(hz(a), 0.35, 0.16); this.bell(hz(b), 0.6, 0.17, 0.09); this.T('sine', hz(b + 12), hz(b + 12), 0.4, 0.04, 0.16); },
  // 2.3 s: rises an octave and a half, trembles, and stops dead just before the light
  beacon_charge() {
    const d = 2.3; [38, 45, 50, 57].forEach((m, i) => { this.T('sawtooth', hz(m), hz(m + 12), d, 0.07, 0, d * 0.88); this.T('triangle', hz(m) * 1.005, hz(m + 12) * 1.005, d, 0.09, i * 0.01, d * 0.88); });
    this.N('bandpass', 260, 5200, 1.4, d, 0.42, 0, d * 0.89); this.T('sine', 40, 82, d, 0.4, 0, d * 0.85);
    let t = 0, i = 0; while (t < d - 0.12) { this.bell(hz([74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98][Math.min(10, Math.floor(t / d * 11))]), 0.3, 0.03 + 0.07 * t / d, t); t += 0.24 - 0.19 * (t / d); i++; }
  },
  // the burst: boom, a glittering run, then D, G and home to D with Lumi's motif on top
  beacon_lit() {
    this.T('sine', 98, 32, 1.5, 0.75); this.N('lowpass', 5200, 240, 0.6, 2.4, 0.5); this.N('highpass', 5000, 8000, 0.5, 3.2, 0.07, 0, 0.02);
    run(this, [62, 66, 69, 74, 78, 81, 86, 90, 93, 98], 0.045, 1.6, 0.07);
    swell(this, [38, 50, 57, 62, 66, 69, 74], 0, 2, 0.075, 2600, 0.35); swell(this, [43, 50, 59, 62, 67, 71, 74], 2, 1.2, 0.07, 2400, 0.3); swell(this, [38, 50, 57, 62, 66, 69, 78], 3.2, 2.6, 0.085, 3200, 0.5);
    for (const [m, at, d] of [[69, 0.5, 1], [74, 0.9, 1], [76, 1.3, 0.9], [78, 1.5, 1.8], [81, 2.2, 1.2], [79, 2.7, 1], [78, 3.2, 2.8]]) { this.bell(hz(m), d + 0.8, 0.17, at); this.bell(hz(m + 12), d + 0.4, 0.07, at + 0.01); }
    this.T('sine', hz(38), hz(38), 2.8, 0.3, 3.2, 0.2); run(this, [86, 90, 93, 98], 0.11, 1.8, 0.05, 3.9);
  },
  levelup() { run(this, [62, 66, 69, 74, 78, 81], 0.075, 0.9, 0.16); swell(this, [50, 62, 66, 69], 0.42, 0.8, 0.075, 2200, 0.08); this.N('highpass', 5000, 9000, 0.6, 0.9, 0.06, 0.4, 0.1); },
  quest() { [[69, 0], [74, 0.17], [76, 0.34], [78, 0.45]].forEach(([m, t], i) => { this.bell(hz(m), i > 2 ? 1.5 : 0.7, 0.19, t); this.T('triangle', hz(m - 12), hz(m - 12), i > 2 ? 1.1 : 0.4, 0.12, t); }); swell(this, [50, 57, 62, 66], 0.45, 0.9, 0.055, 1500, 0.15); },
  boss_roar() { this.T('sawtooth', 78, 44, 1.7, 0.3, 0, 0.25); this.T('sawtooth', 83, 41, 1.7, 0.26, 0, 0.3); this.T('square', 156, 70, 1.4, 0.07, 0.05, 0.3); this.N('bandpass', 380, 900, 2.2, 0.7, 0.7, 0, 0.3); this.N('bandpass', 900, 220, 1.6, 1.3, 0.7, 0.4, 0.15); this.T('sine', 52, 30, 1.8, 0.5, 0, 0.2); },
  boss_slam() { this.T('sine', 120, 28, 0.75, 0.9); this.N('lowpass', 3000, 130, 0.8, 0.7, 0.8); this.crackle(8, 0.4, 900, 0.5); },
  boss_die() { for (let i = 0; i < 6; i++) { this.T('sine', rnd(90, 150), 34, 0.5, 0.5, i * 0.19); this.N('lowpass', 2600, 200, 0.8, 0.35, 0.45, i * 0.19); } this.T('sawtooth', 200, 38, 1.7, 0.16, 0, 0.1); swell(this, [38, 50, 57, 62, 66, 69, 74], 1.35, 2, 0.08, 2400, 0.5); run(this, [69, 74, 76, 78, 81, 86], 0.12, 1.6, 0.13, 1.6); },
  thunder() { this.N('highpass', 1800, 700, 0.6, 0.2, 0.45); this.N('lowpass', 900, 90, 0.8, 2.8, 0.95, 0.02, 0.05); for (let i = 0; i < 5; i++) this.N('lowpass', rnd(160, 420), 80, 1, rnd(0.4, 0.9), 0.6, 0.25 + i * rnd(0.2, 0.36), 0.12); this.T('sine', 60, 28, 1.6, 0.5, 0.02, 0.05); },
  enemy_growl() { this.T('sawtooth', 105, 68, 0.42, 0.22, 0, 0.09); this.T('sawtooth', 112, 71, 0.42, 0.18, 0, 0.09); this.N('bandpass', 520, 300, 2.5, 0.42, 0.5, 0, 0.12); },
  enemy_die() { this.T('square', 330, 60, 0.28, 0.14); this.T('sine', 200, 50, 0.3, 0.36); this.N('lowpass', 2600, 250, 0.8, 0.32, 0.45); this.T('sine', 520, 1300, 0.26, 0.09, 0.12, 0.08); },
  sheep() { const c = this as S, f = rnd(300, 360); for (let i = 0; i < 9; i++) c.T('sawtooth', f * (i % 2 ? 1.06 : 0.97), f * (i % 2 ? 1 : 1.03), 0.075, 0.13 * Math.sin((i + 1.4) / 10.4 * Math.PI), i * 0.052, 0.015); c.N('bandpass', 1100, 900, 3, 0.5, 0.12, 0, 0.08); },
  bird() { const f = rnd(2300, 3100), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { this.T('sine', f * rnd(0.9, 1.05), f * rnd(1.15, 1.4), 0.07, 0.13, i * 0.1, 0.012); this.T('sine', f * 1.35, f * 0.95, 0.05, 0.1, i * 0.1 + 0.055, 0.01); } },
  coin() { this.T('square', 988, 988, 0.06, 0.08); this.bell(1319, 0.45, 0.18, 0.06); this.T('square', 1319, 1319, 0.2, 0.05, 0.06); },
  parry() { [1480, 2217, 3322, 4100].forEach((f, i) => this.T('sine', f, f * 0.995, 0.85 - i * 0.15, 0.15 - i * 0.025)); this.T('square', 740, 700, 0.06, 0.12); this.N('highpass', 4200, 2600, 0.8, 0.1, 0.5); this.T('sine', 170, 60, 0.15, 0.4); },
};
