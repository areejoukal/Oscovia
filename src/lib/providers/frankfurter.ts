// مزود بيانات الفوركس اليومية من Frankfurter مع تثبيت مصدر ECB.
// المصدر مجاني ويسمح بالاستخدام التجاري، لكنه يقدم أسعارا مرجعية يومية لا أسعار تداول لحظية.
// تثبيت ECB يمنع خلط مصادر متعددة وقيم العطلات داخل سلسلة التوقع.
import { FOREX_ASSETS } from "../assets";
import { forecastAsset } from "../forecast/engine";
import type { AssetSnapshot, PricePoint } from "../types";

interface FrankfurterRate {
  date: string;
  base: string;
  quote: string;
  rate: number;
}

const ECB_QUOTES = ["USD", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD", "TRY"];

/**
 * تحويل أسعار EUR المرجعية إلى سعر أي زوج.
 * إذا كان الأساس EUR نستخدم السعر مباشرة، وإذا كان الهدف EUR نعكسه،
 * وإلا نقسم سعر الهدف على سعر الأساس بالنسبة إلى EUR.
 */
export function crossRate(eurRates: Map<string, number>, base: string, quote: string): number {
  if (base === quote) return 1;
  const baseRate = base === "EUR" ? 1 : eurRates.get(base);
  const quoteRate = quote === "EUR" ? 1 : eurRates.get(quote);
  if (!baseRate || !quoteRate) throw new Error(`Missing ECB rate for ${base}/${quote}`);
  return quoteRate / baseRate;
}

/** تجميع استجابة Frankfurter في خريطة تاريخ ثم عملة ثم سعر. */
export function groupEcbRates(rows: FrankfurterRate[]): Map<string, Map<string, number>> {
  const grouped = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (row.base !== "EUR" || !Number.isFinite(row.rate) || row.rate <= 0) continue;
    const day = grouped.get(row.date) ?? new Map<string, number>();
    day.set(row.quote, row.rate);
    grouped.set(row.date, day);
  }
  return grouped;
}

/**
 * جلب ست سنوات من أسعار ECB وبناء لقطات الأزواج الاثني عشر.
 * التخزين المؤقت ست ساعات لأن المصدر يومي، وهذا يحمي الخدمة العامة من طلبات متكررة.
 */
export async function getForexSnapshots(): Promise<AssetSnapshot[]> {
  const end = new Date();
  const start = new Date(end);
  start.setUTCFullYear(start.getUTCFullYear() - 6);
  const params = new URLSearchParams({
    base: "EUR",
    quotes: ECB_QUOTES.join(","),
    providers: "ECB",
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  });
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?${params}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    next: { revalidate: 21600 },
  });
  if (!response.ok) {
    throw new Error(`Frankfurter request failed with ${response.status}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error("Frankfurter ECB response is invalid");
  const rows = payload.filter((row): row is FrankfurterRate => {
    if (!row || typeof row !== "object") return false;
    const item = row as Record<string, unknown>;
    return typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
      && item.base === "EUR" && typeof item.quote === "string" && ECB_QUOTES.includes(item.quote)
      && typeof item.rate === "number" && Number.isFinite(item.rate) && item.rate > 0;
  });
  const grouped = groupEcbRates(rows);
  // التاريخ الناقص عملة واحدة يستبعد وحده بدل تعطيل السوق كله أو اختراع سعر.
  const dates = [...grouped.entries()]
    .filter(([, rates]) => ECB_QUOTES.every((quote) => rates.has(quote)))
    .map(([date]) => date)
    .sort();
  if (dates.length < 420) throw new Error("Frankfurter ECB history is insufficient");
  const latestAgeDays = (Date.now() - new Date(`${dates[dates.length - 1]}T00:00:00Z`).getTime()) / 86_400_000;
  if (latestAgeDays > 10) throw new Error("Frankfurter ECB data is stale");
  const fetchedAt = new Date().toISOString();

  return FOREX_ASSETS.map((asset) => {
    const history: PricePoint[] = dates.map((date) => ({
      date,
      value: crossRate(grouped.get(date)!, asset.base!, asset.quote!),
    }));
    const latest = history[history.length - 1];
    const previous = history[history.length - 2];
    return {
      asset,
      latest,
      previous,
      changePercent: (latest.value / previous.value - 1) * 100,
      // الواجهة تحتاج 120 نقطة للرسم والدعم/المقاومة، بينما المحرك يستخدم التاريخ الكامل قبل القص.
      history: history.slice(-120),
      forecasts: forecastAsset(history),
      source: "Frankfurter · ECB reference rates",
      delayLabel: "daily-reference",
      fetchedAt,
    };
  });
}
