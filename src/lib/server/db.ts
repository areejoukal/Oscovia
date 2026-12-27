// طبقة قاعدة بيانات Oscovia على MySQL 8.
// تستخدم Connection Pool غير متزامن حتى لا تحجب الاستعلامات حلقة أحداث الخادم،
// وتفصل إعدادات الاتصال عن منطق الحسابات والتنبيهات لتسهيل التوسع لآلاف المستخدمين.
// لا تحفظ كلمات المرور أو رموز الجلسات بصورتها الأصلية أبدا.
import mysql, {
  type Pool,
  type PoolConnection,
  type PoolOptions,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";

type Environment = Record<string, string | undefined>;
export type SqlValue = string | number | boolean | null | Date | Buffer;

interface DatabaseState {
  pool: Pool | null;
  schemaReady: Promise<void> | null;
}

// الاحتفاظ بالمجمع على globalThis يمنع إنشاء مجمعات جديدة عند إعادة تحميل التطوير.
const globalState = globalThis as typeof globalThis & { __oscoviaMysql?: DatabaseState };
const state: DatabaseState = globalState.__oscoviaMysql ?? { pool: null, schemaReady: null };
globalState.__oscoviaMysql = state;

/** قراءة عدد صحيح من البيئة مع حدود آمنة وقيمة افتراضية. */
function integerFromEnv(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

/** تفسير قيم SSL النصية الشائعة في بيئات الاستضافة. */
function booleanFromEnv(value: string | undefined): boolean {
  return ["1", "true", "yes", "required"].includes((value ?? "").trim().toLowerCase());
}

/**
 * بناء إعدادات MySQL من DATABASE_URL أو المتغيرات المنفصلة.
 * الدالة نقية ولا تفتح اتصالا، لذلك يمكن اختبارها دون قاعدة فعلية.
 */
export function mysqlConfigFromEnv(env: Environment = process.env): PoolOptions {
  const connectionLimit = integerFromEnv(env.MYSQL_CONNECTION_LIMIT, 30, 1, 200);
  const queueLimit = integerFromEnv(env.MYSQL_QUEUE_LIMIT, 1000, 0, 10_000);
  const connectTimeout = integerFromEnv(env.MYSQL_CONNECT_TIMEOUT_MS, 10_000, 1_000, 60_000);
  const sslRequested = booleanFromEnv(env.MYSQL_SSL);
  const ssl = sslRequested
    ? {
        rejectUnauthorized: env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false",
        ...(env.MYSQL_SSL_CA ? { ca: env.MYSQL_SSL_CA.replace(/\\n/g, "\n") } : {}),
      }
    : undefined;

  const shared: PoolOptions = {
    waitForConnections: true,
    connectionLimit,
    maxIdle: Math.min(connectionLimit, integerFromEnv(env.MYSQL_MAX_IDLE, 15, 0, 200)),
    idleTimeout: integerFromEnv(env.MYSQL_IDLE_TIMEOUT_MS, 60_000, 1_000, 600_000),
    queueLimit,
    connectTimeout,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    charset: "utf8mb4",
    timezone: "Z",
    // إبقاء التواريخ نصوص ISO يطابق عقود API الحالية ويمنع اختلاف المنطقة الزمنية.
    dateStrings: true,
    decimalNumbers: true,
    multipleStatements: false,
    // لا يسمح بجلب مفتاح RSA دون TLS إلا بقرار صريح لشبكة محلية موثوقة.
    allowPublicKeyRetrieval: booleanFromEnv(env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL),
    ...(ssl ? { ssl } : {}),
  };

  if (env.DATABASE_URL) {
    // بعض لوحات الاستضافة تحفظ القيمة مع مسافات أو علامات اقتباس أو اسم المتغير.
    // تنظيف هذه الصيغ الشائعة يمنع فشل الاتصال دون تغيير بيانات الاعتماد نفسها.
    const normalizedDatabaseUrl = env.DATABASE_URL.trim()
      .replace(/^DATABASE_URL\s*=\s*/i, "")
      .replace(/^(['"])(.*)\1$/, "$2")
      .trim();
    const url = new URL(normalizedDatabaseUrl);
    if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use the mysql:// protocol");
    // بعض المزودين، مثل TiDB Cloud، يعطون رابطا ينتهي بقاعدة نظام مثل sys.
    // يسمح MYSQL_DATABASE باختيار قاعدة التطبيق دون تعديل رابط الاتصال يدويا.
    const databaseOverride = env.MYSQL_DATABASE?.trim();
    if (databaseOverride && !/^[A-Za-z0-9_$]{1,64}$/.test(databaseOverride)) {
      throw new Error("MYSQL_DATABASE must be a valid MySQL database name");
    }
    const database = databaseOverride || decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (!database) throw new Error("DATABASE_URL must include a database name or MYSQL_DATABASE must be set");
    // TiDB Cloud يطلب TLS ويكتب ssl-mode=VERIFY_IDENTITY بأحرف كبيرة في الرابط.
    const urlSsl = booleanFromEnv(url.searchParams.get("ssl") ?? undefined)
      || ["required", "verify-ca", "verify-identity", "verify_identity"].includes((url.searchParams.get("ssl-mode") ?? "").toLowerCase())
      || (url.searchParams.get("sslaccept") ?? "").toLowerCase() === "strict";
    return {
      ...shared,
      host: url.hostname,
      port: url.port ? Number(url.port) : 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database,
      ...(urlSsl && !ssl ? { ssl: { rejectUnauthorized: env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" } } : {}),
    };
  }

  const configured = Boolean(env.MYSQL_HOST || env.MYSQL_USER || env.MYSQL_PASSWORD || env.MYSQL_DATABASE);
  if (env.NODE_ENV === "production" && !configured) {
    throw new Error("Set DATABASE_URL or MYSQL_HOST/MYSQL_USER/MYSQL_PASSWORD/MYSQL_DATABASE in production");
  }
  if (env.NODE_ENV === "production" && (!env.MYSQL_HOST || !env.MYSQL_USER || !env.MYSQL_PASSWORD || !env.MYSQL_DATABASE)) {
    throw new Error("MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE are all required in production");
  }

  return {
    ...shared,
    host: env.MYSQL_HOST ?? "127.0.0.1",
    port: integerFromEnv(env.MYSQL_PORT, 3306, 1, 65_535),
    user: env.MYSQL_USER ?? "oscovia",
    password: env.MYSQL_PASSWORD ?? "",
    database: env.MYSQL_DATABASE ?? "oscovia",
  };
}

/**
 * عبارات Schema الأساسية.
 * InnoDB للمعاملات والمفاتيح الخارجية، وutf8mb4 للعربية والفرنسية،
 * والفهارس المركبة مصممة لاستعلامات الجلسات والتنبيهات والسجل الأكثر تكرارا.
 */
export const MYSQL_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) NOT NULL,
    email VARCHAR(254) NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    locale VARCHAR(8) NOT NULL DEFAULT 'ar',
    theme VARCHAR(8) NOT NULL DEFAULT 'light',
    email_verified_at VARCHAR(32) NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Jerusalem',
    plan VARCHAR(32) NOT NULL DEFAULT 'free',
    notification_email_enabled TINYINT(1) NOT NULL DEFAULT 1,
    notification_push_enabled TINYINT(1) NOT NULL DEFAULT 1,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS email_tokens (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    purpose VARCHAR(32) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    used_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_email_tokens_hash (token_hash),
    KEY idx_email_tokens_user_purpose (user_id, purpose, used_at, expires_at),
    KEY idx_email_tokens_expiry (expires_at),
    CONSTRAINT fk_email_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_email_tokens_purpose CHECK (purpose IN ('verify-email', 'reset-password'))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sessions_token_hash (token_hash),
    KEY idx_sessions_user_expiry (user_id, expires_at),
    KEY idx_sessions_expiry (expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS watchlist_items (
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (user_id, asset_id),
    KEY idx_watchlist_user_created (user_id, created_at),
    CONSTRAINT fk_watchlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS alerts (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'price',
    operator VARCHAR(32) NOT NULL,
    threshold DOUBLE NOT NULL DEFAULT 0,
    horizon INT NOT NULL DEFAULT 5,
    active TINYINT(1) NOT NULL DEFAULT 1,
    last_evaluated_rate_date VARCHAR(10) NULL,
    last_condition_met TINYINT(1) NULL,
    last_triggered_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_alerts_user_active_created (user_id, active, created_at),
    KEY idx_alerts_pipeline (active, last_evaluated_rate_date, asset_id, id),
    CONSTRAINT fk_alerts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_alerts_type CHECK (type IN ('price', 'range', 'direction', 'risk')),
    CONSTRAINT chk_alerts_horizon CHECK (horizon IN (1, 5, 21))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS push_subscriptions (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    endpoint TEXT NOT NULL,
    endpoint_hash CHAR(64) NOT NULL,
    p256dh VARCHAR(255) NOT NULL,
    auth VARCHAR(255) NOT NULL,
    user_agent VARCHAR(512) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_push_endpoint_hash (endpoint_hash),
    KEY idx_push_user_created (user_id, created_at),
    CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS alert_events (
    id CHAR(36) NOT NULL,
    alert_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    operator VARCHAR(32) NOT NULL,
    threshold DOUBLE NOT NULL,
    observed_value DOUBLE NOT NULL,
    rate_date VARCHAR(10) NOT NULL,
    delivery_status VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_alert_events_alert_date (alert_id, rate_date),
    KEY idx_alert_events_user_created (user_id, created_at),
    CONSTRAINT fk_alert_events_alert FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE,
    CONSTRAINT fk_alert_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS forecast_publications (
    id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    horizon INT NOT NULL,
    issued_for_rate_date VARCHAR(10) NOT NULL,
    target_date VARCHAR(10) NOT NULL,
    latest_value DOUBLE NOT NULL,
    p10 DOUBLE NOT NULL,
    p50 DOUBLE NOT NULL,
    p90 DOUBLE NOT NULL,
    probability_up DOUBLE NOT NULL,
    direction VARCHAR(16) NOT NULL,
    confidence VARCHAR(16) NOT NULL,
    risk VARCHAR(16) NOT NULL,
    model VARCHAR(64) NOT NULL,
    source VARCHAR(255) NOT NULL,
    actual_value DOUBLE NULL,
    actual_date VARCHAR(10) NULL,
    inside_range TINYINT(1) NULL,
    p50_error_percent DOUBLE NULL,
    direction_correct TINYINT(1) NULL,
    evaluated_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_forecast_asset_horizon_date (asset_id, horizon, issued_for_rate_date),
    KEY idx_forecast_history (issued_for_rate_date, symbol, horizon),
    KEY idx_forecast_outcomes (evaluated_at, target_date),
    CONSTRAINT chk_forecast_horizon CHECK (horizon IN (1, 5, 21))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS pipeline_runs (
    id CHAR(36) NOT NULL,
    status VARCHAR(32) NOT NULL,
    evaluated INT NOT NULL DEFAULT 0,
    triggered INT NOT NULL DEFAULT 0,
    delivered INT NOT NULL DEFAULT 0,
    publications_stored INT NOT NULL DEFAULT 0,
    outcomes_evaluated INT NOT NULL DEFAULT 0,
    message VARCHAR(500) NULL,
    started_at VARCHAR(32) NOT NULL,
    finished_at VARCHAR(32) NULL,
    PRIMARY KEY (id),
    KEY idx_pipeline_started (started_at),
    KEY idx_pipeline_status_started (status, started_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key_hash CHAR(64) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    reset_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (key_hash),
    KEY idx_rate_limits_reset (reset_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
] as const;

/** إنشاء المجمع مرة واحدة لكل عملية خادم. */
function getPool(): Pool {
  state.pool ??= mysql.createPool(mysqlConfigFromEnv());
  return state.pool;
}

/** تهيئة Schema وتنظيف الجلسات والرموز المنتهية مرة واحدة عند أول استخدام. */
async function initializeSchema(pool: Pool): Promise<void> {
  for (const statement of MYSQL_SCHEMA_STATEMENTS) {
    await pool.query(statement);
  }
  const now = new Date().toISOString();
  await pool.execute("DELETE FROM sessions WHERE expires_at <= ?", [now]);
  await pool.execute("DELETE FROM email_tokens WHERE expires_at <= ? OR used_at IS NOT NULL", [now]);
  await pool.execute("DELETE FROM rate_limits WHERE reset_at <= ?", [now]);
}

/** إعادة مجمع جاهز بعد التأكد من وجود الجداول والفهارس. */
export async function getDb(): Promise<Pool> {
  const pool = getPool();
  // في الإنتاج الكبير يمكن تشغيل db:migrate أثناء النشر وتعطيل DDL عند بدء كل نسخة.
  if (process.env.MYSQL_AUTO_MIGRATE === "false") return pool;
  state.schemaReady ??= initializeSchema(pool).catch((error: unknown) => {
    // السماح بإعادة المحاولة بعد إصلاح الاتصال بدل تثبيت فشل مؤقت طوال عمر العملية.
    state.schemaReady = null;
    throw error;
  });
  await state.schemaReady;
  return pool;
}

/** تنفيذ استعلام قراءة مع معاملات مربوطة وإعادة الصفوف فقط. */
export async function queryRows<T extends RowDataPacket>(
  sql: string,
  values: SqlValue[] = [],
  connection?: PoolConnection,
): Promise<T[]> {
  const executor = connection ?? await getDb();
  const [rows] = await executor.execute<T[]>(sql, values);
  return rows;
}

/** تنفيذ كتابة مع معاملات مربوطة وإعادة نتيجة MySQL. */
export async function executeWrite(
  sql: string,
  values: SqlValue[] = [],
  connection?: PoolConnection,
): Promise<ResultSetHeader> {
  const executor = connection ?? await getDb();
  const [result] = await executor.execute<ResultSetHeader>(sql, values);
  return result;
}

/**
 * تنفيذ مجموعة كتابات كوحدة واحدة.
 * يعاد الاتصال دائما إلى المجمع، وتتراجع المعاملة عند أي خطأ.
 */
export async function withTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const pool = await getDb();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}

/** فحص اتصال خفيف دون كشف إعدادات أو بيانات. */
export async function checkDatabase(): Promise<boolean> {
  const pool = await getDb();
  await pool.query("SELECT 1");
  return true;
}

/** إغلاق المجمع في السكربتات والاختبارات فقط. */
export async function closeDb(): Promise<void> {
  if (!state.pool) return;
  const pool = state.pool;
  state.pool = null;
  state.schemaReady = null;
  await pool.end();
}

/** وقت ISO موحد لكل سجلات الخادم. */
export function nowIso(): string {
  return new Date().toISOString();
}
