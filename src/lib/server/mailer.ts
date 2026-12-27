// طبقة إرسال بريد Oscovia القابلة للتبديل.
// تدعم Resend أو SMTP في الإنتاج، وصندوق صادر محليا للتطوير فقط عند غياب المزود.
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import { configuredAppUrl } from "@/lib/app-url";

interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** رابط الموقع العام المستخدم داخل رسائل التأكيد والاستعادة. */
export function appBaseUrl(request: Request): string {
  const configured = configuredAppUrl();
  if (configured) {
    const url = new URL(configured);
    // استثناء صريح وضيق للتشغيل المحلي عبر Docker: HTTP مسموح فقط على localhost
    // وعند تفعيل OSCOVIA_ALLOW_HTTP_APP_URL؛ أي نطاق عام ما زال يتطلب HTTPS.
    const localHttpAllowed = process.env.OSCOVIA_ALLOW_HTTP_APP_URL === "true"
      && url.protocol === "http:"
      && ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !localHttpAllowed) {
      throw new Error("NEXT_PUBLIC_APP_URL must use HTTPS in production");
    }
    return url.origin;
  }
  // روابط الحسابات لا تبنى من Host الطلب في الإنتاج حتى لا تسمم بترويسة مزورة.
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_APP_URL is required in production");
  }
  return new URL(request.url).origin;
}

/** إرسال عبر Resend عند إعداد مفتاحه وعنوان المرسل. */
async function sendWithResend(message: EmailMessage): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
  });
  if (!response.ok) throw new Error(`Resend failed with ${response.status}`);
  return true;
}

/** إرسال عبر SMTP عند إعداد الخادم وبيانات الدخول في بيئة الخادم. */
async function sendWithSmtp(message: EmailMessage): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const from = process.env.EMAIL_FROM;
  if (!host || !from) return false;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: process.env.SMTP_USER && process.env.SMTP_PASSWORD
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  await transporter.sendMail({ from, to: message.to, subject: message.subject, text: message.text, html: message.html });
  return true;
}

/**
 * حفظ الرسالة في صندوق تطوير محلي عند عدم إعداد مزود.
 * لا يستخدم هذا المسار في الإنتاج حتى لا تضيع روابط الحسابات أو تتسرب في ملفات الخادم.
 */
function saveDevelopmentOutbox(message: EmailMessage): boolean {
  if (process.env.NODE_ENV === "production" && process.env.EMAIL_ALLOW_FILE_OUTBOX !== "true") return false;
  const outboxPath = process.env.EMAIL_OUTBOX_PATH ?? path.join(process.cwd(), "data", "email-outbox.jsonl");
  mkdirSync(path.dirname(outboxPath), { recursive: true });
  appendFileSync(outboxPath, `${JSON.stringify({ ...message, createdAt: new Date().toISOString() })}\n`, "utf8");
  return true;
}

/** إرسال رسالة عبر أول مزود مهيأ، أو صندوق التطوير عند غياب المزود. */
export async function sendEmail(message: EmailMessage): Promise<"resend" | "smtp" | "outbox"> {
  if (await sendWithResend(message)) return "resend";
  if (await sendWithSmtp(message)) return "smtp";
  if (saveDevelopmentOutbox(message)) return "outbox";
  throw new Error("email-provider-not-configured");
}

/** قالب HTML بسيط وآمن لروابط الحساب دون صور خارجية أو تتبع. */
function accountEmailHtml(title: string, body: string, action: string, url: string): string {
  return `<!doctype html><html lang="ar" dir="rtl"><body style="font-family:Arial,sans-serif;color:#0b1220;line-height:1.8">
    <h1 style="font-size:24px">${title}</h1><p>${body}</p>
    <p><a href="${url}" style="display:inline-block;background:#0f766e;color:white;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">${action}</a></p>
    <p style="color:#526176">إذا لم تطلب هذه الرسالة، تجاهلها ولن يتغير حسابك.</p>
  </body></html>`;
}

/** إرسال رابط تأكيد البريد الصالح لمدة أربع وعشرين ساعة. */
export async function sendVerificationEmail(to: string, url: string) {
  return sendEmail({
    to,
    subject: "تأكيد بريدك في Oscovia",
    text: `مرحبا بك في Oscovia. أكد بريدك خلال 24 ساعة عبر الرابط التالي:\n${url}\nإذا لم تنشئ الحساب، تجاهل الرسالة.`,
    html: accountEmailHtml("تأكيد بريدك في Oscovia", "أكد بريدك خلال 24 ساعة لتفعيل المزامنة والتنبيهات الخادمية.", "تأكيد البريد", url),
  });
}

/** إرسال رابط استعادة كلمة المرور الصالح لمدة ساعة واحدة. */
export async function sendPasswordResetEmail(to: string, url: string) {
  return sendEmail({
    to,
    subject: "استعادة كلمة مرور Oscovia",
    text: `طلبت استعادة كلمة مرور Oscovia. أنشئ كلمة مرور جديدة خلال ساعة عبر الرابط التالي:\n${url}\nإذا لم تطلب ذلك، تجاهل الرسالة.`,
    html: accountEmailHtml("استعادة كلمة مرور Oscovia", "أنشئ كلمة مرور جديدة خلال ساعة. ستنتهي جلساتك السابقة بعد التغيير.", "إنشاء كلمة مرور جديدة", url),
  });
}
