// Original SVG avatars: 16 little characters built from a shared kit of shapes.
// [background, body color, ears, eyes, mouth, extra, belly/accent]
const A = [
  ['#3b5bff', '#ffb547', 'cat', 'dots', 'smile', 'whiskers', '#ffe3b0'],     // fox-ish cat
  ['#14b8a6', '#f8f3e6', 'round', 'big', 'smile', 'cheeks', '#ffd1d1'],      // bear cub
  ['#ff5c7a', '#ffe9ef', 'bunny', 'dots', 'tooth', 'cheeks', '#ff9fb4'],     // bunny
  ['#7c3aed', '#9ff0c9', 'antenna', 'visor', 'line', 'bolts', '#5fd6a0'],    // robot
  ['#0ea5e9', '#ffffff', 'none', 'big', 'beak', 'belly', '#ffb020'],         // penguin
  ['#22c55e', '#a3e635', 'none', 'frog', 'wide', 'cheeks', '#ecfccb'],       // frog
  ['#f97316', '#ffd28a', 'mane', 'dots', 'smile', 'nose', '#c2410c'],        // lion
  ['#334155', '#f1f5f9', 'round', 'panda', 'smile', 'nose', '#1e293b'],      // panda
  ['#ec4899', '#c4b5fd', 'horns', 'one', 'wide', 'spots', '#a78bfa'],        // monster
  ['#0f766e', '#5eead4', 'fin', 'big', 'smile', 'spots', '#ccfbf1'],         // whale-ish
  ['#6366f1', '#86efac', 'antenna', 'three', 'o', 'none', '#4ade80'],        // alien
  ['#eab308', '#fff7cc', 'tuft', 'big', 'beak', 'cheeks', '#fb923c'],        // chick
  ['#b45309', '#d6a77a', 'owl', 'owl', 'beak', 'belly', '#f5deb3'],          // owl
  ['#059669', '#86efac', 'spikes', 'dots', 'tooth', 'spots', '#bbf7d0'],     // dino
  ['#dc2626', '#fde68a', 'round', 'sleepy', 'smile', 'cheeks', '#fca5a5'],   // hamster
  ['#1d4ed8', '#93c5fd', 'tentacle', 'big', 'o', 'cheeks', '#bfdbfe'],       // octopus
];
export const AVATAR_COUNT = A.length;

