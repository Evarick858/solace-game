// Fishing: cast, wait, watch the bobber dip, hook it, then keep the net on the fish until it gives up.
import * as THREE from 'three';
import type { FishId, Game, ItemId } from './api';
import { boxGeo, itemMat } from './actors';
import { icon } from './icons';
import { Fx, itemMesh } from './weapons';
import { uniforms } from './pixel';
import { SEA, WATER_Y, clamp } from './world';

const rnd = (a: number, b: number) => a + Math.random() * (b - a), DROPS = ['#bfeaf0', '#7fc4d6', '#eafcff'], RING = ['#ffffff', '#bfeaf0', '#7fc4d6'];
/** wild = how nervously it swims, xp = what it teaches, line = what Lumi says the first time */
const FISH: Record<FishId, { wild: number; xp: number; rare?: boolean; line: string }> = {
  fish_minnow: { wild: 0.5, xp: 4, line: 'Small! Perfect, but small. Do not tell it I said so.' },
  fish_perch: { wild: 0.66, xp: 5, line: 'Stripes! It dressed up for us.' },
  fish_koi: { wild: 0.9, xp: 12, rare: true, line: 'A koi! Somebody wished on that one once. I can tell.' },
  fish_sandeel: { wild: 0.72, xp: 6, line: 'It looks like a rope that changed its mind.' },
  fish_icefin: { wild: 0.8, xp: 8, line: 'Cold! It is a fish AND a popsicle.' },
  fish_ghost: { wild: 1.02, xp: 14, rare: true, line: 'I can see you through it. Hello.' },
  fish_ember: { wild: 1.1, xp: 14, rare: true, line: 'It swims in the Dark and burns anyway. I like it a lot.' },
  fish_tide: { wild: 0.95, xp: 12, line: 'So fast! It was halfway to somewhere.' },
  fish_lamp: { wild: 1.08, xp: 16, rare: true, line: 'It has a LAMP. On its HEAD. We are related.' },
  fish_king: { wild: 1.34, xp: 45, rare: true, line: 'That is the king. I think we should bow. You hold, I bow.' },
  fish_moon: { wild: 1.24, xp: 30, rare: true, line: 'You caught the moon! No, wait. A cousin.' },
};
const SOGGY: [ItemId, string][] = [['wool', 'Soggy wool. Somewhere a very wet sheep is judging us.'], ['bone', 'A bone. I asked around. Nobody is missing it.'], ['arrow', 'An arrow. Somebody tried fishing the fast way.'], ['torch', 'A drowned torch. It is a little offended.'], ['fiber', 'Seaweed. The river sends its regards.']];

const CSS = `.fishbox{position:absolute;top:44%;left:calc(50% + var(--fx,112px));transform:translate(-50%,-50%);width:74px;padding:9px 9px 6px;display:grid;grid-template:auto auto/32px 12px;gap:6px 8px;justify-content:center;animation:open .16s;--fh:212px}
.fishbox.left{--fx:-112px}.fishbox.won{animation:pop .3s}.fishbox.lost{opacity:0;transition:opacity .2s}
.fb-track{position:relative;height:var(--fh);background:linear-gradient(#4f9fd0 0 4px,#2f6ea6 4px 22%,#25578c 22% 48%,#1d4474 48% 76%,#16335c 76%);box-shadow:0 0 0 3px var(--ink);overflow:hidden}
.fb-track::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(#ffffff14 0 2px,transparent 2px 23px)}
.fb-zone{position:absolute;left:0;right:0;top:0;background:#a8e05f73;box-shadow:inset 0 0 0 3px #d4f59a,inset 0 0 0 5px #1b1a2b66}.fb-zone.on{background:#ffce5c9c;box-shadow:inset 0 0 0 3px #fff6e0,inset 0 0 0 5px #1b1a2b66}
.fb-fish{position:absolute;left:0;top:0;z-index:1;width:32px;height:32px}.fb-fish.rare{filter:drop-shadow(0 0 3px #ffce5c) drop-shadow(0 0 5px #ffce5c)}
.fb-prog{position:relative;height:var(--fh);background:#1b1a2b;box-shadow:0 0 0 3px var(--ink),inset 0 0 0 2px var(--line);overflow:hidden}.fb-prog i{position:absolute;inset:2px;transform-origin:0 100%;background:linear-gradient(90deg,#ffe39a 0 34%,#ffce5c 34% 70%,#d8943f 70%)}.fb-prog.low i{background:var(--bad)}
.fb-hint{grid-column:1/3;display:flex;align-items:center;justify-content:center;gap:4px;font-size:16px;line-height:20px;color:var(--cream)}.fb-hint .pxi{width:20px!important;height:20px!important}
@media (max-height:500px){.fishbox{--fh:158px;top:43%}}
@media (max-width:640px) and (min-height:501px){.fishbox{--fx:92px;--fh:180px;top:42%}.fishbox.left{--fx:-92px}}`;

