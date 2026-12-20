#!/usr/bin/env node
// End-to-end QA in real Chrome against the production build (dist/).
// Usage: node tests/e2e.mjs [--only a,b] [--url https://site/] [--live-mp] [--shots dir]
//   HEADED=1 DISPLAY=:0 for a visible browser. CHROME=/path/to/chrome to choose the browser.
// Multiplayer uses the same-browser transport (?mp=local) unless --live-mp (real Supabase Realtime, separate browser contexts).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const args = process.argv.slice(2);
const arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ONLY = arg('--only')?.split(',');
const LIVE = args.includes('--live-mp');
const SHOTS = arg('--shots');
let BASE = arg('--url');
const PORT = 4393;
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find(existsSync);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let server = null;
if (!BASE) {
  if (!existsSync('dist/index.html')) { console.error('Run npm run build first.'); process.exit(2); }
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
  BASE = `http://localhost:${PORT}/`;
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* wait */ } await sleep(250); }
}
const browser = await chromium.launch({ executablePath: CHROME, headless: !process.env.HEADED, args: ['--autoplay-policy=no-user-gesture-required'] });

// ---------- helpers ----------
function profile(ui = 'en', sl = 'en', extra = {}) {
  return { v: 1, onboarded: true, settings: { uiLang: ui, sentLang: sl, ...extra.settings }, profile: { name: extra.name || (ui === 'he' ? 'נועה' : 'Alex'), avatar: extra.avatar ?? 3 }, ...extra.state };
}
async function newPage({ ui = 'en', sl = 'en', state, viewport = { width: 390, height: 844 }, ns, extra = {}, ctx } = {}) {
  const context = ctx || await browser.newContext({ viewport, locale: ui === 'he' ? 'he-IL' : 'en-US' });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|WebSocket|supabase/i.test(m.text())) page.errors.push(m.text()); });
  const key = ns ? `ssp:v1:${ns}` : 'ssp:v1';
  if (state !== null) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [key, JSON.stringify(state || profile(ui, sl, extra))]);
  page.context_ = context;
  live.add(page);
  return page;
}
const q = (p) => new URLSearchParams(p).toString();
async function open(page, params = {}) { await page.goto(`${BASE}?${q({ nocrash: 1, ...params })}`); await page.waitForSelector('[data-screen]'); }
// the current sentence, once the pool on screen holds exactly its tiles (never a stale one from an earlier screen)
async function item(page) {
  await page.waitForFunction(() => {
    const it = window.__sspItem; if (!it) return false;
    const pool = [...document.querySelectorAll('[data-testid=pool] .tile, [data-testid=answer] [data-placed]')].map((x) => x.textContent).sort().join('|');
    return pool === it.t.split(' ').sort().join('|');
  }, null, { timeout: 15000 });
  return page.evaluate(() => window.__sspItem);
}
async function clickWord(page, w) {
  const tiles = page.locator('[data-testid=pool] .tile');
  const n = await tiles.count();
  for (let i = 0; i < n; i++) if ((await tiles.nth(i).textContent()) === w) { await tiles.nth(i).click(); return true; }
  return false;
}
async function place(page, sentence) { for (const w of sentence.split(' ')) if (!(await clickWord(page, w))) throw new Error(`tile "${w}" not found`); }
async function solve(page, { which = 't' } = {}) {
  const it = await item(page);
  const s = which === 'alt' && it.alt.length ? it.alt[0] : it.t;
  await place(page, s);
  await page.click('[data-testid=check]');
  await page.waitForSelector('[data-testid=answer].glow');
  return it;
}
async function nextItem(page, prev, run) {
  for (let i = 0; i < 40; i++) {
    if (run) await run();
    const it = await page.evaluate(() => window.__sspItem);
    if (it && it.t !== prev && await page.locator('[data-testid=pool] .tile').count()) return it;
    await page.waitForTimeout(50);
  }
  throw new Error('no new sentence');
}
async function answerWords(page) { return page.locator('[data-testid=answer] [data-placed]').allTextContents(); }
const assert = (c, m) => { if (!c) throw new Error(m); };
async function shot(page, name) { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); }
async function noErrors(page) { assert(!page.errors.length, `page errors: ${page.errors.join(' | ')}`); }
async function close(...pages) { for (const p of pages) await p.context_.close().catch(() => {}); }
async function playCampaignLevel(page) {
  for (let k = 0; k < 10; k++) {
    await solve(page);
    if (await page.locator('[data-testid=next]').count()) await page.click('[data-testid=next]');
    try { await page.waitForSelector('[data-screen=results]', { timeout: 600 }); return; } catch { /* next sentence */ }
  }
  throw new Error('level did not finish');
}

