// Growing up: experience, levels, and the constellation the hero lights one star at a time. Owns g.stats.
import { wear } from './armor';
import type { Game, Stats } from './api';

export const NEUTRAL: Stats = { dmg: 1, crit: 0, critDmg: 0, haste: 1, speed: 1, rollCost: 1, breath: 1, guard: 0, leech: 0, magnet: 2.6, luck: 1, gather: 1, glow: 0, power: 1, charge: 1, arrow: 1 };
export type Branch = 'root' | 'blade' | 'hearth' | 'lantern' | 'road';
export const BRANCH: Record<Branch, { name: string; color: string }> = { root: { name: 'The Ember', color: '#ffce5c' }, blade: { name: 'The Blade', color: '#ff9a7a' }, hearth: { name: 'The Hearth', color: '#a8e05f' }, lantern: { name: 'The Lantern', color: '#8fe3ff' }, road: { name: 'The Road', color: '#d9b0ff' } };
export interface Star { id: string; b: Branch; x: number; y: number; name: string; text: string; max: number; req: string[]; big?: boolean; icon: string; f?: (s: Stats, n: number) => void }
const S = (id: string, b: Branch, x: number, y: number, icon: string, name: string, text: string, max: number, req: string, f?: Star['f'], big = false): Star => ({ id, b, x, y, icon, name, text, max, req: req ? req.split(' ') : [], f, big });
/** x and y are percent of the sky. */
export const STARS: Star[] = [
  S('ember', 'root', 50, 50, 'star', 'Ember', 'A little more of everything: +1% weapon damage and +1% light power. It never runs out.', 999, '', (s, n) => { s.dmg += n * 0.01; s.power += n * 0.01; }, true),
  // the Blade, up and to the left
  S('edge', 'blade', 41, 37, 'sword', 'Keen edge', '+6% weapon damage per star.', 3, '', (s, n) => { s.dmg += n * 0.06; }),
  S('quick', 'blade', 29, 39, 'dagger', 'Quick hands', '+7% attack speed per star.', 2, 'edge', (s, n) => { s.haste += n * 0.07; }),
  S('eye', 'blade', 34, 24, 'point', 'Sharp eye', '+4% critical chance per star.', 3, 'edge', (s, n) => { s.crit += n * 0.04; }),
  S('fletch', 'blade', 17, 32, 'bow', 'Fletcher', '+15% arrow damage per star.', 2, 'quick', (s, n) => { s.arrow += n * 0.15; }),
  S('deep', 'blade', 24, 13, 'spear', 'Deep cut', 'Critical hits do +25% more per star.', 2, 'eye', (s, n) => { s.critDmg += n * 0.25; }),
  S('hungry', 'blade', 11, 19, 'core_soul', 'Hungry blade', 'Every kill gives back a quarter of a heart.', 1, 'fletch deep', s => { s.leech += 0.5; }),
  S('steel', 'blade', 8, 6, 'shadowbane', 'Song of steel', '+12% damage, +10% attack speed, +5% critical chance.', 1, 'hungry', s => { s.dmg += 0.12; s.haste += 0.1; s.crit += 0.05; }, true),
  // the Hearth, down and to the left
  S('skin', 'hearth', 41, 63, 'shield', 'Thick skin', 'Ignore 4% more damage per star.', 3, '', (s, n) => { s.guard += n * 0.04; }),
  S('heart', 'hearth', 29, 61, 'heart', 'Big heart', '+1 heart per star.', 3, 'skin'),
  S('breath', 'hearth', 34, 76, 'stamina', 'Deep breath', 'The dash comes back 12% sooner per star.', 2, 'skin', (s, n) => { s.rollCost -= n * 0.12; }),
  S('warm', 'hearth', 17, 68, 'campfire', 'Warm blood', 'Hearts come back twice as soon after a fight.', 1, 'heart'),
  S('wind', 'hearth', 24, 87, 'dodge', 'Second wind', '+20% stamina recovery per star.', 2, 'breath', (s, n) => { s.breath += n * 0.2; }),
  S('stew', 'hearth', 11, 81, 'moon_stew', 'Good cook', 'Food heals half as much again.', 1, 'warm wind'),
  S('today', 'hearth', 8, 94, 'beacon_lit', 'Not today', 'Once a day, a blow that would end you leaves you with three hearts instead.', 1, 'stew', undefined, true),
  // the Lantern, up and to the right
  S('eager', 'lantern', 59, 37, 'core_storm', 'Eager light', 'Lumi gathers light 15% faster per star.', 3, '', (s, n) => { s.charge += n * 0.15; }),
  S('glow', 'lantern', 71, 39, 'lantern', 'Brighter', 'Lumi keeps a wider circle safe from the Dark.', 2, 'eager', (s, n) => { s.glow += n * 1.5; }),
  S('loud', 'lantern', 66, 24, 'pow_flare', 'Loud light', "Lumi's powers do 15% more per star.", 3, 'eager', (s, n) => { s.power += n * 0.15; }),
  S('lance', 'lantern', 83, 32, 'pow_lance', 'Power: Lance', 'New power. Lumi becomes a spear of light and goes straight through everything.', 1, 'glow', undefined, true),
  S('fall', 'lantern', 76, 13, 'pow_fall', 'Power: Starfall', 'New power. Ten stars come down on whoever is bothering you.', 1, 'loud', undefined, true),
  S('hglow', 'lantern', 89, 19, 'pow_hearth', 'Power: Hearthglow', 'New power. A warm circle that heals you and scorches shadows.', 1, 'lance fall', undefined, true),
  S('twin', 'lantern', 92, 6, 'lumi_tea', 'Twin flame', "Lumi's powers need 30% less light.", 1, 'hglow', undefined, true),
  // the Road, down and to the right
  S('feet', 'road', 59, 63, 'jump', 'Light feet', '+4% walking speed per star.', 3, '', (s, n) => { s.speed += n * 0.04; }),
  S('wood', 'road', 71, 61, 'axe', 'Woodwise', '+30% to trees and rocks per star.', 2, 'feet', (s, n) => { s.gather += n * 0.3; }),
  S('study', 'road', 66, 76, 'journal', 'Quick study', '+15% experience per star.', 2, 'feet'),
  S('reach', 'road', 83, 68, 'hand', 'Long reach', 'Things on the ground come to you from further away.', 2, 'wood', (s, n) => { s.magnet += n * 1.3; }),
  S('luck', 'road', 76, 87, 'diamond', 'Lucky', '+20% to rare finds per star.', 3, 'study', (s, n) => { s.luck += n * 0.2; }),
  S('coin', 'road', 89, 81, 'coin', 'Old friends', 'Coins you pick up count for a third more.', 1, 'reach luck'),
  S('cloud', 'road', 92, 94, 'glider', 'Cloud step', 'Jump once more in the air.', 1, 'coin', undefined, true),
];
const BY = new Map(STARS.map(s => [s.id, s]));
const MEALS: Record<string, [string, (s: Stats) => void]> = { ember_curry: ['+25% damage', s => { s.dmg += 0.25; }], sun_salad: ['+15% speed', s => { s.speed += 0.15; s.rollCost *= 0.85; }], moon_tart: ['15% less damage taken', s => { s.guard += 0.15; }], hunter_stew: ['20% less damage taken', s => { s.guard += 0.2; }], honey_cake: ['+20% speed', s => { s.speed += 0.2; }], truffle_roast: ['+30% damage', s => { s.dmg += 0.3; }], glow_soup: ['Lumi gathers light faster', s => { s.charge += 0.7; s.glow += 0.6; }], starfruit: ['A lucky feeling', s => { s.luck += 0.6; }],
  dreamt: ['Well rested: work goes faster', s => { s.gather += 0.25; s.speed += 0.06; s.breath *= 1.2; }], soaked: ['Warm to the bones', s => { s.guard += 0.12; s.breath *= 1.4; }], oasis_water: ['+18% speed', s => { s.speed += 0.18; }], spire_light: ['Louder light', s => { s.power += 0.5; s.charge += 0.5; }], bless_moon: ['Moon-blessed: rare finds', s => { s.luck += 0.8; }], bless_fox: ['Fox-blessed: quick and light', s => { s.speed += 0.12; s.haste += 0.15; }], bless_stone: ['Stone-blessed: hard to hurt', s => { s.guard += 0.2; }],
  star_soup: ['Lumi twice as eager', s => { s.charge += 1; }],
  nasi_goreng: ['+28% damage', s => { s.dmg += 0.28; }], rice_ball: ['+12% speed', s => { s.speed += 0.12; }], tomato_soup: ['10% less damage taken', s => { s.guard += 0.1; }], cabbage_rolls: ['18% less damage taken', s => { s.guard += 0.18; }], garden_stew: ['+30% digging and chopping', s => { s.gather += 0.3; s.breath *= 1.15; }], strawberry_cake: ['+18% speed', s => { s.speed += 0.18; }], grape_juice: ['Dodges cost less', s => { s.rollCost *= 0.8; }],
  pineapple_skewer: ['+15% attack speed', s => { s.haste += 0.15; }], coffee_cup: ['+15% speed, +10% attack speed', s => { s.speed += 0.15; s.haste += 0.1; }], star_dumplings: ['Lumi gathers light faster', s => { s.charge += 0.9; s.power += 0.15; }], crystal_borscht: ['+15% critical chance', s => { s.crit += 0.15; }], ghost_pickles: ['Rare finds come easier', s => { s.luck += 0.6; }], cinder_noodles: ['No cold gets in, +15% damage', s => { s.dmg += 0.15; }], sleepbell_milk: ['Dodge comes back sooner', s => { s.breath *= 1.6; s.guard += 0.06; }],
  kale_soup: ['No cold gets in', s => { s.guard += 0.05; }], porridge: ['Dodge comes back sooner', s => { s.breath *= 1.5; s.rollCost *= 0.85; }], miners_pie: ['+40% digging and chopping', s => { s.gather += 0.4; }], fish_chowder: ['Rare finds come easier', s => { s.luck += 0.5; }],
  pumpkin_pie: ['+10% speed, +15% digging', s => { s.speed += 0.1; s.gather += 0.15; }], frost_sorbet: ['+12% attack speed', s => { s.haste += 0.12; }], moon_stew: ['10% less damage taken', s => { s.guard += 0.1; }], berry_pie: ['+10% speed', s => { s.speed += 0.1; }], fruit_bowl: ['Dodges cost less', s => { s.rollCost *= 0.75; }] };
