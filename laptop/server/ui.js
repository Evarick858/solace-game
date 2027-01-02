// Everything on screen. server.js calls draw, drawWorlds, drawRules and clock whenever something changed.
'use strict';
const el = (t, cls = '', ...k) => { const e = document.createElement(t); if (cls) e.className = cls; e.append(...k.filter(x => x !== null && x !== undefined)); return e; }, btn = (t, f, cls = '', name = '') => { const b = el('button', cls, t); b.type = 'button'; if (name) b.ariaLabel = name; b.onclick = f; return b; };
/** one of several */ function pick(name, now, opts, f) { const s = el('div', 'set'); s.role = 'group'; s.ariaLabel = name; for (const [v, t] of opts) { const b = btn(t, () => { for (const q of s.children) q.ariaPressed = String(q === b); f(v); }); b.ariaPressed = String(v === now); s.append(b); } return s; }
function flip(name, now, f) { const b = btn('', () => f(!now), 'sw', name); b.role = 'switch'; b.ariaChecked = String(now); return b; }
/** keep the keyboard where it was when a part is drawn anew */ function redraw(box, ...k) { const l = [...box.querySelectorAll('button')], i = l.indexOf(document.activeElement); box.replaceChildren(...k); if (i >= 0) box.querySelectorAll('button')[i]?.focus({ preventScroll: true }); }
const hour = () => { const m = Math.floor(W.time * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); }, SKYNAME = { clear: 'cerah', rain: 'hujan', storm: 'badai', fog: 'berkabut', wind: 'berangin' };
const ago = ms => { const m = (Date.now() - ms) / 60000; return !ms ? 'belum pernah' : m < 1.5 ? 'baru saja' : m < 60 ? `${Math.floor(m)} menit lalu` : m < 1440 ? `${Math.floor(m / 60)} jam lalu` : m < 2880 ? 'kemarin' : new Date(ms).toLocaleDateString('id', { day: 'numeric', month: 'long', year: 'numeric' }); }, size = b => (b < 1e6 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const coat = p => { const l = p.look ?? {}, c = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d); return { top: c(l.topColor, '#3d6a82'), skin: c(l.skin, '#f0bf98'), hair: c(l.hairColor, '#4a3030') }; };
const attempt = f => { try { return f(); } catch (x) { log('Gagal: ' + x.message, 'bad'); tell('Tidak berhasil', x.message); return undefined; } };

/* ---------- pages ---------- */
let page = 'home'; function go(p) { page = p; for (const s of document.querySelectorAll('.page')) s.hidden = s.id !== p; for (const b of document.querySelectorAll('nav button')) if (b.dataset.go === p) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); document.querySelector('main').scrollTop = 0; if (p === 'worlds') drawWorlds(); if (p === 'rules') drawRules(); if (p === 'console') { $('log').scrollTop = 1e9; $('cmd').focus(); } look(); }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => go(b.dataset.go); $('swap').onclick = () => go('worlds');
/** the painting moves only while somebody can see it */
const still = matchMedia('(prefers-reduced-motion: reduce)'); const look = () => { if (page === 'home' && W && !document.hidden) paint($('view'), { ...W, lit: [...doc.keys()].filter(k => k.startsWith('L:')).length }, [...inside.values()].map(coat), still.matches ? 0 : performance.now() / 1000); };
setInterval(() => { if (!still.matches) look(); }, 140);

