// The four Extreme weapons of the first Solace, reborn: Heatstrike, Skyreach, Ashura, Dawnpiercer. Each lives in its own file; here they are handed the button.
import { isExtreme, type ExtremeId } from './arms';
import { Kit, type Arm, type Gauge } from './extreme-core';
import { Heatstrike } from './extreme-heatstrike';
import { Skyreach } from './extreme-skyreach';
import { Ashura } from './extreme-ashura';
import { Dawnpiercer } from './extreme-dawnpiercer';
import type { Game, Sfx } from './api';
import type { Fx } from './weapons';

const MAKE: Record<ExtremeId, (k: Kit) => Arm> = { heatstrike: k => new Heatstrike(k), skyreach: k => new Skyreach(k), ashura: k => new Ashura(k), dawnpiercer: k => new Dawnpiercer(k) };
/** played without a sound when the weapon is first taken in hand, so that its voices are ready */ const WAKE: Record<ExtremeId, Sfx> = { heatstrike: 'fx:heat_swing', skyreach: 'fx:sky_thrust', ashura: 'fx:ashura_chain', dawnpiercer: 'fx:dawn_shot' };

export class ExtremeCombat {
  /** a move is under way: the hero walks at half speed and does not turn by walking */ busy = false;
  /** x walking speed */ slowMul = 1;
  /** x damage the hero takes (Ashura mode halves it); game.ts multiplies it in */ guard = 1;
  /** what the small bar over the hotbar shows, 0..1; null = no bar */ gauge: Gauge | null = null;
  private kit: Kit; private arms: Partial<Record<ExtremeId, Arm>> = {}; private all: Arm[] = []; private arm: Arm | null = null; private down = false; private queued = false;
  constructor(private g: Game, fx: Fx, /** damage of the weapon in hand with stars and crits of the hero worked in */ power: () => number) { this.kit = new Kit(g, fx, power); }
  press() { this.down = this.queued = true; }
  release() { this.down = false; }
  /** Stop everything now: a roll, a swim, another weapon in hand, death. Called every frame meanwhile. */
  cancel() { this.queued = false; this.arm?.stop(); this.busy = false; this.slowMul = 1; this.guard = 1; }
  /** Every frame, also while another weapon is in hand (id = null), so that what lies on the ground can finish. */
  update(dt: number, id: ExtremeId | null) {
    if (id && this.g.hp <= 0) { this.cancel(); id = null; }
    if (id && this.arm?.id !== id) { this.arm?.stop(); let a = this.arms[id]; if (!a) { a = this.arms[id] = MAKE[id](this.kit); this.all.push(a); } this.arm = a; this.g.sfx(WAKE[id], 0.02); }
    const a = this.arm; if (id && a) { if (a.step(dt, this.down || this.queued)) this.queued = false; this.busy = a.on; this.slowMul = a.slowMul; this.guard = a.guard; }
    const now = this.g.held()?.id, held = isExtreme(now) ? now : null; for (const q of this.all) q.ground(dt, q.id === held); this.kit.update(dt); this.gauge = a && a.id === held ? a.gauge : null;
  }
}