// ---------- tests ----------
const T = [];
const test = (name, fn) => T.push({ name, fn });
const live = new Set(); // pages open in the current test, screenshotted on failure

test('onboarding', async () => {
  const p = await newPage({ state: null });
  await open(p);
  await p.waitForSelector('[data-testid=name-input]');
  assert(await p.evaluate(() => document.documentElement.dir) === 'ltr', 'default UI must be LTR English');
  await p.fill('[data-testid=name-input]', 'Maya');
  await p.locator('.avatar-pick button').nth(5).click();
  await shot(p, 'onboarding');
  await p.click('[data-testid=save-profile]');
  await p.waitForSelector('[data-testid=profile-chip]');
  assert((await p.textContent('[data-testid=profile-chip]')).includes('Maya'), 'name shown');
  await noErrors(p); await close(p);
});

test('ui language never follows the device language', async () => {
  const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 390, height: 844 } });
  const p = await newPage({ state: null, ctx });
  await open(p);
  assert(await p.evaluate(() => document.documentElement.lang) === 'en', 'Hebrew device still gets English UI');
  await close(p);
});

for (const sl of ['en', 'he']) {
  test(`campaign level 1 (${sl} sentences): solve, stars, unlock, map`, async () => {
    const p = await newPage({ sl });
    await open(p);
    await p.click('[data-testid=campaign-play]');
    await p.waitForSelector('[data-screen=game]');
    const dir = await p.getAttribute('[data-testid=answer]', 'dir');
    assert(dir === (sl === 'he' ? 'rtl' : 'ltr'), `answer area dir ${dir}`);
    await shot(p, `campaign-${sl}`);
    await playCampaignLevel(p);
    await shot(p, `results-${sl}`);
    const stars = await p.locator('.stars-row svg.on').count();
    assert(stars >= 1 && stars <= 3, `stars ${stars}`);
    assert(+(await p.textContent('[data-testid=final-score]')).replace(/\D/g, '') >= 0, 'score');
    await p.click('[data-testid=next-level]');
    await p.waitForSelector('[data-screen=game]');
    assert((await p.textContent('.hud')).includes('2'), 'level 2 opened');
    await p.click('[data-testid=quit]'); await p.click('.sheet .btn.danger');
    await p.click('[data-testid=nav-map]');
    await p.waitForSelector('[data-level="1"] .stars');
    assert(await p.locator('[data-level="2"].current').count() === 1, 'level 2 is current');
    assert(await p.locator('[data-level="3"] .lock').count() === 1, 'level 3 locked');
    await noErrors(p); await close(p);
  });
}

test('hebrew UI is fully RTL; English sentences stay LTR inside it', async () => {
  const p = await newPage({ ui: 'he', sl: 'en' });
  await open(p);
  assert(await p.evaluate(() => document.documentElement.dir) === 'rtl', 'html dir rtl');
  assert((await p.textContent('[data-testid=nav-home]')).includes('משחק'), 'Hebrew nav');
  const navX = await p.evaluate(() => [...document.querySelectorAll('.nav button')].map((b) => b.getBoundingClientRect().x));
  assert(navX[0] > navX[4], 'nav order mirrored in RTL');
  await shot(p, 'home-he');
  await p.click('[data-testid=campaign-play]');
  assert(await p.getAttribute('[data-testid=answer]', 'dir') === 'ltr', 'English answer LTR in Hebrew UI');
  const it = await solve(p);
  const tr = await p.textContent('[data-testid=translation]');
  assert(tr.trim() === it.tr && /[א-ת]/.test(tr), 'Hebrew translation shown');
  assert(await p.getAttribute('[data-testid=translation]', 'dir') === 'rtl', 'translation RTL');
  await shot(p, 'game-he-ui-en-sent');
  await noErrors(p); await close(p);
});

