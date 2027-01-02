// The title screen: logo over the living world, one card for every save, and the form for a new one.
import type { Look, Mode, TitleChoice, WorldInfo } from './api';
import { portrait } from './icons';
import { cleanCode, lastGuest, type knock } from './party';
import { button, check, h, plural } from './uikit';

export interface TitleHooks { editLook: (() => Promise<Look | null>) | null; face: ((look: Look | null) => HTMLElement) | null; /** play in somebody else's world */ knock?: typeof knock | null; /** worlds can be written to a file here */ file?: boolean; /** laptop app only */ exit?: (() => void) | null; settings: (back: () => void) => HTMLElement; sfx: (n: 'lumi' | 'click' | 'deny') => void }
const FIRST = ['Lower', 'Mild', 'Damp', 'Greater', 'Sleepy', 'Upper', 'Slightly', 'Old', 'Little', 'Mostly', 'New', 'Far'], SECOND = ['Pudding', 'Lantern', 'Otter', 'Biscuit', 'Moss', 'Turnip', 'Goose', 'Kettle', 'Bramble', 'Mitten', 'Button', 'Gravy'], THIRD = ['on-Sea', 'Hollow', 'End', 'Regis', 'Fields', 'Without', 'Heath', 'Under Hill', 'Maybe', 'Parva'];
const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Suggests names no map-maker would accept. */
const funny = () => { const n = `${any(FIRST)} ${any(SECOND)} ${any(THIRD)}`; return n.length < 25 ? n : `${any(SECOND)} ${any(THIRD)}`; };
const ago = (ms: number) => { const m = (Date.now() - ms) / 60000; if (!ms) return ''; if (m < 2) return 'just now'; if (m < 60) return `${Math.floor(m)} min ago`; if (m < 1440) return `${plural(Math.floor(m / 60), 'hour')} ago`; const d = Math.floor(m / 1440); return d < 2 ? 'yesterday' : d < 60 ? `${d} days ago` : new Date(ms).toLocaleDateString('en', { month: 'short', year: 'numeric' }); };

