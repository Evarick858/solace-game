// The server for playing together: a small window of its own, next to (not inside) the game.
// Started by JALANKAN-SERVER.bat, which says where everything goes:
//   server.json           the code, the settings and who may come in
//   dunia/<id>.json       one file for every world (.bak = the save before)
//   sampah/<id>.json      deleted worlds, until they are emptied out by hand
//   cadangan/<id>--<why>-<when>.json   backups
const { app, BrowserWindow, ipcMain, powerSaveBlocker, clipboard, session, dialog, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path');

module.exports = function serve() {
  app.setPath('userData', path.join(app.getPath('appData'), 'solace-server')); // the game may run beside it
  const dir = process.env.SOLACE_SERVER_DIR || path.join(app.getPath('userData'), 'dunia'), at = (...p) => path.join(dir, ...p), SERVER = at('server.json');
  let win = null, guests = 0, sure = false;
  if (!app.requestSingleInstanceLock()) { app.quit(); return; } // two servers would write over the same world
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const good = id => { if (typeof id !== 'string' || !/^[a-z0-9]{1,40}$/.test(id)) throw new Error('id dunia salah'); return id; };
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  /** whole or not at all: a power cut leaves the old file */
  const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.new', text, { flush: true }); if (read(f)) fs.copyFileSync(f, f + '.bak'); fs.renameSync(f + '.new', f); };
  /** a file that cannot be read is put aside, never thrown away; the save before it takes its place */
  const load = f => { const d = read(f); if (d || !fs.existsSync(f)) return d ?? read(f + '.bak'); fs.mkdirSync(at('cadangan'), { recursive: true }); fs.copyFileSync(f, at('cadangan', `rusak-${path.basename(f, '.json')}-${stamp()}.json`)); return read(f + '.bak'); };
  /** what the list shows, without keeping whole worlds in mind */
  const seen = new Map();
  const list = folder => {
    let l = []; try { l = fs.readdirSync(at(folder)); } catch { return []; }
    return l.filter(n => /^[a-z0-9]{1,40}\.json$/.test(n)).map(n => {
      const f = at(folder, n), s = fs.statSync(f), key = f + s.mtimeMs + s.size; if (!seen.has(key)) { const w = read(f) ?? read(f + '.bak'); seen.set(key, { id: n.slice(0, -5), broken: !w, name: w?.name ?? n, mode: w?.mode, day: w?.day, time: w?.time, weather: w?.weather, seed: w?.seed, flat: !!w?.flat, lit: (w?.doc ?? []).filter(e => e[0].startsWith('L:')).length, changes: (w?.edits?.length ?? 0) + (w?.props?.length ?? 0), people: Object.keys(w?.players ?? {}).length }); }
      return { ...seen.get(key), size: s.size, saved: s.mtimeMs };
    }).sort((a, b) => b.saved - a.saved);
  };
  const move = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); if (fs.existsSync(to)) throw new Error('sudah ada dunia dengan id itu'); fs.renameSync(from, to); if (fs.existsSync(from + '.bak')) fs.renameSync(from + '.bak', to + '.bak'); };
  const NAME = /^([a-z0-9]{1,40})--([\w.]{1,20})-(\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d)\.json$/;
  const backups = () => { let l = []; try { l = fs.readdirSync(at('cadangan')); } catch { return []; } return l.map(n => NAME.exec(n)).filter(Boolean).map(m => ({ file: m[0], id: m[1], why: m[2], when: Date.parse(m[3].replace(/^(.{10})-(..)-(..)-(..)$/, '$1T$2:$3:$4Z')), size: fs.statSync(at('cadangan', m[0])).size })).sort((a, b) => b.when - a.when); };

  const can = {
    server: () => load(SERVER), saveServer: t => write(SERVER, t),
    /** the one world of 6.15 and 7.0 */ legacy: () => load(at('dunia.json')),
    legacyDone: () => { fs.mkdirSync(at('cadangan'), { recursive: true }); for (const x of ['', '.bak']) if (fs.existsSync(at('dunia.json' + x))) fs.renameSync(at('dunia.json' + x), at('cadangan', `dunia-lama-${stamp()}.json${x}`)); },
    worlds: () => list('dunia'), trash: () => list('sampah'), backups,
    read: id => load(at('dunia', good(id) + '.json')), write: (id, t) => write(at('dunia', good(id) + '.json'), t),
    drop: id => move(at('dunia', good(id) + '.json'), at('sampah', id + '.json')), back: id => move(at('sampah', good(id) + '.json'), at('dunia', id + '.json')),
    erase: id => { for (const x of ['.json', '.json.bak']) fs.rmSync(at('sampah', good(id) + x), { force: true }); },
    backup: (id, text, why) => { const n = `${good(id)}--${String(why).replace(/[^\w.]/g, '').slice(0, 20)}-${stamp()}.json`; fs.mkdirSync(at('cadangan'), { recursive: true }); fs.writeFileSync(at('cadangan', n), text, { flag: 'wx' }); if (why === 'otomatis') for (const q of backups().filter(b => b.id === id && b.why === 'otomatis').slice(5)) fs.rmSync(at('cadangan', q.file)); return n; },
    readBackup: f => { if (!NAME.test(f)) throw new Error('nama cadangan salah'); return read(at('cadangan', f)); },
    pick: () => { const f = dialog.showOpenDialogSync(win, { title: 'Pilih file dunia Solace', filters: [{ name: 'Dunia Solace', extensions: ['json'] }], properties: ['openFile'] })?.[0]; if (!f) return null; if (fs.statSync(f).size > 2e8) throw new Error('filenya terlalu besar'); return { file: path.basename(f), world: read(f) }; },
    copy: t => clipboard.writeText(String(t)), where: () => dir, folder: () => { fs.mkdirSync(dir, { recursive: true }); void shell.openPath(dir); }, guests: n => { guests = Number(n) || 0; },
  };
  ipcMain.on('do', (e, what, ...a) => { try { if (!Object.hasOwn(can, what)) throw new Error('?'); e.returnValue = { ok: can[what](...a) ?? null }; } catch (x) { e.returnValue = { bad: String(x.message || x) }; } });

  app.whenReady().then(() => {
    powerSaveBlocker.start('prevent-app-suspension'); // the screen may go dark, the laptop stays awake
    session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false));
    win = new BrowserWindow({ width: 1120, height: 780, minWidth: 420, minHeight: 480, backgroundColor: '#131218', title: 'Solace Server', icon: path.join(__dirname, '..', 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
    win.removeMenu(); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('close', e => { if (!guests || sure) return; e.preventDefault(); void dialog.showMessageBox(win, { type: 'question', title: 'Solace Server', message: 'Matikan server?', detail: `${guests} pemain masih di dalam dan akan keluar. Dunia dan tas mereka tersimpan.`, buttons: ['Batal', 'Matikan server'], defaultId: 0, cancelId: 0, noLink: true }).then(r => { if (r.response === 1) { sure = true; win?.close(); } }); });
    win.on('closed', () => { win = null; }); win.loadFile(path.join(__dirname, 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
};
