// محرك التوقع الإحصائي الأول في Oscovia.
// يقارن نماذج بسيطة بخط أساس الثبات، ويعاير نطاق 80% من أخطاء الماضي.
// لا يستخدم المحرك أخبارا أو بيانات مستقبلية، ولا يقدم توصيات شراء أو بيع.
import type { Direction, Forecast, Horizon, Level, PricePoint } from "../types";

const HORIZONS: Horizon[] = [1, 5, 21];
const MIN_HISTORY = 420;
const CALIBRATION_ORIGINS = 260;
const REFIT_EVERY = 21;

type ModelName = "no-change" | "damped-drift" | "ar1" | "ridge";

interface CandidateResult {
  name: ModelName;
  finalPrediction: number;
  residuals: number[];
  normalizedResiduals: number[];
  intervalScore: number;
  medianAbsoluteError: number;
  coverage80: number;
  meanWidthPercent: number;
}

/** متوسط حسابي آمن يعيد صفرا عند غياب القيم. */
function mean(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

/** انحراف معياري للعينة المستخدمة في توحيد المدخلات والتقلب. */
function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}

/** النسبة المئوية التجريبية مع استيفاء خطي بين أقرب قيمتين. */
export function quantile(values: number[], probability: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = Math.min(1, Math.max(0, probability)) * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/** العوائد اللوغاريتمية اليومية، لأنها قابلة للجمع عبر أفق التوقع. */
function logReturns(prices: number[]): number[] {
  return prices.slice(1).map((price, index) => Math.log(price / prices[index]));
}

/** متوسط أسي حتى مؤشر محدد دون النظر إلى ما بعده. */
function emaAt(prices: number[], endIndex: number, period: number): number {
  const alpha = 2 / (period + 1);
  let value = prices[Math.max(0, endIndex - period * 3)];
  for (let index = Math.max(0, endIndex - period * 3) + 1; index <= endIndex; index += 1) {
    value = alpha * prices[index] + (1 - alpha) * value;
  }
  return value;
}

/**
 * تقلب EWMA اليومي حتى نقطة الأصل.
 * معامل 0.94 يعطي وزنا أكبر للحركة الحديثة دون تجاهل الماضي القريب.
 */
function ewmaVolatility(returns: number[], endReturnIndex: number): number {
  let variance = mean(returns.slice(Math.max(0, endReturnIndex - 62), endReturnIndex + 1).map((value) => value ** 2));
  for (let index = Math.max(0, endReturnIndex - 250); index <= endReturnIndex; index += 1) {
    variance = 0.94 * variance + 0.06 * returns[index] ** 2;
  }
  return Math.max(Math.sqrt(variance), 0.0001);
}

/**
 * خصائص السعر عند نقطة أصل واحدة.
 * كل خاصية تحسب من الأسعار المتاحة حتى تلك النقطة فقط لمنع تسرب المستقبل.
 */
function featuresAt(prices: number[], returns: number[], index: number): number[] {
  const price = prices[index];
  const returnWindow = (days: number) => Math.log(price / prices[index - days]);
  const volatility21 = standardDeviation(returns.slice(index - 21, index));
  const volatility63 = standardDeviation(returns.slice(index - 63, index));
  const ema10 = emaAt(prices, index, 10);
  const ema30 = emaAt(prices, index, 30);
  const mean50 = mean(prices.slice(index - 49, index + 1));
  return [
    returnWindow(5),
    returnWindow(21),
    returnWindow(63),
    Math.log(ema10 / ema30),
    Math.log(price / mean50),
    volatility21,
    volatility63,
    returns[index - 1] ?? 0,
  ];
}

/** حل نظام خطي صغير بطريقة غاوس مع محور جزئي لثبات عددي أفضل. */
function solveLinearSystem(matrix: number[][], vector: number[]): number[] {
  const size = vector.length;
  const augmented = matrix.map((row, index) => [...row, vector[index]]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column] || 1;
    for (let row = column + 1; row < size; row += 1) {
      const factor = augmented[row][column] / divisor;
      for (let item = column; item <= size; item += 1) {
        augmented[row][item] -= factor * augmented[column][item];
      }
    }
  }
  const solution = Array(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let sum = augmented[row][size];
    for (let column = row + 1; column < size; column += 1) sum -= augmented[row][column] * solution[column];
    solution[row] = sum / (augmented[row][row] || 1);
  }
  return solution;
}

