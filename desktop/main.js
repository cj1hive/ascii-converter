// Desktop app: opens the web app in its own window.
const { app, BrowserWindow, session, protocol, net, ipcMain } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const vcam = require('./vcam');

// Keep rendering at full speed even when the window is covered or in the background.
// Without this the stream would slow down when you switch to a game.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// The page is served from app:// so the camera and the JavaScript modules work
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const WEB_ROOT = path.join(__dirname, 'app');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 360,
    minHeight: 300,
    title: 'ASCII Camera',
    backgroundColor: '#11161f',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
    },
  });

  win.setMenuBarVisibility(false);

  // Keep the window title fixed so it is easy to find in Discord's window list
  win.on('page-title-updated', (event) => event.preventDefault());

  // F11 toggles full screen
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
    }
  });

  win.loadURL('app://ascii/index.html');
}

app.whenReady().then(() => {
  // Serve the files from the app folder
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(WEB_ROOT, decodeURIComponent(pathname)));
    if (!file.startsWith(WEB_ROOT)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // Virtual camera messages from the page (only accepted from our own pages)
  const fromApp = (event) => event.senderFrame && event.senderFrame.url.startsWith('app://');
  ipcMain.handle('vcam:start', (event, width, height) =>
    fromApp(event) ? vcam.start(width, height) : { ok: false, error: 'Not allowed.' });
  ipcMain.handle('vcam:stop', (event) => (fromApp(event) ? vcam.stop() : { ok: false }));
  ipcMain.on('vcam:frame', (event, data) => { if (fromApp(event)) vcam.sendFrame(data); });

  // Allow the camera, and nothing else
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => permission === 'media');

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => vcam.stop());
app.on('window-all-closed', () => app.quit());
