// What lies over the crafting stations: the numbers, Lumi's line of help, the recipe book and the first lesson. The stations themselves are benches.ts.
import { makeBench, FireBench, LayBench, type Bench, type Host, type Label } from './benches';
import { floorUnder } from './bench-floor';
import { atStation, craftOf, fried, hot, keyOf, late, plan, useful, type Key } from './bench-recipes';
import { ITEMS, canPay, costOf, countItem, exchange } from './items';
import { portrait } from './icons';
import { PixelView, uniforms } from './pixel';
import { pic } from './uiglyph';
import { button, check, h, isTouch, replay } from './uikit';
import type { Game, ItemId, Recipe, Station } from './api';

export interface BenchRoom { g: Game; /** opens a window; returns its element */ show(body: HTMLElement[], close: () => void, key: (e: KeyboardEvent) => boolean, refresh: () => void): HTMLElement; head(b: HTMLElement): void; shut(): void; touch(): void; whisper(t: string): void; bag(): void; socket(): void; tabs: [string, string, (id: ItemId) => boolean][] }

/* ---------- first lessons: the pieces are on loan, and what comes of them may be kept ---------- */
const LESSON: Record<Station, { out: ItemId; loan: Partial<Record<ItemId, number>>; intro: string[]; end: string }> = {
  hand: { out: 'torch', loan: { wood: 1, fiber: 1 }, intro: ['You put things where they belong, and I do the hammering. I have been practising.', 'Your bag lies open on the left. I lent you some wood and a bit of fiber. Follow the arrow.'], end: 'A torch! Keep it. Everything else we can make is in the book.' },
  table: { out: 'dagger_stone', loan: { stone: 2, wood: 1 }, intro: ['A real table. Here the shape matters: lay a tool out the way it will look. Head on top, handle below.', 'Something small to begin with. The stone and the wood are on loan.'], end: 'See? The shape decides. The book shows where everything goes.' },
  forge: { out: 'dagger_iron', loan: { iron: 2, coal: 1, wood: 1 }, intro: ['Mind your sleeves. Ore goes into the fire, the bellows make it angry, and then we hit it.', 'Soft things like wood come last, or they would just be smoke. I lent you some iron.'], end: 'That one you may keep. Heavy things go on the anvil, clothes on the form, the rest into sand. The book knows which.' },
  campfire: { out: 'berry_pie', loan: { berries: 4, apple: 1 }, intro: ['Dinner! Two things or more go into the pot, and then you stir.', 'One thing alone goes into the pan: wait for the steam, flip it, and flip it again. Today we make pie. The berries are on me.'], end: 'You may keep the pie. I do not eat. I only watch, and worry.' },
};
const AREA: Record<Key, string> = { T: 't', L: 'l', R: 'r', M: 'm', B: 'b' };

export class BenchScreen {
  private cache = new Map<Station, ReturnType<typeof makeBench>>(); private bench: ReturnType<typeof makeBench> | null = null; private el: HTMLElement | null = null; private room!: BenchRoom; private at: Station = 'hand'; private undo: (() => void) | null = null;
  private tagEls = new Map<string, HTMLElement>(); private over = h('div', 'btags'); private line = h('span', 'bline'); private bubble = h('div', 'bhint'); private extra = h('div', 'bextra'); private pick = h('div', 'bpick'); private named = h('div', 'bname'); private made = h('div', 'bmade'); private turn = h('div', 'bturn'); private bar = h('i', 'bbar'); private bookEl: HTMLElement | null = null; private loan: Partial<Record<ItemId, number>> = {}; private lesson = 0; private madeT = 0; private againT = 0; private cur: Recipe | null = null; private tab = 0; private only = false; private find = '';
  constructor(private view: PixelView) {}
  get on() { return !!this.bench; }
  private flag(k: string) { return this.room.g.save.flags[k] ?? 0; }
  private known(r: Recipe) { return !!this.room.g.creative || !!this.flag(keyOf(r)) || !!this.flag('new:' + r.out); }
  /** creative: every material lies ready, and none of it is used up */ private get free() { return !!this.room.g.creative; }
  private can = (r: Recipe) => this.free || canPay(this.room.g.save.inv, r.cost);
  private swap(r: Recipe) { return exchange(this.room.g.save.inv, this.free ? {} : r.cost, r.out, r.n); }
  private have = (id: ItemId) => this.free ? 999 : countItem(this.room.g.save.inv, id) + (this.loan[id] ?? 0);

