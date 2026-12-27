# صورة Oscovia للإنتاج والتشغيل المحلي عبر Docker.
# ثلاث مراحل: تثبيت التبعيات، بناء Next.js، ثم صورة تشغيل صغيرة بمخرجات standalone.
# لا توضع أي أسرار في الصورة؛ كل الإعدادات الحساسة تأتي من بيئة التشغيل.

# ---------- المرحلة 1: التبعيات ----------
FROM node:22-alpine AS deps
# libc6-compat يساعد بعض الحزم الأصلية على العمل فوق Alpine.
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci يثبت النسخ المقفلة في package-lock.json بالضبط، لبناء قابل للتكرار.
RUN npm ci

# ---------- المرحلة 2: البناء ----------
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# متغيرات NEXT_PUBLIC_* تدمج في حزمة المتصفح وقت البناء، لذلك تمرر كوسائط بناء.
# القيم الافتراضية للتشغيل المحلي فقط؛ عند النشر العام مرر نطاق HTTPS الحقيقي.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY=
ARG NEXT_PUBLIC_LEGAL_OPERATOR=
ARG NEXT_PUBLIC_LEGAL_CONTACT_EMAIL=
ARG NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE=
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_PUBLIC_LEGAL_OPERATOR=$NEXT_PUBLIC_LEGAL_OPERATOR \
    NEXT_PUBLIC_LEGAL_CONTACT_EMAIL=$NEXT_PUBLIC_LEGAL_CONTACT_EMAIL \
    NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE=$NEXT_PUBLIC_LEGAL_EFFECTIVE_DATE \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- المرحلة 3: التشغيل ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# مستخدم غير جذري لتشغيل التطبيق داخل الحاوية.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs \
 && mkdir -p /app/data \
 && chown nextjs:nodejs /app/data
# مخرجات standalone تحتوي خادم Next.js والتبعيات اللازمة فقط.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
# فحص صحة الحاوية عبر نقطة /api/health التي تتحقق أيضا من MySQL.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1
CMD ["node", "server.js"]
