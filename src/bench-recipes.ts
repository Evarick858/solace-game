// What the four stations know about recipes: where each piece lies, what goes into the fire, and what a handful of things could become. No pictures here.
import { ITEMS, RECIPES, costOf } from './items';
import { isExtreme, weaponClass } from './arms';
import type { ItemId, Recipe, Station, WeaponClass } from './api';

/** Places on the cloth: T top, L and R beside it, M middle, B bottom. */
export type Key = 'T' | 'L' | 'R' | 'M' | 'B';
export const KEYS: Key[] = ['T', 'L', 'R', 'M', 'B'];
/** a material lying in some places */ export type Laid = Partial<Record<Key, ItemId>>;
/** tools and weapons are laid out in their own shape; the head first, then the haft */
const SHAPE: Record<WeaponClass, { head: Key[]; haft: Key[]; string?: Key }> = {
  pick: { head: ['L', 'T', 'R'], haft: ['M', 'B'] }, axe: { head: ['L', 'T'], haft: ['M', 'B'] }, sword: { head: ['T', 'M'], haft: ['B'] }, spear: { head: ['T'], haft: ['M', 'B'] }, dagger: { head: ['M'], haft: ['B'] }, bow: { head: ['L'], haft: ['T', 'B'], string: 'R' }, hoe: { head: ['L'], haft: ['T', 'M', 'B'] }, sickle: { head: ['L', 'T'], haft: ['B'] },
};
/** which recipes a station can make: a workbench is also a place to sit and use your hands */
export const atStation = (at: Station) => RECIPES.filter(r => r.at === at || (at === 'table' && r.at === 'hand'));
export const keyOf = (r: Recipe) => `mk:${r.out}`;
/** shaped like a tool, so the places matter and not only what lies there */ export const shaped = (r: Recipe) => (r.at === 'hand' || r.at === 'table') && !!weaponClass(r.out) && !isExtreme(r.out);
const STURDY: Record<string, number> = { stone: 6.5, iron: 9, stone_brick: 9, elder_wood: 8, plank: 8, wood: 7, copper: 6, bamboo: 7, glass: 6, soil: 8, sand: 7, bone: 5, hide: 5, wool: 4, coal: 3, fiber: 2, silk: 2, gel: 2, feather: 1, light_shard: 1, stardust: 1, yesterlight: 1 };
const plans = new Map<Recipe, { at: Laid; n: Partial<Record<Key, number>> }>();
/** Where the pieces of a recipe lie, and how many in each place. */
export function plan(r: Recipe): { at: Laid; n: Partial<Record<Key, number>> } {
  let p = plans.get(r); if (p) return p; const at: Laid = {}, n: Partial<Record<Key, number>> = {}, cost = costOf(r.cost), spread = (id: ItemId, keys: Key[], k: number) => keys.forEach((q, i) => { at[q] = id; n[q] = Math.max(1, Math.floor(k / keys.length) + (i < k % keys.length ? 1 : 0)); });
  if (shaped(r)) { const s = SHAPE[weaponClass(r.out)!], metal = cost.find(([id]) => id !== 'wood' && id !== 'fiber'); if (metal) spread(metal[0], s.head, metal[1]); spread('wood', metal ? s.haft : [...s.haft, ...s.head], r.cost.wood ?? 1); if (s.string) spread('fiber', [s.string], r.cost.fiber ?? 1); }
  else {
    const list = [...cost].sort((a, b) => (STURDY[a[0]] ?? 4) - (STURDY[b[0]] ?? 4)), total = cost.reduce((s, c) => s + c[1], 0), many = list.map(() => 1); let room = Math.min(5, total) - list.length;
    while (room-- > 0) { let b = -1, v = 1; list.forEach(([, k], i) => { const q = k / many[i]; if (q > v) { v = q; b = i; } }); if (b < 0) break; many[b]++; }
    const sum = many.reduce((a, b) => a + b, 0), order: Key[] = sum === 1 ? ['M'] : sum === 2 ? ['T', 'M'] : sum === 3 ? ['T', 'M', 'B'] : sum === 4 ? ['T', 'L', 'R', 'M'] : ['T', 'L', 'R', 'M', 'B']; let k = 0; list.forEach(([id, c], i) => { spread(id, order.slice(k, k + many[i]), c); k += many[i]; });
  }
  p = { at, n }; plans.set(r, p); return p;
}
const same = (a: Laid, b: Laid) => KEYS.every(k => a[k] === b[k]), kinds = (l: Iterable<ItemId>) => [...new Set(l)].sort().join('+');
/** Everything that could come out of what lies on the cloth. A tool needs its shape; for the rest it only matters what is there. */
export function outcomes(at: Station, laid: Laid): { list: Recipe[]; /** the right things, but not lying like any tool */ nearly: boolean } {
  const has = kinds(Object.values(laid)); if (!has) return { list: [], nearly: false }; const near = atStation(at), tool = near.find(r => shaped(r) && same(plan(r).at, laid)); if (tool) return { list: [tool], nearly: false };
  const list = near.filter(r => !shaped(r) && kinds(Object.keys(r.cost) as ItemId[]) === has); return { list, nearly: !list.length && near.some(r => shaped(r) && kinds(Object.keys(r.cost) as ItemId[]) === has) };
}
/** could anything still come of this, with more added? */
export const hopeful = (at: Station, got: ItemId[]) => atStation(at).some(r => got.every(id => id in r.cost));

/* ---------- the forge ---------- */
/** soft things do not go into a fire: they are fitted at the end */
const SOFT = new Set<string>(['wood', 'elder_wood', 'plank', 'fiber', 'wool', 'silk', 'feather', 'hide', 'bamboo']);
export const hot = (r: Recipe) => costOf(r.cost).filter(([id]) => !SOFT.has(id)), late = (r: Recipe) => costOf(r.cost).filter(([id]) => SOFT.has(id));
/** hammered on the anvil, bent over the form, or poured into sand */
export type Craft = 'anvil' | 'form' | 'sand';
export const craftOf = (r: Recipe): Craft => (weaponClass(r.out) ? 'anvil' : ITEMS[r.out].kind === 'armor' ? 'form' : 'sand');
export const molten = (got: ItemId[]) => { const k = kinds(got); return k ? RECIPES.filter(r => r.at === 'forge' && kinds(hot(r).map(c => c[0])) === k) : []; };
export const fusible = (got: ItemId[]) => RECIPES.some(r => r.at === 'forge' && got.every(id => hot(r).some(c => c[0] === id)));

/* ---------- the campfire ---------- */
export const cooked = (got: ItemId[]): Recipe | null => { const k = kinds(got); return k ? RECIPES.find(r => r.at === 'campfire' && kinds(Object.keys(r.cost) as ItemId[]) === k) ?? null : null; };
/** one thing alone is fried, everything else is stirred */ export const fried = (r: Recipe) => costOf(r.cost).length === 1 && !('milk' in r.cost);

/** things a station has any use for */
export function useful(at: Station): Set<ItemId> { return new Set(atStation(at).flatMap(r => Object.keys(r.cost) as ItemId[])); }
