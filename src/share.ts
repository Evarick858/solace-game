// What a world of several players has in common, and what belongs to one of them (7.0).
// Blocks and things report every change themselves (World.onOp). Everything else that is shared lives in lists of the save: twice a second
// they are written out as small entries, "C:12,8,40" for a chest, and whatever changed since last time goes to the server.
import type { SaveState } from './api';
import { ITEMS } from './items';

export type Entry = [key: string, value: unknown];
/** saved numbers that are about a thing in the world, not about a person */
const OURS = /^(fuel|hay|hayday|dung|nest):|^grave[XZR]$/;
/** what a player keeps: everything the world does not own */
const WORLDLY = ['edits', 'props', 'gone', 'chests', 'crops', 'soil', 'ditch', 'pond', 'sprouts', 'graves', 'lit', 'opened', 'bosses', 'time', 'day', 'seed', 'gen', 'name', 'mode', 'flat', 'herd', 'boats', 'ship', 'trains', 'oldcrops', 'v'] as const;
/** things this game does not know would stop it: an empty place instead */
export const known = (l: any[]) => l.map(q => (q && Object.hasOwn(ITEMS, q.id) && q.n > 0 ? q : null));
const safe = (k: string) => k.length > 2 && !k.includes('__proto__') && !k.includes('constructor');

/** the same, as a plain list for a file */ export const shared = (s: SaveState): Entry[] => [...entries(s)].map(([k, [v]]) => [k, v]);
/** Everything shared, as entries. The second number list is left out of the comparison: it changes every second by itself. */
function entries(s: SaveState): Map<string, [value: unknown, same: string]> {
  const m = new Map<string, [unknown, string]>(), put = (k: string, v: unknown, same = JSON.stringify(v)) => m.set(k, [v, same]);
  for (const id of s.lit) put('L:' + id, 1); for (const id of s.opened) put('O:' + id, 1); for (const id of s.bosses) put('B:' + id, 1);
  for (const k in s.chests) if (!k.startsWith('bag:')) put('C:' + k, s.chests[k]);
  for (const c of s.crops) { const q = [...c]; q[4] = 0; put(`P:${c[1]},${c[2]},${c[3]}`, c, JSON.stringify(q)); }
  for (const r of s.soil ?? []) put(`S:${r[0]},${r[1]},${r[2]}`, r[3]); for (const r of s.ditch ?? []) put('D:' + r.join(), 1); for (const r of s.pond ?? []) put('W:' + r.join(), 1);
  for (const k in s.sprouts ?? {}) put('T:' + k, s.sprouts![k]); for (const b of s.graves ?? []) put('G:' + b.k, b, b.k);
  for (const k in s.flags) if (OURS.test(k)) put('F:' + k, s.flags[k]); return m;
}
const cell = (k: string) => k.slice(2).split(',').map(Number) as [number, number, number];
/** One entry from somebody else, null = gone. Says what kind of thing it was. */
export function accept(s: SaveState, k: string, v: any): void {
  if (!safe(k)) return; const id = k.slice(2), list = (l: string[]) => { const i = l.indexOf(id); if (v === null) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(id); };
  const row = <T extends number[]>(l: T[], r: T) => { const i = l.findIndex(q => q[0] === r[0] && q[1] === r[1] && q[2] === r[2]); if (v === null) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(r); else l[i] = r; };
  switch (k[0]) {
    case 'L': list(s.lit); break; case 'O': list(s.opened); break; case 'B': list(s.bosses); break;
    case 'C': if (v === null) delete s.chests[id]; else if (Array.isArray(v)) s.chests[id] = known(v); break;
    case 'P': { const [x, y, z] = cell(k), i = s.crops.findIndex(c => c[1] === x && c[2] === y && c[3] === z); if (v === null) { if (i >= 0) s.crops.splice(i, 1); } else if (Array.isArray(v)) { if (i < 0) s.crops.push(v as never); else s.crops[i] = v as never; } break; }
    case 'S': row((s.soil ??= []), [...cell(k), Number(v)]); break; case 'D': row((s.ditch ??= []), cell(k)); break; case 'W': row((s.pond ??= []), cell(k)); break;
    case 'T': if (v === null) delete s.sprouts?.[id]; else (s.sprouts ??= {})[id] = Number(v); break;
    case 'G': { const l = (s.graves ??= []), i = l.findIndex(b => b.k === id); if (v === null) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(v); else l[i].left = v.left; break; }
    case 'F': if (OURS.test(id)) { if (v === null) delete s.flags[id]; else s.flags[id] = Number(v); } break;
  }
}
/** The part of a save that belongs to the player alone. */
export function mine(s: SaveState): Record<string, unknown> {
  const o: Record<string, unknown> = { ...s }; for (const k of WORLDLY) delete o[k];
  o.chests = Object.fromEntries(Object.entries(s.chests).filter(([k]) => k.startsWith('bag:')));
  o.flags = Object.fromEntries(Object.entries(s.flags).filter(([k]) => !OURS.test(k))); return o;
}
export class Share {
  private known = new Map<string, string>();
  constructor(private s: SaveState) {}
  /** take the world as it is now for what everybody knows */ settle() { this.known.clear(); for (const [k, [, same]] of entries(this.s)) this.known.set(k, same); }
  /** what changed here since the last look */
  changes(): Entry[] {
    const o: Entry[] = [], now = entries(this.s); for (const [k, [v, same]] of now) if (this.known.get(k) !== same) { this.known.set(k, same); o.push([k, v]); }
    for (const k of [...this.known.keys()]) if (!now.has(k)) { this.known.delete(k); o.push([k, null]); } return o;
  }
  /** from the server: taken over without sending it back */
  take(l: Entry[]) { for (const [k, v] of l) accept(this.s, k, v); this.note(l); }
  private note(l: Entry[]) { const now = entries(this.s); for (const [k] of l) { const q = now.get(k); if (q) this.known.set(k, q[1]); else this.known.delete(k); } }
  /** how far plants have grown and how long bodies stay: only one player tells, now and then */
  slow(): Entry[] { return [...this.s.crops.map(c => [`P:${c[1]},${c[2]},${c[3]}`, c] as Entry), ...(this.s.graves ?? []).map(b => ['G:' + b.k, b] as Entry)]; }
}
/** Throw away what this save thinks the world looks like and take the server's word for it. */
export function adopt(s: SaveState, doc: Entry[]) {
  s.lit = []; s.opened = []; s.bosses = []; s.crops = []; s.soil = []; s.ditch = []; s.pond = []; s.sprouts = {}; s.graves = []; for (const k of Object.keys(s.chests)) if (!k.startsWith('bag:')) delete s.chests[k]; for (const k of Object.keys(s.flags)) if (OURS.test(k)) delete s.flags[k];
  for (const [k, v] of doc) if (v !== null) accept(s, k, v);
}
