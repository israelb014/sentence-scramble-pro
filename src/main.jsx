import { render, Component } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './styles.css';
import { useStore, getState } from './store.js';
import { setLang, t } from './i18n.js';
import { useRoute, nav, initRoute } from './router.js';
import { Icon } from './components/icons.jsx';
import { ToastHost } from './components/ui.jsx';
import { Home } from './screens/Home.jsx';
import { Game } from './screens/Game.jsx';
import { Results } from './screens/Results.jsx';
import { MapScreen } from './screens/Map.jsx';
import { Daily } from './screens/Daily.jsx';
import { Friends } from './screens/Friends.jsx';
import { Profile, ProfileEditor } from './screens/Profile.jsx';
import { Settings } from './screens/Settings.jsx';
import { useUpdate, applyUpdate, dismissUpdate, initUpdates } from './update.js';
import { installCrashReporting, report } from './crash.js';
import { isRoomCode } from './engine.js';
import { isNative } from './platform.js';

installCrashReporting();

function applySettings(S) {
  setLang(S.uiLang);
  const h = document.documentElement;
  h.lang = S.uiLang; h.dir = S.uiLang === 'he' ? 'rtl' : 'ltr';
  h.dataset.theme = S.theme; h.dataset.size = S.size;
  document.title = 'Sentence Scramble Pro';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', S.theme === 'light' ? '#e9eefc' : '#0a1230');
}
applySettings(getState().settings);

const TABS = [
  ['home', 'home', 'navPlay'], ['map', 'map', 'navLevels'], ['friends', 'users', 'navFriends'],
  ['profile', 'user', 'navProfile'], ['settings', 'settings', 'navSettings'],
];
const FULL = new Set(['game', 'results']);

function Nav({ current }) {
  return (
    <nav class="nav" aria-label="Main">
      <div class="nav-inner">
        {TABS.map(([name, icon, label]) => (
          <button aria-current={current === name ? 'page' : undefined} onClick={() => current !== name && nav(name, {}, { replace: current !== 'home' && name !== 'home' ? true : false })} data-testid={`nav-${name}`}>
            <Icon name={icon} />{t(label)}
          </button>
        ))}
      </div>
    </nav>
  );
}

function UpdateBanner() {
  const u = useUpdate();
  if (!u.kind) return null;
  const msg = u.kind === 'reload' || u.kind === 'restart' ? t('updateReady') : t('updateAvailable', { v: u.version });
  return (
    <div class="banner" role="status" data-testid="update-banner">
      <Icon name="sparkle" style={{ color: 'var(--accent)', flex: 'none' }} />
      <div class="grow" style={{ fontWeight: 700 }}>{msg}</div>
      <div class="banner-actions">
        <button class="btn sm ghost" onClick={dismissUpdate}>{t('later')}</button>
        <button class="btn sm primary" onClick={applyUpdate} data-testid="update-now">{u.kind === 'download' ? t('download') : t('updateNow')}</button>
      </div>
    </div>
  );
}

function OfflinePill() {
  const [off, setOff] = useState(!navigator.onLine);
  useEffect(() => {
    const on = () => setOff(false), of = () => setOff(true);
    addEventListener('online', on); addEventListener('offline', of);
    return () => { removeEventListener('online', on); removeEventListener('offline', of); };
  }, []);
  if (!off) return null;
  return <div class="toast" style={{ bottom: 'auto', top: 'max(12px, env(safe-area-inset-top))' }} role="status"><Icon name="wifiOff" />{t('offline')}</div>;
}

class Boundary extends Component {
  state = { err: null };
  componentDidCatch(err) { report(err, 'render'); this.setState({ err }); }
  render() {
    if (this.state.err) {
      return (
        <div class="screen" style={{ display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div class="stack" style={{ maxWidth: 360 }}>
            <Icon name="info" size={48} style={{ margin: '0 auto', color: 'var(--bad)' }} />
            <h1 class="h2">{t('crashTitle')}</h1>
            <p class="muted">{t('crashBody')}</p>
            <button class="btn primary" onClick={() => location.reload()}><Icon name="refresh" />{t('reload')}</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const s = useStore();
  const r = useRoute();
  useEffect(() => applySettings(s.settings), [s.settings]);
  const P = r.params || {};
  let screen;
  switch (r.name) {
    case 'game': screen = <Game key={r.key} params={P} />; break;
    case 'results': screen = <Results key={r.key} params={P} />; break;
    case 'map': screen = <MapScreen key={r.key} params={P} />; break;
    case 'daily': screen = <Daily key={r.key} />; break;
    case 'friends': screen = <Friends key="friends" params={P} />; break;
    case 'profile': screen = <Profile key={r.key} />; break;
    case 'settings': screen = <Settings key={r.key} />; break;
    default: screen = <Home key={r.key} />;
  }
  return (
    <div class={`app ${r.back ? 'went-back' : ''}`} key={s.settings.uiLang}>
      <Boundary>{screen}</Boundary>
      {!FULL.has(r.name) ? <Nav current={r.name} /> : null}
      {!s.onboarded && r.name !== 'game' ? <ProfileEditor first /> : null}
      <UpdateBanner />
      <OfflinePill />
      <ToastHost />
    </div>
  );
}

// Deep link: ?room=ABCD opens the room directly.
const q = new URLSearchParams(location.search);
const code = (q.get('room') || '').toUpperCase();
if (isRoomCode(code)) {
  initRoute('friends', { code });
  const keep = new URLSearchParams(); ['mp', 'profile', 'nocrash'].forEach((k) => q.has(k) && keep.set(k, q.get(k)));
  history.replaceState(history.state, '', location.pathname + (keep.toString() ? `?${keep}` : ''));
} else initRoute('home', {});

// Android hardware back button: go back in history, exit from home.
if (isNative()) {
  import('@capacitor/app').then(({ App: CapApp }) => {
    CapApp.addListener('backButton', () => { if (history.state?.name && history.state.name !== 'home') history.back(); else CapApp.exitApp(); });
    CapApp.addListener('appUrlOpen', ({ url }) => {
      const c = new URL(url).searchParams.get('room');
      if (isRoomCode((c || '').toUpperCase())) nav('friends', { code: c.toUpperCase() });
    });
  }).catch(() => {});
}

render(<App />, document.getElementById('app'));
initUpdates();
