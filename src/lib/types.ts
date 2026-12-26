// الأنواع المشتركة بين طبقة البيانات ومحرك التوقع والواجهة.
// الهدف أن تستبدل مصادر البيانات لاحقا دون تغيير شكل البيانات الذي تستهلكه الواجهة.

export type Locale = "ar" | "en" | "fr";
export type MarketKind = "forex" | "stocks";
export type Horizon = 1 | 5 | 21;
export type Direction = "up" | "down" | "neutral";
export type Level = "low" | "medium" | "high";

export interface PricePoint {
  /** تاريخ السعر كما نشره المصدر، بصيغة YYYY-MM-DD. */
  date: string;
  /** السعر المرجعي اليومي للفوركس، أو سعر الإغلاق لاحقا للأسهم. */
  value: number;
}

export interface AssetDefinition {
  id: string;
  symbol: string;
  kind: MarketKind;
  base?: string;
  quote?: string;
  names: Record<Locale, string>;
}

export interface Forecast {
  horizon: Horizon;
  targetDate: string;
  p10: number;
  p50: number;
  p90: number;
  expectedReturn: number;
  probabilityUp: number;
  direction: Direction;
  confidence: Level;
  risk: Level;
  model: string;
  reasons: string[];
  invalidation: string;
  calibration: {
    sampleSize: number;
    coverage80: number;
    meanWidthPercent: number;
    medianAbsoluteErrorPercent: number;
    baselineMedianAbsoluteErrorPercent: number;
  };
}

export interface AssetSnapshot {
  asset: AssetDefinition;
  latest: PricePoint;
  previous: PricePoint;
  changePercent: number;
  history: PricePoint[];
  forecasts: Forecast[];
  source: string;
  delayLabel: string;
  fetchedAt: string;
}

export interface MarketSnapshot {
  generatedAt: string;
  source: string;
  delayLabel: string;
  forex: AssetSnapshot[];
  stocks: {
    enabled: false;
    reason: string;
    symbols: string[];
  };
}
