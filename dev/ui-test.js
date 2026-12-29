// Behaviour checks for the UI bench: open dev/ui.html, then run  await import('/dev/ui-test.js').then(m => m.run())
const wait = ms => new Promise(r => setTimeout(r, ms));
const key = code => { const e = new KeyboardEvent('keydown', { code, key: code.replace('Key', ''), bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(e); return e; };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export async function run() {
  const { ui, g, t, log } = window, out = [], ok = (n, v) => out.push((v ? 'ok   ' : 'FAIL ') + n), slots = g.save.inv.slots, btn = l => $$('#ui button').find(b => b.ariaLabel === l);
  let leaked = 0; addEventListener('keydown', () => leaked++); const n = id => slots.reduce((a, s) => a + (s?.id === id ? s.n : 0), 0);
  const drag = (a, b) => { const p = e => { const r = e.getBoundingClientRect(); return { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }; }, ev = (k, o) => a.dispatchEvent(new PointerEvent(k, { bubbles: true, pointerId: 1, button: 0, ...o })); a.setPointerCapture = () => {}; ev('pointerdown', p(a)); ev('pointermove', p(b)); ev('pointerup', p(b)); a.click(); };
  ui.bag(); await wait(250); ok('bag is open', ui.open); key('ArrowUp'); ok('arrow up moves focus', document.activeElement.classList.contains('slot'));
  const S = $$('.win .grid .slot'), at = i => S[i < 8 ? 32 + i : i - 8];
  let a = slots[8], b = slots[9]; drag(at(8), at(9)); ok('drag swaps two stacks', slots[8] === b && slots[9] === a);
  a = slots[20]; at(20).click(); at(37).click(); ok('tap, tap moves a stack', slots[37] === a && !slots[20]);
  const wood = n('wood'), wi = slots.findIndex(s => s?.id === 'wood'); at(wi).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); ok('right click splits, nothing lost', slots.filter(s => s?.id === 'wood').length === 2 && n('wood') === wood);
  const two = slots.map((s, i) => (s?.id === 'wood' ? i : -1)).filter(i => i >= 0); drag(at(two[0]), at(two[1])); ok('dropping on the same item merges', slots.filter(s => s?.id === 'wood').length === 1 && n('wood') === wood);
  const ai = slots.findIndex(s => s?.id === 'armor_copper'); at(ai).focus(); at(ai).click(); btn('Wear').click(); ok('wear armour', g.save.inv.armor === 'armor_copper' && !n('armor_copper')); $('.armor').click(); ok('take armour off', !g.save.inv.armor && n('armor_copper') === 1);
  const hp = g.hp, pi = slots.findIndex(s => s?.id === 'berry_pie'); at(pi).click(); btn('Eat').click(); ok('eat a pie', g.hp === Math.min(g.maxHp, hp + 6) && n('berry_pie') === 2);
  leaked = 0; key('Escape'); if (ui.open) key('Escape'); ok('Esc closes the bag', !ui.open); ok('keys do not leak to the game', leaked === 0); key('KeyB'); ok('keys reach the game when closed', leaked === 1);
  ui.craft('table'); await wait(50); const pl = n('plank'), w0 = n('wood'); $$('.rec').find(r => /^Planks/.test(r.textContent)).click(); const mk = $('.make'); mk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); await wait(1500); mk.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); mk.click(); const made = n('plank') - pl; await wait(300); ok('hold crafts many: ' + made, made > 4 && w0 - n('wood') === made / 2 && n('plank') - pl === made);
  const row = $$('.rec').find(r => /^Chest/.test(r.textContent)); row.focus(); key('Enter'); ok('Enter on a row crafts', n('chest') === 1); key('KeyC'); ok('C closes crafting', !ui.open);
  t.chest(); const box = g.save.chests.a; $$('.win .slot')[1].click(); ok('chest: tap takes', !box[1]); btn('Take all').click(); ok('chest: take all', box.every(s => !s)); $$('.win .slot')[16].click(); ok('chest: tap stores', !!box[0]); key('KeyF'); ok('F closes the chest', !ui.open);
  ui.socket(); const sw = slots.find(s => s?.id === 'sword_iron'), rows = () => $$('.sock .row'); rows()[0].children[slots.filter(s => s && g.def(s.id).kind === 'weapon').indexOf(sw)].click(); rows().at(-1).children[0].click(); const cores = n('core_frost') + n('core_ember'); btn('Set core').click(); ok('set a core', !!sw.core && n('core_frost') + n('core_ember') === cores - 1); btn('Take out').click(); ok('take it out again', !sw.core && n('core_frost') + n('core_ember') === cores); key('Escape');
  t.trade(); const coins = n('coin'); $$('.offer')[0].focus(); key('Enter'); ok('trade by keyboard', n('coin') === coins - 12); $$('.offer')[2].focus(); key('Enter'); ok('cannot trade what you lack', n('glider') === 0); ui.closeAll();
  t.talk(); await wait(100); key('KeyF'); key('KeyF'); await wait(60); key('Enter'); await wait(260); key('ArrowRight'); if (document.activeElement.ariaLabel !== 'What happened to the keep?') key('ArrowDown'); key('Enter'); await wait(20); ok('dialogue returns the choice', log.at(-1) === 'talk 1' && !ui.open);
  t.talk(); ui.closeAll(); await wait(20); ok('closeAll ends a dialogue', log.at(-1) === 'talk -1' && !ui.open);
  ui.map(); await wait(200); const x = $('.mapc').toDataURL(); key('ArrowLeft'); ui.update(0.02); ok('arrows pan the map', $('.mapc').toDataURL() !== x); key('Equal'); $$('.mapwin footer .btn')[1].click(); btn('Travel here').click(); ok('fast travel', /^travel /.test(log.at(-1)) && !ui.open);
  t.title(); btn('New game').click(); ok('new game asks first', !!btn('Start over')); key('Escape'); ok('Esc backs out', !!btn('Continue')); key('ArrowDown'); key('Enter'); btn('Start over').click(); await wait(20); ok('title returns new', log.at(-1) === 'new' && !ui.open);
  t.cards(); await wait(300); key('Enter'); await wait(300); $('.cards .btn').click(); await wait(800); ok('cards can be skipped', log.at(-1) === 'cards' && !ui.open);
  ui.pauseMenu(); btn('Sound').click(); const r = $('input[type=range]'); r.focus(); const m = g.sound.music; key('ArrowRight'); ok('volume by keyboard', g.sound.music > m); key('Escape'); ok('Esc goes back one step', ui.open && !!btn('Resume')); btn('Save and quit').click(); ok('save and quit', log.at(-1) === 'quit');
  let canvas = 0; $('#game').addEventListener('pointerdown', () => canvas++); $('.hot .slot').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok('presses on the UI never reach the canvas', canvas === 0); $$('.hot .slot')[3].click(); ok('hotbar click selects', g.save.inv.sel === 3);
  localStorage.removeItem('solace.volume'); return out;
}
/** Pairs of HUD pieces that overlap, and anything outside the screen or its window. */
export function layout() {
  const bad = [], R = e => e.getBoundingClientRect(), vis = e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' ? getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && R(e).width > 0 : false;
  const win = document.querySelector('.win');
  if (win) { const w = R(win); if (w.x < 0 || w.y < 0 || w.right > innerWidth + .5 || w.bottom > innerHeight + .5) bad.push('window off screen'); for (const e of win.querySelectorAll('button,p,h2,h4,.need div')) { if (!vis(e) || e.closest('.scroll,.tabs,footer,.view')) continue; const r = R(e); if (r.right > w.right + .5 || r.bottom > w.bottom + .5 || r.x < w.x) bad.push('spills: ' + (e.ariaLabel || e.textContent).slice(0, 30)); } }
  else { const L = ['.hearts', '.sta', '.coins', '.quest', '.toasts', '.mini', '.place', '.clock', '.boss.on', '.say.on', '.prompt', '.hot', '#bAct', '#bUse', '#bJump', '#bDash', '#bBag', '#bMap', '#bTurn', '#bPause'].map(s => [s, document.querySelector(s)]).filter(p => p[1] && vis(p[1]));
    L.forEach(([a, e], i) => { const p = R(e); if (p.x < -.5 || p.y < -.5 || p.right > innerWidth + .5 || p.bottom > innerHeight + .5) bad.push(a + ' off screen'); for (const [b, f] of L.slice(i + 1)) { const q = R(f), x = Math.min(p.right, q.right) - Math.max(p.x, q.x), y = Math.min(p.bottom, q.bottom) - Math.max(p.y, q.y); if (x > 1 && y > 1) bad.push(`${a} x ${b} (${x | 0},${y | 0})`); } }); }
  return bad;
}
/** Loads the bench in frames of many sizes and collects layout problems. */
export async function sizes() {
  const out = [];
  for (const [w, h, touch] of [[1280, 800, 0], [1024, 700, 0], [844, 390, 1], [932, 430, 1], [667, 375, 1], [390, 844, 1], [360, 640, 1], [430, 932, 1], [768, 1024, 1]]) {
    const f = document.createElement('iframe'); f.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:99;border:0`; f.src = '/dev/ui.html?' + (touch ? 'touch' : ''); document.body.append(f); await new Promise(r => (f.onload = r)); for (let i = 0; i < 80 && !f.contentWindow.t; i++) await wait(100);
    const W = f.contentWindow, st = W.document.createElement('style'); st.textContent = '*{animation-duration:0s!important;transition:none!important}'; W.document.head.append(st); const L = await W.eval("import('/dev/ui-test.js')"), t = W.t, ui = W.ui;
    const look = async n => { await wait(60); const b = L.layout(); if (b.length) out.push(`${w}x${h} ${n}: ${b.join('; ')}`); };
    W.g.maxHp = 24; W.g.hp = 11; ui.update(0.4); t.hud(); ui.quest('A rather long quest title here', 'Bring 5 wood and 2 light shards to the old keep beyond the river', { x: 400, z: 20 }); t.boss(); await look('hud');
    for (const [n, go] of [['bag', () => ui.bag()], ['forge', () => ui.craft('forge')], ['chest', () => t.chest()], ['map', () => ui.map()], ['trade', () => t.trade()], ['socket', () => ui.socket()], ['pause', () => ui.pauseMenu()]]) { go(); await look(n); }
    [...W.document.querySelectorAll('.menu .btn')].find(b => b.ariaLabel === 'Controls').click(); await look('controls'); ui.closeAll(); f.remove(); out.push(`${w}x${h} done`);
  }
  return out;
}
