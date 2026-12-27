// إدارة داخلية بسيطة محمية بقائمة بريد المشرفين في بيئة الخادم.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { evaluateAlerts } from "@/lib/server/alerts-engine";
import type { RowDataPacket } from "mysql2/promise";
import { queryRows } from "@/lib/server/db";
import { isSameOrigin } from "@/lib/server/security";

/** التحقق أن المستخدم الحالي ضمن ADMIN_EMAILS. */
async function requireAdmin() {
  const user = await getCurrentUser();
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  return user?.emailVerified && admins.includes(user.email) ? user : null;
}

/** حالة خط البيانات وآخر التشغيلات والأصول والتوقعات. */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const [[counts], runs] = await Promise.all([
    queryRows<RowDataPacket>(`
      SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM alerts WHERE active = 1) AS active_alerts,
        (SELECT COUNT(*) FROM forecast_publications) AS forecasts,
        (SELECT COUNT(*) FROM forecast_publications WHERE evaluated_at IS NOT NULL) AS completed_forecasts,
        (SELECT MAX(issued_for_rate_date) FROM forecast_publications) AS latest_rate_date
    `),
    queryRows<RowDataPacket>("SELECT * FROM pipeline_runs ORDER BY started_at DESC LIMIT 10"),
  ]);
  return NextResponse.json({ counts, runs, model: "statistical-v1", stocksEnabled: false });
}

/** إعادة تشغيل آمنة لخط البيانات دون تعديل التوقعات المنشورة. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  if (!(await requireAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await evaluateAlerts());
}
