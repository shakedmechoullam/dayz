# הקמת Dayz כאפליקציה אמיתית 🚀

המדריך הזה מעלה את Dayz לאינטרנט, מוסיף התחברות עם Google ומסנכרן את המידע בין הטלפון למחשב.
צריך לפתוח 3 חשבונות חינמיים. כל שלב לוקח כמה דקות. ⏱️ בערך 30 דקות בסך הכל.

> 🔒 **פרטיות:** הקוד של האפליקציה יהיה ציבורי ב-GitHub (ככה GitHub Pages חינמי), אבל **המידע שלך לא**. משימות, יומן, תמונות והקלטות נשמרים ב-Supabase עם חוקי הרשאה, וכל משתמש רואה רק את המידע של עצמו.

---

## שלב 1: GitHub — המקום של הקוד והאתר

1. נרשמים ב-[github.com](https://github.com/signup) (אם אין חשבון).
2. מורידים ומתקינים את [GitHub Desktop](https://desktop.github.com) ומתחברים איתו לחשבון.
3. ב-GitHub Desktop: **File → Add Local Repository** → בוחרים את התיקייה `Projects/Dayz`.
4. משמאל למטה כותבים בשדה Summary: `גרסה ראשונה` ולוחצים **Commit to main**.
5. לוחצים **Publish repository** למעלה:
   - Name: `dayz`
   - **מבטלים** את הסימון של "Keep this code private" (GitHub Pages חינמי רק לקוד ציבורי)
   - לוחצים **Publish Repository**.
6. נכנסים לדף של הפרויקט ב-github.com → **Settings** → **Pages** → תחת **Source** בוחרים **GitHub Actions**.

הכתובת של האפליקציה תהיה: `https://<שם-המשתמש-שלך>.github.io/dayz/`
(שמרו אותה — צריך אותה בשלבים הבאים.)

---

## שלב 2: Supabase — מסד הנתונים וההתחברות

1. נרשמים ב-[supabase.com](https://supabase.com/dashboard) (הכי קל: **Continue with GitHub**).
2. **New project**:
   - Name: `dayz`
   - Database password: בוחרים סיסמה חזקה ושומרים אותה במקום בטוח
   - Region: **Central EU (Frankfurt)** (הכי קרוב לישראל)
3. כשהפרויקט מוכן: בתפריט מימין **SQL Editor** → **New query** → מעתיקים את **כל** התוכן של הקובץ `supabase/schema.sql` → **Run**. צריך לראות "Success".
4. **Project Settings** → **API** (או **API Keys**). מעתיקים שני דברים:
   - **Project URL** (נראה כמו `https://abcd1234.supabase.co`)
   - המפתח **anon** / **publishable**
5. **Authentication** → **Sign In / Providers** → **Google**. משאירים את הדף פתוח ומעתיקים את ה-**Callback URL** שמופיע בו (נגמר ב-`/auth/v1/callback`).

---

## שלב 3: Google — כפתור "התחברות עם Google"

1. נכנסים ל-[console.cloud.google.com](https://console.cloud.google.com) עם חשבון Google.
2. למעלה: **Select a project → New project** → שם: `Dayz` → **Create**.
3. בתפריט: **APIs & Services → OAuth consent screen** (או **Google Auth Platform**) → **Get started**:
   - App name: `Dayz`, User support email: המייל שלך
   - Audience: **External**
   - Contact email: המייל שלך → **Create**
4. **Clients** (או **Credentials**) → **Create client** / **Create credentials → OAuth client ID**:
   - Application type: **Web application**, Name: `Dayz web`
   - **Authorized JavaScript origins** → מוסיפים:
     - `https://<שם-המשתמש-שלך>.github.io`
     - `http://localhost:8080`
   - **Authorized redirect URIs** → מדביקים את ה-Callback URL מ-Supabase (שלב 2.5)
   - **Create** → מעתיקים את **Client ID** ואת **Client secret**.
5. **Audience** → **Publish app** → **Confirm**, כדי שכל אחד (למשל חברים מהכיתה) יוכל להתחבר.
   (האפליקציה מבקשת רק שם, מייל ותמונה, ולכן לא צריך אישור מיוחד מ-Google.)

---

## שלב 4: מחברים את Google ל-Supabase

1. חוזרים ל-Supabase → **Authentication → Sign In / Providers → Google**:
   - מפעילים את **Enable**
   - מדביקים **Client ID** ו-**Client Secret** מ-Google → **Save**
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://<שם-המשתמש-שלך>.github.io/dayz/`
   - **Redirect URLs** → **Add URL** פעמיים:
     - `https://<שם-המשתמש-שלך>.github.io/dayz/**`
     - `http://localhost:8080/**`

---

## שלב 5: שולחים לי 2 פרטים ✉️

כתבו לי בצ׳אט:
1. את ה-**Project URL** מ-Supabase
2. את המפתח **anon / publishable**

(שניהם בטוחים לשיתוף. **אל** תשלחו את הסיסמה של מסד הנתונים, את ה-Client secret או מפתח `service_role`.)

אני אכניס אותם לקובץ `js/config.js`, ואז ב-GitHub Desktop לוחצים **Push origin**. אחרי דקה-שתיים האתר מתעדכן.

---

## שלב 6: מתקינים בטלפון 📱

- **iPhone:** פותחים את הכתובת ב-**Safari** → כפתור השיתוף ⬆️ → **הוסף למסך הבית**.
- **Android:** פותחים ב-**Chrome** → תפריט ⋮ → **התקנת אפליקציה**.

פותחים את Dayz מהמסך הבית → **התחברות עם Google** → וזהו! 🎉

---

## עדכונים בהמשך

כל שינוי שאני עושה בתיקייה מופיע ב-GitHub Desktop. כותבים תיאור קצר → **Commit to main** → **Push origin**. GitHub מעלה את הגרסה החדשה לבד, והטלפון מקבל אותה בפתיחה הבאה.