/** Has no beacon healed this place? (g.dark would count Lumi's own light, and she is always near.) */
const swallowed = (x: number, z: number) => !uniforms.uLit.value.some(c => c.z > 0 && Math.hypot(x - c.x, z - c.y) < c.z - 4);

type State = 'off' | 'wind' | 'fly' | 'wait' | 'nibble' | 'bite' | 'fight' | 'leap' | 'show';
export class Fishing {
  private st: State = 'off'; private t = 0; private wait = 0; private nibs = 0; private bob: THREE.Mesh; private line: THREE.Line; private shade: THREE.Mesh; private catch: THREE.Object3D | null = null; private fx: Fx;
  private at = new THREE.Vector3(); private home = new THREE.Vector3(); private tip = new THREE.Vector3(); private from = new THREE.Vector3(); private dip = 0; private dipV = 0; private tick = 0; private hp = 0; private hintT = -99; private swim = 0;
  private prize: { id: ItemId; n: number; fish: FishId | null; wild: number; rare: boolean; line: string } | null = null;
  // the catch game, everything in 0 (bottom) .. 1 (top)
  private hold = false; private zone = 0; private zoneV = 0; private size = 0.3; private fish = 0.5; private fishV = 0; private goal = 0.5; private goalT = 0; private win = 0; private grace = 0;
  private box: HTMLElement | null = null; private zoneEl!: HTMLElement; private fishEl!: HTMLElement; private progEl!: HTMLElement; private hintEl!: HTMLElement; private h = 0;

