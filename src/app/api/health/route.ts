// فحص صحة خفيف للنشر والمراقبة دون كشف أسرار أو بيانات مستخدمين.
import { NextResponse } from "next/server";
import { checkDatabase } from "@/lib/server/db";
import { configuredAppUrl } from "@/lib/app-url";

/** إعدادات النشر كقيم منطقية فقط حتى يمكن تشخيص النشر دون كشف أي سر. */
function deploymentConfig() {
  return {
    appUrlConfigured: Boolean(configuredAppUrl()),
    databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
    mysqlDatabaseConfigured: Boolean(process.env.MYSQL_DATABASE),
    mysqlSslConfigured: process.env.MYSQL_SSL === "true",
    emailConfigured: Boolean((process.env.RESEND_API_KEY || process.env.SMTP_HOST) && process.env.EMAIL_FROM),
    pushConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT),
    cronConfigured: Boolean(process.env.CRON_SECRET),
    legalConfigured: Boolean(process.env.NEXT_PUBLIC_LEGAL_OPERATOR && process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL && process.env.NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE),
  };
}

/** التحقق من MySQL ووجود إعدادات الإنتاج الأساسية كقيم منطقية فقط. */
export async function GET() {
  try {
    await checkDatabase();
    return NextResponse.json({
      ok: true,
      database: true,
      ...deploymentConfig(),
      time: new Date().toISOString(),
    });
  } catch (error) {
    const rawCode = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    const databaseError = /^[A-Z0-9_]{2,64}$/.test(rawCode) ? rawCode : "DATABASE_UNAVAILABLE";
    return NextResponse.json({
      ok: false,
      database: false,
      databaseError,
      ...deploymentConfig(),
    }, { status: 503 });
  }
}
