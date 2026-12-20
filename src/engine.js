// Pure game logic: no DOM, no storage. Shared by every mode and by the tests.

export const LEVELS = ['easy', 'medium', 'hard'];
export const BASE_POINTS = { easy: 100, medium: 200, hard: 350 };
export const WRONG_PENALTY = 40;
export const HINT_COST = 60;
export const MAX_COMBO_STEPS = 8; // multiplier caps at x3

export const tokens = (s) => s.trim().split(/\s+/);

// Small, fast, seedable PRNG (mulberry32) + string hash.
export function hashString(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
export function rng(seed) {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffleInPlace(arr, rand = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Every accepted order as an array of words.
export function acceptedOrders(item) {
  return [item.t, ...(item.alt || [])].map(tokens);
}

// Tiles carry a stable id so duplicates ("the" twice) stay distinct objects in the UI.
// The scramble never equals an accepted order (for sentences with at least 2 different words).
export function makeTiles(item, rand = Math.random) {
  const words = tokens(item.t);
  const tiles = words.map((w, i) => ({ id: i, w }));
  const orders = acceptedOrders(item).map((o) => o.join(' '));
  const distinct = new Set(words).size > 1;
  for (let tries = 0; tries < 30; tries++) {
    shuffleInPlace(tiles, rand);
    if (!distinct || !orders.includes(tiles.map((t) => t.w).join(' '))) break;
  }
  return tiles;
}

export function isCorrect(item, placedWords) {
  const s = placedWords.join(' ');
  return acceptedOrders(item).some((o) => o.join(' ') === s);
}

// For a wrong check: which positions are wrong? Compared with the accepted order that matches best,
// so a player who built a valid alternative prefix is not punished for it.
export function wrongPositions(item, placedWords) {
  let best = null;
  for (const o of acceptedOrders(item)) {
    const wrong = [];
    placedWords.forEach((w, i) => { if (o[i] !== w) wrong.push(i); });
    if (!best || wrong.length < best.length) best = wrong;
  }
  return best;
}

// The order the player is "on": the accepted order that agrees with the longest correct prefix.
export function targetOrder(item, placedWords) {
  let best = acceptedOrders(item)[0], bestLen = -1;
  for (const o of acceptedOrders(item)) {
    let n = 0;
    while (n < placedWords.length && o[n] === placedWords[n]) n++;
    if (n > bestLen) { best = o; bestLen = n; }
  }
  return { order: best, correctPrefix: bestLen };
}

// Hint: the length of the correct prefix and the next word to place there.
// The UI keeps that prefix, returns everything after it to the pool, and places `word`.
export function hintStep(item, placedWords) {
  const { order, correctPrefix } = targetOrder(item, placedWords);
  if (correctPrefix >= order.length) return null;
  return { keep: correctPrefix, word: order[correctPrefix] };
}

// Number of correctly placed leading words – used for the live progress rings in multiplayer.
export function progressOf(item, placedWords) {
  return targetOrder(item, placedWords).correctPrefix / tokens(item.t).length;
}

export function levelOfCount(n) {
  return n <= 6 ? 'easy' : n <= 10 ? 'medium' : 'hard';
}

// Par time in seconds for one sentence (used for speed bonus and campaign stars).
export function parSeconds(item) {
  const n = tokens(item.t).length;
  return Math.round(4 + n * 2.6);
}

export function comboMultiplier(combo) {
  return 1 + 0.25 * Math.min(Math.max(combo, 0), MAX_COMBO_STEPS);
}

// Score for one solved sentence.
// combo = number of perfect sentences in a row BEFORE this one (this one counts if perfect).
export function scoreSentence({ level, seconds, par, wrongChecks = 0, hints = 0, combo = 0 }) {
  const base = BASE_POINTS[level] ?? 100;
  const speed = Math.round(Math.max(0, par - seconds) / par * base * 0.6);
  const perfect = wrongChecks === 0 && hints === 0;
  const mult = perfect ? comboMultiplier(combo) : 1;
  const gross = Math.round((base + speed) * mult);
  const penalty = wrongChecks * WRONG_PENALTY + hints * HINT_COST;
  return { base, speed, mult, perfect, penalty, points: Math.max(0, gross - penalty) };
}

// Campaign stars: 3 = within par and no mistakes; 2 = within 1.6x par and at most 2 mistakes; else 1.
export function starsFor({ seconds, par, mistakes }) {
  if (seconds <= par && mistakes === 0) return 3;
  if (seconds <= par * 1.6 && mistakes <= 2) return 2;
  return 1;
}

// XP curve: level L needs 200 + 120*(L-1) XP to reach L+1.
export function xpLevel(xp) {
  let level = 1, need = 200, left = xp;
  while (left >= need) { left -= need; level++; need = 200 + 120 * (level - 1); }
  return { level, into: left, need, frac: left / need };
}

// Survival timer for sentence #k (0-based): starts generous, shrinks each sentence, never below a floor.
export function survivalSeconds(item, k) {
  const n = tokens(item.t).length;
  const start = 8 + n * 2.6;
  return Math.max(4 + n * 0.9, Math.round((start - k * 1.2) * 10) / 10);
}

// Survival difficulty ramp: which bank to draw sentence #k from.
export function survivalLevel(k) {
  return k < 5 ? 'easy' : k < 12 ? 'medium' : 'hard';
}

// ---- Campaign: 100 levels per sentence language ----
export const CAMPAIGN_LEVELS = 100;
export function campaignLevel(n) {
  // n is 1..100
  const level = n <= 33 ? 'easy' : n <= 66 ? 'medium' : 'hard';
  const tierStart = level === 'easy' ? 1 : level === 'medium' ? 34 : 67;
  const inTier = n - tierStart; // 0..33
  const boss = n % 10 === 0;
  const count = Math.min(7, 4 + Math.floor(inTier / 12) + (boss ? 1 : 0));
  return { n, level, count, boss };
}
// Deterministic sentence indices for a campaign level: each tier walks its 500-sentence bank in a fixed shuffled order.
export function campaignIndices(lang, n, bankSize = 500) {
  const { level } = campaignLevel(n);
  const order = shuffleInPlace([...Array(bankSize).keys()], rng(`campaign:${lang}:${level}`));
  let offset = 0;
  for (let k = 1; k < n; k++) { const c = campaignLevel(k); if (c.level === level) offset += c.count; }
  const { count } = campaignLevel(n);
  return order.slice(offset, offset + count).map((i) => ({ level, index: i }));
}

// ---- Daily challenge: same 5 sentences for everyone (per sentence language), seeded by the UTC date ----
export function utcDay(d = new Date()) {
  return d.toISOString().slice(0, 10);
}
export function dailyIndices(lang, day, bankSize = 500) {
  const r = rng(`daily:${lang}:${day}`);
  const plan = ['easy', 'easy', 'medium', 'medium', 'hard'];
  return plan.map((level) => ({ level, index: Math.floor(r() * bankSize) }));
}
export function dayDiff(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
// Streak after completing `day`, given the last completed day and the current streak.
export function nextStreak(lastDay, streak, day) {
  if (lastDay === day) return streak;
  if (lastDay && dayDiff(lastDay, day) === 1) return streak + 1;
  return 1;
}

// ---- Multiplayer helpers ----
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
export function roomCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return s;
}
export const isRoomCode = (s) => /^[A-HJ-NP-Z]{4}$/.test(s || '');
export function roomIndices(seed, level, rounds, bankSize = 500) {
  const r = rng(`room:${seed}`);
  const picked = new Set();
  const out = [];
  while (out.length < rounds) {
    const lv = level === 'mixed' ? LEVELS[Math.floor(r() * 3)] : level;
    const index = Math.floor(r() * bankSize);
    const key = lv + index;
    if (picked.has(key)) continue;
    picked.add(key);
    out.push({ level: lv, index });
  }
  return out;
}
export function roundSeconds(level) {
  return { easy: 45, medium: 70, hard: 100, mixed: 80 }[level] || 70;
}
