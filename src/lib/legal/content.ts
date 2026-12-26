// محتوى الصفحات القانونية لنسخة Oscovia الأولى بثلاث لغات.
// النص مرتبط بما يجمعه التطبيق فعلا الآن، ويجب تحديثه قبل إضافة تحليلات أو مدفوعات أو بيانات لحظية.
import type { Locale } from "../types";

export type LegalPageKind = "privacy" | "terms" | "disclaimer" | "cookies";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  intro: string;
  sections: LegalSection[];
}

export const legalUi: Record<Locale, {
  effectiveDate: string;
  operator: string;
  contact: string;
  draftNotice: string;
  back: string;
  privacy: string;
  terms: string;
  disclaimer: string;
  cookies: string;
}> = {
  ar: {
    effectiveDate: "تاريخ السريان",
    operator: "الجهة المشغلة",
    contact: "التواصل القانوني والخصوصية",
    draftNotice: "مسودة ما قبل الإطلاق: يجب إدخال الجهة المشغلة وبريد التواصل ومراجعة النص قانونيا بحسب بلد التشغيل والجمهور قبل فتح الحسابات للعامة.",
    back: "العودة إلى Oscovia",
    privacy: "سياسة الخصوصية",
    terms: "شروط الاستخدام",
    disclaimer: "إخلاء المسؤولية المالية",
    cookies: "ملفات تعريف الارتباط والتخزين المحلي",
  },
  en: {
    effectiveDate: "Effective date",
    operator: "Operator",
    contact: "Legal and privacy contact",
    draftNotice: "Pre-launch draft: add the operator and contact email and have this text legally reviewed for the operating country and audience before opening public accounts.",
    back: "Back to Oscovia",
    privacy: "Privacy Policy",
    terms: "Terms of Use",
    disclaimer: "Financial Disclaimer",
    cookies: "Cookies and Local Storage",
  },
  fr: {
    effectiveDate: "Date d'entrée en vigueur",
    operator: "Exploitant",
    contact: "Contact juridique et confidentialité",
    draftNotice: "Brouillon avant lancement : ajoutez l'exploitant et l'e-mail de contact et faites relire ce texte juridiquement selon le pays d'exploitation et le public avant d'ouvrir les comptes au public.",
    back: "Retour à Oscovia",
    privacy: "Politique de confidentialité",
    terms: "Conditions d'utilisation",
    disclaimer: "Avertissement financier",
    cookies: "Cookies et stockage local",
  },
};

