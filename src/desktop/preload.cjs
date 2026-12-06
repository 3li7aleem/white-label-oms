const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('omsDesktop', {
  setCloudSession: token => ipcRenderer.invoke('oms:cloud-session', token),
  call: (method, ...args) => ipcRenderer.invoke('oms:call', method, args),
  preferences: () => ipcRenderer.sendSync('oms:preferences'),
  setPreference: (key, value) => {
    const result = ipcRenderer.sendSync('oms:preference', key, value);
    if (result?.error) throw new Error(result.error);
  },
  onChanged: callback => {
    const listener = (_event, collection) => callback(collection);
    ipcRenderer.on('oms:changed', listener);
    return () => ipcRenderer.removeListener('oms:changed', listener);
  },
  checkForUpdates: () => ipcRenderer.invoke('oms:update-check'),
  downloadUpdate: () => ipcRenderer.invoke('oms:update-download'),
  installUpdate: () => ipcRenderer.invoke('oms:update-install'),
  onUpdateStatus: callback => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('oms:update-status', listener);
    return () => ipcRenderer.removeListener('oms:update-status', listener);
  }
});
