// Trees people plant: saplings become trees after two nights, elder saplings become an elder after four.
import type { Game, SaveState } from './api';
import { growElder } from './elder';
import { SEA, type Biome, type PropType } from './world';

const KIND: Partial<Record<Biome, PropType[]>> = { snow: ['snowpine'], desert: ['palm'], blossom: ['blossom', 'willow'], jungle: ['mangotree', 'palm'], savanna: ['thorntree'], marsh: ['mangrove'], forest: ['pine', 'parasol', 'oak'], meadow: ['oak', 'parasol', 'birch'] };
export class Grove {
  private t = 0;
  constructor(private g: Game, private changed: () => void) {}
  /** Looks after every planted sapling now and then, so time slept or spent far away counts too. */
  update(dt: number) {
    if ((this.t -= dt) > 0) return; this.t = 1.5; const g = this.g, w = g.world, born = ((g.save as SaveState).sprouts ??= {}), now = g.day + g.time, alive = new Set<string>();
    for (const [type, x, y, z] of [...w.addedProps]) {
      if (type !== 'sapling' && type !== 'elder_sapling') continue; const k = `${x},${y},${z}`; alive.add(k); if (born[k] === undefined) { born[k] = now; continue; } const big = type === 'elder_sapling'; if (now - born[k] < (big ? 4 : 2)) continue;
      const p = g.hero.pos; if (Math.hypot(p.x - x, p.z - z) < (big ? 9 : 1.6)) { if (big && !g.save.flags['l:elder']) { g.save.flags['l:elder'] = 1; g.say('Lumi: Step back a little. I think it is waiting for us to give it room.', 5); } continue; }
      const q = w.propAt(x, z, y); if (!q || q.type !== type) continue; w.removeProp(q); delete born[k];
      if (!big) { const l = KIND[w.biome(x, z)] ?? ['oak' as PropType]; w.addProp(l[Math.abs(x * 7 + z * 3) % l.length], x, y, z, (x + z) & 3); }
      else { const e = growElder(x, y, z, w.seed + Math.floor(now), 0.72); for (const [a, b, c, id] of e.cells) if (b >= y ? !w.get(a, b, c) : w.get(a, b, c)) w.set(a, b, c, id); for (const [t, a, b, c, r] of e.crowns) w.addProp(t, a, b, c, r); g.say('Lumi: Look! It grew. It is holding its arms out. That is where the house goes.', 5); g.xp(30); }
      g.sfx('quest', 0.5, x, z); g.bits.sparkle(x + 0.5, y + 1.5, z + 0.5, ['#a3cf8c', '#ffce5c', '#ffffff'], big ? 50 : 16, big ? 7 : 3); this.changed();
    }
    for (const k in born) if (!alive.has(k)) delete born[k];
  }
}
/** Soil, not stone, not planks, not the bottom of a lake. */
export const canRoot = (top: number, y: number, soft: Set<number>) => y >= SEA && soft.has(top);
