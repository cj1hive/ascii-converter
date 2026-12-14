// Gives the page a small, safe set of functions for the virtual camera
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  virtualCamera: {
    start: (width, height) => ipcRenderer.invoke('vcam:start', width, height),
    stop: () => ipcRenderer.invoke('vcam:stop'),
    sendFrame: (frame) => ipcRenderer.send('vcam:frame', frame),
  },
});
