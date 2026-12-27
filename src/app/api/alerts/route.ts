// إنشاء وقراءة وحذف تنبيهات المستخدم الخادمية.
import { NextResponse } from "next/server";
import { FOREX_ASSETS } from "@/lib/assets";
import { getCurrentUser } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { createAlert, deleteAlert, getAlerts } from "@/lib/server/user-data";
import { numberField, parseJsonBody, stringField } from "@/lib/server/validation";

/** قراءة تنبيهات المستخدم الحالي. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ alerts: await getAlerts(user.id) });
}

/** إنشاء تنبيه سعر يومي لأصل فوركس معروف. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await parseJsonBody(request);
  const asset = FOREX_ASSETS.find((item) => item.id === stringField(body, "assetId", 64));
  const requestedType = stringField(body, "type", 32);
  const type = ["price", "range", "direction", "risk"].includes(requestedType) ? requestedType : "price";
  const allowedOperators: Record<string, string[]> = {
    price: ["above", "below"],
    range: ["enter", "exit"],
    direction: ["up", "down", "neutral"],
    risk: ["medium", "high"],
  };
  const requestedOperator = stringField(body, "operator", 32);
  const operator = allowedOperators[type].includes(requestedOperator) ? requestedOperator : null;
  const threshold = type === "price" ? numberField(body, "threshold") : 0;
  const requestedHorizon = numberField(body, "horizon");
  const horizon = [1, 5, 21].includes(requestedHorizon) ? requestedHorizon : 5;
  if (!asset || !operator || (type === "price" && (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1_000_000))) {
    return NextResponse.json({ error: "invalid-alert" }, { status: 400 });
  }
  try {
    return NextResponse.json({ alert: await createAlert(user.id, { assetId: asset.id, symbol: asset.symbol, type: type as "price" | "range" | "direction" | "risk", operator, threshold, horizon }) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "alert-limit-reached") {
      return NextResponse.json({ error: "alert-limit-reached" }, { status: 409 });
    }
    throw error;
  }
}

/** حذف تنبيه بمعرفه مع التحقق من الملكية داخل طبقة البيانات. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!(await deleteAlert(user.id, id))) return NextResponse.json({ error: "alert-not-found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
