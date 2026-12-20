// All audio is synthesized with WebAudio – no audio files to download.
import { getState } from './store.js';
import { isNative } from './platform.js';

let ctx = null, master = null, musicGain = null, musicTimer = null;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ f = 440, type = 'sine', t = 0, d = 0.12, v = 0.3, slide = 0, out }) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  const at = c.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), at + d);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(g); g.connect(out || master);
  o.start(at); o.stop(at + d + 0.02);
}
function knock(t = 0, f = 210, v = 0.35) {
  // wooden tile "tock": short filtered noise + low sine
  const c = ac(); if (!c) return;
  const at = c.currentTime + t;
  const len = Math.floor(c.sampleRate * 0.05);
  const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const n = c.createBufferSource(); n.buffer = buf;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 6; bp.Q.value = 2;
  const g = c.createGain(); g.gain.value = v * 0.7;
  n.connect(bp); bp.connect(g); g.connect(master); n.start(at);
  tone({ f, type: 'sine', t, d: 0.07, v: v * 0.6, slide: -60 });
}

const SFX = {
  tap: () => knock(0, 260, 0.28),
  place: () => knock(0, 220, 0.34),
  back: () => knock(0, 170, 0.26),
  shuffle: () => { for (let i = 0; i < 5; i++) knock(i * 0.04, 180 + i * 30, 0.18); },
  hint: () => { tone({ f: 880, type: 'triangle', d: 0.18, v: 0.18 }); tone({ f: 1320, type: 'triangle', t: 0.07, d: 0.22, v: 0.14 }); },
  wrong: () => { tone({ f: 190, type: 'square', d: 0.16, v: 0.09, slide: -40 }); tone({ f: 150, type: 'square', t: 0.12, d: 0.22, v: 0.09, slide: -40 }); },
  correct: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ f, type: 'triangle', t: i * 0.07, d: 0.3, v: 0.2 })),
  combo: () => [783.99, 987.77, 1174.66].forEach((f, i) => tone({ f, type: 'sine', t: i * 0.05, d: 0.22, v: 0.16 })),
  win: () => {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => tone({ f, type: 'triangle', t: i * 0.11, d: 0.34, v: 0.2 }));
    tone({ f: 261.63, type: 'sine', t: 0, d: 1.1, v: 0.16 });
  },
  lose: () => [392, 349.23, 311.13, 261.63].forEach((f, i) => tone({ f, type: 'triangle', t: i * 0.16, d: 0.36, v: 0.18 })),
  tick: () => tone({ f: 1500, type: 'sine', d: 0.04, v: 0.08 }),
  pop: () => tone({ f: 660, type: 'sine', d: 0.09, v: 0.16, slide: 300 }),
  star: () => tone({ f: 1046.5, type: 'triangle', d: 0.25, v: 0.18, slide: 500 }),
};

export function sfx(name) {
  if (!getState().settings.sfx) return;
  try { SFX[name]?.(); } catch { /* audio not available */ }
}

// Gentle generative music: soft pentatonic pad + plucks, low volume.
const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
export function setMusic(on) {
  if (!on) {
    clearInterval(musicTimer); musicTimer = null;
    if (musicGain) { musicGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); }
    return;
  }
  const c = ac(); if (!c || musicTimer) return;
  if (!musicGain) { musicGain = c.createGain(); musicGain.connect(master); }
  musicGain.gain.setTargetAtTime(0.5, c.currentTime, 0.5);
  let step = 0;
  const chords = [[0, 2, 4], [3, 5, 7], [1, 4, 6], [2, 4, 7]];
  const play = () => {
    if (document.hidden) return;
    const ch = chords[Math.floor(step / 8) % chords.length];
    if (step % 8 === 0) ch.forEach((k) => tone({ f: SCALE[k] / 2, type: 'sine', d: 3.6, v: 0.05, out: musicGain }));
    if (Math.random() < 0.55) tone({ f: SCALE[ch[Math.floor(Math.random() * 3)]] * (Math.random() < 0.3 ? 2 : 1), type: 'triangle', d: 0.5, v: 0.045, out: musicGain });
    step++;
  };
  play();
  musicTimer = setInterval(play, 450);
}

// Haptics: Capacitor plugin on Android, navigator.vibrate elsewhere.
let hapt = null;
if (isNative()) import('@capacitor/haptics').then((m) => { hapt = m; }).catch(() => {});
export function buzz(kind = 'light') {
  if (!getState().settings.vibration) return;
  const ms = { light: 12, medium: 25, wrong: [40, 50, 40], success: [15, 40, 25] }[kind] || 12;
  try {
    if (hapt) {
      if (kind === 'wrong') hapt.Haptics.notification({ type: hapt.NotificationType.Error });
      else if (kind === 'success') hapt.Haptics.notification({ type: hapt.NotificationType.Success });
      else hapt.Haptics.impact({ style: kind === 'medium' ? hapt.ImpactStyle.Medium : hapt.ImpactStyle.Light });
    } else navigator.vibrate?.(ms);
  } catch { /* no vibration */ }
}

// Unlock audio on first gesture (autoplay policies).
addEventListener('pointerdown', function once() {
  ac(); removeEventListener('pointerdown', once);
  if (getState().settings.music) setMusic(true);
}, { once: true });
