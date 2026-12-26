// صفحة بديلة عند عدم الاتصال وعدم وجود نسخة محفوظة من الصفحة المطلوبة.
export default function OfflinePage() {
  return <main className="legal-shell"><section className="panel legal-document">
    <h1>Oscovia</h1><p>لا يوجد اتصال الآن. افتح الصفحة الرئيسية لعرض آخر بيانات محفوظة مع تاريخ آخر سعر.</p>
    <p>No connection. Open the home page to view the latest cached data and rate date.</p>
    <p>Pas de connexion. Ouvrez l'accueil pour voir les dernières données en cache et leur date.</p>
    <a href="/">Oscovia</a>
  </section></main>;
}
