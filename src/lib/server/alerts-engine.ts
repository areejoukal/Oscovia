// محرك تقييم التنبيهات على الخادم وإرسال Web Push.
// يقيم كل تنبيه مرة واحدة لكل تاريخ سعر، ويحفظ حدثا فريدا لمنع الإشعارات المكررة.
import { randomUUID } from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { getMarketSnapshot } from "../market";
import { getDb, nowIso } from "./db";
import { sendEmail } from "./mailer";

interface ActiveAlertRow {
  id: string;
  user_id: string;
  asset_id: string;
  symbol: string;
  type: "price" | "range" | "direction" | "risk";
  operator: string;
  threshold: number;
  horizon: number;
  last_evaluated_rate_date: string | null;
  last_condition_met: number | null;
  locale: string;
  email: string;
  notification_email_enabled: number;
  notification_push_enabled: number;
}

interface PushRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** نص إشعار قصير بلغة المستخدم دون وعود مالية. */
function notificationText(alert: ActiveAlertRow, value: number) {
  const condition = alert.type === "price"
    ? `${alert.operator} ${alert.threshold}`
    : `${alert.type}: ${alert.operator} (${alert.horizon}d)`;
  if (alert.locale === "en") return {
    title: `Oscovia alert: ${alert.symbol}`,
    body: `${alert.symbol} matched ${condition}. Latest daily reference rate: ${value}.`,
  };
  if (alert.locale === "fr") return {
    title: `Alerte Oscovia : ${alert.symbol}`,
    body: `${alert.symbol} correspond à ${condition}. Dernier taux quotidien : ${value}.`,
  };
  return {
    title: `تنبيه Oscovia: ${alert.symbol}`,
    body: `تحقق شرط ${condition} لزوج ${alert.symbol}. آخر سعر مرجعي يومي: ${value}.`,
  };
}

/** تقييم شرط التنبيه بحسب نوعه وأفق التوقع المختار. */
function alertMatches(alert: ActiveAlertRow, asset: Awaited<ReturnType<typeof getMarketSnapshot>>["forex"][number]): boolean {
  const value = asset.latest.value;
  const forecast = asset.forecasts.find((item) => item.horizon === alert.horizon) ?? asset.forecasts[1];
  if (alert.type === "price") return alert.operator === "above" ? value > alert.threshold : value < alert.threshold;
  if (alert.type === "range") {
    const inside = value >= forecast.p10 && value <= forecast.p90;
    return alert.operator === "enter" ? inside : !inside;
  }
  if (alert.type === "direction") return forecast.direction === alert.operator;
  const riskRank = { low: 1, medium: 2, high: 3 } as const;
  return riskRank[forecast.risk] >= (alert.operator === "high" ? 3 : 2);
}

/**
 * إرسال إشعار لكل أجهزة المستخدم.
 * يعيد حالة التسليم، ويحذف الاشتراكات المنتهية التي ترد بـ 404 أو 410.
 */
async function sendPush(userId: string, payload: { title: string; body: string }): Promise<string> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return "push-not-configured";
  setVapidDetails(subject, publicKey, privateKey);
  const subscriptions = getDb().prepare("SELECT * FROM push_subscriptions WHERE user_id = ?")
    .all(userId) as unknown as PushRow[];
  if (!subscriptions.length) return "no-subscription";
  let delivered = 0;
  for (const subscription of subscriptions) {
    try {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify({ ...payload, url: "/" }),
      );
      delivered += 1;
    } catch (error) {
      const statusCode = typeof error === "object" && error && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : 0;
      if (statusCode === 404 || statusCode === 410) {
        getDb().prepare("DELETE FROM push_subscriptions WHERE id = ?").run(subscription.id);
      }
    }
  }
  return delivered ? "delivered" : "delivery-failed";
}

/**
 * حفظ التوقعات المنشورة بصورة لا تستبدل عند إعادة التشغيل.
 * القيد الفريد يحفظ أول نسخة لكل أصل وأفق وتاريخ سعر.
 */
