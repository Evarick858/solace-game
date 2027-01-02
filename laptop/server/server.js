// Who is in, where they stand, and what time it is. Everything that comes from a guest is checked before it is kept or passed on.
'use strict';
const PROTO = 1, GEN = 13, MAX = 4, DAY = 540, $ = id => document.getElementById(id);
const WORDS = ['LUMI', 'MOSS', 'FERN', 'EMBER', 'OTTER', 'MAPLE', 'CEDAR', 'PEARL', 'COMET', 'RAVEN', 'AMBER', 'BERRY', 'CLOUD', 'DELTA', 'FLINT', 'GROVE', 'HONEY', 'IVORY', 'LOTUS', 'MANGO', 'NORTH', 'OLIVE', 'PLUM', 'QUILL', 'RIVER', 'STONE', 'TULIP', 'UMBRA', 'VIOLET', 'WILLOW'];
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }; // a relay (TURN) for stubborn networks would be added here; the guests do not need it
const rnd = n => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const newCode = () => WORDS[rnd(WORDS.length)] + '-' + String(1000 + rnd(9000)), fine = x => typeof x === 'number' && Number.isFinite(x);

const old = disk.load(), okOld = old && old.v === 1 && Number.isInteger(old.seed) && /^[A-Z]{3,8}-\d{4}$/.test(old.code);
const W = okOld ? old : { v: 1, name: 'Our world', code: newCode(), seed: 1 + rnd(99999), gen: GEN, time: 0.3, day: 1, players: {} }; W.players ??= {};
const inside = new Map(), asking = new Map(); let peer = null, ids = 0, dirty = true, retry = 0, lastTick = performance.now();

function log(t) { const p = document.createElement('p'); p.textContent = new Date().toLocaleTimeString('id', { hour: '2-digit', minute: '2-digit' }) + '  ' + t; $('log').prepend(p); while ($('log').children.length > 60) $('log').lastChild.remove(); }
function save() { dirty = false; const bad = disk.save(JSON.stringify(W)); if (bad) { dirty = true; log('GAGAL menyimpan dunia: ' + bad); } }
function state(t, c = '') { $('state').textContent = t; $('state').className = c; }
const send = (c, m) => { try { if (c.open) c.send(m); } catch { /* its end will be told */ } };
const all = (m, but) => { for (const p of inside.values()) if (p !== but) send(p.c, m); };
/** positions are only worth sending fresh */ const stream = (m, but) => { for (const p of inside.values()) if (p !== but && (p.c.dataChannel?.bufferedAmount ?? 0) < 20000) send(p.c, m); };
const land = () => ({ name: W.name, seed: W.seed, gen: W.gen, time: W.time, day: W.day });
const who = () => { for (const p of inside.values()) send(p.c, { k: 'who', l: [...inside.values()].filter(q => q !== p).map(q => ({ id: q.id, name: q.name, look: q.look })) }); };
const no = (c, why) => { send(c, { k: 'no', why }); setTimeout(() => c.close(), 400); };

