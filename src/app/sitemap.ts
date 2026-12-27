// خريطة صفحات Oscovia العامة عند إعداد رابط النشر.
import type { MetadataRoute } from "next";
import { configuredAppUrl } from "@/lib/app-url";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = configuredAppUrl() ?? "https://oscovia.example";
  return ["", "/methodology", "/plans", "/support", "/privacy", "/terms", "/disclaimer", "/cookies"]
    .map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const, priority: path ? 0.7 : 1 }));
}
