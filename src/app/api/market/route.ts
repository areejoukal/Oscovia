// واجهة API داخلية تعيد لقطة السوق للواجهة وPWA.
// عند فشل المصدر تعاد رسالة خطأ واضحة ولا تستبدل البيانات بأرقام وهمية.
import { NextResponse } from "next/server";
import { getMarketSnapshot } from "@/lib/market";

export const revalidate = 21600;

/** طلب GET واحد للسوق، مع تخزين مؤقت لأن البيانات يومية. */
export async function GET() {
  try {
    return NextResponse.json(await getMarketSnapshot(), {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=21600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("Oscovia market snapshot failed", error);
    return NextResponse.json(
      { error: "market-data-unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
