// صفحات معلوماتية ثلاثية اللغة للمنهجية والدعم والخطط.
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/types";

const content = {
  methodology: {
    ar: ["منهجية التوقع", "كيف يحسب Oscovia النطاق والاحتمال والمخاطرة دون وعود.", [
      ["المصدر", "أسعار فوركس مرجعية يومية من ECB عبر Frankfurter، وليست أسعار تنفيذ لحظية. وحدة الأسهم غير مفعلة حتى يتوفر مصدر مرخص للعرض والتوقع مع تاريخ معدل لإجراءات الشركات."],
      ["النماذج", "تقارن نماذج الثبات والانجراف المخفف وAR(1) وانحدار Ridge باختبار Walk-forward، ولا يعتمد تعقيد لا يحسن النتائج خارج العينة."],
      ["النطاق", "يعرض P10 وP50 وP90 كنطاق مركزي 80% معاير من أخطاء الماضي والتقلب. قد يقع السعر خارجه."],
      ["الشفافية", "تحفظ التوقعات المنشورة كما صدرت وتقيم نتائجها لاحقا، مع عرض المصدر وتاريخ السعر ونسخة النموذج."],
    ]],
    en: ["Forecast methodology", "How Oscovia calculates ranges, probability, and risk without promises.", [
      ["Source", "Daily ECB Forex reference rates via Frankfurter, not live execution prices. Stocks remain inactive until licensed display and forecast data with corporate-action-adjusted history is available."],
      ["Models", "No-change, damped drift, AR(1), and Ridge models are compared with walk-forward testing; complexity must improve out-of-sample results."],
      ["Range", "P10, P50, and P90 form an 80% central range calibrated from past errors and volatility. Prices can fall outside it."],
      ["Transparency", "Published forecasts are preserved as issued and evaluated later, with source, rate date, and model version."],
    ]],
    fr: ["Méthodologie des prévisions", "Comment Oscovia calcule fourchettes, probabilité et risque sans promesses.", [
      ["Source", "Taux Forex quotidiens de référence de la BCE via Frankfurter, pas des prix d'exécution en direct. Les actions restent inactives sans données licenciées et historique ajusté."],
      ["Modèles", "Stabilité, dérive amortie, AR(1) et Ridge sont comparés en walk-forward; la complexité doit améliorer les résultats hors échantillon."],
      ["Fourchette", "P10, P50 et P90 forment une fourchette centrale de 80% calibrée sur les erreurs passées et la volatilité. Le prix peut en sortir."],
      ["Transparence", "Les prévisions publiées sont conservées telles quelles puis évaluées, avec source, date et version du modèle."],
    ]],
  },
  support: {
    ar: ["الدعم والتواصل", "مساعدة الحساب والبيانات والإشعارات.", [
      ["قبل التواصل", "تحقق من تاريخ آخر سعر، فالبيانات يومية. راجع تأكيد البريد وإعدادات إشعارات الجهاز، وعلى iPhone أضف Oscovia إلى الشاشة الرئيسية قبل تفعيل الإشعارات."],
      ["الخصوصية والحساب", "يمكنك تصدير بياناتك أو حذف حسابك من قسم حسابي. لطلبات الخصوصية استخدم بريد التواصل القانوني في سياسة الخصوصية."],
      ["الإبلاغ عن خطأ", "اذكر الجهاز والمتصفح واللغة والزوج وتاريخ السعر وخطوات إعادة الخطأ، دون إرسال كلمة المرور أو رموز الدخول."],
    ]],
    en: ["Support and contact", "Help with accounts, data, and notifications.", [
      ["Before contacting us", "Check the latest rate date because data is daily. Verify email and device notification settings; on iPhone, add Oscovia to the Home Screen before enabling notifications."],
      ["Privacy and account", "Export your data or delete your account in the Account section. Use the legal contact email in the Privacy Policy for privacy requests."],
      ["Report an error", "Include device, browser, language, pair, rate date, and reproduction steps. Never send your password or sign-in codes."],
    ]],
    fr: ["Assistance et contact", "Aide pour le compte, les données et les notifications.", [
      ["Avant de nous contacter", "Vérifiez la date du dernier taux, car les données sont quotidiennes. Vérifiez l'e-mail et les notifications; sur iPhone, ajoutez Oscovia à l'écran d'accueil avant de les activer."],
      ["Confidentialité et compte", "Exportez vos données ou supprimez votre compte dans la section Compte. Utilisez l'e-mail juridique de la politique de confidentialité."],
      ["Signaler une erreur", "Indiquez appareil, navigateur, langue, paire, date du taux et étapes. N'envoyez jamais mot de passe ou codes."],
    ]],
  },
  plans: {
    ar: ["الخطط", "النسخة الأولى مجانية، ولا يفتح الدفع قبل اعتماد السعر والتراخيص.", [
      ["المجانية الحالية", "توقعات فوركس يومية لاثني عشر زوجا، متابعة، تنبيهات يومية، سجل نتائج، تعلم، وثلاث لغات."],
      ["المستقبل", "قد تضاف بيانات أسرع أو لحظية وإشعارات فورية وأسهم مرخصة بعد تأكيد تراخيص العرض والتوقع والتنبيه وتكلفة التشغيل."],
      ["لا سعر معلن الآن", "لن يعرض سعر احترافي نهائي أو تفتح مدفوعات قبل اعتماد نموذج العمل وشروط الإلغاء والاسترداد وبوابة الدفع."],
    ]],
    en: ["Plans", "The first version is free; payments will not open before pricing and licenses are approved.", [
      ["Current free plan", "Daily Forex forecasts for 12 pairs, watchlist, daily alerts, forecast history, learning, and three languages."],
      ["Future", "Faster or real-time data, instant notifications, and licensed stocks may be added after display, forecast, alert licensing, and operating costs are confirmed."],
      ["No price announced", "No final professional price or payment will open before the business model, cancellation/refund terms, and payment provider are approved."],
    ]],
    fr: ["Formules", "La première version est gratuite; aucun paiement avant validation des prix et licences.", [
      ["Formule gratuite actuelle", "Prévisions Forex quotidiennes pour 12 paires, suivi, alertes quotidiennes, historique, apprentissage et trois langues."],
      ["Avenir", "Données plus rapides ou en direct, notifications instantanées et actions licenciées pourront être ajoutées après confirmation des licences et coûts."],
      ["Aucun prix annoncé", "Aucun prix professionnel ni paiement avant validation du modèle, des conditions d'annulation/remboursement et du prestataire."],
    ]],
  },
} as const;

