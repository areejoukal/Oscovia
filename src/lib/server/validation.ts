// تحقق فعلي من أجسام JSON الواردة إلى واجهات Oscovia.
// أنواع TypeScript وحدها لا تحمي الخادم؛ كل حقل يفحص وقت التشغيل وبحد حجم واضح.

export type JsonRecord = Record<string, unknown>;

/** قراءة JSON صغير فقط وإرجاع كائن، أو null عند أي شكل غير صالح. */
export async function parseJsonBody(request: Request, maxBytes = 16_384): Promise<JsonRecord | null> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) return null;
  const text = await request.text().catch(() => "");
  if (!text || new TextEncoder().encode(text).byteLength > maxBytes) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as JsonRecord
      : null;
  } catch {
    return null;
  }
}

/** إرجاع نص محدود الطول أو قيمة فارغة عند اختلاف النوع. */
export function stringField(body: JsonRecord | null, key: string, maxLength = 512): string {
  const value = body?.[key];
  return typeof value === "string" && value.length <= maxLength ? value : "";
}

/** إرجاع رقم منته أو NaN عند اختلاف النوع، دون تحويل نصوص أو كائنات ضمنيا. */
export function numberField(body: JsonRecord | null, key: string): number {
  const value = body?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : Number.NaN;
}
