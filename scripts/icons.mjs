// Renders the app icon SVG into PNGs for the PWA manifest, Android, Electron and the social preview.
// Usage: node scripts/icons.mjs   (uses the locally installed Playwright Chromium)
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
const svg = readFileSync('public/icons/icon.svg', 'utf8');
const exe = process.env.CHROME_PATH || undefined;
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage();
async function shot(file, w, h, html) {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
  await p.screenshot({ path: file, omitBackground: true });
}
const img = (s, pad = 0, bg = 'transparent') => `<div style="width:${s}px;height:${s}px;background:${bg};display:grid;place-items:center"><div style="width:${s - pad * 2}px;height:${s - pad * 2}px">${svg.replace('<svg ', `<svg width="${s - pad * 2}" height="${s - pad * 2}" `)}</div></div>`;
mkdirSync('build', { recursive: true });
for (const s of [192, 512]) await shot(`public/icons/icon-${s}.png`, s, s, img(s));
// maskable: full-bleed navy with the artwork inside the safe zone
await shot('public/icons/maskable-512.png', 512, 512, img(512, 64, '#0f1a48'));
await shot('build/icon.png', 1024, 1024, img(1024));
await shot('build/icon-fg.png', 432, 432, img(432, 90, 'transparent'));
await shot('public/icons/og.png', 1200, 630, `<div style="width:1200px;height:630px;background:radial-gradient(900px 600px at 50% -10%,#2a3f9e,#0a1230 65%);display:flex;align-items:center;gap:60px;padding:0 90px;box-sizing:border-box;font-family:sans-serif">${img(300)}<div style="color:#f2f4ff"><div style="font-size:76px;font-weight:800;line-height:1">Sentence<br/>Scramble <span style="background:#ffc247;color:#2b1a00;border-radius:16px;padding:0 18px;font-size:58px">PRO</span></div><div style="font-size:32px;color:#9aa7d6;margin-top:22px">Put the words back in order</div></div></div>`);
await b.close();
console.log('icons done');
