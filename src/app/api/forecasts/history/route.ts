// سجل التوقعات المنشورة ونتائجها كما حفظت دون تعديل رجعي.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";

/** قراءة أحدث التوقعات مع تصفية اختيارية بالأصل والأفق وحالة الاكتمال. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const assetId = params.get("assetId");
  const horizon = Number(params.get("horizon"));
  const status = params.get("status");
  const rows = getDb().prepare(`
    SELECT id, asset_id, symbol, horizon, issued_for_rate_date, target_date, latest_value,
      p10, p50, p90, probability_up, direction, confidence, risk, model, source,
      actual_value, actual_date, inside_range, p50_error_percent, direction_correct, evaluated_at, created_at
    FROM forecast_publications
    WHERE (? IS NULL OR asset_id = ?)
      AND (? = 0 OR horizon = ?)
      AND (? IS NULL OR (? = 'completed' AND evaluated_at IS NOT NULL) OR (? = 'pending' AND evaluated_at IS NULL))
    ORDER BY issued_for_rate_date DESC, symbol, horizon
    LIMIT 500
  `).all(assetId, assetId, horizon || 0, horizon || 0, status, status, status);
  return NextResponse.json({ forecasts: rows });
}
