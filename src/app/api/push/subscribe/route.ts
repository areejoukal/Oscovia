// حفظ اشتراك Web Push لجهاز المستخدم الحالي.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { deletePushSubscription, savePushSubscription } from "@/lib/server/user-data";

/** إعادة المفتاح العام VAPID فقط، دون أي سر خادمي. */
export async function GET() {
  return NextResponse.json({ publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null });
}

/** التحقق من شكل اشتراك المتصفح ثم حفظه للمستخدم. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await request.json().catch(() => null) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!body?.endpoint?.startsWith("https://") || !body.keys?.p256dh || !body.keys.auth) {
    return NextResponse.json({ error: "invalid-subscription" }, { status: 400 });
  }
  savePushSubscription(user.id, { endpoint: body.endpoint, keys: { p256dh: body.keys.p256dh, auth: body.keys.auth } }, request.headers.get("user-agent"));
  return NextResponse.json({ ok: true });
}

/** حذف اشتراك جهاز عند إيقاف الإشعارات. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await request.json().catch(() => null) as { endpoint?: string } | null;
  if (body?.endpoint) deletePushSubscription(user.id, body.endpoint);
  return NextResponse.json({ ok: true });
}
