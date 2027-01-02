// Weapon and tool icons, 32x32. Drawn in the same units as weapon-models.ts ("along" the haft, then "across" it) with the colours of arms.ts,
// so the picture in the bag is the thing in the hand. The weapon is laid on the diagonal, grip bottom left, and lit from the top left.
import { themeOf, weaponClass, weaponTier } from './arms';
import type { ArmTheme } from './arms';
import type { WeaponClass } from './api';

const N = 32, INK = '#15131f';
type Ramp = readonly [string, string, string, string]; // lit edge, lit body, shaded body, shaded edge
type Pt = [number, number];
interface Part { in(a: number, s: number, px: number): boolean; ramp: Ramp; mid: number; soft: boolean; pts: Pt[]; grow: number }

/** Collects shapes in weapon units, then fits them to the icon and paints them hard-edged. */
class Smith {
  private parts: Part[] = []; private pins: [number, number, string[], string][] = [];
  /** how much thicker, and for bows how much deeper, than the model */ wide = 1; deep = 1; /** leans curved blades back onto the diagonal, radians */ turn = 0;
  /** a filled outline "a,s a,s ..."; mid = where the lit half of the body turns into the shaded half */
  poly(ramp: Ramp, shape: string | number[][], mid = 1e-4, soft = false) {
    const p = (typeof shape === 'string' ? shape.split(' ').map(q => q.split(',').map(Number)) : shape) as Pt[];
    this.parts.push({ ramp, mid, soft, pts: p, grow: 0, in(a, s) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ai, si] = p[i], [aj, sj] = p[j]; if ((si > s) !== (sj > s) && a < ((aj - ai) * (s - si)) / (sj - si) + ai) r = !r; } return r; } }); return this;
  }
  /** the same outline on both sides */
  twin(ramp: Ramp, shape: string) { const p = shape.split(' ').map(q => q.split(',').map(Number)); this.poly(ramp, p, 9); return this.poly(ramp, p.map(([a, s]) => [a, -s]), 9); }
  /** a thick line through points; w = half width at the start and the end */
  line(ramp: Ramp, shape: string, w: number, w1 = w, mid = 9) {
    const p = shape.split(' ').map(q => q.split(',').map(Number) as Pt), n = p.length - 1;
    this.parts.push({ ramp, mid, soft: false, pts: p, grow: Math.max(w, w1), in(a, s, px) { for (let i = 0; i < n; i++) { const [a0, s0] = p[i], da = p[i + 1][0] - a0, ds = p[i + 1][1] - s0, t = Math.max(0, Math.min(1, ((a - a0) * da + (s - s0) * ds) / (da * da + ds * ds))); if (Math.hypot(a - a0 - da * t, s - s0 - ds * t) <= Math.max((w > 0 ? 0.72 : 0.37) / px, w + (w1 - w) * ((i + t) / n))) return true; } return false; } }); return this;
  }
  lines(ramp: Ramp, shape: string, w: number, w1 = w) { this.line(ramp, shape, w, w1); return this.line(ramp, shape.split(' ').map(q => { const [a, s] = q.split(','); return a + ',' + -s; }).join(' '), w, w1); }
  /** the haft with wrapping: from, to, half width, positions of the bands */
  haft(g: Ramp, a: number, b: number, w: number, bands: number[] = [], k: Ramp = g) { this.line(g, `${a},0 ${b},0`, w); for (const q of bands) this.line(k, `${q},${-w * 1.25} ${q},${w * 1.25}`, 0.02); return this; }
  /** a little stamp of pixels: rows of characters, '.' = leave, other = index into the colours */
  pin(a: number, s: number, rows: string, ...colours: string[]) { this.pins.push([a, s, rows.split('/'), colours.join()]); return this; }
  private to(a: number, s: number): Pt { const c = Math.cos(this.turn), n = Math.sin(this.turn); a *= this.deep; s *= this.wide; return [a * c - s * n, s * c + a * n]; }
  paint(max: number): HTMLCanvasElement {
    let l = 9, r = -9, u = 9, d = -9; for (const p of this.parts) for (const [e, q] of p.pts) { const [a, s] = this.to(e, q), g = p.grow * 1.2; l = Math.min(l, a + s - g); r = Math.max(r, a + s + g); u = Math.min(u, s - a - g); d = Math.max(d, s - a + g); }
    const K = Math.min(max / Math.SQRT2, 29 / Math.max(r - l, d - u)), px = K * Math.SQRT2, X = 15.5 - ((l + r) / 2) * K, Y = Math.round(X + 15.5 - ((u + d) / 2) * K) - X; // the axis runs exactly through pixel corners
    const c0 = Math.cos(this.turn), n0 = Math.sin(this.turn), buf: (string | null)[] = new Array(N * N).fill(null), at = (x: number, y: number) => (x >= 0 && y >= 0 && x < N && y < N ? buf[y * N + x] : null);
    for (const p of this.parts) {
      const on = (x: number, y: number) => { const f = (x - X) / K, g = (y - Y) / K, a = (f - g) / 2, s = (f + g) / 2; return p.in((a * c0 + s * n0) / this.deep, (s * c0 - a * n0) / this.wide, px); };
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (on(x, y)) {
        const f = (x - X) / K, g = (y - Y) / K, s = (((f + g) / 2) * c0 - ((f - g) / 2) * n0) / this.wide, lit = !on(x - 1, y) || !on(x, y - 1) || (p.soft && !on(x - 1, y - 1)), dark = !on(x + 1, y) || !on(x, y + 1) || (p.soft && !on(x + 1, y + 1));
        buf[y * N + x] = p.ramp[lit ? 0 : dark ? 3 : s < p.mid ? 1 : 2];
      }
    }
    for (const [a, s, rows, c] of this.pins) { const col = c.split(','), w = rows[0].length, [a1, s1] = this.to(a, s), x0 = Math.round(X + (a1 + s1) * K - (w - 1) / 2), y0 = Math.round(Y + (s1 - a1) * K - (rows.length - 1) / 2); rows.forEach((row, j) => [...row].forEach((q, i) => { const x = x0 + i, y = y0 + j; if (q !== '.' && x > 0 && y > 0 && x < N - 1 && y < N - 1) buf[y * N + x] = col[+q]; })); }
    const rim: number[] = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) rim.push(y * N + x); for (const i of rim) buf[i] = INK;
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d')!; buf.forEach((q, i) => { if (q) { c.fillStyle = q; c.fillRect(i % N, Math.floor(i / N), 1, 1); } }); return cv;
  }
}

