// محرك تقييم التنبيهات على الخادم وإرسال Web Push.
// يقيم كل تنبيه مرة واحدة لكل تاريخ سعر، ويحفظ حدثا فريدا لمنع الإشعارات المكررة.
import { randomUUID } from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { getMarketSnapshot } from "../market";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, getDb, nowIso, queryRows } from "./db";
import { sendEmail } from "./mailer";

interface ActiveAlertRow extends RowDataPacket {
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

interface PushRow extends RowDataPacket {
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
  const subscriptions = await queryRows<PushRow>(
    "SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ? LIMIT 10",
    [userId],
  );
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
        await executeWrite("DELETE FROM push_subscriptions WHERE id = ?", [subscription.id]);
      }
    }
  }
  return delivered ? "delivered" : "delivery-failed";
}

/**
 * حفظ التوقعات المنشورة بصورة لا تستبدل عند إعادة التشغيل.
 * القيد الفريد يحفظ أول نسخة لكل أصل وأفق وتاريخ سعر، والإدخال الجماعي يقلل الرحلات.
 */
export async function storeForecastPublications(snapshot: Awaited<ReturnType<typeof getMarketSnapshot>>): Promise<number> {
  const rows = snapshot.forex.flatMap((asset) => asset.forecasts.map((forecast) => [
    randomUUID(), asset.asset.id, asset.asset.symbol, forecast.horizon, asset.latest.date,
    forecast.targetDate, asset.latest.value, forecast.p10, forecast.p50, forecast.p90,
    forecast.probabilityUp, forecast.direction, forecast.confidence, forecast.risk,
    forecast.model, asset.source, nowIso(),
  ]));
  if (!rows.length) return 0;
  const placeholders = rows.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
  const result = await executeWrite(`
    INSERT IGNORE INTO forecast_publications (
      id, asset_id, symbol, horizon, issued_for_rate_date, target_date, latest_value,
      p10, p50, p90, probability_up, direction, confidence, risk, model, source, created_at
    ) VALUES ${placeholders}
  `, rows.flat());
  return result.affectedRows;
}

/**
 * تقييم التوقعات التي وصل تاريخها المستهدف دون تعديل قيمها الأصلية.
 * تستخدم أحدث سعر متاح عند تاريخ الهدف أو قبله من تاريخ الأصل.
 */
export async function evaluateForecastOutcomes(snapshot: Awaited<ReturnType<typeof getMarketSnapshot>>): Promise<number> {
  const rows = await queryRows<RowDataPacket & Record<string, unknown>>(`
    SELECT * FROM forecast_publications
    WHERE evaluated_at IS NULL AND target_date <= ?
    ORDER BY target_date, id
    LIMIT 1000
  `, [snapshot.forex[0]?.latest.date ?? ""]);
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
    const result = await executeWrite(`
      UPDATE forecast_publications SET actual_value = ?, actual_date = ?, inside_range = ?,
        p50_error_percent = ?, direction_correct = ?, evaluated_at = ?
      WHERE id = ? AND evaluated_at IS NULL
    `, [
      actual.value, actual.date, actual.value >= p10 && actual.value <= p90 ? 1 : 0,
      Math.abs(actual.value / p50 - 1) * 100,
      directionCorrect === null ? null : directionCorrect ? 1 : 0,
      nowIso(), String(row.id),
    ]);
    evaluated += result.affectedRows;
  }
  return evaluated;
}

/**
 * تشغيل التقييم اليومي كاملا.
 * يعاد تشغيله بأمان؛ لا يرسل التنبيه نفسه مرتين لتاريخ السعر نفسه.
 */
let pipelineRunning = false;

