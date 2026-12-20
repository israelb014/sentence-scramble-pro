import { useEffect, useState } from 'preact/hooks';
import { useStore, setSetting } from '../store.js';
import { t } from '../i18n.js';
import { nav, back } from '../router.js';
import { Icon } from '../components/icons.jsx';
import { Avatar } from '../components/avatars.jsx';
import { TopBar, Ring } from '../components/ui.jsx';
import { LangSeg } from './Home.jsx';
import { utcDay } from '../engine.js';
import { liveStreak } from '../progress.js';
import { fetchDaily } from '../net/supabase.js';

function untilMidnight() {
  const n = new Date(); const m = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
  const s = Math.max(0, Math.floor((m - n.getTime()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function Daily() {
  const s = useStore();
  const [lang, setLang] = useState(s.settings.sentLang);
  const [board, setBoard] = useState({ loading: true, rows: [] });
  const [clock, setClock] = useState(untilMidnight());
  const day = utcDay();
  const mine = s.daily.results[`${day}:${lang}`];
  const streak = liveStreak(s, day);

  useEffect(() => { const id = setInterval(() => setClock(untilMidnight()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => {
    setBoard({ loading: true, rows: [] });
    let dead = false;
    fetchDaily(day, lang).then((r) => { if (!dead) setBoard(r); });
    return () => { dead = true; };
  }, [lang]);

  return (
    <div class="screen" data-screen="daily">
      <TopBar title={t('daily')} onBack={() => back()} />
      <LangSeg value={lang} onChange={(l) => { setLang(l); setSetting('sentLang', l); }} />

      <div class="card" style={{ marginTop: 14, textAlign: 'center' }}>
        <div class="row" style={{ justifyContent: 'center', gap: 18 }}>
          <Ring value={Math.min(1, streak / 7)} size={92} stroke={9} color="var(--accent)">
            <span><Icon name="flame" size={22} style={{ margin: '0 auto', color: 'var(--accent)' }} /><span class="num" style={{ fontSize: '1.3rem' }}>{streak}</span></span>
          </Ring>
          <div style={{ textAlign: 'start' }}>
            <div class="h2">{streak ? t('streakDays', { n: streak }) : t('noStreak')}</div>
            <div class="small muted">{new Date().toLocaleDateString(s.settings.uiLang === 'he' ? 'he-IL' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
            <div class="tiny muted num" style={{ marginTop: 4 }}>{t('resetsIn', { t: clock })}</div>
          </div>
        </div>
        {mine ? (
          <div style={{ marginTop: 16 }}>
            <div class="small muted" style={{ fontWeight: 700 }}>{t('yourResult')}</div>
            <div class="big-num num">{mine.score.toLocaleString()}</div>
            <div class="small muted num">{(mine.ms / 1000).toFixed(1)}s</div>
          </div>
        ) : (
          <button class="btn primary block" style={{ marginTop: 16 }} onClick={() => nav('game', { mode: 'daily', lang, day })} data-testid="daily-play">
            <Icon name="play" />{t('dailyPlay')}
          </button>
        )}
      </div>

      <div class="section-title"><span>{t('leaderboard')}</span><Icon name="trophy" style={{ color: 'var(--accent)' }} /></div>
      <div class="lb" data-testid="leaderboard">
        {board.loading ? <div class="empty">{t('connecting')}</div>
          : board.offline ? <div class="empty"><Icon name="wifiOff" />{t('boardOffline')}</div>
          : board.unavailable || board.error ? <div class="empty"><Icon name="info" />{t('boardUnavailable')}</div>
          : !board.rows.length ? <div class="empty"><Icon name="trophy" />{t('noScoresYet')}</div>
          : board.rows.map((r, i) => (
            <div class={`lb-row ${r.player_id === s.profile.id ? 'me' : ''}`} style={{ '--i': Math.min(i, 12) }}>
              <span class={`rank num ${i < 3 ? 'top' : ''}`}>{i < 3 ? <Icon name="crown" size={18} style={{ margin: '0 auto', opacity: 1 - i * 0.25 }} /> : i + 1}</span>
              <Avatar id={r.avatar} size={36} />
              <div class="grow"><b>{r.name}</b><div class="tiny muted num">{(r.time_ms / 1000).toFixed(1)}s</div></div>
              <span class="pts num">{r.score.toLocaleString()}</span>
            </div>
          ))}
      </div>
    </div>
  );
}
