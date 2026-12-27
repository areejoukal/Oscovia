// مصادقة البريد وكلمة المرور والجلسات في Oscovia.
// تستخدم scrypt مع ملح عشوائي، وملف تعريف HttpOnly، ولا تحفظ الجلسة إلا بصمة SHA-256.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { configuredAppOrigin } from "./security";
import { cookies, headers } from "next/headers";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, nowIso, queryRows, withTransaction } from "./db";

export const SESSION_COOKIE = "oscovia_session";
const SESSION_DAYS = 30;
const scryptAsync = promisify(scrypt);
// بصمة وهمية ثابتة تجعل زمن رفض بريد غير موجود قريبا من زمن كلمة مرور خاطئة.
const DUMMY_PASSWORD_HASH = "scrypt$oscovia-dummy-salt$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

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

interface UserRow extends RowDataPacket {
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

/** تجزئة كلمة المرور بـ scrypt وملح فريد دون حجب حلقة أحداث الخادم. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("base64url");
  const hash = Buffer.from(await scryptAsync(password, salt, 64) as Buffer).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

/** مقارنة كلمة المرور بزمن ثابت قدر الإمكان ودون حجب الخادم. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, salt, expected] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !expected) return false;
  const actual = Buffer.from(await scryptAsync(password, salt, 64) as Buffer);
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
export async function createUser(email: string, displayName: string, password: string): Promise<PublicUser> {
  const normalized = normalizeEmail(email);
  const id = randomUUID();
  const createdAt = nowIso();
  try {
    // القيد الفريد على البريد هو الحكم النهائي عند تسجيلين متزامنين.
    await executeWrite(`
      INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [id, normalized, displayName.trim(), await hashPassword(password), createdAt, createdAt]);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "ER_DUP_ENTRY") {
      throw new Error("email-already-used");
    }
    throw error;
  }
  return { id, email: normalized, displayName: displayName.trim(), locale: "ar", theme: "light", emailVerified: false, timezone: "Asia/Jerusalem", plan: "free", notificationEmailEnabled: true, notificationPushEnabled: true, createdAt };
}

/** التحقق من بيانات الدخول دون كشف ما إذا كان البريد موجودا. */
export async function authenticateUser(email: string, password: string): Promise<PublicUser | null> {
  const [row] = await queryRows<UserRow>("SELECT * FROM users WHERE email = ? LIMIT 1", [normalizeEmail(email)]);
  const passwordMatches = await verifyPassword(password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!row || !passwordMatches) return null;
  return publicUser(row);
}

/** التحقق من كلمة مرور مستخدم معروف لإجراءات حساسة مثل حذف الحساب. */
export async function verifyUserPassword(userId: string, password: string): Promise<boolean> {
  const [row] = await queryRows<RowDataPacket & { password_hash: string }>("SELECT password_hash FROM users WHERE id = ? LIMIT 1", [userId]);
  return verifyPassword(password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
}

/** إنشاء جلسة خادمية وتعيين ملف تعريف آمن للمتصفح. */
export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await executeWrite(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `, [randomUUID(), userId, tokenHash(token), expiresAt.toISOString(), nowIso()]);
  const cookieStore = await cookies();
  const requestHeaders = await headers();
  const forwardedProtocol = requestHeaders.get("x-forwarded-proto");
  const canonicalProtocol = configuredAppOrigin() ? new URL(configuredAppOrigin()!).protocol : null;
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure إلزامية في الإنتاج؛ لا يعتمد القرار على ترويسة بروكسي وحدها.
    secure: process.env.NODE_ENV === "production" || canonicalProtocol === "https:" || forwardedProtocol === "https",
    path: "/",
    expires: expiresAt,
  });
}

/** قراءة المستخدم الحالي من جلسة صالحة غير منتهية. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await queryRows<UserRow>(`
    SELECT users.id, users.email, users.display_name, users.locale, users.theme,
      users.email_verified_at, users.timezone, users.plan,
      users.notification_email_enabled, users.notification_push_enabled, users.created_at
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    LIMIT 1
  `, [tokenHash(token), nowIso()]);
  return row ? publicUser(row) : null;
}

/** إنهاء الجلسة الحالية في الخادم والمتصفح. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) await executeWrite("DELETE FROM sessions WHERE token_hash = ?", [tokenHash(token)]);
  cookieStore.delete(SESSION_COOKIE);
}

/** إنهاء جلسات المستخدم الأخرى بعد تغيير كلمة المرور مع إبقاء الجلسة الحالية. */
export async function deleteOtherSessions(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    await executeWrite("DELETE FROM sessions WHERE user_id = ?", [userId]);
    return;
  }
  await executeWrite("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", [userId, tokenHash(token)]);
}

/** تحديث تفضيلات اللغة والمظهر المرتبطة بالحساب. */
export async function updateUserPreferences(
  userId: string,
  input: { locale: string; theme: string; timezone: string; notificationEmailEnabled: boolean; notificationPushEnabled: boolean },
): Promise<void> {
  await executeWrite(`
    UPDATE users SET locale = ?, theme = ?, timezone = ?,
      notification_email_enabled = ?, notification_push_enabled = ?, updated_at = ?
    WHERE id = ?
  `, [
    input.locale, input.theme, input.timezone,
    input.notificationEmailEnabled ? 1 : 0,
    input.notificationPushEnabled ? 1 : 0,
    nowIso(), userId,
  ]);
}

/**
 * حذف الحساب وكل بياناته المرتبطة صراحة داخل معاملة واحدة.
 * لا نعتمد على ON DELETE CASCADE وحده لأن المفاتيح الخارجية تجريبية في TiDB،
 * والحذف الصريح يعمل بالطريقة نفسها على MySQL 8 الحقيقي.
 */
export async function deleteUser(userId: string): Promise<void> {
  await withTransaction(async (connection) => {
    for (const table of [
      "alert_events",
      "alerts",
      "push_subscriptions",
      "watchlist_items",
      "sessions",
      "email_tokens",
    ]) {
      await executeWrite(`DELETE FROM ${table} WHERE user_id = ?`, [userId], connection);
    }
    await executeWrite("DELETE FROM users WHERE id = ?", [userId], connection);
  });
}


/** البحث عن مستخدم بالبريد لعمليات الرسائل دون كشف وجوده في واجهة API. */
export async function findUserByEmail(email: string): Promise<PublicUser | null> {
  const [row] = await queryRows<UserRow>("SELECT * FROM users WHERE email = ? LIMIT 1", [normalizeEmail(email)]);
  return row ? publicUser(row) : null;
}

/** تعليم البريد مؤكدا بعد استهلاك رمز صالح. */
export async function markEmailVerified(userId: string): Promise<void> {
  await executeWrite(
    "UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?",
    [nowIso(), nowIso(), userId],
  );
}

/** تغيير كلمة المرور وإنهاء كل الجلسات السابقة لحماية الحساب. */
export async function resetUserPassword(userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await withTransaction(async (connection) => {
    await executeWrite("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [passwordHash, nowIso(), userId], connection);
    await executeWrite("DELETE FROM sessions WHERE user_id = ?", [userId], connection);
  });
}


/** تحديث الاسم المعروض بعد التحقق من طوله في واجهة API. */
export async function updateDisplayName(userId: string, displayName: string): Promise<void> {
  await executeWrite("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?", [displayName, nowIso(), userId]);
}
