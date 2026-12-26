// رموز تأكيد البريد واستعادة كلمة المرور أحادية الاستخدام.
// يحفظ الخادم بصمة SHA-256 فقط، ويلغي الرموز السابقة عند إنشاء رمز جديد للغرض نفسه.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getDb, nowIso } from "./db";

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
export function createEmailToken(userId: string, purpose: EmailTokenPurpose): string {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + EXPIRY_MINUTES[purpose] * 60 * 1000).toISOString();
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL")
      .run(nowIso(), userId, purpose);
    db.prepare(`
      INSERT INTO email_tokens (id, user_id, purpose, token_hash, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), userId, purpose, hashEmailToken(token), expiresAt, nowIso());
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return token;
}

/**
 * استهلاك رمز صالح مرة واحدة وإعادة معرف المستخدم.
 * الرمز المنتهي أو المستخدم أو ذو الغرض المختلف يعيد null.
 */
export function consumeEmailToken(token: string, purpose: EmailTokenPurpose): string | null {
  if (!token || token.length > 200) return null;
  const db = getDb();
  const row = db.prepare(`
    SELECT id, user_id FROM email_tokens
    WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
  `).get(hashEmailToken(token), purpose, nowIso()) as { id: string; user_id: string } | undefined;
  if (!row) return null;
  const result = db.prepare("UPDATE email_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL")
    .run(nowIso(), row.id);
  return Number(result.changes) ? row.user_id : null;
}
