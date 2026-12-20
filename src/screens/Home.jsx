import { useState } from 'preact/hooks';
import { useStore, campaignNext, setSetting } from '../store.js';
import { t } from '../i18n.js';
import { nav } from '../router.js';
import { Icon } from '../components/icons.jsx';
import { Avatar } from '../components/avatars.jsx';
import { Ring, Seg, Sheet } from '../components/ui.jsx';
import { xpLevel, utcDay } from '../engine.js';
import { liveStreak } from '../progress.js';
import { useInstallable, promptInstall } from '../update.js';
import { platform, DOWNLOAD_PAGE, openExternal } from '../platform.js';
import { sfx } from '../sound.js';

export function Brand() {
  const words = ['Sentence', 'Scramble'];
  return (
    <div class="brand" aria-label="Sentence Scramble Pro">
      {words.map((w, i) => <span class="tile en" style={{ '--i': i, '--rot': i ? '5deg' : '-6deg' }} aria-hidden="true">{w}</span>)}
      <span class="tile en pro" style={{ '--i': 2, '--rot': '-10deg' }} aria-hidden="true">PRO</span>
    </div>
  );
}

export function LangSeg({ value, onChange }) {
  return (
    <Seg value={value} onChange={onChange} label={t('sentenceLang')} options={[
      { value: 'en', label: 'English', cls: 'en' },
      { value: 'he', label: 'עברית', cls: 'he' },
    ]} />
  );
}

export function SetupSheet({ mode, onClose }) {
  const s = useStore();
  const [lang, setLang] = useState(s.settings.sentLang);
  const [level, setLevel] = useState(mode === 'practice' ? 'easy' : 'mixed');
  const meta = { timeattack: ['bolt', 'timeAttack', 'timeAttackDesc'], survival: ['heart', 'survival', 'survivalDesc'], practice: ['practice', 'practice', 'practiceDesc'] }[mode];
  const start = () => {
    setSetting('sentLang', lang);
    sfx('pop');
    nav('game', { mode, lang, level });
  };
  return (
    <Sheet onClose={onClose} label={t(meta[1])}>
      <div class="stack" style={{ gap: 16 }}>
        <div class="row">
          <div class="mode-card" style={{ minHeight: 0, padding: 0, boxShadow: 'none', background: 'none' }}><div class="ic"><Icon name={meta[0]} /></div></div>
          <div class="grow"><h2 class="h2">{t(meta[1])}</h2><div class="muted small">{t(meta[2])}</div></div>
        </div>
        <div>
          <div class="small muted" style={{ marginBottom: 6, fontWeight: 700 }}>{t('sentenceLang')}</div>
          <LangSeg value={lang} onChange={setLang} />
        </div>
        {mode !== 'survival' ? (
          <div>
            <div class="small muted" style={{ marginBottom: 6, fontWeight: 700 }}>{t('difficulty')}</div>
            <Seg value={level} onChange={setLevel} label={t('difficulty')} options={[
              { value: 'easy', label: t('easy') }, { value: 'medium', label: t('medium') },
              { value: 'hard', label: t('hard') }, { value: 'mixed', label: t('mixed') },
            ]} />
            <div class="tiny muted" style={{ marginTop: 6, textAlign: 'center' }}>
              {level === 'mixed' ? t('words', { a: 4, b: 15 }) : t('words', { easy: { a: 4, b: 6 }, medium: { a: 7, b: 10 }, hard: { a: 11, b: 15 } }[level])}
            </div>
          </div>
        ) : null}
        <button class="btn primary block" onClick={start} data-testid="start"><Icon name="play" />{t('start')}</button>
      </div>
    </Sheet>
  );
}

