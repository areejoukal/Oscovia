// نقطة تشغيل مجدولة لتقييم التنبيهات بعد تحديث البيانات اليومية.
// تحمى بسر CRON_SECRET ولا تعمل دون إعداده في بيئة الخادم.
import { NextResponse } from "next/server";
import { evaluateAlerts } from "@/lib/server/alerts-engine";

export const dynamic = "force-dynamic";

/** تشغيل التقييم عند تقديم سر الجدولة الصحيح في ترويسة Authorization. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron-not-configured" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await evaluateAlerts());
}