interface Kit { M: Ramp; /** duller metal for the back of a head */ B: Ramp; K: Ramp; H: Ramp; G: Ramp; m: ArmTheme['metal']; k: ArmTheme['trim']; glow: string; hot: string }
const kit = (a: ArmTheme): Kit => ({ M: [a.metal[4], a.metal[3], a.metal[2], a.metal[1]], B: [a.metal[3], a.metal[2], a.metal[2], a.metal[1]], K: [a.trim[2], a.trim[1], a.trim[1], a.trim[0]], H: [a.grip[2], a.grip[1], a.grip[1], a.grip[0]], G: [a.fx[4], a.glow, a.glow, a.fx[2]], m: a.metal, k: a.trim, glow: a.glow, hot: a.fx[4] });
/** gem stamps */ const ROUND = '.0./011/.1.', BIG = '.01./0011/0112/.12.', SPOT = '00/01';

const DRAW: Record<WeaponClass, (p: Smith, t: number, a: Kit) => void> = {
  hoe(p, t, { M, B, K, H, G, m, k, glow, hot }) { // a 7: a neck that bends over, and a thin blade with its edge turned back to the hand
    const e = [0, 0.5, 0.55, 0.6, 0.66, 0.74][t], w = [0, 0.05, 0.055, 0.06, 0.07, 0.08][t]; p.haft(H, -0.3, 0.9, 0.05, t > 1 ? [-0.14, 0.02] : [-0.1], t > 1 ? K : H); p.line(B, `.88,.03 .87,${-e * 0.4}`, w); p.poly(M, `.95,${-e * 0.34} .8,${-e * 0.34} .58,${-e + 0.02} .5,${-e - 0.06} .68,${-e - 0.08} .84,${-e * 0.8}`, 9, t < 2); p.line(K, '.86,-.06 .86,.08', 0.06);
    if (t > 2) p.line(K, '-.31,0 -.305,0', 0.07); if (t === 4) p.pin(0.86, 0.01, SPOT, hot, glow, k[1]).line(G, `.84,${-e * 0.45} .68,${-e * 0.85}`, 0.016); if (t === 5) p.pin(0.86, 0.01, BIG, hot, glow, '#d8489e').line([m[4], hot, m[3], m[2]], `.84,${-e * 0.45} .68,${-e * 0.85}`, 0.02).pin(0.56, -e, '0', '#ffffff'); if (t === 1) p.pin(0.86, 0.02, '0', m[1]);
  },
  sickle(p, t, { M, K, H, G, m, k, glow, hot }) {
    const R = [0, 0.27, 0.3, 0.33, 0.36, 0.4][t], T = [0, 2.6, 2.8, 3, 3.1, 3.25][t], at = (u: number, r: number) => `${(0.2 + R - Math.cos(u * T) * r).toFixed(3)},${(-Math.sin(u * T) * r * 0.95).toFixed(3)}`, run = (r: number, a = 0, b = 1) => Array.from({ length: 12 }, (_, i) => at(a + (b - a) * i / 11, r)).join(' ');
    p.line(M, run(R), [0, 0.07, 0.075, 0.08, 0.088, 0.1][t], 0.012); p.line([m[4], m[4], m[3], m[3]], run(R - 0.035, 0.12, 0.8), 0.012, 0.004).haft(H, -0.24, 0.16, 0.055, [-0.14, -0.04], t > 1 ? K : H).line(K, '.15,-.06 .15,.06', 0.045);
    if (t > 2) p.line(K, '-.26,0 -.255,0', 0.075); if (t === 4) p.pin(0.15, 0, SPOT, hot, glow); if (t === 5) p.pin(0.15, 0, BIG, hot, glow, '#d8489e').pin(0.2 + R, -R * 0.95, '0/0', '#ffffff').line(G, '-.3,0 -.295,0', 0.03);
  },
  sword(p, t, { M, B, K, H, G, m, k, glow, hot }) {
    p.wide = 1.12;
    if (t === 1) { p.poly(M, '0.15,-.13 .3,-.13 .34,-.17 .45,-.14 .5,-.12 .58,-.15 .7,-.09 .8,-.05 .82,.02 .72,.06 .62,.09 .56,.15 .46,.15 .4,.1 .3,.11 .15,.1', 0); p.haft(H, -0.2, 0.08, 0.05, [-0.12, -0.02]).line(K, '.05,-.1 .05,.1', 0.03).line(K, '.13,-.1 .13,.1', 0.03).pin(0.42, 0.02, '0../.0./..0', m[1]).pin(0.62, 0, '00/.0', m[1]).pin(0.3, -0.02, '0/0', m[4]); return; }
    if (t === 2) { p.poly(M, '.14,-.08 .28,-.09 .5,-.17 .6,-.16 .78,-.09 .95,0 .78,.09 .6,.16 .5,.17 .28,.09 .14,.08', 0); p.line([m[4], m[3], m[1], m[1]], '.2,0 .82,0', 0.015); p.haft(H, -0.2, 0.08, 0.05, [-0.12, -0.02]).line(K, '.2,-.17 .1,-.13 .1,.13 .2,.17', 0.04).line(K, '-.24,0 -.235,0', 0.075); return; }
    if (t === 3) { p.poly(M, '.14,-.11 .9,-.11 1.13,0 .9,.11 .14,.11', 0); p.line([m[0], m[1], m[1], m[2]], '.2,0 .72,0', 0.028); p.haft(H, -0.2, 0.08, 0.05, [-0.12, -0.03], K).line(K, '.21,-.27 .1,-.22 .1,.22 .21,.27', 0.045).line(K, '-.25,0 -.245,0', 0.08).line(K, '.11,0 .115,0', 0.075); return; }
    if (t === 4) {
      p.wide = 1.2; p.poly([m[4], m[3], m[2], m[2]], '.14,-.1 .2,-.12 .35,-.25 .38,-.13 .43,-.12 .58,-.25 .61,-.12 .66,-.11 .8,-.22 .84,-.1 .98,-.1 1.22,0 1.02,.1 .96,.1 .9,.22 .76,.11 .72,.12 .68,.25 .53,.13 .49,.13 .45,.25 .3,.12 .14,.1', 0).poly([m[1], m[1], m[1], m[1]], '.16,-.05 1,-.04 1,.04 .16,.05');
      p.line(G, '.18,0 1.02,0', 0.02).haft(H, -0.22, 0.08, 0.05, [-0.13, -0.02], K).line(M, '-.26,0 -.34,0', 0.06, 0.02).line(K, '.3,-.23 .2,-.21 .1,-.14 .1,.14 .2,.21 .3,.23', 0.045).pin(0.11, 0, SPOT, hot, glow); return;
    }
    p.twin(M, '.4,.14 .47,.24 .6,.22 .62,.14'); p.poly(M, '.18,-.13 .4,-.13 .68,-.18 .82,-.21 .95,-.15 1.22,0 .95,.15 .82,.21 .68,.18 .4,.13 .18,.13', 0); p.line([m[4], hot, m[3], m[1]], '.22,0 .98,0', 0.03);
    p.pin(0.72, -0.11, '0./00', '#ffffff').haft(H, -0.22, 0.08, 0.05, [-0.13, -0.02], K).lines(K, '.1,.02 .13,.17 .22,.27 .36,.31', 0.06, 0.03).line(K, '-.27,0 -.265,0', 0.08).line(K, '.1,-.1 .1,.1', 0.07).pin(0.12, 0, BIG, hot, glow, '#d8489e').pin(-0.27, 0, '0', glow);
  },
  dagger(p, t, { M, K, H, G, m, k, glow, hot }) {
    p.wide = 1.05;
    if (t === 1) { p.poly(M, '.1,-.12 .2,-.13 .26,-.09 .34,-.08 .48,-.01 .46,.03 .36,.06 .3,.12 .22,.1 .16,.1 .1,.09', 0); p.haft(H, -0.15, 0.06, 0.05, [-0.08]).line(K, '.05,-.08 .05,.08', 0.026).line(K, '.115,-.09 .115,.09', 0.026).pin(0.26, 0.01, '00/.0', m[1]); return; }
    if (t === 2) { p.poly(M, '.1,-.135 .22,-.12 .36,-.07 .52,0 .36,.07 .22,.12 .1,.135', 0); p.line([m[4], m[3], m[1], m[1]], '.14,0 .4,0', 0.014).haft(H, -0.14, 0.06, 0.045, [-0.05], K).line(K, '.13,-.16 .08,-.12 .08,.12 .13,.16', 0.032).line(K, '-.16,-.03 -.16,.03', 0.045); return; }
    if (t === 3) { p.poly(M, '.1,-.075 .48,-.075 .64,0 .48,.075 .1,.075', 0); p.line([m[0], m[1], m[1], m[2]], '.16,0 .4,0', 0.018).haft(H, -0.14, 0.06, 0.045, [-0.09, -0.02], K).line(K, '.24,-.21 .17,-.19 .09,-.13 .09,.13 .17,.19 .24,.21', 0.032).line(K, '-.17,0 -.165,0', 0.062).line(K, '.09,0 .095,0', 0.055); return; }
    if (t === 4) { p.wide = 1.15; p.poly([m[4], m[2], m[1], m[1]], '.1,-.1 .24,-.12 .36,-.08 .48,.01 .56,.11 .64,.29 .5,.23 .38,.18 .26,.13 .1,.1', 0.03); p.line(G, '.15,-.04 .26,-.045 .38,.01 .47,.09 .55,.19', 0.012).haft(H, -0.14, 0.06, 0.045, [-0.09, -0.02], K).line(M, '-.17,-.04 -.17,.04', 0.05).line(K, '.0,-.15 .08,-.11 .08,.11 .0,.15', 0.036); return; }
    p.twin(M, '.14,.02 .14,.12 .5,.12 .68,.11 .56,.05 .46,.025'); p.line([m[4], hot, m[3], m[1]], '.16,0 .36,0', 0.022).haft(H, -0.14, 0.05, 0.045, [-0.09, -0.02], K).lines(K, '.08,0 .1,.13 .22,.2', 0.045, 0.026).line(K, '-.18,0 -.175,0', 0.068).pin(0.1, 0, BIG, hot, glow, '#d8489e').pin(0.4, -0.09, '0/0', '#ffffff');
  },
  axe(p, t, { M, B, K, H, G, m, k, glow, hot }) { // the edge is at negative "across", up and to the left
    if (t === 1) { p.haft(H, -0.22, 0.8, 0.05, [-0.12, 0.02]); p.poly(M, '.5,.14 .5,-.14 .44,-.3 .47,-.4 .58,-.43 .7,-.38 .77,-.28 .7,-.14 .7,.14 .64,.21 .55,.2', -0.28, true); p.pin(0.62, -0.28, '.0/0.', m[1]).pin(0.55, -0.32, '0', m[4]).line(K, '.52,-.08 .7,.08', 0.028).line(K, '.7,-.08 .52,.08', 0.028); return; }
    if (t === 2) { p.haft(H, -0.22, 0.82, 0.05, [-0.1, 0.02, 0.14], K); p.poly(M, '.52,.12 .52,-.14 .44,-.24 .3,-.29 .25,-.35 .34,-.47 .47,-.55 .62,-.575 .77,-.55 .9,-.47 .99,-.35 .94,-.29 .79,-.24 .7,-.14 .7,.12', -0.38, true); p.poly(B, '.5,.09 .5,.22 .72,.22 .72,.09', 9); p.line([m[3], m[2], m[1], m[1]], '.44,-.37 .62,-.42 .79,-.37', 0.012).line(K, '.52,0 .7,0', 0.07); return; }
    if (t === 3) { p.haft(H, -0.22, 0.8, 0.05, [-0.1, 0.02, 0.14, 0.44], K); p.poly(M, '.54,.1 .54,-.12 .47,-.23 .34,-.29 .16,-.34 .17,-.43 .3,-.54 .5,-.61 .7,-.61 .88,-.54 1,-.42 1,-.34 .86,-.26 .8,-.12 .8,.1', -0.4, true); p.poly(B, '.56,.08 .58,.2 .66,.39 .74,.2 .78,.08', 9).poly(M, '.8,-.07 1.05,0 .8,.07', 0).line([m[2], m[1], m[1], m[0]], '.45,-.39 .65,-.44 .84,-.38', 0.012).line(K, '-.24,0 -.235,0', 0.07).line(K, '.6,0 .75,0', 0.075).pin(0.67, 0, SPOT, k[2], '#ffffff'); return; }
    if (t === 4) { p.haft(H, -0.28, 0.8, 0.05, [-0.1, 0.02, 0.14, 0.4], K); p.twin(B, '.5,0 .5,.18 .42,.3 .26,.38 .14,.54 .34,.52 .46,.44 .56,.47 .63,.4 .7,.47 .8,.44 .92,.52 1.1,.54 1,.38 .84,.3 .76,.18 .76,0'); p.line(M, '-.28,0 -.38,0', 0.06, 0.02).poly(M, '.76,-.07 1.02,0 .76,.07', 0); p.line(G, '.63,-.3 .63,.3', 0.022).pin(0.63, 0, BIG, hot, glow, k[1]); for (const s of [-1, 1]) for (const a of [0.24, 1]) p.pin(a, s * 0.47, '0', m[4]); return; }
    p.haft(H, -0.28, 0.8, 0.05, [-0.1, 0.03, 0.16, 0.33], K); p.poly(M, '.5,0 .5,-.2 .42,-.31 .26,-.38 .06,-.4 .08,-.52 .24,-.65 .46,-.73 .64,-.75 .82,-.73 1.04,-.65 1.2,-.52 1.22,-.4 1.02,-.38 .86,-.31 .78,-.2 .78,0', -0.48, true); p.poly(M, '.5,0 .5,.18 .34,.38 .54,.3 .64,.36 .74,.3 .94,.38 .78,.18 .78,0', 9);
    p.poly(M, '.8,-.07 1.1,0 .8,.07', 0).line([m[4], hot, m[3], m[2]], '.64,-.24 .64,-.56', 0.03).line(K, '-.29,0 -.285,0', 0.085).line(K, '.52,-.13 .52,.13', 0.035).line(K, '.76,-.13 .76,.13', 0.035).line(K, '.52,0 .76,0', 0.08).pin(0.64, 0, BIG, hot, glow, '#d8489e').pin(0.36, -0.56, '0', '#ffffff').pin(0.9, -0.56, '0', '#ffffff');
  },
  spear(p, t, { M, B, K, H, G, m, k, glow, hot }) { // the shaft is cut short so the head can be large
    p.wide = 1.15; const lo = [0, 0.05, 0.05, 0.05, 0.05, 0.1][t];
    if (t === 1) { p.haft(H, lo, 0.95, 0.045, [0.2, 0.3]); p.poly(M, '.98,-.08 1.05,-.13 1.16,-.1 1.24,-.09 1.38,-.01 1.36,.03 1.25,.07 1.18,.13 1.1,.09 .98,.08', 0); p.line(K, '.88,-.07 .98,.07', 0.026).line(K, '.98,-.07 .88,.07', 0.026).pin(1.14, 0.01, '00/.0', m[1]); return; }
    if (t === 2) { p.haft(H, lo, 0.95, 0.045, [0.2, 0.3], K); p.lines([m[3], m[2], m[2], m[1]], '.92,.05 .82,.11 .7,.13', 0.03, 0.02); p.poly(M, '1,-.06 1.08,-.09 1.17,-.145 1.27,-.12 1.46,0 1.27,.12 1.17,.145 1.08,.09 1,.06', 0); p.line([m[4], m[3], m[1], m[1]], '1.04,0 1.34,0', 0.012).line(K, '.96,-.05 .96,.05', 0.045); return; }
    if (t === 3) { p.haft(H, lo, 0.95, 0.045, [0.2, 0.3, 0.62], K); p.line(K, '.06,0 .07,0', 0.062); p.twin(M, '.98,.02 .97,.14 1.02,.24 1.15,.27 1.11,.18 1.08,.02'); p.poly(M, '1,-.08 1.2,-.1 1.38,-.09 1.6,0 1.38,.09 1.2,.1 1,.08', 0); p.line([m[0], m[1], m[1], m[2]], '1.06,0 1.3,0', 0.016).line(K, '.94,-.05 .94,.05', 0.05); return; }
    if (t === 4) { p.haft(H, lo, 0.95, 0.045, [0.2, 0.3, 0.6], K); p.line(M, '.1,0 -.02,0', 0.055, 0.015); p.twin(B, '1.06,.0 1.06,.11 .93,.24 1.13,.19 1.2,.11 1.1,.2 1.28,.16 1.35,.09 1.26,.17 1.44,.12 1.5,.0'); p.poly([m[4], m[2], m[1], m[1]], '1,-.08 1.45,-.08 1.66,0 1.45,.08 1,.08', 0); p.line(G, '1.02,0 1.5,0', 0.018).line(K, '.94,-.06 .94,.06', 0.05).pin(0.95, -0.23, '0', m[4]).pin(0.95, 0.23, '0', m[4]); return; }
    p.haft(H, lo, 0.95, 0.045, [0.22, 0.32, 0.5], K); p.line(K, '.1,0 .11,0', 0.06); p.lines(M, '1.06,.2 1.36,.22 1.54,.235', 0.042, 0.012); p.lines(K, '1.0,.0 1.0,.15 1.08,.22', 0.05); p.twin(M, '1.2,.22 1.28,.32 1.34,.22'); p.poly(M, '1,-.08 1.42,-.08 1.66,0 1.42,.08 1,.08', 0); p.line([m[4], hot, m[3], m[1]], '1.08,0 1.42,0', 0.018).line(K, '.94,-.05 .94,.05', 0.06).pin(0.97, 0, BIG, hot, glow, '#d8489e');
  },
  bow(p, t, { M, B, K, H, G, m, k, glow, hot }) { // "along" is the way the arrow flies, "across" runs from limb to limb; the string first
    const str = (a: number, s: number, c: string) => p.line([c, c, c, c], `${-a},${-s} ${-a},${s}`, 0); p.deep = 1.45;
    if (t === 1) { str(0.16, 0.62, '#efe6d0'); p.lines(H, '.02,0 .05,.14 .0,.32 -.05,.42 -.1,.56 -.17,.68', 0.055, 0.035); p.twin(M, '.05,.22 .13,.25 .16,.31 .08,.37 .0,.35').lines(K, '.1,.13 -.02,.15', 0.026).lines(K, '.01,.5 -.12,.48', 0.022).line(H, '.02,-.09 .02,.09', 0.07).pin(0.04, 0, '0', k[2]); return; }
    if (t === 2) { str(0.14, 0.7, '#efe6d0'); p.lines(M, '.08,.0 .1,.16 .06,.34 -.04,.5 -.14,.66', 0.06, 0.045); p.lines(K, '-.13,.66 -.07,.76', 0.045, 0.03).lines(K, '.14,.14 .02,.13', 0.025).lines(K, '-.0,.38 .1,.42', 0.018).line(H, '.06,-.09 .06,.09', 0.065).pin(0.06, 0, '.0/0.', k[1]); return; }
    if (t === 3) { str(0.12, 0.68, '#efe6d0'); p.lines(M, '.14,.0 .15,.16 .13,.3 .03,.46 -.08,.6 -.05,.72', 0.062, 0.045); p.lines(K, '-.05,.7 .05,.79', 0.045, 0.032).lines(K, '.2,.28 .04,.25', 0.024).lines(K, '.06,.54 -.08,.47', 0.022).line(H, '.06,-.1 .06,.1', 0.06).line(K, '.13,-.07 .13,.07', 0.055).pin(0.14, 0, SPOT, '#ffffff', k[2]); return; }
    if (t === 4) { str(0.15, 0.7, glow); p.twin(B, '.12,.12 .36,.26 .16,.28').twin(B, '.1,.28 .29,.46 .06,.45').twin(B, '.02,.46 .18,.64 -.04,.6'); p.lines(B, '.12,.0 .15,.14 .08,.32 -.03,.5 -.13,.66 -.13,.86', 0.07, 0.026); p.lines(G, '.12,.1 .13,.2 .06,.36', 0.012).line(H, '.05,-.09 .05,.09', 0.06).line(K, '.14,-.08 .14,.08', 0.055).pin(0.16, 0, BIG, hot, glow, k[1]); for (const s of [-1, 1]) p.pin(0.33, s * 0.25, '0', m[4]).pin(0.26, s * 0.44, '0', m[4]); return; }
    str(0.15, 0.68, m[4]); p.twin(M, '.06,.36 .2,.42 .32,.68 .12,.62 .0,.5').twin(M, '.14,.12 .28,.14 .44,.42 .22,.38 .12,.3'); p.lines(M, '.12,.0 .17,.16 .13,.34 .03,.5 -.08,.64', 0.065, 0.045); p.lines(K, '-.1,.62 -.04,.76', 0.05).lines(M, '-.0,.76 .1,.86', 0.045, 0.014).lines(K, '.24,.12 .06,.12', 0.032);
    p.line(H, '.05,-.09 .05,.09', 0.06).line(K, '.15,-.09 .15,.09', 0.07).pin(0.17, 0, BIG, hot, glow, '#d8489e').pin(0.31, -0.29, '0', '#ffffff').pin(0.31, 0.29, '0', '#ffffff');
  },
  pick(p, t, { M, B, K, H, G, m, k, glow, hot }) {
    if (t === 1) { p.haft(H, -0.22, 0.84, 0.05, [-0.12, 0.02]); p.poly(M, '.58,0 .58,-.24 .55,-.4 .59,-.5 .68,-.4 .77,-.24 .77,0', 9, true).poly(B, '.56,0 .56,.2 .52,.22 .53,.33 .8,.33 .8,.22 .78,.2 .78,0', 9, true); p.line(K, '.58,-.09 .77,.09', 0.028).line(K, '.77,-.09 .58,.09', 0.028).pin(0.68, -0.3, '0', m[1]).pin(0.68, 0.27, '.0/0.', m[1]); return; }
    if (t === 2) { p.haft(H, -0.22, 0.82, 0.05, [-0.12, 0.02, 0.48], K); p.lines(M, '.68,.05 .67,.2 .62,.34 .5,.52', 0.075, 0.03).line(K, '.68,-.07 .68,.07', 0.09); return; }
    if (t === 3) { p.haft(H, -0.22, 0.8, 0.05, [-0.12, 0.02, 0.46], K); p.line(M, '.7,-.05 .69,-.22 .62,-.38 .5,-.5 .31,-.58', 0.08, 0.015).poly(M, '.62,.05 .61,.24 .54,.36 .52,.48 .78,.48 .76,.34 .78,.05', 9, true); p.line(K, '-.23,0 -.225,0', 0.07).line(K, '.7,-.07 .7,.07', 0.095).line(K, '.8,0 .84,0', 0.05).pin(0.7, 0, SPOT, '#ffffff', k[2]); return; }
    if (t === 4) { p.haft(H, -0.26, 0.8, 0.05, [-0.12, 0.02, 0.44], K); p.twin(B, '.58,0 .59,.22 .5,.38 .38,.48 .2,.62 .44,.6 .6,.53 .68,.47 .82,.48 .77,.36 .8,.31 .94,.3 .82,.18 .82,0'); p.line(M, '-.26,0 -.36,0', 0.06, 0.02).poly(M, '.8,-.07 1.02,0 .8,.07', 0); p.lines(G, '.68,.1 .66,.26 .58,.4', 0.016).pin(0.68, 0, BIG, hot, glow, k[1]); for (const s of [-1, 1]) p.pin(0.26, s * 0.59, '0', m[4]).pin(0.9, s * 0.29, '0', m[4]); return; }
    p.haft(H, -0.26, 0.8, 0.05, [-0.12, 0.02, 0.32], K); p.twin(M, '.56,0 .58,.24 .48,.4 .34,.52 .08,.66 .36,.66 .58,.58 .74,.44 .82,.26 .82,0'); p.poly(M, '.8,-.07 1.04,0 .8,.07', 0).lines([m[4], hot, m[3], m[2]], '.7,.12 .68,.28 .6,.42', 0.024).line(K, '-.28,0 -.275,0', 0.08).line(K, '.58,-.12 .58,.12', 0.035).line(K, '.8,-.12 .8,.12', 0.035).line(K, '.58,0 .8,0', 0.07).pin(0.69, 0, BIG, hot, glow, '#d8489e').pin(0.36, -0.6, '0', '#ffffff');
  },
};
const LEGENDS: Record<string, (p: Smith, a: Kit, th: ArmTheme) => void> = {
  shadowbane(p, { H, G, K, m, glow, hot }, { fx }) {
    p.wide = 1.12; const D: Ramp = [m[4], m[1], m[0], m[0]];
    p.poly(D, '.16,-.17 .9,-.17 1.1,-.2 1.24,-.11 1,-.03 .16,-.03', -0.1); p.poly([m[2], m[1], m[0], glow], '.16,.03 .92,.03 1.12,.06 .98,.17 .16,.17', 0.1); p.line([hot, fx[3], fx[3], glow], '.18,0 .96,0', 0.028);
    for (const a of [0.42, 0.68]) p.line(D, `${a},-.05 ${a},.05`, 0.022); p.line([glow, glow, glow, glow], '.3,-.17 .94,-.17 1.2,-.13', 0.008);
    p.haft(H, -0.24, 0.08, 0.05, [-0.14, -0.03], [m[4], m[3], m[3], m[2]]).lines(D, '.1,.02 .13,.17 .22,.26 .36,.3', 0.06, 0.035).line(D, '.12,-.08 .12,.08', 0.07).line(G, '-.28,0 -.275,0', 0.06).pin(0.13, 0, BIG, hot, fx[3], glow).pin(0.38, -0.3, SPOT, hot, glow).pin(0.38, 0.3, SPOT, hot, glow);
  },
  widow_cutlass(p, { K, H, G, m, glow, hot }) {
    p.wide = 1.25; p.turn = 0.42; p.poly([m[3], m[3], m[2], m[1]], '.14,-.1 .34,-.13 .56,-.18 .78,-.27 .98,-.39 1.12,-.52 1.24,-.6 1.17,-.4 1.02,-.19 .84,-.04 .62,.06 .36,.1 .14,.09', 0.02);
    p.line([m[1], m[1], m[1], m[1]], '.24,-.05 .5,-.08 .74,-.17 .92,-.27', 0.012).line([hot, glow, glow, glow], '.2,.09 .4,.095 .62,.055 .84,-.045 1.02,-.19 1.15,-.38 1.23,-.56', 0.018); p.pin(0.62, -0.1, '0', m[4]).pin(0.86, -0.2, '0', m[4]);
    p.haft(H, -0.2, 0.08, 0.055).line(K, '-.26,.02 -.16,.17 .1,.17', 0.03).line(K, '.18,-.19 .1,-.14 .1,.14', 0.036).pin(0.12, 0, ROUND, hot, glow);
  },
  heatstrike(p, { M, B, K, H, G, m, glow, hot }, { fx }) {
    const F: Ramp = [m[4], m[2], m[2], m[1]]; p.haft(H, -0.26, 0.6, 0.055, [-0.1, 0.0, 0.1], [H[0], H[0], H[0], H[1]]).line(K, '-.2,-.06 -.2,.06', 0.026).line(K, '.3,-.06 .3,.06', 0.03).line(M, '-.24,0 -.38,0', 0.085, 0.025).line(B, '.47,-.07 .47,.07', 0.06);
    p.twin(M, '.66,.46 .78,.74 .9,.46').poly(M, '1,-.1 1.2,0 1,.1', 0); p.poly(F, '.56,-.24 1.02,-.24 1.02,.24 .56,.24', 9); p.poly([fx[4], fx[3], fx[2], fx[1]], '.64,-.17 .94,-.17 .94,.17 .64,.17', 0).pin(0.79, 0, '.0./000/.0.', hot);
    p.twin(F, '.5,.24 .5,.46 .57,.53 1.01,.53 1.08,.46 1.08,.24'); for (const s of [-1, 1]) p.line([glow, glow, fx[2], fx[2]], `.6,${s * 0.34} .72,${s * 0.43} .82,${s * 0.33} .97,${s * 0.42}`, 0); p.lines(K, '.53,.23 1.05,.23', 0.03);
  },
  skyreach(p, { M, K, H, m, k, glow, hot }) {
    p.wide = 1.15; const S: Ramp = [k[0], m[2], m[2], m[1]], I: Ramp = [hot, k[2], k[1], k[0]]; p.line(S, '0,0 1.4,0', 0.075); // black iron, frost creeping along it
    p.line([m[4], m[4], k[1], k[1]], '.16,-.05 .34,-.05', 0.01).line([m[4], m[4], k[1], k[1]], '.98,-.05 1.2,-.05', 0.01).pin(0.42, 0.02, '0', k[1]).pin(0.92, 0.02, '0', k[1]).haft(H, 0.7, 0.7, 0.06, [0.6, 0.8], K);
    for (const [o, d] of [[1.4, 1], [0, -1]]) { const q = (s: string, r = 1) => s.split(' ').map(t => { const [a, b] = t.split(','); return `${(o + +a * d).toFixed(3)},${+b * r}`; }).join(' '); for (const r of [-1, 1]) p.poly(I, q('.0,.05 .02,.2 .13,.29 .28,.29 .42,.21 .26,.19 .15,.1', r).split(' ').map(t => t.split(',').map(Number)), 9); p.poly(I, q('0,-.09 .28,-.09 .55,0 .28,.09 0,.09'), 0).line([hot, hot, glow, glow], q('.1,0 .42,0'), 0.01).line(M, q('-.02,-.09 -.02,.09'), 0.055); }
  },
  ashura(p, { K, H, G, m, k, glow, hot }) {
    p.wide = 1.3; p.turn = 0.4; p.poly([m[4], m[3], m[2], m[1]], '.1,-.1 .19,-.11 .2,-.2 .28,-.11 .32,-.21 .39,-.14 .42,-.27 .48,-.21 .56,-.28 .64,-.36 .78,-.44 .7,-.22 .6,-.06 .48,.06 .34,.12 .2,.12 .1,.1', -0.02);
    p.line([hot, glow, glow, glow], '.16,.11 .34,.11 .47,.055 .6,-.07 .69,-.22 .75,-.38', 0.014).line([m[1], m[1], m[1], m[1]], '.18,-.02 .34,-.04 .48,-.12', 0.01);
    p.line(K, '-.19,0 -.24,.07 -.33,.07 -.38,0 -.33,-.07 -.24,-.07 -.19,0', 0.016).haft(H, -0.14, 0.05, 0.045, [-0.09, -0.02], [k[2], k[1], k[1], k[0]]).line(K, '-.16,-.04 -.16,.04', 0.032).line(K, '-.04,-.19 .03,-.17 .08,-.1 .08,.1 .03,.17 -.04,.19', 0.038).pin(0.09, 0, BIG, hot, glow, m[2]);
  },
  dawnpiercer(p, { M, K, H, G, m, k, glow, hot }, { fx }) {
    const F: Ramp = [m[4], m[3], m[2], m[1]], E: Ramp = [k[2], k[2], k[1], k[0]]; p.line([hot, hot, hot, glow], '-.14,-.76 -.14,.76', 0);
    p.deep = 1.45; p.twin(F, '-.02,.44 .15,.52 .27,.7 .24,.84 .06,.76 -.08,.62').twin(E, '.06,.26 .25,.36 .37,.52 .36,.66 .16,.58 .02,.46').twin(F, '.12,.1 .3,.14 .45,.3 .45,.44 .24,.4 .1,.28');
    p.lines([m[3], m[2], m[2], m[1]], '.12,.0 .17,.14 .11,.34 .02,.5 -.07,.66 -.13,.78 -.1,.94', 0.058, 0.016).lines(K, '.24,.115 .08,.105', 0.022).line(H, '.05,-.09 .05,.09', 0.06).line([m[4], m[2], m[2], m[1]], '.14,-.09 .14,.09', 0.06).pin(0.18, 0, '..0../.010./01112/.112./..2..', hot, glow, fx[2]);
  },
};

const cache = new Map<string, HTMLCanvasElement>();
/** The shared 32x32 picture of a weapon or tool, or null if the id is something else. */
export function weaponBitmap(id: string): HTMLCanvasElement | null {
  const cls = weaponClass(id); if (!cls) return null; let cv = cache.get(id);
  if (!cv) { const p = new Smith(), th = themeOf(id), a = kit(th); if (LEGENDS[id]) LEGENDS[id](p, a, th); else DRAW[cls](p, weaponTier(id), a); cache.set(id, cv = p.paint(cls === 'dagger' ? 46 : 40)); }
  return cv;
}
