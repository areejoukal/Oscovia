// حفظ اشتراك Web Push لجهاز المستخدم الحالي.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { deletePushSubscription, savePushSubscription } from "@/lib/server/user-data";
import { parseJsonBody, stringField } from "@/lib/server/validation";

/** إعادة المفتاح العام VAPID فقط، دون أي سر خادمي. */
export async function GET() {
  return NextResponse.json({ publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null });
}

const PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

/** قبول خدمات Push المعروفة فقط حتى لا يتحول الخادم إلى عميل طلبات عشوائي. */
function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.username && !url.password
      && (PUSH_HOSTS.has(url.hostname) || url.hostname.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

/** فحص طول مفتاح Base64URL بعد فكه، لا طول النص وحده. */
function decodedLength(value: string): number {
  try {
    return Buffer.from(value, "base64url").byteLength;
  } catch {
    return 0;
  }
}

/** التحقق من شكل اشتراك المتصفح ثم حفظه للمستخدم. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await parseJsonBody(request);
  const endpoint = stringField(body, "endpoint", 2048);
  const keys = body?.keys && typeof body.keys === "object" && !Array.isArray(body.keys)
    ? body.keys as Record<string, unknown> : null;
  const p256dh = typeof keys?.p256dh === "string" ? keys.p256dh : "";
  const auth = typeof keys?.auth === "string" ? keys.auth : "";
  if (!isAllowedPushEndpoint(endpoint) || decodedLength(p256dh) !== 65 || decodedLength(auth) !== 16) {
    return NextResponse.json({ error: "invalid-subscription" }, { status: 400 });
  }
  try {
    await savePushSubscription(user.id, { endpoint, keys: { p256dh, auth } }, request.headers.get("user-agent"));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("push-subscription-")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
  return NextResponse.json({ ok: true });
}

/** حذف اشتراك جهاز عند إيقاف الإشعارات. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await parseJsonBody(request);
  const endpoint = stringField(body, "endpoint", 2048);
  if (endpoint) await deletePushSubscription(user.id, endpoint);
  return NextResponse.json({ ok: true });
}
