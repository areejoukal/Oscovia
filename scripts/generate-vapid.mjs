// توليد مفاتيح VAPID مرة واحدة لإعداد Web Push.
// تطبع المفاتيح لنسخها إلى بيئة الخادم الآمنة، ولا تحفظها داخل المشروع.
import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:your-email@example.com");