interface RidgeModel {
  means: number[];
  scales: number[];
  coefficients: number[];
  intercept: number;
}

/**
 * تدريب انحدار Ridge مباشر لأفق واحد.
 * العقوبة تخفف المعاملات المتطرفة لأن إشارات الأسواق اليومية ضعيفة ومتقلبة.
 */
function trainRidge(samples: { features: number[]; target: number }[]): RidgeModel {
  const dimensions = samples[0]?.features.length ?? 0;
  const means = Array.from({ length: dimensions }, (_, column) => mean(samples.map((sample) => sample.features[column])));
  const scales = Array.from({ length: dimensions }, (_, column) =>
    Math.max(standardDeviation(samples.map((sample) => sample.features[column])), 0.000001),
  );
  const intercept = mean(samples.map((sample) => sample.target));
  const matrix = Array.from({ length: dimensions }, () => Array(dimensions).fill(0));
  const vector = Array(dimensions).fill(0);
  const lambda = Math.max(20, samples.length * 0.08);

  for (const sample of samples) {
    const standardized = sample.features.map((value, column) => (value - means[column]) / scales[column]);
    const centeredTarget = sample.target - intercept;
    for (let row = 0; row < dimensions; row += 1) {
      vector[row] += standardized[row] * centeredTarget;
      for (let column = 0; column < dimensions; column += 1) {
        matrix[row][column] += standardized[row] * standardized[column];
      }
    }
  }
  for (let index = 0; index < dimensions; index += 1) matrix[index][index] += lambda;
  return { means, scales, coefficients: solveLinearSystem(matrix, vector), intercept };
}

/** تطبيق نموذج Ridge المدرب على خصائص نقطة جديدة. */
function predictRidge(model: RidgeModel, features: number[]): number {
  return model.intercept + features.reduce(
    (sum, value, column) => sum + ((value - model.means[column]) / model.scales[column]) * model.coefficients[column],
    0,
  );
}

/** تقدير معامل AR(1) مع تقييده حتى لا ينتج توقعا متفجرا. */
function ar1Coefficient(returns: number[], endIndex: number): number {
  const pairs = returns.slice(Math.max(1, endIndex - 500), endIndex + 1);
  const previous = pairs.slice(0, -1);
  const current = pairs.slice(1);
  const denominator = previous.reduce((sum, value) => sum + value ** 2, 0);
  if (!denominator) return 0;
  const coefficient = previous.reduce((sum, value, index) => sum + value * current[index], 0) / denominator;
  return Math.max(-0.35, Math.min(0.35, coefficient));
}

/**
 * توقع العائد التراكمي عند نقطة أصل محددة.
 * التدريب يستخدم فقط العينات التي اكتملت نتيجتها قبل نقطة الأصل.
 */
function predictAt(
  model: ModelName,
  prices: number[],
  returns: number[],
  origin: number,
  horizon: Horizon,
  ridgeCache: Map<number, RidgeModel>,
): number {
  if (model === "no-change") return 0;
  if (model === "damped-drift") {
    const drift = mean(returns.slice(origin - 63, origin));
    return Math.max(-0.08, Math.min(0.08, drift * horizon * 0.25));
  }
  if (model === "ar1") {
    const coefficient = ar1Coefficient(returns, origin - 1);
    let expected = returns[origin - 1] ?? 0;
    let total = 0;
    for (let step = 0; step < horizon; step += 1) {
      expected *= coefficient;
      total += expected;
    }
    return total;
  }

  const cacheKey = Math.floor(origin / REFIT_EVERY) * REFIT_EVERY;
  let ridge = ridgeCache.get(cacheKey);
  if (!ridge) {
    const samples: { features: number[]; target: number }[] = [];
    const firstTrainingOrigin = 90;
    const lastTrainingOrigin = cacheKey - horizon;
    for (let index = firstTrainingOrigin; index <= lastTrainingOrigin; index += 1) {
      samples.push({
        features: featuresAt(prices, returns, index),
        target: Math.log(prices[index + horizon] / prices[index]),
      });
    }
    ridge = trainRidge(samples);
    ridgeCache.set(cacheKey, ridge);
  }
  return predictRidge(ridge, featuresAt(prices, returns, origin));
}

/**
 * تقييم نموذج مرشح باختبار Walk-forward.
 * كل توقع تاريخي يصدر من نقطة أصل، ثم يقارن بالنتيجة التي حدثت بعدها.
 */
