// Device-local state: settings, profile, progress, stats. One localStorage key, versioned.
// Small observable store; components subscribe through useStore().
import { useEffect, useState } from 'preact/hooks';

// ?profile=<name> keeps a separate local profile (used by automated multi-player tests in one browser)
const NS = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('profile') : null;
const KEY = NS ? `ssp:v1:${NS.replace(/[^a-z0-9]/gi, '').slice(0, 12)}` : 'ssp:v1';

const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));

const emptyLang = () => ({ games: 0, sentences: 0, score: 0 });
export function defaults() {
  return {
    v: 1,
    onboarded: false,
    settings: { uiLang: 'en', sentLang: 'en', translation: true, sfx: true, music: false, vibration: true, theme: 'dark', size: 'm' },
    profile: { id: uuid(), name: '', avatar: Math.floor(Math.random() * 16), xp: 0, achievements: {} },
    campaign: { en: {}, he: {} }, // level -> best stars
    daily: { lastDay: null, streak: 0, best: 0, results: {} }, // results['YYYY-MM-DD:en'] = {score,time,mistakes}
    stats: {
      games: 0, sentences: 0, checks: 0, wrongChecks: 0, hints: 0, totalScore: 0, bestCombo: 0,
      fastest: { easy: null, medium: null, hard: null },
      bestTA: 0, bestTAScore: 0, bestSurvival: 0, practiceSolved: 0, perfectGames: 0,
      mpGames: 0, mpWins: 0, dailyCount: 0,
      perLang: { en: emptyLang(), he: emptyLang() },
    },
  };
}

function merge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(over)) {
    out[k] = base && typeof base[k] === 'object' && base[k] !== null && !Array.isArray(base[k]) ? merge(base[k], over[k]) : over[k];
  }
  return out;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return merge(defaults(), JSON.parse(raw));
  } catch { /* corrupted storage: start fresh */ }
  return defaults();
}

let state = load();
const subs = new Set();
export const getState = () => state;
export function setState(fn) {
  state = typeof fn === 'function' ? fn(structuredClone(state)) || state : merge(state, fn);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  subs.forEach((f) => f(state));
}
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }
export function useStore() {
  const [s, set] = useState(state);
  useEffect(() => subscribe(set), []);
  return s;
}

export function setSetting(k, v) { setState((s) => { s.settings[k] = v; return s; }); }

// ---- export / import ----
export function exportBlob() {
  const data = { app: 'sentence-scramble-pro', exportedAt: new Date().toISOString(), state };
  return new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
}
export function importText(text) {
  const data = JSON.parse(text);
  if (!data || data.app !== 'sentence-scramble-pro' || !data.state || data.state.v !== 1) throw new Error('bad file');
  const next = merge(defaults(), data.state);
  setState(() => next);
}
export function resetProgress() {
  const keep = { settings: state.settings, profile: { ...defaults().profile, id: state.profile.id, name: state.profile.name, avatar: state.profile.avatar }, onboarded: true };
  setState(() => merge(defaults(), keep));
}

// ---- derived values ----
export function campaignStars(s, lang) {
  return Object.values(s.campaign[lang] || {}).reduce((a, b) => a + b, 0);
}
export function campaignNext(s, lang) {
  // highest unlocked level = 1 + number of consecutive passed levels from 1
  let n = 1;
  while (s.campaign[lang]?.[n]) n++;
  return Math.min(n, 100);
}
export function campaignMax(s) {
  const done = (l) => Object.keys(s.campaign[l] || {}).map(Number);
  return Math.max(0, ...done('en'), ...done('he'));
}
