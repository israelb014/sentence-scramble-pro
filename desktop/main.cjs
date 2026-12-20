// Sentence Scramble Pro – Electron shell. Serves the bundled web build (resources/web) over app://ssp/ (offline).
const { app, BrowserWindow, protocol, net, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { SITE, RELEASE_DL, NTFY_URL, APP_ORIGIN, cmpVersion, isExternalAllowed, isAppUrl, rateAllow } = require('./lib.cjs');

const SMOKE = process.argv.includes('--smoke');
const BG = '#0a1230';
const WEB_DIR = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.resolve(__dirname, '..', 'dist');
const ICON = app.isPackaged ? path.join(process.resourcesPath, 'icon.png') : path.resolve(__dirname, '..', 'build', 'icon.png');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

if (!SMOKE && !app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let lastUpdate = null;

function sendUpdate(u) {
  lastUpdate = u;
  if (win && !win.isDestroyed()) win.webContents.send('ssp:update', u);
}

function serveApp() {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    let rel = decodeURIComponent(pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(WEB_DIR, '.' + rel);
    const r = path.relative(WEB_DIR, file);
    if (!r || r.startsWith('..') || path.isAbsolute(r)) return new Response('bad path', { status: 400 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

function openOutside(url) {
  if (isExternalAllowed(url)) shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 430,
    height: 900,
    minWidth: 360,
    minHeight: 640,
    resizable: true,
    backgroundColor: BG,
    autoHideMenuBar: true,
    icon: ICON,
    show: !SMOKE,
    title: 'Sentence Scramble Pro',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.removeMenu();
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => {
    if (isAppUrl(url)) return;
    e.preventDefault();
    openOutside(url);
  });
  wc.on('will-redirect', (e, url) => { if (!isAppUrl(url)) e.preventDefault(); });
  win.loadURL(APP_ORIGIN + '/index.html');
  win.on('closed', () => { win = null; });
  return win;
}

// ---- crash reports: POST to ntfy from the main process (browsers are refused by ntfy), max 5/hour
const rateFile = () => path.join(app.getPath('userData'), 'crash-rate.json');
async function reportCrash({ title, body }) {
  let list = [];
  try { list = JSON.parse(fs.readFileSync(rateFile(), 'utf8')); } catch { /* first run */ }
  const r = rateAllow(list, Date.now());
  try { fs.writeFileSync(rateFile(), JSON.stringify(r.list)); } catch { /* ignore */ }
  if (!r.ok) return false;
  const res = await net.fetch(NTFY_URL, {
    method: 'POST',
    headers: { Title: String(title).replace(/[^\x20-\x7e]/g, '?').slice(0, 200), Tags: 'warning', 'Content-Type': 'text/plain' },
    body: String(body).slice(0, 4000),
  });
  if (res.status >= 300) throw new Error('ntfy ' + res.status);
  return true;
}

// ---- updates: Windows = electron-updater (GitHub releases, latest.yml); Linux .deb = version.json -> download link
let updater = null;
function setupUpdater() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  ({ autoUpdater: updater } = require('electron-updater'));
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.on('update-available', (info) => sendUpdate({ state: 'available', version: info.version }));
  updater.on('update-downloaded', (info) => sendUpdate({ state: 'downloaded', version: info.version }));
  updater.on('error', (err) => console.warn('updater:', err && err.message));
}

async function checkForUpdates() {
  try {
    if (updater) {
      const r = await updater.checkForUpdates();
      return !!(r && r.isUpdateAvailable);
    }
    if (process.platform === 'win32') return false; // dev run on Windows
    const res = await net.fetch(`${SITE}version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { version } = await res.json();
    if (cmpVersion(version, app.getVersion()) > 0) {
      sendUpdate({ state: 'available', version, url: RELEASE_DL + 'SentenceScramblePro.deb' });
      return true;
    }
  } catch (e) { console.warn('update check failed:', e && e.message); }
  return false;
}

ipcMain.handle('ssp:open-external', (_e, url) => { openOutside(url); return isExternalAllowed(url); });
ipcMain.handle('ssp:report-crash', (_e, r) => reportCrash(r));
ipcMain.handle('ssp:save-file', async (_e, defaultName, text) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(app.getPath('documents'), path.basename(defaultName)),
  });
  if (canceled || !filePath) return false;
  try { await fs.promises.writeFile(filePath, text, 'utf8'); return true; } catch { return false; }
});
ipcMain.handle('ssp:check-updates', () => checkForUpdates());
ipcMain.handle('ssp:update-state', () => lastUpdate);
ipcMain.handle('ssp:install-update', () => { if (updater && lastUpdate?.state === 'downloaded') updater.quitAndInstall(); });

// --smoke: load the bundled app hidden, check the bridge + that the app rendered, print JSON, exit.
async function smoke(w) {
  const done = (ok, info) => { console.log('SMOKE ' + (ok ? 'OK ' : 'FAIL ') + JSON.stringify(info)); app.exit(ok ? 0 : 1); };
  const timer = setTimeout(() => done(false, { error: 'timeout' }), 30000);
  w.webContents.on('did-fail-load', (_e, code, desc, url) => { clearTimeout(timer); done(false, { code, desc, url }); });
  w.webContents.once('did-finish-load', async () => {
    await new Promise((r) => setTimeout(r, 2500));
    const info = await w.webContents.executeJavaScript(`({
      url: location.href,
      bridge: typeof window.sspDesktop,
      keys: window.sspDesktop ? Object.keys(window.sspDesktop).sort() : [],
      platform: window.sspDesktop && window.sspDesktop.platform,
      rendered: document.body.innerText.trim().length,
      title: document.title,
    })`);
    info.version = app.getVersion();
    if (process.env.SSP_SMOKE_SHOT) fs.writeFileSync(process.env.SSP_SMOKE_SHOT, (await w.webContents.capturePage()).toPNG());
    clearTimeout(timer);
    const need = ['checkForUpdates', 'installUpdate', 'onUpdate', 'openExternal', 'platform', 'reportCrash', 'saveFile'];
    done(info.bridge === 'object' && need.every((k) => info.keys.includes(k)) && info.rendered > 0, info);
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  serveApp();
  const w = createWindow();
  if (SMOKE) return smoke(w);
  setupUpdater();
  w.webContents.once('did-finish-load', () => {
    checkForUpdates();
    setInterval(checkForUpdates, 6 * 3600e3);
  });
});
