// Crash reporting to ntfy. ntfy.sh refuses posts made by browsers, so:
//  desktop -> Electron main process posts to ntfy; android -> native HTTP (CapacitorHttp) posts to ntfy;
//  web -> row in ssp_crash_reports, a database trigger forwards it to ntfy.
// No names, no room codes, no personal data. Max 5 reports per hour per device; queued while offline.
import { VERSION, platform, isNative, desktop } from './platform.js';

export const NTFY_TOPIC = 'sspro-crash-39d60c53c3357086';
const QKEY = 'ssp:crashq', RKEY = 'ssp:crashrate';
const disabled = () => /[?&]nocrash/.test(location.search) || navigator.webdriver;

function rateOk() {
  const now = Date.now();
  const list = JSON.parse(localStorage.getItem(RKEY) || '[]').filter((t) => now - t < 3600e3);
  if (list.length >= 5) return false;
  list.push(now); localStorage.setItem(RKEY, JSON.stringify(list));
  return true;
}

async function send(r) {
  const title = `Sentence Scramble Pro crash (${r.platform} ${r.version})`;
  const body = `${r.message}\n${r.detail}`.slice(0, 3500);
  if (desktop()) return desktop().reportCrash({ title, body });
  if (isNative()) {
    const { CapacitorHttp } = await import('@capacitor/core');
    const res = await CapacitorHttp.post({ url: `https://ntfy.sh/${NTFY_TOPIC}`, headers: { Title: title, Tags: 'warning', 'Content-Type': 'text/plain' }, data: body });
    if (res.status >= 300) throw new Error('ntfy ' + res.status);
    return;
  }
  const { insertCrash } = await import('./net/supabase.js');
  await insertCrash(r);
}

async function flush() {
  if (!navigator.onLine) return;
  const q = JSON.parse(localStorage.getItem(QKEY) || '[]');
  const left = [];
  for (const r of q) { try { await send(r); } catch { left.push(r); } }
  localStorage.setItem(QKEY, JSON.stringify(left.slice(-10)));
}

export function report(err, where = '') {
  if (disabled()) return;
  try {
    if (!rateOk()) return;
    const e = err instanceof Error ? err : new Error(String(err?.message || err));
    const r = {
      platform: platform(), version: VERSION,
      message: `${where ? where + ': ' : ''}${e.message}`.slice(0, 1000),
      detail: `${(e.stack || '').split('\n').slice(0, 12).join('\n')}\nUA: ${navigator.userAgent}\nscreen: ${location.hash || location.pathname}`.slice(0, 3000),
    };
    const q = JSON.parse(localStorage.getItem(QKEY) || '[]'); q.push(r);
    localStorage.setItem(QKEY, JSON.stringify(q.slice(-10)));
    flush();
  } catch { /* never throw from the reporter */ }
}

export function installCrashReporting() {
  addEventListener('error', (e) => {
    if (!e.error && /^Script error\.?$/.test(e.message || '')) return;
    report(e.error || e.message, 'error');
  });
  addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    if (r && /fetch|network|Load failed|WebSocket/i.test(String(r.message || r))) return; // network noise
    report(r, 'promise');
  });
  addEventListener('online', flush);
  setTimeout(flush, 5000);
}