const text = (s, n) => String(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
function cleanLook(x) { const o = {}; if (x && typeof x === 'object') for (const k of Object.keys(x).slice(0, 40)) if (/^[A-Za-z]{1,20}$/.test(k) && typeof x[k] === 'string' && /^[#\w-]{1,24}$/.test(x[k])) o[k] = x[k]; return o; }
function cleanAt(a) {
  if (!Array.isArray(a) || a.length !== 11 || !a.slice(0, 6).every(fine) || Math.abs(a[0]) > 1e6 || Math.abs(a[2]) > 1e6 || Math.abs(a[1]) > 400) return null;
  const id = s => typeof s === 'string' && /^\w{1,32}$/.test(s) ? s : ''; return [a[0], a[1], a[2], a[3], Math.min(30, Math.max(0, a[4])), a[5] & 15, id(a[6]), Array.isArray(a[7]) ? a[7].slice(0, 4).map(id) : [], fine(a[8]) ? a[8] : 0, id(a[9]), fine(a[10]) ? a[10] : 0.3];
}

function enter(p) {
  if (p.peek) { // the title screen only asks; the game itself comes in a moment later
    if (inside.size >= MAX && ![...inside.values()].some(q => q.token === p.token)) { no(p.c, 'full'); return; }
    if (!Object.hasOwn(W.players, p.token)) { W.players[p.token] = { at: null, name: p.name, look: p.look, seen: Date.now() }; log(p.name + ' diizinkan'); save(); } send(p.c, { k: 'ok', id: p.id, land: land(), at: W.players[p.token].at }); draw(); return;
  }
  for (const q of [...inside.values()]) if (q.token === p.token) { inside.delete(q.id); no(q.c, 'twice'); }
  if (inside.size >= MAX) { no(p.c, 'full'); log(p.name + ' ditolak: dunia penuh'); return; }
  const was = Object.hasOwn(W.players, p.token) ? W.players[p.token] : null; W.players[p.token] = { at: was?.at ?? null, name: p.name, look: p.look, seen: Date.now() }; p.in = true; inside.set(p.id, p); save();
  send(p.c, { k: 'ok', id: p.id, land: land(), at: W.players[p.token].at }); who(); for (const q of inside.values()) if (q !== p && q.last) send(p.c, { k: 'at', a: [q.id, ...q.last] }); log(p.name + ' masuk'); draw();
}
function left(p, why) { asking.delete(p.id); if (inside.get(p.id) === p) { inside.delete(p.id); log(p.name + (why || ' keluar')); save(); who(); } draw(); }

function guest(c) {
  const p = { id: ++ids, c, token: '', name: '', look: {}, in: false, last: null, heard: performance.now(), n: 0, t: 0 };
  const late = setTimeout(() => { if (!p.token) c.close(); }, 15000);
  c.on('data', m => {
    const t = performance.now(); p.heard = t; if (t - p.t > 1000) { p.t = t; p.n = 0; } if (++p.n > 60) { if (p.n > 400) c.close(); return; } if (!m || typeof m !== 'object') return;
    if (m.k === 'hi' && !p.token) {
      clearTimeout(late); if (m.v !== PROTO) return no(c, 'old'); if (typeof m.token !== 'string' || !/^[0-9a-f]{32}$/.test(m.token)) return no(c, 'old'); p.token = m.token; p.name = text(m.name, 16) || 'Tamu'; p.look = cleanLook(m.look); p.peek = m.peek === true;
      if (Object.hasOwn(W.players, p.token)) return enter(p); if (asking.size >= 8) return no(c, 'full'); for (const q of [...asking.values()]) if (q.token === p.token) { asking.delete(q.id); q.c.close(); }
      asking.set(p.id, p); send(c, { k: 'wait' }); log(p.name + ' minta masuk'); draw(); document.title = '(!) Solace Server';
    } else if (m.k === 'at' && p.in && inside.has(p.id)) { const a = cleanAt(m.a); if (!a) return; p.last = a; if (Object.hasOwn(W.players, p.token)) W.players[p.token].at = a.slice(0, 4); dirty = true; stream({ k: 'at', a: [p.id, ...a] }, p); }
    else if (m.k === 'bye') { left(p); c.close(); }
  });
  c.on('close', () => { clearTimeout(late); left(p); }); c.on('error', () => left(p));
}

function open() {
  clearTimeout(retry); peer?.destroy(); state('Menyambung...'); const P = (peer = new Peer('k7vq-' + W.code.toLowerCase(), { config: ICE, debug: 0 }));
  const again = (s, t) => { if (peer !== P) return; state(s, 'off'); clearTimeout(retry); retry = setTimeout(open, t); };
  P.on('open', () => { if (peer === P) { state('Menyala', 'on'); log('Server menyala'); } });
  P.on('connection', c => { if (c.serialization !== 'json') { c.close(); return; } if (inside.size + asking.size > 16) { c.close(); return; } guest(c); });
  // only the meeting place was lost: whoever is inside stays inside
  P.on('disconnected', () => { if (peer !== P || P.destroyed) return; state('Internet terputus, mencoba lagi...', 'off'); clearTimeout(retry); retry = setTimeout(() => { if (peer !== P || P.destroyed) return; if (inside.size) { try { P.reconnect(); } catch { /* next time */ } } else open(); }, 4000); });
  P.on('error', e => { if (e.type === 'unavailable-id') again('Kode masih dipakai, mencoba lagi...', 6000); else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !inside.size) again('Tidak ada internet, mencoba lagi...', 6000); });
}

const btn = (t, f, cls = '') => { const b = document.createElement('button'); b.textContent = t; b.className = cls; b.onclick = f; return b; };
function draw() {
  $('code').textContent = W.code; $('asking').replaceChildren(...[...asking.values()].map(p => { const li = document.createElement('li'), b = document.createElement('b'), r = document.createElement('div'); b.textContent = p.name; r.className = 'row'; r.append(btn('Tolak', () => { asking.delete(p.id); no(p.c, 'deny'); log(p.name + ' ditolak'); draw(); }), btn('Izinkan', () => { asking.delete(p.id); enter(p); draw(); }, 'yes')); li.append(b, r); return li; }));
  $('ask').hidden = !asking.size; if (!asking.size) document.title = 'Solace Server'; $('count').textContent = `Pemain (${inside.size} dari ${MAX})`; $('nobody').hidden = !!inside.size;
  $('inside').replaceChildren(...[...inside.values()].map(p => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = p.name; li.append(b, btn('Keluarkan', () => { delete W.players[p.token]; inside.delete(p.id); no(p.c, 'kick'); log(p.name + ' dikeluarkan'); save(); who(); draw(); })); return li; })); clock();
}
function clock() { const m = Math.floor(W.time * 1440); $('world').textContent = `${W.name}, hari ${W.day}, pukul ${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}, seed ${W.seed}`; }

$('copy').onclick = () => { disk.copy(W.code); $('copy').textContent = 'Tersalin'; setTimeout(() => { $('copy').textContent = 'Salin'; }, 1500); };
let sure = 0; $('change').onclick = () => {
  if (performance.now() - sure > 4000) { sure = performance.now(); $('change').textContent = 'Yakin? Semua keluar'; setTimeout(() => { $('change').textContent = 'Ganti kode'; }, 4000); return; } sure = 0;
  // the old code opens nothing any more; places in the world are kept under the old tokens, so everybody knocks anew
  for (const p of [...inside.values(), ...asking.values()]) no(p.c, 'kick'); inside.clear(); asking.clear(); W.players = {}; W.code = newCode(); save(); log('Kode diganti'); draw(); setTimeout(open, 600);
};
$('where').textContent = 'Tersimpan di ' + disk.where();
setInterval(() => { // time passes only while somebody is there
  const t = performance.now(), dt = Math.min(5, (t - lastTick) / 1000); lastTick = t; if (inside.size) { W.time += dt / DAY; while (W.time >= 1) { W.time -= 1; W.day++; } dirty = true; }
  for (const p of [...inside.values()]) if (t - p.heard > 15000) { p.c.close(); left(p, ' terputus'); } all({ k: 'sky', time: W.time, day: W.day }); clock();
}, 2000);
setInterval(() => { if (dirty) save(); }, 15000);
addEventListener('beforeunload', () => { all({ k: 'no', why: 'bye' }); save(); });
if (old && !okOld) log('File dunia tidak terbaca; dunia baru dibuat, file lama disimpan.'); save(); draw(); open();