/** عرض صفحة معلوماتية بلغة المستخدم المحفوظة. */
export default function InfoPage({ kind }: { kind: keyof typeof content }) {
  const [locale, setLocale] = useState<Locale>("ar");
  useEffect(() => {
    const saved = localStorage.getItem("oscovia-locale") as Locale | null;
    if (saved && ["ar", "en", "fr"].includes(saved)) setLocale(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    localStorage.setItem("oscovia-locale", locale);
  }, [locale]);
  const [title, intro, sections] = content[kind][locale];
  return <main className="legal-shell">
    <header className="legal-header">
      <Link className="brand legal-brand" href="/"><img src="/favicon.svg" alt="" width="42" height="42" /><span><strong>Oscovia</strong></span></Link>
      <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} aria-label={locale === "ar" ? "اللغة" : locale === "fr" ? "Langue" : "Language"}>
        <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option>
      </select>
    </header>
    <article className="panel legal-document"><h1>{title}</h1><p className="lead">{intro}</p>
      {sections.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
      <nav className="legal-links" aria-label={locale === "ar" ? "روابط معلوماتية" : locale === "fr" ? "Liens d’information" : "Information links"}>
        <Link href="/methodology">{locale === "ar" ? "المنهجية" : locale === "fr" ? "Méthodologie" : "Methodology"}</Link>
        <Link href="/plans">{locale === "ar" ? "الخطط" : locale === "fr" ? "Formules" : "Plans"}</Link>
        <Link href="/support">{locale === "ar" ? "الدعم" : locale === "fr" ? "Assistance" : "Support"}</Link>
        <Link href="/">Oscovia</Link>
      </nav>
    </article>
  </main>;
}
