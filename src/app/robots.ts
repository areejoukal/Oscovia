// إرشادات محركات البحث؛ تمنع فهرسة الحساب والإدارة وواجهات API.
import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }, sitemap: base ? `${base}/sitemap.xml` : undefined };
}
