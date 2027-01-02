// Solace as a laptop app: one window around game/index.html, which is the one-file build of solace-remake.
const { app, BrowserWindow, protocol, session } = require('electron');
const SERVER = process.argv.includes('--server'); if (SERVER) require('./server/main.js')(); // JALANKAN-SERVER.bat: only the server window, no game
const { readFile } = require('node:fs/promises');
const fs = require('node:fs'), path = require('node:path');

const HOME = 'solace://game/', GAME = path.join(__dirname, 'game', 'index.html');
// a fixed address of its own: saves stay with the app, wherever it is installed and after every update
protocol.registerSchemesAsPrivileged([{ scheme: 'solace', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } };

function open() {
  const full = readState().full !== false; // full screen unless the player left it last time
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 720, minHeight: 420, show: false, backgroundColor: '#0b1216', title: 'Solace', icon: path.join(__dirname, 'icon.png'),
    fullscreen: full, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  win.removeMenu(); // also takes away Ctrl+W and Ctrl+R, which would close or restart the game in the middle of a fight
  if (!full) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.alt && k.key === 'Enter'))) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) e.preventDefault(); });
  win.on('close', () => { try { fs.writeFileSync(stateFile(), JSON.stringify({ full: win.isFullScreen() })); } catch { /* only a preference */ } });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}

if (SERVER) { /* see server/main.js */ }
else if (!app.requestSingleInstanceLock()) app.quit(); // two windows would write over the same save
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('solace', async req => new URL(req.url).pathname === '/' ? new Response(await readFile(GAME), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('', { status: 404 }));
    const allowed = new Set(['clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'pointerLock']);
    session.defaultSession.setPermissionRequestHandler((_w, p, done) => done(allowed.has(p)));
    open();
  });
  app.on('window-all-closed', () => { session.defaultSession.flushStorageData(); app.quit(); });
}
