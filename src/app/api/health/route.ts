// فحص صحة خفيف للنشر والمراقبة دون كشف أسرار أو بيانات مستخدمين.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";

/** التحقق من قاعدة البيانات ووجود إعدادات الإنتاج الأساسية كقيم منطقية فقط. */
export async function GET() {
  try {
    getDb().prepare("SELECT 1").get();
    return NextResponse.json({
      ok: true,
      database: true,
      emailConfigured: Boolean((process.env.RESEND_API_KEY || process.env.SMTP_HOST) && process.env.EMAIL_FROM),
      pushConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT),
      cronConfigured: Boolean(process.env.CRON_SECRET),
      legalConfigured: Boolean(process.env.NEXT_PUBLIC_LEGAL_OPERATOR && process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL && process.env.NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE),
      time: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false, database: false }, { status: 503 });
  }
}
