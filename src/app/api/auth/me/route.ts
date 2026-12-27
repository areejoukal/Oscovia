// قراءة الحساب الحالي وتحديث تفضيلاته أو حذفه.
import { NextResponse } from "next/server";
import { deleteUser, destroySession, getCurrentUser, updateDisplayName, updateUserPreferences, verifyUserPassword } from "@/lib/server/auth";
import { consumeRateLimit, isSameOrigin, rateLimitKey } from "@/lib/server/security";
import { parseJsonBody, stringField } from "@/lib/server/validation";
import { getAccountSyncData } from "@/lib/server/user-data";

/** إعادة المستخدم وبياناته المتزامنة عند وجود جلسة صالحة. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null, watchlist: [], alerts: [] });
  const { watchlist, alerts } = await getAccountSyncData(user.id);
  return NextResponse.json({ user, watchlist, alerts });
}

/** حفظ اللغة والمظهر في الحساب للمزامنة بين الأجهزة. */
export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await parseJsonBody(request);
  const requestedLocale = stringField(body, "locale", 8);
  const requestedTheme = stringField(body, "theme", 8);
  const locale = ["ar", "en", "fr"].includes(requestedLocale) ? requestedLocale : user.locale;
  const theme = ["light", "dark"].includes(requestedTheme) ? requestedTheme : user.theme;
  let timezone = user.timezone;
  const requestedTimezone = stringField(body, "timezone", 64);
  if (requestedTimezone) {
    try {
      Intl.DateTimeFormat("en", { timeZone: requestedTimezone });
      timezone = requestedTimezone;
    } catch {
      return NextResponse.json({ error: "invalid-timezone" }, { status: 400 });
    }
  }
  const notificationEmailEnabled = typeof body?.notificationEmailEnabled === "boolean"
    ? body.notificationEmailEnabled : user.notificationEmailEnabled;
  const notificationPushEnabled = typeof body?.notificationPushEnabled === "boolean"
    ? body.notificationPushEnabled : user.notificationPushEnabled;
  const displayName = typeof body?.displayName === "string" ? stringField(body, "displayName", 80).trim() : undefined;
  if (displayName !== undefined && (displayName.length < 2 || displayName.length > 80)) {
    return NextResponse.json({ error: "invalid-display-name" }, { status: 400 });
  }
  if (displayName) await updateDisplayName(user.id, displayName);
  await updateUserPreferences(user.id, { locale, theme, timezone, notificationEmailEnabled, notificationPushEnabled });
  return NextResponse.json({ user: { ...user, displayName: displayName || user.displayName, locale, theme, timezone, notificationEmailEnabled, notificationPushEnabled } });
}

/** حذف الحساب نهائيا بعد طلب صريح من المستخدم المسجل. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!(await consumeRateLimit(rateLimitKey(request, user.email), 5))) {
    return NextResponse.json({ error: "too-many-attempts" }, { status: 429 });
  }
  const body = await parseJsonBody(request);
  const password = stringField(body, "password", 128);
  if (!(await verifyUserPassword(user.id, password))) {
    return NextResponse.json({ error: "invalid-current-password" }, { status: 401 });
  }
  await deleteUser(user.id);
  await destroySession();
  return NextResponse.json({ ok: true });
}
