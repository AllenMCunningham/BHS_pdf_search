const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  selectPDF: () => ipcRenderer.invoke('select-pdf'),
  // Add more API methods as needed
});
