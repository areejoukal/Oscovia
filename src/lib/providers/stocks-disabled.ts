// وحدة الأسهم مجهزة معماريا لكنها غير مفعلة في النسخة الأولى.
// لا توجد هنا أسعار أو توقعات وهمية؛ التفعيل يتطلب مصدرا مرخصا للعرض والتوقعات والتنبيهات.
import { PLANNED_STOCK_SYMBOLS } from "../assets";

export const stocksModule = {
  enabled: false as const,
  reason: "stock-data-license-and-history-required",
  symbols: PLANNED_STOCK_SYMBOLS,
};
