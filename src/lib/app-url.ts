// تحديد رابط Oscovia العام من إعداد صريح أو من نطاق إنتاج Vercel.
// يمنع هذا الاعتماد على Host الطلب داخل روابط تأكيد البريد واستعادة كلمة المرور.

type Environment = Record<string, string | undefined>;

/** إعادة الأصل العام المضبوط، أو نطاق Vercel الإنتاجي عند عدم ضبط رابط مخصص. */
export function configuredAppUrl(env: Environment = process.env): string | null {
  const configured = env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      return null;
    }
  }

  const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL?.trim().toLowerCase();
  if (vercelHost && /^[a-z0-9.-]+$/.test(vercelHost) && vercelHost.includes(".")) {
    return `https://${vercelHost}`;
  }
  return null;
}
