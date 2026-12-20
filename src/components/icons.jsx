// Inline SVG icon set – one stroke style (24px grid, 2px round strokes). No external icon fonts or CDNs.
const P = {
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  home: <><path d="M4 11l8-6.5 8 6.5" /><path d="M6 9.8V19h12V9.8" /><path d="M10 19v-5h4v5" /></>,
  map: <><path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6z" /><path d="M9 4v14M15 6v14" /></>,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M15.5 14.3c2.6-.3 4.6 1.3 5.1 4.2" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5" /><path d="M12 14v3.5M8.5 20h7M9.5 17.5h5" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /><path d="M9.5 14.6l1.8 1.8 3.4-3.6" /></>,
  bolt: <path d="M13.5 3L5.5 13.5h6L10.5 21l8-10.5h-6z" />,
  heart: <path d="M12 20s-7.5-4.4-7.5-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20z" />,
  heartFill: <path d="M12 20s-7.5-4.4-7.5-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20z" fill="currentColor" />,
  practice: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  bulb: <><path d="M9 17.5h6M10 20.5h4" /><path d="M8.6 14.5A6 6 0 1 1 15.4 14.5c-.6.5-.9 1.2-.9 2v1H9.5v-1c0-.8-.3-1.5-.9-2z" /></>,
  shuffle: <><path d="M3.5 7h3.2c2 0 3.3 1 4.4 2.8l1.8 3.4c1 1.9 2.3 2.8 4.4 2.8h3.2" /><path d="M3.5 17h3.2c1.3 0 2.3-.4 3.1-1.2M14 8.2c.8-.8 1.8-1.2 3.1-1.2h3.4" /><path d="M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5" /></>,
  undo: <><path d="M8.5 6.5L4.5 10.5l4 4" /><path d="M4.5 10.5h10a5 5 0 0 1 0 10h-3" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  star: <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="currentColor" stroke-width="1.2" />,
  lock: <><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  flame: <path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.6 2.8-5.6 3.6-9.3 2 1.3 3.2 3 3.4 5 .9-.6 1.5-1.6 1.7-2.8 2.4 1.8 4.3 4.3 4.3 7.2 0 3.5-2.6 6.1-6.5 6.1z" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z" /></>,
  translate: <><path d="M4 5.5h9M8.5 4v1.5c0 4-2 7-4.5 8.5M6.5 9.5c1 2 2.8 3.7 5 4.5" /><path d="M12.5 20l3.5-8.5 3.5 8.5M13.7 17.2h4.6" /></>,
  share: <><path d="M12 15V3.8M8 7.5l4-4 4 4" /><path d="M5.5 11.5v7a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-7" /></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  whatsapp: <><path d="M4.2 19.8l1.1-3.9A8.2 8.2 0 1 1 8.4 19z" /><path d="M9 8.6c.2-.5.6-.6.9-.6h.4c.2 0 .3.1.4.3l.8 1.8c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.6 1 1.4 1.8 2.4 2.4.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.8.8c.2.1.3.3.3.5v.4c0 .5-.3 1-.9 1.2-.8.3-2 .2-3.8-.9-1.9-1.1-3.2-2.8-3.6-4.2-.3-1-.2-1.8.2-2.7z" fill="currentColor" stroke="none" /></>,
  telegram: <><path d="M20.5 4.5L3.5 11.2l5.3 2 2 6.3 3.2-3.7 4.4 3.3z" /><path d="M8.8 13.2l8.7-6" /></>,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4 7l8 6 8-6" /></>,
  sound: <><path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11" /></>,
  music: <><path d="M9 18V5.5l10-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  vibrate: <><rect x="8" y="4" width="8" height="16" rx="2.2" /><path d="M4.5 8.5v7M19.5 8.5v7M2 10.5v3M22 10.5v3" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4M18.7 18.7l-1.4-1.4M6.7 6.7L5.3 5.3" /></>,
  textSize: <><path d="M3.5 18.5L8 6.5l4.5 12M5.2 14.5h5.6" /><path d="M14 18.5l3.2-8 3.3 8M15.1 16h4.2" /></>,
  download: <><path d="M12 4v11.5M7.5 11l4.5 4.5 4.5-4.5" /><path d="M5 19.5h14" /></>,
  upload: <><path d="M12 15.5V4M7.5 8.5L12 4l4.5 4.5" /><path d="M5 19.5h14" /></>,
  trash: <><path d="M4.5 7h15M9.5 7V4.5h5V7" /><path d="M6.5 7l1 12.5h9l1-12.5" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.6v.2" /></>,
  refresh: <><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" /></>,
  crown: <path d="M4 17.5L3 7.5l5 4 4-6.5 4 6.5 5-4-1 10z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  enter: <><path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14" /><path d="M10 8l4 4-4 4M14 12H4.5" /></>,
  keyboard: <><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6 9.5h1M9.5 9.5h1M13.5 9.5h1M17 9.5h1M6 12.5h1M17 12.5h1M9.5 12.5h5M8 15.5h8" /></>,
  wifiOff: <><path d="M3 3l18 18" /><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-3-2.1M2 9.5a14.5 14.5 0 0 1 4.3-2.8M22 9.5A14.5 14.5 0 0 0 11 5.6" /><circle cx="12" cy="19.5" r=".8" fill="currentColor" /></>,
  medal: <><circle cx="12" cy="15" r="5" /><path d="M8.5 11L6 3.5h4l2 5 2-5h4L15.5 11" /></>,
  chart: <><path d="M4 20V4M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
  edit: <><path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z" /><path d="M14 7l3 3" /></>,
  exit: <><path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" /><path d="M15 8l4 4-4 4M19 12H9.5" /></>,
  infinity: <path d="M12 12c-2-2.8-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.2 5.5-4s3.6-4 5.5-4a4 4 0 0 1 0 8c-1.9 0-3.5-1.2-5.5-4z" />,
  thumb: <><path d="M7.5 10.5v9H4.5v-9z" /><path d="M7.5 10.5l3.8-6.2c1.1 0 2 .9 1.9 2l-.4 3.2h5.3a2 2 0 0 1 2 2.4l-1.3 6.2a2 2 0 0 1-2 1.6H7.5" /></>,
  clap: <><path d="M8.5 11.5L6 9a1.5 1.5 0 0 0-2.1 2.1l5.2 5.3a6 6 0 0 0 8.5-8.5L14 4.4a1.5 1.5 0 0 0-2.1 2.1" /><path d="M11.9 6.5L10 4.6a1.5 1.5 0 0 0-2.1 2.1l3.3 3.3M9.2 9.1l-1.3-1.3a1.5 1.5 0 0 0-2.1 2.1" /><path d="M17.5 2.5l.5 2M20.5 4.5l-1.5 1.4M21.5 8.5l-2 .2" /></>,
  smile: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14.2c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2" /><path d="M9 9.6v.6M15 9.6v.6" /></>,
  wow: <><path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z" /><path d="M18.5 16l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7z" /></>,
  rocket: <><path d="M12.5 15.5l-4-4c1.6-4.6 4.8-7.3 11-7.5-.2 6.2-2.9 9.4-7 11.5z" /><path d="M8.5 11.5H5l2.5-3.5h4M12.5 15.5V19l3.5-2.5v-4" /><path d="M7.5 16.5C6 17 5 18.3 4.5 19.5c1.2-.5 2.5-1.5 3-3" /></>,
  sparkle: <path d="M12 3.5l1.9 6.6 6.6 1.9-6.6 1.9L12 20.5l-1.9-6.6L3.5 12l6.6-1.9z" />,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>,
  book: <><path d="M4.5 5.5c2.5-1 5-1 7.5.5v13c-2.5-1.5-5-1.5-7.5-.5z" /><path d="M19.5 5.5c-2.5-1-5-1-7.5.5v13c2.5-1.5 5-1.5 7.5-.5z" /></>,
  apple: <path d="M15.5 4c-.3 1.4-1.4 2.6-2.8 2.7.2-1.4 1.3-2.5 2.8-2.7zM12.4 8.3c.9 0 1.8-.6 3-.6 1 0 2.3.5 3 1.6-2.6 1.6-2.2 5.3.6 6.4-.6 1.6-1.6 3.4-3 3.5-1 0-1.4-.6-2.7-.6s-1.8.6-2.7.6c-1.5 0-3.5-3-3.8-5.6-.4-3.1 1.4-5.4 3.6-5.4 1.1 0 1.9.6 2 .1z" fill="currentColor" stroke="none" />,
  android: <><path d="M6 10.5h12v6.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" /><path d="M6.3 9a5.7 5.7 0 0 1 11.4 0zM8 4l1.4 2M16 4l-1.4 2" /><path d="M3.5 11v4.5M20.5 11v4.5M9.5 19v2M14.5 19v2" /></>,
  windows: <path d="M3.5 5.5l7-1v7h-7zM12 4.3l8.5-1.3v8.5H12zM3.5 13h7v7l-7-1zM12 13h8.5v8.5L12 20.2z" fill="currentColor" stroke="none" />,
  linux: <><path d="M12 3.5c-2.2 0-3.3 1.8-3.3 4.2 0 1.6-.6 2.5-1.6 3.9-1.3 1.8-2.1 3.6-1.6 5.8l-1.5 1.1 2.5 1.5L8.8 20.5h6.4l2.3-1.5 2.5-1.5-1.5-1.1c.5-2.2-.3-4-1.6-5.8-1-1.4-1.6-2.3-1.6-3.9 0-2.4-1.1-4.2-3.3-4.2z" /><path d="M10.5 8v.4M13.5 8v.4M10.8 10.4h2.4" /></>,
  browser: <><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9h18M6 6.8h.2M8.5 6.8h.2" /></>,
  install: <><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M12 7v7M9 11l3 3 3-3M10.5 18.5h3" /></>,
};

export function Icon({ name, class: cls, size, label, ...rest }) {
  const d = P[name];
  if (!d) return null;
  return (
    <svg
      class={cls}
      viewBox="0 0 24 24"
      width={size || 24}
      height={size || 24}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden={label ? undefined : 'true'}
      role={label ? 'img' : undefined}
      aria-label={label}
      {...rest}
    >
      {d}
    </svg>
  );
}

export const REACTIONS = ['thumb', 'clap', 'flame', 'smile', 'wow', 'heartFill'];
