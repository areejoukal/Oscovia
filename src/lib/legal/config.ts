// إعدادات الجهة القانونية من بيئة النشر دون اختراع بيانات تواصل.
// تبقى الصفحات موسومة كمسودة حتى تدخل الجهة والبريد وتاريخ السريان فعليا.

/** قراءة بيانات المشغل والتواصل وتاريخ سريان الصفحات القانونية. */
export function getLegalConfig() {
  const operator = process.env.NEXT_PUBLIC_LEGAL_OPERATOR?.trim();
  const contactEmail = process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL?.trim();
  const effectiveDate = process.env.NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE?.trim();
  return {
    operator: operator || "[أدخل اسم الجهة المشغلة قبل النشر]",
    contactEmail: contactEmail || "[أدخل بريد التواصل القانوني قبل النشر]",
    effectiveDate: effectiveDate || "2026-12-26",
    configured: Boolean(operator && contactEmail && effectiveDate),
  };
}
