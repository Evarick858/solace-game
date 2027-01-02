const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('disk', (what, ...a) => { const r = ipcRenderer.sendSync('do', what, ...a); if (r.bad) throw new Error(r.bad); return r.ok; });