  constructor(private g: Game) {
    this.fx = new Fx(g.scene, g.world, () => g.view?.camera);
    this.bob = new THREE.Mesh(boxGeo([[-0.1, -0.12, -0.1, 0.2, 0.12, 0.2, '#fff6e0'], [-0.13, -0.02, -0.13, 0.26, 0.13, 0.26, '#e2483d'], [-0.09, 0.1, -0.09, 0.18, 0.05, 0.18, '#ff8a78'], [-0.03, 0.14, -0.03, 0.06, 0.12, 0.06, '#fff6e0']]), itemMat); this.bob.castShadow = true;
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), new THREE.LineBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.85, depthWrite: false })); this.line.frustumCulled = false; this.line.renderOrder = 4;
    this.shade = new THREE.Mesh(boxGeo([[-0.12, 0, -0.26, 0.24, 0.01, 0.46, '#062238'], [-0.07, 0, 0.18, 0.14, 0.01, 0.12, '#062238'], [-0.05, 0, -0.38, 0.1, 0.01, 0.14, '#062238'], [-0.14, 0, -0.5, 0.28, 0.01, 0.13, '#062238']]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })); this.shade.renderOrder = 2;
  }
  get active() { return this.st !== 'off'; }

  /* ---------- the button ---------- */
  press(): boolean {
    const g = this.g; if (this.st === 'show') this.stop(); if (this.st === 'off') return this.cast();
    if (this.st === 'wait') { g.sfx('reel', 0.5); this.splash(4); this.stop(); } // changed my mind
    else if (this.st === 'nibble') { this.wait = rnd(1.6, 3.4); this.go('wait'); this.dipV = 1.5; this.splash(5); g.say('Lumi: Too soon! It only had a sniff. Wait for the big dip.', 3); }
    else if (this.st === 'bite') this.hook();
    else if (this.st === 'fight') this.hold = true;
    return true;
  }
  release() { this.hold = false; }
  /** Put everything away. A fish already in the air still counts. */
  cancel() { if (this.st === 'off') return; if (this.st === 'leap') this.award(); this.stop(); }

  /* ---------- casting ---------- */
  private wet(x: number, z: number, y: number, tidy: boolean) { const w = this.g.world, X = Math.floor(x), Z = Math.floor(z); return w.isWater(X, Z) && w.floorAt(x, y + 2, z) < SEA && !(tidy && w.propAt(X, Z)); }
  private cast(): boolean {
    const g = this.g, h = g.hero, p = h.pos; if (h.riding > 0) return true; /* still sliding off the saddle */ if (h.swimming || !h.grounded || g.hp <= 0) return false; let spot: [number, number, number] | null = null;
    if (p.y < SEA + 7) find: for (const tidy of [true, false]) for (const a of [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7]) for (const d of innerWidth < innerHeight ? [2.6, 2.2, 3, 1.8, 3.4, 4] : [3.4, 3, 3.8, 2.6, 4.2, 2.1, 1.6]) { const yaw = h.yaw + a, x = p.x + Math.sin(yaw) * d, z = p.z + Math.cos(yaw) * d; if (this.wet(x, z, p.y, tidy) && this.wet(x + 0.3, z, p.y, false) && this.wet(x - 0.3, z, p.y, false) && this.wet(x, z + 0.3, p.y, false) && this.wet(x, z - 0.3, p.y, false)) { spot = [x, z, yaw]; break find; } }
    if (!spot) { if (g.t - this.hintT > 12) { this.hintT = g.t; g.say('Lumi: Fish prefer the wet kind of ground. Face some water.', 3.5); } return false; }
    this.at.set(spot[0], WATER_Y, spot[1]); this.home.copy(p); this.hp = g.hp; h.yaw = h.fishYaw = spot[2]; h.fishing = 1; h.cancel(); this.hold = false; this.prize = null; this.dip = this.dipV = 0; this.go('wind'); return true;
  }
  private go(s: State) { this.st = s; this.t = 0; }
  private stop() {
    const g = this.g; this.st = 'off'; g.hero.fishing = 0; this.hold = false; g.scene.remove(this.bob, this.line, this.shade); if (this.catch) { g.scene.remove(this.catch); this.catch = null; } this.prize = null; if (this.box) this.box.hidden = true;
  }
  private splash(n: number, vol = 0.3) { const g = this.g, a = this.at; g.bits.burst(a.x, WATER_Y, a.z, DROPS, n, 2); this.fx.ring(a.x, WATER_Y + 0.04, a.z, 0.1, 0.9, 0.22, 0.6, RING); g.sfx('splash', vol, a.x, a.z); }

  /** What lives here, right now. */
  private pick() {
    const g = this.g, a = this.at, L = g.stats?.luck ?? 1, b = g.world.biome(Math.floor(a.x), Math.floor(a.z)), night = g.night > 0.5, deep = g.underground > 0.5, dark = deep || (!g.ended && swallowed(a.x, a.z)), mild = b === 'meadow' || b === 'forest' || b === 'blossom', w: [FishId, number][] = [];
    const sea = g.world.sea(a.x, a.z); if (sea > 0.3 && Math.random() < 0.07 + 0.04 * L) return { id: 'bottle_map' as ItemId, n: 1, fish: null, wild: 0.5, rare: true, line: 'A bottle! With a letter in it! No. With an X in it. Better.' };
    if (Math.random() < 0.12) {
      const r = Math.random(), s = SOGGY[Math.floor(Math.random() * SOGGY.length)], q: [ItemId, number, string] = r < 0.4 ? ['coin', 5 + Math.floor(Math.random() * 10 * L), 'Coins! The river was saving up.'] : r < 0.52 + 0.06 * L ? ['light_shard', 1, 'A light shard! Something down there was still glowing.'] : r < 0.76 ? ['copper', 2, 'Copper. Heavy fish. Poor swimmer.'] : [s[0], 1, s[1]];
      return { id: q[0], n: q[1], fish: null, wild: 0.42, rare: false, line: q[2] };
    }
    if (mild) w.push(['fish_minnow', 5], ['fish_perch', 4]); if (mild && !night && !dark) w.push(['fish_koi', 1.9 * L]); if (b === 'desert') w.push(['fish_sandeel', 6]); if (b === 'snow') w.push(['fish_icefin', 6]);
    if (night && !deep) w.push(['fish_ghost', 2.4 * L]); if (dark) w.push(['fish_ember', 3 * L]); if (night && !dark) w.push(['fish_moon', 0.6 * L]); if (sea > 0.3) { w.push(['fish_tide', 7]); if (night || dark) w.push(['fish_lamp', 2.6 * L]); } if (sea > 0.85) w.push(['fish_king', 0.5 * L]);
    let r = Math.random() * w.reduce((s, q) => s + q[1], 0), id = w[0][0]; for (const [k, n] of w) { if ((r -= n) <= 0) { id = k; break; } } const f = FISH[id]; return { id: id as ItemId, n: 1, fish: id, wild: f.wild, rare: !!f.rare, line: f.line };
  }

  /* ---------- the catch game ---------- */
  private hook() {
    const g = this.g, q = (this.prize = this.pick()); this.go('fight'); g.hero.fishing = 3; this.hold = true; this.size = clamp(0.36 - q.wild * 0.1, 0.23, 0.34); this.zone = 0.3; this.zoneV = 0; this.fish = 0.42; this.fishV = 0; this.goal = 0.5; this.goalT = 0.5; this.win = 0.34; this.grace = 1.3; this.tick = 0;
    g.sfx('reel'); g.shake(0.08); this.splash(12, 0.6); this.panel(q.rare, !q.fish); if (!g.save.flags.fished) g.say('Lumi: Hold to lift the net, let go to let it sink. Stay on the fish!', 5);
  }
  private panel(rare: boolean, chest: boolean) {
    if (!this.box) {
      const s = document.createElement('style'), e = (c: string, ...k: Node[]) => { const d = document.createElement('div'); d.className = c; d.append(...k); return d; }; s.textContent = CSS; document.head.append(s);
      this.zoneEl = e('fb-zone'); this.fishEl = e('fb-fish'); this.progEl = document.createElement('i'); this.hintEl = e('fb-hint'); this.box = e('fishbox px hud-a', e('fb-track', this.zoneEl, this.fishEl), e('fb-prog', this.progEl), this.hintEl); this.box.setAttribute('aria-hidden', 'true');
    }
    const b = this.box, r = this.g.view.right, p = this.g.hero.pos, root = document.getElementById('ui') ?? document.body; if (b.parentNode !== root) root.prepend(b); b.hidden = false; b.classList.remove('won', 'lost'); b.classList.toggle('left', (this.at.x - p.x) * r.x + (this.at.z - p.z) * r.z > 0.4); // never over the water you look at
    this.fishEl.replaceChildren(icon(chest ? 'chest' : 'fish_minnow', 2)); this.fishEl.classList.toggle('rare', rare); this.hintEl.replaceChildren(icon(document.body.classList.contains('touch') ? 'sword' : 'hand', 1.25), 'Hold'); this.h = (this.fishEl.parentNode as HTMLElement).clientHeight || 200; this.zoneEl.style.height = this.size * 100 + '%'; this.draw(false);
  }
  private draw(on: boolean) {
    const H = this.h, k = this.fish; this.zoneEl.style.transform = `translateY(${Math.round((1 - this.zone - this.size) * H)}px)`; this.fishEl.style.transform = `translate(${Math.round(Math.sin(this.t * 9) * 1.5)}px,${Math.round((1 - k) * H - 16)}px) rotate(${clamp(-this.fishV * 24, -30, 30).toFixed(0)}deg)`;
    this.progEl.style.transform = `scaleY(${this.win.toFixed(3)})`; this.zoneEl.classList.toggle('on', on); (this.progEl.parentNode as HTMLElement).classList.toggle('low', this.win < 0.2);
  }
  private fight(dt: number) {
    const g = this.g, q = this.prize!, W = q.wild; this.grace -= dt;
    // the net: a light push up, a soft fall, a small bounce at both ends
    this.zoneV = (this.zoneV + (this.hold ? 2.7 : -2.3) * dt) * Math.exp(-dt * 1.5); this.zone += this.zoneV * dt; const top = 1 - this.size; if (this.zone < 0) { this.zone = 0; this.zoneV *= -0.3; } if (this.zone > top) { this.zone = top; this.zoneV *= -0.3; }
    if ((this.goalT -= dt) < 0) { this.goalT = rnd(0.55, 1.5) / (0.6 + W * 0.55); this.goal = clamp(this.fish + rnd(0.16, 0.3 + W * 0.3) * (Math.random() < 0.5 ? -1 : 1), 0.08, 0.92); }
    this.fishV += ((this.goal - this.fish) * (7 + W * 9) - this.fishV * (4.5 + W)) * dt; this.fish = clamp(this.fish + this.fishV * dt, 0.06, 0.94);
    const on = this.fish > this.zone - 0.015 && this.fish < this.zone + this.size + 0.015; this.win += on ? dt * (0.33 - W * 0.07) : this.grace > 0 ? 0 : -dt * 0.17; this.draw(on);
    // out on the water: it darts about and the line sings
    this.swim += dt * (2 + W * 2.4); const a = this.at, X = a.x + Math.sin(this.swim * 1.3) * 0.32, Z = a.z + Math.cos(this.swim * 1.9) * 0.32; this.bob.position.set(X, WATER_Y - 0.1 + Math.sin(this.t * 17) * 0.05, Z); this.bob.rotation.set(Math.sin(this.t * 13) * 0.4, 0, Math.cos(this.t * 11) * 0.4);
    this.shade.position.set(X, WATER_Y + 0.02, Z); this.shade.rotation.y = Math.atan2(Math.cos(this.swim * 1.3), -Math.sin(this.swim * 1.9)); this.shade.scale.setScalar(q.rare ? 1.35 : 1.05);
    if ((this.tick -= dt) < 0) { this.tick = on ? 0.24 : 0.36; if (on) g.sfx('reel', 0.45); g.bits.burst(X, WATER_Y, Z, DROPS, on ? 3 : 5, 1.6); this.fx.ring(X, WATER_Y + 0.04, Z, 0.1, 0.7, 0.2, 0.45, RING); }
    if (this.win >= 1) this.land(); else if (this.win <= 0) { g.sfx('deny', 0.6); this.splash(8, 0.5); this.box!.hidden = true; g.say(['Lumi: It got away. It will tell stories about you.', 'Lumi: So close! It winked at me.', 'Lumi: Next one. That one had an appointment.'][Math.floor(Math.random() * 3)], 3); this.stop(); }
  }
  private land() {
    const g = this.g, q = this.prize!; this.go('leap'); this.box!.classList.add('won', 'lost'); g.hero.fishing = 4; this.from.copy(this.bob.position); this.splash(20, 0.8); this.fx.ring(this.from.x, WATER_Y + 0.05, this.from.z, 0.2, 1.7, 0.4, 0.6, RING); g.sfx('equip', 0.6); g.scene.remove(this.shade, this.bob, this.line); this.catch = itemMesh(q.id); g.scene.add(this.catch); this.moveCatch(0, 0.016);
  }
  private moveCatch(u: number, dt: number) {
    const m = this.catch!, h = this.g.hero, f = this.from, y = h.visY + 2.05, R = this.g.view.right; m.position.set(f.x + (h.pos.x - f.x) * u, f.y + (y - f.y) * u + Math.sin(u * Math.PI) * 1.5, f.z + (h.pos.z - f.z) * u); m.scale.setScalar(1.4 + u * 0.9); m.rotation.set(-(1 - u) * 1.3 + Math.sin(this.t * 24) * 0.25 * (1 - u * 0.6), Math.atan2(R.x, R.z) + (1 - u) * 7, 0, 'YXZ');
    if (u < 1 && Math.random() < dt * 40) this.g.bits.spark(m.position.x, m.position.y, m.position.z, rnd(-0.6, 0.6), 0.4, rnd(-0.6, 0.6), this.prize!.rare ? '#ffe27a' : '#bfeaf0', 0.45, 0.08, 7);
  }
  private award() {
    const g = this.g, q = this.prize; if (!q) return; const fl = g.save.flags; g.give(q.id, q.n); fl.fished = (fl.fished || 0) + 1;
    if (q.fish) { const id = q.fish; g.emit({ k: 'fish', id }); g.log?.('fish:' + id); g.xp?.(FISH[id].xp); if (!fl['f:' + id]) { fl['f:' + id] = 1; g.say('Lumi: ' + q.line, 4); } } else { g.xp?.(3); g.say('Lumi: ' + q.line, 4); }
    this.prize = null;
  }

  /* ---------- every frame, after hero.animate ---------- */
  update(dt: number) {
    this.fx.update(dt); if (this.st === 'off') return; const g = this.g, h = g.hero, p = h.pos, a = this.at, s = this.st; this.t += dt;
    if (s === 'show') { // held up for everyone to see
      const m = this.catch!, R = g.view.right; m.position.set(p.x, h.visY + h.riding + 2.1 + Math.abs(Math.sin(g.t * 7)) * 0.2, p.z); m.rotation.set(0, Math.atan2(R.x, R.z) + Math.sin(this.t * 3) * 0.35, 0); m.scale.setScalar(2.3 * Math.min(1, (1.35 - this.t) * 7)); if (this.t > 1.32) this.stop(); return;
    }
    if (g.ui.open || g.hp < this.hp || g.held()?.id !== 'rod' || h.swimming || h.riding > 0 || h.rolling > 0 || Math.hypot(p.x - this.home.x, p.z - this.home.z) > 0.55 || Math.abs(p.y - this.home.y) > 1.6) { this.cancel(); return; } this.hp = g.hp;
    h.rodTip(this.tip);
    if (s === 'wind') { if (this.t > 0.26) { h.fishing = 2; g.sfx('cast'); this.go('fly'); this.from.copy(this.tip); g.scene.add(this.bob, this.line); this.bob.position.copy(this.tip); this.bob.rotation.set(0, 0, 0); this.string(0); } return; }
    if (s === 'fly') {
      const u = Math.min(1, this.t / 0.6); this.bob.position.set(this.from.x + (a.x - this.from.x) * u, this.from.y + (WATER_Y - this.from.y) * u * u + Math.sin(u * Math.PI) * 1.1, this.from.z + (a.z - this.from.z) * u); this.bob.rotation.x = u * 9; this.string(0.2);
      if (u >= 1) { this.go('wait'); this.wait = rnd(2, 6); this.splash(9, 0.5); this.dip = -0.2; this.dipV = 0; this.bob.rotation.set(0, 0, 0); this.swim = Math.random() * 6; g.scene.add(this.shade); } return;
    }
    if (s === 'leap') { const u = Math.min(1, this.t / 0.72); this.moveCatch(u * (0.6 + 0.4 * u), dt); if (this.t > 0.3) this.box!.hidden = true; if (u >= 1) { const rare = this.prize!.rare, V = g.view.view; h.fishing = 0; if (h.speed < 0.3) h.yaw = Math.atan2(-V.x, -V.z); h.cheer(1.3); // turn round and show it to you
        g.bits.sparkle(p.x, h.visY + 2.1, p.z, rare ? ['#ffe27a', '#fff6e0', '#ffce5c'] : ['#bfeaf0', '#fff6e0'], rare ? 26 : 12, rare ? 4 : 2.6); g.sfx(rare ? 'levelup' : 'quest', rare ? 0.7 : 0.4); this.award(); this.go('show'); } return; }
    if (s === 'fight') { this.fight(dt); if (this.st === 'fight') this.string(0.03); return; }
    // the bobber is a cork on a spring; the shadow of the fish circles closer
    this.dipV += (-this.dip * 60 - this.dipV * 5) * dt; this.dip += this.dipV * dt; const y = s === 'bite' ? -0.24 + Math.sin(this.t * 22) * 0.06 : Math.sin(g.t * 2.3) * 0.025 + this.dip; this.bob.position.set(a.x, WATER_Y + y, a.z); this.bob.rotation.z = Math.sin(g.t * 1.9) * 0.12 + this.dip * 1.5;
    const near = s === 'wait' ? clamp(this.wait / 3, 0, 1) : 0, r = 0.42 + near * 1.5; this.swim += dt * (0.7 + (1 - near) * 0.9); this.shade.visible = near < 0.98 && this.wet(a.x + Math.sin(this.swim) * r, a.z + Math.cos(this.swim) * r, p.y, false); const c = s === 'bite' ? 0.1 : r; this.shade.position.set(a.x + Math.sin(this.swim) * c, WATER_Y + 0.02, a.z + Math.cos(this.swim) * c); this.shade.rotation.y = this.swim + Math.PI / 2; this.shade.scale.setScalar(1.05 * Math.min(1, (1 - near) * 2 + 0.3)); (this.shade.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.min(1, (1 - near) * 2.5);
    this.string(s === 'bite' ? 0.08 : 0.42);
    if (s === 'wait') { if ((this.tick -= dt) < 0) { this.tick = 1.5; this.fx.ring(a.x, WATER_Y + 0.04, a.z, 0.1, 0.55, 0.13, 0.9, RING); } if ((this.wait -= dt) <= 0) { this.go('nibble'); this.nibs = 1 + Math.floor(Math.random() * 3); this.tick = 0.1; } }
    else if (s === 'nibble') { if ((this.tick -= dt) < 0) { if (this.nibs-- > 0) { this.tick = rnd(0.45, 0.85); this.dipV = -1.5; g.sfx('splash', 0.1, a.x, a.z); this.fx.ring(a.x, WATER_Y + 0.04, a.z, 0.1, 0.5, 0.16, 0.45, RING); } else { this.go('bite'); g.sfx('bite'); this.splash(11, 0.5); if (innerWidth < innerHeight) this.fx.word('!', p.x, h.visY + 2, p.z, '#ffce5c', 1.8); else this.fx.word('!', a.x, WATER_Y + 0.55, a.z, '#ffce5c', 2.2); this.tick = 0.35; g.shake(0.05); } } }
    else if (s === 'bite') { if ((this.tick -= dt) < 0) { this.tick = 0.35; g.bits.burst(a.x, WATER_Y, a.z, DROPS, 4, 1.5); this.fx.ring(a.x, WATER_Y + 0.04, a.z, 0.1, 0.8, 0.2, 0.4, RING); } if (this.t > 1.35) { this.go('wait'); this.wait = rnd(2, 5); this.tick = 0.5; this.dipV = 1.2; g.say('Lumi: It let go. They come back, if you wait.', 2.5); } }
  }
  /** The line, from the end of the rod to the bobber, with some slack. */
  private string(sag: number) { const p = this.line.geometry.attributes.position as THREE.BufferAttribute, a = this.tip, b = this.bob.position; for (let i = 0; i < 14; i++) { const u = i / 13; p.setXYZ(i, a.x + (b.x - a.x) * u, a.y + (b.y + 0.2 - a.y) * u - Math.sin(u * Math.PI) * sag, a.z + (b.z - a.z) * u); } p.needsUpdate = true; }
}
