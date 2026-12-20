import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore, campaignNext, campaignStars, setSetting } from '../store.js';
import { t } from '../i18n.js';
import { nav } from '../router.js';
import { Icon } from '../components/icons.jsx';
import { Sheet, Stars } from '../components/ui.jsx';
import { LangSeg } from './Home.jsx';
import { campaignLevel, CAMPAIGN_LEVELS } from '../engine.js';
import { sfx } from '../sound.js';

const STEP = 104;
const TOP = 70;

export function MapScreen({ params }) {
  const s = useStore();
  const [lang, setLang] = useState(params.lang || s.settings.sentLang);
  const [sel, setSel] = useState(null);
  const wrap = useRef();
  const [W, setW] = useState(360);
  const next = campaignNext(s, lang);
  const stars = s.campaign[lang] || {};

  useEffect(() => {
    const measure = () => setW(Math.min(520, wrap.current?.clientWidth || 360));
    measure(); addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  }, []);
  useEffect(() => {
    const el = document.querySelector('.node.current');
    if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
  }, [lang, W]);

  const rtl = s.settings.uiLang === 'he';
  const pos = (i) => {
    const x = W / 2 + Math.sin(i * 0.85) * (W * 0.32) * (rtl ? -1 : 1);
    const extra = i >= 33 ? 60 : 0; const extra2 = i >= 66 ? 60 : 0;
    return [x, TOP + i * STEP + extra + extra2];
  };
  const H = pos(CAMPAIGN_LEVELS - 1)[1] + 90;
  let d = '';
  for (let i = 0; i < CAMPAIGN_LEVELS; i++) {
    const [x, y] = pos(i);
    if (!i) d = `M${x} ${y}`;
    else { const [px, py] = pos(i - 1); d += ` C${px} ${py + STEP * 0.5} ${x} ${y - STEP * 0.5} ${x} ${y}`; }
  }
  const doneIdx = next - 1; // levels before `next` are passed
  const tiers = [[0, t('tierEasy')], [33, t('tierMedium')], [66, t('tierHard')]];

  const changeLang = (l) => { setLang(l); setSetting('sentLang', l); };

  return (
    <div class="screen" data-screen="map">
      <div class="topbar" style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg)', margin: '-14px -18px 10px', padding: '14px 18px 10px' }}>
        <div class="grow">
          <div class="title h2">{t('levels')}</div>
          <div class="tiny muted" style={{ fontWeight: 700 }}><Icon name="star" size={12} style={{ display: 'inline', color: 'var(--accent)', verticalAlign: '-1px' }} /> {t('starsTotal', { n: campaignStars(s, lang) })}</div>
        </div>
        <div style={{ width: 190 }}><LangSeg value={lang} onChange={changeLang} /></div>
      </div>
      <div ref={wrap} style={{ width: '100%' }}>
        <div class="map" style={{ width: W, height: H }}>
          <svg class="path" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            <path d={d} fill="none" stroke="var(--surface-3)" stroke-width="10" stroke-linecap="round" stroke-dasharray="2 18" />
          </svg>
          {tiers.map(([i, label]) => <div class="tier-label" style={{ top: pos(i)[1] - (i ? 92 : 62) }}>{label}</div>)}
          {Array.from({ length: CAMPAIGN_LEVELS }, (_, i) => {
            const n = i + 1; const [x, y] = pos(i);
            const open = n <= next; const cur = n === next && !stars[n];
            const info = campaignLevel(n);
            return (
              <button
                class={`node ${open ? 'open' : ''} ${cur ? 'current' : ''} ${info.boss ? 'boss' : ''}`}
                style={{ left: x, top: y }}
                onClick={() => { sfx('tap'); setSel(n); }}
                aria-label={`${t('levelN', { n })}${open ? '' : ' (locked)'}`}
                data-level={n}
              >
                {open ? <span class="num">{n}</span> : <Icon name="lock" class="lock" />}
                {stars[n] ? <span class="stars">{[1, 2, 3].map((k) => <Icon name="star" class={k <= stars[n] ? 'on' : ''} />)}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      {sel ? (
        <Sheet onClose={() => setSel(null)} label={t('levelN', { n: sel })}>
          {(() => {
            const info = campaignLevel(sel); const open = sel <= next;
            return (
              <div class="stack" style={{ gap: 14, textAlign: 'center' }}>
                <h2 class="h1">{t('levelN', { n: sel })}</h2>
                <div class="muted">{t('levelInfo', { n: info.count, lvl: t(info.level) })}</div>
                <div style={{ display: 'flex', justifyContent: 'center' }}><Stars n={stars[sel] || 0} size={34} /></div>
                {open ? (
                  <button class="btn primary block" onClick={() => nav('game', { mode: 'campaign', lang, n: sel })} data-testid="play-level"><Icon name="play" />{t('start')}</button>
                ) : <div class="pill" style={{ alignSelf: 'center' }}><Icon name="lock" />{t('locked')}</div>}
              </div>
            );
          })()}
        </Sheet>
      ) : null}
      <div style={{ height: doneIdx >= 0 ? 0 : 0 }} />
    </div>
  );
}
