// قراءة الحساب الحالي وتحديث تفضيلاته أو حذفه.
import { NextResponse } from "next/server";
import { deleteUser, destroySession, getCurrentUser, updateDisplayName, updateUserPreferences } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { getAlerts, getWatchlist } from "@/lib/server/user-data";

/** إعادة المستخدم وبياناته المتزامنة عند وجود جلسة صالحة. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null, watchlist: [], alerts: [] });
  return NextResponse.json({ user, watchlist: getWatchlist(user.id), alerts: getAlerts(user.id) });
}

/** حفظ اللغة والمظهر في الحساب للمزامنة بين الأجهزة. */
export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as {
    locale?: string; theme?: string; timezone?: string;
    notificationEmailEnabled?: boolean; notificationPushEnabled?: boolean; displayName?: string;
  } | null;
  const locale = ["ar", "en", "fr"].includes(body?.locale ?? "") ? body!.locale! : user.locale;
  const theme = ["light", "dark"].includes(body?.theme ?? "") ? body!.theme! : user.theme;
  let timezone = user.timezone;
  if (body?.timezone) {
    try {
      Intl.DateTimeFormat("en", { timeZone: body.timezone });
      timezone = body.timezone;
    } catch {
      return NextResponse.json({ error: "invalid-timezone" }, { status: 400 });
    }
  }
  const notificationEmailEnabled = typeof body?.notificationEmailEnabled === "boolean"
    ? body.notificationEmailEnabled : user.notificationEmailEnabled;
  const notificationPushEnabled = typeof body?.notificationPushEnabled === "boolean"
    ? body.notificationPushEnabled : user.notificationPushEnabled;
  const displayName = body?.displayName?.trim();
  if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) {
    return NextResponse.json({ error: "invalid-display-name" }, { status: 400 });
  }
  if (displayName) updateDisplayName(user.id, displayName);
  updateUserPreferences(user.id, { locale, theme, timezone, notificationEmailEnabled, notificationPushEnabled });
  return NextResponse.json({ user: { ...user, displayName: displayName || user.displayName, locale, theme, timezone, notificationEmailEnabled, notificationPushEnabled } });
}

/** حذف الحساب نهائيا بعد طلب صريح من المستخدم المسجل. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  deleteUser(user.id);
  await destroySession();
  return NextResponse.json({ ok: true });
}
