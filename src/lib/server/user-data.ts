// بيانات المستخدم المتزامنة: قائمة المتابعة والتنبيهات واشتراكات Push.
// كل عملية مقيدة بمعرف المستخدم الحالي حتى لا يصل مستخدم إلى بيانات غيره.
import { randomUUID } from "node:crypto";
import { getDb, nowIso } from "./db";

export type AlertType = "price" | "range" | "direction" | "risk";

export interface ServerAlert {
  id: string;
  assetId: string;
  symbol: string;
  type: AlertType;
  operator: string;
  threshold: number;
  horizon: number;
  active: boolean;
  lastEvaluatedRateDate: string | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

interface AlertRow {
  id: string;
  asset_id: string;
  symbol: string;
  type: AlertType;
  operator: string;
  threshold: number;
  horizon: number;
  active: number;
  last_evaluated_rate_date: string | null;
  last_triggered_at: string | null;
  created_at: string;
}

/** تحويل صف التنبيه إلى شكل API واضح. */
function mapAlert(row: AlertRow): ServerAlert {
  return {
    id: row.id,
    assetId: row.asset_id,
    symbol: row.symbol,
    type: row.type,
    operator: row.operator,
    threshold: row.threshold,
    horizon: row.horizon,
    active: row.active === 1,
    lastEvaluatedRateDate: row.last_evaluated_rate_date,
    lastTriggeredAt: row.last_triggered_at,
    createdAt: row.created_at,
  };
}

/** قراءة معرفات الأصول في متابعة المستخدم. */
export function getWatchlist(userId: string): string[] {
  const rows = getDb().prepare("SELECT asset_id FROM watchlist_items WHERE user_id = ? ORDER BY created_at")
    .all(userId) as { asset_id: string }[];
  return rows.map((row) => row.asset_id);
}

/** استبدال قائمة المتابعة كاملة داخل معاملة واحدة للمزامنة. */
export function replaceWatchlist(userId: string, assetIds: string[]): string[] {
  const db = getDb();
  const unique = [...new Set(assetIds)].slice(0, 100);
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM watchlist_items WHERE user_id = ?").run(userId);
    const insert = db.prepare("INSERT INTO watchlist_items (user_id, asset_id, created_at) VALUES (?, ?, ?)");
    for (const assetId of unique) insert.run(userId, assetId, nowIso());
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return unique;
}

/** قراءة تنبيهات المستخدم من الأحدث إلى الأقدم. */
export function getAlerts(userId: string): ServerAlert[] {
  const rows = getDb().prepare("SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as unknown as AlertRow[];
  return rows.map(mapAlert);
}

/** إنشاء تنبيه خادمي بحد أقصى مبدئي لكل مستخدم. */
export function createAlert(
  userId: string,
  input: { assetId: string; symbol: string; type: AlertType; operator: string; threshold: number; horizon: number },
): ServerAlert {
  const db = getDb();
  const count = db.prepare("SELECT COUNT(*) AS total FROM alerts WHERE user_id = ? AND active = 1").get(userId) as { total: number };
  if (count.total >= 50) throw new Error("alert-limit-reached");
  const id = randomUUID();
  const createdAt = nowIso();
  db.prepare(`
    INSERT INTO alerts (id, user_id, asset_id, symbol, type, operator, threshold, horizon, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, userId, input.assetId, input.symbol, input.type, input.operator, input.threshold, input.horizon, createdAt, createdAt);
  return {
    id,
    assetId: input.assetId,
    symbol: input.symbol,
    type: input.type,
    operator: input.operator,
    threshold: input.threshold,
    horizon: input.horizon,
    active: true,
    lastEvaluatedRateDate: null,
    lastTriggeredAt: null,
    createdAt,
  };
}

/** حذف تنبيه يملكه المستخدم الحالي فقط. */
export function deleteAlert(userId: string, alertId: string): boolean {
  const result = getDb().prepare("DELETE FROM alerts WHERE id = ? AND user_id = ?").run(alertId, userId);
  return Number(result.changes) > 0;
}

/** حفظ أو تحديث اشتراك Push لهذا الجهاز. */
export function savePushSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent: string | null,
): void {
  const timestamp = nowIso();
  getDb().prepare(`
    INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_agent = excluded.user_agent,
      updated_at = excluded.updated_at
  `).run(
    randomUUID(), userId, subscription.endpoint, subscription.keys.p256dh,
    subscription.keys.auth, userAgent, timestamp, timestamp,
  );
}

/** حذف اشتراك Push عند إلغاء الإذن أو انتهاء الاشتراك. */
export function deletePushSubscription(userId: string, endpoint: string): void {
  getDb().prepare("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?").run(userId, endpoint);
}
