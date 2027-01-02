// Who is in, where they stand, and what time it is. Everything that comes from a guest is checked before it is kept or passed on.
// S = this server: its code, its doors, and who may come in. W = the world that is open now. ui.js draws both.
'use strict';
const PROTO = 3, GEN = 13, $ = id => document.getElementById(id);
const WORDS = ['LUMI', 'MOSS', 'FERN', 'EMBER', 'OTTER', 'MAPLE', 'CEDAR', 'PEARL', 'COMET', 'RAVEN', 'AMBER', 'BERRY', 'CLOUD', 'DELTA', 'FLINT', 'GROVE', 'HONEY', 'IVORY', 'LOTUS', 'MANGO', 'NORTH', 'OLIVE', 'PLUM', 'QUILL', 'RIVER', 'STONE', 'TULIP', 'UMBRA', 'VIOLET', 'WILLOW'];
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }; // a relay (TURN) for stubborn networks would be added here; the guests do not need it
const rnd = n => { const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const newCode = () => WORDS[rnd(WORDS.length)] + '-' + String(1000 + rnd(9000)), fine = x => typeof x === 'number' && Number.isFinite(x);

const text = (s, n) => String(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
function cleanLook(x) { const o = {}; if (x && typeof x === 'object') for (const k of Object.keys(x).slice(0, 40)) if (/^[A-Za-z]{1,20}$/.test(k) && typeof x[k] === 'string' && /^[#\w-]{1,24}$/.test(x[k])) o[k] = x[k]; return o; }
function cleanAt(a) {
  if (!Array.isArray(a) || a.length !== 11 || !a.slice(0, 6).every(fine) || Math.abs(a[0]) > 1e6 || Math.abs(a[2]) > 1e6 || Math.abs(a[1]) > 400) return null;
  const id = s => typeof s === 'string' && /^\w{1,32}$/.test(s) ? s : ''; return [a[0], a[1], a[2], a[3], Math.min(30, Math.max(0, a[4])), a[5] & 15, id(a[6]), Array.isArray(a[7]) ? a[7].slice(0, 4).map(id) : [], fine(a[8]) ? a[8] : 0, id(a[9]), fine(a[10]) ? a[10] : 0.3];
}


/* ---------- what guests may change ---------- */
const int = (x, top = 1e6) => Number.isInteger(x) && Math.abs(x) <= top, word = s => typeof s === 'string' && /^\w{1,32}$/.test(s);
const okEdit = e => Array.isArray(e) && e.length === 4 && int(e[0]) && int(e[1], 400) && int(e[2]) && int(e[3], 255) && e[3] >= 0, okProp = q => Array.isArray(q) && q.length === 5 && word(q[0]) && int(q[1]) && int(q[2], 400) && int(q[3]) && int(q[4], 3) && q[4] >= 0;
const thing = q => q === null || (typeof q === 'object' && !Array.isArray(q) && word(q.id) && fine(q.n));
/** one shared thing: a chest, a plant, a lit beacon */
function okEntry(q) {
  if (!Array.isArray(q) || q.length !== 2 || typeof q[0] !== 'string' || !/^[LOBCPSDWTGF]:[\w:.,-]{1,80}$/.test(q[0]) || q[0].includes('__')) return false; const [k, v] = q; if (v === null) return true; const t = k[0];
  const ok = t === 'C' ? Array.isArray(v) && v.length <= 300 && v.every(thing) : t === 'P' ? Array.isArray(v) && v.length <= 12 && v.length >= 5 && word(v[0]) && v.slice(1, 5).every(fine) : t === 'G' ? typeof v === 'object' && v.k === k.slice(2) && [v.x, v.y, v.z, v.left].every(fine) && !!v.worn && typeof v.worn === 'object' : fine(v) || typeof v === 'boolean';
  return ok && JSON.stringify(v).length <= 60000;
}

/* ---------- worlds ---------- */
const SKIES = ['clear', 'rain', 'storm', 'fog', 'wind'], RULES = { keep: false, still: false, sky: true, len: 9, sleep: 'all' };
const newId = () => 'w' + Date.now().toString(36) + rnd(1296).toString(36).padStart(2, '0'), seedOf = s => { s = String(s ?? '').trim(); if (!s) return 1 + rnd(99999); const n = Number(s); if (Number.isInteger(n) && n > 0 && n < 1e9) return n; let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return 1 + (h % 99999); }; // the same word gives the same land as in the game
/** Any file that says it is a world, made safe; null = it is not one. */
function fix(d) {
  if (!d || typeof d !== 'object' || !int(d.seed, 1e9) || d.seed < 1) return null; const gen = int(d.gen, GEN) && d.gen > 0 ? d.gen : d.gen === undefined ? 1 : 0; if (!gen) return null; const r = d.rules ?? {}, l = (x, f) => (Array.isArray(x) ? x.filter(f) : []), players = {};
  for (const [k, p] of Object.entries(d.players ?? {})) if (/^p[a-z0-9]{1,40}$/.test(k) && p && typeof p === 'object') players[k] = { at: Array.isArray(p.at) && p.at.length === 4 && p.at.every(fine) ? p.at : null, me: p.me && typeof p.me === 'object' ? p.me : null, mode: p.mode === 'creative' ? 'creative' : 'story' };
  return { v: 3, name: text(d.name, 24) || 'Dunia kita', made: fine(d.made) ? d.made : Date.now(), mode: d.mode === 'creative' ? 'creative' : 'story', difficulty: ['easy', 'hard'].includes(d.difficulty) ? d.difficulty : 'normal',
    rules: { keep: !!r.keep, still: !!r.still, sky: r.sky !== false, len: [5, 9, 15, 20, 30, 60].includes(r.len) ? r.len : 9, sleep: ['all', 'half', 'one'].includes(r.sleep) ? r.sleep : 'all' }, seed: d.seed, gen, flat: !!d.flat, time: fine(d.time) ? ((d.time % 1) + 1) % 1 : 0.3, day: fine(d.day) ? Math.max(1, Math.floor(d.day)) : 1, weather: SKIES.includes(d.weather) ? d.weather : 'clear',
    edits: l(d.edits, okEdit), props: l(d.props, okProp), gone: l(d.gone, g => Array.isArray(g) && g.length === 2 && g.every(x => int(x))), doc: l(d.doc, q => okEntry(q) && q[1] !== null), players, ...(d.heir && typeof d.heir === 'object' && d.heir.me ? { heir: d.heir } : {}) };
}
const fresh = (o = {}) => fix({ name: o.name || 'Dunia kita', seed: seedOf(o.seed), gen: GEN, mode: o.mode, flat: o.mode === 'creative' && o.flat, difficulty: o.difficulty });

const newPid = () => 'p' + rnd(2 ** 31).toString(36) + rnd(2 ** 31).toString(36); let S = disk('server'), W = null; const notes = [];
const okCode = c => typeof c === 'string' && /^[A-Z]{3,8}-\d{4}$/.test(c);
if (!S || !okCode(S.code)) S = { v: 3, code: newCode(), current: '', players: {} }; S.players ??= {}; S.max = int(S.max, 8) && S.max > 0 ? S.max : 4; if (!['knock', 'open', 'closed'].includes(S.door)) S.door = 'knock'; if (![0, 15, 30, 60].includes(S.auto)) S.auto = 30;
{ // 6.15 and 7.0 kept one world in one file: it becomes the first of many, and everybody keeps code, permission and bag
  const old = disk('legacy'); if (old && int(old.seed, 1e9) && okCode(old.code)) {
    S.code = old.code; const seats = {}; for (const [t, p] of Object.entries(old.players ?? {})) if (/^[0-9a-f]{32}$/.test(t)) { const pid = newPid(); S.players[t] = { pid, name: text(p.name, 16) || 'Tamu', look: cleanLook(p.look), seen: p.seen ?? 0, op: !!p.op, out: !!p.out, ban: !!p.ban }; if (old.v === 2) seats[pid] = { at: p.at, me: p.me, mode: p.mode }; }
    const w = fix(old.v === 2 ? { ...old, players: seats } : { name: old.name, seed: old.seed, gen: old.gen }); if (w) { if (w.name === 'Our world') w.name = 'Dunia kita'; const id = newId(); disk('write', id, JSON.stringify(w)); S.current = id; disk('saveServer', JSON.stringify(S)); disk('legacyDone'); notes.push('Dunia lama dipindah ke tempat baru'); }
  }
}
const edits = new Map(), props = new Map(), gone = new Set(), doc = new Map();
const fill = () => { edits.clear(); props.clear(); gone.clear(); doc.clear(); for (const e of W.edits) edits.set(e.slice(0, 3).join(), e); for (const q of W.props) props.set(q.slice(1, 4).join(), q); for (const g of W.gone) gone.add(g.join()); for (const [k, v] of W.doc) doc.set(k, v); };
const pack = () => { W.edits = [...edits.values()]; W.props = [...props.values()]; W.gone = [...gone].map(k => k.split(',').map(Number)); W.doc = [...doc]; return JSON.stringify(W); };
const inside = new Map(), asking = new Map(); let peer = null, ids = 0, dirty = false, retry = 0, lastTick = performance.now(), busy = false, sinceBackup = 0, trouble = '';

function log(t, kind = '') { const p = document.createElement('p'), b = document.createElement('time'); b.textContent = new Date().toLocaleTimeString('id', { hour: '2-digit', minute: '2-digit' }); p.className = kind; p.append(b, t); $('log').append(p); while ($('log').children.length > 300) $('log').firstChild.remove(); $('log').scrollTop = 1e9; if (kind !== 'cmd') { $('last').textContent = t.split('\n')[0]; } }
function save() { dirty = false; try { disk('write', S.current, pack()); disk('saveServer', JSON.stringify(S)); if (trouble) { trouble = ''; draw(); } } catch (x) { dirty = true; if (!trouble) log('GAGAL menyimpan dunia: ' + x.message, 'bad'); trouble = x.message; draw(); } return !dirty; }
function saveServer() { try { disk('saveServer', JSON.stringify(S)); } catch (x) { log('GAGAL menyimpan pengaturan: ' + x.message, 'bad'); } }
function state(t, c = '') { $('state').textContent = t; $('state').className = c; }
/** one message carries 16 KB at most: longer ones go in pieces */
const send = (c, m) => { try { if (!c.open) return; const t = JSON.stringify(m); if (t.length < 4000) c.send(m); else for (let i = 0; i < t.length; i += 4000) c.send({ k: '+', s: t.slice(i, i + 4000), e: i + 4000 >= t.length ? 1 : 0 }); } catch { /* its end will be told */ } };
const all = (m, but) => { for (const p of inside.values()) if (p !== but) send(p.c, m); };
/** positions are only worth sending fresh */ const stream = (m, but) => { for (const p of inside.values()) if (p !== but && (p.c.dataChannel?.bufferedAmount ?? 0) < 20000) send(p.c, m); };
/** id: two worlds can have grown from the same seed */ const land = () => ({ id: S.current, name: W.name, seed: W.seed, gen: W.gen, flat: W.flat, time: W.time, day: W.day });
const who = () => { for (const p of inside.values()) send(p.c, { k: 'who', l: [...inside.values()].filter(q => q !== p).map(q => ({ id: q.id, name: q.name, look: q.look })) }); };
const no = (c, why) => { send(c, { k: 'no', why }); setTimeout(() => c.close(), 400); };


function change(o) { // one change of the land; false = nonsense, not passed on
  if (!Array.isArray(o)) return false; if (o[0] === 'e') { const e = o.slice(1); if (!okEdit(e) || edits.size > 2e6) return false; edits.set(e.slice(0, 3).join(), e); return true; }
  const q = o.slice(1); if ((o[0] !== 'a' && o[0] !== 'r') || !okProp(q)) return false; const at = q.slice(1, 4).join();
  if (o[0] === 'a') { if (props.size > 4e5) return false; props.set(at, q); } else { if (props.get(at)?.[0] === q[0]) props.delete(at); if (!q[4]) gone.add(q[1] + ',' + q[3]); } return true;
}
function entry(q) { if (!okEntry(q)) return false; const [k, v] = q; if (v === null) { doc.delete(k); return true; } if (doc.size > 2e5) return false; doc.set(k, v); return true; }

/* ---------- coming and going ---------- */
const recOf = p => (Object.hasOwn(S.players, p.token) ? S.players[p.token] : null), allowed = p => { const r = recOf(p); return !!r && !r.out && !r.ban; }, low = s => String(s).toLowerCase(), online = token => [...inside.values()].some(q => q.token === token);
/** what somebody owns in this world: place, bag and progress, way of playing */ const seat = p => { const r = recOf(p); return (W.players[r.pid] ??= { at: null, me: null, mode: W.mode }); };
/** the same name on another phone: the owner says yes, and the bags of all worlds move over */
const former = p => Object.entries(S.players).find(([t, r]) => t !== p.token && !r.ban && low(r.name) === low(p.name) && !online(t));
function admit(p) { // the owner pressed yes
  let r = recOf(p); if (!r) { const f = former(p); if (f) { r = f[1]; delete S.players[f[0]]; log(p.name + ' memakai tasnya yang lama'); } else r = { pid: newPid() }; } Object.assign(r, { name: p.name, look: p.look, seen: Date.now(), out: false, ban: false }); S.players[p.token] = r; saveServer(); enter(p);
}
const locks = new Map(); let keeper = 0; const tellLocks = () => all({ k: 'locks', l: [...locks.keys()] });
function post() { const first = [...inside.values()][0]; if (first && first.id !== keeper) { keeper = first.id; send(first.c, { k: 'keep', on: 1 }); } if (!first) keeper = 0; }
const count = () => { disk('guests', inside.size); };
function enter(p) {
  const r = recOf(p); if (!r) return; if (busy) { setTimeout(() => { if (p.c.open) enter(p); }, 300); return; }
  if (inside.size >= S.max && !online(p.token)) { no(p.c, 'full'); if (!p.peek) log(p.name + ' ditolak: dunia penuh'); return; }
  const q0 = W.players[r.pid]; if (p.peek) { send(p.c, { k: 'ok', id: p.id, land: land(), at: q0?.at ?? null }); draw(); return; } // the title screen only asks; the game itself comes in a moment later
  for (const q of [...inside.values()]) if (q.token === p.token) { inside.delete(q.id); drop(q); no(q.c, 'twice'); }
  if ([...inside.values()].some(q => low(q.name) === low(p.name))) { let n = 2; const base = p.name.slice(0, 14); while ([...inside.values()].some(q => low(q.name) === low(base + ' ' + n))) n++; p.name = base + ' ' + n; } // commands go by name
  Object.assign(r, { name: p.name, look: p.look, seen: Date.now() }); const t = seat(p); p.in = true; inside.set(p.id, p); pack(); dirty = true;
  send(p.c, { k: 'ok', id: p.id, land: land(), at: t.at ?? null, mode: t.mode, op: !!r.op, me: t.me ?? null, weather: W.weather, rules: { keep: W.rules.keep }, edits: W.edits, props: W.props, gone: W.gone, doc: W.doc });
  who(); for (const q of inside.values()) if (q !== p && q.last) send(p.c, { k: 'at', a: [q.id, ...q.last] }); send(p.c, { k: 'locks', l: [...locks.keys()] }); send(p.c, heaven()); post(); count(); log(p.name + ' masuk'); draw();
}
/** what somebody had in hand is free again */ function drop(p) { let n = 0; for (const [k, id] of locks) if (id === p.id) { locks.delete(k); n++; } if (n) tellLocks(); }
function gonePlayer(p) { inside.delete(p.id); drop(p); count(); save(); who(); post(); beds(); }
function left(p, why) { asking.delete(p.id); if (inside.get(p.id) === p) { gonePlayer(p); if (!busy) log(p.name + (why || ' keluar')); } draw(); }
function out(p, why) { gonePlayer(p); no(p.c, why); draw(); }
const heaven = () => ({ k: 'sky', time: W.time, day: W.day, weather: W.weather, rate: W.rules.still ? 0 : 9 / W.rules.len }), sky = () => { all(heaven()); clock(); };
const needBeds = () => (W.rules.sleep === 'one' ? 1 : W.rules.sleep === 'half' ? Math.ceil(inside.size / 2) : inside.size);
function beds() { const l = [...inside.values()]; if (!l.length || l.filter(p => p.bed).length < needBeds()) return; for (const p of l) p.bed = false; if (W.time > 0.27) W.day++; W.time = 0.27; dirty = true; sky(); all({ k: 'morning' }); log('Pagi datang. Hari ' + W.day); }

function guest(c) {
  const p = { id: ++ids, c, token: '', name: '', look: {}, in: false, last: null, heard: performance.now(), n: 0, t: 0, bed: false, buf: '', stale: false };
  const late = setTimeout(() => { if (!p.token) c.close(); }, 15000);
  const hear = m => {
    if (!m || typeof m !== 'object') return;
    if (m.k === 'hi' && !p.token) {
      clearTimeout(late); if (m.v !== PROTO) { log(`${text(m.name, 16) || 'Seseorang'} memakai versi game yang berbeda`); return no(c, 'old'); } if (typeof m.token !== 'string' || !/^[0-9a-f]{32}$/.test(m.token)) return no(c, 'old'); p.token = m.token; p.name = text(m.name, 16) || 'Tamu'; p.look = cleanLook(m.look); p.peek = m.peek === true;
      if (recOf(p)?.ban) return no(c, 'ban'); if (allowed(p)) return enter(p); if (S.door === 'closed' && !former(p)) { log(p.name + ' mengetuk, tapi pintu ditutup'); return no(c, 'deny'); } if (S.door === 'open' && !recOf(p)?.out && !former(p)) { log(p.name + ' masuk tanpa mengetuk'); return admit(p); }
      if (asking.size >= 8) return no(c, 'full'); for (const q of [...asking.values()]) if (q.token === p.token) { asking.delete(q.id); q.c.close(); } asking.set(p.id, p); send(c, { k: 'wait' }); log(p.name + ' minta masuk'); draw(); return;
    }
    if (m.k === 'bye') { left(p); c.close(); return; } if (!p.in || p.stale || inside.get(p.id) !== p) return; const r = recOf(p); if (!r) return;
    if (m.k === 'at') { const a = cleanAt(m.a); if (!a) return; p.last = a; seat(p).at = a.slice(0, 4); dirty = true; stream({ k: 'at', a: [p.id, ...a] }, p); }
    else if (m.k === 'ops' && Array.isArray(m.l)) { const l = m.l.slice(0, 5000).filter(change); if (l.length) { dirty = true; all({ k: 'ops', l }, p); } }
    else if (m.k === 'set' && Array.isArray(m.l)) { const l = m.l.slice(0, 50000).filter(entry); if (l.length) { dirty = true; all({ k: 'set', l, who: p.name }, p); for (const [k, v] of l) if (k.startsWith('L:') && v) log(p.name + ' menyalakan beacon'); } }
    else if (m.k === 'me' && m.me && typeof m.me === 'object' && !Array.isArray(m.me)) { if (JSON.stringify(m.me).length < 2e6) { seat(p).me = m.me; dirty = true; } }
    else if (m.k === 'hold' && typeof m.key === 'string' && m.key.length < 90) { const has = locks.get(m.key), ok = has === undefined || has === p.id; if (ok) { locks.set(m.key, p.id); tellLocks(); } send(c, { k: 'held', key: m.key, ok: ok ? 1 : 0 }); }
    else if (m.k === 'free' && locks.get(m.key) === p.id) { locks.delete(m.key); tellLocks(); }
    else if (m.k === 'bed') { p.bed = !!m.on; const n = [...inside.values()].filter(q => q.bed).length; if (p.bed && n < needBeds()) all({ k: 'chat', who: '', t: `${p.name} is in bed (${n} of ${needBeds()})` }); beds(); }
    else if (m.k === 'oops') { const t = text(m.t, 300); log(t); for (const q of inside.values()) if (q.token === p.boss) send(q.c, { k: 'chat', who: 'Server', t }); }
    else if (m.k === 'say') { const t = text(m.t, 200); if (!t) return; if (t[0] !== '/') { all({ k: 'chat', who: p.name, t }); log(p.name + ': ' + t, 'talk'); return; } if (!r.op) { send(c, { k: 'chat', who: 'Server', t: 'Only an admin can do that.' }); return; } log(p.name + ' ' + t, 'cmd'); const a = run(t, p); if (a) { log(a); send(c, { k: 'chat', who: 'Server', t: a }); } }
  };
  c.on('data', m => {
    const t = performance.now(); p.heard = t; if (t - p.t > 1000) { p.t = t; p.n = 0; } if (++p.n > 2500) { c.close(); return; }
    if (m?.k === '+' && typeof m.s === 'string') { if (!p.in || p.buf.length + m.s.length > 16e6) { c.close(); return; } p.buf += m.s; if (!m.e) return; const s = p.buf; p.buf = ''; try { m = JSON.parse(s); } catch { return; } } hear(m);
  });
  c.on('close', () => { clearTimeout(late); left(p); }); c.on('error', () => left(p));
}

/* ---------- opening, making and putting away worlds ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
/** Everybody inside is asked to come in again and lands in the other world; their bags here are saved first. */
async function openWorld(id) {
  if (busy || id === S.current) return false; busy = true; draw(); try {
    const next = fix(disk('read', id)); if (!next) throw new Error('filenya tidak terbaca'); if (W) { for (const p of inside.values()) send(p.c, { k: 'again' }); if (inside.size) await wait(900); if (!save()) throw new Error('dunia sekarang belum bisa disimpan'); }
    for (const p of inside.values()) p.stale = true; inside.clear(); locks.clear(); keeper = 0; count(); W = next; S.current = id; fill(); turn = 240; sinceBackup = 0; save(); log('Dunia dibuka: ' + W.name); return true;
  } catch (x) { log('Dunia tidak bisa dibuka: ' + x.message, 'bad'); return false; } finally { busy = false; draw(); drawWorlds(); drawRules(); }
}
function keepWorld(w) { const id = newId(); disk('write', id, JSON.stringify(w)); return id; }
const backup = (why = 'manual') => { const n = disk('backup', S.current, pack(), why); sinceBackup = 0; return n; };
/** everybody in this world plays this way now */
function modeForAll(m) { W.mode = m; const go = [...inside.values()].filter(p => seat(p).mode !== m); for (const t of Object.values(W.players)) t.mode = m; for (const p of go) send(p.c, { k: 'again' }); save(); draw(); }

/* ---------- commands, from this window or from an admin in the game ---------- */
const MODE = { survival: 'story', story: 'story', s: 'story', 0: 'story', creative: 'creative', kreatif: 'creative', c: 'creative', 1: 'creative' }, modeName = m => (m === 'creative' ? 'creative' : 'survival'), ON = { on: true, true: true, ya: true, nyala: true, off: false, false: false, tidak: false, mati: false };
const TIME = { dawn: 0.25, pagi: 0.25, day: 0.3, siang: 0.3, noon: 0.5, evening: 0.7, sore: 0.7, night: 0.82, malam: 0.82, midnight: 0 }, SKY = { clear: 'clear', cerah: 'clear', rain: 'rain', hujan: 'rain', storm: 'storm', badai: 'storm', fog: 'fog', kabut: 'fog', wind: 'wind', angin: 'wind' };
const HELP = [['Pemain', [['/list', 'siapa yang ada'], ['/gamemode creative Nama', 'atau survival; Nama bisa diganti all'], ['/give Nama wood 20', 'beri barang'], ['/tp Nama NamaLain', 'atau /tp Nama x y z'], ['/heal Nama', 'penuhkan nyawa'], ['/clear Nama', 'kosongkan tas'], ['/kick Nama', 'keluarkan'], ['/ban Nama', 'blokir; /unban untuk membuka'], ['/op Nama', 'jadikan admin; /deop untuk mencabut']]], ['Dunia', [['/time day', 'noon, night, atau jam: /time 18'], ['/weather rain', 'clear, storm, fog, wind'], ['/keepinventory on', 'tas aman saat mati'], ['/difficulty hard', 'baru terasa di 7.1'], ['/worlds', 'daftar dunia'], ['/world NamaDunia', 'ganti dunia'], ['/newworld Nama', 'buat dunia baru dan buka']]], ['Server', [['/say halo', 'pengumuman'], ['/save', 'simpan sekarang'], ['/backup', 'buat cadangan']]]];
/** the players a command means, and the rest of the line. Names may have spaces. */
function aim(rest, by, l = [...inside.values()]) {
  const t = low(rest); if (/^(all|semua|@a)(\s|$)/.test(t)) return [l, rest.replace(/^\S+\s*/, '')]; if (by && /^(me|aku|@s)(\s|$)/.test(t)) return [[by], rest.replace(/^\S+\s*/, '')];
  const hit = l.filter(p => t === low(p.name) || t.startsWith(low(p.name) + ' ')).sort((a, b) => b.name.length - a.name.length)[0]; if (hit) return [[hit], rest.slice(hit.name.length).trim()];
  const w = t.split(/\s+/)[0], near = w ? l.filter(p => low(p.name).startsWith(w)) : []; return near.length === 1 ? [[near[0]], rest.slice(w.length).trim()] : [null, rest];
}
function run(line, by = null) {
  const raw = line.trim().replace(/^\//, ''), cmd = low(raw.split(/\s+/)[0]), rest = raw.slice(cmd.length).trim(), act = (p, m) => { p.boss = by?.token; send(p.c, { k: 'do', ...m }); }, whom = s => { const [l, r] = aim(s, by); return l && l.length ? [l, r] : [null, r]; }, NONE = 'Pemain itu tidak ada di dalam. Lihat /list', names = l => l.map(p => p.name).join(', ');
  switch (cmd) {
    case 'help': case '?': return HELP.flatMap(([, l]) => l.map(q => q[0])).join('\n');
    case 'list': return inside.size ? [...inside.values()].map(p => `${p.name} (${modeName(seat(p).mode)}${recOf(p)?.op ? ', admin' : ''})`).join(', ') : 'Belum ada yang masuk.';
    case 'gamemode': case 'gm': { const m = MODE[low(rest.split(/\s+/)[0])]; if (!m) return 'Contoh: /gamemode creative Evarick'; const who = rest.replace(/^\S+\s*/, ''), [l] = who ? whom(who) : by ? [[by]] : [null]; if (!l) return who ? NONE : 'Siapa? Contoh: /gamemode creative all'; const go = l.filter(p => seat(p).mode !== m); for (const p of go) { seat(p).mode = m; send(p.c, { k: 'again' }); } dirty = true; draw(); return go.length ? `${names(go)} sekarang ${modeName(m)}` : 'Sudah ' + modeName(m); }
    case 'defaultmode': case 'defaultgamemode': { const m = MODE[low(rest)]; if (!m) return 'Contoh: /defaultmode survival'; W.mode = m; dirty = true; drawRules(); return 'Pemain baru mulai sebagai ' + modeName(m); }
    case 'give': { const [l, r] = whom(rest); if (!l) return NONE; const q = /^(.+?)(?:\s+(\d+))?$/.exec(r); if (!q) return 'Contoh: /give Evarick wood 20'; for (const p of l) act(p, { c: 'give', id: q[1].slice(0, 40), n: Math.min(999, Number(q[2] || 1)) }); return `${q[1]} x${q[2] || 1} untuk ${names(l)}`; }
    case 'tp': { const [l, r] = whom(rest); if (!l) return NONE; const n = r.split(/\s+/).map(Number); let at = n.length === 3 && n.every(fine) ? n : null, name = r; if (!at && !r && by) { const t = l[0]; if (!t.last) return NONE; act(by, { c: 'tp', x: t.last[0], y: t.last[1], z: t.last[2] }); return 'Ke ' + t.name; } if (!at) { const [t] = whom(r.replace(/^ke\s+/i, '')); if (!t || t.length !== 1 || !t[0].last) return 'Contoh: /tp Evarick Budi'; at = t[0].last.slice(0, 3); name = t[0].name; } if (Math.abs(at[0]) > 1e5 || Math.abs(at[2]) > 1e5 || Math.abs(at[1]) > 300) return 'Terlalu jauh.'; for (const p of l) act(p, { c: 'tp', x: at[0], y: at[1], z: at[2] }); return `${names(l)} ke ${name}`; }
    case 'heal': case 'clear': { const [l] = rest ? whom(rest) : by && cmd === 'heal' ? [[by]] : [null]; if (!l) return rest ? NONE : `Contoh: /${cmd} Evarick`; for (const p of l) act(p, { c: cmd }); return (cmd === 'heal' ? 'Sembuh: ' : 'Tas dikosongkan: ') + names(l); }
    case 'time': { const k = low(rest.replace(/^set\s+/i, '')), h = /^(\d{1,2})(?:[.:](\d{2}))?$/.exec(k), t = Object.hasOwn(TIME, k) ? TIME[k] : h && +h[1] < 24 ? (+h[1] + (h[2] || 0) / 60) / 24 : null; if (t === null) return 'Contoh: /time day, /time night, /time 18'; if (t < W.time) W.day++; W.time = t; dirty = true; sky(); return `Hari ${W.day}, pukul ${hour()}`; }
    case 'weather': { const k = low(rest); if (!Object.hasOwn(SKY, k)) return 'Contoh: /weather rain. Ada: clear, rain, storm, fog, wind'; W.weather = SKY[k]; turn = 600; dirty = true; sky(); return 'Cuaca: ' + W.weather; }
    case 'difficulty': { const k = low(rest); if (!['easy', 'normal', 'hard'].includes(k)) return 'Contoh: /difficulty hard'; W.difficulty = k; dirty = true; drawRules(); return `Kesulitan ${k} disimpan. Baru terasa di 7.1, waktu monster datang.`; }
    case 'say': if (!rest) return 'Contoh: /say halo'; all({ k: 'chat', who: 'Server', t: rest }); return by ? '' : 'Terkirim: ' + rest;
    case 'kick': case 'ban': { const [l] = whom(rest); if (!l) return NONE; if (by && l.includes(by)) return 'Jangan dirimu sendiri.'; for (const p of l) { const r = recOf(p); if (cmd === 'ban') { r.ban = true; r.op = false; } else r.out = true; out(p, cmd); } return `${names(l)} ${cmd === 'ban' ? 'diblokir' : 'dikeluarkan'}`; }
    case 'unban': { const r = Object.values(S.players).find(q => q.ban && low(q.name) === low(rest)); if (!r) return 'Tidak ada yang diblokir dengan nama itu.'; r.ban = false; r.out = true; saveServer(); drawRules(); return r.name + ' boleh mengetuk lagi'; }
    case 'op': case 'deop': { if (by) return 'Hanya dari jendela server.'; const [l] = whom(rest); if (!l) return NONE; for (const p of l) { recOf(p).op = cmd === 'op'; send(p.c, { k: 'chat', who: 'Server', t: cmd === 'op' ? 'You are an admin now. Type /help' : 'You are no longer an admin.' }); } save(); draw(); return `${names(l)} ${cmd === 'op' ? 'sekarang admin' : 'bukan admin lagi'}`; }
    case 'save': return save() ? 'Tersimpan.' : 'Gagal menyimpan.';
    case 'backup': try { const n = backup(); drawWorlds(); return 'Cadangan dibuat: ' + n; } catch (x) { return 'Cadangan gagal: ' + x.message; }
    case 'keepinventory': { const v = ON[low(rest)]; if (v === undefined) return 'Contoh: /keepinventory on'; rule('keep', v); return v ? 'Tas aman saat mati' : 'Barang tertinggal saat mati'; }
    case 'worlds': return disk('worlds').map(w => (w.id === S.current ? '* ' : '') + w.name).join(', ');
    case 'world': { const l = disk('worlds').filter(w => !w.broken), w = l.find(q => low(q.name) === low(rest)) ?? l.find(q => rest && low(q.name).startsWith(low(rest))); if (!w) return 'Dunia itu tidak ada. Lihat /worlds'; if (w.id === S.current) return 'Dunia itu sudah terbuka.'; void openWorld(w.id); return 'Membuka ' + w.name + '...'; }
    case 'newworld': { if (by) return 'Hanya dari jendela server.'; if (busy) return 'Tunggu sebentar.'; const id = keepWorld(fresh({ name: text(rest, 24), mode: W.mode })); void openWorld(id); return 'Dunia baru dibuat. Dunia sekarang tetap tersimpan.'; }
    default: return `Perintah "${cmd}" tidak ada. Ketik /help`;
  }
}

/** a rule of this world, from a switch or a command */
function rule(k, v) { W.rules[k] = v; if (k === 'keep') all({ k: 'rules', keep: v }); if (k === 'len' || k === 'still') sky(); if (k === 'sleep') beds(); save(); drawRules(); }

/* ---------- the meeting place ---------- */
function open() {
  clearTimeout(retry); peer?.destroy(); state('Menyambung...'); const P = (peer = new Peer('k7vq-' + S.code.toLowerCase(), { config: ICE, debug: 0 }));
  const again = (s, t) => { if (peer !== P) return; state(s, 'off'); clearTimeout(retry); retry = setTimeout(open, t); };
  P.on('open', () => { if (peer === P) { state('Menyala', 'on'); log('Server menyala'); } });
  P.on('connection', c => { if (c.serialization !== 'json') { c.close(); return; } if (inside.size + asking.size > 16) { c.close(); return; } guest(c); });
  // only the meeting place was lost: whoever is inside stays inside
  P.on('disconnected', () => { if (peer !== P || P.destroyed) return; state('Internet terputus, mencoba lagi...', 'off'); clearTimeout(retry); retry = setTimeout(() => { if (peer !== P || P.destroyed) return; if (inside.size) { try { P.reconnect(); } catch { /* next time */ } } else open(); }, 4000); });
  P.on('error', e => { if (e.type === 'unavailable-id') again('Kode masih dipakai, mencoba lagi...', 6000); else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !inside.size) again('Tidak ada internet, mencoba lagi...', 6000); });
}

let turn = 240; function begin() {
  const l = disk('worlds'), w = S.current ? fix(disk('read', S.current)) : null; W = w;
  if (!W) { for (const q of l) { W = fix(disk('read', q.id)); if (W) { S.current = q.id; break; } } } if (!W) { W = fresh(); S.current = newId(); } fill(); save(); for (const n of notes) log(n); draw(); drawWorlds(); drawRules(); open();
  setInterval(() => { // time passes only while somebody is there
    const t = performance.now(), dt = Math.min(5, (t - lastTick) / 1000); lastTick = t; if (busy) return;
    if (inside.size) { if (!W.rules.still) { W.time += dt / (W.rules.len * 60); while (W.time >= 1) { W.time -= 1; W.day++; } } dirty = true; if (W.rules.sky && (turn -= dt) <= 0) { const r = rnd(100); W.weather = W.weather !== 'clear' ? 'clear' : r < 45 ? 'rain' : r < 60 ? 'storm' : r < 80 ? 'fog' : 'wind'; turn = W.weather === 'clear' ? 180 + rnd(240) : 70 + rnd(80); }
      if (S.auto && (sinceBackup += dt) > S.auto * 60) try { backup('otomatis'); } catch (x) { sinceBackup = 0; log('Cadangan otomatis gagal: ' + x.message, 'bad'); } }
    for (const p of [...inside.values()]) if (t - p.heard > 15000) { p.c.close(); left(p, ' terputus'); } sky();
  }, 2000);
  setInterval(() => { if (dirty && !busy) save(); }, 15000); addEventListener('beforeunload', () => { all({ k: 'no', why: 'bye' }); save(); });
}
