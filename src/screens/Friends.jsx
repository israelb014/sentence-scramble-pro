import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStore, getState } from '../store.js';
import { t } from '../i18n.js';
import { back, nav, setBackGuard } from '../router.js';
import { Icon, REACTIONS } from '../components/icons.jsx';
import { Avatar } from '../components/avatars.jsx';
import { TopBar, Ring, Seg, Confirm, Confetti, toast } from '../components/ui.jsx';
import { Board } from '../components/Board.jsx';
import { Room, MAX_PLAYERS } from '../net/room.js';
import { roomIndices, isRoomCode, scoreSentence, parSeconds } from '../engine.js';
import { resolve } from '../bank.js';
import { roomUrl, isNative, openExternal } from '../platform.js';
import { recordGame } from '../progress.js';
import { sfx } from '../sound.js';

let active = null; // the live Room, kept across re-renders

function useRoomState(room) {
  const [s, setS] = useState(room ? room.s : null);
  useEffect(() => (room ? room.on(setS) : undefined), [room]);
  return s;
}
function useTick(on) {
  const [, setN] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => setN((n) => n + 1), 200); return () => clearInterval(id); }, [on]);
}

export function Friends({ params }) {
  const st = useStore();
  const [room, setRoom] = useState(active);
  const [code, setCode] = useState(params.code || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const me = { id: st.profile.id, name: st.profile.name || t('defaultName'), avatar: st.profile.avatar, ui: st.settings.uiLang };

  const enter = async (kind, c) => {
    if (!navigator.onLine) { setErr(t('offlineMp')); return; }
    setBusy(true); setErr(null);
    const r = new Room(me);
    try {
      if (kind === 'create') await r.create({ lang: st.settings.sentLang, level: 'easy', rounds: 5 });
      else await r.joinCode(c);
      active = r; setRoom(r);
      history.replaceState({ name: 'friends', params: {} }, '');
    } catch (e) {
      setErr(e.message === 'full' ? t('roomFull') : e.message === 'notfound' ? t('roomNotFound') : t('offlineMp'));
    }
    setBusy(false);
  };

  useEffect(() => { if (params.code && isRoomCode(params.code) && !active) enter('join', params.code); }, []);

  const leave = async () => {
    const r = active; active = null; setRoom(null);
    await r?.leave();
  };
  useEffect(() => setBackGuard(() => {
    if (!active) return true;
    setLeaving(true); return false;
  }), [room]);

  if (room) {
    return (
      <>
        <RoomView room={room} onLeave={() => setLeaving(true)} />
        {leaving ? <Confirm title={t('leaveRoom')} body="" confirm={t('quit')} danger onYes={() => { setLeaving(false); leave(); }} onNo={() => setLeaving(false)} /> : null}
      </>
    );
  }

  return (
    <div class="screen" data-screen="friends">
      <TopBar title={t('friends')} />
      <div class="card" style={{ textAlign: 'center', padding: 22 }}>
        <div class="row" style={{ justifyContent: 'center', gap: -8, marginBottom: 12 }}>
          {[3, 7, 11, 5].map((a, i) => <div style={{ marginInlineStart: i ? -10 : 0 }}><Avatar id={a} size={48} round /></div>)}
        </div>
        <div class="h2">{t('friends')}</div>
        <div class="muted small" style={{ margin: '6px 0 16px' }}>{t('friendsDesc')}</div>
        <button class="btn primary block" disabled={busy} onClick={() => enter('create')} data-testid="create-room"><Icon name="plus" />{t('createRoom')}</button>
      </div>
      <div class="section-title">{t('joinRoom')}</div>
      <div class="card flat stack">
        <label class="small muted" for="code" style={{ fontWeight: 700 }}>{t('enterCode')}</label>
        <input id="code" class="input code-input" maxLength={4} value={code} autocomplete="off" autocapitalize="characters" spellcheck={false}
          onInput={(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
          onKeyDown={(e) => { if (e.key === 'Enter' && isRoomCode(code)) enter('join', code); }} data-testid="code-input" />
        <button class="btn block" disabled={busy || !isRoomCode(code)} onClick={() => enter('join', code)} data-testid="join-room"><Icon name="enter" class="flip-rtl" />{t('join')}</button>
      </div>
      {busy ? <div class="empty">{t('connecting')}</div> : null}
      {err ? <div class="empty" role="alert" data-testid="room-error"><Icon name="info" />{err}</div> : null}
    </div>
  );
}

function PlayerPill({ p, prog, react, isHost }) {
  const frac = prog?.done ? 1 : prog?.frac || 0;
  return (
    <div class={`player-pill ${prog?.done ? 'done' : ''}`} data-player={p.name}>
      <div style={{ position: 'relative' }}>
        <Ring value={frac} size={58} stroke={5} color={prog?.done ? 'var(--good)' : 'var(--accent)'}>
          <Avatar id={p.avatar} size={42} round />
        </Ring>
        {react && Date.now() - react.at < 2200 ? <span class="react-bubble" key={react.at}><Icon name={react.icon} /></span> : null}
        {isHost ? <Icon name="crown" size={16} style={{ position: 'absolute', top: -6, insetInlineStart: -2, color: 'var(--accent)' }} /> : null}
      </div>
      <span style={{ maxWidth: 64, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
    </div>
  );
}

function InviteBox({ code }) {
  const url = roomUrl(code);
  const msg = t('inviteMsg', { code, url });
  const enc = encodeURIComponent;
  const canShare = isNative() || !!navigator.share;
  const share = async () => {
    try {
      if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title: t('inviteSubject'), text: msg, dialogTitle: t('invite') }); }
      else await navigator.share({ title: t('inviteSubject'), text: msg });
    } catch { /* cancelled */ }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch { const ta = document.createElement('textarea'); ta.value = url; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    toast(t('linkCopied'), 'copy');
  };
  return (
    <div class="share-grid" style={{ gridTemplateColumns: `repeat(${canShare ? 5 : 4}, 1fr)` }}>
      {canShare ? <button onClick={share}><Icon name="share" />{t('share')}</button> : null}
      <button onClick={copy} data-testid="copy-link"><Icon name="link" />{t('copyLink')}</button>
      <button onClick={() => openExternal(`https://wa.me/?text=${enc(msg)}`)}><Icon name="whatsapp" />{t('whatsapp')}</button>
      <button onClick={() => openExternal(`https://t.me/share/url?url=${enc(url)}&text=${enc(msg.replace(url, '').trim())}`)}><Icon name="telegram" />{t('telegram')}</button>
      <button onClick={() => openExternal(`mailto:?subject=${enc(t('inviteSubject'))}&body=${enc(msg)}`)}><Icon name="mail" />{t('email')}</button>
    </div>
  );
}

function RoomView({ room, onLeave }) {
  const s = useRoomState(room);
  // inside a room the bottom navigation is hidden (leaving goes through the leave button)
  useEffect(() => { document.body.classList.add('in-room'); return () => document.body.classList.remove('in-room'); }, []);
  const st = useStore();
  const isHost = s.hostId === room.me.id;
  const players = useMemo(() => room.sortedPeers().slice(0, MAX_PLAYERS), [s.rev]);
  const [items, setItems] = useState(null);
  const recorded = useRef(false);
  const mySolves = useRef([]);

  useTick(s.phase === 'round' || s.phase === 'roundEnd');

  useEffect(() => {
    if (!s.seed) return;
    resolve(s.settings.lang, roomIndices(s.seed, s.settings.level, s.settings.rounds)).then(setItems);
    mySolves.current = []; recorded.current = false;
  }, [s.seed, s.settings.lang, s.settings.level, s.settings.rounds]);

  useEffect(() => {
    if (s.phase === 'final' && !recorded.current && mySolves.current.length) {
      recorded.current = true;
      const order = Object.entries(s.totals).sort((a, b) => b[1] - a[1]);
      const won = order[0] && order[0][0] === room.me.id && players.length > 1;
      recordGame({ mode: 'friends', lang: s.settings.lang, score: s.totals[room.me.id] || 0, sentences: mySolves.current, mp: { won } });
      sfx('win');
    }
    if (s.phase === 'roundEnd') sfx('pop');
  }, [s.phase]);

  const header = (
    <div class="topbar">
      <button class="icon-btn" onClick={onLeave} aria-label={t('leaveRoom')} data-testid="leave-room"><Icon name="exit" class="flip-rtl" /></button>
      <div class="title">{t('room')} <span class="en num" style={{ letterSpacing: '.12em', color: 'var(--accent)' }} data-testid="room-code">{s.code}</span></div>
      <span class="pill"><Icon name="globe" />{s.settings.lang === 'he' ? 'עברית' : 'English'}</span>
    </div>
  );

  if (s.phase === 'connecting' || s.phase === 'closed') return <div class="screen">{header}<div class="empty">{t('connecting')}</div></div>;

  if (s.phase === 'lobby') {
    return (
      <div class="screen" data-screen="lobby">
        {header}
        <div class="card" style={{ textAlign: 'center' }}>
          <div class="small muted" style={{ fontWeight: 700, marginBottom: 10 }}>{t('roomCode')}</div>
          <div class="code-tiles">{s.code.split('').map((c, i) => <span class="tile en" style={{ '--i': i }}>{c}</span>)}</div>
          <div class="section-title" style={{ marginTop: 18 }}>{t('invite')}</div>
          <InviteBox code={s.code} />
        </div>

        <div class="section-title">{t('players', { n: players.length })}</div>
        <div class="lb">
          {players.map((p, i) => (
            <div class={`lb-row ${p.id === room.me.id ? 'me' : ''}`} style={{ '--i': i }} data-testid="lobby-player">
              <Avatar id={p.avatar} size={40} />
              <div class="grow"><b>{p.name}</b>{p.id === room.me.id ? <span class="tiny muted"> · {t('you')}</span> : null}</div>
              {p.id === s.hostId ? <span class="pill accent"><Icon name="crown" />{t('host')}</span> : <span class="pill">{p.ui === 'he' ? 'עב' : 'EN'}</span>}
            </div>
          ))}
        </div>

        <div class="section-title">{t('settings')}</div>
        <div class="card flat stack">
          <Seg value={s.settings.lang} onChange={(v) => room.setSettings({ lang: v })} label={t('sentenceLang')}
            options={[{ value: 'en', label: 'English', cls: 'en' }, { value: 'he', label: 'עברית', cls: 'he' }]} />
          <Seg value={s.settings.level} onChange={(v) => room.setSettings({ level: v })} label={t('difficulty')}
            options={['easy', 'medium', 'hard', 'mixed'].map((v) => ({ value: v, label: t(v) }))} />
          <div class="row"><span class="small muted" style={{ fontWeight: 700 }}>{t('rounds')}</span>
            <div class="grow"><Seg value={s.settings.rounds} onChange={(v) => room.setSettings({ rounds: v })} label={t('rounds')}
              options={[3, 5, 7, 10].map((v) => ({ value: v, label: String(v) }))} /></div></div>
          {!isHost ? <div style={{ position: 'absolute' }} /> : null}
        </div>
        <div style={{ marginTop: 16 }}>
          {isHost ? (
            <>
              <button class="btn primary block" disabled={players.length < 2} onClick={() => room.startGame()} data-testid="start-game"><Icon name="play" />{t('startGame')}</button>
              {players.length < 2 ? <div class="tiny muted" style={{ textAlign: 'center', marginTop: 8 }}>{t('needTwo')}</div> : null}
            </>
          ) : <div class="empty" data-testid="waiting-host">{t('waitingHost')}</div>}
        </div>
        {!isHost ? <style>{`[data-screen=lobby] .seg { pointer-events: none; opacity: .75 }`}</style> : null}
      </div>
    );
  }

  const strip = (
    <div class="players-strip">
      {players.map((p) => <PlayerPill p={p} prog={s.progress[p.id]?.round === s.round ? s.progress[p.id] : null} react={s.reactions[p.id]} isHost={p.id === s.hostId} />)}
    </div>
  );
  const reactions = (
    <div class="reactions">
      {REACTIONS.map((r) => <button onClick={() => { room.react(r); sfx('pop'); }} aria-label={r} data-testid={`react-${r}`}><Icon name={r} /></button>)}
    </div>
  );

  if (s.phase === 'round') {
    const now = Date.now();
    const item = items?.[s.round];
    if (now < s.startAt || !item) {
      return (
        <div class="screen game" data-screen="mp-countdown">
          {header}{strip}
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
            <div>
              <div class="muted" style={{ fontWeight: 700 }}>{t('roundOf', { a: s.round + 1, b: s.settings.rounds })}</div>
              <div style={{ fontSize: '6rem', fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }} class="num" key={Math.ceil((s.startAt - now) / 1000)}>
                <span style={{ display: 'inline-block', animation: 'pop .4s var(--ease-out)' }}>{Math.max(1, Math.ceil((s.startAt - now) / 1000))}</span>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return <MpRound room={room} s={s} item={item} strip={strip} reactions={reactions} header={header} st={st} onSolve={(r) => { mySolves.current.push(r); }} />;
  }

  // roundEnd / final
  const final = s.phase === 'final';
  const rows = final
    ? players.map((p) => ({ id: p.id, pts: s.totals[p.id] || 0 })).sort((a, b) => b.pts - a.pts)
    : s.roundRes;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const left = Math.max(0, Math.ceil((s.startAt - Date.now()) / 1000));
  return (
    <div class="screen" data-screen={final ? 'mp-final' : 'mp-round-end'}>
      {final ? <Confetti /> : null}
      {header}
      <h1 class="h1" style={{ textAlign: 'center', margin: '6px 0 4px' }}>{final ? t('finalResults') : t('roundResults', { n: s.round + 1 })}</h1>
      {!final ? <div class="muted small" style={{ textAlign: 'center', fontWeight: 700 }}>{t('nextRoundIn', { n: left })}</div> : null}
      {final && rows.length ? (
        <div class="podium">
          {[1, 0, 2].map((k) => rows[k] ? (
            <div class={`step ${k === 0 ? 'first' : ''}`}>
              {k === 0 ? <Icon name="crown" size={28} style={{ color: 'var(--accent)' }} /> : null}
              <Avatar id={byId[rows[k].id]?.avatar ?? 0} size={k === 0 ? 64 : 50} round />
              <b class="small" style={{ textAlign: 'center' }}>{byId[rows[k].id]?.name || '?'}</b>
              <div class="block num" style={{ height: [120, 86, 64][k] }}>{k + 1}</div>
            </div>
          ) : <div />)}
        </div>
      ) : null}
      <div class="lb" style={{ marginTop: 12 }} data-testid="mp-leaderboard">
        {rows.map((r, i) => (
          <div class={`lb-row ${r.id === room.me.id ? 'me' : ''}`} style={{ '--i': i }}>
            <span class={`rank num ${i === 0 ? 'top' : ''}`}>{i + 1}</span>
            <Avatar id={byId[r.id]?.avatar ?? 0} size={36} />
            <div class="grow"><b>{byId[r.id]?.name || '?'}</b>
              {!final ? <div class="tiny muted num">{r.done ? `${(r.timeMs / 1000).toFixed(1)}s` : '—'}</div> : null}</div>
            <div style={{ textAlign: 'end' }}>
              <div class="pts num">{t('pts', { n: (final ? r.pts : r.pts).toLocaleString() })}</div>
              {!final ? <div class="tiny muted num">Σ {(s.totals[r.id] || 0).toLocaleString()}</div> : null}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>{reactions}</div>
      {final ? (
        <div class="stack" style={{ marginTop: 16 }}>
          {isHost ? <button class="btn primary block" onClick={() => room.rematch()} data-testid="rematch"><Icon name="refresh" />{t('rematch')}</button>
            : <div class="empty">{t('waitingHost')}</div>}
          <button class="btn block ghost" onClick={onLeave}><Icon name="exit" class="flip-rtl" />{t('leaveRoom')}</button>
        </div>
      ) : null}
    </div>
  );
}

function MpRound({ room, s, item, strip, reactions, header, st, onSolve }) {
  const mine = s.progress[room.me.id];
  const done = mine?.done && mine.round === s.round;
  const wrong = useRef(0);
  useEffect(() => { wrong.current = 0; }, [s.round]);
  const now = Date.now();
  const total = s.endsAt - s.startAt;
  const left = Math.max(0, s.endsAt - now);
  return (
    <div class="screen game" data-screen="mp-round">
      {header}
      {strip}
      <div class="hud">
        <Ring value={left / total} size={52} stroke={6} color={left < 10000 ? 'var(--bad)' : 'var(--accent)'}><span class="num small">{Math.ceil(left / 1000)}</span></Ring>
        <div><div style={{ fontWeight: 800 }}>{t('roundOf', { a: s.round + 1, b: s.settings.rounds })}</div>
          <div class="tiny muted">{done ? t('waitingOthers') : t('tapWords')}</div></div>
        <div class="score"><b class="num">{(s.totals[room.me.id] || 0) + (done ? mine.pts : 0)}</b><span>{t('score')}</span></div>
      </div>
      <Board
        key={`${s.seed}-${s.round}`}
        item={item}
        hints={1}
        hintsUsed={0}
        locked={left <= 0}
        showTranslation={st.settings.translation}
        points={done ? mine.pts : null}
        onProgress={(f) => { if (!done) room.reportProgress(f, false); }}
        onWrong={() => { wrong.current++; }}
        onSolved={({ ms, wrongChecks, hints }) => {
          const sc = scoreSentence({ level: item.level, seconds: ms / 1000, par: parSeconds(item), wrongChecks, hints, combo: 0 });
          onSolve({ level: item.level, ms, wrong: wrongChecks, hints, points: sc.points });
          room.reportProgress(1, true, sc.points, Math.round(ms), wrongChecks);
        }}
        solvedExtra={<div style={{ marginTop: 'auto', paddingTop: 16 }}><div class="empty" style={{ padding: 8 }}>{t('waitingOthers')}</div></div>}
      />
      <div style={{ marginTop: 12 }}>{reactions}</div>
    </div>
  );
}
