// إنشاء حساب جديد وبدء جلسة آمنة.
import { NextResponse } from "next/server";
import { createSession, createUser, isValidEmail, normalizeEmail } from "@/lib/server/auth";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";
import { createEmailToken } from "@/lib/server/email-tokens";
import { appBaseUrl, sendVerificationEmail } from "@/lib/server/mailer";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** تسجيل مستخدم بعد التحقق من البريد وقوة كلمة المرور الأساسية وحد المحاولات. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await parseJsonBody(request);
  const email = normalizeEmail(stringField(body, "email", 254));
  const displayName = stringField(body, "displayName", 80).trim();
  const password = stringField(body, "password", 128);
  if (!isValidEmail(email) || displayName.length < 2 || displayName.length > 80 || password.length < 10 || password.length > 128) {
    return NextResponse.json({ error: "invalid-registration" }, { status: 400 });
  }
  if (!(await consumeRateLimit(rateLimitKey(request, email), 5))) {
    return NextResponse.json({ error: "too-many-attempts" }, { status: 429 });
  }
  try {
    const user = await createUser(email, displayName, password);
    await createSession(user.id);
    const token = await createEmailToken(user.id, "verify-email");
    let emailDelivery = "sent";
    try {
      await sendVerificationEmail(user.email, `${appBaseUrl(request)}/verify-email?token=${encodeURIComponent(token)}`);
    } catch (error) {
      console.error("Oscovia verification email failed", error);
      emailDelivery = "failed";
    }
    return NextResponse.json({ user, emailDelivery }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "email-already-used") {
      return NextResponse.json({ error: "email-already-used" }, { status: 409 });
    }
    throw error;
  }
}
