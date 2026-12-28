# Oscovia

Oscovia is a daily probabilistic Forex forecasting PWA in Arabic, English, and French.

أوسكوفيا تطبيق ويب لتوقعات الفوركس اليومية بالعربية والإنجليزية والفرنسية، يعرض التوقع كاحتمالات ومدى سعري مع أسبابه ومخاطره، بدون وعود ربح وبدون أسعار وهمية.

## Case Study

### The problem

Most forecasting tools aimed at Arabic-speaking users present a single number with false certainty, hide how the forecast was made, and rarely show whether past forecasts were right. Real-time market data also sits behind expensive licenses, which pushes small products toward fake prices or unlawful data. Oscovia had to be useful and honest inside those limits: free in version one, daily instead of real-time, and clear about uncertainty instead of pretending to remove it.

### The method

Identity and interface came before code: a name, a two-color identity, two fonts, and screens designed for phone and desktop as an installable PWA. Then a data feasibility gate decided what version one could lawfully show. Daily ECB reference rates through Frankfurter passed that gate for Forex. No lawful free source passed it for stocks, so the stock module stays inactive rather than displaying invented prices. Forecasts are probabilistic by design: a range with P10, P50, and P90, probability of direction, confidence, risk, and the reasons behind each forecast.

### Technical decisions

- **Next.js and TypeScript** for one codebase covering interface, server routes, and the forecast pipeline, with types guarding the data contracts between them.
- **MySQL 8** for accounts, sessions, watchlists, alerts, and immutable forecast publications, so a published forecast can later be evaluated against the actual outcome exactly as users saw it.
- **Daily data, honestly labeled.** Version one makes no real-time or instant-alert claims. The architecture is ready for licensed real-time data and notifications as a later paid upgrade.
- **Accounts with verified email** before server sync, alerts, and push, with scrypt password hashing and hashed server sessions in HttpOnly cookies. Until verification, personal choices stay on the user's own device.
- **Three languages from the start**, Arabic RTL included, with legal pages and a financial disclaimer in Arabic, English, and French.

### The solution

A free daily forecasting app with twelve currency pairs forecast for 1, 5, and 21 trading days, personalized watchlists, daily alerts by email and Web Push, a filterable history of published forecasts evaluated against real outcomes, PWA install and update prompts, and full account controls including data export and deletion.

### The result

Oscovia is built and in pre-launch testing, verified locally against real MySQL 8 including a seeded load test, with automated tests, type checking, Docker support, and CI. It is not publicly launched yet: production hosting, a real email provider, legal review, and domain and trademark verification remain open, and stock forecasting waits for licensed data. The honest limit is part of the product: no forecast here is a promise of profit.

## Current phase

- Forex is active with daily ECB reference rates through Frankfurter.
- Twelve currency pairs are forecast for 1, 5, and 21 trading days.
- Forecasts show P10, P50, P90, probability up, model confidence, risk, reasons, and calibration metrics.
- The stock module is architecturally prepared but inactive. No fake stock prices or forecasts are shown.
- The app starts with sign-in/create-account, then a personalized welcome and first-pair setup before the five app sections.
- Landing explanation, FAQ, sorting, descriptive 20/60-day support and resistance, stale-data notice, PWA install/update prompts, and legal pages are included.
- Daily alerts support price, forecast-range entry/exit, direction, and risk conditions, with email and Web Push delivery preferences.
- Published forecasts are stored immutably, exposed in a filterable history, and evaluated against actual outcomes when their target date arrives.
- Accounts include current free plan, time zone, notification preferences, JSON data export, and deletion.
- Internal admin status and safe pipeline reruns are available only to emails listed in `ADMIN_EMAILS`.
- Email/password accounts use scrypt password hashing and hashed server sessions in HttpOnly cookies.
- MySQL 8 with InnoDB and utf8mb4 stores users, sessions, watchlists, alerts, push subscriptions, alert events, and immutable forecast publications through an async `mysql2/promise` connection pool.
- Verified accounts sync watchlists, preferences, and alerts through the server. Until email verification, watchlist choices and alerts stay on the current device.
- A protected daily cron endpoint evaluates alerts once per rate date and sends Web Push when VAPID keys are configured.

## التشغيل السريع عبر Docker | Docker quick start

### العربية

المتطلب الوحيد هو Docker مع Docker Compose. بعد نسخ المستودع:

```bash
git clone https://github.com/areejoukal/Oscovia.git
cd Oscovia
docker compose up --build
```

ثم افتح http://localhost:3000 . يبنى التطبيق، وتنشأ قاعدة MySQL 8 وجداولها تلقائيا، وينتظر التطبيق حتى تصبح القاعدة جاهزة. فحص الصحة على http://localhost:3000/api/health .

دون إعداد بريد، تحفظ روابط تأكيد الحساب محليا للتجربة؛ لعرض آخر رابط:

```bash
docker compose exec app cat /app/data/email-outbox.jsonl
```

للإيقاف مع بقاء البيانات: `docker compose down`. لحذف كل البيانات والبدء من الصفر: `docker compose down -v` — تحذير: هذا يحذف حسابات MySQL وبياناتها نهائيا.

لتغيير المنافذ أو كلمات المرور انسخ `.env.example` إلى `.env` وعدّل `APP_PORT` و`MYSQL_PORT` وكلمات المرور، ثم أعد البناء. القيم الافتراضية وكلمات المرور المحلية للتجربة فقط ولا تصلح للنشر العام؛ الإنتاج يحتاج HTTPS ونطاقا حقيقيا وأسرارا قوية ومزود بريد ونسخا احتياطية.

