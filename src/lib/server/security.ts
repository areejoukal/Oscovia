// حماية طلبات API من الطلبات عبر المواقع وإساءة محاولات الدخول.
// الحد الحالي داخل ذاكرة العملية ومناسب للبداية؛ عند التوسع ينقل إلى مخزن مشترك.
const attempts = new Map<string, { count: number; resetAt: number }>();

/** التحقق أن طلب التعديل صادر من أصل الموقع نفسه عندما يرسل المتصفح Origin. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** حد بسيط لمحاولات التسجيل والدخول لكل بريد وعنوان شبكة. */
export function consumeRateLimit(key: string, limit = 10, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

/** مفتاح حد المعدل دون حفظ البريد بصورته الكاملة في الذاكرة. */
export function rateLimitKey(request: Request, email: string): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return `${forwarded}:${email.trim().toLowerCase()}`;
}
