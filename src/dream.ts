// The Deep Dream: an endless run of floating arenas behind the beacon fire. It lives in a corner of the world nobody can walk to, and leaves no trace in the save.
import * as THREE from 'three';
import type { EnemyId, Game, ItemId, Stats } from './api';
import type { Enemies } from './enemies';
import type { Powers } from './powers';
import type { Stars } from './stars';
import { Cloud } from './ambience';
import { B, CS, DREAM, H, Prop, PropType, hash } from './world';

interface Boon { id: string; name: string; text: string; icon: string; tone: '' | 'rare' | 'gold'; f?: (s: Stats, n: number) => void; now?: (d: Dream) => void; max?: number }
const BOONS: Boon[] = [
  { id: 'fury', name: 'Fever', text: '+20% weapon damage', icon: 'sword', tone: '', f: (s, n) => { s.dmg += 0.2 * n; } }, { id: 'haste', name: 'Quick dream', text: '+12% attack speed', icon: 'dagger', tone: '', f: (s, n) => { s.haste += 0.12 * n; } }, { id: 'crit', name: 'Clear sight', text: '+10% critical chance', icon: 'point', tone: '', f: (s, n) => { s.crit += 0.1 * n; } },
  { id: 'feet', name: 'Weightless', text: '+10% speed, dodges cost 15% less', icon: 'jump', tone: '', f: (s, n) => { s.speed += 0.1 * n; s.rollCost *= 0.85 ** n; }, max: 3 }, { id: 'guard', name: 'Blanket', text: 'Ignore 10% more damage', icon: 'shield', tone: '', f: (s, n) => { s.guard += 0.1 * n; }, max: 4 }, { id: 'heart', name: 'Second heartbeat', text: '+1 heart, and all of them filled', icon: 'heart', tone: '', now: d => { d.hearts += 2; d.fill(); } },
  { id: 'loud', name: 'Louder', text: "+30% to Lumi's powers", icon: 'pow_flare', tone: '', f: (s, n) => { s.power += 0.3 * n; } }, { id: 'eager', name: 'Kindling', text: 'Lumi gathers light 40% faster', icon: 'core_storm', tone: '', f: (s, n) => { s.charge += 0.4 * n; } }, { id: 'soup', name: 'Midnight snack', text: 'Heal fully. Kills give back half a heart', icon: 'moon_stew', tone: '', f: (s, n) => { s.leech += n; }, now: d => d.fill(), max: 2 },
  { id: 'spark', name: 'Static', text: 'Every fifth hit calls lightning', icon: 'core_storm', tone: 'rare', max: 3 }, { id: 'burst', name: 'Loud endings', text: 'The fallen burst and hurt the others', icon: 'core_ember', tone: 'rare', max: 3 }, { id: 'moon', name: 'Moon shield', text: 'Blocks one hit, comes back after 10 seconds', icon: 'moon', tone: 'rare', max: 2 },
  { id: 'zap', name: 'Awake Lumi', text: 'Lumi throws sparks at the nearest creature', icon: 'lumi_tea', tone: 'rare', max: 3 }, { id: 'glass', name: 'Glass heart', text: '+60% weapon damage, but take 25% more', icon: 'glass', tone: 'rare', f: (s, n) => { s.dmg += 0.6 * n; s.guard -= 0.25 * n; }, max: 2 },
  { id: 'again', name: 'Not awake yet', text: 'Get back up once with half your hearts', icon: 'beacon_lit', tone: 'gold', max: 1 }, { id: 'twin', name: 'Echo', text: 'Every blow lands again for 35%', icon: 'shadowbane', tone: 'gold', max: 1 }, { id: 'dawn', name: 'Little sunrise', text: "Lumi's meter fills at the start of every floor", icon: 'sun', tone: 'gold', max: 1 },
];
interface Theme { name: string; top: number; under: number; deep: number; trim: number; trees: PropType[]; pool: EnemyId[] }
const THEMES: Theme[] = [
  { name: 'A meadow you almost remember', top: B.grass, under: B.dirt, deep: B.stone, trim: B.mossy_brick, trees: ['oak', 'birch', 'flower', 'tallgrass'], pool: ['slime', 'shade', 'bandit', 'spider', 'husk'] }, { name: 'The cold side of the pillow', top: B.snow, under: B.snow, deep: B.stone, trim: B.glass, trees: ['snowpine', 'crystal', 'deadtree'], pool: ['frostling', 'wisp', 'skeleton', 'husk', 'golem'] },
  { name: 'Sand in the hourglass', top: B.sand, under: B.sand, deep: B.stone_brick, trim: B.gold, trees: ['cactus', 'bones', 'drygrass'], pool: ['scorpion', 'skeleton', 'bandit', 'seer', 'golem'] }, { name: 'The room under the stairs', top: B.dark_brick, under: B.dark_brick, deep: B.obsidian, trim: B.mossy_brick, trees: ['crystal', 'lantern', 'bones', 'glowshroom'], pool: ['bat', 'husk', 'seer', 'shade', 'orc'] },
  { name: 'Where the fire goes', top: B.basalt, under: B.basalt, deep: B.obsidian, trim: B.lava, trees: ['deadtree', 'crystal', 'bones'], pool: ['orc', 'scorpion', 'golem', 'seer', 'bat'] },
];
const G0 = 22, R0 = 13, BOSS = ['warden', 'widow', 'dragon'] as const;

