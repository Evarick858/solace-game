// The four big ones: how they are won over, what saddle fits, how they throw people off, and the meter for holding on.
import type { Game, ItemId } from './api';
import { clamp } from './world';

export interface Steed {
  food: ItemId[]; /** chance that one bite is enough; every bite that was not adds to it */ luck: number; saddle: ItemId; /** x walking speed */ speed: number;
  /** the first ride: seconds to hold on, how hard each kick is, seconds between kicks, how fast a tilt grows by itself, and the chance that being thrown undoes the taming */ secs: number; kick: number; every: number; tip: number; lose: number;
  /** what the attack button does */ verb: string; cost: number;
}
export const ANGRY = 0.3, MORE = 0.05, MOST = 0.7;
export const STEEDS: Record<string, Steed> = {
  horse: { food: ['apple', 'carrot'], luck: 0.3, saddle: 'saddle_leather', speed: 2.1, secs: 5, kick: 1.3, every: 1.1, tip: 0.9, lose: 0.15, verb: 'Gallop', cost: 0.35 },
  bear: { food: ['honey', 'fish_perch', 'fish_minnow', 'fish_icefin', 'fish_sandeel', 'fish_koi', 'fish_moon', 'fish_ember', 'fish_ghost', 'fish_king', 'fish_lamp', 'fish_tide'], luck: 0.2, saddle: 'saddle_iron', speed: 1.5, secs: 7, kick: 1.45, every: 1.05, tip: 0.9, lose: 0.35, verb: 'Maul', cost: 0.12 },
  elephant: { food: ['sugarcane', 'pineapple'], luck: 0.15, saddle: 'saddle_iron', speed: 1.3, secs: 8, kick: 1.75, every: 1.1, tip: 1.0, lose: 0.4, verb: 'Charge', cost: 0.3 },
  mosshorn: { food: ['crystalbeet', 'starbean'], luck: 0.1, saddle: 'saddle_light', speed: 1.45, secs: 10, kick: 1.8, every: 0.9, tip: 1.2, lose: 0.5, verb: 'Charge', cost: 0.3 }
};

const CSS = `.buck{position:absolute;left:50%;bottom:calc(150px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(300px,62vw);padding:10px 12px 8px;display:grid;gap:7px;z-index:3;pointer-events:none}
.buck b{text-align:center;font-size:18px;line-height:20px;color:var(--cream);font-weight:400}
.bk-track{position:relative;height:18px;background:linear-gradient(90deg,#a8332f 0 14%,#b8742f 14% 30%,#3f6b46 30% 70%,#b8742f 70% 86%,#a8332f 86%);box-shadow:0 0 0 3px var(--ink)}
.bk-track i{position:absolute;top:-5px;left:50%;width:8px;height:28px;margin-left:-4px;background:#fff6e0;box-shadow:0 0 0 3px var(--ink)}
.bk-time{height:6px;background:#1b1a2b;box-shadow:0 0 0 3px var(--ink);overflow:hidden}.bk-time i{display:block;height:100%;transform-origin:0 0;background:#ffce5c}
@media (max-height:500px){.buck{bottom:auto;top:56px}}`;
/** Holding on: a needle that wants to fall over, and somebody underneath who helps it. */
export class Balance {
  /** -1 thrown left .. 1 thrown right */ x = 0; private v = 0; private next = 0.7; t = 0; /** just kicked: 1 falling to 0, and which way */ jolt = 0; side = 1; private el: HTMLElement | null = null; private pin!: HTMLElement; private bar!: HTMLElement; private word!: HTMLElement;
  constructor(private s: Steed) {}
  /** push: -1..1 from the player. Returns 'on' while it lasts. */
  step(dt: number, push: number): 'on' | 'held' | 'thrown' {
    const s = this.s, hard = 0.75 + 0.25 * Math.min(1, this.t / s.secs * 1.4); this.t += dt; this.jolt = Math.max(0, this.jolt - dt * 3);
    if ((this.next -= dt) <= 0) { this.next = s.every * (0.75 + Math.random() * 0.5); this.side = Math.random() < 0.62 ? Math.sign(this.x || Math.random() - 0.5) : Math.random() < 0.5 ? -1 : 1; this.v += this.side * s.kick * hard * (0.7 + Math.random() * 0.5); this.jolt = 1; }
    this.v += (this.x * s.tip * 2 + clamp(push, -1, 1) * 6) * dt; this.v *= Math.exp(-dt * 3); this.x += this.v * dt;
    return Math.abs(this.x) >= 1 ? 'thrown' : this.t >= s.secs ? 'held' : 'on';
  }
  draw(name: string) {
    if (!this.el) {
      if (!document.getElementById('buckcss')) { const c = document.createElement('style'); c.id = 'buckcss'; c.textContent = CSS; document.head.append(c); }
      const e = (c: string, ...k: HTMLElement[]) => { const d = document.createElement('div'); d.className = c; d.append(...k); return d; }; this.pin = document.createElement('i'); this.bar = document.createElement('i'); this.word = document.createElement('b'); this.word.textContent = document.body.classList.contains('touch') ? 'Hold on! Push the stick against the tilt' : 'Hold on! A and D against the tilt';
      this.el = e('buck px', this.word, e('bk-track', this.pin), e('bk-time', this.bar)); this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', name + ' is trying to throw you'); (document.getElementById('ui') ?? document.body).prepend(this.el);
    }
    this.pin.style.left = 50 + clamp(this.x, -1, 1) * 50 + '%'; this.bar.style.transform = `scaleX(${clamp(1 - this.t / this.s.secs, 0, 1)})`;
  }
  end() { this.el?.remove(); this.el = null; }
}
export const saddleName = (g: Game, id: string) => g.def(STEEDS[id].saddle)?.name.toLowerCase() ?? 'saddle';
