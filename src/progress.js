// Records a finished game into the device store: stats, XP, campaign stars, daily streak, achievements.
import { setState, getState } from './store.js';
import { evaluate } from './achievements.js';
import { nextStreak, xpLevel } from './engine.js';

// summary: { mode, lang, score, sentences: [{level, ms, wrong, hints, points}], campaign?: {n, stars},
//            daily?: {day}, mp?: {won} }
export function recordGame(sum) {
  const before = getState();
  const prevLevel = xpLevel(before.profile.xp).level;
  let fresh = [], xp = 0, bests = {};
  setState((s) => {
    const st = s.stats;
    const solved = sum.sentences.length;
    const wrong = sum.sentences.reduce((a, x) => a + x.wrong, 0);
    const hints = sum.sentences.reduce((a, x) => a + x.hints, 0);
    if (sum.mode !== 'practice') { st.games++; st.perLang[sum.lang].games++; }
    st.sentences += solved; st.perLang[sum.lang].sentences += solved;
    st.checks += solved + wrong; st.wrongChecks += wrong; st.hints += hints;
    st.totalScore += sum.score || 0; st.perLang[sum.lang].score += sum.score || 0;
    let run = 0;
    for (const x of sum.sentences) {
      run = x.wrong === 0 && x.hints === 0 ? run + 1 : 0;
      if (run > st.bestCombo) st.bestCombo = run;
      if (st.fastest[x.level] == null || x.ms < st.fastest[x.level]) { st.fastest[x.level] = Math.round(x.ms); bests.fastest = true; }
    }
    if (solved >= 5 && wrong === 0 && hints === 0 && sum.mode !== 'practice') st.perfectGames++;
    if (sum.mode === 'practice') st.practiceSolved += solved;
    if (sum.mode === 'timeattack') {
      if (solved > st.bestTA) { st.bestTA = solved; bests.ta = true; }
      if (sum.score > st.bestTAScore) { st.bestTAScore = sum.score; bests.taScore = true; }
    }
    if (sum.mode === 'survival' && solved > st.bestSurvival) { st.bestSurvival = solved; bests.survival = true; }
    if (sum.mode === 'friends') { st.mpGames++; if (sum.mp?.won) st.mpWins++; }
    if (sum.campaign) {
      const prev = s.campaign[sum.lang][sum.campaign.n] || 0;
      if (sum.campaign.stars > prev) s.campaign[sum.lang][sum.campaign.n] = sum.campaign.stars;
    }
    if (sum.daily) {
      const key = `${sum.daily.day}:${sum.lang}`;
      if (!s.daily.results[key]) {
        s.daily.results[key] = { score: sum.score, ms: sum.daily.ms, mistakes: wrong + hints };
        st.dailyCount++;
      }
      s.daily.streak = nextStreak(s.daily.lastDay, s.daily.streak, sum.daily.day);
      s.daily.lastDay = sum.daily.day;
      s.daily.best = Math.max(s.daily.best, s.daily.streak);
      // keep 60 days of daily results
      const keys = Object.keys(s.daily.results).sort();
      keys.slice(0, Math.max(0, keys.length - 120)).forEach((k) => delete s.daily.results[k]);
    }
    xp = sum.mode === 'practice' ? solved * 3 : Math.round((sum.score || 0) / 10) + solved * 5 + (sum.campaign ? sum.campaign.stars * 10 : 0);
    s.profile.xp += xp;
    fresh = evaluate(s);
    const now = Date.now();
    fresh.forEach((id) => { s.profile.achievements[id] = now; });
    return s;
  });
  const newLevel = xpLevel(getState().profile.xp).level;
  return { xp, fresh, prevLevel, newLevel, bests };
}

// Daily streak shown on the home screen: broken if the last completed day is before yesterday.
export function liveStreak(s, today) {
  if (!s.daily.lastDay) return 0;
  const d = Math.round((Date.parse(today) - Date.parse(s.daily.lastDay)) / 86400000);
  return d <= 1 ? s.daily.streak : 0;
}
