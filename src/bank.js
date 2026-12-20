// Sentence banks: data/<lang>-<level>.json, loaded on demand (each file is its own cached chunk).
import { LEVELS, tokens, rng } from './engine.js';

const loaders = import.meta.glob('../data/*.json', { import: 'default' });
const cache = {};

export async function loadBank(lang, level) {
  const k = `${lang}-${level}`;
  if (!cache[k]) cache[k] = await loaders[`../data/${k}.json`]();
  return cache[k];
}
export async function loadAll(lang) {
  await Promise.all(LEVELS.map((l) => loadBank(lang, l)));
}
export function bankSync(lang, level) { return cache[`${lang}-${level}`]; }

// Resolve [{level,index}] to sentence objects tagged with level/lang/index.
export async function resolve(lang, refs) {
  await loadAll(lang);
  return refs.map(({ level, index }) => {
    const b = cache[`${lang}-${level}`];
    return { ...b[index % b.length], level, lang, index: index % b.length };
  });
}

// Endless random picker that avoids repeating sentences until the bank is exhausted.
export function picker(lang, seed = Math.random() * 1e9) {
  const r = rng(Math.floor(seed));
  const used = { easy: new Set(), medium: new Set(), hard: new Set() };
  return async (level) => {
    const lv = level === 'mixed' ? LEVELS[Math.floor(r() * 3)] : level;
    const b = await loadBank(lang, lv);
    if (used[lv].size >= b.length) used[lv].clear();
    let i;
    do { i = Math.floor(r() * b.length); } while (used[lv].has(i));
    used[lv].add(i);
    return { ...b[i], level: lv, lang, index: i };
  };
}

export const wordCount = (item) => tokens(item.t).length;
