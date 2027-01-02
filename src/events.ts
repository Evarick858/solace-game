// Things that simply happen: stars that fall, and the Long Night when the Dark comes for everybody at once.
import * as THREE from 'three';
import type { Enemies } from './enemies';
import type { Game } from './api';
import { Cloud } from './ambience';
import { uniforms } from './pixel';
import { H, inAbyss, inEve } from './world';

const c = (h: string) => new THREE.Color(h), GOLD = c('#ffce5c'), PALE = c('#fff6d8'), SKY = c('#9fe4ff'), DEEP = c('#4a8fe0');
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const LONG = { every: 5, first: 4, from: 0.8, goal: (day: number) => Math.min(40, 14 + day) };
interface Fallen { x: number; y: number; z: number; t: number; state: 'fall' | 'rest'; left: number }

export class Events {
  star: Fallen | null = null; /** seconds until the next one may fall */ wait = 70; siege: { need: number; got: number; day: number } | null = null; private warned = 0; private add: Cloud; private halo: Cloud; private solid: Cloud; private t = 0; /** game.ts runs the clock faster while this is above 0 */ hurry = 0; private guard = 0;
  constructor(private g: Game, private E: Enemies) {
    this.add = new Cloud(g.scene, 'add', 90); this.halo = new Cloud(g.scene, 'halo', 12); this.solid = new Cloud(g.scene, 'glow', 14);
    g.on(e => { if (e.k === 'kill' && this.siege) { this.siege.got += e.elite ? 3 : 1; if (this.siege.got >= this.siege.need) this.dawn(); } });
  }
  get night() { return this.g.time > 0.77 || this.g.time < 0.23; }
  /** Where the arrow points, if anywhere. */
  get glows() { const s = this.star; return s && s.state === 'rest' ? [{ x: s.x, y: s.y + 1, z: s.z, r: 7 }] : []; }

  fall(near = false): boolean {
    const g = this.g, p = g.hero.pos, w = g.world; for (let k = 0; k < 24; k++) {
      const a = Math.random() * 6.28, r = near ? 9 : 24 + Math.random() * 16, x = Math.floor(p.x + Math.sin(a) * r) + 0.5, z = Math.floor(p.z + Math.cos(a) * r) + 0.5; if (w.isWater(Math.floor(x), Math.floor(z)) || w.propAt(Math.floor(x), Math.floor(z))) continue; if (w.structures(x, z, 6).length) continue;
      const y = w.floorAt(x, H, z); if (Math.abs(y - p.y) > 9) continue; this.star = { x, y, z, t: 0, state: 'fall', left: 170 }; g.sfx('meteor');
      const dir = COMPASS[(Math.round(Math.atan2(x - p.x, -(z - p.z)) / 0.7854) + 8) % 8]; setTimeout(() => { if (this.star) g.say(`Lumi: A star fell! Over there, ${dir}! It is not ONE of my cousins, but I would like to check.`, 5.5); }, 1500); return true;
    }
    return false;
  }
  /** The fallen star close to the hero, for the prompt. */
  near(): boolean { const s = this.star, p = this.g.hero.pos; return !!s && s.state === 'rest' && Math.hypot(s.x - p.x, s.z - p.z) < 2.2 && Math.abs(s.y - p.y) < 3; }
  gather() {
    const g = this.g, s = this.star; if (!s) return; this.star = null; g.ui.ping(null); g.sfx('beacon_lit', 0.35); g.sfx('star'); g.flash(0.4); g.shake(0.25); g.bits.sparkle(s.x, s.y + 0.8, s.z, ['#ffffff', '#ffe9a8', '#8fe3ff'], 60, 8, 2); g.hero.cheer(1.4);
    g.drop(s.x, s.y + 0.8, s.z, 'light_shard', 3 + Math.floor(Math.random() * 3 * g.stats.luck)); if (Math.random() < 0.35 * g.stats.luck) g.drop(s.x, s.y + 0.8, s.z, (['core_ember', 'core_frost', 'core_storm', 'core_soul'] as const)[Math.floor(Math.random() * 4)], 1); g.drop(s.x, s.y + 0.8, s.z, 'coin', 12); g.xp(45); g.log('stars_found'); g.ui.banner('A fallen star', 'Still warm');
    setTimeout(() => g.say(['Lumi: It says it slipped.', 'Lumi: Make a wish. No, do not tell me. ...Tell me.', 'Lumi: It was not my cousin. Very polite, though.'][Math.floor(Math.random() * 3)], 4), 2600);
  }

  begin() { const g = this.g, need = LONG.goal(g.day); this.siege = { need, got: 0, day: g.day }; g.save.flags.longnight = g.day; g.sfx('horn'); g.shake(0.4); g.ui.banner('The Long Night', `The Dark comes for everybody. Turn back ${need}.`); setTimeout(() => g.say('Lumi: The moon went red! It is not supposed to DO that!', 5), 3800); }
  private dawn() {
    const g = this.g, p = g.hero.pos; this.siege = null; g.ui.bossBar(null); this.E.clear(); this.hurry = 1; g.flash(0.8); g.shake(0.5); g.sfx('beacon_lit', 0.8); g.ui.banner('Dawn', 'The Dark lets go. It will remember you.'); g.log('longnights'); g.xp(140); g.hp = g.maxHp; g.ui.refresh(); g.hero.cheer(2.2);
    for (let i = 0; i < 10; i++) setTimeout(() => { g.drop(p.x + (Math.random() - 0.5) * 3, p.y + 4, p.z + (Math.random() - 0.5) * 3, i < 6 ? 'coin' : 'light_shard', i < 6 ? 6 : 1); if (i === 9) g.drop(p.x, p.y + 4, p.z, (['core_ember', 'core_frost', 'core_storm', 'core_soul'] as const)[Math.floor(Math.random() * 4)], 1); }, 300 + i * 90);
  }

