import type * as THREE from 'three'; import { prologue } from './prologue'; import { DEFAULT_LOOK } from './looks';
import { filling } from './homestead';
import { mealText } from './stars';
import type { CaveSight } from './cavesight';
import { BIOME_NAME } from './world';
import { SEASONS, seasonAt } from './seasons';
// Everything on top of the 3D view: HUD, windows, dialogue, map, title. Pure DOM plus a few small canvases.
// uikit = small parts, uilayout = touch buttons, uititle = title screen, uicatalog = creative window, uimap = maps.
import './ui.css';
import { CORE_COLOR } from './api';
import type { ArmorId, SlotId, Brush, BuildState, CoreId, Game, ItemId, Line, Look, Offer, Recipe, Stack, Station, Structure, TitleChoice, UIApi, WorldInfo } from './api';
import { HOTBAR, ITEMS, RECIPES, addItem, addToSlots, canPay, costOf, countItem, exchange } from './items';
import { SETS, SLOTS4, SLOT_NAME, pieceId, pieceOf, setCount, wornDef } from './armor';
import { portrait } from './icons';
import { pic as icon } from './uiglyph';
import { WorldMap } from './uimap';
import { PadLayout } from './uilayout';
import { openTitle } from './uititle';
import { openCatalog } from './uicatalog';
import type { CheatKey, Cheats } from './uicatalog';
import { Slot, button, check, clamp, h, isTouch, keep, plural, range, recall, replay, seg, wait } from './uikit';
import type { Kid } from './uikit';

const FOCUS = 'button:not(:disabled),input,[tabindex="0"]';
const KIND: Record<string, string> = { material: 'Material', food: 'Food', block: 'To build with', armor: 'Armour', core: 'Core', weapon: 'Weapon', gear: 'Gear' };
const WCLASS: Record<string, string> = { sword: 'Sword, wide swings', dagger: 'Dagger, very quick', axe: 'Axe, fells trees', spear: 'Spear, long reach', bow: 'Bow, needs arrows', pick: 'Pickaxe, breaks rock' };
const STATION: Record<Station, [string, string, string]> = { hand: ['Handcraft', 'hand', ''], table: ['Workbench', 'table', 'Stand at a workbench to make this.'], forge: ['Forge', 'forge', 'Stand at a forge to make this.'], campfire: ['Campfire', 'campfire', 'Sit at a campfire to make this.'] };
const TIER = ['', 'Stone', 'Copper', 'Iron', 'Obsidian', 'Diamond', 'Extreme'];
/** what the Extreme weapons do, in place of their class */ const XKIND: Record<string, string> = { heatstrike: 'Forge hammer, builds heat', skyreach: 'Growing staff, freezes', ashura: 'Twin chain blades, build wrath', dawnpiercer: 'Bow of light, needs no arrows' };
const TABS: [string, string, (id: ItemId) => boolean][] = [
  ['All', 'star', () => true], ['Tools', 'pick', id => (['pick', 'axe'].includes(ITEMS[id].weapon ?? '') && ITEMS[id].tier !== 6) || id === 'rod' || id === 'whistle'], ['Weapons', 'sword', id => (ITEMS[id].kind === 'weapon' && (ITEMS[id].tier === 6 || !['pick', 'axe'].includes(ITEMS[id].weapon!))) || id === 'arrow'],
  ['Wear', 'shield', id => ITEMS[id].kind === 'armor' || id === 'glider'], ['Build', 'hammer', id => ITEMS[id].kind === 'block'], ['Food', 'apple', id => ITEMS[id].kind === 'food'], ['Light', 'core_ember', id => ITEMS[id].kind === 'core' || id === 'light_shard'],
];
const BRUSH: [Brush, string, string][] = [['single', 'One block', 'g_single'], ['paint', 'Paint: hold and drag', 'g_paint'], ['line', 'Line', 'g_line'], ['box', 'Box', 'g_box'], ['pick', 'Pick a block from the world', 'g_pick']];
const LEGEND: [string, string][] = [['beacon_lit', 'Lit beacon'], ['beacon', 'Dark beacon'], ['village', 'Village'], ['kingdom', 'Walled town'], ['camp', 'Camp'], ['ruin', 'Ruin'], ['cavemouth', 'Cave'], ['greattree', 'Great tree'], ['keep', 'Keep'], ['hotspring', 'Hot spring'], ['oasis', 'Oasis'], ['moonshrine', 'Moon shrine'], ['jungletemple', 'Temple'], ['stilts', 'Stilt post'], ['observatory', 'Observatory'], ['fairyring', 'Fairy ring'], ['crystalspire', 'Crystal spire'], ['caravan', 'Caravan'], ['treehouse', 'Treehouse'], ['wreck', 'Wreck'], ['giantbones', 'Old bones'], ['quest', 'Your quest'], ['point', 'You']];
const PLACE = BIOME_NAME;

interface Place { arr: (Stack | null)[]; i: number; slot: Slot }
interface Win { kind: string; el: HTMLElement; keys: string[]; /** cannot be closed, only answered */ lock?: boolean; refresh?: () => void; close?: () => void; key?: (e: KeyboardEvent) => boolean }

export class UI implements UIApi {
  /* ---------- hooks: all of these are set by the game ---------- */
  onSky: (() => void) | null = null; onJournal: (() => void) | null = null; onPower: (() => void) | null = null; onPowerNext: (() => void) | null = null; onOptions: (() => void) | null = null; saveText: (() => string) | null = null; loadText: ((s: string) => boolean) | null = null;
  /** jump to a burning beacon */ onTravel: ((beaconId: string) => void) | null = null;
  /** the bag, the belt or the armour changed */ onBag: (() => void) | null = null;
  /** the hero as dressed now, for the bag */ heroFace: (() => HTMLElement | null) | null = null;
  /** laptop app only: save and close the program */ onExit: (() => void) | null = null;
  /** save and go back to the title */ onQuit: (() => void) | null = null;
  /** opens the character editor; resolves with the look, or null when cancelled */ editLook: (() => Promise<Look | null>) | null = null;
  /** a small picture of a character for cards and the bag; without it everyone gets the old portrait */ lookFace: ((look: Look | null) => HTMLElement) | null = null;
  /** a small picture of a creature for the catalogue */ picture: ((id: string) => HTMLElement) | null = null;
  onBuild: ((k: 'brush' | 'undo' | 'redo' | 'catalog' | 'fly', v?: Brush) => void) | null = null;
  onPhoto: ((k: 'shoot' | 'zoom' | 'close', v?: number) => void) | null = null;
  onCheat: ((k: CheatKey, v: number | string | boolean) => void) | null = null;
  /** creative: go to any known place. Without it only beacons work, through onTravel. */ onTeleport: ((s: Structure) => void) | null = null;
  /** creative: jump to the nearest place of a kind, seen or not; wake = its lord rises too */ onWarp: ((kind: Structure['kind'], wake: boolean) => void) | null = null;
  cheats: Cheats = { time: 0.4, freeze: false, weather: 'clear', monsters: false, elite: false };
  options = { shake: true, glow: true, rows: 270, zoom: 0.85, /** camera drag: speed, and the other way round */ turn: 1, flip: false, /** see less far when the device cannot keep up */ steady: true, /** how far the land is drawn */ range: ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 4 ? 2 : 4, /** chunks around the hero drawn in full detail */ near: ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 4 ? 2 : matchMedia('(pointer:coarse)').matches ? 3 : 5 };

  private root = h('div'); private win: Win | null = null; private layer: HTMLElement | null = null; private talking: { key: (code: string) => void; stop: () => void } | null = null; private showing: { next: () => void } | null = null; private titleEl: (HTMLElement & { back?: () => void }) | null = null; private photoEl: HTMLElement | null = null;
  // HUD pieces
  private food = h('div', 'belly', icon('moon_stew', 1), h('i', '', h('b')));
  /** How full the stomach is, 0..100; null hides it. */
  belly(v: number | null) { const e = this.food, q = v === null ? -1 : Math.round(v / 4); if (this.fedWas === q) return; this.fedWas = q; e.hidden = v === null; if (v === null) return; (e.lastElementChild!.firstElementChild as HTMLElement).style.width = v + '%'; e.classList.toggle('low', v < 20); e.classList.toggle('well', v >= 60); e.title = v >= 60 ? 'Well fed: you heal, breathe and work a little better' : v < 20 ? 'Hungry: you heal slowly' : 'Neither full nor hungry'; }
  private fedWas = -2; /** set by game.ts: eats one, false when there is no need */ onEat: ((id: ItemId) => boolean) | null = null;
  private hearts = h('div', 'hearts'); private sta = h('div', 'sta full', h('i')); private gau = h('div', 'gau', h('i')); private gauK = -2; private coins = h('div', 'coins', icon('coin', 1.25), h('b', '', '0')); private questEl = h('div', 'quest'); private toasts = h('div', 'toasts');
  private mini = h('canvas'); private orb = h('div', 'orb'); private orbKind = ''; private placeEl = h('div', 'place'); private clockEl = h('div', 'clock'); private boss = h('div', 'boss', h('h3'), h('div', 'bar', h('u'), h('i'))); private bannerEl = h('div', 'banner', h('h2'), h('p'));
  private sayEl = h('div', 'say'); private promptEl = h('div', 'prompt'); private pickEl = h('div', 'pick'); private hot = h('div', 'hot'); private hotSlots: Slot[] = []; private vig = h('div', 'vig'); private lvl = h('button', 'lvl', h('b'), h('i')); private pow = h('button', 'pow'); private powIcon = ''; private edge = h('div', 'edge', h('div', 'arrow'), h('span')); private pinged: { x: number; z: number; label: string; icon?: string } | null = null; private lvlKey = ''; private fadeEl = h('div', 'fade');
  private bar = h('div', 'buildbar hud-a'); private barKey = ''; private noteEl = h('div', 'bnote'); private brushEls: HTMLButtonElement[] = []; private bb: Record<string, HTMLButtonElement> = {}; private catBtn = button('btn catbtn', 'Catalogue', () => { if (!this.open) this.catalog(); }, 'g_catalog', 1.25);
  // last shown values, so update() touches the DOM only on change
  private was = { hp: -1, max: -1, sta: -1, coin: -1, sel: -1, held: '?', place: '', clock: '', way: 999, dist: '', prompt: '' as string | null, orb: -1, touch: false, creative: false, act: '' };
  private target: { x: number; z: number } | null = null; private way: HTMLElement | null = null; private distEl: HTMLElement | null = null; private slow = 0; private tick = 0; private sayTimer = 0; private pickTimer = 0; private bannerTimer = 0; private volSet = false;
  private wmap: WorldMap; private places = new WeakMap<Element, Place>(); private enter = new WeakMap<Element, () => void>(); private layout: PadLayout;

