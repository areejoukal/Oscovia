// استهلاك رمز تأكيد البريد وتفعيل الحساب.
import { NextResponse } from "next/server";
import { markEmailVerified } from "@/lib/server/auth";
import { consumeEmailToken } from "@/lib/server/email-tokens";
import { isSameOrigin } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** تأكيد البريد مرة واحدة؛ الرمز المنتهي أو المستخدم يرفض. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const body = await parseJsonBody(request);
  const userId = await consumeEmailToken(stringField(body, "token", 256), "verify-email");
  if (!userId) return NextResponse.json({ error: "invalid-or-expired-token" }, { status: 400 });
  await markEmailVerified(userId);
  return NextResponse.json({ ok: true });
}