export const legalDocuments: Record<Locale, Record<LegalPageKind, LegalDocument>> = {
  ar: {
    privacy: {
      title: "سياسة الخصوصية",
      intro: "توضح هذه السياسة البيانات التي يعالجها Oscovia في نسخته الأولى، ولماذا تعالج، وكيف يمكن للمستخدم التحكم فيها.",
      sections: [
        { heading: "البيانات التي نجمعها", paragraphs: [
          "عند إنشاء حساب نجمع الاسم المعروض والبريد الإلكتروني وتجزئة كلمة المرور وحالة تأكيد البريد وتفضيلات اللغة والمظهر. لا نحفظ كلمة المرور بصورتها الأصلية.",
          "للمستخدم المؤكد قد نحفظ قائمة المتابعة والتنبيهات واشتراكات إشعارات المتصفح وسجل أحداث التنبيه. للزائر تحفظ المتابعة والتنبيهات والتفضيلات على جهازه فقط.",
          "قد تعالج أنظمة الاستضافة والأمان بيانات تقنية لازمة مثل عنوان IP ووقت الطلب ونوع المتصفح وسجلات الأخطاء، بحسب إعداد مزود الاستضافة النهائي.",
        ]},
        { heading: "أغراض المعالجة", paragraphs: [
          "نستخدم البيانات لتشغيل الحساب وتأكيد البريد واستعادة كلمة المرور ومزامنة الإعدادات وتقييم التنبيهات وإرسال الإشعارات التي طلبها المستخدم وحماية الخدمة من إساءة الاستخدام.",
          "لا نبيع البيانات الشخصية. لا توجد في النسخة الحالية إعلانات أو أدوات تحليلات تسويقية أو تتبع عبر المواقع.",
        ]},
        { heading: "مزودو الخدمة", paragraphs: [
          "تأتي أسعار الفوركس اليومية من Frankfurter مع بيانات ECB المرجعية. لا نرسل بيانات حسابك إلى مزود الأسعار لعرض السوق.",
          "عند تفعيل الإنتاج قد تعالج البيانات جهات الاستضافة وقاعدة البيانات والبريد المعاملاتي وخدمات إشعارات المتصفح، كل بقدر ما يلزم لتقديم الخدمة. يجب تحديث هذه الصفحة بأسماء المزودين النهائيين وروابط سياساتهم قبل الإطلاق العام.",
        ]},
        { heading: "الاحتفاظ والحذف", paragraphs: [
          "نحتفظ ببيانات الحساب ما دام الحساب قائما. رموز تأكيد البريد تنتهي بعد أربع وعشرين ساعة ورموز الاستعادة بعد ساعة، وتحفظ بصماتها فقط. جلسات الدخول تنتهي بعد ثلاثين يوما أو عند تسجيل الخروج أو تغيير كلمة المرور.",
          "يمكن حذف الحساب من قسم حسابي. يحذف ذلك بيانات الحساب والجلسات والمتابعة والتنبيهات واشتراكات الإشعارات المرتبطة به من قاعدة البيانات النشطة، مع بقاء النسخ الاحتياطية مدة دورة الاحتفاظ المعتمدة لدى المشغل.",
          "سجل التوقعات المنشورة لا يرتبط بمستخدم معين ويحتفظ به لقياس أداء النموذج بشفافية.",
        ]},
        { heading: "الأمان", paragraphs: [
          "تجزأ كلمات المرور بـ scrypt مع ملح فريد، وتحفظ بصمات الجلسات والرموز، وتستخدم ملفات تعريف جلسة HttpOnly. لا توجد وسيلة نقل أو تخزين آمنة بصورة مطلقة، لذلك يجب حماية بريدك وجهازك وكلمة مرورك.",
        ]},
        { heading: "حقوقك", paragraphs: [
          "يمكنك طلب الوصول إلى بياناتك أو تصحيحها أو حذفها أو الاعتراض على معالجة معينة أو تقييدها، بحسب القانون المطبق. قد نحتاج إلى التحقق من هويتك قبل تنفيذ الطلب.",
          "يمكنك إيقاف إشعارات المتصفح من إعدادات جهازك، وحذف بيانات الزائر المحلية من إعدادات المتصفح.",
        ]},
        { heading: "الأطفال والنقل الدولي", paragraphs: [
          "Oscovia غير موجه للأطفال، ولا ينبغي إنشاء حساب لمن هو دون السن القانونية لاستخدام الخدمات المالية المعلوماتية في بلده، وبحد أدنى ثمانية عشر عاما ما لم يسمح القانون المحلي بخلاف ذلك.",
          "قد تعالج البيانات في بلد الاستضافة أو مزودي الخدمة، وقد تختلف قوانين الحماية هناك. يحدد المشغل مواقع المعالجة النهائية قبل الإطلاق.",
        ]},
        { heading: "التغييرات والتواصل", paragraphs: [
          "سنحدث تاريخ السريان عند تغيير هذه السياسة، ونعلن التغييرات الجوهرية داخل الخدمة أو بالبريد عند الاقتضاء. للطلبات المتعلقة بالخصوصية استخدم بريد التواصل المعروض أعلى الصفحة.",
        ]},
      ],
    },
    terms: {
      title: "شروط الاستخدام",
      intro: "باستخدام Oscovia فأنت توافق على هذه الشروط. إذا لم توافق عليها فلا تستخدم الخدمة أو تنشئ حسابا.",
      sections: [
        { heading: "طبيعة الخدمة", paragraphs: [
          "Oscovia أداة معلوماتية تعرض أسعار فوركس مرجعية يومية وتوقعات إحصائية احتمالية ونطاقات ومؤشرات مخاطرة. وحدة الأسهم غير مفعلة في النسخة الأولى.",
          "الخدمة ليست وسيطا ولا منصة تداول ولا تنفذ أوامر ولا تحتفظ بأموال أو أصول للمستخدمين.",
        ]},
        { heading: "الحساب والأهلية", paragraphs: [
          "يجب أن تكون بالغا قانونيا وقادرا على قبول هذه الشروط. قدم معلومات صحيحة، وحافظ على سرية كلمة المرور، وأبلغنا عند الاشتباه باستخدام غير مصرح به.",
          "قد تتطلب المزامنة والتنبيهات الخادمية والإشعارات تأكيد البريد الإلكتروني.",
        ]},
        { heading: "الاستخدام المقبول", paragraphs: [
          "لا تستخدم الخدمة بصورة غير قانونية أو لتعطيلها أو تجاوز حدودها أو الوصول إلى حسابات غيرك أو إعادة توزيع البيانات بما يخالف تراخيص مصادرها أو تقديم التوقعات بوصفها ضمانا أو نصيحة شخصية.",
          "قد نوقف الحساب أو نحد من الوصول عند إساءة الاستخدام أو مخاطر الأمان أو مخالفة هذه الشروط.",
        ]},
        { heading: "البيانات والتوقعات", paragraphs: [
          "أسعار الفوركس الحالية مرجعية يومية وليست أسعار تنفيذ لحظية، وقد تتأخر أو تختلف عن أسعار الوسطاء والأسواق. التوقعات تقديرات احتمالية قد تخطئ، والنطاق لا يضمن وقوع السعر داخله.",
          "أنت وحدك مسؤول عن قراراتك المالية والتحقق من البيانات من مصادر مستقلة قبل أي تصرف.",
        ]},
        { heading: "التوفر والتغييرات", paragraphs: [
          "قد تتوقف الخدمة أو تتغير خصائصها بسبب الصيانة أو حدود المزودين أو الأعطال. لا نضمن توفرا مستمرا أو خلو الخدمة من الأخطاء.",
          "قد نحدث هذه الشروط، ويسري التحديث من تاريخ نشره ما لم يذكر غير ذلك. استمرار الاستخدام بعد التحديث يعني قبوله بالقدر الذي يسمح به القانون.",
        ]},
        { heading: "الملكية الفكرية", paragraphs: [
          "اسم Oscovia وواجهته ونصوصه وبرمجياته مملوكة للمشغل أو مرخصة له. بيانات السوق تخضع لحقوق وتراخيص مصادرها. لا يمنحك الاستخدام حق نسخ الخدمة أو إعادة بيعها.",
        ]},
        { heading: "المسؤولية", paragraphs: [
          "تقدم الخدمة كما هي وبحسب توفرها. بالقدر الذي يسمح به القانون، لا يتحمل المشغل خسائر التداول أو القرارات المبنية على التوقعات أو انقطاع البيانات أو الإشعارات.",
          "لا تستبعد هذه الشروط مسؤولية لا يجوز استبعادها قانونا، ولا تحد من حقوق المستهلك الإلزامية.",
        ]},
        { heading: "الإنهاء والقانون", paragraphs: [
          "يمكنك حذف حسابك في أي وقت من قسم حسابي. قد ننهي الخدمة أو الحساب عند مخالفة الشروط أو توقف المنتج، مع إشعار معقول عند الإمكان.",
          "يحدد المشغل القانون الحاكم وجهة النزاع قبل الإطلاق العام بحسب مقر التشغيل والجمهور المستهدف، دون الإخلال بحقوق المستهلك الإلزامية.",
        ]},
      ],
    },
    disclaimer: {
      title: "إخلاء المسؤولية المالية",
      intro: "Oscovia أداة تحليل احتمالي وتعليم، وليست نصيحة مالية أو استثمارية أو ضريبية أو قانونية.",
      sections: [
        { heading: "ليست توصية", paragraphs: [
          "لا تعني كلمات صاعد أو هابط أو احتمال الصعود توصية شراء أو بيع أو احتفاظ. لا يعرف Oscovia أهدافك أو وضعك المالي أو قدرتك على تحمل الخسارة.",
          "استشر مختصا مرخصا في بلدك قبل اتخاذ قرارات مالية مهمة.",
        ]},
        { heading: "حدود البيانات", paragraphs: [
          "أسعار الفوركس في النسخة الأولى أسعار مرجعية يومية من ECB عبر Frankfurter، وليست أسعار Bid أو Ask أو أسعار تنفيذ لحظية. قد يختلف السعر المتاح لدى الوسيط اختلافا جوهريا.",
          "وحدة الأسهم غير مفعلة ولا تعرض أسعار أسهم أو توقعات لها في هذه النسخة.",
        ]},
        { heading: "عدم يقين التوقع", paragraphs: [
          "النطاقات والاحتمالات تقديرات من بيانات الماضي ونماذج إحصائية. الأداء أو التغطية التاريخية لا يضمن النتائج المستقبلية، وقد تقع الأسعار خارج النطاق وتتغير العلاقات السوقية فجأة بسبب الأخبار والسيولة والأحداث غير المتوقعة.",
          "ثقة النموذج تصف جودة المعايرة واتفاق النماذج، ولا تعني احتمال تحقق الربح. المخاطرة المرتفعة تعني اتساع الحركة المحتملة وعدم اليقين.",
        ]},
        { heading: "مخاطر التداول", paragraphs: [
          "تداول العملات والأسهم والرافعة المالية قد يؤدي إلى خسارة سريعة وكبيرة، وقد تتجاوز الخسارة المبلغ المستثمر في بعض المنتجات. لا تتداول بأموال لا تستطيع تحمل خسارتها.",
          "التنبيهات قد تتأخر أو لا تصل بسبب تحديث البيانات اليومي أو الشبكة أو إعدادات الجهاز أو مزود الإشعارات، فلا تعتمد عليها وحدها لإدارة المخاطر.",
        ]},
      ],
    },
    cookies: {
      title: "ملفات تعريف الارتباط والتخزين المحلي",
      intro: "يستخدم Oscovia تخزينا ضروريا لتشغيل الحساب والتفضيلات والعمل دون اتصال، ولا يستخدم حاليا ملفات إعلانية أو تحليلات تسويقية.",
      sections: [
        { heading: "ملف تعريف الجلسة", paragraphs: [
          "عند تسجيل الدخول يستخدم ملف تعريف HttpOnly باسم oscovia_session للحفاظ على الجلسة الآمنة حتى ثلاثين يوما أو تسجيل الخروج. بدونه لا تعمل وظائف الحساب.",
        ]},
        { heading: "التخزين المحلي", paragraphs: [
          "يحفظ المتصفح اللغة والمظهر، وللزائر قائمة المتابعة والتنبيهات المحلية. تبقى هذه البيانات على جهازك حتى تحذفها من إعدادات المتصفح أو تتغير من التطبيق.",
        ]},
        { heading: "ذاكرة PWA", paragraphs: [
          "يحفظ عامل الخدمة هيكل التطبيق وآخر نسخة من الصفحات أو بيانات السوق للعرض دون اتصال. يعرض التطبيق تاريخ آخر سعر حتى لا تبدو البيانات القديمة لحظية.",
        ]},
        { heading: "التحكم", paragraphs: [
          "يمكنك حذف ملفات تعريف الارتباط والتخزين المحلي وذاكرة الموقع من إعدادات المتصفح، لكن قد تسجل خروجك وتفقد تفضيلات الزائر وبياناته المحلية.",
          "إذا أضيفت تحليلات أو إعلانات لاحقا فستحدث هذه الصفحة وآلية الموافقة قبل تفعيلها حيث يلزم قانونا.",
        ]},
      ],
    },
  },
  en: {
    privacy: {
      title: "Privacy Policy",
      intro: "This policy explains what data Oscovia processes in its first version, why, and how users can control it.",
      sections: [
        { heading: "Data we collect", paragraphs: [
          "When you create an account, we collect your display name, email address, password hash, email-verification status, and language and theme preferences. We never store your original password.",
          "For verified users, we may store watchlists, alerts, browser push subscriptions, and alert-event history. Guest watchlists, alerts, and preferences stay on the device.",
          "Hosting and security systems may process necessary technical data such as IP address, request time, browser type, and error logs, depending on the final hosting provider.",
        ]},
        { heading: "Why we process data", paragraphs: [
          "We use data to operate accounts, verify email, reset passwords, sync settings, evaluate alerts, send notifications you requested, and protect the service from abuse.",
          "We do not sell personal data. The current version has no advertising, marketing analytics, or cross-site tracking.",
        ]},
        { heading: "Service providers", paragraphs: [
          "Daily Forex rates come from Frankfurter using ECB reference data. We do not send your account data to the price provider to display the market.",
          "In production, hosting, database, transactional email, and browser notification providers may process data only as needed to provide the service. Their final names and policy links must be added before public launch.",
        ]},
        { heading: "Retention and deletion", paragraphs: [
          "Account data is kept while the account exists. Verification tokens expire after 24 hours and reset tokens after 1 hour; only their hashes are stored. Sessions expire after 30 days, on sign-out, or after a password change.",
          "You can delete your account in the Account section. This removes account data, sessions, watchlists, alerts, and push subscriptions from the active database, subject to the operator's backup-retention cycle.",
          "Published forecast history is not linked to an individual user and is retained to measure model performance transparently.",
        ]},
        { heading: "Security", paragraphs: [
          "Passwords are hashed with scrypt and a unique salt. Session and email tokens are stored as hashes, and session cookies are HttpOnly. No transmission or storage method is completely secure, so protect your email, device, and password.",
        ]},
        { heading: "Your rights", paragraphs: [
          "Subject to applicable law, you may request access, correction, deletion, objection, or restriction of processing. We may need to verify your identity first.",
          "You can disable browser notifications in device settings and delete guest local data in browser settings.",
        ]},
        { heading: "Children and international transfers", paragraphs: [
          "Oscovia is not directed to children. Do not create an account if you are below the legal age for financial-information services in your country, and in any event under 18 unless local law permits otherwise.",
          "Data may be processed in the hosting or provider country, where protection laws may differ. The operator will identify final processing locations before launch.",
        ]},
        { heading: "Changes and contact", paragraphs: [
          "We will update the effective date when this policy changes and announce material changes in the service or by email where appropriate. Use the contact email shown above for privacy requests.",
        ]},
      ],
    },
    terms: {
      title: "Terms of Use",
      intro: "By using Oscovia, you agree to these terms. If you do not agree, do not use the service or create an account.",
      sections: [
        { heading: "Nature of the service", paragraphs: [
          "Oscovia is an information tool showing daily Forex reference rates, probabilistic statistical forecasts, ranges, and risk indicators. The stock module is inactive in the first version.",
          "It is not a broker or trading platform, does not execute orders, and does not hold user money or assets.",
        ]},
        { heading: "Account and eligibility", paragraphs: [
          "You must be legally able to accept these terms. Provide accurate information, protect your password, and report suspected unauthorized use.",
          "Sync, server alerts, and notifications may require email verification.",
        ]},
        { heading: "Acceptable use", paragraphs: [
          "Do not use the service unlawfully, disrupt it, bypass limits, access another person's account, redistribute data in violation of source licenses, or present forecasts as guarantees or personal advice.",
          "We may suspend accounts or limit access for abuse, security risks, or breach of these terms.",
        ]},
        { heading: "Data and forecasts", paragraphs: [
          "Current Forex prices are daily reference rates, not live execution prices, and may be delayed or differ from broker and market prices. Forecasts are probabilistic estimates that can be wrong, and ranges do not guarantee outcomes.",
          "You are solely responsible for financial decisions and for verifying data with independent sources before acting.",
        ]},
        { heading: "Availability and changes", paragraphs: [
          "The service or its features may change or stop because of maintenance, provider limits, or failures. We do not guarantee continuous or error-free availability.",
          "We may update these terms effective on publication unless stated otherwise. Continued use means acceptance to the extent permitted by law.",
        ]},
        { heading: "Intellectual property", paragraphs: [
          "The Oscovia name, interface, text, and software belong to or are licensed by the operator. Market data remains subject to source rights and licenses. Use does not grant a right to copy or resell the service.",
        ]},
        { heading: "Liability", paragraphs: [
          "The service is provided as is and as available. To the extent permitted by law, the operator is not liable for trading losses, decisions based on forecasts, or interrupted data or notifications.",
          "Nothing excludes liability that cannot legally be excluded or limits mandatory consumer rights.",
        ]},
        { heading: "Termination and law", paragraphs: [
          "You may delete your account at any time in the Account section. We may end the service or an account for breach or product closure, with reasonable notice where possible.",
          "The operator will specify governing law and dispute venue before public launch based on its operating location and audience, without affecting mandatory consumer rights.",
        ]},
      ],
    },
    disclaimer: {
      title: "Financial Disclaimer",
      intro: "Oscovia is a probabilistic analysis and education tool, not financial, investment, tax, or legal advice.",
      sections: [
        { heading: "Not a recommendation", paragraphs: [
          "Up, down, or probability-up labels are not buy, sell, or hold recommendations. Oscovia does not know your goals, finances, or loss capacity.",
          "Consult a licensed professional in your country before important financial decisions.",
        ]},
        { heading: "Data limits", paragraphs: [
          "Forex prices in the first version are daily ECB reference rates via Frankfurter, not Bid, Ask, or live execution prices. Broker prices may differ materially.",
          "The stock module is inactive and shows no stock prices or forecasts in this version.",
        ]},
        { heading: "Forecast uncertainty", paragraphs: [
          "Ranges and probabilities are estimates from past data and statistical models. Historical performance or coverage does not guarantee future results. Prices may fall outside the range, and market relationships can change suddenly because of news, liquidity, or unexpected events.",
          "Model confidence describes calibration quality and model agreement, not the probability of profit. High risk means wider possible movement and uncertainty.",
        ]},
        { heading: "Trading risk", paragraphs: [
          "Currency, stock, and leveraged trading can cause rapid and substantial losses, potentially exceeding the amount invested for some products. Do not trade money you cannot afford to lose.",
          "Alerts may be delayed or fail because of daily data updates, networks, device settings, or notification providers. Do not rely on them alone for risk management.",
        ]},
      ],
    },
    cookies: {
      title: "Cookies and Local Storage",
      intro: "Oscovia uses storage necessary for accounts, preferences, and offline use. It currently uses no advertising or marketing-analytics cookies.",
      sections: [
        { heading: "Session cookie", paragraphs: [
          "When you sign in, an HttpOnly cookie named oscovia_session keeps the secure session for up to 30 days or until sign-out. Account features do not work without it.",
        ]},
        { heading: "Local storage", paragraphs: [
          "The browser stores language and theme and, for guests, the local watchlist and alerts. This data stays on your device until you delete it in browser settings or change it in the app.",
        ]},
        { heading: "PWA cache", paragraphs: [
          "The service worker caches the app shell and the latest pages or market data for offline display. The app shows the latest rate date so old data does not appear live.",
        ]},
        { heading: "Controls", paragraphs: [
          "You can delete cookies, local storage, and site cache in browser settings, but this may sign you out and remove guest preferences and local data.",
          "If analytics or advertising are added later, this page and any legally required consent mechanism will be updated before activation.",
        ]},
      ],
    },
  },
  fr: {
    privacy: {
      title: "Politique de confidentialité",
      intro: "Cette politique explique quelles données Oscovia traite dans sa première version, pourquoi, et comment les utilisateurs peuvent les contrôler.",
      sections: [
        { heading: "Données collectées", paragraphs: [
          "Lors de la création d'un compte, nous collectons le nom affiché, l'e-mail, l'empreinte du mot de passe, l'état de vérification et les préférences de langue et de thème. Le mot de passe original n'est jamais conservé.",
          "Pour les utilisateurs vérifiés, nous pouvons conserver le suivi, les alertes, les abonnements aux notifications du navigateur et l'historique des alertes. Les données invitées restent sur l'appareil.",
          "Les systèmes d'hébergement et de sécurité peuvent traiter les données techniques nécessaires, comme l'adresse IP, l'heure, le navigateur et les journaux d'erreurs, selon l'hébergeur final.",
        ]},
        { heading: "Finalités", paragraphs: [
          "Nous utilisons les données pour gérer les comptes, vérifier l'e-mail, réinitialiser le mot de passe, synchroniser les réglages, évaluer les alertes, envoyer les notifications demandées et protéger le service.",
          "Nous ne vendons pas de données personnelles. La version actuelle ne contient ni publicité, ni analyse marketing, ni suivi intersites.",
        ]},
        { heading: "Prestataires", paragraphs: [
          "Les taux Forex quotidiens proviennent de Frankfurter avec les données de référence de la BCE. Nous n'envoyons pas vos données de compte au fournisseur de prix pour afficher le marché.",
          "En production, l'hébergement, la base de données, l'e-mail transactionnel et les notifications peuvent traiter les données uniquement pour fournir le service. Leurs noms et politiques devront être ajoutés avant le lancement public.",
        ]},
        { heading: "Conservation et suppression", paragraphs: [
          "Les données du compte sont conservées tant qu'il existe. Les liens de vérification expirent après 24 heures et ceux de réinitialisation après 1 heure; seules leurs empreintes sont conservées. Les sessions expirent après 30 jours, à la déconnexion ou après changement du mot de passe.",
          "Vous pouvez supprimer votre compte dans la section Compte. Les données, sessions, suivis, alertes et abonnements sont retirés de la base active, sous réserve du cycle de sauvegarde de l'exploitant.",
          "L'historique des prévisions publiées n'est pas lié à un utilisateur et sert à mesurer le modèle de façon transparente.",
        ]},
        { heading: "Sécurité", paragraphs: [
          "Les mots de passe sont hachés avec scrypt et un sel unique. Les sessions et jetons sont conservés sous forme d'empreintes et le cookie de session est HttpOnly. Aucun stockage n'est absolument sûr; protégez votre e-mail, votre appareil et votre mot de passe.",
        ]},
        { heading: "Vos droits", paragraphs: [
          "Selon la loi applicable, vous pouvez demander l'accès, la rectification, la suppression, l'opposition ou la limitation du traitement. Une vérification d'identité peut être nécessaire.",
          "Vous pouvez désactiver les notifications dans l'appareil et supprimer les données locales invitées dans le navigateur.",
        ]},
        { heading: "Enfants et transferts internationaux", paragraphs: [
          "Oscovia ne s'adresse pas aux enfants. Ne créez pas de compte si vous n'avez pas l'âge légal pour les services d'information financière dans votre pays, et en tout cas si vous avez moins de 18 ans sauf autorisation locale contraire.",
          "Les données peuvent être traitées dans le pays de l'hébergeur ou des prestataires, où les lois peuvent différer. Les lieux finaux seront précisés avant le lancement.",
        ]},
        { heading: "Modifications et contact", paragraphs: [
          "La date d'entrée en vigueur sera mise à jour en cas de modification et les changements importants seront annoncés dans le service ou par e-mail si nécessaire. Utilisez l'e-mail indiqué ci-dessus pour les demandes de confidentialité.",
        ]},
      ],
    },
    terms: {
      title: "Conditions d'utilisation",
      intro: "En utilisant Oscovia, vous acceptez ces conditions. Sinon, n'utilisez pas le service et ne créez pas de compte.",
      sections: [
        { heading: "Nature du service", paragraphs: [
          "Oscovia est un outil d'information affichant des taux Forex quotidiens de référence, des prévisions statistiques probabilistes, des fourchettes et des indicateurs de risque. Le module actions est inactif dans la première version.",
          "Ce n'est ni un courtier ni une plateforme de trading; il n'exécute pas d'ordres et ne détient ni fonds ni actifs.",
        ]},
        { heading: "Compte et éligibilité", paragraphs: [
          "Vous devez pouvoir légalement accepter ces conditions, fournir des informations exactes, protéger votre mot de passe et signaler toute utilisation non autorisée suspectée.",
          "La synchronisation, les alertes serveur et les notifications peuvent exiger la vérification de l'e-mail.",
        ]},
        { heading: "Utilisation acceptable", paragraphs: [
          "N'utilisez pas le service illégalement, ne le perturbez pas, ne contournez pas ses limites, n'accédez pas au compte d'autrui, ne redistribuez pas les données contrairement aux licences et ne présentez pas les prévisions comme des garanties ou conseils personnels.",
          "Nous pouvons suspendre un compte ou limiter l'accès en cas d'abus, de risque de sécurité ou de violation.",
        ]},
        { heading: "Données et prévisions", paragraphs: [
          "Les prix Forex actuels sont des taux quotidiens de référence, pas des prix d'exécution en direct; ils peuvent être retardés ou différer des prix des courtiers. Les prévisions peuvent être fausses et les fourchettes ne garantissent aucun résultat.",
          "Vous êtes seul responsable de vos décisions financières et de la vérification des données auprès de sources indépendantes.",
        ]},
        { heading: "Disponibilité et modifications", paragraphs: [
          "Le service ou ses fonctions peuvent changer ou s'arrêter pour maintenance, limites des prestataires ou pannes. Aucune disponibilité continue ou absence d'erreurs n'est garantie.",
          "Ces conditions peuvent être mises à jour dès leur publication sauf indication contraire. La poursuite de l'utilisation vaut acceptation dans la mesure permise par la loi.",
        ]},
        { heading: "Propriété intellectuelle", paragraphs: [
          "Le nom, l'interface, les textes et le logiciel Oscovia appartiennent à l'exploitant ou lui sont concédés. Les données de marché restent soumises aux droits de leurs sources. L'utilisation ne permet ni copie ni revente du service.",
        ]},
        { heading: "Responsabilité", paragraphs: [
          "Le service est fourni en l'état et selon disponibilité. Dans la mesure permise par la loi, l'exploitant n'est pas responsable des pertes de trading, des décisions fondées sur les prévisions ou des interruptions de données ou notifications.",
          "Rien n'exclut une responsabilité légalement impossible à exclure ni ne limite les droits impératifs des consommateurs.",
        ]},
        { heading: "Résiliation et droit applicable", paragraphs: [
          "Vous pouvez supprimer votre compte à tout moment. Nous pouvons mettre fin au service ou à un compte en cas de violation ou de fermeture du produit, avec un préavis raisonnable si possible.",
          "L'exploitant précisera le droit applicable et le lieu des litiges avant le lancement public selon son lieu d'exploitation et son public, sans affecter les droits impératifs des consommateurs.",
        ]},
      ],
    },
    disclaimer: {
      title: "Avertissement financier",
      intro: "Oscovia est un outil d'analyse probabiliste et d'éducation, pas un conseil financier, d'investissement, fiscal ou juridique.",
      sections: [
        { heading: "Pas une recommandation", paragraphs: [
          "Hausse, baisse ou probabilité de hausse ne constituent pas une recommandation d'achat, de vente ou de conservation. Oscovia ne connaît ni vos objectifs, ni vos finances, ni votre capacité de perte.",
          "Consultez un professionnel agréé dans votre pays avant toute décision financière importante.",
        ]},
        { heading: "Limites des données", paragraphs: [
          "Les prix Forex de la première version sont des taux quotidiens de référence de la BCE via Frankfurter, pas des prix Bid, Ask ou d'exécution en direct. Les prix des courtiers peuvent différer sensiblement.",
          "Le module actions est inactif et n'affiche ni prix ni prévisions d'actions dans cette version.",
        ]},
        { heading: "Incertitude des prévisions", paragraphs: [
          "Fourchettes et probabilités sont estimées à partir du passé et de modèles statistiques. Les performances ou couvertures historiques ne garantissent pas l'avenir. Les prix peuvent sortir de la fourchette et les relations de marché changer soudainement.",
          "La confiance du modèle décrit la calibration et l'accord des modèles, pas la probabilité de profit. Un risque élevé signifie un mouvement possible plus large et davantage d'incertitude.",
        ]},
        { heading: "Risques de trading", paragraphs: [
          "Le trading de devises, d'actions et avec levier peut entraîner des pertes rapides et importantes, parfois supérieures au montant investi pour certains produits. Ne risquez pas d'argent que vous ne pouvez pas perdre.",
          "Les alertes peuvent être retardées ou échouer à cause des données quotidiennes, du réseau, de l'appareil ou du fournisseur. Ne vous y fiez pas seules pour gérer le risque.",
        ]},
      ],
    },
    cookies: {
      title: "Cookies et stockage local",
      intro: "Oscovia utilise le stockage nécessaire aux comptes, préférences et mode hors ligne. Il n'utilise actuellement ni cookies publicitaires ni analyse marketing.",
      sections: [
        { heading: "Cookie de session", paragraphs: [
          "Après connexion, un cookie HttpOnly nommé oscovia_session conserve la session sécurisée jusqu'à 30 jours ou la déconnexion. Les fonctions du compte ne marchent pas sans lui.",
        ]},
        { heading: "Stockage local", paragraphs: [
          "Le navigateur conserve la langue et le thème et, pour les invités, le suivi et les alertes locales. Ces données restent sur l'appareil jusqu'à leur suppression ou modification.",
        ]},
        { heading: "Cache PWA", paragraphs: [
          "Le service worker conserve la structure de l'application et les dernières pages ou données pour l'affichage hors ligne. La date du dernier taux est affichée pour ne pas faire paraître les anciennes données en direct.",
        ]},
        { heading: "Contrôles", paragraphs: [
          "Vous pouvez supprimer cookies, stockage local et cache dans le navigateur, mais cela peut vous déconnecter et effacer les préférences et données invitées.",
          "Si une analyse ou publicité est ajoutée, cette page et le consentement légalement requis seront mis à jour avant activation.",
        ]},
      ],
    },
  },
};
