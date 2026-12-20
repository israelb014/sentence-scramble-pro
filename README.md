# Sentence Scramble Pro

Put the scrambled words back in order, in English or Hebrew. 3,000 sentences, a 100-level campaign per language, a daily challenge, time attack, survival, practice, and live rooms for 2–5 friends.

- Play: https://israelb014.github.io/sentence-scramble-pro/
- Download (Android, Windows, Linux): https://israelb014.github.io/sentence-scramble-pro/download/

## Develop

```sh
npm ci
npm run dev        # http://localhost:4393
npm run validate   # check the sentence banks
npm test           # unit tests
npm run build && npm run e2e   # end-to-end (Playwright + Chrome; Node 22+)
```

`node tests/e2e.mjs --live-mp` also runs a 3-player room over Supabase Realtime. `--shots DIR` saves screenshots.

## Release

Bump `version` in `package.json` and `desktop/package.json`, commit, push, then tag `vX.Y.Z`. The release workflow builds the signed APK, the Windows installer and the Linux .deb.

Status (Hebrew): [STATUS.md](STATUS.md).
