// صفحة privacy القانونية لنسخة Oscovia الأولى.
import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { getLegalConfig } from "@/lib/legal/config";

/** عرض المستند القانوني مع بيانات المشغل من بيئة النشر. */
export default function Page() {
  return <LegalPage kind="privacy" {...getLegalConfig()} />;
}

export const metadata: Metadata = { title: "سياسة الخصوصية", alternates: { canonical: "/privacy" } };