/** These last longer than the rest. */
const LONG = new Set(['cinder_noodles', 'garden_stew', 'ghost_pickles', 'rice_ball', 'sleepbell_milk', 'kale_soup', 'porridge', 'miners_pie', 'fish_chowder']);
export const mealText = (id: string) => (MEALS[id] ? `${MEALS[id][0]}, ${LONG.has(id) ? 4 : 2} min` : '');
export const isMeal = (id: string) => id in MEALS;
/** Experience needed to go from level n to n + 1. */
export const need = (n: number) => 36 + n * 22;

export class Stars {
  level = 1; into = 0; /** extra changes for this moment only (the dream) */ extra: ((s: Stats) => void) | null = null; private pulse = 0; private hush = 0; private owed = 0;
  constructor(private g: Game) { this.count(); this.apply(); }
  private count() { let n = 1, x = this.g.save.xp; while (x >= need(n)) x -= need(n++); this.level = n; this.into = x; }
  rank(id: string) { let n = 0; for (const q of this.g.save.stars) if (q === id) n++; return n; }
  has(id: string) { return this.g.save.stars.includes(id); }
  get points() { return this.level - 1 - this.g.save.stars.length; }
  apply() { const s: Stats = { ...NEUTRAL }; for (const q of STARS) { const n = this.rank(q.id); if (n && q.f) q.f(s, n); } wear(this.g.save.inv.worn, s); this.extra?.(s); this.belly?.(s); for (const b of this.buffs) b.f(s); s.rollCost = Math.max(0.35, s.rollCost); s.guard = Math.min(0.5, s.guard); Object.assign(this.g.stats, s); }
  gain(n: number) {
    const g = this.g; if (!(n > 0)) return; g.save.xp += Math.round(n * (1 + this.rank('study') * 0.15)); const was = this.level; this.count(); if (this.level > was) { this.owed += this.level - was; }
  }
  /** good food works for a while */ buffs: { id: string; t: number; name: string; f: (s: Stats) => void }[] = [];
  /** set by homestead.ts */ belly: ((s: Stats) => void) | null = null;
  /** an effect with a length of its own */ boost(id: string, secs: number) { const m = MEALS[id]; if (!m) return; this.buffs = this.buffs.filter(b => b.id !== id); this.buffs.push({ id, t: secs, name: m[0], f: m[1] }); this.apply(); }
  eat(id: string, quiet = false) { const m = MEALS[id]; if (!m) return; this.buffs = this.buffs.filter(b => b.id !== id); this.buffs.push({ id, t: LONG.has(id) ? 240 : 120, name: m[0], f: m[1] }); this.apply(); if (!quiet) this.g.ui.toast(`${m[0]} for ${LONG.has(id) ? 'four' : 'two'} minutes`); this.g.sfx('levelup', 0.35); }
  open(id: string): 'full' | 'ready' | 'poor' | 'far' { const s = BY.get(id)!; if (this.rank(id) >= s.max) return 'full'; if (s.req.length && !s.req.some(q => this.has(q))) return 'far'; return this.points > 0 ? 'ready' : 'poor'; }
  light(id: string): boolean { if (this.open(id) !== 'ready') return false; this.g.save.stars.push(id); this.apply(); return true; }
  update(dt: number) {
    const g = this.g, p = g.hero.pos; this.hush -= dt; if (this.buffs.length) { let end = false; for (const b of this.buffs) if ((b.t -= dt) <= 0) { end = true; g.ui.toast(`${b.name} wore off`); } if (end) { this.buffs = this.buffs.filter(b => b.t > 0); this.apply(); } }
    if (this.owed && this.hush <= 0 && !g.ui.open) { // the moment itself
      this.owed = 0; this.hush = 3; this.pulse = 1.1; g.sfx('levelup', 0.8); if (g.enemies.boss || g.siege > 0.3) g.ui.toast(`Level ${this.level}`); else g.ui.banner(`Level ${this.level}`, this.points > 1 ? `${this.points} stars to light` : 'A star to light'); g.bits.sparkle(p.x, p.y + 0.8, p.z, ['#ffce5c', '#fff6c9', '#8fe3ff'], 34, 5, -2); g.hp = Math.min(g.maxHp, g.hp + 4); g.ui.refresh();
      if (this.level === 2) setTimeout(() => g.say(`Lumi: You have grown stronger. I can see it from here. Look up${document.body.classList.contains('touch') ? ', tap your level' : ', press N'}. One of those stars is yours.`, 7), 3600);
    }
    if (this.pulse > 0) { this.pulse -= dt; const a = this.pulse * 14; for (let k = 0; k < 2; k++) g.bits.spark(p.x + Math.cos(a + k * Math.PI) * 0.8, g.hero.visY + (1.1 - this.pulse) * 2.4, p.z + Math.sin(a + k * Math.PI) * 0.8, 0, 0.6, 0, k ? '#8fe3ff' : '#ffce5c', 0.5, 0.11); }
  }

