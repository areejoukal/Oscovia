// طبقة قاعدة بيانات Oscovia على الخادم.
// تبدأ بـ SQLite لتشغيل مجاني وبسيط، وتبقى الاستعلامات معزولة هنا لتسهيل النقل إلى PostgreSQL لاحقا.
// لا تحفظ كلمات المرور أو رموز الجلسات بصورتها الأصلية أبدا.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";

let database: DatabaseSync | null = null;

/** فتح قاعدة البيانات وإنشاء الجداول عند أول استخدام. */
export function getDb(): DatabaseSync {
  if (database) return database;
  const configuredPath = process.env.OSCOVIA_DB_PATH;
  let dbPath = configuredPath ?? path.join(process.cwd(), "data", "oscovia.db");
  try {
    mkdirSync(path.dirname(dbPath), { recursive: true });
  } catch {
    // بعض بيئات الاستضافة المؤقتة لا تسمح بالكتابة إلا في /tmp.
    // هذا مناسب للتجربة فقط، والإنتاج يحتاج قرصا دائما أو PostgreSQL.
    dbPath = "/tmp/oscovia.db";
  }
  database = new DatabaseSync(dbPath);
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      locale TEXT NOT NULL DEFAULT 'ar',
      theme TEXT NOT NULL DEFAULT 'light',
      email_verified_at TEXT,
      timezone TEXT NOT NULL DEFAULT 'Asia/Jerusalem',
      plan TEXT NOT NULL DEFAULT 'free',
      notification_email_enabled INTEGER NOT NULL DEFAULT 1,
      notification_push_enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK (purpose IN ('verify-email', 'reset-password')),
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watchlist_items (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      asset_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, asset_id)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      asset_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'price',
      operator TEXT NOT NULL,
      threshold REAL NOT NULL DEFAULT 0,
      horizon INTEGER NOT NULL DEFAULT 5,
      active INTEGER NOT NULL DEFAULT 1,
      last_evaluated_rate_date TEXT,
      last_triggered_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_events (
      id TEXT PRIMARY KEY,
      alert_id TEXT NOT NULL REFERENCES alerts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      asset_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      operator TEXT NOT NULL,
      threshold REAL NOT NULL,
      observed_value REAL NOT NULL,
      rate_date TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (alert_id, rate_date)
    );

    CREATE TABLE IF NOT EXISTS forecast_publications (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL,
      symbol TEXT NOT NULL,
      horizon INTEGER NOT NULL,
      issued_for_rate_date TEXT NOT NULL,
      target_date TEXT NOT NULL,
      latest_value REAL NOT NULL,
      p10 REAL NOT NULL,
      p50 REAL NOT NULL,
      p90 REAL NOT NULL,
      probability_up REAL NOT NULL,
      direction TEXT NOT NULL,
      confidence TEXT NOT NULL,
      risk TEXT NOT NULL,
      model TEXT NOT NULL,
      source TEXT NOT NULL,
      actual_value REAL,
      actual_date TEXT,
      inside_range INTEGER,
      p50_error_percent REAL,
      direction_correct INTEGER,
      evaluated_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (asset_id, horizon, issued_for_rate_date)
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_email_tokens_user ON email_tokens(user_id, purpose, expires_at);
    CREATE INDEX IF NOT EXISTS idx_alerts_active ON alerts(active, asset_id);
    CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);
    CREATE TABLE IF NOT EXISTS pipeline_runs (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      evaluated INTEGER NOT NULL DEFAULT 0,
      triggered INTEGER NOT NULL DEFAULT 0,
      delivered INTEGER NOT NULL DEFAULT 0,
      publications_stored INTEGER NOT NULL DEFAULT 0,
      outcomes_evaluated INTEGER NOT NULL DEFAULT 0,
      message TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_forecast_asset ON forecast_publications(asset_id, horizon, issued_for_rate_date);
  `);
  // ترحيلات آمنة لقواعد أنشئت في مراحل سابقة.
  const activeDatabase = database;
  const addColumn = (table: string, column: string, definition: string) => {
    const columns = activeDatabase.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!columns.some((item) => item.name === column)) {
      activeDatabase.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };
  addColumn("users", "email_verified_at", "TEXT");
  addColumn("users", "timezone", "TEXT NOT NULL DEFAULT 'Asia/Jerusalem'");
  addColumn("users", "plan", "TEXT NOT NULL DEFAULT 'free'");
  addColumn("users", "notification_email_enabled", "INTEGER NOT NULL DEFAULT 1");
  addColumn("users", "notification_push_enabled", "INTEGER NOT NULL DEFAULT 1");
  addColumn("alerts", "type", "TEXT NOT NULL DEFAULT 'price'");
  addColumn("alerts", "horizon", "INTEGER NOT NULL DEFAULT 5");
  addColumn("alerts", "last_condition_met", "INTEGER");
  addColumn("forecast_publications", "actual_value", "REAL");
  addColumn("forecast_publications", "actual_date", "TEXT");
  addColumn("forecast_publications", "inside_range", "INTEGER");
  addColumn("forecast_publications", "p50_error_percent", "REAL");
  addColumn("forecast_publications", "direction_correct", "INTEGER");
  addColumn("forecast_publications", "evaluated_at", "TEXT");
  return database;
}

/** وقت ISO موحد لكل سجلات الخادم. */
export function nowIso(): string {
  return new Date().toISOString();
}
