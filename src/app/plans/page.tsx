// صفحة plans المعلوماتية في Oscovia.
import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
export default function Page() { return <InfoPage kind="plans" />; }

export const metadata: Metadata = { title: "خطط Oscovia", alternates: { canonical: "/plans" } };