  update(dt: number) {
    const g = this.g, p = g.hero.pos; this.t += dt; const quiet = !g.save.flags.lumi || g.save.lit.length < 1 || g.dreaming || inAbyss(p.x, p.z) || inEve(p.x, p.z) || !!g.enemies.boss;
    /* the Long Night */
    const due = g.day >= LONG.first && (g.day - LONG.first) % LONG.every === 0 && g.save.flags.longnight !== g.day && g.save.lit.length > 1 && !g.ended && !g.enemies.quiet;
    if (due && !quiet && g.time > 0.68 && g.time < 0.76 && this.warned !== g.day) { this.warned = g.day; g.say('Lumi: The birds stopped early today. All of them. I think tonight is a long one.', 7); g.sfx('horn', 0.25); }
    if (due && !quiet && !this.siege && g.time > LONG.from && g.time < 0.97) this.begin();
    if (this.siege) { g.ui.bossBar(`The Long Night: ${this.siege.got} of ${this.siege.need}`, this.siege.got / this.siege.need); if (!this.night) { this.siege = null; g.ui.bossBar(null); g.ui.banner('Morning', 'You are still here. That counts.'); g.xp(40); } }
    this.E.siege += ((this.siege ? 1 : 0) - this.E.siege) * Math.min(1, dt * 2); g.siege += ((this.siege ? 1 : 0) - g.siege) * Math.min(1, dt * 0.7); uniforms.uBlood.value = g.siege * (g.underground > 0.5 ? 0.3 : 1);
    if (this.hurry && g.time > 0.262 && g.time < 0.7) this.hurry = 0;
    /* falling stars */
    if (!this.star && !quiet && !this.siege && g.night > 0.8 && g.underground < 0.5 && g.rain < 0.3 && (this.wait -= dt) <= 0) this.wait = this.fall() ? 170 + Math.random() * 160 : 10;
    this.add.begin(); this.halo.begin(); this.solid.begin(); const s = this.star;
    if (s) {
      s.t += dt;
      if (s.state === 'fall') { const u = Math.min(1, s.t / 0.95), k = (1 - u) ** 1.2, x = s.x - k * 26, y = s.y + k * 30, z = s.z - k * 12; for (let i = 0; i < 26; i++) { const q = i * 0.42; this.add.add(x - q * 0.62, y + q * 0.72, z - q * 0.29, 0.7 - i * 0.024, 0.7 - i * 0.024, 0.7 - i * 0.024, i < 5 ? PALE : i < 14 ? GOLD : DEEP, 1.6 - i * 0.05); } this.halo.add(x, y, z, 3, 3, 3, GOLD, 0.8); if (u >= 1) this.land(s); }
      else {
        const b = Math.sin(this.t * 2.4) * 0.12, y = s.y + 0.75 + b; for (let i = 0; i < 3; i++) this.solid.add(s.x, y, s.z, 0.52 - i * 0.1, 0.52 - i * 0.1, 0.52 - i * 0.1, i ? PALE : GOLD, 1.7, this.t * (1.1 + i * 0.4) + i, i * 0.8 + 0.6, 0.6); for (let i = 0; i < 12; i++) this.add.add(s.x, s.y + 1.2 + i * 1.5, s.z, 0.55 - i * 0.02, 1.5, 0.55 - i * 0.02, SKY, 0.4 * (1 - i / 12), this.t * 0.4); this.add.add(s.x, s.y + 8, s.z, 0.2, 15, 0.2, GOLD, 0.5, -this.t * 0.6);
        this.halo.add(s.x, y, s.z, 2.6, 2.6, 2.6, GOLD, 0.6); if (Math.random() < dt * 8) g.bits.spark(s.x + (Math.random() - 0.5) * 1.5, s.y + 0.2, s.z + (Math.random() - 0.5) * 1.5, 0, 2.2, 0, '#ffe9a8', 1, 0.09, -0.6);
        const d = Math.hypot(s.x - p.x, s.z - p.z); g.ui.ping({ x: s.x, z: s.z, label: 'Fallen star', icon: 'star' }); if (!this.guard && d < 13) { this.guard = 1; const n = 2 + Math.min(2, Math.floor(g.save.lit.length / 3)); for (let i = 0; i < n; i++) { const a = i * 6.28 / n; this.E.spawn(this.E.sheltered ? 'slime' : i ? 'shade' : 'wisp', s.x + Math.sin(a) * 2.6, s.z + Math.cos(a) * 2.6); } }
        if ((s.left -= dt) <= 0 || g.dreaming) { this.star = null; g.ui.ping(null); if (d < 60 && !g.dreaming) g.say('Lumi: The star burned out. It is all right. They do that.', 4); }
      }
    }
    this.add.end(); this.halo.end(); this.solid.end();
  }
  private land(s: Fallen) {
    const g = this.g; s.state = 'rest'; s.t = 0; this.guard = 0; g.shake(Math.max(0.1, 0.6 - Math.hypot(s.x - g.hero.pos.x, s.z - g.hero.pos.z) / 60)); g.flash(0.3); g.bits.burst(s.x, s.y + 0.4, s.z, ['#8a5f43', '#6d7183', '#ffce5c'], 34, 7); g.bits.sparkle(s.x, s.y + 0.6, s.z, ['#ffffff', '#ffce5c', '#8fe3ff'], 40, 8); this.E.fx.ring(s.x, s.y + 0.2, s.z, 0.3, 7, 1.8, 0.7, ['#ffffff', '#ffe9a8', '#ff9a4a']);
  }
}
