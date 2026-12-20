import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { ACHIEVEMENTS, evaluate } = await import('../../src/achievements.js');
const { defaults } = await import('../../src/store.js');

test('30 unique achievements, all with en+he text', () => {
  assert.equal(ACHIEVEMENTS.length, 30);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 30);
  for (const a of ACHIEVEMENTS) { assert.equal(a.en.length, 2); assert.equal(a.he.length, 2); assert.ok(/[א-ת]/.test(a.he[0])); }
});
test('fresh profile unlocks nothing; a busy profile unlocks many', () => {
  const s = defaults();
  assert.deepEqual(evaluate(s), []);
  s.stats.sentences = 1200; s.stats.games = 50; s.stats.bestCombo = 12; s.daily.best = 31; s.stats.mpGames = 1;
  for (let n = 1; n <= 100; n++) s.campaign.en[n] = 3;
  const got = evaluate(s);
  for (const id of ['first_word', 's1000', 'combo10', 'streak30', 'c100', 'stars100', 'three20', 'hard3', 'mp1']) assert.ok(got.includes(id), id);
});