### English

The only requirement is Docker with Docker Compose. After cloning:

```bash
git clone https://github.com/areejoukal/Oscovia.git
cd Oscovia
docker compose up --build
```

Then open http://localhost:3000 . The app builds, MySQL 8 and its tables are created automatically, and the app waits until the database is healthy. Health check: http://localhost:3000/api/health .

Without an email provider, account verification links are saved locally for testing; view them with `docker compose exec app cat /app/data/email-outbox.jsonl`.

Stop while keeping data with `docker compose down`. Reset everything with `docker compose down -v` — warning: this permanently deletes all MySQL accounts and data.

To change ports or passwords, copy `.env.example` to `.env`, edit `APP_PORT`, `MYSQL_PORT`, and the passwords, then rebuild. Default values and local passwords are for testing only and must never be used for a public deployment; production requires HTTPS, a real domain, strong secrets, an email provider, and backups.

## Run locally without Docker

```bash
npm install
docker compose up -d mysql
MYSQL_HOST=127.0.0.1 MYSQL_USER=oscovia MYSQL_PASSWORD=oscovia-local-password MYSQL_DATABASE=oscovia npm run dev
```

## Verify

```bash
npm test
npm run typecheck
npm run build
```

## Accounts, database, and notifications

Oscovia requires MySQL 8. Configure either `DATABASE_URL=mysql://user:password@host:3306/database` or `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` in the server environment. Optional settings are `MYSQL_SSL`, `MYSQL_SSL_REJECT_UNAUTHORIZED`, `MYSQL_SSL_CA`, `MYSQL_CONNECTION_LIMIT` (default 20 per app instance), `MYSQL_QUEUE_LIMIT` (default 100), and `MYSQL_CONNECT_TIMEOUT_MS` (default 10000). Run `npm run db:migrate` to create or verify the InnoDB/utf8mb4 schema and `npm run db:check` to verify connectivity. Schema initialization also runs lazily on first database use; after running migrations in deployment, set `MYSQL_AUTO_MIGRATE=false` to avoid DDL on every app-instance cold start. For thousands of users, size MySQL `max_connections` for every app instance multiplied by its pool limit, place the database close to the app, monitor slow queries and pool queueing, and add read replicas or a proxy only when measurements justify them.

Generate VAPID keys once:

```bash
npm run vapid
```

Copy the generated values into the hosting environment as `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Also set a long random `CRON_SECRET`. The included `vercel.json` schedules alert evaluation at 15:30 UTC on weekdays; adjust it after confirming the ECB publication time and hosting plan.

Email verification and password recovery are implemented with single-use hashed tokens. Verification links expire after 24 hours; password-reset links expire after 1 hour and invalidate previous sessions. Server sync, alerts, and push subscriptions require a verified email.

Configure one transactional email provider before public launch:

- Resend: `RESEND_API_KEY` and `EMAIL_FROM`.
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`.
- Set `NEXT_PUBLIC_APP_URL` to the public HTTPS origin so email links point to the correct domain. On Vercel, the production domain is used automatically when this variable is not set.

Without a provider, development messages are written to `data/email-outbox.jsonl`. Production refuses the file outbox unless `EMAIL_ALLOW_FILE_OUTBOX=true` is explicitly set for a controlled test. Do not launch public accounts until the sender domain has SPF/DKIM/DMARC, backups and privacy terms are in place, and the production database is persistent.

## Legal pages

Privacy, Terms, Financial Disclaimer, and Cookies pages are available in Arabic, English, and French at `/privacy`, `/terms`, `/disclaimer`, and `/cookies`. Set `NEXT_PUBLIC_LEGAL_OPERATOR`, `NEXT_PUBLIC_LEGAL_CONTACT_EMAIL`, and `NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE` before launch. Until all three are set, the pages display a clear pre-launch draft notice. They require legal review for the operator's country, audience, final hosting/email providers, and any future analytics, payments, real-time data, or stock activation.

## Data and licensing

Forex data comes from Frankfurter with the ECB provider pinned for consistency. These are daily reference rates, not live execution prices. Stock forecasts require a licensed display and derived-forecast data source with corporate-action-adjusted history before activation.

## Architecture

- `src/lib/providers`: replaceable market-data providers.
- `src/lib/forecast`: transparent statistical forecast engine and walk-forward calibration.
- `src/components`: responsive trilingual interface.
- `src/app/api/market`: cached market snapshot API.
- `src/lib/server`: database, authentication, synchronized user data, alert evaluation, and Web Push.
- `src/app/api/auth`, `watchlist`, `alerts`, `push`, and `cron`: account and notification APIs.
- `public/sw.js`: PWA offline cache.

Arabic explanatory comments are maintained throughout the code according to the approved Oscovia coding standard.

## Typography

Oscovia uses exactly two font families: Readex Pro for Arabic, English, and French interface text, and IBM Plex Mono for the wordmark, prices, financial symbols, dates, and technical labels. Manrope was removed on 2026-12-26 at Areej's request so the typography signals financial-market data without adding a third family.

## Operations

- Health check: `GET /api/health` reports database and configuration presence without exposing secrets.
- MySQL backup: `npm run backup` creates a consistent logical backup with `mysqldump --single-transaction`; set `OSCOVIA_BACKUP_PATH` to choose the destination and test restores regularly.
- The PWA service worker caches public pages and `/api/market` only; account, admin, export, and other API responses are never cached.
- Pre-launch audit: `../audit/oscovia-prelaunch-audit-2026-12-26.md`.
