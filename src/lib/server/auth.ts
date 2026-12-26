// مصادقة البريد وكلمة المرور والجلسات في Oscovia.
// تستخدم scrypt مع ملح عشوائي، وملف تعريف HttpOnly، ولا تحفظ الجلسة إلا بصمة SHA-256.
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb, nowIso } from "./db";

export const SESSION_COOKIE = "oscovia_session";
const SESSION_DAYS = 30;

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  locale: string;
  theme: string;
  emailVerified: boolean;
  timezone: string;
  plan: string;
  notificationEmailEnabled: boolean;
  notificationPushEnabled: boolean;
  createdAt: string;
}

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  locale: string;
  theme: string;
  email_verified_at: string | null;
  timezone: string;
  plan: string;
  notification_email_enabled: number;
  notification_push_enabled: number;
  created_at: string;
}

/** تطبيع البريد قبل الحفظ والبحث حتى لا تتكرر الحسابات باختلاف حالة الأحرف. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** تحقق عملي من صيغة البريد دون ادعاء التحقق من ملكيته. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

/** تجزئة كلمة المرور بـ scrypt وملح فريد لكل مستخدم. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(password, salt, 64).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

/** مقارنة كلمة المرور بزمن ثابت قدر الإمكان. */
export function verifyPassword(password: string, stored: string): boolean {
  const [algorithm, salt, expected] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, "base64url");
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
}

/** بصمة رمز الجلسة التي تحفظ في قاعدة البيانات بدلا من الرمز نفسه. */
function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** تحويل صف المستخدم إلى شكل آمن لا يتضمن تجزئة كلمة المرور. */
function publicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    locale: row.locale,
    theme: row.theme,
    emailVerified: Boolean(row.email_verified_at),
    timezone: row.timezone,
    plan: row.plan,
    notificationEmailEnabled: row.notification_email_enabled === 1,
    notificationPushEnabled: row.notification_push_enabled === 1,
    createdAt: row.created_at,
  };
}

/** إنشاء مستخدم جديد أو إعادة خطأ واضح إذا كان البريد مستخدما. */
export function createUser(email: string, displayName: string, password: string): PublicUser {
  const db = getDb();
  const normalized = normalizeEmail(email);
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(normalized);
  if (existing) throw new Error("email-already-used");
  const id = randomUUID();
  const createdAt = nowIso();
  db.prepare(`
    INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, normalized, displayName.trim(), hashPassword(password), createdAt, createdAt);
  return { id, email: normalized, displayName: displayName.trim(), locale: "ar", theme: "light", emailVerified: false, timezone: "Asia/Jerusalem", plan: "free", notificationEmailEnabled: true, notificationPushEnabled: true, createdAt };
}

/** التحقق من بيانات الدخول دون كشف ما إذا كان البريد موجودا. */
export function authenticateUser(email: string, password: string): PublicUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as UserRow | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  return publicUser(row);
}

/** إنشاء جلسة خادمية وتعيين ملف تعريف آمن للمتصفح. */
export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  getDb().prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(randomUUID(), userId, tokenHash(token), expiresAt.toISOString(), nowIso());
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const forwardedProtocol = requestHeaders.get("x-forwarded-proto");
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure مفعلة خلف HTTPS في الإنتاج، وتترك للتجربة المحلية عبر HTTP.
    secure: process.env.NODE_ENV === "production" && forwardedProtocol === "https",
    path: "/",
    expires: expiresAt,
  });
}

/** قراءة المستخدم الحالي من جلسة صالحة غير منتهية. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = getDb().prepare(`
    SELECT users.* FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(tokenHash(token), nowIso()) as UserRow | undefined;
  return row ? publicUser(row) : null;
}

/** إنهاء الجلسة الحالية في الخادم والمتصفح. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash(token));
  cookieStore.delete(SESSION_COOKIE);
}

/** تحديث تفضيلات اللغة والمظهر المرتبطة بالحساب. */
export function updateUserPreferences(
  userId: string,
  input: { locale: string; theme: string; timezone: string; notificationEmailEnabled: boolean; notificationPushEnabled: boolean },
): void {
  getDb().prepare(`
    UPDATE users SET locale = ?, theme = ?, timezone = ?,
      notification_email_enabled = ?, notification_push_enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.locale, input.theme, input.timezone,
    input.notificationEmailEnabled ? 1 : 0,
    input.notificationPushEnabled ? 1 : 0,
    nowIso(), userId,
  );
}

/** حذف الحساب وكل بياناته المرتبطة عبر قيود الحذف المتسلسل. */
export function deleteUser(userId: string): void {
  getDb().prepare("DELETE FROM users WHERE id = ?").run(userId);
}


/** البحث عن مستخدم بالبريد لعمليات الرسائل دون كشف وجوده في واجهة API. */
export function findUserByEmail(email: string): PublicUser | null {
  const row = getDb().prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as UserRow | undefined;
  return row ? publicUser(row) : null;
}

/** تعليم البريد مؤكدا بعد استهلاك رمز صالح. */
export function markEmailVerified(userId: string): void {
  getDb().prepare("UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?")
    .run(nowIso(), nowIso(), userId);
}

/** تغيير كلمة المرور وإنهاء كل الجلسات السابقة لحماية الحساب. */
export function resetUserPassword(userId: string, password: string): void {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .run(hashPassword(password), nowIso(), userId);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}


/** تحديث الاسم المعروض بعد التحقق من طوله في واجهة API. */
export function updateDisplayName(userId: string, displayName: string): void {
  getDb().prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?")
    .run(displayName, nowIso(), userId);
}
