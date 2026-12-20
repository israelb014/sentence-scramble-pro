// Root package.json is the single source of truth: copy its version here, and the app icon into build/.
// Also checks that the web build (../dist) exists, since it is bundled into the app.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const here = path.resolve(__dirname, '..');
const want = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const pf = path.join(here, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pf, 'utf8'));
if (pkg.version !== want) {
  pkg.version = want;
  fs.writeFileSync(pf, JSON.stringify(pkg, null, 2) + '\n');
  console.log('desktop version ->', want);
}
fs.mkdirSync(path.join(here, 'build'), { recursive: true });
fs.copyFileSync(path.join(root, 'build', 'icon.png'), path.join(here, 'build', 'icon.png'));
if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('../dist/index.html missing – run `npm run build` in the project root first');
  process.exit(1);
}