export class Dream {
  active = false; floor = 0; back = { x: 0, y: 0, z: 0, time: 0 }; hearts = 0; /** set by game.ts */ onBoss: (x: number, y: number, z: number) => void = () => {}; onMove: (x: number, y: number, z: number) => void = () => {};
  private boons = new Map<string, number>(); private state: 'idle' | 'fight' | 'rest' = 'idle'; private waves = 0; private wait = 0; private pot = new Map<ItemId, number>(); private hits = 0; private zapT = 0; moonT = 0; private busy = false; private echo = false; private add: Cloud; private t = 0; private base = 1; private fallT = 0; private bossUp = false;
  constructor(private g: Game, private E: Enemies, private stars: Stars, private powers: Powers) {
    this.add = new Cloud(g.scene, 'glow', 120);
    g.on(e => {
      if (!this.active) return;
      if (e.k === 'hit' && !this.echo) {
        const h = g.hero, twin = this.n('twin'), sp = this.n('spark'); if (twin) this.strike(h.pos.x + Math.sin(h.yaw), h.pos.y, h.pos.z + Math.cos(h.yaw), 1.9, e.dmg * 0.35, 1);
        if (sp && ++this.hits % 5 === 0) { const q = E.nearest(h.pos.x, h.pos.z, 9); if (q) { E.bolt(q.x, q.y + 9, q.z, q.x, q.y + 0.4, q.z); g.sfx('zap', 0.7); this.strike(q.x, q.y, q.z, 1.6, 6 * sp * g.stats.dmg + e.dmg * 0.5 * sp, 4); } }
      } else if (e.k === 'kill') { this.put('coin', 1 + (e.elite ? 4 : 0)); if (this.n('burst')) { E.fx.ring(e.x, G0 + 0.3, e.z, 0.3, 3, 0.9, 0.4, ['#ffffff', '#ffb04a', '#e2483d']); this.strike(e.x, G0, e.z, 2.8, 7 * this.n('burst') * g.stats.dmg, 7); } }
    });
  }
  /** between floors everything on the ground comes to the hero */ get sweeping() { return this.active && this.state === 'rest'; }
  private n(id: string) { return this.boons.get(id) ?? 0; }
  private strike(x: number, y: number, z: number, r: number, dmg: number, kb: number) { this.echo = true; try { this.E.strike({ x, y, z, dirX: 0, dirZ: 1, reach: r, arc: -1, dmg: Math.max(1, dmg), kb, shot: true } as never); } finally { this.echo = false; } }
  private put(id: ItemId, n: number) { this.pot.set(id, (this.pot.get(id) ?? 0) + n); }
  fill() { this.g.maxHp = Math.min(40, this.g.maxHp + 2); this.g.hp = this.g.maxHp; this.g.ui.refresh(); }
  /** A hit is about to land. True = the moon took it. */
  shield(): boolean { const k = this.n('moon'); if (!this.active || !k || this.moonT > 0) return false; this.moonT = 10 / k; const p = this.g.hero.pos; this.g.sfx('parry'); this.E.fx.ring(p.x, p.y + 0.6, p.z, 0.4, 2.4, 0.8, 0.4, ['#ffffff', '#bcd3ff', '#5a7fd8']); this.E.fx.word('BLOCK', p.x, p.y + 2, p.z, '#bcd3ff'); return true; }

