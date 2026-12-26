// تعيين كلمة مرور جديدة برمز استعادة أحادي الاستخدام.
import { NextResponse } from "next/server";
import { resetUserPassword } from "@/lib/server/auth";
import { consumeEmailToken } from "@/lib/server/email-tokens";
import { isSameOrigin } from "@/lib/server/security";

/** استهلاك الرمز وتغيير كلمة المرور وإنهاء الجلسات السابقة. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await request.json().catch(() => null) as { token?: string; password?: string } | null;
  const password = body?.password ?? "";
  if (password.length < 10 || password.length > 128) {
    return NextResponse.json({ error: "invalid-password" }, { status: 400 });
  }
  const userId = consumeEmailToken(body?.token ?? "", "reset-password");
  if (!userId) return NextResponse.json({ error: "invalid-or-expired-token" }, { status: 400 });
  resetUserPassword(userId, password);
  return NextResponse.json({ ok: true });
}
