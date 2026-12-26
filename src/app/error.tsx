// حالة خطأ عامة لا تكشف تفاصيل الخادم أو البيانات.
"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="legal-shell"><section className="panel legal-document">
    <h1>Oscovia</h1><p>تعذر تحميل البيانات الآن. حاول مرة أخرى، وتحقق من تاريخ آخر سعر عند عودة الخدمة.</p>
    <p>Data could not be loaded. Try again and check the latest rate date when service returns.</p>
    <button className="primary-button" onClick={reset}>Retry</button>
  </section></main>;
}
