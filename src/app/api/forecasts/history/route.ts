// سجل التوقعات المنشورة ونتائجها كما حفظت دون تعديل رجعي.
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { queryRows } from "@/lib/server/db";

/** قراءة أحدث التوقعات مع تصفية اختيارية بالأصل والأفق وحالة الاكتمال. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const assetId = params.get("assetId");
  const horizon = Number(params.get("horizon"));
  const status = params.get("status");
  const conditions: string[] = [];
  const values: (string | number)[] = [];

  // بناء شروط حقيقية بدل شروط OR العامة يسمح لـ MySQL باستخدام الفهارس المركبة.
  if (assetId) {
    conditions.push("asset_id = ?");
    values.push(assetId);
  }
  if ([1, 5, 21].includes(horizon)) {
    conditions.push("horizon = ?");
    values.push(horizon);
  }
  if (status === "completed") conditions.push("evaluated_at IS NOT NULL");
  if (status === "pending") conditions.push("evaluated_at IS NULL");

  const rows = await queryRows<RowDataPacket>(`
    SELECT id, asset_id, symbol, horizon, issued_for_rate_date, target_date, latest_value,
      p10, p50, p90, probability_up, direction, confidence, risk, model, source,
      actual_value, actual_date, inside_range, p50_error_percent, direction_correct, evaluated_at, created_at
    FROM forecast_publications
    ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
    ORDER BY issued_for_rate_date DESC, symbol, horizon
    LIMIT 500
  `, values);
  return NextResponse.json({ forecasts: rows });
}
