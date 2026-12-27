// حماية طلبات API من الطلبات عبر المواقع وإساءة محاولات الدخول.
// حد المعدل مشترك في MySQL حتى يعمل بصورة صحيحة مع عدة نسخ خادم وآلاف المستخدمين.
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, nowIso, queryRows, withTransaction } from "./db";

/** الأصل القانوني المضبوط للنشر، إن وجد، دون قبول قيم غير صالحة. */
export function configuredAppOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) return null;
  try {
    return new URL(configured).origin;
  } catch {
    return null;
  }
}

/** التحقق أن طلب التعديل صادر من أصل الموقع نفسه بالمخطط والمضيف والمنفذ. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const expected = configuredAppOrigin() ?? new URL(request.url).origin;
    return new URL(origin).origin === expected;
  } catch {
    return false;
  }
}

/**
 * حد مشترك لمحاولات التسجيل والدخول لكل بريد وعنوان شبكة.
 * المعاملة وقفل الصف يمنعان تجاوز الحد عند طلبات متزامنة من نسخ خادم مختلفة.
 */
export async function consumeRateLimit(
  key: string,
  limit = 10,
  windowMs = 15 * 60 * 1000,
): Promise<boolean> {
  const now = new Date();
  const nowText = now.toISOString();
  const resetText = new Date(now.getTime() + windowMs).toISOString();
  return withTransaction(async (connection) => {
    await executeWrite(`
      INSERT INTO rate_limits (key_hash, attempt_count, reset_at, updated_at)
      VALUES (?, 0, ?, ?)
      ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)
    `, [key, resetText, nowText], connection);
    const [row] = await queryRows<RowDataPacket & { attempt_count: number; reset_at: string }>(
      "SELECT attempt_count, reset_at FROM rate_limits WHERE key_hash = ? FOR UPDATE",
      [key],
      connection,
    );
    if (!row || row.reset_at <= nowText) {
      await executeWrite(
        "UPDATE rate_limits SET attempt_count = 1, reset_at = ?, updated_at = ? WHERE key_hash = ?",
        [resetText, nowIso(), key],
        connection,
      );
      return true;
    }
    if (Number(row.attempt_count) >= limit) return false;
    await executeWrite(
      "UPDATE rate_limits SET attempt_count = attempt_count + 1, updated_at = ? WHERE key_hash = ?",
      [nowIso(), key],
      connection,
    );
    return true;
  });
}

/** مفتاح حد المعدل كبصمة، دون حفظ البريد أو عنوان الشبكة بصورتهما الكاملة. */
export function rateLimitKey(request: Request, email: string): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256")
    .update(`${forwarded}:${email.trim().toLowerCase()}`)
    .digest("hex");
}