  /** The sky window. */
  show() {
    const g = this.g, sky = document.createElement('div'), cv = document.createElement('canvas'), info = document.createElement('div'); sky.className = 'sky'; info.className = 'card skyinfo'; sky.append(cv); let cur = this.has('edge') ? 'ember' : 'edge', raf = 0, burst: { x: number; y: number; t: number; c: string } | null = null;
    const nodes = new Map<string, HTMLButtonElement>();
    for (const s of STARS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'node' + (s.big ? ' big' : ''); b.style.left = s.x + '%'; b.style.top = s.y + '%'; b.style.setProperty('--c', BRANCH[s.b].color); b.append(g.ui.icon(s.icon, s.big ? 2 : 1.5), document.createElement('b')); b.onclick = () => { if (cur === s.id && matchMedia('(pointer:fine)').matches && this.open(s.id) === 'ready') { buy(); return; } cur = s.id; paint(); }; b.onfocus = () => { if (b.matches(':focus-visible')) { cur = s.id; paint(); } }; nodes.set(s.id, b); sky.append(b); }
    for (const k of ['blade', 'hearth', 'lantern', 'road'] as const) { const t = document.createElement('span'); t.textContent = BRANCH[k].name; t.className = 'skyname ' + k; t.style.color = BRANCH[k].color; sky.append(t); }
    const w = g.ui.window('sky', 'Your sky', 'skywin', ['KeyN'], sky, info);
    const buy = () => { const s = BY.get(cur)!; if (!this.light(cur)) { g.sfx('deny'); return; } g.sfx('star'); burst = { x: s.x, y: s.y, t: 0, c: BRANCH[s.b].color }; g.log('stars'); const pw = { lance: 'lance', fall: 'fall', hglow: 'hearth' }[cur]; if (pw) g.save.power = pw; g.ui.refresh(); paint(); };
    const go = document.createElement('button'); go.type = 'button'; go.className = 'btn gold'; go.onclick = buy;
    const paint = () => {
      const s = BY.get(cur)!, n = this.rank(cur), st = this.open(cur), el = (t: string, c: string, x: string) => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; };
      for (const [id, b] of nodes) { const q = BY.get(id)!, r = this.rank(id), o = this.open(id); b.className = `node${q.big ? ' big' : ''} ${o}${r ? ' on' : ''}${id === cur ? ' sel' : ''}`; b.lastChild!.textContent = q.max > 1 && q.max < 99 ? `${r}/${q.max}` : q.max >= 99 && r ? String(r) : ''; b.ariaLabel = `${q.name}, ${r} lit`; }
      const h = el('h4', '', s.name); h.style.color = BRANCH[s.b].color; go.textContent = st === 'full' ? 'Lit' : st === 'far' ? 'Light a star next to it first' : st === 'poor' ? 'Not yet' : 'Light this star'; go.disabled = st !== 'ready'; go.classList.toggle('gold', st === 'ready');
      info.replaceChildren(el('small', '', `Level ${this.level}, ${Math.max(0, this.points)} star${this.points === 1 ? '' : 's'} to light`), h, el('p', 'desc', s.text), el('p', 'fact', s.max > 1 && s.max < 99 ? `${n} of ${s.max} lit` : BRANCH[s.b].name), go);
      const bar = el('div', 'xpbar', ''), i = document.createElement('i'); i.style.width = (this.into / need(this.level)) * 100 + '%'; bar.append(i); info.append(bar, el('small', '', `${this.into} / ${need(this.level)} experience`));
    };
    const dots = Array.from({ length: 170 }, (_, i) => { const r = (k: number) => { const v = Math.sin(i * k) * 43758.5; return v - Math.floor(v); }; return [r(12.9), r(78.2), r(37.7), r(9.1)]; }); let last = performance.now();
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw); const W = cv.clientWidth >> 1, H = cv.clientHeight >> 1; if (!W) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d')!, t = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      const gr = x.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W * 0.62); gr.addColorStop(0, '#2b2352'); gr.addColorStop(0.5, '#171436'); gr.addColorStop(1, '#0b0a1c'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
      for (const [a, b, c, d] of dots) { x.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * (0.4 + c) + d * 9)); x.fillStyle = d > 0.8 ? '#ffe3a8' : d > 0.6 ? '#a8d8ff' : '#ffffff'; x.fillRect(Math.floor(a * W), Math.floor(b * H), c > 0.93 ? 2 : 1, c > 0.93 ? 2 : 1); } x.globalAlpha = 1;
      const line = (a: Star, b: Star) => { const on = this.has(a.id) && this.has(b.id), half = this.has(a.id) || this.has(b.id) || a.id === 'ember', n = Math.ceil(Math.hypot((a.x - b.x) * W, (a.y - b.y) * H) / 100 / (on ? 1 : 4)), run = (t * 0.35) % 1; for (let i = 0; i <= n; i++) { const k = i / n, d = Math.abs(k - run); x.globalAlpha = on ? 0.75 + (d < 0.08 ? 0.25 : 0) : half ? 0.5 : 0.2; x.fillStyle = on ? (d < 0.08 ? '#ffffff' : BRANCH[b.b].color) : '#8a86b8'; const s = on ? 2 : 1; x.fillRect(Math.round((a.x + (b.x - a.x) * k) * W / 100), Math.round((a.y + (b.y - a.y) * k) * H / 100), s, s); } x.globalAlpha = 1; };
      for (const s of STARS) if (s.id !== 'ember') { if (!s.req.length) line(BY.get('ember')!, s); for (const q of s.req) line(BY.get(q)!, s); }
      for (const s of STARS) if (this.has(s.id)) { const r = (s.big ? 21 : 15) + Math.sin(t * 2 + s.x) * 2, q = x.createRadialGradient(s.x * W / 100, s.y * H / 100, 1, s.x * W / 100, s.y * H / 100, r); q.addColorStop(0, BRANCH[s.b].color + 'cc'); q.addColorStop(1, BRANCH[s.b].color + '00'); x.fillStyle = q; x.fillRect(s.x * W / 100 - r, s.y * H / 100 - r, r * 2, r * 2); }
      if (burst) { burst.t += dt; const u = burst.t / 0.8; if (u >= 1) burst = null; else for (let i = 0; i < 22; i++) { const a = i * 0.2856, d = u * (22 + (i % 3) * 14); x.globalAlpha = 1 - u; x.fillStyle = i % 2 ? '#ffffff' : burst.c; x.fillRect(Math.round(burst.x * W / 100 + Math.cos(a) * d), Math.round(burst.y * H / 100 + Math.sin(a) * d), 2, 2); } x.globalAlpha = 1; }
    };
    paint(); raf = requestAnimationFrame(draw); w.refresh = paint; w.close = () => cancelAnimationFrame(raf); if (this.points > 0) { const f = STARS.find(s => s.id !== 'ember' && this.open(s.id) === 'ready'); if (f) { cur = f.id; paint(); } } nodes.get(cur)!.focus({ preventScroll: true });
  }
}
