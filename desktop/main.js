'use strict';
// Minimal desktop shell: serves the unmodified ../index.html from a
// privileged custom scheme so it gets a real secure origin (AudioWorklet
// key lock, IndexedDB, localStorage) instead of file://. No preload, no
// Node in the renderer, no navigation away from the app, no new windows.
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, net, protocol, session } = require('electron');

const SCHEME = 'acro';
const HOST = 'app';
const ENTRY = `${SCHEME}://${HOST}/index.html`;
const INDEX = app.isPackaged
  ? path.join(process.resourcesPath, 'web', 'index.html')
  : path.join(__dirname, '..', 'index.html');

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true } },
]);

const isAppUrl = url => {
  try {
    const u = new URL(url);
    return u.protocol === `${SCHEME}:` && u.host === HOST;
  } catch {
    return false;
  }
};

const isAppFrame = (contents, details, requestingOrigin) => {
  const sources = [
    details && details.requestingUrl,
    details && details.securityOrigin,
    requestingOrigin,
    contents && contents.getURL(),
  ].filter(Boolean);
  return sources.length > 0 && sources.every(isAppUrl);
};

const mediaOnlyPermission = (contents, permission, details, requestingOrigin) =>
  permission === 'media' && isAppFrame(contents, details, requestingOrigin);

app.on('web-contents-created', (_e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-attach-webview', e => e.preventDefault());
  const guard = (e, url) => { if (!isAppUrl(url)) e.preventDefault(); };
  contents.on('will-navigate', guard);
  contents.on('will-redirect', guard);
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    title: 'Acro DJ Mixer',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.removeMenu();
  win.loadURL(ENTRY);
  return win;
}

app.whenReady().then(() => {
  protocol.handle(SCHEME, req => {
    const { host, pathname } = new URL(req.url);
    if (host !== HOST || (pathname !== '/' && pathname !== '/index.html')) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(INDEX).toString());
  });

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(mediaOnlyPermission(contents, permission, details));
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission, requestingOrigin, details) =>
    mediaOnlyPermission(contents, permission, details, requestingOrigin));

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