/* ---------- questions ---------- */
/** a small window; resolves with what was filled in, or null */
function askFor(title, parts, yes, cls = 'gold') {
  const d = $('dlg'), no = btn('Batal', () => d.close('')), ok = el('button', cls, yes); ok.value = 'ok'; $('form').replaceChildren(el('h2', '', title), ...parts, el('div', 'row end', yes ? no : null, yes ? ok : btn('Tutup', () => d.close(''), 'gold'))); d.ariaLabel = title; d.returnValue = ''; d.showModal(); ($('form').querySelector('input[type=text]') ?? (cls === 'bad' ? no : ok.isConnected ? ok : $('form').querySelector('button'))).focus(); $('form').querySelector('input[type=text]')?.select();
  return new Promise(r => { d.onclose = () => r(d.returnValue === 'ok'); });
}
const tell = (t, s) => askFor(t, [el('p', '', s)], ''), field = (t, v = '', hint = '', max = 24) => { const i = el('input'); i.type = 'text'; i.maxLength = max; i.value = v; i.placeholder = hint; i.autocomplete = 'off'; i.spellcheck = false; return [el('label', '', t, i), i]; };

/* ---------- home ---------- */
function face(p) { const c = el('canvas'), k = coat(p), x = c.getContext('2d'), f = (q, a, b, w, h) => { x.fillStyle = q; x.fillRect(a, b, w, h); }; c.width = c.height = 16; f(k.top, 2, 12, 12, 4); f(k.skin, 4, 5, 8, 7); f(k.hair, 3, 2, 10, 4); f(k.hair, 3, 5, 2, 4); f('#1a1c26', 6, 8, 1, 2); f('#1a1c26', 10, 8, 1, 2); return c; }
function draw() {
  if (!W) return; $('code').textContent = S.code; $('trouble').hidden = !trouble; $('trouble').textContent = trouble && `Dunia belum bisa disimpan: ${trouble}. Aku terus mencoba. Jangan tutup jendela ini dulu.`;
  redraw($('asking'), ...[...asking.values()].map(p => el('li', '', el('span', '', `${p.name} minta masuk`, !recOf(p) && former(p) ? el('small', '', `Kalau diizinkan, tas ${former(p)[1].name} yang lama jadi miliknya.`) : null), el('div', 'row', btn('Tolak', () => { asking.delete(p.id); no(p.c, 'deny'); log(p.name + ' ditolak'); draw(); }), btn('Izinkan', () => { asking.delete(p.id); admit(p); draw(); }, 'yes')))));
  $('ask').hidden = !asking.size; document.title = (asking.size ? '(!) ' : '') + 'Solace Server'; $('count').textContent = `Pemain (${inside.size} dari ${S.max})`; $('nobody').hidden = !!inside.size; $('swap').disabled = busy; $('swap').textContent = busy ? 'Membuka...' : 'Ganti dunia';
  redraw($('inside'), ...[...inside.values()].map(p => { const r = recOf(p) ?? {}, m = seat(p).mode, a = m === 'creative' ? 'survival' : 'creative'; return el('li', '', el('div', 'who', face(p), el('div', '', p.name, el('small', '', (m === 'creative' ? 'Creative' : 'Survival') + (r.op ? ', admin' : '')))), el('div', 'row', W.heir ? btn('Beri tas dunia ini', () => inherit(p)) : null, btn(a === 'creative' ? 'Jadi creative' : 'Jadi survival', () => say(`/gamemode ${a} ${p.name}`)), btn(r.op ? 'Cabut admin' : 'Jadikan admin', () => say(`/${r.op ? 'deop' : 'op'} ${p.name}`)), btn('Keluarkan', () => say('/kick ' + p.name), 'quiet'))); }));
  clock(); look();
}
/** the bag that came along with a world from single-player */
async function inherit(p) { if (!await askFor('Beri tas dunia ini?', [el('p', '', `${p.name} menerima tas, baju, level, dan tempat berdiri dari dunia main sendiri. Tas ${p.name} yang sekarang di dunia ini diganti. Hanya bisa sekali.`)], 'Beri ke ' + p.name) || !W.heir || inside.get(p.id) !== p) return; attempt(() => backup('sebelum.tas')); const t = seat(p); t.me = W.heir.me; t.at = Array.isArray(W.heir.at) && W.heir.at.every(fine) ? W.heir.at : null; delete W.heir; p.stale = true; send(p.c, { k: 'again' }); save(); log(`Tas dunia ini untuk ${p.name}`); draw(); }
function clock() { if (!W) return; $('wname').textContent = W.name; const lit = [...doc.keys()].filter(k => k.startsWith('L:')).length; $('wline').textContent = `Hari ${W.day}, pukul ${hour()}, ${SKYNAME[W.weather] ?? W.weather}. ${W.mode === 'creative' ? 'Creative' : 'Survival'}, ${lit} beacon menyala.`; for (const b of $('sky').children) b.ariaPressed = String(b.dataset.w === W.weather); }
{ const s = el('div', 'set'), t = el('div', 'set'); s.id = 'sky'; s.role = t.role = 'group'; s.ariaLabel = 'Cuaca'; t.ariaLabel = 'Waktu'; for (const [n, c] of [['Pagi', 'dawn'], ['Siang', 'noon'], ['Sore', 'evening'], ['Malam', 'night']]) t.append(btn(n, () => say('/time ' + c))); for (const [n, c] of [['Cerah', 'clear'], ['Hujan', 'rain'], ['Badai', 'storm'], ['Kabut', 'fog'], ['Angin', 'wind']]) { const b = btn(n, () => say('/weather ' + c)); b.dataset.w = c; s.append(b); } $('quick').append(t, s); }
$('copy').onclick = () => { disk('copy', S.code); $('copy').textContent = 'Tersalin'; setTimeout(() => { $('copy').textContent = 'Salin kode'; }, 1500); };