function Ears({ k, c, a }) {
  switch (k) {
    case 'cat': return <><path d="M20 30 L26 10 L38 24Z" fill={c} /><path d="M80 30 L74 10 L62 24Z" fill={c} /><path d="M24 26 L27 16 L33 23Z" fill={a} /><path d="M76 26 L73 16 L67 23Z" fill={a} /></>;
    case 'round': return <><circle cx="26" cy="26" r="11" fill={c} /><circle cx="74" cy="26" r="11" fill={c} /><circle cx="26" cy="26" r="5" fill={a} /><circle cx="74" cy="26" r="5" fill={a} /></>;
    case 'bunny': return <><rect x="28" y="2" width="13" height="34" rx="6.5" fill={c} /><rect x="59" y="2" width="13" height="34" rx="6.5" fill={c} /><rect x="31.5" y="7" width="6" height="24" rx="3" fill={a} /><rect x="62.5" y="7" width="6" height="24" rx="3" fill={a} /></>;
    case 'antenna': return <><path d="M50 22 V8" stroke={c} stroke-width="4" stroke-linecap="round" /><circle cx="50" cy="7" r="5" fill={a} /></>;
    case 'mane': return <circle cx="50" cy="54" r="40" fill={a} />;
    case 'horns': return <><path d="M28 28 Q20 12 30 6 Q30 18 38 24Z" fill="#fff7ed" /><path d="M72 28 Q80 12 70 6 Q70 18 62 24Z" fill="#fff7ed" /></>;
    case 'fin': return <path d="M50 20 Q58 6 66 10 Q58 14 56 22Z" fill={c} />;
    case 'tuft': return <path d="M46 22 Q44 10 50 8 Q48 16 54 21 Q56 12 60 12 Q56 18 56 24Z" fill={a} />;
    case 'owl': return <><path d="M22 30 L24 12 L38 24Z" fill={c} /><path d="M78 30 L76 12 L62 24Z" fill={c} /></>;
    case 'spikes': return <path d="M30 26 L36 12 L42 24 L50 9 L58 24 L64 12 L70 26Z" fill={a} />;
    case 'tentacle': return <><path d="M24 74 Q18 92 10 90" stroke={c} stroke-width="8" stroke-linecap="round" fill="none" /><path d="M76 74 Q82 92 90 90" stroke={c} stroke-width="8" stroke-linecap="round" fill="none" /></>;
    default: return null;
  }
}
function Eyes({ k }) {
  const ink = '#18204a';
  switch (k) {
    case 'dots': return <><circle cx="40" cy="52" r="4.5" fill={ink} /><circle cx="60" cy="52" r="4.5" fill={ink} /></>;
    case 'big': return <><circle cx="39" cy="51" r="8" fill="#fff" /><circle cx="61" cy="51" r="8" fill="#fff" /><circle cx="40" cy="52" r="4.5" fill={ink} /><circle cx="62" cy="52" r="4.5" fill={ink} /><circle cx="41.5" cy="50" r="1.6" fill="#fff" /><circle cx="63.5" cy="50" r="1.6" fill="#fff" /></>;
    case 'visor': return <><rect x="28" y="44" width="44" height="15" rx="7.5" fill={ink} /><rect x="34" y="48" width="9" height="7" rx="3" fill="#5ef0ff" /><rect x="57" y="48" width="9" height="7" rx="3" fill="#5ef0ff" /></>;
    case 'frog': return <><circle cx="35" cy="34" r="10" fill="#fff" /><circle cx="65" cy="34" r="10" fill="#fff" /><circle cx="36" cy="35" r="5" fill={ink} /><circle cx="66" cy="35" r="5" fill={ink} /></>;
    case 'panda': return <><ellipse cx="38" cy="52" rx="8" ry="10" fill="#1e293b" transform="rotate(-20 38 52)" /><ellipse cx="62" cy="52" rx="8" ry="10" fill="#1e293b" transform="rotate(20 62 52)" /><circle cx="39" cy="51" r="3" fill="#fff" /><circle cx="61" cy="51" r="3" fill="#fff" /></>;
    case 'one': return <><circle cx="50" cy="48" r="12" fill="#fff" /><circle cx="51" cy="49" r="6" fill={ink} /><circle cx="53" cy="46" r="2" fill="#fff" /></>;
    case 'three': return <><circle cx="36" cy="54" r="5" fill={ink} /><circle cx="50" cy="44" r="5" fill={ink} /><circle cx="64" cy="54" r="5" fill={ink} /></>;
    case 'owl': return <><circle cx="38" cy="50" r="11" fill="#fff" /><circle cx="62" cy="50" r="11" fill="#fff" /><circle cx="38" cy="51" r="5.5" fill={ink} /><circle cx="62" cy="51" r="5.5" fill={ink} /></>;
    case 'sleepy': return <><path d="M34 52 Q40 57 46 52" stroke={ink} stroke-width="3.5" fill="none" stroke-linecap="round" /><path d="M54 52 Q60 57 66 52" stroke={ink} stroke-width="3.5" fill="none" stroke-linecap="round" /></>;
    default: return null;
  }
}
function Mouth({ k }) {
  const ink = '#18204a';
  switch (k) {
    case 'smile': return <path d="M42 66 Q50 73 58 66" stroke={ink} stroke-width="3.5" fill="none" stroke-linecap="round" />;
    case 'tooth': return <><path d="M42 65 Q50 72 58 65" stroke={ink} stroke-width="3.5" fill="none" stroke-linecap="round" /><rect x="47" y="67" width="6" height="6" rx="1.5" fill="#fff" stroke={ink} stroke-width="1.5" /></>;
    case 'line': return <><rect x="38" y="66" width="24" height="6" rx="3" fill="#18204a" /><path d="M44 66v6M50 66v6M56 66v6" stroke="#9ff0c9" stroke-width="1.5" /></>;
    case 'beak': return <path d="M44 62 L56 62 L50 71Z" fill="#ffb020" stroke="#c2410c" stroke-width="1.5" stroke-linejoin="round" />;
    case 'wide': return <path d="M34 63 Q50 78 66 63 Z" fill="#7f1d1d" stroke={ink} stroke-width="2.5" stroke-linejoin="round" />;
    case 'o': return <ellipse cx="50" cy="68" rx="5" ry="6" fill="#7f1d1d" stroke={ink} stroke-width="2.5" />;
    default: return null;
  }
}
function Extra({ k, a }) {
  switch (k) {
    case 'whiskers': return <path d="M24 62h10M24 68l10-2M76 62H66M76 68l-10-2" stroke="#18204a" stroke-width="2" stroke-linecap="round" opacity=".5" />;
    case 'cheeks': return <><circle cx="31" cy="63" r="5" fill={a} opacity=".8" /><circle cx="69" cy="63" r="5" fill={a} opacity=".8" /></>;
    case 'bolts': return <><circle cx="22" cy="56" r="4" fill="#18204a" /><circle cx="78" cy="56" r="4" fill="#18204a" /></>;
    case 'belly': return <ellipse cx="50" cy="80" rx="18" ry="12" fill={a} />;
    case 'nose': return <ellipse cx="50" cy="60" rx="5" ry="3.5" fill="#18204a" />;
    case 'spots': return <><circle cx="30" cy="40" r="4" fill={a} /><circle cx="70" cy="70" r="5" fill={a} /><circle cx="72" cy="38" r="3" fill={a} /></>;
    default: return null;
  }
}

export function AvatarSvg({ id = 0 }) {
  const [bg, body, ears, eyes, mouth, extra, acc] = A[((id % A.length) + A.length) % A.length];
  const head = ears === 'antenna' && eyes === 'visor'
    ? <rect x="20" y="24" width="60" height="58" rx="16" fill={body} />
    : <ellipse cx="50" cy="56" rx="31" ry="30" fill={body} />;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={bg} />
      <circle cx="50" cy="118" r="52" fill="rgba(255,255,255,.12)" />
      {ears === 'mane' ? <Ears k={ears} c={body} a={acc} /> : null}
      {ears !== 'mane' && ears !== 'tentacle' ? <Ears k={ears} c={body} a={acc} /> : null}
      {ears === 'tentacle' ? <Ears k={ears} c={body} a={acc} /> : null}
      {head}
      {extra === 'belly' ? <Extra k={extra} a={acc} /> : null}
      <Eyes k={eyes} />
      <Mouth k={mouth} />
      {extra !== 'belly' ? <Extra k={extra} a={acc} /> : null}
    </svg>
  );
}

export function Avatar({ id, size = 44, round }) {
  return (
    <div class="avatar" style={{ width: size, height: size, borderRadius: round ? '50%' : undefined }}>
      <AvatarSvg id={id} />
    </div>
  );
}
