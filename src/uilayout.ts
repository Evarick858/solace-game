// Where the touch buttons sit, and the editor that moves them. Landscape and portrait are remembered separately.
import { clamp, h, button, isTouch, keep, recall, seg, range, check } from './uikit';

type Turn = 'land' | 'port'; type Size = 0 | 1 | 2;
/** Centre of the button, counted in pixels from the edge it belongs to. */
interface Spot { ax: 'l' | 'r'; ay: 't' | 'b'; x: number; y: number; s: Size }
interface Saved { land: Record<string, Spot>; port: Record<string, Spot>; alpha: number; mirror: boolean }
/** [id, base size] */
const PADS: [string, number][] = [['bAct', 84], ['bJump', 58], ['bDash', 58], ['bUse', 58], ['pow', 56], ['bBuildUp', 50], ['bBuildDown', 50], ['bBag', 48], ['bMap', 48], ['bPause', 48]];
const SCALE = [0.84, 1, 1.22], TOP = ['bBag', 'bMap', 'bPause'];
const NAME: Record<string, string> = { bAct: 'Act', bJump: 'Jump', bDash: 'Dodge', bUse: 'Use', pow: "Lumi's power", bBuildUp: 'Fly up', bBuildDown: 'Fly down', bBag: 'Bag', bMap: 'Map', bPause: 'Pause' };

/** The action arc: everything is measured from the centre of the big button. */
function defaults(t: Turn, short: boolean): Record<string, Spot> {
  const cx = 62, cy = t === 'land' ? 60 : 146, at = (dx: number, dy: number): Spot => ({ ax: 'r', ay: 'b', x: cx + dx, y: cy + dy, s: 1 }), top = (i: number): Spot => t === 'land' ? { ax: 'r', ay: 't', x: (innerHeight > 500 ? 182 : 146) + i * 54, y: 34, s: 1 } : { ax: 'r', ay: 't', x: (innerWidth > 640 ? 182 : 34) + i * 54, y: innerWidth > 640 ? 34 : 194, s: 1 };
  return { bAct: at(0, 0), bJump: at(94, -4), bDash: at(68, 66), bUse: at(0, 94), pow: at(132, 88), bBuildDown: at(-6, short ? 149 : 164), bBuildUp: at(-6, short ? 200 : 222), bPause: top(0), bMap: top(1), bBag: top(2) };
}

