const { contextBridge, ipcRenderer } = require('electron');
/** disk('read', id): what main.js can do; an error is thrown here, with its reason */
contextBridge.exposeInMainWorld('disk', (what, ...a) => { const r = ipcRenderer.sendSync('do', what, ...a); if (r.bad) throw new Error(r.bad); return r.ok; });
