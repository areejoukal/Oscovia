// تسجيل دخول مستخدم موجود دون كشف وجود البريد من عدمه.
import { NextResponse } from "next/server";
import { authenticateUser, createSession, normalizeEmail } from "@/lib/server/auth";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** التحقق من بيانات الدخول وإنشاء جلسة عند النجاح. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await parseJsonBody(request);
  const email = normalizeEmail(stringField(body, "email", 254));
  const password = stringField(body, "password", 128);
  if (!(await consumeRateLimit(rateLimitKey(request, email), 10))) {
    return NextResponse.json({ error: "too-many-attempts" }, { status: 429 });
  }
  const user = await authenticateUser(email, password);
  if (!user) return NextResponse.json({ error: "invalid-credentials" }, { status: 401 });
  await createSession(user.id);
  return NextResponse.json({ user });
}
