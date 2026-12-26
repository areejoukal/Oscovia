// إنشاء وقراءة وحذف تنبيهات المستخدم الخادمية.
import { NextResponse } from "next/server";
import { FOREX_ASSETS } from "@/lib/assets";
import { getCurrentUser } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { createAlert, deleteAlert, getAlerts } from "@/lib/server/user-data";

/** قراءة تنبيهات المستخدم الحالي. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ alerts: getAlerts(user.id) });
}

/** إنشاء تنبيه سعر يومي لأصل فوركس معروف. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await request.json().catch(() => null) as {
    assetId?: string; type?: string; operator?: string; threshold?: number; horizon?: number;
  } | null;
  const asset = FOREX_ASSETS.find((item) => item.id === body?.assetId);
  const type = ["price", "range", "direction", "risk"].includes(body?.type ?? "") ? body!.type! : "price";
  const allowedOperators: Record<string, string[]> = {
    price: ["above", "below"],
    range: ["enter", "exit"],
    direction: ["up", "down", "neutral"],
    risk: ["medium", "high"],
  };
  const operator = allowedOperators[type].includes(body?.operator ?? "") ? body!.operator! : null;
  const threshold = type === "price" ? Number(body?.threshold) : 0;
  const horizon = [1, 5, 21].includes(Number(body?.horizon)) ? Number(body?.horizon) : 5;
  if (!asset || !operator || (type === "price" && (!Number.isFinite(threshold) || threshold <= 0))) {
    return NextResponse.json({ error: "invalid-alert" }, { status: 400 });
  }
  try {
    return NextResponse.json({ alert: createAlert(user.id, { assetId: asset.id, symbol: asset.symbol, type: type as "price" | "range" | "direction" | "risk", operator, threshold, horizon }) }, { status: 201 });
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
  if (!deleteAlert(user.id, id)) return NextResponse.json({ error: "alert-not-found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
