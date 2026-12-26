// إنهاء جلسة المستخدم الحالية.
import { NextResponse } from "next/server";
import { destroySession } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";

/** حذف الجلسة من الخادم وملف تعريف الارتباط. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  await destroySession();
  return NextResponse.json({ ok: true });
}
