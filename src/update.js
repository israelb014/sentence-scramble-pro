// Version updates on every platform.
//  web/PWA: service worker with a new version per build -> "update ready" banner -> reload.
//  android: compares version.json on the site with the app version -> banner -> download the new APK.
//  windows: electron-updater downloads in the background -> banner -> restart to install.
//  linux (.deb): main process compares version.json -> banner -> download the new .deb.
import { useEffect, useState } from 'preact/hooks';
import { VERSION, SITE, RELEASE_DL, FILES, isNative, desktop, cmpVersion, openExternal } from './platform.js';

let state = { kind: null, version: null };
const subs = new Set();
const set = (s) => { state = s; subs.forEach((f) => f(s)); };
export function useUpdate() {
  const [s, setS] = useState(state);
  useEffect(() => { subs.add(setS); return () => subs.delete(setS); }, []);
  return s;
}

let swReg = null;
export async function checkNow() {
  if (desktop()) return desktop().checkForUpdates();
  if (isNative()) return checkVersionJson();
  if (swReg) { await swReg.update(); return state.kind ? true : await checkVersionJson(true); }
  return checkVersionJson(true);
}

async function checkVersionJson(webOnly) {
  try {
    const r = await fetch(`${SITE}version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { version } = await r.json();
    if (cmpVersion(version, VERSION) > 0) {
      set(webOnly ? { kind: 'reload', version } : { kind: 'download', version, url: RELEASE_DL + FILES.apk });
      return true;
    }
  } catch { /* offline */ }
  return false;
}

export function applyUpdate() {
  if (state.kind === 'reload') {
    if (swReg?.waiting) swReg.waiting.postMessage('skip-waiting');
    else location.reload();
  } else if (state.kind === 'restart') desktop()?.installUpdate();
  else if (state.kind === 'download') openExternal(state.url);
}
export function dismissUpdate() { set({ kind: null, version: null, dismissed: true }); }

export function initUpdates() {
  if (desktop()) {
    desktop().onUpdate((u) => {
      if (u.state === 'downloaded') set({ kind: 'restart', version: u.version });
      else if (u.state === 'available' && u.url) set({ kind: 'download', version: u.version, url: u.url });
    });
    return;
  }
  if (isNative()) {
    checkVersionJson();
    setInterval(checkVersionJson, 6 * 3600e3);
    return;
  }
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost' && !/[?&]sw/.test(location.search)) return;
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((reg) => {
    swReg = reg;
    const watch = (w) => w && w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) set({ kind: 'reload', version: null });
    });
    if (reg.waiting && navigator.serviceWorker.controller) set({ kind: 'reload', version: null });
    reg.addEventListener('updatefound', () => watch(reg.installing));
    setInterval(() => reg.update().catch(() => {}), 30 * 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !state.kind) return; reloaded = true; location.reload();
  });
}

// PWA install prompt (Chrome)
let deferred = null;
const installSubs = new Set();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; installSubs.forEach((f) => f(true)); });
addEventListener('appinstalled', () => { deferred = null; installSubs.forEach((f) => f(false)); });
export function useInstallable() {
  const [ok, setOk] = useState(!!deferred);
  useEffect(() => { installSubs.add(setOk); return () => installSubs.delete(setOk); }, []);
  return ok;
}
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const r = await deferred.userChoice.catch(() => null);
  deferred = null; installSubs.forEach((f) => f(false));
  return r?.outcome === 'accepted';
}
