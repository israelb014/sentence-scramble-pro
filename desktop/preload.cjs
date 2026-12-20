// Bridge exposed to the web app as window.sspDesktop (see src/platform.js, src/update.js, src/crash.js).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sspDesktop', {
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('ssp:open-external', String(url)),
  reportCrash: ({ title, body } = {}) => ipcRenderer.invoke('ssp:report-crash', { title: String(title || ''), body: String(body || '') }),
  saveFile: (defaultName, text) => ipcRenderer.invoke('ssp:save-file', String(defaultName || 'file.txt'), String(text ?? '')),
  checkForUpdates: () => ipcRenderer.invoke('ssp:check-updates'),
  onUpdate: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('ssp:update', (_e, u) => cb(u));
    // an update found before the page subscribed is replayed once
    ipcRenderer.invoke('ssp:update-state').then((u) => { if (u) cb(u); });
  },
  installUpdate: () => ipcRenderer.invoke('ssp:install-update'),
});
