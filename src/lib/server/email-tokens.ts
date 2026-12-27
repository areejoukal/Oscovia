// رموز تأكيد البريد واستعادة كلمة المرور أحادية الاستخدام.
// يحفظ الخادم بصمة SHA-256 فقط، ويلغي الرموز السابقة عند إنشاء رمز جديد للغرض نفسه.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, nowIso, queryRows, withTransaction } from "./db";

export type EmailTokenPurpose = "verify-email" | "reset-password";

const EXPIRY_MINUTES: Record<EmailTokenPurpose, number> = {
  "verify-email": 24 * 60,
  "reset-password": 60,
};

/** بصمة الرمز التي تحفظ في قاعدة البيانات. */
export function hashEmailToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** إنشاء رمز جديد وإلغاء الرموز غير المستخدمة السابقة للغرض نفسه. */
export async function createEmailToken(userId: string, purpose: EmailTokenPurpose): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + EXPIRY_MINUTES[purpose] * 60 * 1000).toISOString();
  await withTransaction(async (connection) => {
    // قفل صف المستخدم يمنع إنشاء رمزَي استعادة متزامنين يلغي أحدهما الآخر بصورة غير متوقعة.
    await queryRows("SELECT id FROM users WHERE id = ? FOR UPDATE", [userId], connection);
    await executeWrite(
      "UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL",
      [nowIso(), userId, purpose], connection,
    );
    await executeWrite(`
      INSERT INTO email_tokens (id, user_id, purpose, token_hash, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [randomUUID(), userId, purpose, hashEmailToken(token), expiresAt, nowIso()], connection);
  });
  return token;
}

/**
 * استهلاك رمز صالح مرة واحدة وإعادة معرف المستخدم.
 * الرمز المنتهي أو المستخدم أو ذو الغرض المختلف يعيد null.
 */
export async function consumeEmailToken(token: string, purpose: EmailTokenPurpose): Promise<string | null> {
  if (!token || token.length > 200) return null;
  return withTransaction(async (connection) => {
    const [row] = await queryRows<RowDataPacket & { id: string; user_id: string }>(`
      SELECT id, user_id FROM email_tokens
      WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
      LIMIT 1 FOR UPDATE
    `, [hashEmailToken(token), purpose, nowIso()], connection);
    if (!row) return null;
    const result = await executeWrite(
      "UPDATE email_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL",
      [nowIso(), row.id], connection,
    );
    return result.affectedRows ? row.user_id : null;
  });
}
