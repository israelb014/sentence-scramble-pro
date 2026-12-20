import { useEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';

// Overlays render into <body>: the animated .screen creates a containing block for fixed elements.
export const Portal = ({ children }) => createPortal(children, document.body);
import { Icon } from './icons.jsx';
import { TIER_COLORS } from '../achievements.js';
import { t } from '../i18n.js';

// SVG progress ring (timer, accuracy, level progress, player progress).
export function Ring({ value = 0, size = 64, stroke = 7, color = 'var(--accent)', children, class: cls, title }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div class={`ring ${cls || ''}`} style={{ width: size, height: size }} title={title}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle class="track" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} />
        <circle class="bar" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} stroke-width={stroke}
          stroke-dasharray={c} stroke-dashoffset={c * (1 - v)} />
      </svg>
      <div class="label">{children}</div>
    </div>
  );
}

// Animated count-up number.
export function CountUp({ to, ms = 900 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf; const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span class="num">{v.toLocaleString()}</span>;
}

export function Stars({ n, size = 16 }) {
  return (
    <span class="row" style={{ gap: 2, display: 'inline-flex' }}>
      {[1, 2, 3].map((i) => <Icon name="star" size={size} style={{ color: i <= n ? 'var(--accent)' : 'var(--surface-3)' }} />)}
    </span>
  );
}

// Achievement badge: a faceted shield in the tier's metal, with the achievement's icon.
export function Badge({ a, size = 64, locked }) {
  const [light, dark] = TIER_COLORS[a.tier];
  const id = `g${a.id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={locked ? { filter: 'grayscale(1) brightness(.55)', opacity: .55 } : undefined}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={light} />
          <stop offset="1" stop-color={dark} />
        </linearGradient>
      </defs>
      <path d="M32 3 L56 13 V31 C56 45 46 55 32 61 C18 55 8 45 8 31 V13 Z" fill={`url(#${id})`} />
      <path d="M32 8 L51 16 V31 C51 42 43 50 32 55 C21 50 13 42 13 31 V16 Z" fill="rgba(10,18,48,.82)" />
      <path d="M32 8 L51 16 V22 C40 18 24 18 13 22 V16 Z" fill="rgba(255,255,255,.10)" />
      <g transform="translate(18 17) scale(1.17)" style={{ color: light }}>
        <Icon name={a.icon} />
      </g>
      {a.tier === 4 ? <circle cx="32" cy="3.5" r="3" fill="#fff" opacity=".9" /> : null}
    </svg>
  );
}

export function Sheet({ onClose, children, label }) {
  const ref = useRef();
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('button, input, [tabindex]')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); prev?.focus?.(); };
  }, []);
  return createPortal(
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref}>{children}</div>
    </div>, document.body,
  );
}

export function Confirm({ title, body, confirm, danger, onYes, onNo }) {
  return (
    <Sheet onClose={onNo} label={title}>
      <div class="stack">
        <h2 class="h2">{title}</h2>
        <p class="muted" style={{ margin: 0 }}>{body}</p>
        <div class="grid2" style={{ marginTop: 8 }}>
          <button class="btn ghost" onClick={onNo}>{t('cancel')}</button>
          <button class={`btn ${danger ? 'danger' : 'primary'}`} onClick={onYes}>{confirm}</button>
        </div>
      </div>
    </Sheet>
  );
}

export function TopBar({ title, onBack, right }) {
  return (
    <div class="topbar">
      {onBack ? <button class="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" class="flip-rtl" /></button> : null}
      <div class="title">{title}</div>
      {right}
    </div>
  );
}

export function Seg({ value, options, onChange, label }) {
  return (
    <div class="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button aria-pressed={String(value === o.value)} onClick={() => onChange(o.value)} class={o.cls}>
          {o.icon ? <Icon name={o.icon} size={18} /> : null}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }) {
  return <button class="switch" role="switch" aria-checked={String(!!on)} aria-label={label} onClick={() => onChange(!on)} />;
}

// Canvas confetti burst: tile-shaped pieces in the game colors.
export function Confetti({ run = true, pieces = 140 }) {
  const ref = useRef();
  useEffect(() => {
    if (!run || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current; const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
    const cols = ['#ffc247', '#2fd18b', '#fff4de', '#5874ff', '#ff5468', '#ffd77d'];
    const ps = Array.from({ length: pieces }, (_, i) => ({
      x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35,
      vx: (Math.random() - .5) * 26 * dpr, vy: (-Math.random() * 22 - 8) * dpr,
      w: (6 + Math.random() * 8) * dpr, h: (4 + Math.random() * 5) * dpr,
      r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length],
    }));
    const t0 = performance.now(); let raf, last = t0;
    const frame = () => {
      const now = performance.now(); const dt = Math.min(2.5, Math.max(0, (now - last) / 16.7)); last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.vy += .55 * dpr * dt; p.vx *= Math.pow(.985, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - (now - t0) / 3200);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      if (now - t0 < 3200) raf = requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return createPortal(<canvas class="confetti" ref={ref} style={{ width: '100vw', height: '100vh' }} aria-hidden="true" />, document.body);
}

// Global toast
let toastSet = null;
export function toast(msg, icon = 'check') { toastSet?.({ msg, icon, k: Date.now() }); }
export function ToastHost() {
  const [m, setM] = useState(null);
  toastSet = setM;
  useEffect(() => { if (!m) return; const id = setTimeout(() => setM(null), 2400); return () => clearTimeout(id); }, [m]);
  return m ? <div class="toast" role="status" key={m.k}><Icon name={m.icon} />{m.msg}</div> : null;
}
