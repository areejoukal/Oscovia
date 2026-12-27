// صفحات إجراءات الحساب القادمة من روابط البريد.
// الرمز يقرأ من الرابط ويرسل إلى الخادم فقط، ولا يحفظ في التخزين المحلي.
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import type { Locale } from "@/lib/types";

type Mode = "verify" | "forgot" | "reset";

/** نموذج الإجراء بحسب نوع الصفحة مع رسائل عربية واضحة. */
function AccountActionForm({ mode }: { mode: Mode }) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [locale, setLocale] = useState<Locale>("ar");
  useEffect(() => {
    const saved = localStorage.getItem("oscovia-locale") as Locale | null;
    if (saved && ["ar", "en", "fr"].includes(saved)) setLocale(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);
  const copy = {
    ar: { verify: "تأكيد بريدك", forgot: "استعادة كلمة المرور", reset: "إنشاء كلمة مرور جديدة", email: "البريد الإلكتروني", password: "كلمة المرور الجديدة", hint: "عشرة أحرف على الأقل.", verifyText: "اضغط الزر لتأكيد أن هذا البريد يخصك. الرابط صالح لمدة أربع وعشرين ساعة ويستخدم مرة واحدة.", error: "الرابط غير صالح أو منته، أو تعذر إكمال العملية. اطلب رابطا جديدا.", loading: "جار التنفيذ...", verifyButton: "تأكيد البريد", forgotButton: "إرسال رابط الاستعادة", resetButton: "حفظ كلمة المرور", back: "العودة إلى Oscovia", successVerify: "تم تأكيد بريدك. يمكنك الآن استخدام المزامنة والتنبيهات الخادمية.", successForgot: "إذا كان البريد مرتبطا بحساب، ستصلك رسالة استعادة خلال دقائق.", successReset: "تم تغيير كلمة المرور وإنهاء الجلسات السابقة. سجل الدخول من جديد." },
    en: { verify: "Verify your email", forgot: "Recover your password", reset: "Create a new password", email: "Email", password: "New password", hint: "At least 10 characters.", verifyText: "Confirm that this email belongs to you. The link is valid for 24 hours and can be used once.", error: "The link is invalid or expired, or the action could not be completed. Request a new link.", loading: "Working...", verifyButton: "Verify email", forgotButton: "Send recovery link", resetButton: "Save password", back: "Back to Oscovia", successVerify: "Your email is verified. Sync and server alerts are now available.", successForgot: "If the email has an account, a recovery message will arrive shortly.", successReset: "Your password was changed and previous sessions ended. Sign in again." },
    fr: { verify: "Vérifier votre e-mail", forgot: "Récupérer votre mot de passe", reset: "Créer un nouveau mot de passe", email: "E-mail", password: "Nouveau mot de passe", hint: "Au moins 10 caractères.", verifyText: "Confirmez que cet e-mail vous appartient. Le lien est valable 24 heures et utilisable une fois.", error: "Lien invalide ou expiré, ou action impossible. Demandez un nouveau lien.", loading: "En cours...", verifyButton: "Vérifier l’e-mail", forgotButton: "Envoyer le lien", resetButton: "Enregistrer le mot de passe", back: "Retour à Oscovia", successVerify: "Votre e-mail est vérifié. Synchronisation et alertes serveur sont disponibles.", successForgot: "Si un compte existe, un message de récupération arrivera bientôt.", successReset: "Mot de passe modifié et anciennes sessions fermées. Reconnectez-vous." },
  }[locale];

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

  const title = mode === "verify" ? copy.verify : mode === "forgot" ? copy.forgot : copy.reset;
  const success = mode === "verify" ? copy.successVerify : mode === "forgot" ? copy.successForgot : copy.successReset;

  return (
    <main className="account-action-shell">
      <section className="panel account-panel">
        <img src="/favicon.svg" alt="" width="52" height="52" />
        <h1>{title}</h1>
        {status === "success" ? <p role="status">{success}</p> : (
          <form className="account-form" onSubmit={submit}>
            {mode === "forgot" && (
              <label>{copy.email}
                <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" autoComplete="email" />
              </label>
            )}
            {mode === "reset" && (
              <label>{copy.password}
                <input type="password" required minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} dir="ltr" autoComplete="new-password" />
                <small>{copy.hint}</small>
              </label>
            )}
            {mode === "verify" && <p>{copy.verifyText}</p>}
            {status === "error" && <p className="form-error" role="alert">{copy.error}</p>}
            <button className="primary-button" disabled={status === "loading" || (mode !== "forgot" && !token)}>
              {status === "loading" ? copy.loading : mode === "verify" ? copy.verifyButton : mode === "forgot" ? copy.forgotButton : copy.resetButton}
            </button>
          </form>
        )}
        <Link className="account-link" href="/">{copy.back}</Link>
      </section>
    </main>
  );
}

/** غلاف Suspense المطلوب لقراءة معاملات الرابط في Next.js. */
export default function AccountActionPage({ mode }: { mode: Mode }) {
  return <Suspense fallback={<main className="account-action-shell"><p>جار التحميل...</p></main>}><AccountActionForm mode={mode} /></Suspense>;
}