function evaluateCandidate(
  model: ModelName,
  prices: number[],
  returns: number[],
  horizon: Horizon,
): CandidateResult {
  const lastOrigin = prices.length - 1 - horizon;
  const firstOrigin = Math.max(120, lastOrigin - CALIBRATION_ORIGINS + 1);
  const ridgeCache = new Map<number, RidgeModel>();
  const residuals: number[] = [];
  const normalizedResiduals: number[] = [];
  const absoluteErrors: number[] = [];

  for (let origin = firstOrigin; origin <= lastOrigin; origin += 1) {
    const prediction = predictAt(model, prices, returns, origin, horizon, ridgeCache);
    const actual = Math.log(prices[origin + horizon] / prices[origin]);
    const residual = actual - prediction;
    const sigma = ewmaVolatility(returns, origin - 1) * Math.sqrt(horizon);
    residuals.push(residual);
    normalizedResiduals.push(residual / sigma);
    absoluteErrors.push(Math.abs(residual));
  }

  // تقاس التغطية تسلسليا: حدود كل توقع تاريخي تأتي من أخطاء سابقة له فقط.
  // هذا يمنع تضخيم الأداء الذي يحدث عند معايرة النطاق وتقييمه على العينة نفسها.
  let covered = 0;
  let evaluated = 0;
  let intervalScoreTotal = 0;
  let widthTotal = 0;
  // لا تستخدم بواقي توقعات لم يصل تاريخ نتيجتها بعد عند أصل التوقع الحالي.
  for (let index = 100 + horizon - 1; index < residuals.length; index += 1) {
    const origin = firstOrigin + index;
    const completedPriorCount = Math.max(0, index - horizon + 1);
    const priorNormalized = normalizedResiduals.slice(0, completedPriorCount);
    const sigma = ewmaVolatility(returns, origin - 1) * Math.sqrt(horizon);
    const lower = quantile(priorNormalized, 0.1) * sigma;
    const upper = quantile(priorNormalized, 0.9) * sigma;
    const residual = residuals[index];
    evaluated += 1;
    if (residual >= lower && residual <= upper) covered += 1;
    const missDistance = residual < lower ? lower - residual : residual > upper ? residual - upper : 0;
    intervalScoreTotal += upper - lower + 10 * missDistance;
    widthTotal += upper - lower;
  }

  const finalOrigin = prices.length - 1;
  return {
    name: model,
    finalPrediction: predictAt(model, prices, returns, finalOrigin, horizon, ridgeCache),
    residuals,
    normalizedResiduals,
    intervalScore: intervalScoreTotal / Math.max(evaluated, 1),
    medianAbsoluteError: quantile(absoluteErrors, 0.5),
    coverage80: covered / Math.max(evaluated, 1),
    meanWidthPercent: (widthTotal / Math.max(evaluated, 1)) * 100,
  };
}

/** تحويل احتمال الصعود والعائد الوسيط إلى اتجاه وصفي محافظ. */
function directionFor(probabilityUp: number, expectedReturn: number, noise: number): Direction {
  if (probabilityUp >= 0.58 && expectedReturn > noise) return "up";
  if (probabilityUp <= 0.42 && expectedReturn < -noise) return "down";
  return "neutral";
}

/** تقدير جودة النموذج من المعايرة واتفاق النماذج، لا من وعد بالدقة. */
function confidenceFor(candidate: CandidateResult, candidates: CandidateResult[]): Level {
  const signs = candidates.map((item) => Math.sign(item.finalPrediction));
  const agreement = Math.max(signs.filter((sign) => sign >= 0).length, signs.filter((sign) => sign <= 0).length) / signs.length;
  const coverageQuality = 1 - Math.min(1, Math.abs(candidate.coverage80 - 0.8) / 0.2);
  const score = coverageQuality * 0.55 + agreement * 0.3 + Math.min(1, candidate.residuals.length / 250) * 0.15;
  if (score >= 0.78) return "high";
  if (score >= 0.58) return "medium";
  return "low";
}

/** المخاطرة تصف اتساع الحركة المحتملة مقارنة بتاريخ الأصل. */
function riskFor(widthPercent: number, horizon: Horizon): Level {
  const dailyEquivalent = widthPercent / Math.sqrt(horizon);
  if (dailyEquivalent >= 1.15) return "high";
  if (dailyEquivalent >= 0.55) return "medium";
  return "low";
}

