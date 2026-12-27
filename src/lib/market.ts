// تجميع لقطة السوق من مزودي البيانات المستقلين.
// الواجهة لا تعرف تفاصيل Frankfurter أو مزود الأسهم المستقبلي.
import { getForexSnapshots } from "./providers/frankfurter";
import { stocksModule } from "./providers/stocks-disabled";
import type { MarketSnapshot } from "./types";

const MARKET_CACHE_MS = 6 * 60 * 60 * 1000;
let cachedSnapshot: { value: MarketSnapshot; expiresAt: number } | null = null;
let inFlightSnapshot: Promise<MarketSnapshot> | null = null;

/**
 * بناء لقطة السوق مرة واحدة لكل نسخة خادم خلال ست ساعات.
 * الطلبات المتزامنة تشترك في الحساب نفسه، وعند فشل المصدر تستخدم آخر لقطة ناجحة
 * مع بقاء تاريخ سعرها ظاهرًا للمستخدم بدل إسقاط الموقع كله.
 */
export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  if (cachedSnapshot && cachedSnapshot.expiresAt > Date.now()) return cachedSnapshot.value;
  if (inFlightSnapshot) return inFlightSnapshot;

  inFlightSnapshot = (async () => {
    const forex = await getForexSnapshots();
    const snapshot: MarketSnapshot = {
      generatedAt: new Date().toISOString(),
      source: "Frankfurter · ECB reference rates",
      delayLabel: "daily-reference",
      forex,
      stocks: stocksModule,
    };
    cachedSnapshot = { value: snapshot, expiresAt: Date.now() + MARKET_CACHE_MS };
    return snapshot;
  })();

  try {
    return await inFlightSnapshot;
  } catch (error) {
    if (cachedSnapshot) return cachedSnapshot.value;
    throw error;
  } finally {
    inFlightSnapshot = null;
  }
}
