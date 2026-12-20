import { useState } from 'preact/hooks';
import { useStore, setState, campaignStars } from '../store.js';
import { t } from '../i18n.js';
import { Icon } from '../components/icons.jsx';
import { Avatar, AVATAR_COUNT } from '../components/avatars.jsx';
import { Ring, Badge, Sheet, TopBar } from '../components/ui.jsx';
import { ACHIEVEMENTS } from '../achievements.js';
import { xpLevel } from '../engine.js';
import { nav } from '../router.js';

export function ProfileEditor({ onClose, first }) {
  const s = useStore();
  const [name, setName] = useState(s.profile.name);
  const [avatar, setAvatar] = useState(s.profile.avatar);
  const save = () => {
    setState((x) => { x.profile.name = name.trim().slice(0, 20); x.profile.avatar = avatar; if (first) x.onboarded = true; return x; });
    onClose?.();
  };
  return (
    <Sheet onClose={first ? null : onClose} label={t('profile')}>
      <div class="stack" style={{ gap: 14 }}>
        {first ? <h2 class="h1">{t('welcome')}</h2> : <h2 class="h2">{t('profile')}</h2>}
        <label class="small muted" style={{ fontWeight: 700 }} for="pname">{first ? t('whatsYourName') : t('playerName')}</label>
        <input id="pname" class="input" value={name} maxLength={20} placeholder={t('defaultName')} onInput={(e) => setName(e.currentTarget.value)} data-testid="name-input"
          onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
        <div class="small muted" style={{ fontWeight: 700 }}>{first ? t('pickAvatar') : t('avatar')}</div>
        <div class="avatar-pick">
          {Array.from({ length: AVATAR_COUNT }, (_, i) => (
            <button aria-pressed={String(avatar === i)} onClick={() => setAvatar(i)} aria-label={`${t('avatar')} ${i + 1}`}><Avatar id={i} size={64} /></button>
          ))}
        </div>
        <button class="btn primary block" onClick={save} data-testid="save-profile">{first ? t('letsPlay') : t('save')}</button>
      </div>
    </Sheet>
  );
}

const fmt = (ms) => (ms == null ? t('none') : `${(ms / 1000).toFixed(1)}s`);

export function Profile() {
  const s = useStore();
  const [edit, setEdit] = useState(false);
  const lv = xpLevel(s.profile.xp);
  const st = s.stats;
  const acc = st.checks ? st.sentences / st.checks : 0;
  const unlocked = Object.keys(s.profile.achievements).length;
  const ui = s.settings.uiLang;

  return (
    <div class="screen" data-screen="profile">
      <TopBar title={t('profile')} right={<button class="icon-btn" onClick={() => setEdit(true)} aria-label={t('playerName')} data-testid="edit-profile"><Icon name="edit" /></button>} />
      <div class="card row" style={{ gap: 16 }}>
        <Ring value={lv.frac} size={96} stroke={7}><Avatar id={s.profile.avatar} size={74} round /></Ring>
        <div class="grow">
          <div class="h2" style={{ overflowWrap: 'anywhere' }}>{s.profile.name || t('defaultName')}</div>
          <div class="pill accent" style={{ marginTop: 6 }}><Icon name="star" />{t('levelN', { n: lv.level })}</div>
          <div class="tiny muted num" style={{ marginTop: 6 }}>{t('xpToNext', { a: lv.into, b: lv.need, n: lv.level + 1 })}</div>
        </div>
      </div>

      <div class="section-title">{t('stats')}</div>
      <div class="row" style={{ gap: 12, alignItems: 'stretch' }}>
        <div class="stat" style={{ display: 'grid', placeItems: 'center', gap: 6, minWidth: 120 }}>
          <Ring value={acc} size={84} stroke={8} color="var(--good)"><span class="num">{Math.round(acc * 100)}%</span></Ring>
          <span>{t('accuracy')}</span>
        </div>
        <div class="grid2 grow" style={{ gap: 10 }}>
          <div class="stat"><b class="num">{st.games}</b><span>{t('gamesPlayed')}</span></div>
          <div class="stat"><b class="num">{st.sentences}</b><span>{t('sentencesSolved')}</span></div>
          <div class="stat"><b class="num">{s.daily.best}</b><span>{t('bestStreak')}</span></div>
          <div class="stat"><b class="num">{st.totalScore.toLocaleString()}</b><span>{t('totalScore')}</span></div>
        </div>
      </div>

      <div class="section-title">{t('bestTimes')}</div>
      <div class="list">
        {['easy', 'medium', 'hard'].map((l) => (
          <div class="list-item"><Icon name="bolt" class="ic" /><span class="grow">{t('fastest', { lvl: t(l).toLowerCase() })}</span><span class="val num">{fmt(st.fastest[l])}</span></div>
        ))}
        <div class="list-item"><Icon name="clock" class="ic" /><span class="grow">{t('bestTA')}</span><span class="val num">{st.bestTA} · {st.bestTAScore.toLocaleString()}</span></div>
        <div class="list-item"><Icon name="heart" class="ic" /><span class="grow">{t('bestSurvival')}</span><span class="val num">{st.bestSurvival}</span></div>
        <div class="list-item"><Icon name="flame" class="ic" /><span class="grow">{t('bestCombo')}</span><span class="val num">{st.bestCombo}</span></div>
      </div>

      <div class="section-title">{t('perLanguage')}</div>
      <div class="grid2">
        {['en', 'he'].map((l) => (
          <div class="stat">
            <div class="row between"><b class={l} style={{ fontSize: '1.1rem' }}>{l === 'he' ? 'עברית' : 'English'}</b><span class="pill"><Icon name="star" />{campaignStars(s, l)}</span></div>
            <div class="tiny muted num" style={{ marginTop: 8, lineHeight: 1.7 }}>
              {t('gamesPlayed')}: {st.perLang[l].games}<br />{t('sentencesSolved')}: {st.perLang[l].sentences}<br />{t('totalScore')}: {st.perLang[l].score.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <div class="section-title"><span>{t('achievements')}</span><span class="pill num">{t('achievementsCount', { a: unlocked, b: ACHIEVEMENTS.length })}</span></div>
      <div class="badge-grid" data-testid="badges">
        {ACHIEVEMENTS.map((a) => {
          const got = !!s.profile.achievements[a.id];
          const [name, desc] = a[ui] || a.en;
          return (
            <div class={`badge-cell ${got ? '' : 'locked'}`} title={desc}>
              <Badge a={a} size={58} locked={!got} />
              <b>{name}</b>
              <span class="tiny">{desc}</span>
            </div>
          );
        })}
      </div>
      <button class="btn ghost block" style={{ marginTop: 18 }} onClick={() => nav('settings')}><Icon name="settings" />{t('settings')}</button>
      {edit ? <ProfileEditor onClose={() => setEdit(false)} /> : null}
    </div>
  );
}
