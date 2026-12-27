// تصدير بيانات الحساب الأساسية بصيغة JSON للمستخدم المسجل.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import type { RowDataPacket } from "mysql2/promise";
import { queryRows } from "@/lib/server/db";
import { getAlerts, getWatchlist } from "@/lib/server/user-data";

/** تجميع بيانات المستخدم دون كلمات مرور أو بصمات جلسات ورموز. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [watchlist, alerts, alertEvents] = await Promise.all([
    getWatchlist(user.id),
    getAlerts(user.id),
    queryRows<RowDataPacket>(`
      SELECT symbol, operator, threshold, observed_value, rate_date, delivery_status, created_at
      FROM alert_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 1000
    `, [user.id]),
  ]);
  const body = JSON.stringify({
    exportedAt: new Date().toISOString(),
    user,
    watchlist,
    alerts,
    alertEvents,
  }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": "attachment; filename=oscovia-account-export.json",
      "Cache-Control": "no-store",
    },
  });
}
