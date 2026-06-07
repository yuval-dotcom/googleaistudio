<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Real Estate Manager

Family real-estate portfolio manager for assets, partners, ownership, leases, documents, and reports.

View your app in AI Studio: https://ai.studio/apps/drive/1jviDTpVMtGV-uakToRHlmlpvZerNQIrC

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies: `npm install`
2. Copy [.env.example](.env.example) to `.env` and set the database/storage values when you want real Supabase persistence.
   - **DATABASE_URL** / **DIRECT_URL** – Supabase PostgreSQL for Prisma.
   - **JWT_SECRET** – required for real login sessions.
   - **ADMIN_EMAILS** – optional comma-separated list of emails that should become admins.
   - **SUPABASE_URL** / **SUPABASE_SERVICE_ROLE_KEY** / **SUPABASE_STORAGE_BUCKET** – required for document uploads in Vercel.
   - **GEMINI_API_KEY** – optional server-side AI features.
   - **AI_DAILY_LIMIT** – optional daily AI interaction quota per user. Defaults to `20`; set `0` to disable.
3. Run the app: `npm run dev`

The app runs at http://localhost:3000. AI requests go through `/api/ai` on the same server so the Gemini key never reaches the client.

## Frontend architecture

The frontend now follows a lightweight MVVM structure:

- **Models:** `types.ts` contains the domain entities; `models/appModel.ts` defines app-level contracts such as the authenticated user, data-service port, query keys, and view-model shape.
- **ViewModels:** `viewmodels/useAppViewModel.ts` owns app state, auth/session transitions, React Query data loading, navigation actions, and persistence of app preferences.
- **Views:** `views/*` and `components/*` render UI from props. `views/AppView.tsx` is the root view that maps the app view model to the existing screens.
- **Services:** `services/*` remain infrastructure adapters for Node API, mock/demo data, currency, AI, notifications, and translations.

When adding new screens, keep business flow and data orchestration in a `viewmodels/use...ViewModel.ts` hook, keep UI rendering in `views/*`, and depend on service ports instead of importing backend/mock services directly inside views.

### Domain model direction

The product model separates business partners from login users. A partner can appear in ownership, reports, and reimbursements even if they do not yet have an app account.

- Assets can be active, vacant, sold, or under construction.
- Assets can contain multiple rentable units, and each unit can have its own lease.
- Asset ownership must total 100%.
- Ownership can be direct partner ownership or indirect ownership through a company.
- Companies have their own partner ownership split, which is used to resolve effective partner ownership.
- Company portfolio views show the viewer's relative share through that company, not the company's full gross share.
- Shared expenses are split by ownership, while `paidByPartnerId` tracks who paid and who should reimburse.
- Lease alerts use a 90-day default window for contracts ending soon.
- Tax summaries currently provide accountant-ready income, expense, carried-loss, taxable-profit, and estimated-tax calculations; country-specific tax law should be layered on top later.
- Audit entries track who changed what and when for assets, units, leases, ownership, companies, transactions, and documents.

## Production

The recommended first deployment is Vercel all-in-one:

1. Connect the GitHub repo `real-estate-manager` to Vercel.
2. Add the environment variables from [.env.example](.env.example).
3. Create a Supabase Storage bucket named `property-documents`.
4. Run `npm run db:migrate:deploy` against Supabase before the first real use.
5. After deploy, open `/api` and `/api/health`.
6. Run `npm run smoke:prod -- https://your-app.vercel.app`.

Detailed Hebrew checklist: [docs/production-supabase.md](docs/production-supabase.md).

## Tests

- **Run tests (watch):** `npm run test`
- **Run tests once:** `npm run test:run`
- **Run tests with coverage:** `npm run test:coverage`

