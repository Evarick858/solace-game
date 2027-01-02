// The server for playing together: a small window of its own, next to (not inside) the game.
// It keeps the world in one file. Started by JALANKAN-SERVER.bat, which says where that file goes.
const { app, BrowserWindow, ipcMain, powerSaveBlocker, clipboard, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');

module.exports = function serve() {
  app.setPath('userData', path.join(app.getPath('appData'), 'solace-server')); // the game may run beside it
  const dir = process.env.SOLACE_SERVER_DIR || path.join(app.getPath('userData'), 'dunia'), file = path.join(dir, 'dunia.json');
  let win = null;
  if (!app.requestSingleInstanceLock()) { app.quit(); return; } // two servers would write over the same world
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  ipcMain.on('load', e => {
    let d = read(file); if (!d && fs.existsSync(file)) { fs.copyFileSync(file, path.join(dir, `dunia-rusak-${Date.now()}.json`)); } // never throw a broken file away
    e.returnValue = d ?? read(file + '.bak');
  });
  ipcMain.on('save', (e, text) => {
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file + '.new', text); if (read(file)) fs.copyFileSync(file, file + '.bak'); fs.renameSync(file + '.new', file); e.returnValue = ''; } catch (x) { e.returnValue = String(x.message || x); }
  });
  ipcMain.on('copy', (_e, t) => clipboard.writeText(String(t)));
  ipcMain.on('where', e => { e.returnValue = dir; });
  app.whenReady().then(() => {
    powerSaveBlocker.start('prevent-app-suspension'); // the screen may go dark, the laptop stays awake
    session.defaultSession.setPermissionRequestHandler((_w, _p, done) => done(false));
    win = new BrowserWindow({ width: 560, height: 760, minWidth: 400, minHeight: 480, backgroundColor: '#17151d', title: 'Solace Server', icon: path.join(__dirname, '..', 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
    win.removeMenu(); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('closed', () => { win = null; }); win.loadFile(path.join(__dirname, 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
};
