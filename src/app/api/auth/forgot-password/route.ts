// طلب استعادة كلمة المرور برد موحد لا يكشف وجود الحساب.
import { NextResponse } from "next/server";
import { findUserByEmail, normalizeEmail } from "@/lib/server/auth";
import { createEmailToken } from "@/lib/server/email-tokens";
import { appBaseUrl, sendPasswordResetEmail } from "@/lib/server/mailer";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** إرسال رابط الاستعادة إن وجد الحساب، مع الرد نفسه في كل الحالات. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await parseJsonBody(request);
  const email = normalizeEmail(stringField(body, "email", 254));
  if (await consumeRateLimit(rateLimitKey(request, email), 3, 60 * 60 * 1000)) {
    const user = await findUserByEmail(email);
    if (user) {
      const token = await createEmailToken(user.id, "reset-password");
      try {
        await sendPasswordResetEmail(user.email, `${appBaseUrl(request)}/reset-password?token=${encodeURIComponent(token)}`);
      } catch (error) {
        console.error("Oscovia password reset email failed", error);
      }
    }
  }
  return NextResponse.json({ ok: true });
}