export function Home() {
  const s = useStore();
  const [setup, setSetup] = useState(null);
  const installable = useInstallable();
  const lv = xpLevel(s.profile.xp);
  const lang = s.settings.sentLang;
  const next = campaignNext(s, lang);
  const started = Object.keys(s.campaign[lang] || {}).length > 0;
  const today = utcDay();
  const dailyDone = !!s.daily.results[`${today}:${lang}`];
  const streak = liveStreak(s, today);
  const web = platform() === 'web';

  return (
    <div class="screen" data-screen="home">
      <div class="row between" style={{ marginBottom: 6 }}>
        <button class="profile-chip" onClick={() => nav('profile')} data-testid="profile-chip">
          <Avatar id={s.profile.avatar} size={40} />
          <div style={{ textAlign: 'start' }}>
            <div style={{ fontWeight: 800, lineHeight: 1.1 }}>{s.profile.name || t('defaultName')}</div>
            <div class="tiny muted" style={{ fontWeight: 700 }}>{t('levelN', { n: lv.level })}</div>
          </div>
          <Ring value={lv.frac} size={34} stroke={4}><span class="tiny num">{lv.level}</span></Ring>
        </button>
        <span class={`pill ${streak ? 'accent' : ''}`} title={t('streakDays', { n: streak })}>
          <Icon name="flame" /><span class="num">{streak}</span>
        </span>
      </div>

      <Brand />
      <p class="muted" style={{ margin: '4px 2px 18px', fontWeight: 600 }}>{t('tagline')}</p>

      <button class="hero-play" onClick={() => { sfx('pop'); nav('game', { mode: 'campaign', lang, n: next }); }} data-testid="campaign-play">
        <div class="row" style={{ gap: 8, marginBottom: 10 }}>
          <span class="pill" style={{ background: 'rgba(43,26,0,.12)', color: 'var(--accent-ink)' }}><Icon name="map" />{t('campaign')}</span>
          <span class="pill" style={{ background: 'rgba(43,26,0,.12)', color: 'var(--accent-ink)' }}><Icon name="globe" />{lang === 'he' ? 'עברית' : 'English'}</span>
        </div>
        <div class="h1" style={{ fontSize: '1.7rem', maxWidth: '70%' }}>{started ? t('continueCampaign') : t('startCampaign')}</div>
        <div style={{ fontWeight: 700, marginTop: 6, opacity: .8 }}>{t('campaignLevel', { n: next })}</div>
        <div class="deco" aria-hidden="true"><span>{lang === 'he' ? 'מילה' : 'word'}</span><span>{lang === 'he' ? 'משפט' : 'order'}</span></div>
      </button>

      <button class="card daily-card" style={{ marginTop: 14 }} onClick={() => nav('daily')} data-testid="daily-card">
        <Ring value={dailyDone ? 1 : 0} size={58} stroke={6} color="var(--good)"><Icon name={dailyDone ? 'check' : 'calendar'} size={24} /></Ring>
        <div class="grow">
          <div class="h3">{t('daily')}</div>
          <div class="small muted">{dailyDone ? t('dailyDone') : t('dailyDesc')}</div>
        </div>
        {streak ? <span class="pill accent"><Icon name="flame" />{streak}</span> : <Icon name="next" class="flip-rtl" style={{ color: 'var(--faint)' }} />}
      </button>

      <div class="section-title">{t('modes')}</div>
      <div class="grid2 modes-grid">
        <button class="mode-card" onClick={() => setSetup('timeattack')} data-testid="mode-timeattack">
          <div class="ic"><Icon name="bolt" /></div><div class="h3">{t('timeAttack')}</div><div class="small">{t('timeAttackDesc')}</div>
        </button>
        <button class="mode-card" onClick={() => setSetup('survival')} data-testid="mode-survival">
          <div class="ic" style={{ color: 'var(--bad)' }}><Icon name="heartFill" /></div><div class="h3">{t('survival')}</div><div class="small">{t('survivalDesc')}</div>
        </button>
        <button class="mode-card" onClick={() => setSetup('practice')} data-testid="mode-practice">
          <div class="ic" style={{ color: 'var(--good)' }}><Icon name="practice" /></div><div class="h3">{t('practice')}</div><div class="small">{t('practiceDesc')}</div>
        </button>
        <button class="mode-card" onClick={() => nav('friends')} data-testid="mode-friends">
          <div class="ic" style={{ color: '#8fa3ff' }}><Icon name="users" /></div><div class="h3">{t('friends')}</div><div class="small">{t('friendsDesc')}</div>
        </button>
      </div>

      {web ? (
        <div class="row" style={{ marginTop: 18, gap: 10 }}>
          {installable ? <button class="btn sm grow" onClick={promptInstall} data-testid="install"><Icon name="install" />{t('installApp')}</button> : null}
          <button class="btn sm ghost grow" onClick={() => openExternal(DOWNLOAD_PAGE)}><Icon name="download" />{t('getApp')}</button>
        </div>
      ) : null}

      {setup ? <SetupSheet mode={setup} onClose={() => setSetup(null)} /> : null}
    </div>
  );
}
