// صفحات إجراءات الحساب القادمة من روابط البريد.
// الرمز يقرأ من الرابط ويرسل إلى الخادم فقط، ولا يحفظ في التخزين المحلي.
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";

type Mode = "verify" | "forgot" | "reset";

/** نموذج الإجراء بحسب نوع الصفحة مع رسائل عربية واضحة. */
function AccountActionForm({ mode }: { mode: Mode }) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  /** إرسال الإجراء إلى واجهة الحساب المناسبة. */
  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    const endpoint = mode === "verify"
      ? "/api/auth/verify-email"
      : mode === "forgot"
        ? "/api/auth/forgot-password"
        : "/api/auth/reset-password";
    const body = mode === "forgot" ? { email } : mode === "reset" ? { token, password } : { token };
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setStatus(response?.ok ? "success" : "error");
  }

  const title = mode === "verify" ? "تأكيد بريدك" : mode === "forgot" ? "استعادة كلمة المرور" : "إنشاء كلمة مرور جديدة";
  const success = mode === "verify"
    ? "تم تأكيد بريدك. يمكنك الآن استخدام المزامنة والتنبيهات الخادمية."
    : mode === "forgot"
      ? "إذا كان البريد مرتبطا بحساب، ستصلك رسالة استعادة خلال دقائق."
      : "تم تغيير كلمة المرور وإنهاء الجلسات السابقة. سجل الدخول من جديد.";

  return (
    <main className="account-action-shell">
      <section className="panel account-panel">
        <img src="/favicon.svg" alt="" width="52" height="52" />
        <h1>{title}</h1>
        {status === "success" ? <p>{success}</p> : (
          <form className="account-form" onSubmit={submit}>
            {mode === "forgot" && (
              <label>البريد الإلكتروني
                <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" autoComplete="email" />
              </label>
            )}
            {mode === "reset" && (
              <label>كلمة المرور الجديدة
                <input type="password" required minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} dir="ltr" autoComplete="new-password" />
                <small>عشرة أحرف على الأقل.</small>
              </label>
            )}
            {mode === "verify" && <p>اضغط الزر لتأكيد أن هذا البريد يخصك. الرابط صالح لمدة أربع وعشرين ساعة ويستخدم مرة واحدة.</p>}
            {status === "error" && <p className="negative">الرابط غير صالح أو منته، أو تعذر إكمال العملية. اطلب رابطا جديدا.</p>}
            <button className="primary-button" disabled={status === "loading" || (mode !== "forgot" && !token)}>
              {status === "loading" ? "جار التنفيذ..." : mode === "verify" ? "تأكيد البريد" : mode === "forgot" ? "إرسال رابط الاستعادة" : "حفظ كلمة المرور"}
            </button>
          </form>
        )}
        <Link className="account-link" href="/">العودة إلى Oscovia</Link>
      </section>
    </main>
  );
}

/** غلاف Suspense المطلوب لقراءة معاملات الرابط في Next.js. */
export default function AccountActionPage({ mode }: { mode: Mode }) {
  return <Suspense fallback={<main className="account-action-shell"><p>جار التحميل...</p></main>}><AccountActionForm mode={mode} /></Suspense>;
}
