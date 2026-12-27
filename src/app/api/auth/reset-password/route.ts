// تعيين كلمة مرور جديدة برمز استعادة أحادي الاستخدام.
import { NextResponse } from "next/server";
import { resetUserPassword } from "@/lib/server/auth";
import { consumeEmailToken } from "@/lib/server/email-tokens";
import { isSameOrigin } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** استهلاك الرمز وتغيير كلمة المرور وإنهاء الجلسات السابقة. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await parseJsonBody(request);
  const password = stringField(body, "password", 128);
  if (password.length < 10 || password.length > 128) {
    return NextResponse.json({ error: "invalid-password" }, { status: 400 });
  }
  const userId = await consumeEmailToken(stringField(body, "token", 256), "reset-password");
  if (!userId) return NextResponse.json({ error: "invalid-or-expired-token" }, { status: 400 });
  await resetUserPassword(userId, password);
  return NextResponse.json({ ok: true });
}
