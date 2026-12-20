// After `vite build`: writes dist/sw.js (precaches every built file, new cache name per build)
// and dist/version.json (read by the Android/Linux update checks and the download page).
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const dist = 'dist';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(relative(dist, p).split('\\').join('/'));
  }
})(dist);
const precache = files.filter((f) => !/^(sw\.js|version\.json)$/.test(f) && !f.endsWith('.map') && !f.startsWith('icons/og'));
const hash = createHash('sha256');
for (const f of precache) hash.update(f).update(readFileSync(join(dist, f)));
const tpl = readFileSync('scripts/sw-template.js', 'utf8');
hash.update(tpl);
const build = hash.digest('hex').slice(0, 10);
writeFileSync(join(dist, 'sw.js'), tpl
  .replace('__CACHE__', JSON.stringify(`ssp-${pkg.version}-${build}`))
  .replace('__FILES__', JSON.stringify(['./', ...precache])));
writeFileSync(join(dist, 'version.json'), JSON.stringify({ version: pkg.version, build }, null, 1));
console.log(`sw.js: ${precache.length} files, cache ssp-${pkg.version}-${build}`);
