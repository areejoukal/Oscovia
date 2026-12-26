// تجميع لقطة السوق من مزودي البيانات المستقلين.
// الواجهة لا تعرف تفاصيل Frankfurter أو مزود الأسهم المستقبلي.
import { getForexSnapshots } from "./providers/frankfurter";
import { stocksModule } from "./providers/stocks-disabled";
import type { MarketSnapshot } from "./types";

/** بناء لقطة السوق الحالية للفوركس مع حالة وحدة الأسهم غير المفعلة. */
export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  const forex = await getForexSnapshots();
  return {
    generatedAt: new Date().toISOString(),
    source: "Frankfurter · ECB reference rates",
    delayLabel: "daily-reference",
    forex,
    stocks: stocksModule,
  };
}
