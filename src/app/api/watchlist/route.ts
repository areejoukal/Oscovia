// مزامنة قائمة متابعة المستخدم المسجل.
import { NextResponse } from "next/server";
import { FOREX_ASSETS } from "@/lib/assets";
import { getCurrentUser } from "@/lib/server/auth";
import { isSameOrigin } from "@/lib/server/security";
import { getWatchlist, replaceWatchlist } from "@/lib/server/user-data";

/** قراءة قائمة المتابعة الحالية. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ watchlist: getWatchlist(user.id) });
}

/** حفظ قائمة متابعة صالحة من أصول الفوركس المعروفة فقط. */
export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "invalid-origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.emailVerified) return NextResponse.json({ error: "email-not-verified" }, { status: 403 });
  const body = await request.json().catch(() => null) as { watchlist?: unknown } | null;
  if (!Array.isArray(body?.watchlist)) return NextResponse.json({ error: "invalid-watchlist" }, { status: 400 });
  const allowed = new Set(FOREX_ASSETS.map((asset) => asset.id));
  const watchlist = body.watchlist.filter((item): item is string => typeof item === "string" && allowed.has(item));
  return NextResponse.json({ watchlist: replaceWatchlist(user.id, watchlist) });
}