export function storeForecastPublications(snapshot: Awaited<ReturnType<typeof getMarketSnapshot>>): number {
  const db = getDb();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO forecast_publications (
      id, asset_id, symbol, horizon, issued_for_rate_date, target_date, latest_value,
      p10, p50, p90, probability_up, direction, confidence, risk, model, source, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  let inserted = 0;
  for (const asset of snapshot.forex) {
    for (const forecast of asset.forecasts) {
      const result = insert.run(
        randomUUID(), asset.asset.id, asset.asset.symbol, forecast.horizon, asset.latest.date,
        forecast.targetDate, asset.latest.value, forecast.p10, forecast.p50, forecast.p90,
        forecast.probabilityUp, forecast.direction, forecast.confidence, forecast.risk,
        forecast.model, asset.source, nowIso(),
      );
      inserted += Number(result.changes);
    }
  }
  return inserted;
}

/**
 * تقييم التوقعات التي وصل تاريخها المستهدف دون تعديل قيمها الأصلية.
 * تستخدم أحدث سعر متاح عند تاريخ الهدف أو قبله من تاريخ الأصل.
 */
export function evaluateForecastOutcomes(snapshot: Awaited<ReturnType<typeof getMarketSnapshot>>): number {
  const db = getDb();
  const rows = db.prepare(`
    SELECT * FROM forecast_publications
    WHERE evaluated_at IS NULL AND target_date <= ?
  `).all(snapshot.forex[0]?.latest.date ?? "") as Record<string, unknown>[];
  let evaluated = 0;
  for (const row of rows) {
    const asset = snapshot.forex.find((item) => item.asset.id === row.asset_id);
    if (!asset) continue;
    const actual = [...asset.history].reverse().find((point) => point.date <= String(row.target_date));
    if (!actual || actual.date < String(row.issued_for_rate_date)) continue;
    const p10 = Number(row.p10); const p50 = Number(row.p50); const p90 = Number(row.p90);
    const latest = Number(row.latest_value);
    const direction = String(row.direction);
    const directionCorrect = direction === "neutral" ? null
      : direction === "up" ? actual.value > latest : actual.value < latest;
    db.prepare(`
      UPDATE forecast_publications SET actual_value = ?, actual_date = ?, inside_range = ?,
        p50_error_percent = ?, direction_correct = ?, evaluated_at = ?
      WHERE id = ? AND evaluated_at IS NULL
    `).run(
      actual.value, actual.date, actual.value >= p10 && actual.value <= p90 ? 1 : 0,
      Math.abs(actual.value / p50 - 1) * 100,
      directionCorrect === null ? null : directionCorrect ? 1 : 0,
      nowIso(), String(row.id),
    );
    evaluated += 1;
  }
  return evaluated;
}

/**
 * تشغيل التقييم اليومي كاملا.
 * يعاد تشغيله بأمان؛ لا يرسل التنبيه نفسه مرتين لتاريخ السعر نفسه.
 */
export async function evaluateAlerts() {
  const runId = randomUUID();
  const startedAt = nowIso();
  getDb().prepare("INSERT INTO pipeline_runs (id, status, started_at) VALUES (?, 'running', ?)")
    .run(runId, startedAt);
  let snapshot;
  try {
    snapshot = await getMarketSnapshot();
  } catch (error) {
    getDb().prepare("UPDATE pipeline_runs SET status = 'failed', message = ?, finished_at = ? WHERE id = ?")
      .run(error instanceof Error ? error.message : "market-data-failed", nowIso(), runId);
    throw error;
  }
  const publicationsStored = storeForecastPublications(snapshot);
  const outcomesEvaluated = evaluateForecastOutcomes(snapshot);
  const prices = new Map(snapshot.forex.map((asset) => [asset.asset.id, asset]));
  const alerts = getDb().prepare(`
    SELECT alerts.*, users.locale, users.email,
      users.notification_email_enabled, users.notification_push_enabled FROM alerts
    JOIN users ON users.id = alerts.user_id
    WHERE alerts.active = 1
  `).all() as unknown as ActiveAlertRow[];
  let evaluated = 0;
  let triggered = 0;
  let delivered = 0;

  for (const alert of alerts) {
    const asset = prices.get(alert.asset_id);
    if (!asset || alert.last_evaluated_rate_date === asset.latest.date) continue;
    evaluated += 1;
    const value = asset.latest.value;
    const conditionMet = alertMatches(alert, asset);
    // التنبيه عند الانتقال إلى تحقق الشرط، لا كل يوم ما دام الشرط مستمرا.
    const isTriggered = conditionMet && alert.last_condition_met !== 1;
    getDb().prepare("UPDATE alerts SET last_evaluated_rate_date = ?, last_condition_met = ?, updated_at = ? WHERE id = ?")
      .run(asset.latest.date, conditionMet ? 1 : 0, nowIso(), alert.id);
    if (!isTriggered) continue;

    const eventId = randomUUID();
    const inserted = getDb().prepare(`
      INSERT OR IGNORE INTO alert_events (
        id, alert_id, user_id, asset_id, symbol, operator, threshold,
        observed_value, rate_date, delivery_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId, alert.id, alert.user_id, alert.asset_id, alert.symbol, alert.operator,
      alert.threshold, value, asset.latest.date, "pending", nowIso(),
    );
    if (!Number(inserted.changes)) continue;
    triggered += 1;
    const text = notificationText(alert, value);
    let status = alert.notification_push_enabled
      ? await sendPush(alert.user_id, text)
      : "push-disabled";
    if (alert.notification_email_enabled) {
      try {
        await sendEmail({
          to: alert.email,
          subject: text.title,
          text: text.body,
          html: `<p>${text.body}</p><p>Oscovia</p>`,
        });
        status = status === "delivered" ? "delivered" : "email-delivered";
      } catch {
        if (status !== "delivered") status = "delivery-failed";
      }
    }
    if (status.includes("delivered")) delivered += 1;
    getDb().prepare("UPDATE alert_events SET delivery_status = ? WHERE id = ?").run(status, eventId);
    getDb().prepare("UPDATE alerts SET last_triggered_at = ?, updated_at = ? WHERE id = ?")
      .run(nowIso(), nowIso(), alert.id);
  }

  getDb().prepare(`
    UPDATE pipeline_runs SET status = 'success', evaluated = ?, triggered = ?, delivered = ?,
      publications_stored = ?, outcomes_evaluated = ?, finished_at = ?
    WHERE id = ?
  `).run(evaluated, triggered, delivered, publicationsStored, outcomesEvaluated, nowIso(), runId);
  return { evaluated, triggered, delivered, publicationsStored, outcomesEvaluated, generatedAt: snapshot.generatedAt };
}