test('english UI with hebrew sentences: RTL answer, English translation', async () => {
  const p = await newPage({ ui: 'en', sl: 'he' });
  await open(p);
  await p.click('[data-testid=mode-practice]'); await p.click('[data-testid=start]');
  await p.waitForSelector('[data-screen=game]');
  assert(await p.getAttribute('[data-testid=answer]', 'dir') === 'rtl', 'rtl answer');
  const it = await solve(p);
  assert((await p.textContent('[data-testid=translation]')).trim() === it.tr, 'English translation');
  assert(await p.getAttribute('[data-testid=translation]', 'dir') === 'ltr', 'translation LTR');
  await noErrors(p); await close(p);
});

test('alternative word orders are accepted', async () => {
  // find an English easy sentence with an alternative and play it through practice with a fixed pick
  const p = await newPage({ sl: 'he' });
  await open(p);
  await p.click('[data-testid=mode-practice]'); await p.click('[data-testid=start]');
  let ok = false;
  for (let k = 0; k < 60 && !ok; k++) {
    const it = await item(p);
    if (it.alt.length) { await solve(p, { which: 'alt' }); ok = true; break; }
    await solve(p); await p.click('[data-testid=next]');
  }
  assert(ok, 'met a sentence with an alternative order');
  await noErrors(p); await close(p);
});

test('wrong check: shake, red tiles, penalty; hint; undo; shuffle', async () => {
  const p = await newPage();
  await open(p);
  await p.click('[data-testid=campaign-play]');
  const it = await item(p);
  const words = it.t.split(' ');
  const wrong = [...words].reverse().join(' ');
  await place(p, wrong);
  await p.click('[data-testid=check]');
  await p.waitForSelector('[data-testid=answer].shake');
  assert(await p.locator('[data-testid=answer] .tile.wrong').count() > 0, 'red tiles');
  await shot(p, 'wrong');
  // undo removes the last placed tile
  const before = (await answerWords(p)).length;
  await p.click('[aria-label=Undo]');
  assert((await answerWords(p)).length === before - 1, 'undo');
  // tap a placed tile sends it back
  await p.locator('[data-testid=answer] [data-placed]').first().click();
  assert((await answerWords(p)).length === before - 2, 'tap placed tile returns it');
  // hint keeps correct prefix and places next correct word
  await p.click('[data-testid=hint]');
  const a = await answerWords(p);
  assert(a.length >= 1 && a[a.length - 1] === words[a.length - 1] && a.every((w, i) => w === words[i]), `hint: ${a}`);
  assert((await p.textContent('[data-testid=hint] .badge')).trim() === '2', 'hint counter');
  const poolBefore = await p.locator('[data-testid=pool] .tile').allTextContents();
  await p.click('[aria-label=Shuffle]');
  const poolAfter = await p.locator('[data-testid=pool] .tile').allTextContents();
  assert(poolBefore.slice().sort().join() === poolAfter.slice().sort().join(), 'shuffle keeps the same tiles');
  await noErrors(p); await close(p);
});

