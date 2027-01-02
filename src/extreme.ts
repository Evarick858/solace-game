// The four Extreme weapons of the first Solace, reborn: Heatstrike, Skyreach, Ashura, Dawnpiercer. Each lives in its own file; here they are handed the button.
import { isExtreme, type ExtremeId } from './arms';
import { Kit, TRICKLE, clamp, type Arm, type Gauge } from './extreme-core';
import { Heatstrike } from './extreme-heatstrike';
import { Skyreach } from './extreme-skyreach';
import { Ashura } from './extreme-ashura';
import { Dawnpiercer } from './extreme-dawnpiercer';
import type { Game, Sfx } from './api';
import type { Fx } from './weapons';
import { PALS } from './vfx';

/** seconds on the button for the big one */ const HOLD = 0.65;
const MAKE: Record<ExtremeId, (k: Kit) => Arm> = { heatstrike: k => new Heatstrike(k), skyreach: k => new Skyreach(k), ashura: k => new Ashura(k), dawnpiercer: k => new Dawnpiercer(k) };
/** played without a sound when the weapon is first taken in hand, so that its voices are ready */ const WAKE: Record<ExtremeId, Sfx> = { heatstrike: 'fx:heat_swing', skyreach: 'fx:sky_thrust', ashura: 'fx:ashura_chain', dawnpiercer: 'fx:dawn_shot' };

/** the first full bar ever */ const HINT: Record<ExtremeId, string> = { ashura: 'Lumi: The chains are shaking. Let go, then press and HOLD.', skyreach: 'Lumi: The staff hums a cold song. Let go, then press and HOLD.', heatstrike: 'Lumi: That hammer is about to drip. Let go, then press and HOLD.', dawnpiercer: 'Lumi: That bow is brighter than me. Rude. Let go, then press and HOLD.' };
export class ExtremeCombat {
  /** a move is under way: the hero walks at half speed and does not turn by walking */ busy = false;
  /** x walking speed */ slowMul = 1;
  /** x damage the hero takes (less while Ashura is unchained); game.ts multiplies it in */ guard = 1;
  /** what the small bar over the hotbar shows, 0..1; null = no bar */ gauge: Gauge | null = null; /** see Arm.mood */ mood = 0; hue = 0; lens = -0.3;
  private kit: Kit; private arms: Partial<Record<ExtremeId, Arm>> = {}; private all: Arm[] = []; private arm: Arm | null = null; private down = false; private queued = false;
  constructor(private g: Game, fx: Fx, /** damage of the weapon in hand with stars and crits of the hero worked in */ power: () => number) { this.kit = new Kit(g, fx, power); }
  /** With a full bar the button waits: let go at once and it is an ordinary blow, hold it and it is the big one. */
  press() { this.down = true; this.spent = false; const now = this.g.held()?.id; if (this.arm && this.arm.id === now && this.arm.gauge?.full) { this.arming = 0.001; return; } this.queued = true; }
  release() { if (this.arming > 0) this.queued = true; this.arming = 0; this.down = this.spent = false; }
  /** seconds the button has been held for the big one */ private arming = 0; /** it went off; the finger is still down */ private spent = false;
  /** Stop everything now: a roll, a swim, another weapon in hand, death. Called every frame meanwhile. */
  cancel() { this.queued = false; this.arming = 0; this.arm?.forget(); this.arm?.stop(); this.busy = false; this.slowMul = 1; this.guard = 1; }
  private kept = 0;
  /** A little comes by itself, standing still or on the road. What there is goes into the save: it takes too long to lose. */
  private trickle(a: Arm, dt: number) { const was = a.fuel, g = this.g; if (was < 1 && !a.mood && a.gauge && !a.on) { a.fuel = Math.min(1, was + dt * TRICKLE); if (a.fuel >= 1) { const p = g.hero.pos; g.sfx('fx:ready', 0.9); this.kit.v.wave(p.x, p.y, p.z, 0.4, 2, 0.7, 0.3, PALS.light); } } }
  /** Every frame, also while another weapon is in hand (id = null), so that what lies on the ground can finish. */
  update(dt: number, id: ExtremeId | null) {
    if (id && this.g.hp <= 0) { this.cancel(); id = null; }
    if (id && this.arm?.id !== id) { this.arm?.stop(); let a = this.arms[id]; if (!a) { a = this.arms[id] = MAKE[id](this.kit); this.all.push(a); a.fuel = clamp(this.g.save.flags['fuel:' + id] || 0); } this.arm = a; this.g.sfx(WAKE[id], 0.02); }
    const a = this.arm; if (id && a) {
      if (this.arming > 0) { const had = this.arming; this.arming += dt; if (had < 0.12 && this.arming >= 0.12) this.g.sfx('fx:ready', 0.5); if (this.arming >= HOLD) { this.arming = 0; this.spent = true; if (a.ult()) { try { navigator.vibrate?.(30); } catch { /* not here */ } } } }
      if (a.step(dt, (this.down && !this.spent && this.arming <= 0) || this.queued)) this.queued = false; this.busy = a.on; this.slowMul = a.slowMul; this.guard = a.guard; }
    const now = this.g.held()?.id, held = isExtreme(now) ? now : null; if (a && a.id === held) this.trickle(a, dt); if ((this.kept -= dt) <= 0) { this.kept = 2; for (const q of this.all) this.g.save.flags['fuel:' + q.id] = Math.round(q.fuel * 1000) / 1000; } for (const q of this.all) q.ground(dt, q.id === held); this.kit.update(dt); this.mood = 0; for (const q of this.all) if (q.mood > this.mood && this.g.hp > 0) { this.mood = q.mood; this.hue = q.hue; this.lens = q.lens; } this.gauge = a && a.id === held ? a.gauge : null; if (this.gauge) this.gauge.hold = clamp((this.arming - 0.12) / (HOLD - 0.12));
    if (held && this.gauge?.full && this.spent === false && !this.g.save.flags['l:big']) { this.g.save.flags['l:big'] = 1; this.g.say(HINT[held], 7); }
  }
}
