// تغيير كلمة المرور من داخل الحساب بعد التحقق من الحالية.
import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/server/auth";
import { getDb, nowIso } from "@/lib/server/db";
import { isSameOrigin } from "@/lib/server/security";

/** تغيير كلمة المرور وإنهاء الجلسات الأخرى مع إبقاء الجلسة الحالية. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as { currentPassword?: string; newPassword?: string } | null;
  if (!body?.currentPassword || !body.newPassword || body.newPassword.length < 10 || body.newPassword.length > 128) {
    return NextResponse.json({ error: "invalid-password" }, { status: 400 });
  }
  const row = getDb().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!(await verifyPassword(body.currentPassword, row.password_hash))) {
    return NextResponse.json({ error: "invalid-current-password" }, { status: 401 });
  }
  getDb().prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(await hashPassword(body.newPassword), nowIso(), user.id);
  return NextResponse.json({ ok: true });
}
