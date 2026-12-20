// One sentence on the board: tap to place, tap a placed word to send it back, drag to reorder,
// hint / shuffle / undo / check, keyboard play. Reports to the parent through callbacks.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { makeTiles, isCorrect, wrongPositions, hintStep, progressOf, shuffleInPlace } from '../engine.js';
import { Icon } from './icons.jsx';
import { Portal } from './ui.jsx';
import { sfx, buzz } from '../sound.js';
import { t } from '../i18n.js';

const normWord = (w) => w.toLocaleLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

export function Board({
  item, onSolved, onWrong, onProgress, onHint, hints = Infinity, hintsUsed = 0,
  locked = false, showTranslation = true, solvedExtra, points, revealed, onSolvedEnter,
}) {
  const rtl = item.lang === 'he';
  const [tiles, setTiles] = useState(() => makeTiles(item));
  const [placed, setPlacedState] = useState([]); // tile ids
  const [hist, setHistState] = useState([]);
  // refs mirror the latest state so fast input (keyboard, quick taps) never acts on a stale render
  const R = useRef({ placed: [], hist: [], typed: '' });
  const setPlaced = (v) => { R.current.placed = v; setPlacedState(v); };
  const setHist = (v) => { R.current.hist = v; setHistState(v); };
  const [wrong, setWrong] = useState(null); // indexes
  const [shake, setShake] = useState(0);
  const [solved, setSolved] = useState(false);
  const [dropId, setDropId] = useState(null);
  const [hinted, setHinted] = useState(null);
  const [drag, setDrag] = useState(null); // {id, x, y, from:'pool'|'answer', insert}
  const [typed, setTypedState] = useState('');
  const setTyped = (v) => { R.current.typed = v; setTypedState(v); };
  const stats = useRef({ wrong: 0, hints: 0, t0: performance.now() });
  const answerRef = useRef();
  const typedTimer = useRef();

  // automated tests read the current sentence (only when the browser is driven by WebDriver/Playwright)
  if (navigator.webdriver) window.__sspItem = item;

  // Parents key <Board> by sentence, so a new sentence is a fresh mount (no reset effect: it would race with the first keystroke).

  const byId = useMemo(() => Object.fromEntries(tiles.map((x) => [x.id, x])), [tiles]);
  const placedWords = placed.map((id) => byId[id]?.w);
  const pool = tiles.filter((x) => !placed.includes(x.id));
  const full = placed.length === tiles.length;

  useEffect(() => { onProgress?.(progressOf(item, placedWords)); }, [placed]);

  const commit = (next, sound = 'place') => {
    setHist([...R.current.hist.slice(-60), R.current.placed]);
    setPlaced(next); setWrong(null);
    if (sound) sfx(sound);
  };
  const place = (id, at) => {
    if (locked || solved || R.current.solved) return;
    const next = R.current.placed.filter((x) => x !== id);
    next.splice(at ?? next.length, 0, id);
    setDropId(id); buzz('light');
    commit(next);
  };
  const unplace = (id) => {
    if (locked || solved || R.current.solved) return;
    commit(R.current.placed.filter((x) => x !== id), 'back');
  };
  const undo = () => {
    const h = R.current.hist;
    if (locked || solved || R.current.solved || !h.length) return;
    setPlaced(h[h.length - 1]); setHist(h.slice(0, -1)); setWrong(null); sfx('back');
  };
  const shuffle = () => {
    if (locked || solved || R.current.solved) return;
    const pl = R.current.placed;
    setTiles((ts) => [...ts.filter((x) => pl.includes(x.id)), ...shuffleInPlace(ts.filter((x) => !pl.includes(x.id)))]);
    sfx('shuffle'); buzz('light');
  };
  const hint = () => {
    if (locked || solved || R.current.solved || hintsUsed >= hints) return;
    const cur = R.current.placed;
    const step = hintStep(item, cur.map((id) => byId[id]?.w));
    if (!step) return;
    const keep = cur.slice(0, step.keep);
    const cand = tiles.find((x) => !keep.includes(x.id) && x.w === step.word);
    if (!cand) return;
    stats.current.hints++;
    setHinted(cand.id); setTimeout(() => setHinted(null), 2100);
    setDropId(cand.id);
    commit([...keep, cand.id], 'hint');
    onHint?.();
  };
  const check = () => {
    const words = R.current.placed.map((id) => byId[id]?.w);
    if (locked || solved || R.current.solved || words.length !== tiles.length) return;
    if (isCorrect(item, words)) {
      R.current.solved = true;
      setSolved(true); sfx('correct'); buzz('success');
      const ms = performance.now() - stats.current.t0;
      onSolved?.({ ms, seconds: ms / 1000, wrongChecks: stats.current.wrong, hints: stats.current.hints });
    } else {
      stats.current.wrong++;
      setWrong(wrongPositions(item, words)); setShake((k) => k + 1);
      sfx('wrong'); buzz('wrong');
      onWrong?.();
    }
  };

  // When the parent reveals the answer (survival timeout), show the correct order.
  useEffect(() => {
    if (!revealed) return;
    const order = item.t.trim().split(/\s+/);
    const used = new Set(); const ids = [];
    order.forEach((w) => { const x = tiles.find((tt) => tt.w === w && !used.has(tt.id)); if (x) { used.add(x.id); ids.push(x.id); } });
    setPlaced(ids); setWrong(null);
  }, [revealed]);

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e) => {
      const typed = R.current.typed;
      const pool = tiles.filter((x) => !R.current.placed.includes(x.id));
      const full = R.current.placed.length === tiles.length;
      if (document.querySelector('[role=dialog]') || e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (solved || R.current.solved) { if (e.key === 'Enter' && onSolvedEnter) { e.preventDefault(); onSolvedEnter(); } return; }
      if (document.querySelector('[role=dialog]')) return;
      if (e.key === 'Enter') { e.preventDefault(); if (full) check(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); if (typed) setTyped(''); else undo(); return; }
      if (e.key === 'Escape') { setTyped(''); return; }
      if (e.key.length !== 1 || locked || solved) return;
      if (e.key === ' ') {
        e.preventDefault();
        const c = typed && (pool.find((x) => normWord(x.w) === typed) || pool.find((x) => normWord(x.w).startsWith(typed)));
        if (c) { place(c.id); setTyped(''); }
        return;
      }
      const ch = e.key.toLocaleLowerCase();
      if (!/[\p{L}\p{N}']/u.test(ch)) return;
      e.preventDefault();
      const next = typed + ch;
      const cands = pool.filter((x) => normWord(x.w).startsWith(next));
      if (!cands.length) { sfx('tap'); setTyped(''); return; }
      const words = new Set(cands.map((x) => normWord(x.w)));
      // only one distinct word starts like this, or the typed text is a complete word: place it
      const exact = cands.find((x) => normWord(x.w) === next);
      if (words.size === 1 || (exact && ![...words].some((w) => w !== next && w.startsWith(next)))) {
        place((exact || cands[0]).id); setTyped(''); return;
      }
      setTyped(next);
      clearTimeout(typedTimer.current); typedTimer.current = setTimeout(() => setTyped(''), 1600);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---------- drag & drop (pointer events) ----------
  const insertIndexAt = (x, y, exceptId) => {
    const els = [...answerRef.current.querySelectorAll('[data-placed]')].filter((el) => +el.dataset.id !== exceptId);
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (y < r.top - 6) return i;
      if (y <= r.bottom + 6) {
        const mid = r.left + r.width / 2;
        if (rtl ? x > mid : x < mid) return i;
      }
    }
    return els.length;
  };
  const overAnswer = (x, y) => {
    const r = answerRef.current.getBoundingClientRect();
    return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 20 && y <= r.bottom + 20;
  };
  const onPointerDown = (e, id, from) => {
    if (locked || solved || R.current.solved || (e.button !== undefined && e.button !== 0)) return;
    const sx = e.clientX, sy = e.clientY;
    let dragging = false;
    const el = e.currentTarget;
    el.classList.add('pressed');
    const move = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 8) { dragging = true; el.classList.remove('pressed'); }
      if (dragging) {
        ev.preventDefault();
        const over = overAnswer(ev.clientX, ev.clientY);
        setDrag({ id, x: ev.clientX, y: ev.clientY, from, over, insert: over ? insertIndexAt(ev.clientX, ev.clientY, id) : null });
      }
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.classList.remove('pressed');
      if (!dragging) { from === 'pool' ? place(id) : unplace(id); return; }
      const over = overAnswer(ev.clientX, ev.clientY);
      setDrag(null);
      if (over) {
        const idx = insertIndexAt(ev.clientX, ev.clientY, id);
        place(id, idx);
      } else if (from === 'answer') unplace(id);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const tileClass = (x, i, where) => [
    'tile', rtl ? 'he' : 'en',
    dropId === x.id && where === 'answer' ? 'drop' : '',
    wrong && where === 'answer' && wrong.includes(i) ? 'wrong' : '',
    solved && where === 'answer' ? 'right solved' : '',
    hinted === x.id ? 'hinted' : '',
    drag?.id === x.id ? 'ghosted' : '',
  ].join(' ');

  const answerItems = [];
  const visiblePlaced = placed.filter((id) => !(drag && drag.id === id));
  visiblePlaced.forEach((id, i) => {
    if (drag?.over && drag.insert === i) answerItems.push(<span class="slot-gap" key="gap" />);
    const x = byId[id];
    const realIndex = placed.indexOf(id);
    answerItems.push(
      <button key={x.id} data-placed data-id={x.id} class={tileClass(x, realIndex, 'answer')} style={{ '--i': i }}
        onPointerDown={(e) => onPointerDown(e, x.id, 'answer')} onAnimationEnd={() => dropId === x.id && setDropId(null)}
        aria-label={`${x.w}`}>{x.w}</button>,
    );
  });
  if (drag?.over && drag.insert >= visiblePlaced.length) answerItems.push(<span class="slot-gap" key="gap" />);
  if (drag) {
    const x = byId[drag.id];
    // keep the dragged tile in the DOM (hidden) so pointer capture stays valid
    if (placed.includes(drag.id)) answerItems.push(<span key={x.id} class={tileClass(x, -1, 'answer')} style={{ position: 'absolute', opacity: 0 }}>{x.w}</span>);
  }

  return (
    <div class="board" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={{ position: 'relative' }}>
        <div
          ref={answerRef}
          class={`answer ${solved ? 'glow' : ''} ${drag?.over ? 'dragover' : ''} ${shake && wrong ? 'shake' : ''}`}
          key={`ans-${shake}`}
          dir={rtl ? 'rtl' : 'ltr'}
          lang={item.lang}
          data-testid="answer"
        >
          {!placed.length && !drag ? <div class="placeholder">{t('tapWords')}</div> : null}
          {answerItems}
        </div>
        {solved && points != null ? <div class="float-points num" key="fp">+{points}</div> : null}
      </div>

      {solved && showTranslation && item.tr ? (
        <div class="translation" dir={item.lang === 'he' ? 'ltr' : 'rtl'} lang={item.lang === 'he' ? 'en' : 'he'} data-testid="translation">
          <Icon name="translate" /><span class={item.lang === 'he' ? 'en' : 'he'}>{item.tr}</span>
        </div>
      ) : null}

      {!solved ? (
        <div class="pool" dir={rtl ? 'rtl' : 'ltr'} lang={item.lang} data-testid="pool">
          {pool.map((x) => {
            const hl = typed && normWord(x.w).startsWith(typed);
            return (
              <button key={x.id} data-id={x.id} class={tileClass(x, -1, 'pool')} style={hl ? { boxShadow: '0 5px 0 var(--accent-edge), 0 0 0 3px var(--accent)' } : undefined}
                onPointerDown={(e) => onPointerDown(e, x.id, 'pool')} aria-label={x.w}>{x.w}</button>
            );
          })}
        </div>
      ) : solvedExtra}

      {drag ? <Portal><div class={`tile tile-drag ${rtl ? 'he' : 'en'}`} style={{ left: drag.x, top: drag.y }}>{byId[drag.id]?.w}</div></Portal> : null}

      {!solved ? (
        <>
          <div class="actions">
            <button class="icon-act" onClick={hint} disabled={locked || hintsUsed >= hints} aria-label={t('hint')} title={t('hint')} data-testid="hint">
              <Icon name="bulb" />
              {hints !== Infinity ? <span class="badge num">{Math.max(0, hints - hintsUsed)}</span> : null}
            </button>
            <button class="icon-act" onClick={shuffle} disabled={locked} aria-label={t('shuffle')} title={t('shuffle')}><Icon name="shuffle" /></button>
            <button class="icon-act" onClick={undo} disabled={locked || !hist.length} aria-label={t('undo')} title={t('undo')}><Icon name="undo" class="flip-rtl" /></button>
            <button class={`btn ${full ? 'good' : ''}`} onClick={check} disabled={locked || !full} data-testid="check">
              <Icon name="check" />{t('check')}
            </button>
          </div>
          <div class="kbd-help">{t('kbdHelp')}</div>
        </>
      ) : null}
    </div>
  );
}
