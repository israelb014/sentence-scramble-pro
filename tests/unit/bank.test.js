import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as E from '../../src/engine.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}.json`, import.meta.url), 'utf8'));

test('sentence bank validator passes (1,500 English + 1,500 Hebrew)', () => {
  const out = execFileSync(process.execPath, ['scripts/validate-bank.mjs'], { encoding: 'utf8' });
  assert.match(out, /\nOK\n?$/);
});
test('every sentence and alternative is accepted, every scramble is solvable', () => {
  for (const l of ['en', 'he']) for (const v of ['easy', 'medium', 'hard']) {
    for (const it of load(`${l}-${v}`)) {
      assert.ok(E.isCorrect(it, E.tokens(it.t)));
      for (const a of it.alt) assert.ok(E.isCorrect(it, E.tokens(a)));
      const tiles = E.makeTiles(it).map((x) => x.w).sort();
      assert.deepEqual(tiles, E.tokens(it.t).sort());
      assert.equal(E.levelOfCount(E.tokens(it.t).length), v);
    }
  }
});
