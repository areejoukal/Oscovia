// تغيير كلمة المرور من داخل الحساب بعد التحقق من الحالية.
import { NextResponse } from "next/server";
import { deleteOtherSessions, getCurrentUser, hashPassword, verifyPassword } from "@/lib/server/auth";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, nowIso, queryRows } from "@/lib/server/db";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** تغيير كلمة المرور وإنهاء الجلسات الأخرى مع إبقاء الجلسة الحالية. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await consumeRateLimit(rateLimitKey(request, user.email), 5))) {
    return NextResponse.json({ error: "too-many-attempts" }, { status: 429 });
  }
  const body = await parseJsonBody(request);
  const currentPassword = stringField(body, "currentPassword", 128);
  const newPassword = stringField(body, "newPassword", 128);
  if (!currentPassword || newPassword.length < 10) {
    return NextResponse.json({ error: "invalid-password" }, { status: 400 });
  }
  const [row] = await queryRows<RowDataPacket & { password_hash: string }>("SELECT password_hash FROM users WHERE id = ? LIMIT 1", [user.id]);
  if (!(await verifyPassword(currentPassword, row.password_hash))) {
    return NextResponse.json({ error: "invalid-current-password" }, { status: 401 });
  }
  await executeWrite(
    "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
    [await hashPassword(newPassword), nowIso(), user.id],
  );
  await deleteOtherSessions(user.id);
  return NextResponse.json({ ok: true });
}