/* ---------- worlds ---------- */
const MODES = [['story', 'Survival'], ['creative', 'Creative']];
function drawWorlds() {
  if (!W || $('worlds').hidden) return; const l = attempt(() => disk('worlds')) ?? [], bin = attempt(() => disk('trash')) ?? [], bk = attempt(() => disk('backups')) ?? [], nameOf = id => l.find(w => w.id === id)?.name ?? bin.find(w => w.id === id)?.name ?? 'dunia lama'; l.sort((a, b) => (b.id === S.current) - (a.id === S.current) || b.saved - a.saved);
  redraw($('wlist'), ...l.map(w => { const now = w.id === S.current, v = now ? { ...w, ...W, lit: w.lit } : w, c = el('canvas'), li = el('li', now ? 'now' : ''); c.width = 190; c.height = 62; if (!w.broken) paint(c, v);
    li.append(c, el('div', 'wt', el('h3', '', v.name), el('small', '', w.broken ? 'Filenya rusak. Coba buka cadangannya.' : `${v.mode === 'creative' ? 'Creative' : 'Survival'}, hari ${v.day}, ${w.lit} beacon`), el('small', '', `${w.people} pemain pernah masuk, disimpan ${ago(w.saved)}`), el('div', 'row', now ? el('span', 'open', 'Sedang dibuka') : btn('Buka', () => swap(w), 'gold'), btn('Ubah nama', () => rename(w), 'quiet', 'Ganti nama ' + v.name), btn('Salin', () => copyWorld(w), 'quiet', 'Salin ' + v.name), btn('Hapus', () => remove(w), 'quiet', 'Hapus ' + v.name)))); for (const b of li.querySelectorAll('button')) b.disabled = busy || (w.broken && b.textContent !== 'Hapus'); return li; }));
  $('make').disabled = $('take').disabled = busy; $('bkn').textContent = `(${bk.length})`; $('binn').textContent = `(${bin.length})`; const WHY = { otomatis: 'otomatis', manual: 'dibuat sendiri' };
  redraw($('bklist'), ...(bk.length ? [] : [el('li', 'dim', 'Belum ada cadangan.')]), ...bk.slice(0, 40).map(b => el('li', '', el('div', '', nameOf(b.id), el('small', '', `${new Date(b.when).toLocaleString('id', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, ${WHY[b.why] ?? b.why}, ${size(b.size)}`)), btn('Jadikan dunia', () => revive(b, nameOf(b.id)))))); $('bklist').prepend(el('li', '', el('span', 'dim', `Dunia yang sedang dibuka: ${W.name}`), btn('Cadangkan sekarang', () => say('/backup'))));
  redraw($('binlist'), ...(bin.length ? [] : [el('li', 'dim', 'Kosong.')]), ...bin.map(w => el('li', '', el('div', '', w.name, el('small', '', `Hari ${w.day ?? '?'}, ${size(w.size)}`)), el('div', 'row', btn('Kembalikan', () => { attempt(() => disk('back', w.id)); log(w.name + ' dikembalikan'); drawWorlds(); }), btn('Hapus selamanya', () => erase(w), 'quiet')))));
}
async function swap(w) { const n = inside.size; if (n && !await askFor(`Buka ${w.name}?`, [el('p', '', `${n} pemain di dalam ikut pindah dalam beberapa detik. ${W.name} disimpan dulu, dan tas di tiap dunia terpisah.`)], 'Buka dunia')) return; if (await openWorld(w.id)) go('home'); else tell('Dunia tidak bisa dibuka', $('last').textContent); }
async function make() {
  const [a, name] = field('Nama', '', 'Dunia kita'), [b, seed] = field('Seed', '', 'Kosongkan untuk acak', 30); let mode = 'story', diff = W.difficulty; const flat = el('input'); flat.type = 'checkbox'; const tick = el('label', 'tick', flat, 'Dunia datar, tanpa bukit dan gua'); tick.hidden = true;
  const open = el('input'); open.type = 'checkbox'; open.checked = true; if (!await askFor('Buat dunia', [a, el('div', '', el('span', 'lab', 'Cara main'), pick('Cara main', mode, MODES, v => { mode = v; tick.hidden = v !== 'creative'; })), tick, b, el('label', 'tick', open, 'Langsung buka dunia ini')], 'Buat dunia')) return;
  const w = fresh({ name: text(name.value, 24), seed: seed.value, mode, flat: flat.checked, difficulty: diff }), id = attempt(() => keepWorld(w)); if (!id) return; log('Dunia dibuat: ' + w.name); if (open.checked) { if (await openWorld(id)) go('home'); } else drawWorlds();
}
async function rename(w) { const [a, i] = field('Nama baru', w.id === S.current ? W.name : w.name); if (!await askFor('Ganti nama', [a], 'Simpan')) return; const n = text(i.value, 24); if (!n) return; attempt(() => { if (w.id === S.current) { W.name = n; save(); draw(); } else { const d = disk('read', w.id); d.name = n; disk('write', w.id, JSON.stringify(d)); } }); drawWorlds(); }
function copyWorld(w) { attempt(() => { const d = fix(w.id === S.current ? JSON.parse(pack()) : disk('read', w.id)); if (!d) throw new Error('filenya tidak terbaca'); d.name = d.name.slice(0, 17) + ' salinan'; d.made = Date.now(); keepWorld(d); log('Disalin: ' + d.name); }); drawWorlds(); }
async function remove(w) {
  if (w.id === S.current) { tell('Dunia ini sedang dibuka', 'Buka dunia lain dulu, baru dunia ini bisa dihapus.'); return; }
  if (!await askFor(`Hapus ${w.name}?`, [el('p', '', 'Dunia ini pindah ke tempat sampah di bawah daftar. Kamu masih bisa mengembalikannya.')], 'Hapus dunia', 'bad')) return; attempt(() => { disk('drop', w.id); log(w.name + ' dipindah ke tempat sampah'); }); drawWorlds();
}
async function erase(w) { if (!await askFor(`Hapus ${w.name} selamanya?`, [el('p', '', 'Bangunan, peti, dan tas di dunia ini hilang. Cadangannya, kalau ada, tetap disimpan.')], 'Hapus selamanya', 'bad')) return; attempt(() => { disk('erase', w.id); log(w.name + ' dihapus selamanya'); }); drawWorlds(); }
async function revive(b, name) { if (!await askFor('Jadikan dunia?', [el('p', '', `Cadangan ${name} dibuka sebagai dunia baru di daftar. Dunia yang sekarang tidak berubah.`)], 'Jadikan dunia')) return; attempt(() => { const d = fix(disk('readBackup', b.file)); if (!d) throw new Error('cadangannya tidak terbaca'); d.name = d.name.slice(0, 16) + ' cadangan'; keepWorld(d); log('Dari cadangan: ' + d.name); }); drawWorlds(); }
function take() { attempt(() => { const r = disk('pick'); if (!r) return; const d = fix(r.world); if (!d) throw new Error(`${r.file} bukan dunia Solace, atau dibuat versi yang lebih baru.`); d.players = {}; keepWorld(d); log('Diambil dari file: ' + d.name); if (d.heir) tell('Dunia masuk ke daftar', 'Tas dari main sendiri ikut. Buka dunianya, lalu setelah kamu masuk tekan "Beri tas dunia ini" di sebelah namamu. Hewan, perahu, dan kereta belum ikut.'); }); drawWorlds(); }
$('make').onclick = () => void make(); $('take').onclick = take; $('folder').onclick = () => disk('folder');

