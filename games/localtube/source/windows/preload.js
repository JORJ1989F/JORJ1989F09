// The one small bridge between the page and the PC. Produced by Jack Orville Rose Jr
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  pick: (what) => ipcRenderer.invoke('pick', what),
  scan: (paths) => ipcRenderer.invoke('scan', paths),
  pathFor: (file) => webUtils.getPathForFile(file),
  loadLibrary: () => ipcRenderer.invoke('library'),
  saveLibrary: (list) => ipcRenderer.invoke('save-library', list),
  openOutside: (file, seconds) => ipcRenderer.invoke('outside', file, seconds)
});
