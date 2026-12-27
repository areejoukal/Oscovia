// بيانات المستخدم المتزامنة: قائمة المتابعة والتنبيهات واشتراكات Push.
// كل عملية مقيدة بمعرف المستخدم الحالي حتى لا يصل مستخدم إلى بيانات غيره.
import { createHash, randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { executeWrite, nowIso, queryRows, withTransaction } from "./db";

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

interface AlertRow extends RowDataPacket {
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
export async function getWatchlist(userId: string): Promise<string[]> {
  const rows = await queryRows<RowDataPacket & { asset_id: string }>(
    "SELECT asset_id FROM watchlist_items WHERE user_id = ? ORDER BY created_at, asset_id",
    [userId],
  );
  return rows.map((row) => row.asset_id);
}

/** استبدال قائمة المتابعة كاملة داخل معاملة واحدة للمزامنة. */
export async function replaceWatchlist(userId: string, assetIds: string[]): Promise<string[]> {
  const unique = [...new Set(assetIds)].slice(0, 100);
  await withTransaction(async (connection) => {
    await executeWrite("DELETE FROM watchlist_items WHERE user_id = ?", [userId], connection);
    if (!unique.length) return;
    const timestamp = nowIso();
    const placeholders = unique.map(() => "(?, ?, ?)").join(", ");
    const values = unique.flatMap((assetId) => [userId, assetId, timestamp]);
    await executeWrite(
      `INSERT INTO watchlist_items (user_id, asset_id, created_at) VALUES ${placeholders}`,
      values,
      connection,
    );
  });
  return unique;
}

/** قراءة تنبيهات المستخدم من الأحدث إلى الأقدم. */
export async function getAlerts(userId: string): Promise<ServerAlert[]> {
  const rows = await queryRows<AlertRow>(
    "SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100",
    [userId],
  );
  return rows.map((row) => mapAlert({ ...row, threshold: Number(row.threshold), horizon: Number(row.horizon), active: Number(row.active) }));
}

interface AccountSyncRow extends RowDataPacket {
  kind: "watch" | "alert";
  asset_id: string | null;
  alert_json: AlertRow | string | null;
}

/**
 * قراءة المتابعة والتنبيهات باستعلام واحد.
 * هذا يقلل ضغط Connection Pool عند آلاف المستخدمين مقارنة بطلبين متوازيين لكل حساب.
 */
export async function getAccountSyncData(userId: string): Promise<{ watchlist: string[]; alerts: ServerAlert[] }> {
  const rows = await queryRows<AccountSyncRow>(`
    SELECT 'watch' AS kind, asset_id, NULL AS alert_json, created_at AS sort_at
    FROM watchlist_items WHERE user_id = ?
    UNION ALL
    SELECT 'alert' AS kind, NULL AS asset_id,
      JSON_OBJECT(
        'id', id, 'asset_id', asset_id, 'symbol', symbol, 'type', type,
        'operator', operator, 'threshold', threshold, 'horizon', horizon,
        'active', active, 'last_evaluated_rate_date', last_evaluated_rate_date,
        'last_triggered_at', last_triggered_at, 'created_at', created_at
      ) AS alert_json,
      created_at AS sort_at
    FROM alerts WHERE user_id = ?
    ORDER BY kind, sort_at DESC
    LIMIT 200
  `, [userId, userId]);
  const watchlist = rows.filter((row) => row.kind === "watch" && row.asset_id).map((row) => row.asset_id!);
  const alerts = rows
    .filter((row) => row.kind === "alert" && row.alert_json)
    .map((row) => {
      const alert = typeof row.alert_json === "string" ? JSON.parse(row.alert_json) as AlertRow : row.alert_json!;
      return mapAlert({ ...alert, threshold: Number(alert.threshold), horizon: Number(alert.horizon), active: Number(alert.active) });
    })
    .slice(0, 100);
  return { watchlist, alerts };
}

/** إنشاء تنبيه خادمي بحد أقصى مبدئي لكل مستخدم. */
export async function createAlert(
  userId: string,
  input: { assetId: string; symbol: string; type: AlertType; operator: string; threshold: number; horizon: number },
): Promise<ServerAlert> {
  const id = randomUUID();
  const createdAt = nowIso();
  await withTransaction(async (connection) => {
    // قفل صف المستخدم يجعل فحص الحد والإدخال ذريين عند طلبات متزامنة.
    await queryRows("SELECT id FROM users WHERE id = ? FOR UPDATE", [userId], connection);
    const [count] = await queryRows<RowDataPacket & { total: number }>(
      "SELECT COUNT(*) AS total FROM alerts WHERE user_id = ? AND active = 1",
      [userId],
      connection,
    );
    if (Number(count?.total ?? 0) >= 50) throw new Error("alert-limit-reached");
    await executeWrite(`
      INSERT INTO alerts (id, user_id, asset_id, symbol, type, operator, threshold, horizon, active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `, [id, userId, input.assetId, input.symbol, input.type, input.operator, input.threshold, input.horizon, createdAt, createdAt], connection);
  });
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
export async function deleteAlert(userId: string, alertId: string): Promise<boolean> {
  const result = await executeWrite("DELETE FROM alerts WHERE id = ? AND user_id = ?", [alertId, userId]);
  return result.affectedRows > 0;
}

/** بصمة endpoint للفهرسة الفريدة دون تجاوز حدود فهارس MySQL للنصوص الطويلة. */
function endpointHash(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}

/** حفظ اشتراك Push لهذا الجهاز دون نقله من مستخدم آخر ودون تجاوز عشرة أجهزة. */
export async function savePushSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent: string | null,
): Promise<void> {
  const hash = endpointHash(subscription.endpoint);
  await withTransaction(async (connection) => {
    await queryRows("SELECT id FROM users WHERE id = ? FOR UPDATE", [userId], connection);
    const [existing] = await queryRows<RowDataPacket & { user_id: string }>(
      "SELECT user_id FROM push_subscriptions WHERE endpoint_hash = ? LIMIT 1 FOR UPDATE",
      [hash],
      connection,
    );
    if (existing && existing.user_id !== userId) throw new Error("push-subscription-owned-by-another-user");
    if (!existing) {
      const [count] = await queryRows<RowDataPacket & { total: number }>(
        "SELECT COUNT(*) AS total FROM push_subscriptions WHERE user_id = ?",
        [userId],
        connection,
      );
      if (Number(count?.total ?? 0) >= 10) throw new Error("push-subscription-limit-reached");
    }
    const timestamp = nowIso();
    await executeWrite(`
      INSERT INTO push_subscriptions (id, user_id, endpoint, endpoint_hash, p256dh, auth, user_agent, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        endpoint = VALUES(endpoint),
        p256dh = VALUES(p256dh),
        auth = VALUES(auth),
        user_agent = VALUES(user_agent),
        updated_at = VALUES(updated_at)
    `, [
      randomUUID(), userId, subscription.endpoint, hash, subscription.keys.p256dh,
      subscription.keys.auth, userAgent?.slice(0, 512) ?? null, timestamp, timestamp,
    ], connection);
  });
}

/** حذف اشتراك Push عند إلغاء الإذن أو انتهاء الاشتراك. */
export async function deletePushSubscription(userId: string, endpoint: string): Promise<void> {
  await executeWrite(
    "DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint_hash = ?",
    [userId, endpointHash(endpoint)],
  );
}
