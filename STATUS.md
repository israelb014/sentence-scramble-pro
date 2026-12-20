# מצב הפרויקט – Sentence Scramble Pro

עודכן: 20 בדצמבר 2026 · גרסה 1.0.2

## קישורים

- משחק בדפדפן (PWA, אפשר להתקין): https://israelb014.github.io/sentence-scramble-pro/
- דף הורדות (מזהה את המכשיר): https://israelb014.github.io/sentence-scramble-pro/download/
- גרסאות להורדה: https://github.com/israelb014/sentence-scramble-pro/releases/latest
- קישור קצר (עדיין לא פעיל, ראו "חסום"): https://ib-fix.com/scramble-pro

## מה עובד ונבדק

- 3,000 משפטים: 1,500 באנגלית ו־1,500 בעברית, לכל אחד תרגום וכל סדרי המילים הנכונים. בודק אוטומטי (`npm run validate`) ו־4 סבבי הגהה.
- כל המצבים: מסע (100 שלבים לכל שפה), אתגר יומי, נגד השעון, הישרדות, אימון, משחק עם חברים.
- ממשק באנגלית ובעברית (RTL מלא), שפת משפטים נפרדת, תרגום אחרי פתרון.
- מקלדת במחשב, גרירה, רמז, ערבוב, ביטול.
- פרופיל, 16 דמויות, רמות, 30 הישגים, סטטיסטיקה, ייצוא וייבוא התקדמות.
- הגדרות מלאות כולל ערכה בהירה וגודל טקסט.
- עבודה בלי רשת (Service Worker) והודעת עדכון בדפדפן.
- משחק עם חברים: חדרים של 2–5 שחקנים דרך Supabase Realtime, נבדק עם 3 שחקנים אמיתיים מעל הרשת ועם 4 שחקנים מקומית.
- בדיקות: 18 בדיקות יחידה ו־26 בדיקות קצה לקצה (`npm run e2e`), כולן עוברות. רצות גם ב־CI בכל דחיפה.

## בנייה ושחרור

- דחיפה ל־main: בדיקות, בנייה ופרסום ל־GitHub Pages.
- תג `vX.Y.Z` (אחרי עדכון הגרסה ב־package.json וב־desktop/package.json): בונה APK חתום, התקנה ל־Windows ו־deb ל־Linux ומעלה ל־Release.
- מפתח החתימה של אנדרואיד: `~/work/keystores/sentence-scramble-pro/` (וגם בסודות של הריפו).
- עדכונים: דפדפן – הודעה וטעינה מחדש; Windows – עדכון אוטומטי (electron-updater); אנדרואיד ו־Linux – הודעה עם קישור להורדת הגרסה החדשה.
- בדיקות מקומיות צריכות Node 22: `export PATH=/home/ib/work/_tools/node22/bin:$PATH`.

## חסום – מחכה לפעולה

1. **טבלאות Supabase** (לוח תוצאות יומי עולמי ודיווחי קריסות מהדפדפן): הקובץ `supabase/migrations/20261220_ssp_init.sql` מוכן (טבלאות `ssp_` בלבד, RLS, GRANT), אבל לא הוחל: ה־CLI לא מחובר, והרצה דרך סוד של ריפו אחר נחסמה. עד אז המשחק מציג "לוח התוצאות לא זמין" ושאר המשחק עובד. כדי להחיל: `supabase login`, ואז `supabase link --project-ref qyrbslobnelwdipguihs` ו־`supabase db push`.
2. **קישור קצר ib-fix.com/scramble-pro**: הקבצים ב־`ibfix/scramble-pro/` והפעולה `.github/workflows/ibfix.yml` מוכנים ומעלים רק את התיקייה הזו. חסרים הסודות `IBFIX_FTP_USERNAME` ו־`IBFIX_FTP_PASSWORD` (חשבון FTP ששורשו public_html). גם הקישור של המשחק המקורי לא פעיל מאותה סיבה.

## לא נבדק

- טלפון אנדרואיד אמיתי, מחשב Windows אמיתי.
- קריסות מהדפדפן מגיעות ל־ntfy רק אחרי החלת הטבלאות (באפליקציות עצמן הן נשלחות ישירות).
