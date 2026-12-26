// صفحة methodology المعلوماتية في Oscovia.
import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
export default function Page() { return <InfoPage kind="methodology" />; }

export const metadata: Metadata = { title: "منهجية توقعات الفوركس", alternates: { canonical: "/methodology" } };
