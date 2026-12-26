// اختبارات محرك التوقع واشتقاق أزواج الفوركس.
// البيانات هنا اصطناعية للاختبار فقط ولا تعرض للمستخدمين.
import { describe, expect, it } from "vitest";
import { forecastAsset, quantile } from "@/lib/forecast/engine";
import { crossRate, groupEcbRates } from "@/lib/providers/frankfurter";
import type { PricePoint } from "@/lib/types";

/** بناء سلسلة اصطناعية مستقرة لاختبار شكل المخرجات وترتيب النطاق. */
function syntheticHistory(): PricePoint[] {
  const points: PricePoint[] = [];
  const date = new Date("2022-01-03T00:00:00Z");
  let value = 1.1;
  while (points.length < 900) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    value *= Math.exp(Math.sin(points.length / 17) * 0.0015 + Math.cos(points.length / 43) * 0.0007);
    points.push({ date: date.toISOString().slice(0, 10), value });
  }
  return points;
}

describe("forecast engine", () => {
  it("returns ordered P10 P50 P90 ranges for all horizons", () => {
    const forecasts = forecastAsset(syntheticHistory());
    expect(forecasts.map((item) => item.horizon)).toEqual([1, 5, 21]);
    for (const forecast of forecasts) {
      expect(forecast.p10).toBeLessThanOrEqual(forecast.p50);
      expect(forecast.p50).toBeLessThanOrEqual(forecast.p90);
      expect(forecast.probabilityUp).toBeGreaterThanOrEqual(0);
      expect(forecast.probabilityUp).toBeLessThanOrEqual(1);
      expect(forecast.calibration.sampleSize).toBeGreaterThan(200);
    }
  });

  it("calculates empirical quantiles", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });
});

describe("ECB cross rates", () => {
  it("derives crosses from one EUR pivot", () => {
    const rates = new Map([["USD", 1.2], ["GBP", 0.8], ["JPY", 160]]);
    expect(crossRate(rates, "EUR", "USD")).toBe(1.2);
    expect(crossRate(rates, "GBP", "USD")).toBeCloseTo(1.5);
    expect(crossRate(rates, "USD", "JPY")).toBeCloseTo(133.333333);
  });

  it("groups only valid EUR rows", () => {
    const grouped = groupEcbRates([
      { date: "2026-12-24", base: "EUR", quote: "USD", rate: 1.07 },
      { date: "2026-12-24", base: "USD", quote: "JPY", rate: 160 },
      { date: "2026-12-24", base: "EUR", quote: "GBP", rate: -1 },
    ]);
    expect(grouped.get("2026-12-24")?.get("USD")).toBe(1.07);
    expect(grouped.get("2026-12-24")?.has("GBP")).toBe(false);
  });
});
