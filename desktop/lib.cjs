// Pure helpers (no Electron imports) so they can be unit-tested with plain node.
const SITE = 'https://israelb014.github.io/sentence-scramble-pro/';
const RELEASE_DL = 'https://github.com/israelb014/sentence-scramble-pro/releases/latest/download/';
const NTFY_URL = 'https://ntfy.sh/sspro-crash-39d60c53c3357086';
const APP_ORIGIN = 'app://ssp';

function cmpVersion(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}

// Links that may leave the app and open in the system browser / mail client.
function isExternalAllowed(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol === 'mailto:') return true;
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  return /(^|\.)(wa\.me|whatsapp\.com|t\.me|telegram\.me|github\.com|github\.io|ib-fix\.com)$/.test(u.hostname);
}

const isAppUrl = (url) => typeof url === 'string' && (url === APP_ORIGIN || url.startsWith(APP_ORIGIN + '/'));

// Max `max` events per `windowMs`; `list` is an array of timestamps (mutated, returned for persisting).
function rateAllow(list, now, max = 5, windowMs = 3600e3) {
  const keep = (list || []).filter((t) => now - t < windowMs);
  if (keep.length >= max) return { ok: false, list: keep };
  keep.push(now);
  return { ok: true, list: keep };
}

module.exports = { SITE, RELEASE_DL, NTFY_URL, APP_ORIGIN, cmpVersion, isExternalAllowed, isAppUrl, rateAllow };
