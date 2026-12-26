// صفحة support المعلوماتية في Oscovia.
import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
export default function Page() { return <InfoPage kind="support" />; }

export const metadata: Metadata = { title: "دعم Oscovia", alternates: { canonical: "/support" } };
