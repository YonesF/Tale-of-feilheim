'use strict';
/**
 * The bridge between the game's page and its window (T-130, D-110): `window.feilheim`, whose shape is DesktopBridge in
 * src/scripts/desktop.ts. It runs before the page, in a sandbox of its own, and gives the page these calls and no others.
 */
const { contextBridge, ipcRenderer } = require('electron');

// Without them the game would find no journey and begin a new one, so the window closes on this error instead (main.cjs).
const saved = ipcRenderer.sendSync('saves:all');
if (!saved) throw new Error('The save files did not arrive.');

let fullscreen = ipcRenderer.sendSync('window:is-fullscreen') === true;
const heard = [];
ipcRenderer.on('window:fullscreen', (_event, on) => {
  fullscreen = on === true;
  for (const changed of heard) changed();
});

contextBridge.exposeInMainWorld('feilheim', {
  saved,
  write: (key, text) => ipcRenderer.sendSync('saves:write', key, text) === true,
  remove: (key) => void ipcRenderer.sendSync('saves:remove', key),
  isFullscreen: () => fullscreen,
  setFullscreen: (on) => ipcRenderer.send('window:set-fullscreen', on === true),
  onFullscreen: (changed) => void heard.push(changed),
  online: true,
  setShared: (on) => ipcRenderer.send('window:shared', on === true),
  quit: () => ipcRenderer.send('app:quit'),
});
