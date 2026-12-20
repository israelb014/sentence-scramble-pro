#!/usr/bin/env node
// Validates the sentence banks in data/<lang>-<level>.json.
// Usage: node scripts/validate-bank.mjs [file ...]   (no args = all six files, plus cross-file duplicate check)
// Entry format: { "t": "sentence", "tr": "translation into the other language", "alt": ["other accepted order", ...] }
import { readFileSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RANGES = { easy: [4, 6], medium: [7, 10], hard: [11, 15] };
const EXPECTED = 500;
const HEB = /[א-ת]/;
const LATIN = /[A-Za-z]/;
const NIQQUD = /[֑-ׇ]/;
const EMOJI = /\p{Extended_Pictographic}/u;
const TERMINAL = /[.!?]["'”]?$/;
const PUNCT_ONLY = /^[\p{P}\p{S}]+$/u;

const tok = (s) => s.trim().split(/\s+/);
const key = (arr) => [...arr].sort().join('\u0001');
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

function check(file) {
  const errors = [];
  const name = basename(file, '.json');
  const [lang, level] = name.split('-');
  if (!['en', 'he'].includes(lang) || !RANGES[level]) return { errors: [`bad file name ${name}`], items: [] };
  let items;
  try { items = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { errors: [`JSON parse: ${e.message}`], items: [] }; }
  if (!Array.isArray(items)) return { errors: ['top level must be an array'], items: [] };
  const [lo, hi] = RANGES[level];
  const seen = new Map();
  items.forEach((it, i) => {
    const at = `${name}[${i}] "${it && it.t}"`;
    if (!it || typeof it.t !== 'string' || typeof it.tr !== 'string' || !Array.isArray(it.alt)) { errors.push(`${at}: needs t (string), tr (string), alt (array)`); return; }
    const extra = Object.keys(it).filter((k) => !['t', 'tr', 'alt'].includes(k));
    if (extra.length) errors.push(`${at}: unknown keys ${extra}`);
    if (it.t !== it.t.trim() || /\s{2,}/.test(it.t)) errors.push(`${at}: extra spaces`);
    const w = tok(it.t);
    if (w.length < lo || w.length > hi) errors.push(`${at}: ${w.length} words, needs ${lo}-${hi}`);
    if (w.some((x) => PUNCT_ONLY.test(x))) errors.push(`${at}: punctuation must stay attached to a word`);
    if (!TERMINAL.test(it.t)) errors.push(`${at}: must end with . ! or ?`);
    if (EMOJI.test(it.t) || EMOJI.test(it.tr)) errors.push(`${at}: emoji`);
    if (/\d/.test(it.t)) errors.push(`${at}: no digits, write numbers as words`);
    if (!it.tr.trim()) errors.push(`${at}: empty translation`);
    if (lang === 'en') {
      if (HEB.test(it.t)) errors.push(`${at}: Hebrew letters in English sentence`);
      if (!/^[A-Z]/.test(it.t)) errors.push(`${at}: must start with a capital letter`);
      if (!HEB.test(it.tr)) errors.push(`${at}: translation must be Hebrew`);
      if (/[‘’“”]/.test(it.t)) errors.push(`${at}: use straight apostrophes/quotes`);
    } else {
      if (LATIN.test(it.t)) errors.push(`${at}: Latin letters in Hebrew sentence`);
      if (NIQQUD.test(it.t)) errors.push(`${at}: no niqqud`);
      if (!LATIN.test(it.tr) || !/^[A-Z"']/.test(it.tr)) errors.push(`${at}: translation must be English starting with a capital`);
    }
    const k = norm(it.t);
    if (seen.has(k)) errors.push(`${at}: duplicate of [${seen.get(k)}]`); else seen.set(k, i);
    const base = key(w);
    const altSeen = new Set([it.t]);
    it.alt.forEach((a, j) => {
      if (typeof a !== 'string') { errors.push(`${at}: alt[${j}] not a string`); return; }
      if (altSeen.has(a)) errors.push(`${at}: alt[${j}] repeats the sentence or another alt`);
      altSeen.add(a);
      if (key(tok(a)) !== base) errors.push(`${at}: alt[${j}] "${a}" is not a reordering of exactly the same tiles`);
      if (!TERMINAL.test(a)) errors.push(`${at}: alt[${j}] must end with the punctuated tile`);
    });
  });
  if (items.length !== EXPECTED) errors.push(`${name}: has ${items.length} sentences, needs exactly ${EXPECTED}`);
  return { errors, items, lang };
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['en', 'he'].flatMap((l) => ['easy', 'medium', 'hard'].map((v) => join(root, 'data', `${l}-${v}.json`)));
let total = 0;
const global = { en: new Map(), he: new Map() };
for (const f of files) {
  if (!existsSync(f)) { console.log(`MISSING ${f}`); total++; continue; }
  const { errors, items, lang } = check(f);
  if (lang) items.forEach((it, i) => {
    if (!it || typeof it.t !== 'string') return;
    const k = norm(it.t);
    const where = `${basename(f, '.json')}[${i}]`;
    if (global[lang].has(k)) errors.push(`${where} "${it.t}": duplicate of ${global[lang].get(k)}`);
    else global[lang].set(k, where);
  });
  const alts = items.filter((x) => x && x.alt && x.alt.length).length;
  console.log(`${basename(f)}: ${items.length} sentences, ${alts} with alternative orders, ${errors.length} problems`);
  errors.slice(0, 60).forEach((e) => console.log('  - ' + e));
  if (errors.length > 60) console.log(`  ... and ${errors.length - 60} more`);
  total += errors.length;
}
console.log(total ? `FAIL: ${total} problems` : 'OK');
process.exit(total ? 1 : 0);
