// اختبارات تجزئة كلمات المرور والتحقق من البريد.
// لا تستخدم حسابات حقيقية أو أسرارا في هذه الاختبارات.
import { describe, expect, it } from "vitest";
import { hashPassword, isValidEmail, normalizeEmail, verifyPassword } from "@/lib/server/auth";

describe("authentication helpers", () => {
  it("hashes passwords with unique salts", async () => {
    const first = await hashPassword("long-password-123");
    const second = await hashPassword("long-password-123");
    expect(first).not.toBe(second);
    expect(first).not.toContain("long-password-123");
    expect(await verifyPassword("long-password-123", first)).toBe(true);
    expect(await verifyPassword("wrong-password", first)).toBe(false);
  });

  it("normalizes and validates email addresses", () => {
    expect(normalizeEmail(" Test@Example.COM ")).toBe("test@example.com");
    expect(isValidEmail("test@example.com")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
  });
});
