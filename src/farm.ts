// A small garden: seeds go into any soft ground, grow in healed land (faster in rain), and turn into food worth cooking.
import type { Game, ItemId } from './api';
import { seasonAt } from './seasons';
import { B, Prop } from './world';

export type CropId = 'sunroot' | 'emberpepper' | 'moonmelon' | 'puffwheat' | 'pumpkin' | 'frostberry';
export const CROPS: Record<CropId, { name: string; secs: number; yields: number }> = { puffwheat: { name: 'puffwheat', secs: 260, yields: 3 }, sunroot: { name: 'sunroot', secs: 340, yields: 2 }, emberpepper: { name: 'ember pepper', secs: 430, yields: 2 }, moonmelon: { name: 'moon melon', secs: 560, yields: 1 }, pumpkin: { name: 'pumpkin', secs: 480, yields: 1 }, frostberry: { name: 'frostberry', secs: 300, yields: 3 } };
const SOFT = new Set<number>([B.grass, B.forest, B.dirt, B.farmland, B.petal_grass, B.lush_turf, B.gold_turf, B.myco_turf, B.mud]);
export const isCrop = (t: string) => t === 'sprout' || t.startsWith('stalk_') || t.startsWith('ripe_');

export class Farm {
  private wait = 1; /** from the weather */ sky = 1; constructor(private g: Game) {}
  /** null = the seed may go here */ refuse(x: number, y: number, z: number): string | null { return SOFT.has(this.g.world.get(x, y - 1, z)) ? null : 'Lumi: Seeds like soft ground. That is not soft ground.'; }
  plant(id: ItemId, x: number, y: number, z: number) { const w = this.g.world; if (w.get(x, y - 1, z) !== B.farmland) w.set(x, y - 1, z, B.farmland); w.addProp('sprout' as never, x, y, z, 0); this.g.save.crops.push([id.replace('seed_', ''), x, y, z, 0]); this.g.log('planted'); }
  private find(x: number, y: number, z: number) { return this.g.save.crops.findIndex(c => c[1] === x && c[2] === y && c[3] === z); }
  /** A crop prop was pulled out or picked. */
  pull(p: Prop) {
    const g = this.g, i = this.find(p.x, p.y, p.z), c = i >= 0 ? g.save.crops.splice(i, 1)[0] : null, kind = (c?.[0] ?? p.type.replace(/^(stalk|ripe)_/, '')) as CropId, ripe = p.type.startsWith('ripe_'); g.world.removeProp(p); if (!CROPS[kind]) return;
    const X = p.x + 0.5, Z = p.z + 0.5; g.bits.burst(X, p.y + 0.5, Z, ['#8fbf6a', '#ffce5c', '#e9d6ab'], ripe ? 16 : 6, 2.6); if (ripe) { g.drop(X, p.y + 0.6, Z, kind as ItemId, CROPS[kind].yields + (Math.random() < 0.4 * g.stats.luck ? 1 : 0)); g.xp(6); g.log('harvest'); g.log('harvest:' + kind); g.sfx('pickup'); } g.drop(X, p.y + 0.5, Z, `seed_${kind}` as ItemId, ripe && Math.random() < 0.55 ? 2 : 1);
  }
  update(dt: number) {
    if ((this.wait -= dt) > 0) return; const g = this.g, w = g.world, step = 1 - this.wait; this.wait = 1; let ripe = 0;
    for (const c of g.save.crops) {
      const k = CROPS[c[0] as CropId]; if (!k || c[4] >= k.secs) continue; const lit = g.creative || g.dark(c[1], c[3]) < 0.5, was = c[4]; c[4] = Math.min(k.secs, c[4] + step * (lit ? (g.creative ? 6 : 1) * (1 + g.rain) * this.sky * (c[0] === 'frostberry' ? (g.season === 'winter' ? 2 : 0.7) : c[0] === 'pumpkin' && g.season === 'autumn' ? 2 : seasonAt(g.day).s.grow) : 0)); const at = (v: number) => (v >= k.secs ? 2 : v > k.secs * 0.45 ? 1 : 0);
      if (at(c[4]) !== at(was)) { const near = Math.hypot(c[1] - g.hero.pos.x, c[3] - g.hero.pos.z) < 60; w.addProp((at(c[4]) === 2 ? 'ripe_' : 'stalk_') + c[0] as never, c[1], c[2], c[3], 0); if (near) { g.bits.sparkle(c[1] + 0.5, c[2] + 0.5, c[3] + 0.5, ['#8fbf6a', '#ffce5c'], 7, 2); if (at(c[4]) === 2) ripe++; } }
    }
    if (ripe && !g.save.flags['l:ripe']) { g.save.flags['l:ripe'] = 1; g.say('Lumi: It GREW! We did nothing and it grew! Farming is the best kind of fighting.', 5); }
  }
  /** Drop crops whose plant is gone. */
  tidy() { const w = this.g.world; this.g.save.crops = this.g.save.crops.filter(c => { const p = w.propAt(c[1], c[3], c[2]); return !!p && p.y === c[2] && isCrop(p.type); }); }
}