  /* ---------- the floating island ---------- */
  private build() {
    const w = this.g.world, T = THEMES[Math.floor((this.floor - 1) / 2) % THEMES.length], seed = this.floor * 77 + this.g.save.seed, cx0 = Math.floor((DREAM.x - 48) / CS), cx1 = Math.floor((DREAM.x + 48) / CS), cz0 = Math.floor((DREAM.z - 48) / CS), cz1 = Math.floor((DREAM.z + 48) / CS), boss = this.floor % 5 === 0;
    const isles = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283 + hash(i, 1, seed), d = 24 + hash(i, 2, seed) * 18; return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.2 + hash(i, 3, seed) * 3.6, y: G0 - 9 + Math.floor(hash(i, 4, seed) * 14) }; });
    const pillars = boss ? [] : Array.from({ length: 3 + Math.floor(hash(9, 9, seed) * 4) }, (_, i) => { const a = i * 2.4 + hash(i, 5, seed) * 1.5, d = 5 + hash(i, 6, seed) * 4.5; return { x: Math.round(Math.cos(a) * d), z: Math.round(Math.sin(a) * d), h: 1 + Math.floor(hash(i, 7, seed) * 3) }; });
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = w.chunk(cx, cz); c.blocks.fill(0); c.props = []; c.ground.fill(20);
      for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
        const x = cx * CS + i, z = cz * CS + j, dx = x - DREAM.x, dz = z - DREAM.z, wob = w.noise(x * 0.21, z * 0.21, seed) * 2.2, d = Math.hypot(dx + 0.5, dz + 0.5) + wob, at = j * CS + i, set = (y: number, id: number) => { if (y > 0 && y < H) c.blocks[y * 256 + at] = id; }, prop = (type: PropType, y: number) => c.props.push({ type, x, y, z, rot: Math.floor(hash(x, z, seed + 3) * 4), tint: hash(x, z, 23), hp: 999, shake: 0 } as Prop);
        if (d < R0 + 1.6) {
          const thick = Math.max(1, Math.round((R0 + 2 - d) * 0.95 + hash(x, z, seed) * 2.5)); for (let k = 0; k < Math.min(thick, G0 - 3); k++) set(G0 - 1 - k, k === 0 ? T.top : k < 3 ? T.under : hash(x, k, seed + z) > 0.93 ? B.diamond : T.deep); const ring = Math.abs(d - 8) < 0.5 || d < 1.5; if (ring && (T.trim !== B.lava || d < 1.5)) set(G0 - 1, T.trim === B.lava ? B.obsidian : T.trim);
          const p = pillars.find(p => Math.abs(p.x - dx) < 1 && Math.abs(p.z - dz) < 1), q = hash(x, z, seed + 5); if (d > R0 + 0.5) { set(G0, T.trim === B.lava ? B.obsidian : T.trim); if (q < 0.12) prop('crystal', G0 + 1); } else if (p) { for (let k = 0; k < p.h; k++) set(G0 + k, T.trim === B.glass || T.trim === B.gold ? B.stone_brick : T.trim === B.lava ? B.obsidian : T.trim); if (p.h > 1) prop('lantern', G0 + p.h); } else if (d > 9.5 && q < 0.07) { const l = T.trees; prop(l[Math.floor(q / 0.07 * l.length)], G0); } else if (d > 3 && q > 0.93 && T.top === B.grass) prop(q > 0.965 ? 'flower' : 'tuft', G0);
        } else for (const s of isles) { const e = Math.hypot(dx - s.x, dz - s.z) + wob * 0.5; if (e < s.r) { const th = Math.round((s.r - e) * 1.5) + 1; for (let k = 0; k < th; k++) set(s.y - k, k ? (k < 2 ? T.under : T.deep) : T.top); if (hash(x, z, seed + 6) < 0.2) prop(hash(x, z, seed + 7) < 0.5 ? 'crystal' : T.trees[0], s.y + 1); break; } }
      }
      c.dirty = c.propsDirty = true;
    }
    return T;
  }

  /* ---------- coming and going ---------- */
  async enter() {
    if (this.active || this.busy) return; this.busy = true; const g = this.g, p = g.hero.pos; this.back = { x: p.x, y: p.y, z: p.z, time: g.time }; this.boons.clear(); this.pot.clear(); this.floor = 0; this.hearts = 0; this.base = Math.min(4, 1 + Math.floor(g.save.lit.length / 4) + Math.min(2, g.save.bosses.length)); g.sfx('beacon_charge', 0.6); await g.ui.fade(1, 1.2, '#fff6e0');
    this.active = g.dreaming = true; this.E.clear(); this.E.quiet = true; this.stars.extra = s => { for (const [id, n] of this.boons) BOONS.find(b => b.id === id)?.f?.(s, n); }; this.stars.apply(); g.hp = g.maxHp; await this.next(true); this.busy = false; if (!g.save.flags['l:dream']) { g.save.flags['l:dream'] = 1; g.say('Lumi: So this is where it all goes when we blow it out. Do not fall off. I do not know what is under it.', 7); }
  }
  private async next(first = false) {
    const g = this.g; if (!first) await g.ui.fade(1, 0.35, '#fff6e0'); this.floor++; this.E.clear(); const T = this.build(); this.onMove(DREAM.x + 0.5, G0, DREAM.z + 5.5); this.state = 'fight'; this.waves = this.floor % 5 === 0 ? 1 : this.floor < 3 ? 1 : 2; this.wait = 1.6; this.moonT = 0; this.bossUp = false; g.hero.inv = 1.6; g.ui.dreamAt = `Floor ${this.floor}`; if (this.n('dawn')) this.powers.light = 1;
    const best = g.save.log['dream:best'] ?? 0; if (this.floor > best) g.save.log['dream:best'] = this.floor; await g.ui.fade(0, first ? 1.1 : 0.45, '#fff6e0'); g.ui.banner(`Floor ${this.floor}`, this.floor % 5 === 0 ? 'Something large is dreaming too' : T.name);
  }
  private wave() {
    const g = this.g, f = this.floor, tier = Math.min(5, this.base + Math.floor((f - 1) / 3)); this.waves--; if (f % 5 === 0) { this.bossUp = true; const id = BOSS[(f / 5 - 1) % 3], z = DREAM.z - 4.5; this.onBoss(DREAM.x + 0.5, G0, z); this.E.startBoss(id, DREAM.x + 0.5, G0, z); return; }
    const T = THEMES[Math.floor((f - 1) / 2) % THEMES.length], n = Math.min(11, 3 + Math.floor(f * 0.75)), a0 = Math.random() * 6.28; let elites = f < 3 ? 0 : Math.random() < 0.35 + f * 0.05 ? 1 + Math.floor(f / 9) : 0;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, r = 7 + Math.random() * 2.5, x = DREAM.x + Math.sin(a) * r, z = DREAM.z + Math.cos(a) * r, y = g.world.floorAt(x, G0 + 5, z), id = T.pool[Math.floor(Math.random() * Math.min(T.pool.length, 2 + Math.floor(f / 2)))]; if (Math.hypot(x - g.hero.pos.x, z - g.hero.pos.z) < 3) continue; const e = elites-- > 0 ? this.E.spawnElite(id, x, z, undefined, tier) : this.E.make(id, x, y, z, true, 1, tier); if (e) { e.born = 0.45 + i * 0.05; e.max *= 1 + f * 0.035; e.hp = e.max; } g.bits.sparkle(x, y + 0.5, z, ['#d9b0ff', '#8fe3ff'], 6, 3); }
    g.sfx('soul', 0.7);
  }
  private async cleared() {
    const g = this.g, f = this.floor, p = g.hero.pos; this.state = 'rest'; this.busy = true; g.xp(12 + f * 6); this.put('coin', 3 + f * 2); if (f % 2 === 0) this.put('light_shard', 1 + Math.floor(f / 4)); if (f % 3 === 0) this.put((['copper', 'iron', 'obsidian', 'diamond'] as const)[Math.min(3, Math.floor(f / 4))], 3); if (f % 5 === 0) { this.put((['core_ember', 'core_frost', 'core_storm', 'core_soul'] as const)[Math.floor(Math.random() * 4)], 1); this.put('light_shard', 4); if (f >= 15) this.put('dragon_scale', 2); }
    g.sfx('quest'); g.hero.cheer(1.2); g.bits.sparkle(p.x, p.y + 1, p.z, ['#d9b0ff', '#ffce5c', '#8fe3ff'], 40, 6); await new Promise(r => setTimeout(r, 1300)); if (!this.active) { this.busy = false; return; }
    const have = BOONS.filter(b => this.n(b.id) < (b.max ?? 9)), picks: Boon[] = []; while (picks.length < 3 && have.length) { const w = have.map(b => (b.tone === 'gold' ? (f % 5 === 0 ? 5 : 0.5) : b.tone === 'rare' ? 1.6 + f * 0.08 : 3) * (this.n(b.id) ? 1.2 : 1)); let k = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (k -= w[i]) > 0) i++; picks.push(have.splice(i, 1)[0]); }
    const pot = [...this.pot].reduce((a, [, n]) => a + n, 0), k = await g.ui.choose(`Floor ${f} is quiet`, 'Take one thing deeper with you, or wake up and keep everything.', picks.map(b => ({ icon: b.icon, name: b.name + (this.n(b.id) ? ` ${this.n(b.id) + 1}` : ''), text: b.text, tone: b.tone })), `Wake up with ${pot} treasures`);
    if (!this.active) { this.busy = false; return; } if (k < 0 || k >= picks.length) { this.busy = false; await this.wake(true); return; } const b = picks[k]; this.boons.set(b.id, this.n(b.id) + 1); this.stars.apply(); b.now?.(this); g.hp = Math.min(g.maxHp, g.hp + 4); g.sfx('star'); await this.next(); this.busy = false;
  }
  /** Down to nothing: stand up again, or wake with half. Called by game.ts instead of dying. */
  async fallen() { const g = this.g; if (this.n('again')) { this.boons.delete('again'); g.hp = Math.ceil(g.maxHp / 2); g.hero.inv = 2.5; g.flash(0.8); g.sfx('beacon_lit', 0.6); this.strike(g.hero.pos.x, G0, g.hero.pos.z, 7, 12, 16); g.ui.refresh(); g.say('Lumi: Five more minutes!', 3); return; } await this.wake(false); }
  async wake(won: boolean) {
    if (!this.active) return; const g = this.g, f = this.floor; this.state = 'idle'; g.hero.inv = 3; await g.ui.fade(1, won ? 0.8 : 1.3, won ? '#fff6e0' : '#05040b'); this.active = g.dreaming = false; g.ui.dreamAt = null; this.E.quiet = false; this.E.siege = 0; g.hp = 0; this.E.clear(); this.stars.extra = null; this.stars.apply(); this.boons.clear(); this.hearts = 0; this.onMove(this.back.x, this.back.y, this.back.z); g.time = this.back.time; g.hp = g.maxHp; g.hero.inv = 2; g.ui.bossBar(null); g.ui.refresh();
    const got = [...this.pot].map(([id, n]) => [id, won ? n : Math.floor(n / 2)] as [ItemId, number]).filter(q => q[1] > 0); this.pot.clear(); for (const [id, n] of got) g.give(id, n); g.log('dreams'); await g.ui.fade(0, 1, won ? '#fff6e0' : '#05040b'); g.ui.banner(won ? 'Awake' : 'You fell out of the dream', `Floor ${f}${got.length ? '. You kept what you were holding' : ''}`); g.say(won ? 'Lumi: You were smiling. And swinging your arms. Mostly swinging.' : 'Lumi: You kicked me. It is fine. What was it about?', 5);
  }

  update(dt: number) {
    if (!this.active) { if (this.add.n) { this.add.begin(); this.add.end(); } return; } const g = this.g, p = g.hero.pos; this.t += dt; this.moonT -= dt; this.fallT -= dt;
    this.add.begin(); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 4 + (i * 7.3) % 34, y = G0 - 12 + ((i * 3.7 + this.t * (0.6 + (i % 5) * 0.2)) % 26), k = 0.07 + (i % 4) * 0.025; this.add.add(DREAM.x + Math.cos(a + this.t * 0.03) * r, y, DREAM.z + Math.sin(a + this.t * 0.03) * r, k, k, k, MOTE[i % 4], 1.2, this.t + i, this.t); } if (this.n('moon') && this.moonT <= 0) for (let i = 0; i < 5; i++) { const a = this.t * 2 + i * 1.257; this.add.add(p.x + Math.cos(a) * 0.95, g.hero.visY + 0.9, p.z + Math.sin(a) * 0.95, 0.1, 0.22, 0.1, MOTE[1], 1.6, -a); } this.add.end();
    if (p.y < G0 - 4 && this.fallT <= 0) { this.fallT = 1; g.hp = Math.max(1, g.hp - 2); g.flash(0.3); g.sfx('soul'); this.onMove(DREAM.x + 0.5, G0, DREAM.z + 0.5); g.hero.inv = 1.4; g.ui.refresh(); g.say('Lumi: I TOLD you about the edge.', 3); }
    for (const e of this.E.foes) if (!e.dying && !e.fading && (e.pos.y < G0 - 3 || Math.hypot(e.pos.x - DREAM.x, e.pos.z - DREAM.z) > R0 + 3)) { const a = Math.random() * 6.28; e.pos.set(DREAM.x + Math.sin(a) * 6, G0 + 3, DREAM.z + Math.cos(a) * 6); e.vx = e.vz = e.vy = 0; }
    if ((this.zapT -= dt) <= 0 && this.n('zap')) { this.zapT = 2.4 / this.n('zap'); const L = g.lumi.root.position, q = this.E.nearest(p.x, p.z, 9); if (q) { this.E.bolt(L.x, L.y, L.z, q.x, q.y + 0.7, q.z); g.sfx('zap', 0.35); this.strike(q.x, q.y, q.z, 0.9, 5 * g.stats.power * (1 + this.floor * 0.06), 3); } }
    if (this.state !== 'fight' || this.busy || g.hp <= 0) return; if (this.E.count > 0 || this.E.boss) { this.wait = 0.7; return; } if ((this.wait -= dt) > 0) return; if (this.waves > 0) { this.wave(); this.wait = 1.2; return; } void this.cleared();
  }
}
const MOTE = ['#ffce5c', '#bcd3ff', '#d9b0ff', '#8ff0d8'].map(h => new THREE.Color(h));