export class PadLayout {
  private data: Saved = { land: {}, port: {}, alpha: 0.92, mirror: false }; private probe = h('div', 'safeprobe'); private editing: { el: HTMLElement; done: () => void } | null = null; private cur = 'bAct';
  constructor(private root: HTMLElement, private pow: HTMLElement) {
    const s = recall<Partial<Saved>>('solace.layout'); if (s && typeof s === 'object') { this.data = { land: s.land ?? {}, port: s.port ?? {}, alpha: clamp(+(s.alpha ?? 0.92) || 0.92, 0.25, 1), mirror: !!s.mirror }; }
    root.append(this.probe); addEventListener('resize', () => this.apply());
    new MutationObserver(() => { const t = isTouch(); if (t !== this.was) { this.was = t; this.apply(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'] as const) addEventListener(n, e => this.drag(e as PointerEvent), true);
  }
  private was = false;
  get open() { return !!this.editing; }
  private get turn(): Turn { return innerWidth >= innerHeight ? 'land' : 'port'; }
  private el(id: string) { return id === 'pow' ? this.pow : document.getElementById(id); }
  private safe() { const c = getComputedStyle(this.probe); return { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 }; }
  private spot(id: string): Spot { const d = defaults(this.turn, innerHeight < 440)[id], q = this.data[this.turn][id]; if (q && isFinite(q.x) && isFinite(q.y)) return { ...d, ...q }; if (this.data.mirror && !TOP.includes(id)) d.ax = 'l'; return d; }
  /** Put every button where it belongs, inside the screen and its safe areas. */
  apply() {
    document.body.classList.toggle('mirror', this.data.mirror); document.body.style.setProperty('--pads', String(this.data.alpha)); const on = isTouch() || this.open;
    if (!on) { for (const [id] of PADS) { const e = this.el(id); if (e) e.style.cssText = ''; } return; }
    const a = this.safe(), W = innerWidth, H = innerHeight;
    for (const [id, base] of PADS) {
      const e = this.el(id); if (!e) continue; const q = this.spot(id), z = Math.round(base * (SCALE[q.s] ?? 1)), m = z / 2 + 4;
      const x = clamp(q.ax === 'l' ? a.l + q.x : W - a.r - q.x, a.l + m, W - a.r - m), y = clamp(q.ay === 't' ? a.t + q.y : H - a.b - q.y, a.t + m, H - a.b - m);
      Object.assign(e.style, { left: Math.round(x - z / 2) + 'px', top: Math.round(y - z / 2) + 'px', right: 'auto', bottom: 'auto', width: z + 'px', height: z + 'px', opacity: '' });
    }
  }
  /* ---------- the editor ---------- */
  private hold: { id: string; dx: number; dy: number; p: number } | null = null;
  edit(): Promise<void> {
    return new Promise(done => {
      const wasTouch = isTouch(); document.body.classList.add('touch', 'laying'); const title = h('b', '', ''), size = h('div', 'seg'), bar = h('div', 'layedit win'), finish = () => { document.body.classList.remove('laying'); if (!wasTouch) document.body.classList.remove('touch'); this.editing?.el.remove(); this.editing = null; this.hold = null; document.querySelectorAll('.pad.held,.pow.held').forEach(e => e.classList.remove('held')); this.apply(); keep('solace.layout', this.data); done(); };
      const draw = () => { title.textContent = NAME[this.cur]; size.replaceChildren(...['S', 'M', 'L'].map((t, i) => { const b = h('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', String(this.spot(this.cur).s === i)); b.onclick = () => { this.store(this.cur, { s: i as Size }); this.apply(); draw(); }; return b; })); for (const [id] of PADS) this.el(id)?.classList.toggle('held', id === this.cur); }; this.redraw = draw;
      const build = () => bar.replaceChildren(h('header', '', h('h2', '', 'Move the buttons'), button('btn gold', 'Done', finish, 'g_check')), h('p', 'note', `Drag them where your thumbs live. ${this.turn === 'land' ? 'Turn the phone upright' : 'Turn the phone on its side'} to arrange the other way.`), h('div', 'layrow', title, size), h('div', 'layrow', h('span', '', 'Opacity'), range('Opacity', 25, 100, 5, Math.round(this.data.alpha * 100), v => v + '%', v => { this.data.alpha = v / 100; this.apply(); })), h('div', 'layrow', check('Left-handed', this.data.mirror, v => { this.data.mirror = v; for (const t of ['land', 'port'] as const) for (const id of Object.keys(this.data[t])) if (!TOP.includes(id)) { const q = this.data[t][id]; q.ax = q.ax === 'l' ? 'r' : 'l'; } this.apply(); draw(); }, 'g_mirror'), button('btn', 'Reset', () => { this.data = { land: {}, port: {}, alpha: 0.92, mirror: false }; this.apply(); build(); draw(); }, 'g_reset')));
      build(); const el = h('div', 'laylayer', bar); this.root.append(el); this.editing = { el, done: finish }; this.apply(); draw(); (bar.querySelector('button') as HTMLElement).focus({ preventScroll: true });
    });
  }
  private redraw = () => {};
  stop() { this.editing?.done(); }
  private store(id: string, q: Partial<Spot>) { this.data[this.turn][id] = { ...this.spot(id), ...q }; }
  private drag(e: PointerEvent) {
    if (!this.open) return; const pad = (e.target as Element).closest?.('.pad,.pow') as HTMLElement | null, h = this.hold;
    if (e.type === 'pointerdown' && pad) { e.stopImmediatePropagation(); e.preventDefault(); const r = pad.getBoundingClientRect(), id = pad === this.pow ? 'pow' : pad.id; this.cur = id; this.hold = { id, dx: r.left + r.width / 2 - e.clientX, dy: r.top + r.height / 2 - e.clientY, p: e.pointerId }; this.redraw(); return; }
    if (e.type === 'click' && pad) { e.stopImmediatePropagation(); e.preventDefault(); return; } if (!h || e.pointerId !== h.p) return; e.stopImmediatePropagation();
    if (e.type === 'pointermove') { const a = this.safe(), W = innerWidth, H = innerHeight, m = this.el(h.id)!.offsetWidth / 2 + 4, x = clamp(e.clientX + h.dx, a.l + m, W - a.r - m), y = clamp(e.clientY + h.dy, a.t + m, H - a.b - m), ax = x < W / 2 ? 'l' : 'r', ay = y < H / 2 ? 't' : 'b'; this.store(h.id, { ax, ay, x: Math.round(ax === 'l' ? x - a.l : W - a.r - x), y: Math.round(ay === 't' ? y - a.t : H - a.b - y) }); this.apply(); }
    else if (e.type !== 'click') this.hold = null;
  }
}