/** Two small paintings: a tower in the dark, and a sunny building site. */
function scene(mode: Mode): HTMLCanvasElement {
  const cv = h('canvas', 'pxi scene'), W = (cv.width = 104), H = (cv.height = 52), x = cv.getContext('2d')!, f = (c: string, a: number, b: number, w: number, k: number) => { x.fillStyle = c; x.fillRect(a, b, w, k); }, hill = (c: string, y: number, a: number, s: number, o: number) => { for (let i = 0; i < W; i++) { const t = Math.round(y + Math.sin(i / s + o) * a); f(c, i, t, 1, H - t); } };
  if (mode === 'story') {
    ['#0d1626', '#14223a', '#1d3350', '#2b4a62'].forEach((c, i) => f(c, 0, i * 9, W, H)); for (let i = 0; i < 34; i++) f(i % 5 ? '#9fb6d6' : '#ffe3a8', (i * 37) % W, (i * 23) % 26, 1, 1); f('#e8eefc', 14, 7, 6, 6); f('#14223a', 13, 6, 4, 5);
    hill('#1c3840', 32, 3, 11, 1); hill('#16292f', 38, 3, 8, 3); x.globalAlpha = 0.16; for (const r of [22, 15, 9]) { x.fillStyle = '#ffb454'; x.beginPath(); x.arc(70, 15, r, 0, 7); x.fill(); } x.globalAlpha = 1;
    f('#4c5968', 66, 20, 9, 20); f('#6d7c8c', 66, 20, 3, 20); f('#37424f', 73, 20, 2, 20); f('#6d7c8c', 64, 18, 13, 3); f('#ff8a3c', 67, 11, 7, 7); f('#ffcf70', 68, 9, 5, 8); f('#fff6c9', 69, 12, 3, 5); f('#ffcf70', 70, 6, 1, 3); f('#ffb454', 69, 28, 3, 4);
    hill('#0f1c20', 44, 2, 7, 5); f('#3f86c4', 34, 37, 5, 6); f('#4b2f25', 34, 32, 5, 5); f('#eab68c', 36, 34, 3, 3); f('#16202a', 34, 43, 2, 3); f('#16202a', 37, 43, 2, 3); f('#c8f2ff', 44, 28, 5, 5); f('#1c2a55', 45, 30, 1, 2); f('#1c2a55', 47, 30, 1, 2); x.globalAlpha = 0.18; x.fillStyle = '#8fe3ff'; x.beginPath(); x.arc(46, 30, 8, 0, 7); x.fill(); x.globalAlpha = 1;
  } else {
    ['#7cc4e8', '#93d2ee', '#b3e2f2', '#d4eff2'].forEach((c, i) => f(c, 0, i * 9, W, H)); f('#fff6c9', 12, 6, 8, 8); f('#ffe08a', 13, 7, 6, 6); for (const [a, b, w] of [[34, 7, 16], [38, 5, 8], [78, 12, 18], [83, 10, 8]]) f('#ffffff', a, b, w, 3);
    hill('#8cc37a', 32, 3, 12, 1); hill('#6cae58', 38, 2, 9, 4); hill('#5a9a4a', 45, 1, 6, 2);
    f('#e9d6ab', 50, 26, 26, 15); f('#d3b985', 50, 26, 26, 1); for (let i = 0; i < 4; i++) f('#c9ad78', 50, 29 + i * 4, 26, 1); f('#6b4634', 59, 32, 7, 9); f('#8fd0e6', 69, 30, 5, 5); f('#ffffff', 69, 30, 2, 2); for (let i = 0; i < 5; i++) f(i % 2 ? '#b9563f' : '#d06a4c', 47 + i * 3, 23 - i * 3, 32 - i * 6, 3);
    f('#d06a4c', 84, 16, 6, 6); f('#b9563f', 84, 21, 6, 1); f('#ffcf70', 85, 14, 1, 1); f('#ffcf70', 91, 18, 1, 1); f('#8fbf6a', 28, 27, 6, 6); f('#527f43', 28, 32, 6, 1);
    f('#d9772f', 36, 36, 5, 6); f('#4b2f25', 36, 31, 5, 5); f('#eab68c', 38, 33, 3, 3); f('#c8f2ff', 24, 20, 5, 5); f('#1c2a55', 25, 22, 1, 2); f('#1c2a55', 27, 22, 1, 2);
  }
  return cv;
}

