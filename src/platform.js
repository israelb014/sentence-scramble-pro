// Where are we running? web (browser / installed PWA), android (Capacitor), desktop (Electron).
/* global __APP_VERSION__ */
export const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
export const SITE = 'https://israelb014.github.io/sentence-scramble-pro/';
export const REPO = 'israelb014/sentence-scramble-pro';
export const DOWNLOAD_PAGE = SITE + 'download/';
export const RELEASE_DL = `https://github.com/${REPO}/releases/latest/download/`;
export const FILES = {
  apk: 'SentenceScramblePro.apk',
  exe: 'SentenceScramblePro-Setup.exe',
  deb: 'SentenceScramblePro.deb',
};

export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export const desktop = () => window.sspDesktop || null;
export function platform() {
  if (isNative()) return 'android';
  if (desktop()) return desktop().platform === 'win32' ? 'windows' : 'linux';
  return 'web';
}
// Room invite links always open the web game (works everywhere, no install needed).
export const roomUrl = (code) => `${SITE}?room=${code}`;

export function cmpVersion(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

export function openExternal(url) {
  if (desktop()) return desktop().openExternal(url);
  if (isNative()) {
    return import('@capacitor/browser').then((m) => m.Browser.open({ url })).catch(() => window.open(url, '_blank'));
  }
  window.open(url, '_blank', 'noopener');
}
