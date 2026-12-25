# קופה קטנה

אפליקציה למעקב אחרי הוצאות, בעברית: כמה הוצאתי החודש, על מה, וכמה עוד אפשר להוציא עד סוף החודש. תשלומים באפל פי נרשמים לבד, וגם הודעות חיוב מחברות האשראי וקבלות מצולמות נקלטים בלי הקלדה.

**למי:** סטודנטים, צעירים ומשפחות צעירות שמשלמים בעיקר בכרטיס, ורוצים לדעת מה קורה עם הכסף במהלך החודש, לא רק בסופו.

**מצב:** גרסה ראשונה עובדת. האתר זמין כ-PWA, ויש אפליקציה לאייפון בבדיקות (התקנה עצמית). עכשיו בודקים את הרישום האוטומטי באייפון אמיתי ואת הפענוח מול הודעות חיוב אמיתיות.

**צוות:** יובל מיטרני (בעלת המוצר), סאלח גבר (מנהל התהליך)

## הגשת אמצע: מסמכים

| מסמך | קישור |
|---|---|
| הצעה וסקופ | [docs/01-proposal.md](docs/01-proposal.md) |
| דרישות: מה המערכת עושה, 3 סיפורי משתמש (MVP), בדיקות קבלה, תרחיש שימוש | [docs/03-requirements.md](docs/03-requirements.md) |
| באקלוג (משימות, עדיפויות וספרינטים) | [docs/backlog.md](docs/backlog.md) |
| תכנון מערכת: ארכיטקטורה, רכיבים, חלוקת החלטות ומשימות, ומבנה הקוד והנתונים | [docs/04-design.md](docs/04-design.md) |
| תרשים Use Case | [docs/diagrams/use-case.png](docs/diagrams/use-case.png) |
| תרשים Class | [docs/diagrams/class.png](docs/diagrams/class.png) |
| תרשים Sequence | [docs/diagrams/sequence.png](docs/diagrams/sequence.png) |
| סקיצה של המסך הראשי | [docs/ui-sketch.png](docs/ui-sketch.png) |

## איך מריצים

- **בדפדפן:** מגישים את התיקייה כאתר סטטי, למשל `python3 -m http.server 8000`, ופותחים `http://localhost:8000`. עם נתוני דוגמה: `http://localhost:8000/?demo`.
- **באייפון:** בכל שינוי ב-`native/`, GitHub Actions בונה `kupa.ipa` (Actions ← iPhone app ← Artifacts, או התג `ios-build`). מתקינים עם SideStore ו-Apple ID רגיל, ואז מגדירים בקיצורים אוטומציה של הארנק עם הפעולה "רישום תשלום". פרטים ב-[native/README.md](native/README.md).
- **בדיקות:** `node tests/acceptance.cjs` (בדיקות קבלה) ו-`node tests/edge-cases.cjs` (בדיקות קצה). צריך Playwright. התוצאות ב-[docs/tests.md](docs/tests.md).

## הגשה שנייה: מסמכים

| מסמך | קישור |
|---|---|
| חלוקת עבודה | [docs/work-split.md](docs/work-split.md) |
| תכנון עבודה | [docs/work-plan.md](docs/work-plan.md) |
| איך כל דבר עובד: מי עושה מה, איפה יש AI, ותרשימים של סריקת קבלה, Apple Pay, הודעות חיוב ותזכורות | [docs/how-it-works.md](docs/how-it-works.md) |
| הערות ספרינט | [docs/sprints.md](docs/sprints.md) |
| בדיקות ותוצאות | [docs/tests.md](docs/tests.md) |
| הדוח הסופי | [report/final-report.pdf](report/final-report.pdf) ([מקור](report/final-report.md)) |
| כל המסמכים בקובץ HTML אחד, נוח לקריאה | [submission/kupa-submission.html](submission/kupa-submission.html) |

## מבנה הקוד

- `index.html`, `app.js`: הממשק, המצב ושמירת הנתונים.
- `charges.js`: הודעות חיוב.
- `scan.js`: קבלות.
- `extras.js`, `warranty.js`, `report.js`: תוספות, אחריות ודוח PDF.
- `push.js`, `sw.js`: תזכורות ועבודה בלי אינטרנט.
- `native.js`, `native/`: האפליקציה לאייפון (Capacitor ו-Swift). פרטים ב-[native/README.md](native/README.md).
- `server/worker.js`: שרת התזכורות ב-Cloudflare.

הפירוט ברמת הקוד, כולל הפונקציות שבכל קובץ, מבנה הנתונים והסיפור המרכזי לפי שמות הפונקציות, נמצא ב[מסמך התכנון](docs/04-design.md).

## עבודה עם כלי AI

| כלי | גרסה | איפה השתמשנו | איך |
|---|---|---|---|
| Claude Code (Anthropic) | Claude Opus 5.5 | קוד: הממשק, פענוח הודעות חיוב, האפליקציה לאייפון. מסמכי ההגשה ותרשימים | ביקשנו בעברית, בדקנו כל שינוי בבדיקות אוטומטיות (Playwright, סימולטור אייפון ב-GitHub Actions) ובטלפון, ותיקנו |

**בדיקה:** כל פלט נבדק מול הדרישות במסמך הדרישות לפני שהוכנס.

**מידע שלא הוזן:** לא הזנו לכלי AI מידע אישי, פרטי כרטיסים או מידע של המכללה. בבדיקות השתמשנו בנתונים מומצאים ובמצב הדגמה.