export function openTitle(worlds: WorldInfo[], on: TitleHooks, done: (c: TitleChoice) => void) {
  worlds = [...worlds].sort((a, b) => b.played - a.played);
  const side = h('div', 'tside'), top = h('div', 'logo', h('h1', '', 'Solace'), h('p', '', 'The Long Light')), el = h('div', 'title', h('div', 'tshade'), top, side) as HTMLElement & { back?: () => void }; el.setAttribute('role', 'dialog'); el.ariaLabel = 'Solace';
  for (let i = 0; i < 18; i++) { const m = h('i', 'mote'), r = (k: number) => ((i + 1) * k * 0.6180339) % 1; m.style.cssText = `left:${r(7) * 100}%;animation-duration:${8 + r(3) * 9}s;animation-delay:${-r(5) * 15}s;--dx:${(r(11) - 0.5) * 160}px`; el.prepend(m); }
  let look: Look | null = null; const focus = (q = 'button,input') => (side.querySelector(q) as HTMLElement | null)?.focus({ preventScroll: true }), face = (l: Look | null, k = 1.75) => { try { return on.face?.(l) ?? portrait('hero', k); } catch { return portrait('hero', k); } };
  const settings = button('btn quiet', 'Settings', () => { side.className = 'tside form'; side.replaceChildren(on.settings(main)); el.classList.add('deep'); el.back = main; focus('.btn'); }, 'settings');

  const card = (w: WorldInfo, first: boolean) => {
    const c = h('article', `world${first ? ' first' : ''}`), play = button('btn gold', 'Play', () => done({ k: 'play', id: w.id }), 'g_play'), bin = button('btn sq quiet', `Delete ${w.name}`, () => {
      const no = button('btn', 'Keep it', () => { ask.replaceWith(row); bin.focus(); }), ask = h('div', 'wask', h('p', '', `Delete ${w.name}? Nobody can bring it back, not even Lumi.`), h('div', 'acts', no, button('btn bad', 'Delete', () => done({ k: 'delete', id: w.id })))); on.sfx('deny'); row.replaceWith(ask); no.focus({ preventScroll: true });
    }, 'g_trash'), file = on.file ? button('btn sq quiet', `Save ${w.name} to a file for the server`, () => done({ k: 'file', id: w.id }), 'g_box') : null;
    const bits = w.mode === 'creative' ? ['Creative', `day ${w.day}`] : [`Day ${w.day}`, `level ${w.level}`, plural(w.lit, 'beacon')], row = h('div', 'wrow', h('div', 'wface', face(w.look)), h('div', 'wtext', h('h3', '', w.name || 'Unnamed'), h('p', '', bits.join(', ')), h('small', '', [w.place, w.played > 1e6 ? ago(w.played) : ''].filter(Boolean).join(', '))), h('div', 'wacts', play, file, bin));
    if (w.mode === 'creative') c.classList.add('creative'); c.append(row); return c;
  };
  const main = () => {
    el.classList.remove('deep'); el.back = undefined; side.className = `tside${worlds.length ? '' : ' none'}`;
    const make = button(worlds.length ? 'btn' : 'btn gold big', worlds.length ? 'New world' : 'Begin a new world', form, worlds.length ? 'g_plus' : 'beacon_lit');
    side.replaceChildren(...(worlds.length ? [h('div', 'worlds scroll', ...worlds.map((w, i) => card(w, !i)))] : [h('p', 'tline', 'The beacons went out. Somebody small and bright is waiting for you in the grass.')]), h('div', 'tfoot', make, on.knock ? button('btn', 'Join a friend', join, 'g_look') : null, settings, on.exit ? button('btn quiet', 'Exit the game', on.exit, 'g_power') : null)); focus(worlds.length ? '.btn.gold' : '.btn');
  };
  /** the code of a server, a name and a face; then knock and wait */
  const join = () => {
    el.classList.add('deep'); side.className = 'tside form'; const was = lastGuest(); look ??= was?.look ?? null; let now: { cancel: () => void } | null = null, turn = 0;
    const back = () => { now?.cancel(); now = null; main(); }; el.back = back; const code = h('input', 'field'), name = h('input', 'field'); code.type = name.type = 'text'; code.maxLength = 14; name.maxLength = 16; code.placeholder = 'LUMI-4827'; code.value = was?.code ?? ''; name.value = was?.name ?? ''; name.placeholder = 'What the others see'; code.ariaLabel = 'Code of the world'; name.ariaLabel = 'Your name'; for (const i of [code, name]) { i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; } code.style.textTransform = 'uppercase'; code.autocapitalize = 'characters';
    const mug = h('div', 'wface', face(look)), say = h('p', 'jsay', 'Ask for the code of the laptop that runs the server. You do not have to be on the same Wi-Fi.'); say.setAttribute('role', 'status');
    const dress = button('btn', 'Your look', async () => { if (!on.editLook) return; el.classList.add('away'); try { look = (await on.editLook()) ?? look; } finally { el.classList.remove('away'); mug.replaceChildren(face(look)); dress.focus({ preventScroll: true }); } }, 'g_look'); if (!on.editLook) dress.disabled = true;
    const lock = (q: boolean) => { code.disabled = name.disabled = dress.disabled = q; go.lastElementChild!.textContent = q ? 'Stop' : 'Knock'; };
    const go = button('btn gold big', 'Knock', async () => {
      if (now) { now.cancel(); return; } const c = cleanCode(code.value), n = name.value.trim(); if (!c) { on.sfx('deny'); say.textContent = 'A code is a word and four digits, like LUMI-4827.'; code.focus(); return; } if (!n) { on.sfx('deny'); say.textContent = 'The others need a name to shout.'; name.focus(); return; }
      code.value = c; const my = ++turn, k = (now = on.knock!({ code: c, name: n, look: look ?? ({} as Look) }, s => { if (my === turn) say.textContent = s; })); lock(true); const t = await k.done; if (now !== k) return; now = null; lock(false); if (t) done({ k: 'join', ticket: t }); else if (/^(Looking|Knocked)/.test(say.textContent!)) say.textContent = 'Stopped.';
    }, 'g_look');
    side.replaceChildren(h('div', 'win newworld joinwin', h('header', '', h('h2', '', 'Join a friend'), button('btn sq', 'Back', back, 'close')), h('div', 'nwbody scroll', h('div', '', h('label', 'lab', 'Code'), code), h('div', '', h('label', 'lab', 'Your name'), name), h('div', 'nwlook', mug, dress), say), h('div', 'nwfoot', go))); (code.value ? go : code).focus({ preventScroll: true });
  };
  const form = () => {
    el.classList.add('deep'); el.back = main; side.className = 'tside form'; let mode: Mode = 'story', flat = false;
    const name = h('input', 'field'), seed = h('input', 'field'); name.type = seed.type = 'text'; name.maxLength = 28; seed.maxLength = 20; name.value = funny(); name.ariaLabel = 'Name of the world'; seed.ariaLabel = 'Seed, optional'; seed.placeholder = 'Empty for a surprise'; for (const i of [name, seed]) { i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; }
    const modes = ([['story', 'Story', 'Light the beacons and hold back the Dark.'], ['creative', 'Creative', 'Build anything, fly anywhere. Nothing bites.']] as const).map(([m, t, d]) => { const b = h('button', 'mode', scene(m), h('b', '', t), h('span', '', d)); b.type = 'button'; b.setAttribute('aria-pressed', String(m === mode)); b.onclick = () => { mode = m; modes.forEach((q, i) => q.setAttribute('aria-pressed', String((i ? 'creative' : 'story') === m))); meadow.hidden = m !== 'creative'; }; return b; });
    const meadow = check('A wide, flat meadow', false, v => { flat = v; }, 'g_box'); meadow.hidden = true; const mug = h('div', 'wface', face(look));
    const dress = button('btn', 'Your look', async () => { if (!on.editLook) return; el.classList.add('away'); try { look = (await on.editLook()) ?? look; } finally { el.classList.remove('away'); mug.replaceChildren(face(look)); dress.focus({ preventScroll: true }); } }, 'g_look'); if (!on.editLook) { dress.disabled = true; }
    const go = button('btn gold big', 'Wake up', () => done({ k: 'new', name: name.value.trim() || funny(), mode, look: look ?? ({} as Look), seed: seed.value.trim(), flat: mode === 'creative' && flat }), 'beacon_lit');
    side.replaceChildren(h('div', 'win newworld', h('header', '', h('h2', '', 'New world'), button('btn sq', 'Back', main, 'close')), h('div', 'nwbody scroll', h('div', 'nwname', h('label', 'lab', 'Name'), h('div', 'namerow', name, button('btn sq', 'Another name', () => { name.value = funny(); }, 'g_dice'))), h('div', 'modes', ...modes), meadow, h('div', 'nwpair', h('div', 'nwlook', mug, dress), h('div', '', h('label', 'lab', 'Seed'), seed))), h('div', 'nwfoot', go)));
    (modes[0]).focus({ preventScroll: true });
  };
  main(); return el;
}