  constructor(private g: Game) {
    document.getElementById('legacy')?.remove(); document.getElementById('ui')?.remove(); this.root.id = 'ui'; this.wmap = new WorldMap(g);
    this.sayEl.setAttribute('role', 'status'); this.questEl.hidden = this.promptEl.hidden = this.coins.hidden = this.bar.hidden = this.noteEl.hidden = true; this.toasts.setAttribute('aria-live', 'polite');
    const mini = h('button', 'mini', this.mini, this.orb); mini.type = 'button'; mini.ariaLabel = 'Open the map'; mini.onclick = () => { if (!this.open) this.map(); }; this.mini.width = this.mini.height = 128;
    for (let i = 0; i < HOTBAR; i++) { const s = new Slot(() => this.inv.slots[i], `Empty belt pocket ${i + 1}`, i + 1); s.el.tabIndex = -1; s.el.style.setProperty('--sag', String((i - 3.5) ** 2)); s.el.onclick = () => { this.inv.sel = i; this.touchInv(); s.el.blur(); }; this.hotSlots.push(s); this.hot.append(s.el); }
    this.hot.append(this.pickEl, this.gau); this.gau.hidden = true;
    this.root.append(this.vig, this.bannerEl,
      h('div', 'tl hud-a', h('div', 'vitals', this.lvl, h('div', 'vcol', this.hearts, h('div', 'vrow', this.food, this.coins, this.sta))), this.catBtn, this.questEl, this.toasts), h('div', 'tr hud-a', mini, this.placeEl, this.clockEl),
      this.boss, h('div', 'msgs hud-a', this.sayEl, this.promptEl, this.noteEl), this.bar, this.hot, this.pow, this.edge, this.fadeEl);
    this.lvl.type = this.pow.type = 'button'; this.lvl.ariaLabel = 'Open your sky'; this.pow.ariaLabel = "Lumi's power"; this.lvl.hidden = this.pow.hidden = this.edge.hidden = true; this.lvl.onclick = () => { if (!this.open) this.onSky?.(); this.lvl.blur(); };
    let held = 0; const next = () => { held = 0; this.onPowerNext?.(); };
    this.pow.onpointerdown = e => { e.preventDefault(); if (this.open) return; if (e.button) { this.onPowerNext?.(); return; } clearTimeout(held); held = window.setTimeout(next, 420); }; this.pow.onpointerup = () => { if (!held) return; clearTimeout(held); held = 0; if (!this.open) this.onPower?.(); }; this.pow.onpointercancel = () => { clearTimeout(held); held = 0; }; this.pow.oncontextmenu = e => e.preventDefault();
    for (const e of [this.pow, this.edge, this.hot, this.boss]) e.classList.add('hud-a'); const o = recall<Partial<UI['options']>>('solace.options'); if (o && typeof o === 'object') { Object.assign(this.options, o); if (o.steady === undefined && this.options.range === 3) this.options.range = 4; } // the view got longer in 4.3
    this.makeBar(); document.body.append(this.root); this.layout = new PadLayout(this.root, this.pow); this.layout.apply();
    for (const [id, ic, k] of [['bAct', 'g_fist', 2.5], ['bUse', 'hand', 2], ['bJump', 'jump', 2], ['bDash', 'dodge', 2], ['bBag', 'bag', 1.75], ['bMap', 'map', 1.75], ['bPause', 'g_more', 1.75], ['bBuildUp', 'g_up', 2], ['bBuildDown', 'g_down', 2]] as const) document.getElementById(id)?.replaceChildren(icon(ic, k));
    const pause = document.getElementById('bPause'); if (pause) pause.onclick = () => { if (!this.open) this.pauseMenu(); };
    // the game listens on the canvas and on window: presses that start on the UI stop here
    for (const n of ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'contextmenu'] as const) this.root.addEventListener(n, e => { if (n === 'pointerdown') this.g.sound?.resume?.(); e.stopPropagation(); if (n === 'contextmenu') e.preventDefault(); }, { passive: n !== 'contextmenu' });
    this.root.addEventListener('click', e => { const b = (e.target as Element).closest?.('button'); if (b && !b.dataset.quiet) this.g.sfx('click', 0.5); });
    addEventListener('keydown', e => this.onKey(e), true);
    addEventListener('resize', () => { this.wmap.resize(); });
  }
  /** set by game.ts: what is known of the tunnels around the hero */ cave: CaveSight | null = null;
  private get inv() { return this.g.save.inv; }
  get open() { return !!(this.win || this.talking || this.showing || this.titleEl || this.photoEl || this.layout?.open); }
  /** Heat and Wrath: a bar over the belt while such a weapon is in hand; set by game.ts */ gauge: (() => { k: number; color: string; name: string; full: boolean } | null) | null = null;
  private drawGauge() { const q = this.gauge?.() ?? null, k = q ? Math.round(clamp(q.k, 0, 1) * 50) / 50 + (q.full ? 1 : 0) : -1; if (k === this.gauK) return; this.gauK = k; this.gau.hidden = !q; if (!q) return; this.gau.dataset.name = q.name; this.gau.style.setProperty('--c', q.color); this.gau.classList.toggle('full', q.full); (this.gau.firstChild as HTMLElement).style.transform = `scaleX(${clamp(q.k, 0, 1)})`; }
  private sync() { document.body.classList.toggle('ui-open', this.open); }
  /** Slots changed behind the game's back: taking nothing makes it look at the hand and armour again. */
  private touchInv() { this.onBag?.(); this.refresh(); }

  /* ================= HUD ================= */
  update(dt: number) {
    const g = this.g, w = this.was;
    if (!this.volSet && g.sound) { this.volSet = true; const v = recall<{ music: number; effects: number }>('solace.volume'); if (v) { g.sound.music = +v.music; g.sound.effects = +v.effects; } }
    if (g.hp !== w.hp || g.maxHp !== w.max) this.drawHearts();
    const st = Math.round(clamp(g.stamina, 0, 1) * 60) / 60; if (st !== w.sta) { w.sta = st; (this.sta.firstChild as HTMLElement).style.transform = `scaleX(${st})`; this.sta.classList.toggle('full', st >= 1); this.sta.classList.toggle('out', st < 0.2); }
    this.drawGauge(); if (this.inv.sel !== w.sel) this.drawHot();
    if (this.target && this.way) this.drawWay(); this.drawEdge();
    this.wmap.follow(dt);
    if ((this.tick -= dt) <= 0) { this.tick = 0.12; if (!this.titleEl && !this.win) this.wmap.drawMini(this.mini, this.target, this.pinged, this.cave); }
    if ((this.slow -= dt) <= 0) { this.slow = 0.3; this.drawPlace(); }
    if (this.win?.kind === 'map') this.wmap.stepBig(this.target);
  }
  refresh() { this.drawHearts(); this.drawHot(); this.win?.refresh?.(); }
  private drawHearts() {
    const g = this.g, w = this.was, hp = Math.ceil(g.hp), max = Math.ceil(g.maxHp / 2); if (hp === w.hp && g.maxHp === w.max) return;
    const kinds = Array.from({ length: max }, (_, i) => (hp >= i * 2 + 2 ? 'heart' : hp === i * 2 + 1 ? 'heart_half' : 'heart_empty')), old = [...this.hearts.children] as HTMLElement[];
    kinds.forEach((k, i) => { if (old[i]?.dataset.k === k) return; const c = icon(k, 1.5); c.dataset.k = k; if (w.hp >= 0) c.classList.add('pop'); if (old[i]) old[i].replaceWith(c); else this.hearts.append(c); }); old.slice(max).forEach(e => e.remove());
    const low = g.hp > 0 && g.hp <= Math.max(2, g.maxHp * 0.25); this.hearts.classList.toggle('low', low); this.vig.classList.toggle('low', low);
    this.hearts.setAttribute('role', 'img'); this.hearts.ariaLabel = `${hp / 2} of ${max} hearts`; w.hp = hp; w.max = g.maxHp;
    if (hp !== g.hp) w.hp = g.hp;
  }
  private drawHot() {
    const w = this.was, inv = this.inv, s = inv.slots[inv.sel], key = s ? s.id + (s.core ?? '') : '', coin = countItem(inv, 'coin');
    this.hotSlots.forEach((q, i) => { q.paint(); q.el.classList.toggle('sel', i === inv.sel); q.el.ariaPressed = String(i === inv.sel); });
    if (key !== w.held || w.sel !== inv.sel) {
      if (s && w.sel >= 0) { this.pickEl.textContent = ITEMS[s.id]?.name ?? ''; this.pickEl.style.setProperty('--at', String((inv.sel + 0.5) / HOTBAR)); this.pickEl.classList.add('on'); clearTimeout(this.pickTimer); this.pickTimer = window.setTimeout(() => this.pickEl.classList.remove('on'), 1800); } else if (!s) this.pickEl.classList.remove('on');
      w.held = key; w.sel = inv.sel; this.drawAct(s);
    }
    if (coin !== w.coin) { this.coins.hidden = !coin; this.coins.lastChild!.textContent = String(coin); if (coin > w.coin && w.coin >= 0) replay(this.coins, 'pop'); w.coin = coin; }
  }
  /** The big button shows what it will do with the thing in your hand. */
  private drawAct(s: Stack | null) {
    const b = document.getElementById('bAct'), d = s && ITEMS[s.id]; if (!b) return;
    const [verb, ic]: [string, string] = !s || !d ? ['Hit', 'g_fist'] : d.kind === 'food' ? ['Eat', s.id] : d.kind === 'block' ? ['Place', s.id] : s.id === 'watering_can' ? ['Water', s.id] : s.id === 'rod' ? ['Cast', s.id] : s.id === 'whistle' ? ['Call', s.id] : d.weapon ? [{ pick: 'Dig', axe: 'Chop', bow: 'Shoot', spear: 'Thrust', dagger: 'Stab', sword: 'Swing' }[d.weapon], s.id] : ['Hit', 'g_fist'];
    const k = verb + ic; if (k === this.was.act) return; this.was.act = k; b.replaceChildren(icon(ic, 2.5), h('span', '', verb)); b.ariaLabel = verb;
  }
  /** Set by the dream: its own name and floor instead of place and clock. */ dreamAt: string | null = null;
  private drawPlace() {
    const g = this.g, w = this.was; document.body.classList.toggle('dreaming', !!this.dreamAt);
    if (w.creative !== !!g.creative) { w.creative = !!g.creative; this.root.classList.toggle('creative', w.creative); }
    if (w.touch !== isTouch()) { w.touch = isTouch(); w.prompt = null; }
    if (this.dreamAt) { if (w.place !== 'dream') { w.place = 'dream'; this.placeEl.textContent = 'The Deep Dream'; } if (w.clock !== this.dreamAt) this.clockEl.textContent = w.clock = this.dreamAt; return; }
    const p = g.hero.pos, name = this.where(); if (name !== w.place) { this.placeEl.textContent = w.place = name; this.placeEl.classList.toggle('long', name.length > 15); } void p;
    const m = Math.floor((g.time % 1) * 144) * 10, clock = `${seasonAt(g.day).s.id === g.season ? `${seasonAt(g.day).s.name} ${1 + Math.floor(seasonAt(g.day).into)}` : SEASONS.find(q => q.id === g.season)?.name ?? ''}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (clock !== w.clock) this.clockEl.textContent = w.clock = clock;
    const k = Math.floor(g.time * 192); if (k !== w.orb) { // sun and moon climb over the rim of the minimap
      w.orb = k; const a = (g.time - 0.25) * Math.PI * 2, day = Math.sin(a) > -0.05, b = day ? a : a - Math.PI, kind = day ? 'sun' : 'moon'; if (kind !== this.orbKind) { this.orbKind = kind; this.orb.replaceChildren(icon(kind, 1.5)); } this.orb.style.setProperty('--x', (50 - Math.cos(b) * 50).toFixed(1) + '%'); this.orb.style.setProperty('--y', (50 - Math.sin(b) * 50).toFixed(1) + '%');
    }
  }
  /** where the hero fell with everything (remains.ts) */ bodies: () => { x: number; z: number }[] = () => []; /** boats left on the water */ boats: () => { x: number; z: number; icon?: string }[] = () => [];
  private where() { const g = this.g, p = g.hero.pos; return this.wmap.near(g.world.structures?.(p.x, p.z, 40) ?? []) ?? (g.underground > 0.5 ? 'The Underways' : g.world.sea(p.x, p.z) > 0.3 && g.world.genHeight(Math.floor(p.x), Math.floor(p.z)) < 13 ? 'The Long Water' : PLACE[g.world.biome(Math.floor(p.x), Math.floor(p.z))]); }
  private drawWay() {
    const g = this.g, t = this.target!, dx = t.x - g.hero.pos.x, dz = t.z - g.hero.pos.z, d = Math.hypot(dx, dz), y = g.view.yaw, sx = dx * Math.cos(y) - dz * Math.sin(y), sy = dx * Math.sin(y) + dz * Math.cos(y);
    const deg = Math.round((Math.atan2(sy, sx) * 180) / Math.PI / 5) * 5, txt = d < 4 ? 'here' : Math.round(d) + ' m';
    if (deg !== this.was.way) { this.was.way = deg; this.way!.style.transform = `rotate(${deg}deg)`; } if (txt !== this.was.dist) this.distEl!.textContent = this.was.dist = txt;
  }
  quest(title: string | null, text = '', target: { x: number; z: number } | null = null, tips?: { text: string; ok: boolean }[], quiet = false) {
    this.questEl.hidden = !title; this.target = title ? target : null; this.way = null; if (!title) return;
    const kids: Kid[] = []; this.was.way = 999; this.was.dist = '';
    if (target) { this.way = icon('point', 1.25); this.distEl = h('span'); kids.push(h('div', 'way', h('div', 'compass', this.way), this.distEl)); } else kids.push(h('div', 'way', h('div', 'compass', icon('quest', 1.25))));
    this.questEl.replaceChildren(...(kids as Node[]), h('div', '', h('h3', '', title), text ? h('p', '', text) : null, tips?.length ? h('ul', 'tips', ...tips.map(q => h('li', q.ok ? 'ok' : '', q.text))) : null)); if (!quiet) replay(this.questEl, 'pulse'); if (target) this.drawWay();
  }
  toast(text: string, id?: ItemId) {
    const m = /^\+(\d+) (.+)$/.exec(text), key = m ? m[2] : text, n = m ? +m[1] : 1;
    let t = [...this.toasts.children].find(e => (e as HTMLElement).dataset.k === key && !e.classList.contains('bye')) as HTMLElement | undefined;
    if (t) { t.dataset.n = String(+t.dataset.n! + n); t.lastChild!.textContent = m ? `+${t.dataset.n} ${key}` : `${key} (${t.dataset.n})`; replay(t, 'pop'); }
    else { t = h('div', 'toast', id ? icon(id, 1.25) : null, h('span', '', text)); t.dataset.k = key; t.dataset.n = String(n); this.toasts.append(t); while (this.toasts.children.length > 5) this.toasts.firstChild!.remove(); }
    const el = t; clearTimeout(+(el.dataset.t ?? 0)); el.dataset.t = String(setTimeout(() => { el.classList.add('bye'); setTimeout(() => el.remove(), 260); }, 2800));
  }
  banner(title: string, sub = '') { this.bannerEl.children[0].textContent = title; this.bannerEl.children[1].textContent = sub; replay(this.bannerEl, 'on'); clearTimeout(this.bannerTimer); this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove('on'), 3400); }
  say(text: string, secs = 4) {
    const m = /^([A-Z][\w' ]{1,18}): (.+)$/s.exec(text); this.sayEl.replaceChildren(...(m ? [h('div', 'mug', portrait(m[1], 1.25)), h('span', '', m[2])] : [h('span', '', text)])); this.sayEl.classList.toggle('plain', !m); replay(this.sayEl, 'on');
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => this.sayEl.classList.remove('on'), secs * 1000);
  }
  bossBar(name: string | null, frac = 1) {
    this.boss.classList.toggle('on', !!name); if (!name) return; if (this.boss.firstChild!.textContent !== name) this.boss.firstChild!.textContent = name;
    this.boss.classList.toggle('good', /beacon/i.test(name)); const s = `scaleX(${clamp(frac, 0, 1)})`; for (const e of this.boss.lastElementChild!.children) (e as HTMLElement).style.transform = s;
  }
  prompt(text: string | null) {
    if (text === this.was.prompt) return; this.was.prompt = text; this.promptEl.hidden = !text; const use = document.getElementById('bUse'); use?.classList.toggle('lit', !!text); if (use) use.ariaLabel = text ?? 'Interact'; if (!text) return;
    const m = /^(\S)\s{2,}(.+)$/.exec(text); this.promptEl.replaceChildren(isTouch() ? icon('hand', 1.25) : h('kbd', '', m ? m[1] : 'F'), m ? m[2] : text);
  }
  icon(id: string, scale = 2) { return icon(id, scale); }
  window(kind: string, title: string, cls: string, keys: string[], ...body: (Node | string)[]) { const w = this.show(kind, title, cls, keys, ...body); if (kind === 'sky') this.headButton(button('btn', 'Journal', () => this.onJournal?.(), 'journal')); if (kind === 'journal') this.headButton(button('btn', 'Sky', () => this.onSky?.(), 'star')); return w; }
  ping(at: { x: number; z: number; label: string; icon?: string } | null) { if (!at) { this.pinged = null; this.edge.hidden = true; return; } if (!this.pinged || this.pinged.label !== at.label) this.edge.lastChild!.textContent = at.label; this.pinged = at; }
  /** An arrow on a wide ring around the hero, pointing at something worth walking to. */
  private drawEdge() {
    const q = this.pinged; if (!q) return; const g = this.g, dx = q.x - g.hero.pos.x, dz = q.z - g.hero.pos.z, d = Math.hypot(dx, dz); this.edge.hidden = d < 9; if (d < 9) return; const y = g.view.yaw, sx = dx * Math.cos(y) - dz * Math.sin(y), sy = (dx * Math.sin(y) + dz * Math.cos(y)) * 0.73, a = Math.atan2(sy, sx), rx = Math.min(innerWidth * 0.36, 430), ry = Math.min(innerHeight * 0.3, 250);
    this.edge.style.transform = `translate(${Math.round(innerWidth / 2 + Math.cos(a) * rx)}px,${Math.round(innerHeight / 2 + Math.sin(a) * ry)}px)`; (this.edge.firstChild as HTMLElement).style.transform = `rotate(${a}rad)`; const t = `${q.label}, ${Math.round(d)} m`; if (this.edge.lastChild!.textContent !== t) this.edge.lastChild!.textContent = t;
  }
  meter(p: { icon: string; frac: number; cost: string } | null, level: number, xp: number, points: number) {
    const k = `${level}|${Math.round(xp * 60)}|${points}`; if (k !== this.lvlKey) { this.lvlKey = k; this.lvl.hidden = false; (this.lvl.firstChild as HTMLElement).textContent = String(level); this.lvl.style.setProperty('--x', xp * 360 + 'deg'); this.lvl.classList.toggle('up', points > 0); const t = this.lvl.lastChild as HTMLElement; t.textContent = points > 0 ? String(points) : ''; this.lvl.ariaLabel = `Level ${level}. ${points > 0 ? plural(points, 'star') + ' to light. ' : ''}Open your sky`; this.lvl.title = 'Your sky'; }
    this.pow.hidden = !p; if (!p) return; if (p.icon !== this.powIcon) { this.powIcon = p.icon; this.pow.replaceChildren(icon(p.icon, 2), h('em', '', 'Q')); } const f = Math.floor(Math.min(1, p.frac) * 48) / 48, s = `${f * 360}deg`; if (this.pow.style.getPropertyValue('--f') !== s) { this.pow.style.setProperty('--f', s); this.pow.classList.toggle('full', f >= 1); }
  }
  deed(name: string, ic: string, pay: [ItemId, number]) { const e = h('div', 'deedpop px hud-a', h('div', 'seal', icon(ic, 2)), h('div', '', h('small', '', 'Deed done'), h('b', '', name)), h('span', '', icon(pay[0], 1.5), String(pay[1]))); this.root.querySelectorAll('.deedpop').forEach(q => q.remove()); this.root.append(e); setTimeout(() => e.classList.add('bye'), 3800); setTimeout(() => e.remove(), 4300); }
  hurt() { replay(this.vig, 'hit'); replay(this.hearts, 'shake'); }

  /* ================= building, photos ================= */
  private makeBar() {
    const mk = (id: string, label: string, ic: string, go: () => void) => { const b = button('tool sq', label, go, ic, 1.5); b.tabIndex = -1; b.addEventListener('click', () => b.blur()); this.bb[id] = b; return b; }, box = h('div', 'brushes');
    this.brushEls = BRUSH.map(([k, t, ic]) => { const b = button('tool sq', t, () => { this.bar.classList.remove('fan'); this.onBuild?.('brush', k); b.blur(); }, ic, 1.5); b.tabIndex = -1; return b; }); box.append(...this.brushEls);
    this.bar.append(mk('now', 'Choose a brush', 'g_single', () => this.bar.classList.toggle('fan')), box, mk('undo', 'Undo', 'g_undo', () => this.onBuild?.('undo')), mk('redo', 'Redo', 'g_redo', () => this.onBuild?.('redo')), mk('fly', 'Fly', 'g_fly', () => this.onBuild?.('fly')), mk('cat', 'Catalogue', 'g_catalog', () => { if (this.onBuild) this.onBuild('catalog'); else this.catalog(); })); this.bb.now.classList.add('now');
  }
  build(s: BuildState | null) {
    const key = s ? `${s.creative}|${s.brush}|${s.flying}|${s.canUndo}|${s.canRedo}|${s.note}` : ''; if (key === this.barKey) return; this.barKey = key; document.body.classList.toggle('flying', !!s?.flying); document.body.classList.toggle('building', !!s); this.bar.hidden = !s; this.noteEl.hidden = !s?.note; if (!s) { this.bar.classList.remove('fan'); return; }
    this.noteEl.textContent = s.note; const at = BRUSH.findIndex(b => b[0] === s.brush); this.brushEls.forEach((b, i) => b.setAttribute('aria-pressed', String(i === at))); const now = this.bb.now; if (now.dataset.b !== s.brush) { now.dataset.b = s.brush; now.replaceChildren(icon(BRUSH[Math.max(0, at)][2], 1.5)); }
    this.bb.undo.disabled = !s.canUndo; this.bb.redo.disabled = !s.canRedo; this.bb.fly.hidden = this.bb.cat.hidden = !s.creative; this.bb.fly.setAttribute('aria-pressed', String(s.flying));
  }
  photo(on: boolean) {
    if (!on) { if (!this.photoEl) return; this.photoEl.remove(); this.photoEl = null; document.body.classList.remove('photo'); this.sync(); this.refresh(); return; }
    this.closeAll(); this.photoEl?.remove(); document.body.classList.add('photo'); const flash = h('div', 'phflash');
    const shoot = button('shutter', 'Take the photo', () => { replay(flash, 'on'); this.onPhoto?.('shoot'); }, 'g_camera', 2); shoot.classList.add('sq'); shoot.replaceChildren(h('i')); shoot.title = 'Take the photo';
    const out = () => { this.photo(false); this.onPhoto?.('close'); }, z = range('Zoom', 0.4, 1.6, 0.05, this.options.zoom, v => `${v.toFixed(2)}x`, v => this.onPhoto?.('zoom', v));
    this.photoEl = h('div', 'photoui', h('div', 'phframe'), flash, h('div', 'phbar', h('div', 'phzoom', icon('g_minus', 1.25), z, icon('g_plus', 1.25)), shoot, button('btn sq', 'Close', out, 'close'))); this.root.insertBefore(this.photoEl, this.fadeEl); this.prompt(null); this.sync(); shoot.focus({ preventScroll: true });
  }
  catalog() {
    openCatalog({ g: this.g, cheats: this.cheats, picture: this.picture, touchInv: () => this.touchInv(), say: t => this.toast(t), places: () => this.wmap.known().filter(s => !!this.onTeleport || this.wmap.isLit(s)),
      cheat: (k, v) => { if (k !== 'spawn' && k !== 'animal' && k !== 'boss' && k !== 'banish') (this.cheats as unknown as Record<string, unknown>)[k] = v; this.onCheat?.(k, v); }, warp: (k, wake) => { this.shut(); this.onWarp?.(k, wake); }, travel: s => { this.shut(); if (this.onTeleport) this.onTeleport(s); else this.onTravel?.(s.id); },
      open: (title, cls, body, key, refresh) => { const w = this.show('catalog', title, cls, ['KeyC'], ...body); w.key = key; w.refresh = refresh; } });
  }

  /* ================= windows ================= */
  private show(kind: string, title: string, cls: string, keys: string[], ...body: Kid[]): Win {
    this.shut(true); const head = h('header', '', h('h2', '', title)), el = h('section', `win px ${cls}`, head, ...body); el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.ariaLabel = title;
    head.append(button('btn sq shut', 'Close', () => this.shut(), 'close'));
    this.layer = h('div', 'layer', el); this.layer.addEventListener('pointerdown', e => { if (e.target === this.layer && !this.win?.lock) this.shut(); }); this.root.insertBefore(this.layer, this.fadeEl);
    this.win = { kind, el, keys }; this.g.sfx('open', 0.6); this.prompt(null); this.sync(); el.focus({ preventScroll: true }); return this.win;
  }
  /** Put a button into the window's title row, before the close button. */
  private headButton(b: HTMLElement) { this.win!.el.querySelector('header')!.lastChild!.before(b); }
  private shut(silent = false) { const w = this.win; if (!w) return; this.win = null; w.close?.(); this.layer?.remove(); this.layer = null; (document.activeElement as HTMLElement)?.blur?.(); if (!silent) this.g.sfx('close', 0.6); this.sync(); this.refresh(); }
  closeAll() { this.shut(); this.talking?.stop(); }

  choose(title: string, sub: string, cards: { icon: string; name: string; text: string; tone?: string }[], out?: string): Promise<number> {
    return new Promise(done => {
      let k = -1; const row = h('div', 'boons', ...cards.map((c, i) => { const b = h('button', 'boon ' + (c.tone || ''), h('div', 'seal', icon(c.icon, 3)), h('h4', '', c.name), h('p', '', c.text)); b.type = 'button'; b.style.animationDelay = i * 70 + 'ms'; b.onclick = () => { k = i; this.shut(true); }; return b; })), w = this.show('choose', title, 'choosewin', [], h('p', 'note', sub), row); w.lock = true; w.key = e => e.code === 'Escape'; w.el.querySelector('header .shut')?.remove();
      if (out) w.el.append(button('btn', out, () => { k = -1; this.shut(); }, 'exit')); w.close = () => done(k); (row.firstChild as HTMLElement)?.focus({ preventScroll: true });
    });
  }

  /* ---------- slots you can move things between ---------- */
  private carry: { from: Place | null } | null = null; private onPick: ((p: Place | null) => void) | null = null; private quick: ((p: Place) => void) | null = null; private grids: Place[] = [];
  private startSlots(onPick: (p: Place | null) => void, quick: (p: Place) => void) { this.carry = { from: null }; this.onPick = onPick; this.quick = quick; this.grids = []; }
  private endSlots() { this.carry = null; this.onPick = this.quick = null; this.grids = []; document.querySelectorAll('.ghost').forEach(e => e.remove()); }
  private place(arr: (Stack | null)[], i: number, hot = false): HTMLElement {
    const slot = new Slot(() => arr[i], 'Empty slot'), p: Place = { arr, i, slot }, el = slot.el; el.dataset.quiet = '1'; if (hot) el.classList.add('hotrow'); this.places.set(el, p); this.grids.push(p);
    let ghost: HTMLElement | null = null, sx = 0, sy = 0, id = -1, dragged = false, held = true, wait = 0;
    el.addEventListener('touchmove', e => { if (held && arr[i]) e.preventDefault(); }, { passive: false }); // only a held slot drags; a swipe scrolls
    el.onpointerdown = e => { if (e.button !== 0) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dragged = false; held = e.pointerType !== 'touch'; clearTimeout(wait); if (!held) wait = window.setTimeout(() => (held = true), 250); el.setPointerCapture(id); };
    el.onpointermove = e => { if (e.pointerId !== id) return; if (!held) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 7) clearTimeout(wait); return; } if (!ghost && arr[i] && Math.hypot(e.clientX - sx, e.clientY - sy) > 7) { dragged = true; ghost = icon(arr[i]!.id, 3); ghost.classList.add('ghost'); this.root.append(ghost); el.classList.add('from'); this.pick(null); } if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; } };
    const end = (e: PointerEvent, drop: boolean) => { if (e.pointerId !== id) return; id = -1; clearTimeout(wait); if (!ghost) return; ghost.remove(); ghost = null; el.classList.remove('from'); const t = drop ? document.elementFromPoint(e.clientX, e.clientY)?.closest('.slot,.wear,.face') : null; if (!t || t === el) return; const to = this.places.get(t); if (to) this.move(p, to); else if (t.classList.contains('armor') || t.classList.contains('wear')) this.wear(p); };
    el.onpointerup = e => end(e, true); el.onpointercancel = e => end(e, false);
    el.onclick = e => { if (dragged) { dragged = false; return; } if (e.shiftKey) this.quick?.(p); else this.tap(p); };
    el.oncontextmenu = () => this.split(p); el.onfocus = () => { if (!this.carry?.from) this.onPick?.(p); };
    return el;
  }
  private pick(p: Place | null) { if (this.carry) this.carry.from = p; for (const q of this.grids) q.slot.el.classList.toggle('sel', q === p); this.onPick?.(p); }
  /** First tap picks a stack up, the second tap puts it down. */
  private tap(p: Place) { const from = this.carry?.from; if (!from) { if (p.arr[p.i]) { this.g.sfx('click', 0.4); this.pick(p); } else this.onPick?.(p); return; } if (from === p) this.pick(null); else this.move(from, p); }
  private move(a: Place, b: Place) {
    const s = a.arr[a.i], t = b.arr[b.i]; if (!s) return this.pick(null);
    const max = ITEMS[s.id].stack; if (t && t.id === s.id && !t.core && !s.core && t.n < max) { const k = Math.min(s.n, max - t.n); t.n += k; s.n -= k; if (s.n <= 0) a.arr[a.i] = null; } else { a.arr[a.i] = t; b.arr[b.i] = s; }
    this.g.sfx('equip', 0.4); this.pick(null); this.onPick?.(b); this.touchInv();
  }
  private split(p: Place) { const s = p.arr[p.i], j = s ? p.arr.findIndex(q => !q) : -1; if (!s || s.n < 2 || j < 0) return this.g.sfx('deny', 0.5); const k = Math.floor(s.n / 2); s.n -= k; p.arr[j] = { id: s.id, n: k }; this.g.sfx('click', 0.5); this.pick(null); this.onPick?.(p); this.touchInv(); }
  /** Put one piece on; whatever was there goes back to the same pocket. */
  private wear(p: Place) { const s = p.arr[p.i], q = pieceOf(s?.id); if (!s || !q) return this.g.sfx('deny', 0.5); const w = this.inv.worn, old = w[q.slot]; w[q.slot] = s.id as ArmorId; p.arr[p.i] = old ? { id: old, n: 1 } : null; this.g.sfx('equip'); this.pick(null); this.touchInv(); }
  /** Every piece of this set that is in the bag, all at once. */
  private suitUp(id: ItemId) { const q = pieceOf(id), a = this.inv.slots; if (!q) return; for (const s of SLOTS4) { const want = pieceId(q.set, s), i = a.findIndex(z => z?.id === want); if (this.inv.worn[s] === want || i < 0) continue; const old = this.inv.worn[s]; this.inv.worn[s] = want; a[i] = old ? { id: old, n: 1 } : null; } this.g.sfx('equip'); this.pick(null); this.touchInv(); }
  private spare(id: ItemId) { const q = pieceOf(id); return q ? SLOTS4.filter(s => this.inv.worn[s] !== pieceId(q.set, s) && this.inv.slots.some(z => z?.id === pieceId(q.set, s))).length : 0; }
  /** Move a whole stack to another list, filling matching stacks first. */
  private send(p: Place, to: (Stack | null)[], from = 0): boolean { const s = p.arr[p.i]; if (!s) return false; const left = addToSlots(to, s.id, s.n, s.core ?? null, from), moved = left < s.n; if (left > 0) s.n = left; else p.arr[p.i] = null; return moved; }
  /** The parchment tag that describes one thing. */
  private card(p: Place | null, into: HTMLElement, acts: (s: Stack, p: Place) => Kid[]) {
    const s = p?.arr[p.i]; into.classList.toggle('empty', !s); if (!s || !p) { into.replaceChildren(h('p', '', isTouch() ? 'Tap an item, then tap where it should go. Or hold, then drag.' : 'Click or drag to move things. Right click splits a stack, Shift+click sends it across.')); return; }
    into.replaceChildren(this.head(s.id, s.core), this.facts(s.id), h('p', 'desc', ITEMS[s.id].desc), h('div', 'acts', ...acts(s, p)));
  }
  /** what two and four pieces of a set do, and how far you are */
  private setNote(set: keyof typeof SETS) { const q = SETS[set], n = setCount(this.inv.worn).get(set) ?? 0; return h('div', 'setnote', h('h5', '', `${q.name} set, ${n} of 4 worn`), h('p', n > 1 && n < 4 ? 'lit' : '', h('b', '', '2'), q.two[0]), h('p', n > 3 ? 'lit' : '', h('b', '', '4'), q.four[0])); }
  private head(id: ItemId, core?: CoreId | null) { const d = ITEMS[id], piece = pieceOf(id), kind = piece ? SLOT_NAME[piece.slot] : XKIND[id] ?? (d.weapon ? WCLASS[d.weapon] : KIND[d.kind]); return h('div', 'top', h('div', 'mount', icon(id, 3)), h('div', '', h('h4', '', d.name), h('small', '', kind + (d.tier ? `, ${TIER[d.tier].toLowerCase()} tier` : '')), core ? h('small', 'corename', ITEMS[`core_${core}`].name) : null)); }
  /** Numbers, each one next to what you hold or wear now. */
  private facts(id: ItemId): HTMLElement {
    const d = ITEMS[id], box = h('div', 'facts'), held = this.g.held(), hd = held && ITEMS[held.id], piece = pieceOf(id), on = piece && this.inv.worn[piece.slot], worn = on ? ITEMS[on] : null, row = (name: string, v: string, diff?: number, unit = '') => box.append(h('div', '', h('span', '', name), h('b', '', v), diff ? h('i', diff > 0 ? 'more' : 'less', `${diff > 0 ? '+' : ''}${+diff.toFixed(1)}${unit}`) : null));
    if (d.dmg) row('Damage', String(d.dmg), hd?.dmg && held!.id !== id ? d.dmg - hd.dmg : 0); if (d.heal) { row('Heals', plural(d.heal / 2, 'heart')); row('Fills', `${filling(id)}%`); const m = mealText(id); if (m) box.append(h('p', 'note', m)); } if (d.def) row('Blocks', `${Math.round(d.def * 100)}%`, worn && worn.id !== id ? Math.round((d.def - (worn.def ?? 0)) * 100) : 0, '%'); if (d.stack > 1) row('Stacks to', String(d.stack)); if (piece) box.append(this.setNote(piece.set)); return box;
  }

  bag() {
    this.g.save.flags['did:bag'] = 1;
    const inv = this.inv, card = h('div', 'card tag'), stats = h('div', 'stats'), suit = SLOTS4.map(k => { const s = new Slot(() => (inv.worn[k] ? { id: inv.worn[k]!, n: 1 } : null), SLOT_NAME[k], undefined, 'slot_' + k); s.el.classList.add('armor'); s.el.dataset.quiet = '1'; s.el.onclick = () => off(k); return s; });
    const off = (k: SlotId) => { const from = this.carry?.from; if (from) return this.wear(from); const id = inv.worn[k]; if (!id) return; if (addItem(inv, id, 1) > 0) return this.full(); inv.worn[k] = null; this.g.sfx('equip'); this.touchInv(); };
    let mug: HTMLElement; try { mug = this.heroFace?.() ?? this.lookFace?.(this.g.save.look ?? null) ?? portrait('hero', 3); } catch { mug = portrait('hero', 3); }
    const face = h('div', 'face', mug), eye = button('btn sq quiet eye', 'Show the helmet', () => { inv.bare = !inv.bare; this.g.sfx('click', 0.5); this.touchInv(); }), wear = h('div', 'wear', h('div', 'suit', ...suit.map(s => s.el)), h('div', 'suitline', h('span'), eye)); let cur: Place | null = null;
    const show = (p: Place | null) => {
      cur = p ?? null; this.card(cur, card, (s, q) => {
        const d = ITEMS[s.id], hotbar = q.i < HOTBAR;
        return [d.kind === 'armor' && button('btn gold', 'Wear', () => this.wear(q)), d.kind === 'armor' && this.spare(s.id) > 1 && button('btn', `Wear all ${this.spare(s.id)}`, () => this.suitUp(s.id)), d.kind === 'food' && button('btn gold', 'Eat', () => this.eat(q)),
          d.kind !== 'armor' && !(hotbar && q.i === inv.sel) && button(d.kind === 'food' ? 'btn' : 'btn gold', 'Hold', () => { if (hotbar) inv.sel = q.i; else { const t = inv.slots[inv.sel]; inv.slots[inv.sel] = s; inv.slots[q.i] = t; } this.g.sfx('equip'); this.pick(null); this.touchInv(); }),
          s.n > 1 && button('btn', 'Split', () => this.split(q)), button('btn', 'Drop', () => { const p = this.g.hero.pos, y = this.g.hero.yaw; q.arr[q.i] = null; this.g.drop(p.x + Math.sin(y) * 1.8, p.y + 0.6, p.z + Math.cos(y) * 1.8, s.id, s.n); if (s.core) this.g.drop(p.x + Math.sin(y) * 1.8, p.y + 0.6, p.z + Math.cos(y) * 1.8, `core_${s.core}`, 1); this.pick(null); this.touchInv(); })];
      });
    };
    let last: unknown = null, was = { ...inv.worn }, bareWas = !!inv.bare; const mid = h('div', 'pockets'), w = this.show('bag', 'Your kit', 'bagwin', ['KeyE', 'Tab', 'KeyI'], h('div', 'bagbody', h('div', 'hero', face, h('div', 'herocol', wear, stats)), mid, card));
    this.startSlots(show, p => { if (this.send(p, inv.slots, p.i < HOTBAR ? HOTBAR : 0)) { this.g.sfx('equip', 0.4); this.touchInv(); } });
    const sort = button('btn quiet small', 'Tidy up', () => { this.pick(null); this.tidy(); this.g.sfx('equip', 0.6); this.touchInv(); }, 'g_sort', 1);
    mid.append(h('div', 'cap', h('h3', '', 'Belt')), this.grid(inv.slots, 0, HOTBAR, true), h('div', 'cap', h('h3', '', 'Pockets'), sort), this.grid(inv.slots, HOTBAR, 40));
    if (this.g.creative) this.headButton(button('btn', 'Catalogue', () => this.catalog(), 'g_catalog')); this.headButton(button('btn', 'Craft', () => this.craft('hand'), 'hammer'));
    w.close = () => this.endSlots(); w.refresh = () => {
      for (const q of this.grids) q.slot.paint(); this.grids.forEach(q => q.slot.el.classList.toggle('inhand', q.i === inv.sel)); for (const s of suit) s.paint(); const g = this.g, held = g.held(), S = g.stats, up = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`; { const l = [...setCount(inv.worn)].sort((a, b) => b[1] - a[1]), [k, n] = l[0] ?? []; wear.querySelector('span')!.textContent = !k ? 'No armour yet' : n! > 3 ? `${SETS[k].name} set: ${SETS[k].four[0]}` : n! > 1 ? `${SETS[k].name} ${n} of 4: ${SETS[k].two[0]}` : `${SETS[k].name} 1 of 4`; eye.hidden = !inv.worn.head; eye.replaceChildren(icon(inv.bare ? 'g_eye_off' : 'g_eye', 1.25)); eye.ariaLabel = eye.title = inv.bare ? 'Show the helmet' : 'Hide the helmet'; }
      if (inv.worn !== last || SLOTS4.some(s => inv.worn[s] !== was[s]) || !!inv.bare !== bareWas) { last = inv.worn; was = { ...inv.worn }; bareWas = !!inv.bare; const m = this.heroFace?.(); if (m) face.replaceChildren(m); }
      const row = (ic: string, t: string, v: string) => h('div', '', icon(ic, 1), h('span', '', t), h('b', '', v)), guard = 1 - (1 - wornDef(inv.worn)) * (1 - (S.guard || 0));
      stats.replaceChildren(row('heart', 'Hearts', g.creative ? 'Plenty' : `${Math.ceil(g.hp) / 2} / ${g.maxHp / 2}`), row('sword', 'Damage', String(+(((held && ITEMS[held.id].dmg) || 1) * S.dmg).toFixed(1))), row('shield', 'Blocked', `${Math.round(guard * 100)}%`), row('point', 'Critical', up(S.crit)), row('stamina', 'Speed', up(S.speed - 1)), row('axe', 'Gathering', up(S.gather - 1)), row('pow_flare', "Lumi's power", up(S.power - 1))); show(cur);
    };
    const held = this.grids.find(q => q.arr === inv.slots && q.i === inv.sel)!; held.slot.el.focus({ preventScroll: true }); cur = held; w.refresh();
  }
  /** Merge half stacks and sort the pockets; the belt stays as you like it. */
  private tidy() {
    const s = this.inv.slots, order = Object.keys(ITEMS), kinds = ['weapon', 'gear', 'armor', 'core', 'food', 'block', 'material'], all = s.slice(HOTBAR).filter((q): q is Stack => !!q), out: (Stack | null)[] = Array(s.length - HOTBAR).fill(null);
    all.sort((a, b) => kinds.indexOf(ITEMS[a.id].kind) - kinds.indexOf(ITEMS[b.id].kind) || order.indexOf(a.id) - order.indexOf(b.id)); if (all.every(q => addToSlots(out, q.id, q.n, q.core ?? null) === 0)) out.forEach((q, i) => { s[HOTBAR + i] = q; });
  }
  private grid(arr: (Stack | null)[], a: number, b: number, hot = false) { const e = h('div', 'grid'); for (let i = a; i < b; i++) e.append(this.place(arr, i, hot)); return e; }
  private full() { this.g.sfx('deny'); this.toast('Your bag is full'); this.whisper('Your bag is full'); }
  /** A short note inside the open window, where toasts cannot be seen. */
  private whisper(t: string) { const w = this.win; if (!w) return; w.el.querySelector('.whisper')?.remove(); const e = h('div', 'whisper', t); w.el.append(e); setTimeout(() => e.remove(), 1900); }
  private eat(p: Place) { const g = this.g, s = p.arr[p.i]; if (!s) return; if (!this.onEat?.(s.id)) { g.sfx('deny', 0.6); const f = p.slot.el.closest('.win')?.querySelector('.card .desc'); if (f) f.textContent = 'You are full. Save it.'; return; } if (--s.n <= 0) p.arr[p.i] = null; this.pick(null); this.touchInv(); }

  chest(id: string, title = 'Chest') {
    const box = (this.g.save.chests[id] ??= Array.from({ length: 16 }, () => null)), inv = this.inv, a = h('div', 'pane'), b = h('div', 'pane mine');
    const w = this.show('chest', title, 'chestwin', ['KeyF', 'KeyE', 'Tab'], h('div', 'two', a, b), h('p', 'note hide-s', isTouch() ? 'Tap to send a stack across. Hold and drag to choose the pocket.' : 'Click to send a stack across. Drag to choose the pocket.'));
    const cross = (p: Place) => { if (!p.arr[p.i]) return; if (p.arr === box ? this.send(p, inv.slots, HOTBAR) : this.send(p, box)) this.g.sfx('equip', 0.4); else if (p.arr === box) this.full(); else { this.g.sfx('deny'); this.whisper('The chest is full'); } this.touchInv(); };
    this.startSlots(() => {}, cross); const all = (from: (Stack | null)[], to: (Stack | null)[], only: boolean) => { let moved = false, left = false; for (const p of this.grids) if (p.arr === from && p.arr[p.i] && !(from === inv.slots && p.i < HOTBAR) && (!only || to.some(q => q?.id === p.arr[p.i]!.id))) { if (this.send(p, to, to === inv.slots ? HOTBAR : 0)) moved = true; if (p.arr[p.i]) left = true; } if (left && to === inv.slots) this.full(); else this.g.sfx(moved ? 'pickup' : 'deny', 0.7); this.touchInv(); };
    a.append(h('div', 'cap', h('h3', '', 'Inside'), button('btn small', 'Take all', () => all(box, inv.slots, false), 'hand', 1)), this.grid(box, 0, box.length));
    b.append(h('div', 'cap', h('h3', '', 'Your bag'), button('btn small', 'Stack same', () => all(inv.slots, box, true), 'g_sort', 1)), this.grid(inv.slots, 0, HOTBAR, true), this.grid(inv.slots, HOTBAR, 40));
    for (const p of this.grids) p.slot.el.onclick = (old => (e: MouseEvent) => { if (e.shiftKey || this.carry?.from) old?.call(p.slot.el, e as PointerEvent); else cross(p); })(p.slot.el.onclick); // here one tap sends a stack across
    w.close = () => { this.endSlots(); this.g.sfx('close', 0.5); }; w.refresh = () => { for (const p of this.grids) p.slot.paint(); };
    this.grids[0].slot.el.focus({ preventScroll: true });
  }

  /* ---------- crafting ---------- */
  /** Press once for one, hold for many (faster and faster). */
  private holdable(b: HTMLButtonElement, go: () => boolean) {
    let t = 0; const stop = () => { clearTimeout(t); t = 0; }, again = (gap: number) => { t = window.setTimeout(() => { if (b.isConnected && go()) again(Math.max(45, gap * 0.86)); else stop(); }, gap); };
    b.dataset.quiet = '1'; let byPointer = false; b.onpointerdown = e => { if (e.button) return; byPointer = true; stop(); if (go()) again(380); }; for (const n of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(n, stop); b.onclick = () => { if (byPointer) byPointer = false; else go(); };
  }
  private chips(cost: Recipe['cost']) { return h('span', 'chips', ...costOf(cost).map(([id, n]) => { const c = h('span', countItem(this.inv, id) >= n ? 'chip' : 'chip no', icon(id, 1.25), String(n)); c.title = ITEMS[id].name; return c; })); }
  craft(at: Station) {
    const inv = this.inv, rail = h('div', 'rail'), tabs = h('div', 'cats'), list = h('div', 'list scroll'), card = h('div', 'card tag'), find = h('input', 'field'), flags = this.g.save.flags; let where: Station | 'here' = 'here', tab = 0, only = !!flags.canmake, cur: Recipe | null = null, amount = 1, rows: [Recipe, HTMLButtonElement, HTMLElement][] = [];
    find.type = 'search'; find.placeholder = 'Search'; find.ariaLabel = 'Search recipes'; find.autocomplete = 'off'; find.oninput = () => fill();
    const now = check('Can make now', only, v => { only = v; flags.canmake = v ? 1 : 0; fill(); });
    const w = this.show('craft', STATION[at][0], 'craft', ['KeyC', 'KeyF'], h('div', 'crbody', rail, h('div', 'crmid', h('div', 'crtools', find, now), tabs, list), card)), near = (q: Recipe) => q.at === at || q.at === 'hand', can = (q: Recipe) => near(q) && canPay(inv, q.cost), most = (q: Recipe) => Math.max(1, Math.min(99, ...costOf(q.cost).map(([id, n]) => Math.floor(countItem(inv, id) / n))));
    const make = (q: Recipe, times = 1): boolean => {
      if (!near(q)) { this.g.sfx('deny', 0.6); return false; } let n = 0; for (; n < times; n++) { const r = exchange(inv, q.cost, q.out, q.n); if (r !== 'ok') { if (r === 'full') this.whisper('Your bag is full'); break; } this.g.emit({ k: 'craft', id: q.out }); }
      if (!n) { this.g.sfx('deny', 0.6); return false; } this.g.sfx('craft', 0.8); this.touchInv(); const row = rows.find(x => x[0] === q); if (row) replay(row[1], 'made'); return true;
    };
    const go = button('btn gold make', 'Craft', () => {}); this.holdable(go, () => !!cur && make(cur, amount) && amount === 1);
    const qty = h('div', 'seg qty'); for (const [t, n] of [['x1', 1], ['x5', 5], ['Max', 0]] as const) { const b = h('button', '', t); b.type = 'button'; b.dataset.n = String(n); b.onclick = () => { amount = n || (cur ? most(cur) : 1); qty.dataset.on = String(n); detail(); }; qty.append(b); } qty.dataset.on = '1';
    const detail = () => {
      if (!cur) { card.replaceChildren(h('p', 'note', 'Nothing here fits. Clear the search or the filter.')); return; } const q = cur; if (qty.dataset.on === '0') amount = most(q); [...qty.children].forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.n === qty.dataset.on)));
      go.lastChild!.textContent = q.n * amount > 1 ? `Craft ${q.n * amount}` : 'Craft'; go.disabled = !near(q); go.classList.toggle('gold', can(q));
      const need = h('div', 'need', ...costOf(q.cost).map(([id, n]) => { const have = countItem(inv, id); return h('div', have >= n * amount ? '' : 'no', icon(id, 1.25), h('span', '', ITEMS[id].name), h('b', '', `${have} / ${n * amount}`)); }));
      const kids = [this.head(q.out), this.facts(q.out), h('p', 'desc', ITEMS[q.out].desc), need, ...(near(q) ? [] : [h('p', 'away', STATION[q.at][2])]), h('div', 'acts', qty, go)], had = document.activeElement === go; [...card.children].forEach(c => { if (!c.contains(go)) c.remove(); }); // the button stays in place so holding it keeps working
      const acts = go.parentElement?.parentElement === card ? go.parentElement : null; if (acts) acts.before(...kids.slice(0, -1)); else card.replaceChildren(...kids); if (had) go.focus({ preventScroll: true });
    };
    const select = (q: Recipe) => { cur = q; if (qty.dataset.on !== '0') amount = +qty.dataset.on!; for (const [r, b] of rows) b.classList.toggle('sel', r === q); if (can(q) && !flags['new:' + q.out]) flags['new:' + q.out] = 1; paint(); };
    const paint = () => { for (const [q, b, mark] of rows) { b.classList.toggle('no', !can(q)); b.lastChild!.replaceWith(this.chips(q.cost)); mark.hidden = !can(q) || !!flags['new:' + q.out]; } detail(); };
    const fill = () => {
      const text = find.value.trim().toLowerCase(), match = TABS[tab][2], mine = RECIPES.filter(q => (where === 'here' ? near(q) : q.at === where) && match(q.out) && (!text || ITEMS[q.out].name.toLowerCase().includes(text) || costOf(q.cost).some(([id]) => ITEMS[id].name.toLowerCase().includes(text))) && (!only || can(q))), rank = (q: Recipe) => (can(q) ? 0 : 2) + (q.at === at ? 0 : 1);
      rows = mine.map((q, i) => [q, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([q]) => { const mark = h('i', 'new', 'New'), nm = h('span', 'nm', ITEMS[q.out].name + (q.n > 1 ? ` x${q.n}` : ''), mark), b = h('button', 'rec', icon(q.out, 2), nm, h('span')); b.type = 'button'; b.onclick = () => select(q); b.onfocus = () => { if (cur !== q && b.matches(':focus-visible')) select(q); }; this.enter.set(b, () => { select(q); make(q, amount); }); return [q, b, mark]; });
      list.replaceChildren(...(rows.length ? rows.map(r => r[1]) : [h('p', 'note', only ? 'Nothing you can make right now. Go and hit something useful.' : 'No recipe by that name.')])); list.scrollTop = 0; [...tabs.children].forEach(t => t.setAttribute('aria-pressed', String((t as HTMLElement).dataset.i === String(tab)))); [...rail.children].forEach(t => t.setAttribute('aria-pressed', String((t as HTMLElement).dataset.k === where)));
      cur = rows.find(r => r[0] === cur)?.[0] ?? rows[0]?.[0] ?? null; for (const [r, b] of rows) b.classList.toggle('sel', r === cur); paint();
    };
    const spot = (k: Station | 'here', name: string, ic: string) => { const b = h('button', '', icon(ic, 1.5), h('span', '', name)); b.type = 'button'; b.dataset.k = k; if (k !== 'here' && k !== 'hand' && k !== at) b.classList.add('locked'); b.onclick = () => { where = k; fill(); }; return b; };
    rail.append(spot('here', 'All here', 'star'), ...(['hand', 'table', 'forge', 'campfire'] as const).map(k => spot(k, STATION[k][0], STATION[k][1])));
    TABS.forEach(([name, ic], i) => { const b = h('button', '', icon(ic, 1.25), h('span', '', name)); b.type = 'button'; b.title = name; b.ariaLabel = name; b.dataset.i = String(i); b.onclick = () => { tab = i; fill(); }; tabs.append(b); });
    if (at === 'forge') this.headButton(button('btn', 'Set cores', () => this.socket(), 'core_ember')); this.headButton(button('btn', 'Bag', () => this.bag(), 'bag'));
    w.refresh = paint; fill(); rows[0]?.[1].focus({ preventScroll: true });
  }

  trade(who: string, offers: Offer[]) {
    const inv = this.inv, list = h('div', 'offers scroll'), purse = h('span', 'purse', icon('coin', 1.25), h('b')), w = this.show('trade', `Trade with ${who}`, 'trade', ['KeyF'], h('div', 'shop', h('div', 'keeper', h('div', 'face', portrait(who, 3)), h('p', 'note', 'Tap to trade. Hold to trade more than once.')), list));
    const rows = offers.map(o => { const b = h('button', 'offer', h('div', 'mount', icon(o.get, 2.5), o.n > 1 ? h('b', '', `x${o.n}`) : null), h('span', 'nm', h('b', '', ITEMS[o.get].name), h('small', '', ITEMS[o.get].desc)), h('span')); b.type = 'button'; const go = () => { const r = exchange(inv, o.give, o.get, o.n); if (r !== 'ok') { if (r === 'full') this.full(); else this.g.sfx('deny', 0.6); return false; } this.g.sfx('coin'); this.g.emit({ k: 'gain', id: o.get, n: o.n }); this.touchInv(); replay(b, 'made'); return true; }; this.holdable(b, go); this.enter.set(b, go); return b; });
    list.append(...rows); if (!rows.length) list.append(h('p', 'note', 'Nothing to trade today.')); this.headButton(purse);
    w.refresh = () => { purse.lastChild!.textContent = String(countItem(inv, 'coin')); rows.forEach((b, i) => { b.classList.toggle('no', !canPay(inv, offers[i].give)); b.lastChild!.replaceWith(this.chips(offers[i].give)); }); }; w.refresh(); rows[0]?.focus({ preventScroll: true });
  }

  socket() {
    const inv = this.inv, a = h('div', 'row'), b = h('div', 'row'), pre = h('div', 'sockpre'), w = this.show('socket', 'Set a core', 'sock', ['KeyF'], h('div', 'sockbody', h('div', 'pane', h('h3', '', 'Weapon'), a), pre, h('div', 'pane', h('h3', '', 'Core'), b))); let weapon: Stack | null = null, core: CoreId | null = null;
    const pickW = (s: Stack) => { weapon = s; draw(); }, pickC = (c: CoreId) => { core = c; draw(); };
    const set = (c: CoreId | null) => { if (!weapon || !inv.slots.includes(weapon)) return; const old = weapon.core; if (c && !inv.slots.some(s => s?.id === `core_${c}`)) return; const before = inv.slots.map(s => s && { ...s }); if (c) { const i = inv.slots.findIndex(s => s?.id === `core_${c}`), s = inv.slots[i]!; if (--s.n <= 0) inv.slots[i] = null; }
      if (old && addItem(inv, `core_${old}`, 1) > 0) { before.forEach((s, i) => { if (s && inv.slots[i]) inv.slots[i]!.n = s.n; }); return this.full(); } weapon.core = c; core = null; this.g.sfx(c === 'frost' ? 'ice' : c === 'storm' ? 'zap' : c === 'ember' ? 'fire' : c ? 'soul' : 'equip'); this.touchInv(); };
    const slot = (s: Stack, on: boolean, go: () => void) => { const q = new Slot(() => s); q.el.classList.toggle('sel', on); q.el.onclick = go; return q.el; };
    const draw = () => {
      const had = document.activeElement?.closest('.row') === a ? a : document.activeElement?.closest('.row') === b ? b : null, at = had ? [...had.children].indexOf(document.activeElement!) : 0;
      const ws = inv.slots.filter((s): s is Stack => !!s && ITEMS[s.id].kind === 'weapon' && (ITEMS[s.id].tier ?? 0) < 6), cs = inv.slots.filter((s): s is Stack => !!s && ITEMS[s.id].kind === 'core'); if (weapon && !ws.includes(weapon)) weapon = null; weapon ??= ws[0] ?? null; if (core && !cs.some(s => ITEMS[s.id].core === core)) core = null;
      a.replaceChildren(...(ws.length ? ws.map(s => slot(s, s === weapon, () => pickW(s))) : [h('p', 'note', 'No weapon in your bag.')])); b.replaceChildren(...(cs.length ? cs.map(s => slot(s, ITEMS[s.id].core === core, () => pickC(ITEMS[s.id].core!))) : [h('p', 'note', 'No cores yet. Forge one, or take one from something fierce.')]));
      const cid = core ?? weapon?.core ?? null, glow = weapon ? icon(weapon.id, 5) : null; if (glow && cid) glow.style.filter = `drop-shadow(0 0 7px ${CORE_COLOR[cid]})`;
      const act = button('btn gold', weapon?.core && core ? 'Swap core' : 'Set core', () => set(core)); act.disabled = !weapon || !core || core === weapon.core;
      pre.replaceChildren(...([h('div', cid ? 'ring on' : 'ring', glow), h('div', 'socktext', h('h4', '', weapon ? ITEMS[weapon.id].name : 'Pick a weapon'), h('p', 'note', cid ? ITEMS[`core_${cid}`].desc.replace('Set it in a weapon: ', '').replace(/^./, c => c.toUpperCase()) : 'No core inside.'), h('div', 'row', act, weapon?.core ? button('btn', 'Take out', () => set(null)) : null))].filter(Boolean) as Node[]));
      if (had) (had.children[at] as HTMLElement)?.focus?.({ preventScroll: true });
    };
    w.refresh = draw; draw(); (a.querySelector('button') as HTMLElement)?.focus({ preventScroll: true });
  }
  /* ---------- pause, settings ---------- */
  pauseMenu() {
    const g = this.g, w = this.show('pause', 'Paused', 'menu', []), col = h('div', 'col'); w.el.append(col);
    const main = () => {
      w.el.classList.remove('wide'); w.key = undefined; w.el.querySelector('.backb')?.remove(); w.el.querySelector('h2')!.textContent = 'Paused'; const go = (t: string, ic: string, f: () => void) => button('btn row-l', t, f, ic);
      col.replaceChildren(h('p', 'note', [g.save.name, g.creative ? 'Creative' : '', `Day ${g.day}`, this.dreamAt ? 'The Deep Dream' : this.where()].filter(Boolean).join(', ')), button('btn gold big', 'Keep going', () => this.shut(), 'g_play'), h('div', 'menugrid', g.creative && go('Catalogue', 'g_catalog', () => this.catalog()), go('Your sky', 'star', () => this.onSky?.()), go('Journal', 'journal', () => this.onJournal?.()), go('Change your look', 'g_look', () => { this.shut(true); void this.editLook?.(); }), go('Take a photo', 'g_camera', () => { this.shut(true); this.photo(true); }), go('Settings', 'settings', () => this.settings(w, col, main)), go('Controls', 'g_pads', () => this.controls(w, col, main))), h('div', 'menuend', button('btn quiet', this.onExit ? 'Back to title' : 'Save and quit', () => { this.shut(); this.onQuit?.(); }, 'exit'), this.onExit && button('btn quiet', 'Exit the game', () => this.onExit?.(), 'g_power'))); (col.children[1] as HTMLElement).focus({ preventScroll: true });
    }; main();
  }
  private back(w: Win, title: string, back: () => void) { w.el.querySelector('h2')!.textContent = title; w.key = e => { if (e.code !== 'Escape') return false; back(); return true; }; w.el.querySelector('.backb')?.remove(); const b = button('btn backb', 'Back', back, 'g_undo'); w.el.querySelector('header .shut')!.before(b); return b; }
  private settings(w: Win, col: HTMLElement, back: () => void) {
    w.el.classList.add('wide'); const b = this.back(w, 'Settings', back), here = () => this.settings(w, col, back), move = button('btn', 'Move the buttons', () => { this.shut(true); void this.moveButtons().then(() => this.pauseMenu()); }, 'g_pads');
    col.replaceChildren(h('div', 'sets scroll', ...this.setRows(), h('section', 'cheat', h('h3', '', 'Touch'), move, h('p', 'note', 'Place, size and see-through, for each way you hold the phone.')), h('section', 'cheat', h('h3', '', 'More'), button('btn', 'Copy or load a save', () => this.saves(w, col, here), 'chest'), button('btn', 'Controls', () => this.controls(w, col, here), 'hand')))); b.focus({ preventScroll: true });
  }
  private async moveButtons() { const p = this.layout.edit(); this.sync(); await p; this.sync(); }
  private setRows(): HTMLElement[] {
    const o = this.options, save = () => { keep('solace.options', o); this.onOptions?.(); }, s = this.g.sound, line = (ic: string, t: string, e: HTMLElement) => h('div', 'set', icon(ic, 1.25), h('span', '', t), e);
    const vol = (name: string, ic: string, key: 'music' | 'effects') => line(ic, name, range(name, 0, 100, 5, Math.round((s?.[key] ?? 0.7) * 100), v => String(v), v => { if (s) { s[key] = v / 100; keep('solace.volume', { music: s.music, effects: s.effects }); } }, () => { if (key === 'effects') this.g.sfx('coin'); }));
    return [h('section', 'cheat', h('h3', '', 'Sound'), vol('Music', 'music', 'music'), vol('Effects', 'speaker', 'effects')),
      h('section', 'cheat', h('h3', '', 'Picture'), line('g_search', 'Zoom', range('Zoom', 0, 1.7, 0.05, clamp(+o.zoom, 0, 1.7), v => (v < 0.2 ? 'Own eyes' : v.toFixed(2)), v => { o.zoom = v < 0.2 ? 0 : v; save(); })), line('turn', 'Camera speed', range('Camera speed', 0.4, 2, 0.1, o.turn, v => v.toFixed(1), v => { o.turn = v; save(); })), check('Flip camera drag', o.flip, v => { o.flip = v; save(); }, 'g_mirror'), line('map', 'View distance', range('View distance', 2, 6, 1, clamp(Math.round(+o.range) || 4, 2, 6), v => ['Near', 'Far', 'Very far', 'Horizon', 'Farthest'][v - 2], v => { o.range = v; save(); })), line('g_search', 'Full detail', range('Full detail', 2, 8, 1, clamp(Math.round(+o.near) || 3, 2, 8), v => `${v * 16} m`, v => { o.near = v; save(); })), check('Less far when it stutters', o.steady, v => { o.steady = v; save(); }, 'map'), line('g_paint', 'Pixels', seg('Pixels', [['Fine', 360], ['Normal', 270], ['Chunky', 200]], o.rows, v => { o.rows = v; save(); })), check('Glow', o.glow, v => { o.glow = v; save(); }, 'sun'), check('Screen shake', o.shake, v => { o.shake = v; save(); }, 'hammer'))];
  }
  /** Move a game to another device by hand. */
  private saves(w: Win, col: HTMLElement, back: () => void) {
    const b = this.back(w, 'Your save', back), t = h('textarea', 'savebox'), note = h('p', 'note', 'Copy this text to keep your game safe or move it to another device. Paste a saved text here to load it.'); t.spellcheck = false; t.value = this.saveText?.() ?? ''; t.addEventListener('keydown', e => e.stopPropagation()); t.ariaLabel = 'Save text';
    col.replaceChildren(note, t, h('div', 'row', button('btn gold', 'Copy', () => { t.select(); const ok = () => { note.textContent = 'Copied.'; }; if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, () => { document.execCommand('copy'); ok(); }); else { document.execCommand('copy'); ok(); } }), button('btn', 'Load this text', () => { if (!this.loadText?.(t.value.trim())) { note.textContent = 'That text is not a Solace save.'; this.g.sfx('deny'); } }))); b.focus({ preventScroll: true });
  }
  private controls(w: Win, col: HTMLElement, back: () => void) {
    const k = (...s: string[]) => h('span', '', ...s.map(q => h('kbd', '', q))), t = (ic: string) => h('span', '', icon(ic, 1.5)), row = (a: Node, s: string) => h('div', '', a, h('span', '', s)), b = this.back(w, 'Controls', back); w.el.classList.add('wide');
    const rows = isTouch() ? [row(t('point'), 'Drag at the lower left to walk. Tap there once, then press again and push to sprint. That uses energy'), row(t('pick'), 'Or rest a finger on a block for 1 second to dig it'), row(t('sword'), 'Tap the screen to strike that way with a weapon. The big button uses what you hold. Drag from it to aim while building'), row(t('hand'), 'Lights up when there is something to open, read or talk to'), row(t('jump'), 'Jump. Keep holding to glide'), row(t('dodge'), 'Dodge through trouble'), row(t('turn'), 'Drag the other side to look around. Pinch to zoom, all the way in for your own eyes'), row(t('bag'), 'Bag and crafting'), row(t('map'), 'Map. Tap a lit beacon to travel'), row(t('pow_flare'), "Tap for Lumi's power, hold to switch"), row(t('star'), 'Tap your level to light stars')]
      : [row(k('W', 'A', 'S', 'D'), 'Walk'), row(k('W', 'W'), 'Press twice and hold to sprint. Uses energy'), row(k('Click', 'J'), 'Attack or use a tool'), row(k('F'), 'Open, talk, light'), row(k('Space'), 'Jump, hold to glide'), row(k('Shift'), 'Dash. One at a time, then it has to come back'), row(k('1-8'), 'Pick from the belt'), row(k('Right drag'), 'Look around, or hold , and .'), row(k('Wheel'), 'Closer, further, all the way in'), row(k('E'), 'Bag'), row(k('C'), 'Craft'), row(k('M'), 'Map'), row(k('Q'), "Lumi's power"), row(k('T'), 'Switch power'), row(k('N'), 'Your sky'), row(k('L'), 'Journal'), row(k('V'), 'Whistle for the stag'), ...(this.g.creative ? [] : [row(k('X'), 'Put down a torch')]), row(k('G'), 'Change brush'), row(k('Alt + wheel'), 'Next thing on the belt'), ...(this.g.creative ? [row(k('X'), 'Catalogue'), row(k('Z', 'Y'), 'Undo, redo'), row(k('Space', 'Space'), 'Fly, then Space and Shift'), row(k('Middle click'), 'Copy a block')] : []), row(k('Esc'), 'Pause')];
    col.replaceChildren(h('div', 'keys scroll', ...rows)); b.focus({ preventScroll: true });
  }

  /* ---------- map ---------- */
  map() {
    this.g.save.flags['did:map'] = 1;
    const view = h('div', 'view'), lits = h('div', 'lits scroll'), legend = h('div', 'legend', ...LEGEND.map(([ic, t]) => h('span', '', icon(ic, 1), t))), w = this.show('map', 'Map', 'mapwin', ['KeyM'], h('div', 'mapbody', view, h('aside', '', h('h3', '', 'Lit beacons'), lits, h('h3', 'lg', 'Marks'), legend))); let tag: HTMLElement | null = null;
    const go = (s: Structure) => { this.shut(); if (this.wmap.isLit(s) || !this.onTeleport) this.onTravel?.(s.id); else this.onTeleport(s); };
    const choose = (s: Structure | null, x = 0, y = 0) => { tag?.remove(); tag = null; if (!s) return; const lit = this.wmap.isLit(s), free = !!this.g.creative && !!this.onTeleport; tag = h('div', 'maptag', h('b', '', s.name || 'Beacon'), lit || free ? button('btn gold', 'Travel here', () => go(s)) : s.kind === 'beacon' ? h('small', '', 'Still dark') : null); if (y < 120) { tag.style.transform = 'translate(-50%,0)'; y += 28; } else y -= 14; tag.style.left = clamp(x, 90, Math.max(90, view.clientWidth - 90)) + 'px'; tag.style.top = y + 'px'; view.append(tag); };
    this.wmap.openBig(view, choose, this.target); view.append(h('div', 'zoom', button('btn sq', 'Zoom in', () => { choose(null); this.wmap.zoom(1); }, 'g_plus'), button('btn sq', 'Zoom out', () => { choose(null); this.wmap.zoom(-1); }, 'g_minus'), button('btn sq', 'Find me', () => { choose(null); this.wmap.center(null); }, 'point')));
    const lit = this.wmap.known().filter(s => this.wmap.isLit(s)), p = this.g.hero.pos; lits.append(...lit.map(s => { const b = h('button', 'lit', icon('beacon_lit', 1.5), h('span', '', h('b', '', s.name || 'Beacon'), h('small', '', `${Math.round(Math.hypot(s.x - p.x, s.z - p.z))} m away`))); b.type = 'button'; b.onclick = () => { this.wmap.center(s); this.wmap.stepBig(this.target); const q = this.wmap.screen(s.x, s.z); choose(s, q[0], q[1]); }; return b; })); if (!lit.length) lits.append(h('p', 'note', 'Light a beacon to travel back to it from here.'));
    this.headButton(button('btn leg', 'Marks', () => w.el.classList.toggle('legends'), 'quest'));
    const pan: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    w.key = e => { const p = pan[e.code]; if (p && !(document.activeElement as Element)?.closest?.('aside,.maptag,header')) { choose(null); this.wmap.pan(p[0] * 40, p[1] * 40); return true; } if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'KeyE') { choose(null); this.wmap.zoom(1); return true; } if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'KeyQ') { choose(null); this.wmap.zoom(-1); return true; } return false; };
    w.close = () => this.wmap.closeBig();
  }

  /* ================= dialogue, cards, title, fade ================= */
  talk(lines: Line[]): Promise<number> {
    if (!lines.length) return Promise.resolve(0); this.shut(true); this.talking?.stop();
    return new Promise(done => {
      const face = h('div', 'dlgface'), name = h('h3'), p = h('p'), text = h('div', 'dlgtext', name, p), box = h('div', 'dlgbox px', face, text), el = h('div', 'dlg', box), before = document.activeElement as HTMLElement | null; before?.blur?.(); el.setAttribute('role', 'dialog');
      let i = -1, timer = 0, full = false, choice = 0, shown = '', opened = 0; this.root.append(el);
      const finish = (n: number) => { clearInterval(timer); el.remove(); this.talking = null; this.sync(); done(n); };
      const complete = () => {
        clearInterval(timer); full = true; const l = lines[i]; p.textContent = l.text; if (!l.choices?.length) { box.append(h('i', 'more')); return; }
        opened = performance.now(); const c = h('div', 'choices', ...l.choices.map((t, k) => { const b = button('btn row-l', t, () => { if (performance.now() - opened < 180) return; choice = k; next(); }); b.style.animationDelay = k * 40 + 'ms'; return b; })); text.append(c); (c.firstChild as HTMLElement).focus({ preventScroll: true });
      };
      const next = () => {
        if (++i >= lines.length) return finish(choice); const l = lines[i], who = l.portrait ?? l.who; full = false; text.querySelector('.choices')?.remove(); box.querySelector('.more')?.remove(); name.textContent = l.who; name.hidden = !l.who; face.hidden = !who; el.ariaLabel = l.who;
        if (who && who !== shown) { face.replaceChildren(portrait(who, 3)); replay(face, 'in'); } shown = who; const seen = document.createTextNode(''), rest = h('span', '', l.text); p.replaceChildren(seen, rest); let k = 0, hold = 0;
        timer = window.setInterval(() => { if (hold-- > 0) return; k = Math.min(l.text.length, k + 1); seen.data = l.text.slice(0, k); rest.textContent = l.text.slice(k); const ch = l.text[k - 1]; if (k % 3 === 1 && /\w/.test(ch)) this.g.sfx('talk', 0.35); if (/[.!?,]/.test(ch) && l.text[k] === ' ') hold = ch === ',' ? 4 : 9; if (k >= l.text.length) complete(); }, 20);
      };
      const step = () => { if (!full) complete(); else if (!lines[i].choices?.length) { this.g.sfx('click', 0.3); next(); } };
      el.onclick = e => { if (!(e.target as Element).closest('button')) step(); };
      this.talking = { key: c => { if (['Enter', 'Space', 'KeyF', 'KeyJ', 'Escape'].includes(c)) step(); }, stop: () => finish(-1) }; this.prompt(null); this.sync(); next();
    });
  }
  /** the film before a new story */
  async prologue(lumi: THREE.Vector3, yaw: number) { let go = () => {}; this.showing = { next: () => go() }; this.sync(); try { await prologue(this.g.sound, this.root, lumi, yaw, button('btn', 'Skip', () => {}), f => { go = f; }); } finally { this.showing = null; this.sync(); } }
  async cards(lines: string[]) {
    const dots = h('div', 'dots', ...lines.map(() => h('i'))), el = h('div', 'cards', dots), skip = button('btn', 'Skip', () => { stop = true; go(); }); let go = () => {}, stop = false; el.append(skip); el.onclick = e => { if (e.target !== skip) go(); }; this.root.append(el); this.showing = { next: () => go() }; this.sync();
    for (const [at, t] of lines.entries()) { if (stop) break; [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= at)); el.querySelector('p')?.remove(); el.prepend(h('p', '', t)); const born = performance.now(); await new Promise<void>(r => { const id = setTimeout(r, 2200 + t.length * 58); go = () => { if (stop || performance.now() - born > 250) { clearTimeout(id); r(); } }; }); }
    this.showing = null; el.classList.add('bye'); this.sync(); await wait(0.5); el.remove();
  }
  title(worlds: WorldInfo[]): Promise<TitleChoice> {
    this.titleEl?.remove(); return new Promise(done => {
      const el = openTitle(worlds, { editLook: this.editLook ? () => this.editLook!() : null, face: this.lookFace, exit: this.onExit, sfx: n => this.g.sfx(n, 0.5), settings: back => h('div', 'win tset', h('header', '', h('h2', '', 'Settings'), button('btn sq', 'Back', back, 'close')), h('div', 'sets scroll', ...this.setRows(), h('section', 'cheat', h('h3', '', 'Touch'), button('btn', 'Move the buttons', async () => { this.titleEl?.classList.add('away'); await this.moveButtons(); this.titleEl?.classList.remove('away'); }, 'g_pads')))) },
        c => { if (this.titleEl !== el) return; this.titleEl = null; el.classList.add('bye'); (document.activeElement as HTMLElement)?.blur?.(); if (c.k !== 'delete') this.g.sfx('lumi'); this.sync(); setTimeout(() => el.remove(), c.k === 'delete' ? 0 : 460); done(c); });
      this.titleEl = el; this.root.insertBefore(el, this.fadeEl); this.sync(); (el.querySelector('.btn.gold') as HTMLElement | null)?.focus({ preventScroll: true });
    });
  }
  /** set by game.ts: waits until the world can be shown */ ready: (() => Promise<void>) | null = null;
  async fade(to: 0 | 1, secs: number, color?: string) { if (to === 0 && +this.fadeEl.style.opacity > 0.5) await this.ready?.(); const f = this.fadeEl; if (color) f.style.background = color; else if (to === 1) f.style.background = '#05040b'; f.style.transition = `opacity ${secs}s`; void f.offsetWidth; f.style.opacity = String(to); await wait(secs); }

  /* ================= keyboard ================= */
  private onKey(e: KeyboardEvent) {
    if (!this.open || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.code)) return; const c = e.code, t = e.target, typing = t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type !== 'range');
    if (typing && !['Escape', 'Tab', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown'].includes(c)) { e.stopImmediatePropagation(); return; } this.g.sound?.resume?.(); e.stopImmediatePropagation(); const ok = c === 'Enter' || c === 'Space' || c === 'NumpadEnter', act = document.activeElement as HTMLElement | null;
    if (this.showing) { e.preventDefault(); if (!e.repeat && (ok || c === 'Escape' || c === 'KeyF')) this.showing.next(); return; }
    if (this.layout.open && c === 'Escape') { e.preventDefault(); this.layout.stop(); return; }
    if (this.photoEl && !this.win) { if (c === 'Escape') { e.preventDefault(); this.photo(false); this.onPhoto?.('close'); return; } }
    const box = this.layout.open ? (this.root.querySelector('.layedit') as HTMLElement | null) : this.talking ? (this.root.querySelector('.choices') as HTMLElement | null) : this.win?.el ?? this.photoEl ?? this.titleEl;
    if (this.talking && !box) { e.preventDefault(); if (!e.repeat) this.talking.key(c); return; }
    if (this.talking && box) { const n = /^Digit([1-9])$/.exec(c); if (n) { e.preventDefault(); (box.children[+n[1] - 1] as HTMLElement | undefined)?.click(); return; } }
    if (!this.talking && !this.layout.open) {
      if (this.win?.key?.(e)) { e.preventDefault(); return; }
      if (this.win && !e.repeat && (c === 'Escape' || (!typing && this.win.keys.includes(c)))) { e.preventDefault(); if (c === 'Escape' && this.carry?.from) this.pick(null); else this.shut(); return; }
      if (this.titleEl && !this.win && c === 'Escape') { e.preventDefault(); this.titleEl.back?.(); return; }
    }
    const inside = act && box?.contains(act) ? act : null;
    if (ok || (this.talking && c === 'KeyF')) { e.preventDefault(); if (typing) { if (c !== 'Space' && !(t instanceof HTMLTextAreaElement)) (t as HTMLElement).blur(); return; } if (!inside) return; const f = this.enter.get(inside); if (f) f(); else if (!e.repeat || inside.classList.contains('make')) inside.click(); return; }
    if (c === 'Tab') { if (!inside && box) { e.preventDefault(); (box.querySelector(FOCUS) as HTMLElement)?.focus(); } return; }
    const dir = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[c]; if (!dir || !box) return; e.preventDefault();
    if (inside instanceof HTMLInputElement && inside.type === 'range' && dir[0]) { inside.value = String(+inside.value + dir[0] * +inside.step); inside.dispatchEvent(new Event('input')); inside.dispatchEvent(new Event('change')); return; }
    this.go(box, inside, dir[0], dir[1]);
  }
  /** Move focus to the nearest control in a direction. */
  private go(box: HTMLElement, from: HTMLElement | null, dx: number, dy: number) {
    const all = [...box.querySelectorAll<HTMLElement>(FOCUS)].filter(e => e.offsetParent); if (!from) { all[0]?.focus(); return; }
    const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, bd = 1e9;
    for (const e of all) { if (e === from) continue; const b = e.getBoundingClientRect(), gap = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom; if (gap < -6) continue; const side = dx ? Math.max(0, Math.abs(b.top + b.height / 2 - ay) - b.height / 2) : Math.max(0, Math.abs(b.left + b.width / 2 - ax) - b.width / 2), d = Math.max(0, gap) + side * 2.5; if (d < bd) { bd = d; best = e; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
}
