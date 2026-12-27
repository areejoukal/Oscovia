// اختبارات رابط التطبيق العام دون الاعتماد على Host الطلب.
import { describe, expect, it } from "vitest";
import { configuredAppUrl } from "@/lib/app-url";

describe("configured app URL", () => {
  it("prefers the explicit public URL", () => {
    expect(configuredAppUrl({
      NEXT_PUBLIC_APP_URL: "https://oscovia.example/path",
      VERCEL_PROJECT_PRODUCTION_URL: "oscovia.vercel.app",
    })).toBe("https://oscovia.example");
  });

  it("uses the Vercel production domain when no custom URL is set", () => {
    expect(configuredAppUrl({ VERCEL_PROJECT_PRODUCTION_URL: "oscovia-q5lp.vercel.app" }))
      .toBe("https://oscovia-q5lp.vercel.app");
  });

  it("rejects invalid configured values", () => {
    expect(configuredAppUrl({ NEXT_PUBLIC_APP_URL: "not a url" })).toBeNull();
    expect(configuredAppUrl({ VERCEL_PROJECT_PRODUCTION_URL: "bad host" })).toBeNull();
  });
});
