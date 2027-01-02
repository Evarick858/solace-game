// What is left behind after a fall: a body that keeps everything for twenty minutes of play, and opens like a chest.
import { Hero } from './actors';
import type { Game, ItemId, Look, SaveState, Stack, Worn } from './api';
import { fixLook } from './looks';

export interface Grave { k: string; x: number; y: number; z: number; /** seconds of play left */ left: number; worn: Worn; /** 7.0, with others: whose body it is */ who?: string; look?: Look }
export const KEEP_SECONDS = 20 * 60; const STAYS = new Set<ItemId>(['whistle'] as ItemId[]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export class Remains {
  private shown = new Map<string, Hero>(); private look = 0;
  constructor(private g: Game) {}
  /** playing with others: this player's name */ me = '';
  private get list(): Grave[] { return ((this.g.save as SaveState).graves ??= []); }
  /** Everything carried and worn goes into the body. False if there was nothing. */
  leave(x: number, y: number, z: number): boolean {
    const inv = this.g.save.inv, box: (Stack | null)[] = [];
    inv.slots.forEach((s, i) => { if (s && !STAYS.has(s.id)) { box.push(s); inv.slots[i] = null; } }); const worn = { ...inv.worn };
    for (const k of Object.keys(inv.worn) as (keyof Worn)[]) { const id = inv.worn[k]; if (id) { box.push({ id: id as ItemId, n: 1 }); inv.worn[k] = null; } }
    if (!box.length) return false; const k = 'body:' + Date.now().toString(36); this.g.save.chests[k] = box; this.list.push({ k, x, y, z, left: KEEP_SECONDS, worn, ...(this.me ? { who: this.me, look: this.g.save.look } : {}) }); return true;
  }
  near(): { label: string; go: () => void } | null {
    const p = this.g.hero.pos; for (const b of this.list) if (Math.hypot(b.x - p.x, b.z - p.z) < 2.2 && Math.abs(b.y - p.y) < 3) return { label: `${b.who && b.who !== this.me ? b.who + ', or what is left,' : 'Your body,'} ${clock(b.left)} left`, go: () => { this.g.sfx('chest', 0.6); this.g.ui.chest(b.k, 'What you were carrying'); } }; return null;
  }
  marks() { return this.list; }
  update(dt: number) {
    const g = this.g; if (this.list.length) for (const b of this.list) { const was = b.left; b.left -= dt; for (const m of [300, 60]) if (was > m && b.left <= m && (!b.who || b.who === this.me)) g.ui.toast(`Your body fades in ${m / 60} ${m > 60 ? 'minutes' : 'minute'}`); }
    if ((this.look -= dt) > 0) return; this.look = 0.5;
    const gone = this.list.filter(b => b.left <= 0 || !g.save.chests[b.k]?.some(Boolean)); if (gone.length) { for (const b of gone) { if (b.left <= 0 && g.save.chests[b.k]?.some(Boolean) && (!b.who || b.who === this.me)) g.say('Lumi: The things you dropped... they are gone. I am sorry.', 5); delete g.save.chests[b.k]; g.bits.burst(b.x, b.y + 0.3, b.z, ['#cfc8ff', '#8f86b4'], 14, 2); } (g.save as SaveState).graves = this.list.filter(b => !gone.includes(b)); }
    for (const b of this.list) if (!this.shown.has(b.k)) { const h = new Hero(fixLook(b.look ?? g.save.look), false); h.setArmor(b.worn, false); h.pos.set(b.x, b.y, b.z); h.grounded = true; h.lie(true); h.yaw = (b.x * 7 + b.z * 3) % 6.28; for (let i = 0; i < 40; i++) h.animate(1 / 30, i / 30); g.scene.add(h.root); this.shown.set(b.k, h); }
    for (const [k, h] of this.shown) if (!this.list.some(b => b.k === k)) { g.scene.remove(h.root); this.shown.delete(k); }
  }
}
