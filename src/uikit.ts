// The small parts every window is built from: elements, buttons, item pockets.
import { CORE_COLOR, TIER_COLOR } from './api';
import type { Stack } from './api';
import { ITEMS } from './items';
import { pic } from './uiglyph';

export type Kid = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
/** 'sq' in cls = icon only; the label becomes its name for screen readers and its tooltip. */
export function button(cls: string, label: string, go: () => void, ic?: string, scale = 1.5) {
  const sq = /\bsq\b/.test(cls), b = h('button', cls, ic ? pic(ic, scale) : null, sq ? null : h('span', '', label)); b.type = 'button'; b.ariaLabel = label; if (sq) b.title = label; b.onclick = go; return b;
}
export const replay = (e: Element, cls: string) => { e.classList.remove(cls); void (e as HTMLElement).offsetWidth; e.classList.add(cls); };
export const wait = (s: number) => new Promise<void>(r => setTimeout(r, s * 1000));
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const isTouch = () => document.body.classList.contains('touch');
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
export const recall = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };

/** A row of choices; one is always on. */
export function seg(name: string, list: [string, unknown, string?][], now: unknown, go: (v: never) => void) {
  const box = h('div', 'seg'); box.setAttribute('role', 'group'); box.ariaLabel = name;
  for (const [t, v, ic] of list) { const b = h('button', '', ic ? pic(ic, 1.5) : null, h('span', '', t)); b.type = 'button'; b.setAttribute('aria-pressed', String(now === v)); b.onclick = () => { [...box.children].forEach(q => q.setAttribute('aria-pressed', String(q === b))); go(v as never); }; box.append(b); }
  return box;
}
export function range(name: string, min: number, max: number, step: number, value: number, say: (v: number) => string, go: (v: number) => void, done?: () => void) {
  const i = h('input'), out = h('output'); Object.assign(i, { type: 'range', min: String(min), max: String(max), step: String(step) }); i.value = String(value); i.ariaLabel = name;
  const show = () => { i.style.setProperty('--v', ((+i.value - min) / (max - min)) * 100 + '%'); out.textContent = say(+i.value); }; show(); i.oninput = () => { go(+i.value); show(); }; if (done) i.onchange = done; return h('div', 'range', i, out);
}
export function check(label: string, on: boolean, go: (v: boolean) => void, ic?: string) { const b = h('button', 'switch', ic ? pic(ic, 1.5) : null, h('span', '', label), h('i')); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.onclick = () => { on = !on; b.setAttribute('aria-checked', String(on)); go(on); }; return b; }

/** One pocket that shows a stack. Only repaints when the stack changes. */
export class Slot {
  el = h('button', 'slot'); private key = '?';
  constructor(public hold: () => Stack | null, private name = 'Empty pocket', num?: number, /** faint picture of what belongs here */ private want?: string) { this.el.type = 'button'; if (num) this.el.append(h('em', '', String(num))); this.paint(); }
  paint() {
    const s = this.hold(), key = s ? `${s.id}|${s.n}|${s.core ?? ''}` : ''; if (key === this.key) return;
    const grew = s && this.key.startsWith(s.id + '|') && s.n > +this.key.split('|')[1]; this.key = key;
    this.el.querySelectorAll('.pxi,b,s').forEach(e => e.remove()); this.el.classList.toggle('has', !!s); const d = s && ITEMS[s.id]; this.el.style.setProperty('--hem', d?.tier ? TIER_COLOR[d.tier] : '');
    if (s) { this.el.append(pic(s.id, 2)); if (s.n > 1) this.el.append(h('b', '', String(s.n))); if (s.core) { const q = h('s'); q.style.background = CORE_COLOR[s.core]; this.el.append(q); } } else if (this.want) this.el.append(pic(this.want, 2));
    this.el.ariaLabel = s ? `${d?.name ?? s.id}${s.n > 1 ? ', ' + s.n : ''}` : this.name; if (grew) replay(this.el, 'bump');
  }
}