test('keyboard: type to pick, Backspace undo, Enter check, Enter next', async () => {
  const p = await newPage({ viewport: { width: 1280, height: 860 } });
  await open(p);
  await p.click('[data-testid=campaign-play]');
  const it = await item(p);
  await p.waitForTimeout(300); // keyboard listener attaches right after the first paint
  const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
  for (const w of it.t.split(' ')) {
    const before = (await answerWords(p)).length;
    for (const ch of norm(w)) { await p.keyboard.press(ch === "'" ? 'Quote' : ch); if ((await answerWords(p)).length > before) break; }
    if ((await answerWords(p)).length === before) await p.keyboard.press('Space');
  }
  assert((await answerWords(p)).length === it.t.split(' ').length, `all placed by keyboard: ${await answerWords(p)}`);
  await p.keyboard.press('Backspace');
  assert((await answerWords(p)).length === it.t.split(' ').length - 1, 'Backspace undo');
  const last = norm(it.t.split(' ').at(-1));
  for (const ch of last) { await p.keyboard.press(ch === "'" ? 'Quote' : ch); if ((await answerWords(p)).length === it.t.split(' ').length) break; }
  if ((await answerWords(p)).length < it.t.split(' ').length) await p.keyboard.press('Space');
  const placed = (await answerWords(p)).join(' ');
  await p.keyboard.press('Enter');
  if (placed === it.t || it.alt.includes(placed)) {
    await p.waitForSelector('[data-testid=answer].glow');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => !document.querySelector('[data-testid=answer].glow'));
  }
  await shot(p, 'desktop-game');
  await noErrors(p); await close(p);
});

