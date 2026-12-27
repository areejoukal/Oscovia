// إرشادات محركات البحث؛ تمنع فهرسة الحساب والإدارة وواجهات API.
import type { MetadataRoute } from "next";
import { configuredAppUrl } from "@/lib/app-url";
export default function robots(): MetadataRoute.Robots {
  const base = configuredAppUrl();
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }, sitemap: base ? `${base}/sitemap.xml` : undefined };
}
