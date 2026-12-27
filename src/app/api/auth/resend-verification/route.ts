// إعادة إرسال رابط تأكيد البريد للمستخدم المسجل غير المؤكد.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { createEmailToken } from "@/lib/server/email-tokens";
import { appBaseUrl, sendVerificationEmail } from "@/lib/server/mailer";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";

/** إنشاء رابط جديد يلغي الرابط السابق مع حد لعدد الطلبات. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true });
  if (!(await consumeRateLimit(rateLimitKey(request, user.email), 3, 60 * 60 * 1000))) {
    return NextResponse.json({ error: "too-many-attempts" }, { status: 429 });
  }
  const token = await createEmailToken(user.id, "verify-email");
  try {
    await sendVerificationEmail(user.email, `${appBaseUrl(request)}/verify-email?token=${encodeURIComponent(token)}`);
  } catch (error) {
    console.error("Oscovia verification resend failed", error);
    return NextResponse.json({ error: "email-delivery-failed" }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
