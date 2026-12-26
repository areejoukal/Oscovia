// صفحة terms القانونية لنسخة Oscovia الأولى.
import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getLegalConfig } from "@/lib/legal/config";

/** عرض المستند القانوني مع بيانات المشغل من بيئة النشر. */
export default function Page() {
  return <LegalPage kind="terms" {...getLegalConfig()} />;
}

export const metadata: Metadata = { title: "شروط الاستخدام", alternates: { canonical: "/terms" } };