test('drag a tile into position and reorder by drag', async () => {
  const p = await newPage();
  await open(p);
  await p.click('[data-testid=campaign-play]');
  const it = await item(p);
  const words = it.t.split(' ');
  await clickWord(p, words[1]);
  // drag words[0] from the pool to before words[1]
  const src = p.locator('[data-testid=pool] .tile', { hasText: new RegExp(`^${words[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first();
  const dst = p.locator('[data-testid=answer] [data-placed]').first();
  const sb = await src.boundingBox(), db = await dst.boundingBox();
  await p.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await p.mouse.down();
  await p.mouse.move(sb.x + 30, sb.y - 30, { steps: 5 });
  await p.mouse.move(db.x + 4, db.y + db.height / 2, { steps: 8 });
  await p.waitForSelector('.tile-drag');
  await shot(p, 'dragging');
  await p.mouse.up();
  const a = await answerWords(p);
  assert(a[0] === words[0] && a[1] === words[1], `drag insert: ${a}`);
  // drag the first placed tile out of the answer area -> back to pool
  const f = await p.locator('[data-testid=answer] [data-placed]').first().boundingBox();
  await p.mouse.move(f.x + f.width / 2, f.y + f.height / 2); await p.mouse.down();
  await p.mouse.move(f.x + f.width / 2, f.y + 420, { steps: 10 }); await p.mouse.up();
  assert((await answerWords(p)).length === 1, 'drag out returns tile');
  await noErrors(p); await close(p);
});

for (const sl of ['en', 'he']) {
  test(`daily challenge (${sl}): 5 fixed sentences, streak, leaderboard state`, async () => {
    const p = await newPage({ sl });
    await open(p);
    await p.click('[data-testid=daily-card]');
    await p.waitForSelector('[data-testid=daily-play]');
    await p.click('[data-testid=daily-play]');
    const first = (await item(p)).t;
    for (let k = 0; k < 5; k++) { await solve(p); await p.click('[data-testid=next]'); }
    await p.waitForSelector('[data-screen=results]');
    await p.click('.btn.primary'); // leaderboard
    await p.waitForSelector('[data-screen=daily]');
    await p.waitForFunction(() => !/Connecting|מתחברים/.test(document.querySelector('[data-testid=leaderboard]').textContent), null, { timeout: 15000 });
    assert((await p.textContent('[data-screen=daily] .card')).match(/1/), 'streak 1');
    await shot(p, `daily-${sl}`);
    // the same day gives the same first sentence on a fresh device
    const p2 = await newPage({ sl });
    await open(p2); await p2.click('[data-testid=daily-card]'); await p2.click('[data-testid=daily-play]');
    assert((await item(p2)).t === first, 'same daily sentence for everyone');
    await noErrors(p); await close(p, p2);
  });
}

test('time attack: 60 second clock, ends the game', async () => {
  const p = await newPage();
  await p.clock.install();
  await open(p);
  await p.click('[data-testid=mode-timeattack]'); await p.click('[data-testid=start]');
  let it = await solve(p);
  it = await nextItem(p, it.t, () => p.clock.runFor(300));
  await solve(p);
  await nextItem(p, it.t, () => p.clock.runFor(300));
  await shot(p, 'timeattack');
  await p.clock.runFor(61000);
  await p.waitForSelector('[data-screen=results]');
  assert((await p.textContent('[data-screen=results]')).includes('Time Attack'), 'TA results');
  assert(+(await p.textContent('[data-testid=final-score]')).replace(/\D/g, '') > 0, 'scored');
  await noErrors(p); await close(p);
});

test('survival: wrong checks cost lives; timeout costs a life; game over', async () => {
  const p = await newPage({ sl: 'he', ui: 'he' });
  await p.clock.install();
  await open(p);
  await p.click('[data-testid=mode-survival]'); await p.click('[data-testid=start]');
  const first = await solve(p);
  const second = await nextItem(p, first.t, () => p.clock.runFor(300));
  // let the clock run out on the second sentence
  for (let i = 0; i < 60 && !(await p.locator('.lives svg.lost').count()); i++) await p.clock.runFor(1000);
  assert(await p.locator('.lives svg.lost').count() === 1, 'timeout lost a life');
  const it = await nextItem(p, second.t, () => p.clock.runFor(300));
  await place(p, [...it.t.split(' ')].reverse().join(' '));
  await p.click('[data-testid=check]');
  assert(await p.locator('.lives svg.lost').count() === 2, 'wrong check lost a life');
  await shot(p, 'survival-he');
  await p.click('[data-testid=check]');
  await p.clock.runFor(2000);
  await p.waitForSelector('[data-screen=results]');
  await noErrors(p); await close(p);
});

test('practice: no clock, unlimited hints, no score', async () => {
  const p = await newPage();
  await open(p);
  await p.click('[data-testid=mode-practice]'); await p.click('[data-testid=start]');
  assert(await p.locator('[data-testid=score]').count() === 0, 'no score');
  const it = await item(p);
  for (let i = 0; i < it.t.split(' ').length; i++) await p.click('[data-testid=hint]');
  assert((await answerWords(p)).join(' ') === it.t, 'hints solved it');
  await p.click('[data-testid=check]');
  await p.waitForSelector('[data-testid=answer].glow');
  await p.click('[data-testid=quit]');
  await p.waitForSelector('[data-screen=home]');
  await noErrors(p); await close(p);
});

test('settings: translation off, light theme, text size, hebrew UI, export/import, reset', async () => {
  const p = await newPage();
  await open(p);
  await p.click('[data-testid=nav-settings]');
  await p.click('[data-testid=set-translation] .switch');
  await p.click('text=Light'); await p.click('text=Large');
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await p.waitForFunction(() => getComputedStyle(document.documentElement).fontSize === '19.5px');
  await shot(p, 'settings-light');
  await p.click('[data-testid=nav-home]');
  await p.click('[data-testid=mode-practice]'); await p.click('[data-testid=start]');
  await solve(p);
  assert(await p.locator('[data-testid=translation]').count() === 0, 'translation hidden');
  await p.click('[data-testid=quit]');
  await p.click('[data-testid=nav-settings]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-testid=export]')]);
  const file = await dl.path();
  const data = JSON.parse(readFileSync(file, 'utf8'));
  assert(data.app === 'sentence-scramble-pro' && data.state.stats.sentences >= 1, 'export file');
  await p.click('[data-testid=reset]');
  await p.click('.sheet .btn.danger');
  await p.click('[data-testid=nav-profile]');
  assert((await p.textContent('[data-screen=profile] .stat b')).trim() === '0', 'reset cleared stats');
  await p.click('[data-testid=nav-settings]');
  await p.setInputFiles('[data-testid=import-file]', file);
  await p.click('[data-testid=nav-profile]');
  await p.waitForFunction(() => document.querySelectorAll('[data-screen=profile] .grid2 .stat b')[1]?.textContent.trim() !== '0');
  await p.click('[data-testid=nav-settings]');
  await p.click('.seg >> text=עברית >> nth=0');
  await p.waitForFunction(() => document.documentElement.dir === 'rtl');
  await p.reload(); await p.waitForSelector('[data-screen]');
  assert(await p.evaluate(() => document.documentElement.lang) === 'he', 'UI language saved on the device');
  await noErrors(p); await close(p);
});

test('profile, stats and achievements screens', async () => {
  const p = await newPage({ ui: 'he' });
  await open(p);
  await p.click('[data-testid=campaign-play]');
  await playCampaignLevel(p);
  await p.click('[data-testid=home]').catch(() => {});
  await open(p);
  await p.click('[data-testid=nav-profile]');
  assert(await p.locator('[data-testid=badges] .badge-cell').count() === 30, '30 badges');
  assert(await p.locator('[data-testid=badges] .badge-cell:not(.locked)').count() >= 2, 'some unlocked');
  await shot(p, 'profile-he');
  await p.click('[data-testid=edit-profile]');
  await p.fill('[data-testid=name-input]', 'שירה');
  await p.click('[data-testid=save-profile]');
  assert((await p.textContent('[data-screen=profile]')).includes('שירה'), 'name changed');
  await noErrors(p); await close(p);
});

test('offline: installed service worker serves the game without network', async () => {
  const p = await newPage();
  await open(p, { sw: 1 });
  await p.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await p.waitForSelector('[data-screen=home]');
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.context_.setOffline(true);
  await p.reload(); await p.waitForSelector('[data-screen=home]');
  for (const [mode, sl] of [['practice', 'en'], ['timeattack', 'he']]) {
    await p.click(`[data-testid=mode-${mode}]`);
    await p.click(`.sheet .seg button:has-text("${sl === 'he' ? 'עברית' : 'English'}")`);
    await p.click('[data-testid=start]');
    await solve(p);
    await p.click('[data-testid=quit]');
    if (await p.locator('.sheet .btn.danger').count()) await p.click('.sheet .btn.danger');
    await p.waitForSelector('[data-screen=home]');
  }
  await p.click('[data-testid=campaign-play]'); await solve(p);
  await shot(p, 'offline');
  await p.context_.setOffline(false);
  await noErrors(p); await close(p);
});

test('update: a new service worker shows the update banner and reloads', async () => {
  const p = await newPage();
  await open(p, { sw: 1 });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  // a new deploy = a new service worker script for the same scope
  await p.evaluate(() => navigator.serviceWorker.register('sw.js?deploy=2'));
  await p.waitForSelector('[data-testid=update-banner]', { timeout: 20000 });
  await shot(p, 'update-banner');
  await Promise.all([p.waitForEvent('load', { timeout: 20000 }), p.click('[data-testid=update-now]')]);
  await p.waitForSelector('[data-screen]');
  await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes('deploy=2'), null, { timeout: 10000 });
  await noErrors(p); await close(p);
});

test('PWA manifest, icons and version.json', async () => {
  const m = await (await fetch(new URL('manifest.webmanifest', BASE))).json();
  assert(m.display === 'standalone' && m.icons.some((i) => i.purpose === 'maskable') && m.icons.some((i) => i.sizes === '512x512'), 'manifest');
  for (const i of m.icons) assert((await fetch(new URL(i.src, BASE))).ok, `icon ${i.src}`);
  const v = await (await fetch(new URL('version.json', BASE))).json();
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert(v.version === pkg.version, 'version.json matches package.json');
});

test('download page picks the right file for each device', async () => {
  const cases = [
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36', 'android', 'SentenceScramblePro.apk'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'windows', 'SentenceScramblePro-Setup.exe'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'linux', 'SentenceScramblePro.deb'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1', 'ios', 'sentence-scramble-pro/'],
  ];
  for (const [ua, dev, file] of cases) {
    const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(new URL('download/', BASE).href);
    await p.waitForSelector('[data-device]');
    assert(await p.getAttribute('[data-device]', 'data-device') === dev, `${dev} detected`);
    const href = await p.getAttribute('.hero-play', 'href');
    assert(href.endsWith(file), `${dev} -> ${href}`);
    assert(await p.locator('a[data-dl]').count() === 4, 'all four downloads listed');
    if (dev === 'android') { await shot(p, 'download-android'); await p.click('button.btn.sm'); await p.waitForFunction(() => document.dir === 'rtl'); await shot(p, 'download-he'); }
    await ctx.close();
  }
});

// ---------- multiplayer ----------
async function mpPlayers(n, live) {
  const players = [];
  const shared = live ? null : await browser.newContext({ viewport: { width: 390, height: 844 } });
  const uis = ['en', 'he', 'en', 'he', 'en'];
  for (let i = 0; i < n; i++) {
    const ns = `p${i}${Date.now() % 10000}`;
    const p = await newPage({ ui: uis[i], ctx: live ? null : shared, ns: live ? null : ns, extra: { name: ['Host', 'דני', 'Sam', 'מיכל', 'Lee'][i], avatar: i * 3 } });
    p.ns = ns;
    players.push(p);
  }
  return players;
}
async function mpFlow(live) {
  const n = live ? 3 : 4;
  const [host, ...guests] = await mpPlayers(n, live);
  const params = live ? {} : { mp: 'local' };
  await open(host, { ...params, profile: live ? '' : host.ns });
  await host.click('[data-testid=nav-friends]');
  await host.click('[data-testid=create-room]');
  await host.waitForSelector('[data-testid=room-code]', { timeout: 20000 });
  const code = (await host.textContent('[data-testid=room-code]')).trim();
  assert(/^[A-Z]{4}$/.test(code), `room code ${code}`);
  // guest 1 joins with the invite link, the others type the code
  await open(guests[0], { ...params, profile: live ? '' : guests[0].ns, room: code });
  for (const g of guests.slice(1)) {
    await open(g, { ...params, profile: live ? '' : g.ns });
    await g.click('[data-testid=nav-friends]');
    await g.fill('[data-testid=code-input]', code);
    await g.click('[data-testid=join-room]');
  }
  for (const g of guests) await g.waitForSelector('[data-testid=waiting-host]', { timeout: 20000 });
  await host.waitForFunction((k) => document.querySelectorAll('[data-testid=lobby-player]').length === k, n, { timeout: 15000 });
  assert(await guests[0].evaluate(() => document.documentElement.dir) === 'rtl', 'Hebrew guest sees RTL UI');
  // host picks Hebrew sentences, 2 rounds
  await host.click('[data-screen=lobby] .seg button:has-text("עברית")');
  await host.click('[data-screen=lobby] .seg button:has-text("3")');
  await guests[1].waitForFunction(() => document.querySelector('[data-screen=lobby] .seg button[aria-pressed=true]')?.textContent.includes('עברית'));
  await shot(host, `mp-lobby${live ? '-live' : ''}`);
  await shot(guests[0], `mp-lobby-he${live ? '-live' : ''}`);
  await host.click('[data-testid=start-game]');
  for (let round = 0; round < 3; round++) {
    const all = [host, ...guests];
    for (const p of all) await p.waitForSelector('[data-screen=mp-round]', { timeout: 20000 });
    const texts = await Promise.all(all.map(item));
    assert(texts.every((x) => x.t === texts[0].t) && texts[0].lang === 'he', 'everyone has the same Hebrew sentence');
    if (round === 0) {
      await guests[0].click('[data-testid=react-clap]');
      await host.waitForSelector('.react-bubble', { timeout: 8000 });
      await clickWord(host, texts[0].t.split(' ')[0]);
      await guests[1].waitForFunction(() => [...document.querySelectorAll('.player-pill .ring .bar')].some((c) => +c.getAttribute('stroke-dashoffset') < +c.getAttribute('stroke-dasharray') - 0.5), null, { timeout: 8000 });
      await shot(guests[1], `mp-round${live ? '-live' : ''}`);
    }
    // everyone solves (the last guest only in round 2, so round 1 ends by everyone finishing too)
    for (const p of all) {
      const placed = await answerWords(p);
      for (let k = 0; k < placed.length; k++) await p.locator('[data-testid=answer] [data-placed]').first().click();
      await solve(p);
    }
    const target = round < 2 ? '[data-screen=mp-round-end]' : '[data-screen=mp-final]';
    for (const p of all) await p.waitForSelector(target, { timeout: 20000 });
    const rows = await host.locator('[data-testid=mp-leaderboard] .lb-row').count();
    assert(rows === n, `leaderboard rows ${rows}`);
    if (round === 0) await shot(guests[0], `mp-round-end-he${live ? '-live' : ''}`);
  }
  await shot(host, `mp-final${live ? '-live' : ''}`);
  // rematch
  await host.click('[data-testid=rematch]');
  for (const p of [host, ...guests]) await p.waitForSelector('[data-screen=mp-countdown], [data-screen=mp-round]', { timeout: 15000 });
  // host leaves -> next player becomes host
  await host.click('[data-testid=leave-room]'); await host.click('.sheet .btn.danger');
  await host.waitForSelector('[data-screen=friends]');
  if (!live) {
    await guests[0].waitForFunction(() => document.querySelectorAll('.player-pill').length >= 1);
  }
  for (const p of [host, ...guests]) await noErrors(p);
  await close(host, ...guests);
}
test('multiplayer: 4 players (same-browser transport), host settings, rounds, reactions, rematch', () => mpFlow(false));
test('multiplayer: unknown room code', async () => {
  const p = await newPage({ ns: 'solo1' });
  await open(p, { mp: 'local', profile: 'solo1' });
  await p.click('[data-testid=nav-friends]');
  await p.fill('[data-testid=code-input]', 'ZZZZ');
  await p.click('[data-testid=join-room]');
  await p.waitForSelector('[data-testid=room-error]', { timeout: 15000 });
  await close(p);
});
if (LIVE) test('multiplayer LIVE: 3 players over Supabase Realtime', () => mpFlow(true));

test('desktop layout 1440x900 has no horizontal overflow', async () => {
  for (const ui of ['en', 'he']) {
    const p = await newPage({ ui, viewport: { width: 1440, height: 900 } });
    await open(p);
    for (const tab of ['home', 'map', 'friends', 'profile', 'settings']) {
      await p.click(`[data-testid=nav-${tab}]`).catch(() => {});
      await p.waitForTimeout(250);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(over <= 0, `${ui}/${tab} overflows by ${over}px`);
      if (tab === 'home') await shot(p, `desktop-home-${ui}`);
    }
    await close(p);
  }
});

test('phone layouts (320px and 390px) have no horizontal overflow in game', async () => {
  for (const [w, sl] of [[320, 'en'], [320, 'he'], [390, 'en']]) {
    const p = await newPage({ sl, viewport: { width: w, height: 640 } });
    await open(p);
    await p.click('[data-testid=mode-practice]');
    await p.click('.sheet .seg >> nth=1 >> button >> nth=2'); // hard
    await p.click('[data-testid=start]');
    await item(p);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(over <= 0, `${w}px ${sl} overflows by ${over}px`);
    if (w === 320) await shot(p, `phone320-hard-${sl}`);
    await close(p);
  }
});

// ---------- run ----------
let failed = 0;
const results = [];
for (const t of T) {
  if (ONLY && !ONLY.some((o) => t.name.toLowerCase().includes(o.toLowerCase()))) continue;
  const t0 = Date.now();
  try { await t.fn(); console.log(`ok   ${t.name} (${Date.now() - t0}ms)`); results.push({ name: t.name, ok: true }); }
  catch (e) {
    failed++; console.log(`FAIL ${t.name}\n     ${e.message.split('\n')[0]}`); results.push({ name: t.name, ok: false, error: e.message });
    if (SHOTS) { let i = 0; for (const p of live) await p.screenshot({ path: `${SHOTS}/FAIL-${t.name.replace(/\W+/g, '_').slice(0, 40)}-${i++}.png` }).catch(() => {}); }
  }
  for (const p of live) await p.context_.close().catch(() => {});
  live.clear();
}
await browser.close();
server?.kill();
if (SHOTS) writeFileSync(`${SHOTS}/results.json`, JSON.stringify(results, null, 1));
console.log(failed ? `\n${failed} failed of ${results.length}` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