Tests use [Vitest](https://vitest.dev/) and [React Testing Library](https://testing-library.com/react). Unit tests cover `services/translationService` and `services/currencyService`; component tests cover the Login view (with mocked Supabase).

---

## איך לוודא שהכל תקין (לוקאלית)

1. **התקנת חבילות:** `npm install`
2. **משתני סביבה:** וודא שקיים `.env` עם לפחות:
   - `DATABASE_URL` (למשל Supabase pooler על פורט `6543`; ראו סעיף "Supabase + Prisma (stable flow)")
   - `DIRECT_URL` (למשל Supabase direct על פורט `5432`; נדרש ל-migrate/introspection)
   - `JWT_SECRET`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` אם בודקים העלאות קבצים כמו production.
   - `GEMINI_API_KEY` רק אם בודקים AI.
   - `AI_DAILY_LIMIT` אופציונלי: מגבלת אינטראקציות AI יומית לכל משתמש. ברירת מחדל `20`, ערך `0` מבטל את המגבלה.
3. **בדיקת env:** `npm run check:prod-env`.
4. **מסד נתונים:** `npm run db:generate` ואז `npm run db:migrate:deploy` (או `npx prisma db push` לפיתוח).
5. **ייבוא Excel:** חבילת `xlsx` לא מותקנת כתלות production בגלל אזהרות אבטחה לא פתורות. אם צריך ייבוא נוסף, נריץ אותו ככלי מקומי זמני ומבוקר, לא כחלק מהאפליקציה הפרוסה.
6. **טסטים:** `npm run test:run` – אם הכל עובר, הקוד והשירותים בסדר.
7. **הרצה:** `npm run dev` – גלוש ל־http://localhost:3000, התחבר, ובדוק נכסים/תשואות/העלאות וכו'.

אם כל השלבים עוברים והאפליקציה מגיבה כרגיל – הסביבה הלוקאלית תקינה.

---

## הרצה לא לוקאלית (Production)

1. **Build:** `npm run build`  
   הפקודה בונה גם את ה־React frontend אל `dist/` וגם את שרת ה־TypeScript אל `dist-server/`.
2. **משתני סביבה** (חובה בסביבת production):
   - `DATABASE_URL` – חיבור למסד נתונים (ב-production עדיף PostgreSQL, לא SQLite).
   - `DIRECT_URL` – חיבור direct ל-PostgreSQL עבור Prisma migrate/introspection.
   - `JWT_SECRET` – מחרוזת סודית חזקה (לא להשאיר את ברירת המחדל).
   - `ADMIN_EMAILS` – אופציונלי אך מומלץ: רשימת מיילים של מנהלים, מופרדת בפסיקים.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` – חובה אם מעלים קבצים ב-Vercel. ה-bucket יכול להיות פרטי; האפליקציה יוצרת signed URLs זמניים.
   - `GEMINI_API_KEY` – אופציונלי, רק לפיצ'רים של AI.
   - `AI_DAILY_LIMIT` – אופציונלי, מגבלת אינטראקציות AI יומית לכל משתמש. ברירת מחדל `20`, ערך `0` מבטל את המגבלה.
   - `PORT` – (אופציונלי) פורט השרת, ברירת מחדל 3000.
3. **בדיקת env:** `npm run check:prod-env`.
4. **מסד נתונים:** באותו שרת/סביבה הרץ `npm run db:migrate:deploy` מול ה־`DATABASE_URL` של production.
5. **הפעלת השרת:** `npm run start` (או ב-Vercel דרך `api/server.js`, שמטעין את השרת הבנוי מ־`dist-server/app.js`).

האפליקציה תגיש את הקבצים מ־`dist/` ואת כל ה־API (כולל `/api/ai`, `/api/assets` וכו'). וודא שה־reverse proxy (אם יש) מפנה נכון ל־Node על ה־PORT שבחרת.

בדיקת deploy מהירה:

- `/api` – צריך להחזיר JSON עם endpoints.
- `/api/health` – צריך להחזיר `readyForProduction: true`.
- `npm run smoke:prod -- https://your-app.vercel.app` – בודק את שני ה-endpoints האלה מבחוץ.

---

## Supabase + Prisma (stable flow)

> **חשוב:** ההנחיות בסעיף זה מחליפות את הדוגמאות הישנות של SQLite במסמך. בפרויקט הנוכחי עובדים עם PostgreSQL/Supabase, ולכן יש להגדיר `DATABASE_URL` (pooler, פורט `6543`, `pgbouncer=true`) ו-`DIRECT_URL` (direct, פורט `5432`).

### 1) משתני סביבה נדרשים
- `DATABASE_URL` = כתובת pooler של Supabase (פורט `6543`, עם `pgbouncer=true`) עבור runtime.
- `DIRECT_URL` = כתובת direct של Supabase (פורט `5432`) עבור migrate/introspection.

### 2) מעבר ראשוני מ-SQLite ל-PostgreSQL (חד-פעמי)
1. בצע גיבוי למסד לפני שינוי היסטוריית migrations.
2. ודא שב-`prisma/schema.prisma` יש:
   - `provider = "postgresql"`
   - `url = env("DATABASE_URL")`
   - `directUrl = env("DIRECT_URL")`
3. צור baseline migration ל-PostgreSQL (ב-repo).
4. בסביבת Supabase שכבר מכילה schema קיים, הרץ פעם אחת:
   - `npx prisma migrate resolve --applied <baseline_migration_name>`
5. אימות:
   - `npx prisma migrate status`
   - `npx prisma migrate deploy`

### 3) Deploy שוטף אחרי ה-baseline
1. `npx prisma generate`
2. `npx prisma migrate deploy`
3. `npm run build`
4. `npm run start`

אם `migrate status` מציג `Database schema is up to date` ו-`migrate deploy` מחזיר `No pending migrations to apply` — היישור תקין.
