# Production עם Supabase קיים

המבנה הנוכחי הוא:

- Vercel מגיש את ה-React frontend.
- Vercel מפעיל את `api/server.js`, שמטעין את Express מתוך `dist-server/app.js`.
- Supabase משמש כ-PostgreSQL database וגם כ-Storage למסמכים.
- Prisma מנהל את ה-schema והמיגרציות.

## 1. לפני שמחברים את Supabase

אם ה-Supabase הקיים מכיל מידע חשוב מהאפליקציה הקודמת, לעשות גיבוי לפני `migrate deploy`.

במחשב שלך:

```bash
cp .env.example .env
```

מלא ב-`.env` את הערכים האמיתיים מ-Supabase:

- `DATABASE_URL` - pooled/runtime connection, בדרך כלל פורט `6543`.
- `DIRECT_URL` - direct connection למיגרציות, בדרך כלל פורט `5432`.
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET`
- `JWT_SECRET`
- `AI_DAILY_LIMIT` אופציונלי, ברירת מחדל `20`, קובע כמה אינטראקציות AI מותרות לכל משתמש ביום.

ליצירת `JWT_SECRET` במק:

```bash
openssl rand -base64 32
```

## 2. בדיקת משתני סביבה

```bash
npm run check:prod-env
```

הסקריפט לא מדפיס סיסמאות. הוא רק בודק שחסרים/פורטים/מבנה חיבורים נראים תקינים.

## 3. Supabase Storage

צור bucket בשם:

```text
property-documents
```

אפשר להשאיר את ה-bucket פרטי. האפליקציה יוצרת signed URL זמני דרך `/api/upload/sign`, ולכן קובץ PDF לא חייב להיות ציבורי.

## 4. הרצת מיגרציות

אחרי שה-`.env` מלא:

```bash
npm run db:generate
npm run db:migrate:status
npm run db:migrate:deploy
```

בסיום צריך לראות ב-Supabase טבלאות כמו `Asset`, `Unit`, `Contract`, `Ownership`, וגם שדות כמו:

- `currency`
- `purchasePriceNIS`
- `purchaseExchangeRate`

## 5. Vercel

חבר את repo `real-estate-manager` ל-Vercel.

ב-Vercel Project Settings -> Environment Variables הוסף:

- `DATABASE_URL`
- `DIRECT_URL`
- `JWT_SECRET`
- `ADMIN_EMAILS`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET`
- `GEMINI_API_KEY` אם רוצים AI
- `AI_DAILY_LIMIT` אופציונלי, למשל `20`. ערך `0` מבטל את המגבלה.

שים את המייל שלך ב־`ADMIN_EMAILS` כדי שמסך ניהול המשתמשים ייפתח עבורך, למשל:

```text
ADMIN_EMAILS=you@example.com
```

אחרי deploy פתח:

```text
https://your-app.vercel.app/api
https://your-app.vercel.app/api/health
```

אפשר להריץ מהמחשב:

```bash
npm run smoke:prod -- https://your-app.vercel.app
```

## 6. בדיקות ידניות לפני משתמשים אמיתיים

- Register/login עובד.
- יצירת נכס נשמרת אחרי refresh.
- שינוי מטבע בדשבורד משנה סכומים.
- נכס עם חוזה שמסתיים תוך 90 יום מופיע בהתראות.
- העלאת PDF חוזה עובדת.
- פתיחת מסמך יוצרת לינק זמני ולא דורשת bucket ציבורי.
- ב-Supabase Table Editor רואים את הנכס החדש.
- ב-Vercel Logs אין שגיאות Prisma או Storage.

## 7. מה עדיין לא נחשב "גמור"

החיבור הזה מוכן ל-production בסיסי, אבל לפני שימוש רחב כדאי להוסיף:

- הרשאות לפי תפקידים: מנהל, שותף, רואה חשבון.
- audit log מלא לכל שינוי.
- בדיקת 100% בעלות לכל נכס לפני שמירה.
- דוחות מס לפי מדינה בצורה מדויקת יותר.
- תהליך backup מסודר ל-Supabase.
