const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('disk', { load: () => ipcRenderer.sendSync('load'), save: t => ipcRenderer.sendSync('save', t), copy: t => ipcRenderer.send('copy', t), where: () => ipcRenderer.sendSync('where') });