  open(at: Station, room: BenchRoom) {
    this.room = room; this.at = at; const g = room.g;
    const host: Host = {
      free: !!g.creative, have: id => this.have(id), bag: () => this.free ? [...useful(at)] : [...new Set([...Object.keys(this.loan) as ItemId[], ...this.room.g.save.inv.slots.flatMap(s => (s ? [s.id] : []))])],
      pay: r => this.pay(r), sfx: (n, v) => this.room.g.sfx(n, v), hint: t => this.hint(t), labels: l => this.labels(l), choose: l => this.chooser(l), made: r => this.shout(r), name: (t, x, y) => { this.named.hidden = !t; if (t) { this.named.textContent = t; this.named.style.transform = `translate(${Math.round(Math.min(innerWidth - 130, x + 16))}px,${Math.round(Math.max(4, y - 48))}px)`; } },
      book: () => this.book(true), did: k => this.did(k),
    };
    const ground = floorUnder(g); // asked before the sky of the world is put away
    // the look of the world is put aside and comes back untouched
    const v = this.view, post = (v as unknown as { post: { uniforms: Record<string, { value: unknown }> } }).post.uniforms, keep: [{ value: unknown }, unknown][] = [], copy = (q: unknown) => (q && typeof (q as { clone?: unknown }).clone === 'function' && !(q as { isTexture?: boolean }).isTexture ? (q as { clone(): unknown }).clone() : q); for (const u of [...Object.entries(uniforms), ...Object.entries(post)]) if (typeof u[1].value === 'number' || (u[1].value && typeof u[1].value === 'object' && 'clone' in (u[1].value as object) && !(u[1].value as { isTexture?: boolean }).isTexture && !/^(uRes|uFull|uR|uU|uV|uCam|uTan)$/.test(u[0]))) keep.push([u[1] as { value: unknown }, copy(u[1].value)]);
    const was = { yaw: v.yaw, yawTo: v.yawTo, pitch: v.pitch, pitchTo: v.pitchTo, zoom: v.zoom, dist: v.dist, rows: v.rows }; this.undo = () => { for (const [u, q] of keep) { const t = u.value as { copy?: (q: unknown) => void } | number; if (t && typeof t === 'object' && t.copy) t.copy(q); else u.value = q; } Object.assign(v, { yaw: was.yaw, yawTo: was.yawTo, pitch: was.pitch, pitchTo: was.pitchTo, dist: was.dist }); v.setZoom(was.zoom); v.rows = was.rows; v.resize(); };
    for (const k of ['uHurt', 'uWarm', 'uFlash', 'uGloom', 'uRage', 'uDream', 'uShaft', 'uHeat', 'uAurora', 'uBow', 'uBlood']) if (post[k]) post[k].value = 0; (post.uTint.value as { set(a: number, b: number, c: number): void }).set(1, 1, 1); uniforms.uFog.value.set(0, 6, 0, 0); uniforms.uEdge.value = 900; uniforms.uCut.value = 0; uniforms.uNight.value = at === 'forge' ? 0.35 : at === 'campfire' ? 0.2 : 0; uniforms.uVeil.value = 0;
    v.rows = Math.max(was.rows, innerHeight < 500 ? 330 : 380); v.resize();
    let b = this.cache.get(at); if (!b) this.cache.set(at, (b = makeBench(v, host, at))); this.bench = b; const B = b; B.beckon = false; B.lieOn(ground, g.underground);
    const stage = h('div', 'bstage'); let id = -1; stage.addEventListener('pointerdown', e => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur?.(); if (id >= 0 || this.bookEl) return; id = e.pointerId; stage.setPointerCapture(id); B.move(e.clientX, e.clientY); B.down(e.clientX, e.clientY); }); stage.addEventListener('pointermove', e => { if (id < 0 ? e.pointerType !== 'touch' : e.pointerId === id) B.move(e.clientX, e.clientY); }); stage.addEventListener('pointerup', e => { if (e.pointerId === id) { id = -1; B.up(); } }); stage.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = -1; B.cancel(); } });
    this.line.setAttribute('aria-live', 'polite'); this.made.setAttribute('aria-live', 'polite'); this.bubble.replaceChildren(portrait('lumi', 0.9), h('div', 'btext', this.line, this.bar), this.extra); this.pick.replaceChildren(); this.tagEls.clear(); this.over.replaceChildren(); this.named.hidden = true; this.made.className = 'bmade'; this.extra.replaceChildren(); this.chosen = ''; this.cur = null; this.tab = 0; this.find = '';
    this.turn.replaceChildren(button('btn', 'More', () => B.turn(1), 'bag', 1.25));
    this.el = room.show([stage, this.over, this.turn, this.named, this.made, this.pick, this.bubble], () => this.close(), e => this.key(e), () => { if (!B.busy) { B.sort(); B.help(); } this.page(); });
    room.head(button('btn sq', 'Put everything back', () => B.empty(), 'turn')); if (at === 'forge') room.head(button('btn sq', 'Set cores', () => room.socket(), 'core_ember')); room.head(button('btn sq', 'Bag', () => room.bag(), 'bag'));
    B.bookOpen = false; if (!this.flag('l:bench_' + at) && !g.creative) this.teach(); B.open();
  }
  private close() {
    const b = this.bench; if (!b) return; const torn = b.busy; b.close(); if (torn) this.cache.delete(this.at); this.bench = null; this.bookEl = null; this.loan = {}; this.lesson = 0; this.undo?.(); this.undo = null; this.el = null;
  }
  update(dt: number) {
    const b = this.bench; if (!b) return; b.update(dt, this.room.g.night); if (this.madeT > 0 && (this.madeT -= dt) <= 0) this.made.classList.remove('on'); if (this.againT > 0 && (this.againT -= dt) <= 0 && !this.lesson) this.extra.replaceChildren();
    const p = b instanceof FireBench ? b.progress : 0; this.bar.style.width = p * 100 + '%'; this.turn.hidden = b.pages < 2; if (b.pages > 1) { const s = this.turn.querySelector('span'), t = `${b.page + 1}/${b.pages}`; if (s && s.textContent !== t) s.textContent = t; const [x, y] = b.point(-11.95, 0.5, 6.4); this.turn.style.transform = `translate(calc(${Math.round(x)}px - 50%),${Math.round(Math.min(innerHeight - 50, y))}px)`; }
  }

  /* ---------- small things over the picture ---------- */
  private hint(t: string | null) { if (this.lesson === 1) return; this.bubble.classList.toggle('off', !t); if (t && this.line.textContent !== t) this.line.textContent = t; }
  private labels(l: Label[]) {
    const seen = new Set<string>(); for (const q of l) { let e = this.tagEls.get(q.k); if (!e) { e = h('b'); this.over.append(e); this.tagEls.set(q.k, e); } seen.add(q.k); const key = q.text + '|' + (q.icon ?? ''); if (e.dataset.t !== key) { e.dataset.t = key; e.replaceChildren(...(q.icon ? [pic(q.icon, 1.5)] : []), h('span', '', q.text)); } const c = 'btag ' + (q.cls ?? ''); if (e.className !== c) e.className = c; e.hidden = false; e.style.transform = `translate(calc(${Math.round(q.x)}px - 50%),calc(${Math.round(q.y)}px - 50%))`; }
    for (const [k, e] of this.tagEls) if (!seen.has(k)) e.hidden = true;
  }
  private chosen = '';
  private chooser(l: Recipe[]) { const k = l.map(r => r.out + r.n).join(); if (k === this.chosen) return; this.chosen = k; this.pick.replaceChildren(...l.map(r => { const b = h('button', this.known(r) || this.can(r) ? '' : 'no', pic(r.out, 2), h('span', '', ITEMS[r.out].name + (r.n > 1 ? ` x${r.n}` : ''))); b.type = 'button'; b.onclick = () => { const q = this.bench; if (q instanceof LayBench) q.settle(r); }; return b; })); }
  private shout(r: Recipe) { this.made.textContent = ITEMS[r.out].name + (r.n > 1 ? ` x${r.n}` : ''); this.made.classList.add('on'); this.madeT = 1.9; }
  /** a finished piece: pay for it, or hand over the one from the lesson */
  private pay(r: Recipe): 'ok' | 'poor' | 'full' {
    const g = this.room.g; if (r.out === LESSON[this.at].out && Object.keys(this.loan).length) { this.loan = {}; g.give(r.out, r.n); } else { const q = this.swap(r); if (q !== 'ok') { g.sfx('deny', 0.6); this.room.whisper(q === 'full' ? 'Your bag is full' : 'Not enough for that'); return q; } } this.credit(r, 1); return 'ok';
  }
  private credit(r: Recipe, n: number) { const g = this.room.g; g.save.flags[keyOf(r)] = 1; g.save.flags['new:' + r.out] = 1; for (let i = 0; i < n; i++) g.emit({ k: 'craft', id: r.out }); this.room.touch(); }
  /** straight from the book, for what has been made by hand before */
  private quick(r: Recipe, times: number): boolean { const g = this.room.g; let n = 0; for (; n < times; n++) { const q = this.swap(r); if (q !== 'ok') { if (q === 'full') this.room.whisper('Your bag is full'); break; } } if (!n) { g.sfx('deny', 0.6); return false; } g.sfx('craft', 0.8); this.credit(r, n); this.bench?.sort(); return true; }
  private did(k: string) {
    if (k !== 'made') return; const b = this.bench!, last = this.last; if (this.lesson) { this.finish(); return; } if (last && this.can(last)) { const q = button('btn', 'Again', () => { if (this.quick(last, 1)) { this.shout(last); this.againT = 7; if (!this.can(last)) this.extra.replaceChildren(); } b.help(); }, last.out); this.extra.replaceChildren(q); this.againT = 7; }
  }
  private get last(): Recipe | null { const t = this.made.textContent ?? ''; return atStation(this.at).find(r => ITEMS[r.out].name + (r.n > 1 ? ` x${r.n}` : '') === t) ?? null; }
  private key(e: KeyboardEvent): boolean { if (this.bookEl) { if (e.code === 'Escape') { this.book(false); return true; } return (document.activeElement as HTMLElement)?.tagName === 'INPUT'; } if (e.code === 'KeyR') { this.book(true); return true; } return false; }

  /* ---------- the book ---------- */
  private page: () => void = () => {};
  book(on: boolean) {
    const b = this.bench; if (!b || !this.el || this.lesson === 1 || this.lesson === 4 || (on && b.busy)) return; if (!on) { const e = this.bookEl; if (!e) return; this.bookEl = null; this.page = () => {}; b.bookOpen = false; e.classList.add('shut'); setTimeout(() => e.remove(), 220); this.room.g.sfx('close', 0.5); if (this.lesson === 3) this.graduate(); return; }
    if (this.bookEl) return; b.cancel(); b.bookOpen = true; this.room.g.sfx('open', 0.6); const inv = this.room.g.save.inv, all = atStation(this.at), tabs = h('div', 'rtabs'), grid = h('div', 'rgrid scroll'), right = h('div', 'rpage rright scroll'), find = h('input', 'rfind'); find.type = 'search'; find.placeholder = 'Search'; find.ariaLabel = 'Search recipes'; find.autocomplete = 'off'; find.value = this.find; find.oninput = () => { this.find = find.value; fill(); };
    const can = this.can, shut = button('btn sq rshut', 'Close the book', () => this.book(false), 'close'), used = this.room.tabs.filter(([, , f], i) => !i || all.some(r => f(r.out))); let rows: [Recipe, HTMLButtonElement][] = [];
    used.forEach(([name, ic], i) => { const t = h('button', '', pic(ic, 1.25)); t.type = 'button'; t.title = t.ariaLabel = name; t.onclick = () => { this.tab = i; fill(); }; tabs.append(t); }); if (this.tab >= used.length) this.tab = 0; const now = check('Can make now', this.only, v => { this.only = v; fill(); });
    const paint = () => { for (const [r, e] of rows) { e.classList.toggle('no', !can(r)); e.classList.toggle('fresh', can(r) && !this.known(r)); e.setAttribute('aria-pressed', String(r === this.cur)); } this.detail(right, can); };
    const fill = () => { const text = find.value.trim().toLowerCase(), f = used[this.tab][2], l = all.filter(r => f(r.out) && (!this.only || this.free || can(r)) && (!text || ITEMS[r.out].name.toLowerCase().includes(text) || costOf(r.cost).some(([id]) => ITEMS[id].name.toLowerCase().includes(text)))), rank = (r: Recipe) => (can(r) ? 0 : 2) + (r.at === this.at ? 0 : 1); rows = l.map((r, i) => [r, i] as const).sort((a, c) => rank(a[0]) - rank(c[0]) || a[1] - c[1]).map(([r]) => { const e = h('button', '', pic(r.out, 2), r.n > 1 ? h('b', '', String(r.n)) : null); e.type = 'button'; e.title = e.ariaLabel = ITEMS[r.out].name; e.onclick = () => { this.cur = r; paint(); right.scrollTop = 0; }; return [r, e]; }); grid.replaceChildren(...(rows.length ? rows.map(r => r[1]) : [h('p', '', this.only ? 'Nothing you can make right now.' : 'No recipe by that name.')])); [...tabs.children].forEach((t, i) => t.setAttribute('aria-pressed', String(i === this.tab))); if (!rows.some(r => r[0] === this.cur)) this.cur = b.guide && rows.some(r => r[0] === b.guide) ? b.guide : rows[0]?.[0] ?? null; paint(); };
    const e = (this.bookEl = h('div', 'rbook', h('div', 'rcover'), h('div', 'rpage rleft', h('div', 'rtools', find, this.free ? null : now), grid), right, tabs, shut)); e.setAttribute('role', 'dialog'); e.ariaLabel = 'Recipe book'; this.page = paint; this.el.append(h('div', 'rshade'), e); const shade = e.previousElementSibling as HTMLElement; shade.onclick = () => this.book(false); const gone = new MutationObserver(() => { if (!e.isConnected) { shade.remove(); gone.disconnect(); } }); gone.observe(this.el, { childList: true }); e.addEventListener('transitionend', () => {}); fill(); if (!isTouch()) (rows[0]?.[1] ?? shut).focus({ preventScroll: true }); if (this.lesson === 2) { this.lesson = 3; }
  }
  /** the right page: what it is, what it takes, and how it goes */
  private detail(box: HTMLElement, can: (r: Recipe) => boolean) {
    const r = this.cur; if (!r) { box.replaceChildren(h('p', 'rnote', 'An empty page. Even books run out.')); return; } const inv = this.room.g.save.inv, d = ITEMS[r.out], cost = costOf(r.cost), known = this.known(r), chip = (id: ItemId, n?: number) => { const c = h('i', '', pic(id, 1.5), n && n > 1 ? h('b', '', 'x' + n) : null); c.title = ITEMS[id].name; return c; };
    const need = h('div', 'rneed', ...cost.map(([id, n]) => { const k = this.free ? n : countItem(inv, id); return h('div', k >= n ? '' : 'no', pic(id, 1.5), h('span', '', ITEMS[id].name), h('b', '', this.free ? 'x' + n : `${k} / ${n}`)); }));
    let how: HTMLElement; if (r.at === 'hand' || r.at === 'table') { const p = plan(r); how = h('div', 'rplan', ...(Object.keys(p.at) as Key[]).map(k => { const c = chip(p.at[k]!, p.n[k]); c.style.gridArea = AREA[k]; return c; })); } else if (r.at === 'forge') { const c = craftOf(r), l = late(r); how = h('div', 'rsteps', h('div', '', h('small', '', 'Fire'), h('p', '', ...hot(r).map(([id]) => chip(id)))), h('div', '', h('small', '', c === 'anvil' ? 'Anvil' : c === 'form' ? 'Form' : 'Sand'), h('p', '', h('i', '', pic(r.out, 1.5)))), l.length ? h('div', '', h('small', '', 'Last'), h('p', '', ...l.map(([id]) => chip(id)))) : null); } else how = h('div', 'rsteps', h('div', '', h('small', '', fried(r) ? 'Pan, flip twice' : 'Pot, then stir'), h('p', '', ...cost.map(([id]) => chip(id)))));
    const show = button('btn gold', 'Show me', () => { const b = this.bench!; this.book(false); b.choose(r); }, 'hand'), acts = h('div', 'racts', show); if (known) { const most = () => Math.max(1, Math.min(99, ...cost.map(([id, n]) => Math.floor(countItem(inv, id) / n)))); for (const [t, n] of ([['Make', 1], ['x5', 5], ['Max', 0]] as const).slice(0, this.free ? 2 : 3)) { const b = button('btn' + (t === 'Make' ? '' : ' rsm'), t, () => { if (this.quick(r, n || most())) replay(box.querySelector('.rhead')!, 'made'); this.page(); }); b.classList.toggle('dim', !can(r)); b.dataset.quiet = '1'; acts.append(b); } }
    const had = (document.activeElement as HTMLElement)?.textContent; box.replaceChildren(h('div', 'rhead', pic(r.out, 3), h('div', '', h('h3', '', d.name + (r.n > 1 ? ` x${r.n}` : '')), h('p', '', d.desc))), need, how, acts, known ? '' : h('p', 'rnote', 'Make it once by hand, and the book can do it for you after that.')); if (had) [...acts.children].find(b => b.textContent === had && (b as HTMLElement).focus({ preventScroll: true }) === undefined);
  }

  /* ---------- the first time ---------- */
  private teach() {
    const q = LESSON[this.at], r = atStation(this.at).find(x => x.out === q.out)!, b = this.bench!; this.loan = { ...q.loan }; this.lesson = 1; b.teach = true; let i = 0; const veil = h('div', 'bveil'), skip = button('btn', 'Skip', () => { this.graduate(); veil.remove(); b.choose(null); }), next = button('btn gold', 'Next', () => step());
    const step = () => { if (i < q.intro.length) { this.line.textContent = q.intro[i++]; this.bubble.classList.remove('off'); this.bubble.classList.add('talk'); next.querySelector('span')!.textContent = i < q.intro.length ? 'Next' : 'Let us try'; return; } this.lesson = 4; veil.remove(); this.bubble.classList.remove('talk'); this.extra.replaceChildren(button('btn', 'Skip', () => { b.empty(); this.graduate(); b.choose(null); })); b.choose(r); };
    this.extra.replaceChildren(skip, next); queueMicrotask(() => { this.el?.insertBefore(veil, this.bubble); next.focus({ preventScroll: true }); }); step();
  }
  /** the piece is done: now the book */
  private finish() { const b = this.bench!; this.room.g.save.flags['l:bench_' + this.at] = 1; this.lesson = 2; b.teach = false; this.extra.replaceChildren(button('btn', 'Got it', () => this.graduate())); this.bubble.classList.remove('off'); b.beckon = true; const t = LESSON[this.at].end; setTimeout(() => { if (this.lesson === 2) this.line.textContent = t; }, 30); }
  private graduate() { const b = this.bench; this.room.g.save.flags['l:bench_' + this.at] = 1; this.lesson = 0; this.loan = {}; this.bubble.classList.remove('talk'); if (b) b.beckon = false; this.extra.replaceChildren(); if (b) { b.teach = false; if (!b.busy) { b.sort(); b.help(); } } }
  /** for tests */ get now() { return { bench: this.bench as Bench | null, lesson: this.lesson }; }
}
