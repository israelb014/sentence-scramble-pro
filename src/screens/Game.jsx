// Single-player runner: campaign, daily, time attack, survival, practice.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Board } from '../components/Board.jsx';
import { Icon } from '../components/icons.jsx';
import { Ring, Confirm } from '../components/ui.jsx';
import { t } from '../i18n.js';
import { nav, back, setBackGuard } from '../router.js';
import { useStore } from '../store.js';
import { resolve, picker } from '../bank.js';
import {
  campaignIndices, campaignLevel, dailyIndices, utcDay, parSeconds, scoreSentence, starsFor,
  survivalSeconds, survivalLevel,
} from '../engine.js';
import { recordGame } from '../progress.js';
import { sfx, buzz } from '../sound.js';

const TA_SECONDS = 60;
const HINTS = { campaign: 3, daily: 2, timeattack: 3, survival: 3, practice: Infinity };

function useNow(active) {
  const [now, setNow] = useState(performance.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function Game({ params }) {
  const { mode, lang } = params;
  const s = useStore();
  const [list, setList] = useState(null); // fixed list (campaign/daily)
  const [item, setItem] = useState(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('loading'); // loading | play | solved | reveal | over
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [last, setLast] = useState(null);
  const [quit, setQuit] = useState(false);
  const [progress, setProgress] = useState(0);
  const results = useRef([]);
  const pick = useRef(null);
  const t0 = useRef(0); // game start
  const s0 = useRef(0); // sentence start
  const deadline = useRef(0);
  const over = useRef(false);
  const lastTick = useRef(0);
  const now = useNow(phase === 'play' || phase === 'solved' || phase === 'reveal');

  const level = params.level || 'mixed';
  const cl = mode === 'campaign' ? campaignLevel(params.n) : null;

  // load sentences
  useEffect(() => {
    let dead = false;
    (async () => {
      if (mode === 'campaign') {
        const l = await resolve(lang, campaignIndices(lang, params.n));
        if (dead) return; setList(l); start(l[0]);
      } else if (mode === 'daily') {
        const l = await resolve(lang, dailyIndices(lang, params.day || utcDay()));
        if (dead) return; setList(l); start(l[0]);
      } else {
        pick.current = picker(lang);
        const first = await pick.current(mode === 'survival' ? survivalLevel(0) : level);
        if (dead) return; start(first);
      }
    })();
    return () => { dead = true; };
  }, []);

  function start(first) {
    t0.current = performance.now();
    if (mode === 'timeattack') deadline.current = t0.current + TA_SECONDS * 1000;
    begin(first, 0);
  }
  function begin(it, k) {
    setItem(it); setIdx(k); setPhase('play'); setProgress(0);
    s0.current = performance.now();
    if (mode === 'survival') deadline.current = s0.current + survivalSeconds(it, k) * 1000;
  }

  const total = list ? list.length : null;
  const scored = mode !== 'practice';

  // timers
  useEffect(() => {
    if (over.current || phase !== 'play') return;
    if (mode === 'timeattack' || mode === 'survival') {
      const left = deadline.current - now;
      if (left <= 5000 && left > 0 && Math.ceil(left / 1000) !== lastTick.current) { lastTick.current = Math.ceil(left / 1000); sfx('tick'); }
      if (left <= 0) {
        if (mode === 'timeattack') finish();
        else loseLife(true);
      }
    }
  }, [now]);

  async function advance() {
    const k = idx + 1;
    if (list) {
      if (k >= list.length) return finish();
      begin(list[k], k);
    } else {
      const lv = mode === 'survival' ? survivalLevel(k) : level;
      begin(await pick.current(lv), k);
    }
  }

  function onSolved({ ms, wrongChecks, hints }) {
    const par = parSeconds(item);
    const sc = scored ? scoreSentence({ level: item.level, seconds: ms / 1000, par, wrongChecks, hints, combo }) : { points: 0, perfect: wrongChecks === 0 && hints === 0 };
    const nextCombo = sc.perfect ? combo + 1 : 0;
    if (scored && nextCombo >= 2) setTimeout(() => sfx('combo'), 250);
    setCombo(nextCombo);
    setScore((x) => x + sc.points);
    setLast({ ...sc, combo: nextCombo });
    results.current.push({ level: item.level, ms, wrong: wrongChecks, hints, points: sc.points });
    setPhase('solved');
    if (mode === 'timeattack' || mode === 'survival') setTimeout(() => { if (!over.current) advance(); }, mode === 'timeattack' ? 650 : 900);
  }

  function onWrong() {
    setCombo(0);
    if (mode === 'survival') loseLife(false);
  }

  function loseLife(timeout) {
    const left = lives - 1;
    setLives(left);
    buzz('wrong');
    if (timeout) {
      sfx('wrong');
      setPhase('reveal');
      setTimeout(() => { if (left <= 0) finish(); else advance(); }, 1700);
    } else if (left <= 0) {
      setPhase('reveal');
      setTimeout(finish, 1500);
    }
  }

  function finish() {
    if (over.current) return;
    over.current = true;
    setPhase('over');
    const sentences = results.current;
    const elapsed = performance.now() - t0.current;
    const mistakes = sentences.reduce((a, x) => a + x.wrong + x.hints, 0);
    const sum = { mode, lang, score: scored ? scoreTotal() : 0, sentences };
    let stars = 0;
    if (mode === 'campaign') {
      const par = list.reduce((a, it) => a + parSeconds(it), 0);
      stars = starsFor({ seconds: elapsed / 1000, par, mistakes });
      sum.campaign = { n: params.n, stars };
    }
    if (mode === 'daily') sum.daily = { day: params.day || utcDay(), ms: Math.round(elapsed) };
    const rec = recordGame(sum);
    nav('results', {
      mode, lang, level, n: params.n, day: sum.daily?.day, score: sum.score, stars,
      solved: sentences.length, total: total ?? sentences.length, elapsed: Math.round(elapsed), mistakes,
      checks: sentences.length + sentences.reduce((a, x) => a + x.wrong, 0),
      bestCombo: sentences.reduce((m, x, i, arr) => { let r = 0; for (let j = i; j < arr.length && arr[j].wrong === 0 && arr[j].hints === 0; j++) r++; return Math.max(m, r); }, 0),
      avgMs: sentences.length ? Math.round(sentences.reduce((a, x) => a + x.ms, 0) / sentences.length) : 0,
      ...rec,
    }, { replace: true });
  }
  // score from results (state updates may lag behind the last solve)
  const scoreTotal = () => results.current.reduce((a, x) => a + x.points, 0);

  // back button / Escape: confirm leaving a scored game; practice just records and leaves
  const leave = () => {
    if (mode === 'practice') {
      over.current = true;
      if (results.current.length) recordGame({ mode, lang, score: 0, sentences: results.current });
      back();
      return;
    }
    over.current = true; back();
  };
  useEffect(() => setBackGuard(() => {
    if (over.current) return true;
    if (mode === 'practice') { leave(); return true; }
    setQuit(true); return false;
  }), [idx, mode]);

  if (!item) return <div class="screen game" data-screen="game"><div class="empty">…</div></div>;

  // HUD values
  let ring = null;
  if (mode === 'timeattack') {
    const left = Math.max(0, deadline.current - now) / 1000;
    ring = <Ring value={left / TA_SECONDS} size={56} stroke={6} color={left < 10 ? 'var(--bad)' : 'var(--accent)'} class={left < 6 ? 'timer-low' : ''}><span class="num">{Math.ceil(left)}</span></Ring>;
  } else if (mode === 'survival') {
    const full = survivalSeconds(item, idx);
    const left = phase === 'play' ? Math.max(0, deadline.current - now) / 1000 : 0;
    ring = <Ring value={left / full} size={56} stroke={6} color={left < full * 0.3 ? 'var(--bad)' : 'var(--accent)'} class={left < 4 && phase === 'play' ? 'timer-low' : ''}><span class="num">{Math.ceil(left)}</span></Ring>;
  } else if (mode !== 'practice') {
    const el = phase === 'play' ? (now - s0.current) / 1000 : (results.current.at(-1)?.ms || 0) / 1000;
    const par = parSeconds(item);
    ring = <Ring value={Math.min(1, el / par)} size={56} stroke={6} color={el > par ? 'var(--bad)' : 'var(--good)'}><span class="num small">{Math.floor(el)}s</span></Ring>;
  } else {
    ring = <Ring value={progress} size={56} stroke={6} color="var(--good)"><Icon name="infinity" size={22} /></Ring>;
  }

  const title = mode === 'campaign' ? t('levelN', { n: params.n }) : t({ daily: 'daily', timeattack: 'timeAttack', survival: 'survival', practice: 'practice' }[mode]);
  const isLast = list && idx + 1 >= list.length;

  return (
    <div class="screen game" data-screen="game" data-mode={mode}>
      <div class="hud">
        <button class="icon-btn" onClick={() => (mode === 'practice' ? leave() : setQuit(true))} aria-label={t('quit')} data-testid="quit"><Icon name="close" /></button>
        {ring}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
          <div class="tiny muted" style={{ fontWeight: 700 }}>
            {total ? t('sentenceOf', { a: idx + 1, b: total }) : mode === 'practice' ? `${t(level)} · ${results.current.length} ${t('solved')}` : `${t('sentences')}: ${results.current.length}`}
          </div>
          {combo >= 2 && scored ? <span class="combo" key={combo}><Icon name="flame" size={14} />{t('combo', { n: combo })}</span> : null}
        </div>
        {mode === 'survival' ? (
          <div class="lives" aria-label={`${t('lives')}: ${lives}`} style={{ marginInlineStart: 'auto' }}>
            {[0, 1, 2].map((i) => <Icon name="heartFill" class={i < lives ? '' : 'lost'} />)}
          </div>
        ) : null}
        {scored ? (
          <div class="score" style={mode === 'survival' ? { marginInlineStart: 8 } : undefined}>
            <b class="num" data-testid="score">{score.toLocaleString()}</b><span>{t('score')}</span>
          </div>
        ) : null}
      </div>

      {total ? <div class="pips">{list.map((_, i) => <i class={i < idx || (i === idx && phase === 'solved') ? 'done' : i === idx ? 'now' : ''} />)}</div> : null}

      <Board
        key={`${idx}-${item.index}`}
        item={item}
        onSolved={onSolved}
        onWrong={onWrong}
        onProgress={setProgress}
        onSolvedEnter={mode === 'timeattack' || mode === 'survival' ? null : advance}
        onHint={() => setHintsUsed((h) => h + 1)}
        hints={HINTS[mode]}
        hintsUsed={mode === 'practice' ? 0 : hintsUsed}
        locked={phase === 'reveal' || phase === 'over'}
        revealed={phase === 'reveal'}
        showTranslation={s.settings.translation}
        points={scored && phase === 'solved' ? last?.points : null}
        solvedExtra={
          mode === 'timeattack' || mode === 'survival' ? <div style={{ flex: 1 }} /> : (
            <div style={{ marginTop: 'auto', paddingTop: 16 }}>
              {last && scored ? (
                <div class="row" style={{ justifyContent: 'center', gap: 8, marginBottom: 12 }}>
                  <span class="pill good"><Icon name="check" />{last.perfect ? t('perfect') : t('correct')}</span>
                  {last.speed ? <span class="pill accent"><Icon name="bolt" />+{last.speed}</span> : null}
                  {last.mult > 1 ? <span class="pill accent"><Icon name="flame" />x{last.mult}</span> : null}
                </div>
              ) : null}
              <button class="btn primary block" onClick={advance} autoFocus data-testid="next">
                {isLast ? t('done') : t('next')}<Icon name="next" class="flip-rtl" />
              </button>
            </div>
          )
        }
      />
      {phase === 'reveal' ? <div class="pill" style={{ alignSelf: 'center', marginTop: 10, color: 'var(--bad)' }}><Icon name="clock" />{lives <= 0 ? t('gameOver') : t('timeUp')}</div> : null}

      {quit ? (
        <Confirm title={t('quitTitle')} body={t('quitBody')} confirm={t('quit')} danger
          onYes={() => { setQuit(false); leave(); }} onNo={() => setQuit(false)} />
      ) : null}
    </div>
  );
}
