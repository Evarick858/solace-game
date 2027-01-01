// The recordings. One file holds every clip as Ogg Opus; a clip is only unpacked when somebody wants to hear it.
// Layout: 'SOLP', u32 length of the index, index as JSON {name: [offset, bytes, seconds]}, then the clips.
// Takes of one sound share a name and end in #1, #2, ...
type Entry = [number, number, number];
export class Pack {
  private raw: ArrayBuffer | null = null; private index: Record<string, Entry> = {}; private base = 0; private groups = new Map<string, string[]>();
  private kept = new Map<string, { b: AudioBuffer; used: number }>(); private busy = new Map<string, Promise<AudioBuffer | null>>(); private held = 0; private line: (() => void)[] = []; private at = 0; private bag = new Map<string, string[]>();
  /** how much unpacked sound may stay in memory; music asks for its own with `loan` */ static ROOM = typeof navigator !== 'undefined' && (((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || /iPhone|iPad|Android/.test(navigator.userAgent)) ? 48e6 : 90e6;
  ready = false; readonly loaded: Promise<void>;
  constructor(private c: BaseAudioContext, src?: ArrayBuffer) { this.loaded = this.load(src).catch(e => console.warn('sound pack', e)); }
  private async load(src?: ArrayBuffer) {
    const el = typeof document === 'undefined' ? null : document.getElementById('solace-audio'); // the one-file game carries it inside the page
    const raw = this.raw = src ?? (el ? await (await fetch('data:application/octet-stream;base64,' + el.textContent!.trim())).arrayBuffer() : await (await fetch('./audio/solace.pack')).arrayBuffer());
    if (el) el.textContent = ''; const v = new DataView(raw); if (v.getUint32(0) !== 0x534f4c50) throw new Error('not a sound pack');
    const n = v.getUint32(4, true); this.index = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n))); this.base = 8 + n;
    for (const k of Object.keys(this.index)) { const g = k.replace(/#\d+$/, ''), l = this.groups.get(g); if (l) l.push(k); else this.groups.set(g, [k]); } this.ready = true;
  }
  /** is there a clip, or a set of takes, of this name? */ has(name: string) { return this.groups.has(name) || name in this.index; }
  takes(name: string) { return this.groups.get(name) ?? (name in this.index ? [name] : []); }
  names() { return [...this.groups.keys()]; }
  seconds(name: string) { return this.index[this.takes(name)[0]]?.[2] ?? 0; }
  /** a clip that is unpacked already, or undefined (and then it is on its way) */
  get(clip: string): AudioBuffer | undefined { const k = this.kept.get(clip); if (k) { k.used = ++this.at; return k.b; } void this.fetch(clip); return undefined; }
  /** the next take of a sound: every take is heard once before any comes back, and never twice in a row */
  next(name: string): AudioBuffer | undefined {
    const all = this.takes(name); if (!all.length) return undefined; if (all.length === 1) return this.get(all[0]);
    let b = this.bag.get(name); if (!b?.length) { const last = this.bag.get(name + '!')?.[0]; b = [...all]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b[b.length - 1] === last) b.unshift(b.pop()!); this.bag.set(name, b); }
    let i = b.length - 1; while (i >= 0 && !this.kept.has(b[i])) { void this.fetch(b[i]); i--; } if (i < 0) { const any = all.find(k => this.kept.has(k)); return any ? this.get(any) : undefined; }
    const k = b.splice(i, 1)[0]; this.bag.set(name + '!', [k]); return this.get(k);
  }
  /** unpack ahead of time */ want(...names: string[]) { for (const n of names) for (const k of this.takes(n)) if (!this.kept.has(k)) void this.fetch(k); }
  /** unpack something long that the caller keeps and lets go of by itself */ loan(clip: string): Promise<AudioBuffer | null> { this.lent++; return this.open(clip).finally(() => this.lent--); } private lent = 0;
  private open(clip: string): Promise<AudioBuffer | null> {
    const e = this.index[clip]; if (!e || !this.raw) return Promise.resolve(null); const s = this.base + e[0];
    return this.c.decodeAudioData(this.raw.slice(s, s + e[1])).catch(() => null);
  }
  private fetch(clip: string): Promise<AudioBuffer | null> {
    const on = this.busy.get(clip); if (on) return on; if (!(clip in this.index)) return Promise.resolve(null);
    const p = new Promise<void>(go => { if (this.busy.size < 6) go(); else this.line.push(go); }).then(() => this.open(clip)).then(b => { // six at a time, or a busy moment would stall
      this.busy.delete(clip); this.line.shift()?.(); if (b) { this.kept.set(clip, { b, used: ++this.at }); this.held += b.length * b.numberOfChannels * 4; this.tidy(); } return b; });
    this.busy.set(clip, p); return p;
  }
  private tidy() { if (this.held < Pack.ROOM) return; for (const [k, v] of [...this.kept].sort((a, b) => a[1].used - b[1].used)) { if (this.held < Pack.ROOM * 0.8) break; this.kept.delete(k); this.held -= v.b.length * v.b.numberOfChannels * 4; } }
  /** clips being unpacked right now */ get waiting() { return this.busy.size + this.lent; }
  get memory() { return this.held; }
}
