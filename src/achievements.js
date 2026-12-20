// 30 achievements. Each is derived from stored stats/progress, so they can be re-evaluated at any time.
import { campaignStars, campaignMax } from './store.js';
import { xpLevel } from './engine.js';

const three = (s) => ['en', 'he'].reduce((n, l) => n + Object.values(s.campaign[l] || {}).filter((v) => v === 3).length, 0);
const hardThree = (s) => ['en', 'he'].some((l) => Object.entries(s.campaign[l] || {}).some(([k, v]) => +k >= 67 && v === 3));
const stars = (s) => campaignStars(s, 'en') + campaignStars(s, 'he');
const st = (s) => s.stats;

// tier: 1 bronze, 2 silver, 3 gold, 4 special
export const ACHIEVEMENTS = [
  { id: 'first_word', icon: 'check', tier: 1, en: ['First steps', 'Solve your first sentence.'], he: ['צעד ראשון', 'לפתור את המשפט הראשון.'], ok: (s) => st(s).sentences >= 1 },
  { id: 'first_game', icon: 'play', tier: 1, en: ['Warmed up', 'Finish your first game.'], he: ['התחממות', 'לסיים משחק ראשון.'], ok: (s) => st(s).games >= 1 },
  { id: 's100', icon: 'book', tier: 1, en: ['Word worker', 'Solve 100 sentences.'], he: ['עובד מילים', 'לפתור 100 משפטים.'], ok: (s) => st(s).sentences >= 100 },
  { id: 's500', icon: 'book', tier: 2, en: ['Sentence smith', 'Solve 500 sentences.'], he: ['נפח משפטים', 'לפתור 500 משפטים.'], ok: (s) => st(s).sentences >= 500 },
  { id: 's1000', icon: 'book', tier: 3, en: ['Grand librarian', 'Solve 1,000 sentences.'], he: ['ספרן ראשי', 'לפתור 1,000 משפטים.'], ok: (s) => st(s).sentences >= 1000 },
  { id: 'perfect', icon: 'sparkle', tier: 2, en: ['Flawless', 'Finish a game of 5+ sentences with no mistakes and no hints.'], he: ['בלי פספוס', 'לסיים משחק של 5 משפטים ומעלה בלי טעויות ובלי רמזים.'], ok: (s) => st(s).perfectGames >= 1 },
  { id: 'combo5', icon: 'flame', tier: 1, en: ['On a roll', 'Reach a x5 combo.'], he: ['על הגל', 'להגיע לרצף x5.'], ok: (s) => st(s).bestCombo >= 5 },
  { id: 'combo10', icon: 'flame', tier: 3, en: ['Unstoppable', 'Reach a x10 combo.'], he: ['אי אפשר לעצור', 'להגיע לרצף x10.'], ok: (s) => st(s).bestCombo >= 10 },
  { id: 'fast_easy', icon: 'bolt', tier: 1, en: ['Quick fingers', 'Solve an easy sentence in under 4 seconds.'], he: ['אצבעות זריזות', 'לפתור משפט קל בפחות מ־4 שניות.'], ok: (s) => st(s).fastest.easy != null && st(s).fastest.easy < 4000 },
  { id: 'fast_medium', icon: 'bolt', tier: 2, en: ['Speed reader', 'Solve a medium sentence in under 8 seconds.'], he: ['קורא מהיר', 'לפתור משפט בינוני בפחות מ־8 שניות.'], ok: (s) => st(s).fastest.medium != null && st(s).fastest.medium < 8000 },
  { id: 'fast_hard', icon: 'rocket', tier: 3, en: ['Lightning', 'Solve a hard sentence in under 15 seconds.'], he: ['ברק', 'לפתור משפט קשה בפחות מ־15 שניות.'], ok: (s) => st(s).fastest.hard != null && st(s).fastest.hard < 15000 },
  { id: 'c10', icon: 'map', tier: 1, en: ['Explorer', 'Pass campaign level 10.'], he: ['מגלה דרכים', 'לעבור את שלב 10 במסע.'], ok: (s) => campaignMax(s) >= 10 },
  { id: 'c33', icon: 'map', tier: 2, en: ['Easy street', 'Pass every easy level (33).'], he: ['הדרך הקלה', 'לעבור את כל השלבים הקלים (33).'], ok: (s) => campaignMax(s) >= 33 },
  { id: 'c66', icon: 'map', tier: 2, en: ['Halfway hero', 'Pass level 66.'], he: ['גיבור חצי הדרך', 'לעבור את שלב 66.'], ok: (s) => campaignMax(s) >= 66 },
  { id: 'c100', icon: 'crown', tier: 4, en: ['Champion', 'Pass level 100.'], he: ['אלוף המסע', 'לעבור את שלב 100.'], ok: (s) => campaignMax(s) >= 100 },
  { id: 'stars100', icon: 'star', tier: 2, en: ['Star collector', 'Collect 100 campaign stars.'], he: ['אספן כוכבים', 'לאסוף 100 כוכבים במסע.'], ok: (s) => stars(s) >= 100 },
  { id: 'three20', icon: 'star', tier: 3, en: ['Triple threat', 'Get 3 stars on 20 levels.'], he: ['שלושה כוכבים', 'לקבל 3 כוכבים ב־20 שלבים.'], ok: (s) => three(s) >= 20 },
  { id: 'hard3', icon: 'medal', tier: 3, en: ['Hard as nails', 'Get 3 stars on a hard level.'], he: ['קשוח', 'לקבל 3 כוכבים בשלב קשה.'], ok: hardThree },
  { id: 'daily1', icon: 'calendar', tier: 1, en: ['Daily player', 'Finish a Daily Challenge.'], he: ['שחקן יומי', 'לסיים אתגר יומי.'], ok: (s) => st(s).dailyCount >= 1 },
  { id: 'streak3', icon: 'flame', tier: 1, en: ['Three in a row', 'Reach a 3-day daily streak.'], he: ['שלושה ברצף', 'רצף של 3 ימים באתגר היומי.'], ok: (s) => s.daily.best >= 3 },
  { id: 'streak7', icon: 'flame', tier: 2, en: ['Week warrior', 'Reach a 7-day daily streak.'], he: ['לוחם שבועי', 'רצף של 7 ימים באתגר היומי.'], ok: (s) => s.daily.best >= 7 },
  { id: 'streak30', icon: 'trophy', tier: 4, en: ['Habit formed', 'Reach a 30-day daily streak.'], he: ['הרגל קבוע', 'רצף של 30 ימים באתגר היומי.'], ok: (s) => s.daily.best >= 30 },
  { id: 'ta10', icon: 'clock', tier: 2, en: ['Beat the clock', 'Solve 10 sentences in one Time Attack.'], he: ['ניצחון על השעון', 'לפתור 10 משפטים במשחק נגד השעון אחד.'], ok: (s) => st(s).bestTA >= 10 },
  { id: 'ta3000', icon: 'clock', tier: 3, en: ['Time lord', 'Score 3,000 in one Time Attack.'], he: ['אדון הזמן', 'לצבור 3,000 נקודות במשחק נגד השעון אחד.'], ok: (s) => st(s).bestTAScore >= 3000 },
  { id: 'surv15', icon: 'heart', tier: 2, en: ['Survivor', 'Solve 15 sentences in Survival.'], he: ['שורד', 'לפתור 15 משפטים בהישרדות.'], ok: (s) => st(s).bestSurvival >= 15 },
  { id: 'surv30', icon: 'heart', tier: 3, en: ['Iron heart', 'Solve 30 sentences in Survival.'], he: ['לב ברזל', 'לפתור 30 משפטים בהישרדות.'], ok: (s) => st(s).bestSurvival >= 30 },
  { id: 'practice50', icon: 'target', tier: 1, en: ['Practice makes perfect', 'Solve 50 sentences in Practice.'], he: ['תרגול עושה מושלם', 'לפתור 50 משפטים באימון.'], ok: (s) => st(s).practiceSolved >= 50 },
  { id: 'bilingual', icon: 'translate', tier: 2, en: ['Bilingual', 'Solve 25 sentences in each language.'], he: ['דו־לשוני', 'לפתור 25 משפטים בכל שפה.'], ok: (s) => st(s).perLang.en.sentences >= 25 && st(s).perLang.he.sentences >= 25 },
  { id: 'mp1', icon: 'users', tier: 1, en: ['Social butterfly', 'Play a game with friends.'], he: ['חברותי', 'לשחק משחק עם חברים.'], ok: (s) => st(s).mpGames >= 1 },
  { id: 'mpwin', icon: 'crown', tier: 3, en: ['Room champion', 'Win a game with friends.'], he: ['אלוף החדר', 'לנצח במשחק עם חברים.'], ok: (s) => st(s).mpWins >= 1 },
];

export const TIER_COLORS = {
  1: ['#e7a76c', '#9a5a2a'],
  2: ['#d7e0f5', '#7b89ad'],
  3: ['#ffd25e', '#c68a0d'],
  4: ['#b9a2ff', '#6b46d8'],
};

// Returns ids that are newly unlocked (and records them).
export function evaluate(state) {
  const fresh = [];
  const lvl = xpLevel(state.profile.xp).level;
  for (const a of ACHIEVEMENTS) {
    if (state.profile.achievements[a.id]) continue;
    if (a.ok(state, lvl)) fresh.push(a.id);
  }
  return fresh;
}
