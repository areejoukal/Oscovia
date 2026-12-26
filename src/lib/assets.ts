// تعريف الأصول المعتمدة في النسخة الأولى.
// الفوركس مفعّل الآن، والأسهم معرفة فقط حتى لا تعرض توقعات قبل توفر مصدر مرخص وموثوق.
import type { AssetDefinition } from "./types";

const forex = (
  base: string,
  quote: string,
  ar: string,
  en: string,
  fr: string,
): AssetDefinition => ({
  id: `${base}${quote}`,
  symbol: `${base}/${quote}`,
  kind: "forex",
  base,
  quote,
  names: { ar, en, fr },
});

export const FOREX_ASSETS: AssetDefinition[] = [
  forex("EUR", "USD", "يورو مقابل دولار", "Euro / US Dollar", "Euro / Dollar américain"),
  forex("GBP", "USD", "جنيه إسترليني مقابل دولار", "British Pound / US Dollar", "Livre sterling / Dollar américain"),
  forex("USD", "JPY", "دولار مقابل ين", "US Dollar / Japanese Yen", "Dollar américain / Yen japonais"),
  forex("USD", "CHF", "دولار مقابل فرنك سويسري", "US Dollar / Swiss Franc", "Dollar américain / Franc suisse"),
  forex("AUD", "USD", "دولار أسترالي مقابل دولار", "Australian Dollar / US Dollar", "Dollar australien / Dollar américain"),
  forex("USD", "CAD", "دولار مقابل دولار كندي", "US Dollar / Canadian Dollar", "Dollar américain / Dollar canadien"),
  forex("NZD", "USD", "دولار نيوزيلندي مقابل دولار", "New Zealand Dollar / US Dollar", "Dollar néo-zélandais / Dollar américain"),
  forex("EUR", "GBP", "يورو مقابل جنيه إسترليني", "Euro / British Pound", "Euro / Livre sterling"),
  forex("EUR", "JPY", "يورو مقابل ين", "Euro / Japanese Yen", "Euro / Yen japonais"),
  forex("GBP", "JPY", "جنيه إسترليني مقابل ين", "British Pound / Japanese Yen", "Livre sterling / Yen japonais"),
  forex("AUD", "JPY", "دولار أسترالي مقابل ين", "Australian Dollar / Japanese Yen", "Dollar australien / Yen japonais"),
  forex("USD", "TRY", "دولار مقابل ليرة تركية", "US Dollar / Turkish Lira", "Dollar américain / Livre turque"),
];

/** رموز الأسهم المخطط لها، دون أي أسعار أو توقعات في هذه المرحلة. */
export const PLANNED_STOCK_SYMBOLS = [
  "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "JPM", "V", "MA",
  "UNH", "XOM", "WMT", "PG", "JNJ", "HD", "COST", "NFLX", "AMD", "AVGO",
];
