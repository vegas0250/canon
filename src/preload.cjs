// The only bridge between the page and the main process.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('canon', {
  state: () => ipcRenderer.invoke('canon:state'),
  pick: () => ipcRenderer.invoke('canon:pick'),
  openDir: (dir) => ipcRenderer.invoke('canon:openDir', dir),
  openFile: (id) => ipcRenderer.invoke('canon:openFile', id),
  call: (op, args) => ipcRenderer.invoke('canon:call', op, args),
});
