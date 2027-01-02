// Creative only: every item in one place, and a second page that bends the weather, the clock and the wildlife.
import { SEASONS } from './seasons';
import { FAUNA } from './fauna';
import * as I from './items';
import type { EnemyId, Game, ItemId, Stack, Structure, StructureKind } from './api';
import { Slot, button, check, h, range } from './uikit';
import type { Kid } from './uikit';
import { pic } from './uiglyph';

export interface Cheats { time: number; freeze: boolean; weather: string; monsters: boolean; elite: boolean; season?: string }
export type CheatKey = 'time' | 'freeze' | 'weather' | 'monsters' | 'season' | 'animal' | 'spawn' | 'elite' | 'boss' | 'banish';
export interface CatalogHost {
  g: Game; cheats: Cheats; cheat(k: CheatKey, v: number | string | boolean): void; places(): Structure[]; travel(s: Structure): void; warp(kind: StructureKind | 'grave', wake: boolean): void; picture: ((id: string) => HTMLElement) | null; touchInv(): void; say(t: string): void;
  open(title: string, cls: string, body: Kid[], key: (e: KeyboardEvent) => boolean, refresh: () => void): void;
}
const KINDS: [string, string, string][] = [['block', 'To build with', 'plank'], ['weapon', 'Weapons and tools', 'sword'], ['armor', 'Armour', 'shield'], ['food', 'Food', 'apple'], ['core', 'Cores', 'core_ember'], ['gear', 'Gear', 'rod'], ['material', 'Materials', 'stone']];
/** items.ts may bring its own categories: a map from name to ids, from id to name, or a list of pairs. Otherwise: by kind. */
function categories(): { name: string; icon: string; ids: ItemId[] }[] {
  const all = Object.keys(I.ITEMS) as ItemId[], raw = (I as Record<string, unknown>).CATEGORY, out = new Map<string, ItemId[]>(), known = (x: unknown): x is ItemId => typeof x === 'string' && x in I.ITEMS, put = (n: string, id: ItemId) => { const l = out.get(n) ?? []; if (!l.includes(id)) l.push(id); out.set(n, l); };
  const ids = (v: unknown): unknown[] => Array.isArray(v) ? v : v && typeof v === 'object' ? ((v as { ids?: unknown[]; items?: unknown[] }).ids ?? (v as { items?: unknown[] }).items ?? []) : [];
  if (Array.isArray(raw)) for (const e of raw) { const name = Array.isArray(e) ? e[0] : e?.name ?? e?.id; const l = Array.isArray(e) ? e.slice(1).flat() : ids(e); for (const q of l) if (known(q) && name) put(String(name), q); }
  else if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) { if (known(k) && typeof v === 'string') put(v, k); else for (const q of ids(v)) if (known(q)) put(k, q); }
  if (!out.size) for (const [kind, name] of KINDS) for (const id of all) if (I.ITEMS[id].kind === kind) put(name, id);
  const seen = new Set([...out.values()].flat()), rest = all.filter(q => !seen.has(q)); if (rest.length) for (const id of rest) put('The rest', id);
  return [...out].map(([n, l]) => ({ name: n[0].toUpperCase() + n.slice(1), icon: KINDS.find(k => k[1] === n || k[0] === n)?.[2] ?? l[0], ids: l }));
}
const FOES: [EnemyId, string][] = [['slime', 'Slime'], ['shade', 'Shade'], ['skeleton', 'Skeleton'], ['spider', 'Spider'], ['bat', 'Bat'], ['bandit', 'Bandit'], ['wisp', 'Wisp'], ['frostling', 'Frostling'], ['scorpion', 'Scorpion'], ['orc', 'Orc'], ['golem', 'Golem'], ['mimic', 'Mimic'], ['seer', 'Seer'], ['husk', 'Husk'], ['bellback', 'Bellback'], ['undead', 'Undead'], ['undead_knight', 'Undead Knight'], ['undead_giant', 'Giant Undead']];
/** Each lord of the Dark that has a home of its own. */
const LAIRS: [StructureKind, string, string][] = [['keep', 'Hollow Keep', 'Hollow Warden'], ['galleon', 'Drowned Galleon', 'Salt Widow'], ['nest', 'Dragon Nest', 'Ash Dragon'], ['abyss', 'Where You Were Not', 'Dark']];
const SIGHTS: [StructureKind, string][] = [['kingdom', 'Walled town'], ['village', 'Village'], ['beacon', 'Beacon'], ['camp', 'Bandit camp'], ['ruin', 'Ruins'], ['greattree', 'Great tree'], ['cavemouth', 'Cave mouth'], ['hotspring', 'Hot spring'], ['oasis', 'Oasis'], ['moonshrine', 'Moon shrine'], ['jungletemple', 'Jungle temple'], ['stilts', 'Stilt post'], ['observatory', 'Observatory'], ['fairyring', 'Fairy ring'], ['crystalspire', 'Crystal spire'], ['caravan', 'Caravan'], ['treehouse', 'Tree house'], ['wreck', 'Shipwreck'], ['giantbones', 'Giant bones']];
const clock = (t: number) => { const m = Math.floor((t % 1) * 144) * 10; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export function openCatalog(H: CatalogHost) {
  const g = H.g, inv = g.save.inv, cats = categories(), ALL = Object.keys(I.ITEMS) as ItemId[]; let cat = -1, armed: ItemId | null = null, over: ItemId | null = null, page = 0;
  const tabs = h('div', 'tabs'), stage = h('div', 'catstage'), rail = h('div', 'rail scroll'), grid = h('div', 'catgrid scroll'), find = h('input', 'field'), note = h('p', 'catnote'), belt = h('div', 'catbelt');
  find.type = 'search'; find.placeholder = 'Search'; find.ariaLabel = 'Search items'; find.autocomplete = 'off'; find.enterKeyHint = 'search'; find.oninput = () => fill();
  const put = (id: ItemId, i: number) => { inv.slots[i] = { id, n: I.ITEMS[id].stack } as Stack; g.sfx('pickup', 0.6); H.touchInv(); }, idle = 'Tap to put a full stack in the chosen pocket. Hold to pick another pocket.';
  const arm = (id: ItemId | null) => { armed = id; belt.classList.toggle('armed', !!id); note.textContent = id ? `Now tap a pocket for ${I.ITEMS[id].name.toLowerCase()}.` : idle; grid.querySelectorAll('.armed').forEach(e => e.classList.remove('armed')); if (id) grid.querySelector(`[data-id="${id}"]`)?.classList.add('armed'); };
  const slots = Array.from({ length: I.HOTBAR }, (_, i) => { const s = new Slot(() => inv.slots[i], `Empty pocket ${i + 1}`, i + 1); s.el.onclick = () => { if (armed) { put(armed, i); arm(null); } inv.sel = i; H.touchInv(); }; s.el.oncontextmenu = () => { inv.slots[i] = null; H.touchInv(); }; belt.append(s.el); return s; });
  const cell = (id: ItemId) => {
    const d = I.ITEMS[id], b = h('button', 'item', pic(id, 2)); b.type = 'button'; b.dataset.id = id; b.dataset.quiet = '1'; b.title = d.name; b.ariaLabel = d.name; let t = 0, long = false; const label = () => { over = id; if (!armed) note.replaceChildren(h('b', '', d.name), ' ', d.desc); };
    b.onpointerdown = e => { if (e.button) return; long = false; clearTimeout(t); t = window.setTimeout(() => { long = true; g.sfx('equip', 0.5); arm(id); }, 380); }; for (const n of ['pointerup', 'pointerleave', 'pointercancel'] as const) b.addEventListener(n, () => clearTimeout(t));
    b.onpointerenter = label; b.onfocus = label; b.onclick = () => { clearTimeout(t); if (long) { long = false; return; } arm(null); put(id, inv.sel); label(); }; b.oncontextmenu = () => { clearTimeout(t); arm(id); }; return b;
  };
  const fill = () => { const q = find.value.trim().toLowerCase(), list = (q || cat < 0 ? ALL : cats[cat].ids).filter(id => !q || I.ITEMS[id].name.toLowerCase().includes(q) || id.includes(q)); grid.replaceChildren(...(list.length ? list.map(cell) : [h('p', 'note', 'Nothing by that name. Lumi looked twice.')])); grid.scrollTop = 0; [...rail.children].forEach((b, i) => b.setAttribute('aria-pressed', String(!q && i - 1 === cat))); };
  const tab = (name: string, ic: string, i: number) => { const b = h('button', '', pic(ic, 1.5), h('span', '', name)); b.type = 'button'; b.title = name; b.onclick = () => { cat = i; find.value = ''; fill(); }; return b; };
  rail.append(tab('Everything', 'g_catalog', -1), ...cats.map((c, i) => tab(c.name, c.icon, i)));

  const SKY = [['Clear', 'clear'], ['Rain', 'rain'], ['Storm', 'storm'], ['Fog', 'fog'], ['Wind', 'wind'], ['Snow', 'snowfall'], ['Blizzard', 'blizzard'], ['Hail', 'hail'], ['Sandstorm', 'sandstorm'], ['Heat', 'heat'], ['Petals', 'petals'], ['Spores', 'spores'], ['Ash', 'ashfall'], ['Aurora', 'aurora'], ['Star shower', 'starshower'], ['Rainbow', 'rainbow']];
  const world = () => {
    const c = H.cheats, spots = H.places(), box = (t: string, ...k: Kid[]) => h('section', 'cheat', h('h3', '', t), ...k), quick = (t: string, v: number) => button('btn', t, () => { H.cheat('time', v); draw(); });
    return h('div', 'worldpage scroll',
      box('Boss lairs', ...LAIRS.map(([kind, place, boss]) => h('div', 'row quicks', button('btn', place, () => H.warp(kind, false), kind), button('btn gold', `Wake the ${boss}`, () => H.warp(kind, true), 'skull')))),
      ...(g.world.grave ? [box('The Unburied', h('div', 'row quicks', button('btn', 'Go and look', () => H.warp('grave', false), 'map_grave'), button('btn gold', 'Wake all of them', () => H.warp('grave', true), 'skull')))] : []),
      box('Special places', h('div', 'spots', ...SIGHTS.map(([kind, name]) => button('btn', name, () => H.warp(kind, false), kind))), h('p', 'note', 'Press the same place again to go on to the next one.')),
      box('Time of day', range('Time of day', 0, 0.99, 0.01, c.time, clock, v => H.cheat('time', v)), h('div', 'row quicks', quick('Dawn', 0.26), quick('Noon', 0.5), quick('Dusk', 0.74), quick('Midnight', 0)), check('Freeze the clock', c.freeze, v => H.cheat('freeze', v), 'lock')),
      box('Season', h('div', 'row quicks', ...([['By the calendar', ''], ...SEASONS.map(s => [s.name, s.id])] as [string, string][]).map(([t, v]) => { const b = button('btn', t, () => { H.cheat('season', v); draw(); }, SEASONS.find(s => s.id === v)?.icon); b.setAttribute('aria-pressed', String((c.season ?? '') === v)); return b; }))),
      box('Weather', h('div', 'row quicks', ...SKY.map(([t, v]) => { const b = button('btn', t, () => { H.cheat('weather', v); draw(); }); b.setAttribute('aria-pressed', String((c.weather || 'clear') === v)); return b; })), check('Monsters at night', c.monsters, v => H.cheat('monsters', v), 'skull')),
      box('Invite a creature', check('Make it an elite', c.elite, v => H.cheat('elite', v), 'star'), h('div', 'foes', ...FOES.map(([id, n]) => { const b = h('button', 'foe', H.picture?.(id) ?? pic('g_creature', 2), h('span', '', n)); b.type = 'button'; b.onclick = () => { H.cheat('spawn', id); H.say(`${n} is on its way.`); }; return b; }))),
      box('Invite a boss', h('div', 'foes', ...([['warden', 'Hollow Warden'], ['widow', 'Salt Widow'], ['dragon', 'Ash Dragon'], ['dark', 'The Dark']] as const).map(([id, n]) => { const b = h('button', 'foe', H.picture?.(id) ?? pic('g_creature', 2), h('span', '', n)); b.type = 'button'; b.onclick = () => { H.cheat('boss', id); H.say(`${n} is on its way.`); }; return b; })), button('btn', 'Send monsters and boss away', () => { H.cheat('banish', 1); H.say('It is quiet again.'); }, 'close')),
      box('Invite an animal', h('div', 'foes', ...FAUNA.map(({ id, name }) => { const b = h('button', 'foe', H.picture?.(id) ?? pic('g_creature', 2), h('span', '', name)); b.type = 'button'; b.onclick = () => { H.cheat('animal', id); H.say(`${name} is on its way.`); }; return b; }))),
      box('Go somewhere', spots.length ? h('div', 'spots', ...spots.map(s => button('btn', s.name || 'Beacon', () => H.travel(s), g.save.lit.includes(s.id) ? 'beacon_lit' : s.kind))) : h('p', 'note', 'Places appear here once you have seen them.')));
  };
  const draw = () => { [...tabs.children].forEach((b, i) => b.setAttribute('aria-selected', String(i === page))); stage.replaceChildren(...(page ? [world()] : [rail, h('div', 'catmain', grid, h('div', 'catfoot', note, belt))])); find.hidden = !!page; };
  ([['Items', 'g_catalog'], ['World', 'sun']] as const).forEach(([t, ic], i) => { const b = h('button', '', pic(ic, 1.5), t); b.type = 'button'; b.setAttribute('role', 'tab'); b.onclick = () => { page = i; draw(); }; tabs.append(b); }); fill(); arm(null); draw();
  const paint = () => { slots.forEach((s, i) => { s.paint(); s.el.classList.toggle('sel', i === inv.sel); }); };
  H.open('Catalogue', 'catwin', [h('div', 'cathead', tabs, find), stage], e => { const n = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); if (!n || page) return false; const a = (document.activeElement as HTMLElement | null)?.dataset?.id as ItemId | undefined, id = armed ?? over ?? a; if (id) { put(id, +n[1] - 1); inv.sel = +n[1] - 1; arm(null); H.touchInv(); } return true; }, paint); paint();
}
