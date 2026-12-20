import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n.js';
import { nav } from '../router.js';
import { Icon } from '../components/icons.jsx';
import { Ring, CountUp, Confetti, Badge } from '../components/ui.jsx';
import { ACHIEVEMENTS } from '../achievements.js';
import { useStore, getState } from '../store.js';
import { xpLevel, CAMPAIGN_LEVELS } from '../engine.js';
import { sfx } from '../sound.js';
import { submitDaily, fetchDaily } from '../net/supabase.js';

export function Results({ params: p }) {
  const s = useStore();
  const [rank, setRank] = useState(null);
  const lv = xpLevel(s.profile.xp);
  const title = p.mode === 'campaign' ? t('levelComplete') : p.mode === 'daily' ? t('dailyComplete') : p.mode === 'survival' || p.mode === 'timeattack' ? t('gameOver') : t('wellDone');
  const acc = p.checks ? p.solved / p.checks : 0;
  const best = p.bests && (p.bests.ta || p.bests.taScore || p.bests.survival);

  useEffect(() => {
    sfx(p.solved ? 'win' : 'lose');
    if (p.stars) [1, 2, 3].slice(0, p.stars).forEach((i) => setTimeout(() => sfx('star'), 350 + i * 260));
    if (p.mode === 'daily' && p.solved) {
      const st = getState();
      (async () => {
        const r = await submitDaily({
          day: p.day, lang: p.lang, player_id: st.profile.id, name: (st.profile.name || t('defaultName')).slice(0, 20),
          avatar: st.profile.avatar, score: p.score, time_ms: Math.max(1000, Math.min(3600000, p.elapsed)), mistakes: Math.min(500, p.mistakes),
        });
        if (r.ok) {
          const b = await fetchDaily(p.day, p.lang, 200);
          const i = b.rows.findIndex((x) => x.player_id === st.profile.id);
          if (i >= 0) setRank(i + 1);
        }
      })();
    }
  }, []);

  const again = () => nav('game', { mode: p.mode, lang: p.lang, level: p.level, n: p.n }, { replace: true });
  const fmt = (ms) => `${(ms / 1000).toFixed(1)}s`;

  return (
    <div class="screen" data-screen="results">
      {p.solved ? <Confetti /> : null}
      <div class="results-head">
        <div class="muted small" style={{ fontWeight: 700 }}>
          {p.mode === 'campaign' ? t('levelN', { n: p.n }) : t({ daily: 'daily', timeattack: 'timeAttack', survival: 'survival', practice: 'practice' }[p.mode])}
          {' · '}{p.lang === 'he' ? 'עברית' : 'English'}
        </div>
        <h1 class="h1" style={{ marginTop: 6 }}>{title}</h1>
        {p.mode === 'campaign' ? (
          <div class="stars-row" aria-label={`${p.stars} / 3`}>
            {[1, 2, 3].map((i) => <Icon name="star" class={i <= p.stars ? 'on' : ''} style={{ animationDelay: `${300 + i * 260}ms` }} />)}
          </div>
        ) : null}
        <div class="big-num" style={{ marginTop: 10 }} data-testid="final-score"><CountUp to={p.score} /></div>
        <div class="muted small" style={{ fontWeight: 700 }}>{t('points')}</div>
        {best ? <div class="pill accent" style={{ marginTop: 10 }}><Icon name="trophy" />{t('newBest')}</div> : null}
        {rank ? <div class="pill accent" style={{ marginTop: 10 }}><Icon name="medal" />{t('rank', { n: rank })}</div> : null}
      </div>

      <div class="grid3" style={{ margin: '14px 0' }}>
        <div class="stat" style={{ display: 'grid', placeItems: 'center', gap: 6 }}>
          <Ring value={acc} size={64} stroke={7} color="var(--good)"><span class="num small">{Math.round(acc * 100)}%</span></Ring>
          <span>{t('accuracy')}</span>
        </div>
        <div class="stat" style={{ display: 'grid', placeItems: 'center', gap: 6 }}>
          <Ring value={p.total ? p.solved / p.total : 1} size={64} stroke={7}><span class="num small">{p.solved}</span></Ring>
          <span>{t('sentences')}</span>
        </div>
        <div class="stat" style={{ display: 'grid', placeItems: 'center', gap: 6 }}>
          <Ring value={Math.min(1, p.bestCombo / 8)} size={64} stroke={7} color="#8fa3ff"><span class="num small">{p.avgMs ? fmt(p.avgMs) : '—'}</span></Ring>
          <span>{t('avgTime')}</span>
        </div>
      </div>

      <div class="card flat" style={{ marginBottom: 14 }}>
        <div class="row between" style={{ marginBottom: 8 }}>
          <b>{t('levelN', { n: lv.level })}</b>
          <span class="pill accent num">{t('xpGained', { n: p.xp })}</span>
        </div>
        <div class="bar"><i style={{ width: `${Math.round(lv.frac * 100)}%` }} /></div>
        <div class="tiny muted" style={{ marginTop: 6 }}>{t('xpToNext', { a: lv.into, b: lv.need, n: lv.level + 1 })}</div>
      </div>

      {p.fresh?.length ? (
        <div class="stack" style={{ marginBottom: 14 }}>
          {p.fresh.map((id, i) => {
            const a = ACHIEVEMENTS.find((x) => x.id === id);
            const [name, desc] = a[s.settings.uiLang] || a.en;
            return (
              <div class="lb-row" style={{ '--i': i }}>
                <Badge a={a} size={48} />
                <div class="grow"><div class="tiny" style={{ color: 'var(--accent)', fontWeight: 800 }}>{t('newAchievement')}</div><b>{name}</b><div class="tiny muted">{desc}</div></div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div class="stack">
        {p.mode === 'campaign' && p.n < CAMPAIGN_LEVELS ? (
          <button class="btn primary block" onClick={() => nav('game', { mode: 'campaign', lang: p.lang, n: p.n + 1 }, { replace: true })} data-testid="next-level">
            {t('nextLevel')}<Icon name="next" class="flip-rtl" />
          </button>
        ) : null}
        <div class="grid2">
          {p.mode !== 'daily' ? <button class={`btn ${p.mode === 'campaign' ? '' : 'primary'}`} onClick={again} data-testid="again"><Icon name="refresh" />{t('playAgain')}</button> : <button class="btn primary" onClick={() => nav('daily', {}, { replace: true })}><Icon name="trophy" />{t('seeBoard')}</button>}
          {p.mode === 'campaign'
            ? <button class="btn" onClick={() => nav('map', { lang: p.lang }, { replace: true })}><Icon name="map" />{t('levelsMap')}</button>
            : <button class="btn" onClick={() => nav('home', {}, { replace: true })} data-testid="home"><Icon name="home" />{t('backHome')}</button>}
        </div>
      </div>
    </div>
  );
}
