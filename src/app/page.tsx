// الصفحة الرئيسية تجلب لقطة السوق على الخادم ثم تمررها للواجهة التفاعلية.
import OscoviaApp from "@/components/OscoviaApp";
import { getMarketSnapshot } from "@/lib/market";

export const revalidate = 21600;

/** تحميل بيانات الفوركس الحقيقية قبل عرض التطبيق. */
export default async function HomePage() {
  const snapshot = await getMarketSnapshot();
  return <OscoviaApp initialSnapshot={snapshot} />;
}
