import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/engine.js';

const item = { t: 'We need eggs and flour today.', alt: ['We need flour and eggs today.'] };

test('tokens keep punctuation attached', () => {
  assert.deepEqual(E.tokens('Yes, I can.'), ['Yes,', 'I', 'can.']);
});
test('scramble never equals an accepted order', () => {
  for (let i = 0; i < 300; i++) {
    const s = E.makeTiles(item).map((x) => x.w).join(' ');
    assert.notEqual(s, item.t); assert.notEqual(s, item.alt[0]);
  }
});
test('isCorrect accepts the sentence and every alternative', () => {
  assert.ok(E.isCorrect(item, E.tokens(item.t)));
  assert.ok(E.isCorrect(item, E.tokens(item.alt[0])));
  assert.ok(!E.isCorrect(item, E.tokens('We need eggs flour and today.')));
});
test('wrongPositions compares against the closest accepted order', () => {
  assert.deepEqual(E.wrongPositions(item, E.tokens('We need flour and eggs today.')), []);
  assert.deepEqual(E.wrongPositions(item, E.tokens('need We eggs and flour today.')), [0, 1]);
});
test('hint keeps the correct prefix and gives the next word', () => {
  assert.deepEqual(E.hintStep(item, []), { keep: 0, word: 'We' });
  assert.deepEqual(E.hintStep(item, ['We', 'eggs']), { keep: 1, word: 'need' });
  assert.deepEqual(E.hintStep(item, ['We', 'need', 'flour']), { keep: 3, word: 'and' });
  assert.equal(E.hintStep(item, E.tokens(item.t)), null);
});
test('progress counts the correct prefix', () => {
  assert.equal(E.progressOf(item, ['We', 'need']), 2 / 6);
});
test('scoring: base, speed, combo, penalties', () => {
  const a = E.scoreSentence({ level: 'easy', seconds: 100, par: 10 });
  assert.equal(a.points, 100);
  const b = E.scoreSentence({ level: 'hard', seconds: 0, par: 10, combo: 8 });
  assert.equal(b.mult, 3); assert.equal(b.points, Math.round((350 + 210) * 3));
  const c = E.scoreSentence({ level: 'medium', seconds: 100, par: 10, wrongChecks: 2, hints: 1, combo: 5 });
  assert.equal(c.mult, 1); assert.equal(c.points, 200 - 80 - 60);
  assert.equal(E.scoreSentence({ level: 'easy', seconds: 99, par: 10, wrongChecks: 9 }).points, 0);
});
test('stars', () => {
  assert.equal(E.starsFor({ seconds: 10, par: 10, mistakes: 0 }), 3);
  assert.equal(E.starsFor({ seconds: 15, par: 10, mistakes: 2 }), 2);
  assert.equal(E.starsFor({ seconds: 30, par: 10, mistakes: 0 }), 1);
});
test('xp curve', () => {
  assert.deepEqual(E.xpLevel(0).level, 1);
  assert.deepEqual(E.xpLevel(200).level, 2);
  assert.deepEqual(E.xpLevel(519).level, 2);
  assert.deepEqual(E.xpLevel(520).level, 3);
});
test('campaign: 100 levels, rising difficulty, no repeated sentence', () => {
  for (const lang of ['en', 'he']) {
    const seen = new Set();
    let prev = 0;
    for (let n = 1; n <= 100; n++) {
      const c = E.campaignLevel(n);
      const rank = { easy: 0, medium: 1, hard: 2 }[c.level];
      assert.ok(rank >= prev); prev = rank;
      const refs = E.campaignIndices(lang, n);
      assert.equal(refs.length, c.count);
      for (const r of refs) { const k = r.level + r.index; assert.ok(!seen.has(k), `dup ${k}`); seen.add(k); assert.ok(r.index < 500); }
    }
  }
});
test('daily: same for everyone on a date, differs by date and language', () => {
  const a = E.dailyIndices('en', '2026-12-20'), b = E.dailyIndices('en', '2026-12-20');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, E.dailyIndices('en', '2026-12-21'));
  assert.equal(a.length, 5);
  assert.deepEqual(a.map((x) => x.level), ['easy', 'easy', 'medium', 'medium', 'hard']);
});
test('streak', () => {
  assert.equal(E.nextStreak(null, 0, '2026-12-20'), 1);
  assert.equal(E.nextStreak('2026-12-19', 4, '2026-12-20'), 5);
  assert.equal(E.nextStreak('2026-12-20', 5, '2026-12-20'), 5);
  assert.equal(E.nextStreak('2026-12-17', 5, '2026-12-20'), 1);
  assert.equal(E.nextStreak('2026-12-31', 2, '2027-01-01'), 3);
});
test('survival timer shrinks but has a floor', () => {
  const it = { t: 'One two three four five.' };
  assert.ok(E.survivalSeconds(it, 0) > E.survivalSeconds(it, 5));
  assert.equal(E.survivalSeconds(it, 100), 4 + 5 * 0.9);
});
test('room codes and room sentences', () => {
  for (let i = 0; i < 200; i++) assert.ok(E.isRoomCode(E.roomCode()));
  assert.ok(!E.isRoomCode('ABIO')); assert.ok(!E.isRoomCode('abcd'));
  const r = E.roomIndices('seed1', 'mixed', 10);
  assert.equal(r.length, 10); assert.deepEqual(r, E.roomIndices('seed1', 'mixed', 10));
  assert.equal(new Set(r.map((x) => x.level + x.index)).size, 10);
});
