import { useRef, useState } from 'preact/hooks';
import { useStore, setSetting, exportBlob, importText, resetProgress } from '../store.js';
import { t } from '../i18n.js';
import { Icon } from '../components/icons.jsx';
import { Avatar } from '../components/avatars.jsx';
import { Seg, Switch, Confirm, TopBar, toast } from '../components/ui.jsx';
import { ProfileEditor } from './Profile.jsx';
import { VERSION, platform, DOWNLOAD_PAGE, openExternal, desktop, isNative } from '../platform.js';
import { checkNow } from '../update.js';
import { setMusic } from '../sound.js';

async function saveFile(blob, name) {
  if (desktop()) return desktop().saveFile(name, await blob.text());
  if (isNative()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const r = await Filesystem.writeFile({ path: name, data: await blob.text(), directory: Directory.Cache, encoding: Encoding.UTF8 });
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: name, url: r.uri, dialogTitle: t('exportProgress') });
    return true;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}

export function Settings() {
  const s = useStore();
  const S = s.settings;
  const [edit, setEdit] = useState(false);
  const [reset, setReset] = useState(false);
  const [checking, setChecking] = useState(false);
  const file = useRef();

  const Row = ({ icon, label, children, id }) => (
    <div class="list-item" data-testid={id}><Icon name={icon} class="ic" /><span class="grow">{label}</span>{children}</div>
  );

  const doExport = async () => {
    try {
      const ok = await saveFile(exportBlob(), `sentence-scramble-pro-${new Date().toISOString().slice(0, 10)}.json`);
      if (ok !== false) toast(t('exported'), 'download');
    } catch { /* cancelled */ }
  };
  const doImport = async (e) => {
    const f = e.currentTarget.files?.[0]; e.currentTarget.value = '';
    if (!f) return;
    try { importText(await f.text()); toast(t('imported'), 'upload'); } catch { toast(t('importFailed'), 'info'); }
  };
  const check = async () => {
    setChecking(true);
    const found = await checkNow();
    setChecking(false);
    if (!found) toast(t('upToDate'), 'check');
  };

  return (
    <div class="screen" data-screen="settings">
      <TopBar title={t('settings')} />

      <button class="card row" style={{ width: '100%', textAlign: 'start', marginBottom: 14 }} onClick={() => setEdit(true)} data-testid="settings-profile">
        <Avatar id={s.profile.avatar} size={52} />
        <div class="grow"><div class="h3">{s.profile.name || t('defaultName')}</div><div class="small muted">{t('playerName')} · {t('avatar')}</div></div>
        <Icon name="edit" style={{ color: 'var(--muted)' }} />
      </button>

      <div class="stack" style={{ gap: 14 }}>
        <div>
          <div class="small muted" style={{ fontWeight: 700, margin: '0 2px 6px' }}>{t('interfaceLang')}</div>
          <Seg value={S.uiLang} onChange={(v) => setSetting('uiLang', v)} label={t('interfaceLang')} options={[
            { value: 'en', label: 'English', cls: 'en' }, { value: 'he', label: 'עברית', cls: 'he' },
          ]} />
        </div>
        <div>
          <div class="small muted" style={{ fontWeight: 700, margin: '0 2px 6px' }}>{t('sentenceLang')}</div>
          <Seg value={S.sentLang} onChange={(v) => setSetting('sentLang', v)} label={t('sentenceLang')} options={[
            { value: 'en', label: 'English', cls: 'en' }, { value: 'he', label: 'עברית', cls: 'he' },
          ]} />
        </div>
      </div>

      <div class="list" style={{ marginTop: 16 }}>
        <Row icon="translate" label={t('showTranslation')} id="set-translation"><Switch on={S.translation} onChange={(v) => setSetting('translation', v)} label={t('showTranslation')} /></Row>
        <Row icon="sound" label={t('soundFx')}><Switch on={S.sfx} onChange={(v) => setSetting('sfx', v)} label={t('soundFx')} /></Row>
        <Row icon="music" label={t('music')}><Switch on={S.music} onChange={(v) => { setSetting('music', v); setMusic(v); }} label={t('music')} /></Row>
        <Row icon="vibrate" label={t('vibration')}><Switch on={S.vibration} onChange={(v) => setSetting('vibration', v)} label={t('vibration')} /></Row>
      </div>

      <div class="stack" style={{ gap: 14, marginTop: 16 }}>
        <div>
          <div class="small muted" style={{ fontWeight: 700, margin: '0 2px 6px' }}>{t('theme')}</div>
          <Seg value={S.theme} onChange={(v) => setSetting('theme', v)} label={t('theme')} options={[
            { value: 'dark', label: t('dark'), icon: 'moon' }, { value: 'light', label: t('light'), icon: 'sun' },
          ]} />
        </div>
        <div>
          <div class="small muted" style={{ fontWeight: 700, margin: '0 2px 6px' }}>{t('textSize')}</div>
          <Seg value={S.size} onChange={(v) => setSetting('size', v)} label={t('textSize')} options={[
            { value: 's', label: t('small') }, { value: 'm', label: t('normal') }, { value: 'l', label: t('large') },
          ]} />
        </div>
      </div>

      <div class="list" style={{ marginTop: 16 }}>
        <button class="list-item" onClick={doExport} data-testid="export"><Icon name="download" class="ic" /><span class="grow">{t('exportProgress')}</span></button>
        <button class="list-item" onClick={() => file.current.click()} data-testid="import"><Icon name="upload" class="ic" /><span class="grow">{t('importProgress')}</span></button>
        <input type="file" accept="application/json,.json" ref={file} onChange={doImport} hidden data-testid="import-file" />
        <button class="list-item" onClick={() => setReset(true)} style={{ color: 'var(--bad)' }} data-testid="reset"><Icon name="trash" class="ic" style={{ color: 'var(--bad)' }} /><span class="grow">{t('resetProgress')}</span></button>
      </div>

      <div class="list" style={{ marginTop: 16 }}>
        <div class="list-item"><Icon name="info" class="ic" /><span class="grow">{t('version')}</span><span class="val num en" data-testid="version">{VERSION} · {platform()}</span></div>
        <button class="list-item" onClick={check} disabled={checking}><Icon name="refresh" class="ic" /><span class="grow">{t('checkUpdates')}</span></button>
        {platform() === 'web' ? <button class="list-item" onClick={() => openExternal(DOWNLOAD_PAGE)}><Icon name="download" class="ic" /><span class="grow">{t('getApp')}</span></button> : null}
      </div>

      {edit ? <ProfileEditor onClose={() => setEdit(false)} /> : null}
      {reset ? <Confirm title={t('resetTitle')} body={t('resetBody')} confirm={t('resetConfirm')} danger
        onYes={() => { resetProgress(); setReset(false); toast(t('resetDone'), 'trash'); }} onNo={() => setReset(false)} /> : null}
    </div>
  );
}
