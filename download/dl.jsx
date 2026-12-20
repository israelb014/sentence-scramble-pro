// Download page: detects the device and puts the right download first. Bilingual (English default, Hebrew toggle).
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '../src/styles.css';
import { Icon } from '../src/components/icons.jsx';
import { SITE, RELEASE_DL, FILES, REPO } from '../src/platform.js';

const S = {
  en: {
    title: 'Get Sentence Scramble Pro', sub: 'Put the words back in order. English and Hebrew sentences, solo or with friends.',
    forYou: 'Recommended for your device', all: 'All downloads', play: 'Play in the browser', playSub: 'No install. Add it to your home screen from the browser menu.',
    android: 'Android', androidSub: 'APK · Android 7 and newer', windows: 'Windows', windowsSub: 'Installer · updates itself', linux: 'Linux', linuxSub: '.deb · Ubuntu, Debian, Mint',
    web: 'Browser', webSub: 'Any device · installable app (PWA)', version: 'Version', notes: 'Android: allow installing from your browser when asked.',
    other: 'עברית', iosNote: 'On iPhone and iPad, play in Safari and use Share → Add to Home Screen.',
  },
  he: {
    title: 'להוריד את Sentence Scramble Pro', sub: 'מחזירים את המילים למקום. משפטים באנגלית ובעברית, לבד או עם חברים.',
    forYou: 'מומלץ למכשיר שלך', all: 'כל ההורדות', play: 'לשחק בדפדפן', playSub: 'בלי התקנה. אפשר להוסיף למסך הבית מתפריט הדפדפן.',
    android: 'Android', androidSub: 'APK · אנדרואיד 7 ומעלה', windows: 'Windows', windowsSub: 'קובץ התקנה · מתעדכן לבד', linux: 'Linux', linuxSub: '.deb · Ubuntu, Debian, Mint',
    web: 'דפדפן', webSub: 'כל מכשיר · אפליקציה להתקנה (PWA)', version: 'גרסה', notes: 'באנדרואיד: מאשרים התקנה מהדפדפן כשמתבקשים.',
    other: 'English', iosNote: 'באייפון ובאייפד משחקים ב־Safari ומוסיפים למסך הבית דרך שיתוף.',
  },
};

export function detect(ua = navigator.userAgent, platform = navigator.userAgentData?.platform || navigator.platform || '') {
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/windows/i.test(ua) || /win/i.test(platform)) return 'windows';
  if (/linux|x11|ubuntu/i.test(ua) || /linux/i.test(platform)) return 'linux';
  return 'web';
}

function Page() {
  const [lang, setLang] = useState(localStorage.getItem('ssp:dl-lang') || 'en');
  const [ver, setVer] = useState(null);
  const dev = detect();
  const s = S[lang];
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    localStorage.setItem('ssp:dl-lang', lang);
  }, [lang]);
  useEffect(() => { fetch(`${SITE}version.json?t=${Date.now()}`).then((r) => r.json()).then((j) => setVer(j.version)).catch(() => {}); }, []);
  const items = {
    android: { icon: 'android', name: s.android, sub: s.androidSub, href: RELEASE_DL + FILES.apk },
    windows: { icon: 'windows', name: s.windows, sub: s.windowsSub, href: RELEASE_DL + FILES.exe },
    linux: { icon: 'linux', name: s.linux, sub: s.linuxSub, href: RELEASE_DL + FILES.deb },
    web: { icon: 'browser', name: s.web, sub: s.webSub, href: SITE },
  };
  const first = dev === 'ios' ? 'web' : dev;
  const Item = ({ k, big }) => {
    const it = items[k];
    return (
      <a class={big ? 'hero-play' : 'card row'} href={it.href} data-dl={k} style={big ? { textDecoration: 'none', display: 'flex', gap: 16, alignItems: 'center' } : { textDecoration: 'none', color: 'inherit' }}
        rel="noopener">
        <div class="ic" style={{ width: 52, height: 52, borderRadius: 'var(--r)', display: 'grid', placeItems: 'center', background: big ? 'rgba(43,26,0,.12)' : 'var(--surface-3)', color: big ? 'var(--accent-ink)' : 'var(--accent)', flex: 'none' }}>
          <Icon name={it.icon} size={28} />
        </div>
        <div class="grow">
          <div class={big ? 'h2' : 'h3'}>{k === 'web' && big ? s.play : it.name}</div>
          <div class="small" style={{ opacity: .8 }}>{k === 'web' && big ? s.playSub : it.sub}</div>
        </div>
        <Icon name={k === 'web' ? 'play' : 'download'} size={26} />
      </a>
    );
  };
  return (
    <div class="screen" style={{ paddingBottom: 40 }} data-device={dev}>
      <div class="row between">
        <span class="pill accent"><Icon name="sparkle" />{s.version} {ver || '…'}</span>
        <button onClick={() => setLang(lang === "en" ? "he" : "en")} class={`btn sm ghost ${lang === 'en' ? 'he' : 'en'}`}>{s.other}</button>
      </div>
      <div class="brand" style={{ marginTop: 18 }} aria-label="Sentence Scramble Pro">
        <span class="tile en" style={{ '--i': 0 }}>Sentence</span><span class="tile en" style={{ '--i': 1, '--rot': '5deg' }}>Scramble</span><span class="tile en pro" style={{ '--i': 2 }}>PRO</span>
      </div>
      <h1 class="h1" style={{ marginTop: 16 }}>{s.title}</h1>
      <p class="muted" style={{ fontWeight: 600 }}>{s.sub}</p>
      <div class="section-title">{s.forYou}</div>
      <Item k={first} big />
      {dev === 'ios' ? <p class="small muted">{s.iosNote}</p> : null}
      {dev === 'android' ? <p class="small muted">{s.notes}</p> : null}
      <div class="section-title">{s.all}</div>
      <div class="stack">{['android', 'windows', 'linux', 'web'].filter((k) => k !== first).map((k) => <Item k={k} />)}</div>
      <p class="tiny muted" style={{ marginTop: 24, textAlign: 'center' }}><a href={`https://github.com/${REPO}/releases`} style={{ color: 'inherit' }}>GitHub Releases</a></p>
    </div>
  );
}
render(<Page />, document.getElementById('app'));