/* ---------- settings ---------- */
function drawRules() {
  if (!W || $('rules').hidden) return; const r = W.rules, line = (t, s, c) => el('div', 'rule', el('div', '', t, s ? el('small', '', s) : null), c), group = (t, ...k) => el('section', 'group', el('h3', '', t), ...k), set = (k, v) => { S[k] = v; saveServer(); draw(); drawRules(); };
  const people = Object.entries(S.players).sort((a, b) => (b[1].seen ?? 0) - (a[1].seen ?? 0));
  redraw($('ruleset'), group(`Dunia ini: ${W.name}`,
    line('Cara main', 'Mengubah semua pemain di dunia ini. Satu orang saja bisa diatur di Beranda.', pick('Cara main', W.mode, MODES, v => { modeForAll(v); log('Cara main: ' + modeName(v)); })),
    line('Kesulitan', 'Tersimpan sekarang, baru terasa saat monster datang di versi 7.1.', pick('Kesulitan', W.difficulty, [['easy', 'Mudah'], ['normal', 'Normal'], ['hard', 'Sulit']], v => { W.difficulty = v; save(); })),
    line('Tas aman saat mati', 'Kalau mati, barang tercecer di tubuh selama 20 menit. Nyalakan supaya tas tetap dibawa.', flip('Tas aman saat mati', r.keep, v => rule('keep', v))),
    line('Panjang satu hari', 'Dalam menit sungguhan.', pick('Panjang satu hari', r.len, [[5, '5'], [9, '9'], [15, '15'], [20, '20'], [30, '30'], [60, '60']], v => rule('len', v))),
    line('Waktu berhenti', 'Jam di dunia tidak bergerak. Tanaman ikut berhenti tumbuh.', flip('Waktu berhenti', r.still, v => rule('still', v))),
    line('Cuaca berganti sendiri', 'Matikan supaya cuaca pilihanmu menetap.', flip('Cuaca berganti sendiri', r.sky, v => rule('sky', v))),
    line('Malam dilewati kalau', '', pick('Malam dilewati kalau', r.sleep, [['all', 'Semua tidur'], ['half', 'Setengahnya tidur'], ['one', 'Satu orang tidur']], v => rule('sleep', v)))),
  group('Server',
    line('Siapa yang boleh masuk', S.door === 'open' ? 'Siapa pun yang tahu kodenya langsung masuk. Ganti kodenya kalau tersebar.' : S.door === 'closed' ? 'Hanya orang yang sudah pernah kamu izinkan.' : 'Orang baru mengetuk dulu, kamu yang mengizinkan.', pick('Siapa yang boleh masuk', S.door, [['knock', 'Ketuk dulu'], ['open', 'Semua yang punya kode'], ['closed', 'Hanya yang dikenal']], v => set('door', v))),
    line('Pemain paling banyak', 'Makin banyak pemain, makin berat untuk internet laptop ini.', pick('Pemain paling banyak', S.max, [2, 3, 4, 6, 8].map(n => [n, String(n)]), v => set('max', v))),
    line('Cadangan otomatis', 'Lima yang terbaru disimpan untuk tiap dunia.', pick('Cadangan otomatis', S.auto, [[0, 'Mati'], [15, '15 menit'], [30, '30 menit'], [60, '1 jam']], v => set('auto', v))),
    line('Kode untuk masuk', 'Kode baru membuat semua orang harus minta izin lagi. Tas mereka kembali lewat nama yang sama.', btn('Ganti kode', () => void newDoor()))),
  group('Orang yang dikenal', ...(people.length ? people.map(([t, q]) => line(q.name, `${q.ban ? 'Diblokir' : q.out ? 'Harus minta izin lagi' : 'Boleh masuk'}${q.op ? ', admin' : ''}, terakhir ${ago(q.seen)}`, el('div', 'row', q.ban ? btn('Buka blokir', () => { q.ban = false; q.out = true; saveServer(); drawRules(); }) : el('div', 'row', btn(q.op ? 'Cabut admin' : 'Jadikan admin', () => { const p = [...inside.values()].find(k => k.token === t); if (p) say(`/${q.op ? 'deop' : 'op'} ${p.name}`); else { q.op = !q.op; saveServer(); } drawRules(); }), q.out ? null : btn('Cabut izin', () => { shut(t, q, 'kick'); }, 'quiet'), btn('Blokir', () => { shut(t, q, 'ban'); }, 'quiet'))))) : [el('p', 'dim', 'Belum ada. Orang muncul di sini setelah kamu izinkan.')])));
}
function shut(t, q, why) { if (why === 'ban') { q.ban = true; q.op = false; } else q.out = true; for (const p of [...inside.values()]) if (p.token === t) out(p, why); saveServer(); log(`${q.name} ${why === 'ban' ? 'diblokir' : 'harus minta izin lagi'}`); draw(); drawRules(); }
async function newDoor() {
  if (!await askFor('Ganti kode?', [el('p', '', `Kode ${S.code} berhenti berlaku dan semua pemain keluar. Mereka masuk lagi dengan kode baru, memakai nama yang sama supaya tasnya kembali.`)], 'Ganti kode')) return;
  for (const p of [...inside.values(), ...asking.values()]) no(p.c, 'kick'); inside.clear(); asking.clear(); locks.clear(); keeper = 0; count(); for (const r of Object.values(S.players)) if (!r.ban) r.out = true; S.code = newCode(); save(); log('Kode diganti'); draw(); drawRules(); setTimeout(open, 600);
}

/* ---------- console ---------- */
/** a line typed here: with a slash or without, everything is a command */
function say(t) { log(t[0] === '/' ? t : '/' + t, 'cmd'); const a = run(t); if (a) log(a); }
const typed = []; let back = 0; $('cmd').onkeydown = e => { if (e.key === 'Enter' && $('cmd').value.trim()) { const t = $('cmd').value.trim(); typed.push(t); back = typed.length; $('cmd').value = ''; say(t); } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && typed.length) { e.preventDefault(); back = Math.max(0, Math.min(typed.length, back + (e.key === 'ArrowUp' ? -1 : 1))); $('cmd').value = typed[back] ?? ''; } };
$('help').append(...HELP.map(([t, l]) => el('div', '', el('h3', '', t), ...l.map(([c, s]) => btn(el('span', '', el('code', '', c), el('small', '', s)), () => { $('cmd').value = c; $('cmd').focus(); }))))); $('helpbtn').onclick = () => { const q = ($('help').hidden = !$('help').hidden); $('helpbtn').ariaExpanded = String(!q); };
begin();