/** أسباب مولدة من القيم الفعلية فقط، دون ادعاء أسباب اقتصادية غير مدخلة. */
function reasonsFor(prices: number[], returns: number[]): string[] {
  const index = prices.length - 1;
  const momentum5 = Math.log(prices[index] / prices[index - 5]);
  const emaGap = Math.log(emaAt(prices, index, 10) / emaAt(prices, index, 30));
  const volatility = ewmaVolatility(returns, index - 1);
  const historicalVolatility = standardDeviation(returns.slice(index - 252, index));
  return [
    momentum5 >= 0 ? "momentum5-positive" : "momentum5-negative",
    emaGap >= 0 ? "ema-positive" : "ema-negative",
    volatility >= historicalVolatility ? "volatility-high" : "volatility-low",
  ];
}

/** إضافة أيام تداول تقريبية مع تخطي السبت والأحد لعرض التاريخ المستهدف. */
function targetDate(lastDate: string, horizon: Horizon): string {
  const date = new Date(`${lastDate}T00:00:00Z`);
  let added = 0;
  while (added < horizon) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) added += 1;
  }
  return date.toISOString().slice(0, 10);
}

/**
 * بناء توقعات الآفاق الثلاثة لأصل واحد.
 * يختار النموذج الأقل Interval Score، مع تفضيل الأبسط عند تقارب النتائج.
 */
export function forecastAsset(history: PricePoint[]): Forecast[] {
  if (history.length < MIN_HISTORY) {
    throw new Error(`Insufficient history: ${history.length}`);
  }
  const prices = history.map((point) => point.value);
  const returns = logReturns(prices);
  const latest = history[history.length - 1];
  const reasons = reasonsFor(prices, returns);

  return HORIZONS.map((horizon) => {
    const candidates = (["no-change", "damped-drift", "ar1", "ridge"] as ModelName[]).map((model) =>
      evaluateCandidate(model, prices, returns, horizon),
    );
    const baseline = candidates[0];
    const sorted = [...candidates].sort((a, b) => a.intervalScore - b.intervalScore);
    // لا نختار نموذجا معقدا إذا كان تحسنه أقل من 1% عن خط الأساس.
    const selected = sorted[0].intervalScore < baseline.intervalScore * 0.99 ? sorted[0] : baseline;
    const sigma = ewmaVolatility(returns, returns.length - 1) * Math.sqrt(horizon);
    const lowerResidual = quantile(selected.normalizedResiduals, 0.1) * sigma;
    const medianResidual = quantile(selected.normalizedResiduals, 0.5) * sigma;
    const upperResidual = quantile(selected.normalizedResiduals, 0.9) * sigma;
    const p10 = latest.value * Math.exp(selected.finalPrediction + lowerResidual);
    const p50 = latest.value * Math.exp(selected.finalPrediction + medianResidual);
    const p90 = latest.value * Math.exp(selected.finalPrediction + upperResidual);
    const expectedReturn = Math.log(p50 / latest.value);
    const empiricalProbabilityUp = selected.normalizedResiduals.filter(
      (residual) => selected.finalPrediction + residual * sigma > 0,
    ).length / selected.normalizedResiduals.length;
    // لا تعرض احتمالات مطلقة؛ العينة التاريخية لا تبرر 0% أو 100% في الأسواق.
    const probabilityUp = Math.max(0.03, Math.min(0.97, empiricalProbabilityUp));
    const widthPercent = ((p90 - p10) / latest.value) * 100;

    return {
      horizon,
      targetDate: targetDate(latest.date, horizon),
      p10,
      p50,
      p90,
      expectedReturn,
      probabilityUp,
      direction: directionFor(probabilityUp, expectedReturn, sigma * 0.08),
      confidence: confidenceFor(selected, candidates),
      risk: riskFor(widthPercent, horizon),
      model: selected.name,
      reasons,
      invalidation: "close-outside-range",
      calibration: {
        sampleSize: selected.residuals.length,
        coverage80: selected.coverage80,
        meanWidthPercent: selected.meanWidthPercent,
        medianAbsoluteErrorPercent: selected.medianAbsoluteError * 100,
        baselineMedianAbsoluteErrorPercent: baseline.medianAbsoluteError * 100,
      },
    };
  });
}