/** معالجة تنبيه واحد وتسجيل حدثه قبل محاولة التسليم لمنع التكرار. */
async function processAlert(
  alert: ActiveAlertRow,
  prices: Map<string, Awaited<ReturnType<typeof getMarketSnapshot>>["forex"][number]>,
): Promise<{ evaluated: number; triggered: number; delivered: number }> {
  const asset = prices.get(alert.asset_id);
  if (!asset || alert.last_evaluated_rate_date === asset.latest.date) {
    return { evaluated: 0, triggered: 0, delivered: 0 };
  }
  const normalizedAlert = {
    ...alert,
    threshold: Number(alert.threshold),
    horizon: Number(alert.horizon),
    last_condition_met: alert.last_condition_met === null ? null : Number(alert.last_condition_met),
    notification_email_enabled: Number(alert.notification_email_enabled),
    notification_push_enabled: Number(alert.notification_push_enabled),
  };
  const value = asset.latest.value;
  const conditionMet = alertMatches(normalizedAlert, asset);
  const isTriggered = conditionMet && normalizedAlert.last_condition_met !== 1;
  await executeWrite(
    "UPDATE alerts SET last_evaluated_rate_date = ?, last_condition_met = ?, updated_at = ? WHERE id = ?",
    [asset.latest.date, conditionMet ? 1 : 0, nowIso(), alert.id],
  );
  if (!isTriggered) return { evaluated: 1, triggered: 0, delivered: 0 };

  const eventId = randomUUID();
  const inserted = await executeWrite(`
    INSERT IGNORE INTO alert_events (
      id, alert_id, user_id, asset_id, symbol, operator, threshold,
      observed_value, rate_date, delivery_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    eventId, alert.id, alert.user_id, alert.asset_id, alert.symbol, alert.operator,
    normalizedAlert.threshold, value, asset.latest.date, "pending", nowIso(),
  ]);
  if (!inserted.affectedRows) return { evaluated: 1, triggered: 0, delivered: 0 };

  const text = notificationText(normalizedAlert, value);
  let status = normalizedAlert.notification_push_enabled
    ? await sendPush(alert.user_id, text)
    : "push-disabled";
  if (normalizedAlert.notification_email_enabled) {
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
  await executeWrite("UPDATE alert_events SET delivery_status = ? WHERE id = ?", [status, eventId]);
  await executeWrite("UPDATE alerts SET last_triggered_at = ?, updated_at = ? WHERE id = ?", [nowIso(), nowIso(), alert.id]);
  return { evaluated: 1, triggered: 1, delivered: status.includes("delivered") ? 1 : 0 };
}

export async function evaluateAlerts() {
  if (pipelineRunning) throw new Error("pipeline-already-running");
  pipelineRunning = true;
  const pool = await getDb();
  const lockConnection = await pool.getConnection();
  const runId = randomUUID();
  let runStarted = false;
  let lockAcquired = false;
  try {
    // قفل MySQL الاستشاري يمنع تشغيلين متزامنين حتى مع أكثر من نسخة خادم.
    // TiDB (المتوافق مع MySQL وليس MySQL نفسه) لا يدعم GET_LOCK؛ عندها نتابع
    // دون قفل لأن القيود الفريدة على الأحداث والتوقعات تجعل إعادة التشغيل آمنة.
    try {
      const [lockRows] = await lockConnection.execute<RowDataPacket[]>(
        "SELECT GET_LOCK('oscovia-daily-pipeline', 0) AS acquired",
      );
      if (Number(lockRows[0]?.acquired ?? 0) !== 1) throw new Error("pipeline-already-running");
      lockAcquired = true;
    } catch (lockError) {
      if (lockError instanceof Error && lockError.message === "pipeline-already-running") throw lockError;
      console.warn("Oscovia pipeline: GET_LOCK unavailable (TiDB?), continuing without advisory lock", lockError);
    }

    await executeWrite(
      "INSERT INTO pipeline_runs (id, status, started_at) VALUES (?, 'running', ?)",
      [runId, nowIso()],
    );
    runStarted = true;
    const snapshot = await getMarketSnapshot();
    const publicationsStored = await storeForecastPublications(snapshot);
    const outcomesEvaluated = await evaluateForecastOutcomes(snapshot);
    const prices = new Map(snapshot.forex.map((asset) => [asset.asset.id, asset]));
    let evaluated = 0;
    let triggered = 0;
    let delivered = 0;
    let lastAlertId = "";

    // قراءة التنبيهات بدفعات مؤشرية تمنع تحميل آلاف الصفوف دفعة واحدة في الذاكرة.
    for (;;) {
      const alerts = await queryRows<ActiveAlertRow>(`
        SELECT alerts.*, users.locale, users.email,
          users.notification_email_enabled, users.notification_push_enabled FROM alerts
        JOIN users ON users.id = alerts.user_id
        WHERE alerts.active = 1 AND alerts.id > ?
        ORDER BY alerts.id
        LIMIT 500
      `, [lastAlertId]);
      if (!alerts.length) break;
      lastAlertId = alerts[alerts.length - 1].id;

      // تزامن محدود يوازن سرعة التسليم مع عدم إغراق MySQL أو مزودي الإشعارات.
      for (let index = 0; index < alerts.length; index += 10) {
        const results = await Promise.all(
          alerts.slice(index, index + 10).map((alert) => processAlert(alert, prices)),
        );
        for (const result of results) {
          evaluated += result.evaluated;
          triggered += result.triggered;
          delivered += result.delivered;
        }
      }
    }

    await executeWrite(`
      UPDATE pipeline_runs SET status = 'success', evaluated = ?, triggered = ?, delivered = ?,
        publications_stored = ?, outcomes_evaluated = ?, finished_at = ?
      WHERE id = ?
    `, [evaluated, triggered, delivered, publicationsStored, outcomesEvaluated, nowIso(), runId]);
    return { evaluated, triggered, delivered, publicationsStored, outcomesEvaluated, generatedAt: snapshot.generatedAt };
  } catch (error) {
    if (runStarted) {
      await executeWrite(
        "UPDATE pipeline_runs SET status = 'failed', message = ?, finished_at = ? WHERE id = ?",
        [error instanceof Error ? error.message.slice(0, 500) : "pipeline-failed", nowIso(), runId],
      ).catch(() => undefined);
    }
    throw error;
  } finally {
    // تحرير القفل فقط إذا حصلنا عليه فعلا؛ على TiDB لم يؤخذ قفل أصلا.
    if (lockAcquired) {
      await lockConnection.execute("SELECT RELEASE_LOCK('oscovia-daily-pipeline')").catch(() => undefined);
    }
    lockConnection.release();
    pipelineRunning = false;
  }
}
