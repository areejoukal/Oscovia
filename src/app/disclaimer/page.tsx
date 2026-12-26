// صفحة disclaimer القانونية لنسخة Oscovia الأولى.
import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getLegalConfig } from "@/lib/legal/config";

/** عرض المستند القانوني مع بيانات المشغل من بيئة النشر. */
export default function Page() {
  return <LegalPage kind="disclaimer" {...getLegalConfig()} />;
}

export const metadata: Metadata = { title: "إخلاء المسؤولية المالية", alternates: { canonical: "/disclaimer" } };
