// خريطة صفحات Oscovia العامة عند إعداد رابط النشر.
import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://oscovia.example").replace(/\/$/, "");
  return ["", "/methodology", "/plans", "/support", "/privacy", "/terms", "/disclaimer", "/cookies"]
    .map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const, priority: path ? 0.7 : 1 }));
}
