// عرض الصفحات القانونية بثلاث لغات مع بيانات المشغل القابلة للإعداد.
// تظهر ملاحظة مسودة واضحة ما دامت بيانات الجهة أو التواصل غير مكتملة.
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { legalDocuments, legalUi, type LegalPageKind } from "@/lib/legal/content";
import type { Locale } from "@/lib/types";

interface LegalPageProps {
  kind: LegalPageKind;
  operator: string;
  contactEmail: string;
  effectiveDate: string;
  configured: boolean;
}

/** صفحة قانونية متجاوبة تحفظ اختيار اللغة مع بقية التطبيق. */
export default function LegalPage({ kind, operator, contactEmail, effectiveDate, configured }: LegalPageProps) {
  const [locale, setLocale] = useState<Locale>("ar");
  const ui = legalUi[locale];
  const legalDocument = legalDocuments[locale][kind];

  // قراءة لغة المستخدم المحفوظة دون إرسالها إلى أي جهة.
  useEffect(() => {
    const saved = localStorage.getItem("oscovia-locale") as Locale | null;
    if (saved && ["ar", "en", "fr"].includes(saved)) setLocale(saved);
  }, []);

  // مزامنة اتجاه الصفحة واللغة مع الاختيار الحالي.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    localStorage.setItem("oscovia-locale", locale);
  }, [locale]);

  return (
    <main className="legal-shell">
      <header className="legal-header">
        <Link className="brand legal-brand" href="/">
          <img src="/favicon.svg" alt="" width="42" height="42" />
          <span><strong>Oscovia</strong></span>
        </Link>
        <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} aria-label={locale === "ar" ? "اللغة" : locale === "fr" ? "Langue" : "Language"}>
          <option value="ar">العربية</option>
          <option value="en">English</option>
          <option value="fr">Français</option>
        </select>
      </header>

      <article className="panel legal-document">
        <h1>{legalDocument.title}</h1>
        <p className="lead">{legalDocument.intro}</p>
        {!configured && <div className="notice legal-notice">{ui.draftNotice}</div>}
        <dl className="legal-meta">
          <div><dt>{ui.effectiveDate}</dt><dd>{effectiveDate}</dd></div>
          <div><dt>{ui.operator}</dt><dd>{operator}</dd></div>
          <div><dt>{ui.contact}</dt><dd dir="ltr">{contactEmail}</dd></div>
        </dl>
        {legalDocument.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
        <nav className="legal-links" aria-label={locale === "ar" ? "روابط قانونية" : locale === "fr" ? "Liens juridiques" : "Legal links"}>
          <Link href="/privacy">{ui.privacy}</Link>
          <Link href="/terms">{ui.terms}</Link>
          <Link href="/disclaimer">{ui.disclaimer}</Link>
          <Link href="/cookies">{ui.cookies}</Link>
          <Link href="/">{ui.back}</Link>
        </nav>
      </article>
    </main>
  );
}
