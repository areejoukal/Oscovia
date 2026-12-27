// واجهة Oscovia التفاعلية للنسخة الأولى.
// تبدأ بتسجيل الدخول أو إنشاء الحساب، ثم صفحة ترحيب وإعداد أولي، وبعدها أقسام التطبيق.
"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { dictionary } from "@/lib/i18n";
import type { AssetSnapshot, Horizon, Locale, MarketSnapshot } from "@/lib/types";

type Section = "market" | "watchlist" | "forecasts" | "learn" | "account";
type MarketTab = "forex" | "stocks";
type AppStage = "checking" | "auth" | "welcome" | "app";

interface LocalAlert {
  id: string;
  assetId: string;
  symbol: string;
  type?: "price" | "range" | "direction" | "risk";
  operator: string;
  value: number;
  horizon?: number;
  server?: boolean;
}

interface PublishedForecast {
  id: string;
  asset_id: string;
  symbol: string;
  horizon: number;
  issued_for_rate_date: string;
  target_date: string;
  p10: number;
  p50: number;
  p90: number;
  probability_up: number;
  direction: string;
  risk: string;
  model: string;
  actual_value: number | null;
  inside_range: number | null;
  p50_error_percent: number | null;
  evaluated_at: string | null;
}

interface AccountUser {
  id: string;
  email: string;
  displayName: string;
  locale: Locale;
  theme: "light" | "dark";
  emailVerified: boolean;
  timezone: string;
  plan: string;
  notificationEmailEnabled: boolean;
  notificationPushEnabled: boolean;
}

/** قراءة قائمة المتابعة المحلية مع رفض أي شكل تالف أو قيم مكررة. */
function parseStoredWatchlist(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length <= 64))]
      : [];
  } catch {
    return [];
  }
}

/** قراءة التنبيهات المحلية مع التحقق من الحقول الأساسية قبل عرضها. */
function parseStoredAlerts(value: string | null): LocalAlert[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LocalAlert => {
      if (!item || typeof item !== "object") return false;
      const alert = item as Record<string, unknown>;
      return typeof alert.id === "string" && typeof alert.assetId === "string"
        && typeof alert.symbol === "string" && typeof alert.operator === "string"
        && typeof alert.value === "number" && Number.isFinite(alert.value);
    }).slice(0, 50);
  } catch {
    return [];
  }
}

/** طلب JSON بمهلة واضحة حتى لا تبقى الواجهة معلقة عند بطء الشبكة. */
async function requestJson(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(15_000) });
}

/** تنسيق السعر بعدد خانات مناسب لحجم الزوج دون تغيير القيمة. */
function formatPrice(value: number, locale: Locale): string {
  const digits = value >= 50 ? 3 : value >= 5 ? 4 : 5;
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** تنسيق النسبة المئوية مع إشارة واضحة للاتجاه. */
function formatPercent(value: number, locale: Locale): string {
  return `${value > 0 ? "+" : ""}${new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;
}

/** رسم تاريخي بسيط مع خط توقع متقطع ونطاق نهاية الأفق. */
function ForecastChart({ snapshot, horizon, locale }: { snapshot: AssetSnapshot; horizon: Horizon; locale: Locale }) {
  const forecast = snapshot.forecasts.find((item) => item.horizon === horizon)!;
  const history = snapshot.history.slice(-90);
  const values = [...history.map((point) => point.value), forecast.p10, forecast.p90];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min) * 0.08 || max * 0.01;
  const y = (value: number) => 190 - ((value - (min - padding)) / (max - min + padding * 2)) * 160;
  const historyPoints = history
    .map((point, index) => `${20 + (index / Math.max(history.length - 1, 1)) * 500},${y(point.value)}`)
    .join(" ");
  const lastX = 520;
  const forecastX = 610;
  const t = dictionary[locale];
  const shortDate = (date?: string) => date ? date.slice(5) : "";
  return (
    <svg className="chart" viewBox="0 0 640 220" role="img" aria-labelledby="forecast-chart-title forecast-chart-desc">
      <title id="forecast-chart-title">{`${snapshot.asset.symbol} · ${horizon}d`}</title>
      <desc id="forecast-chart-desc">
        {`${t.latestRate} ${formatPrice(snapshot.latest.value, locale)} (${snapshot.latest.date}). ${t.range80}: ${formatPrice(forecast.p10, locale)}–${formatPrice(forecast.p90, locale)}. P50 ${formatPrice(forecast.p50, locale)} (${forecast.targetDate}).`}
      </desc>
      <line x1="20" y1="190" x2="620" y2="190" className="chart-axis" />
      <line x1={lastX} y1="20" x2={lastX} y2="190" className="chart-divider" />
      <polygon
        points={`${lastX},${y(snapshot.latest.value)} ${forecastX},${y(forecast.p90)} ${forecastX},${y(forecast.p10)}`}
        className="chart-range"
      />
      <polyline points={historyPoints} className="chart-history" />
      <line x1={lastX} y1={y(snapshot.latest.value)} x2={forecastX} y2={y(forecast.p50)} className="chart-forecast" />
      <circle cx={lastX} cy={y(snapshot.latest.value)} r="5" className="chart-current" />
      <circle cx={forecastX} cy={y(forecast.p50)} r="6" className="chart-end" />
      <text x="20" y="34">{max.toFixed(4)}</text>
      <text x="20" y="184">{min.toFixed(4)}</text>
      <text x="20" y="212">{shortDate(history[0]?.date)}</text>
      <text x="470" y="212">{shortDate(snapshot.latest.date)}</text>
      <text x="560" y="212">{shortDate(forecast.targetDate)}</text>
    </svg>
  );
}

/** بطاقة أصل قابلة للمقارنة تعرض السعر والنطاق والاحتمال والمخاطرة. */
function AssetCard({
  snapshot,
  horizon,
  locale,
  watched,
  onSelect,
  onToggleWatch,
}: {
  snapshot: AssetSnapshot;
  horizon: Horizon;
  locale: Locale;
  watched: boolean;
  onSelect: () => void;
  onToggleWatch: () => void;
}) {
  const t = dictionary[locale];
  const forecast = snapshot.forecasts.find((item) => item.horizon === horizon)!;
  const directionLabel = forecast.direction === "up" ? t.up : forecast.direction === "down" ? t.down : t.neutral;
  return (
    <article className="asset-card">
      <div className="asset-head">
        <button type="button" className="asset-title" onClick={onSelect} aria-label={`${t.details}: ${snapshot.asset.symbol}`}>
          <strong dir="ltr">{snapshot.asset.symbol}</strong>
          <span>{snapshot.asset.names[locale]}</span>
        </button>
        <button type="button" className="icon-button" onClick={onToggleWatch} aria-pressed={watched} aria-label={`${watched ? t.removeWatch : t.addWatch}: ${snapshot.asset.symbol}`}>
          {watched ? "★" : "☆"}
        </button>
      </div>
      <div className="price-row" dir="ltr">
        <strong>{formatPrice(snapshot.latest.value, locale)}</strong>
        <span className={snapshot.changePercent >= 0 ? "positive" : "negative"}>
          {snapshot.changePercent >= 0 ? "▲" : "▼"} {formatPercent(snapshot.changePercent, locale)}
        </span>
      </div>
      <div className="metric-grid">
        <div><span>{t.range80}</span><strong dir="ltr">{formatPrice(forecast.p10, locale)} – {formatPrice(forecast.p90, locale)}</strong></div>
        <div><span>{t.probabilityUp}</span><strong>{Math.round(forecast.probabilityUp * 100)}%</strong></div>
        <div><span>{t.risk}</span><strong>{t[forecast.risk]}</strong></div>
        <div><span>{directionLabel}</span><strong dir="ltr">P50 {formatPrice(forecast.p50, locale)}</strong></div>
      </div>
      <button type="button" className="secondary-button" onClick={onSelect} aria-label={`${t.details}: ${snapshot.asset.symbol}`}>{t.details}</button>
    </article>
  );
}

/** التطبيق الرئيسي مع التنقل الخماسي واللغة والمظهر والحالة المحلية. */
export default function OscoviaApp({ initialSnapshot }: { initialSnapshot: MarketSnapshot }) {
  const [locale, setLocale] = useState<Locale>("ar");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [section, setSection] = useState<Section>("market");
  const [marketTab, setMarketTab] = useState<MarketTab>("forex");
  const [horizon, setHorizon] = useState<Horizon>(5);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(initialSnapshot.forex[0]?.asset.id);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<LocalAlert[]>([]);
  const [alertOperator, setAlertOperator] = useState<"above" | "below">("above");
  const [alertValue, setAlertValue] = useState("");
  const [online, setOnline] = useState(true);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [appStage, setAppStage] = useState<AppStage>("checking");
  const [welcomeKind, setWelcomeKind] = useState<"new" | "returning">("new");
  const [emailDeliveryFailed, setEmailDeliveryFailed] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [pushMessage, setPushMessage] = useState("");
  const [sortBy, setSortBy] = useState<"symbol" | "change" | "probability" | "risk">("symbol");
  const [alertType, setAlertType] = useState<"price" | "range" | "direction" | "risk">("price");
  const [alertCondition, setAlertCondition] = useState("above");
  const [published, setPublished] = useState<PublishedForecast[]>([]);
  const [historyStatus, setHistoryStatus] = useState<"all" | "pending" | "completed">("all");
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [adminStatus, setAdminStatus] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [historyAsset, setHistoryAsset] = useState("all");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [accountMessage, setAccountMessage] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [historyState, setHistoryState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [installDismissed, setInstallDismissed] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [alertError, setAlertError] = useState("");
  const detailHeadingRef = useRef<HTMLHeadingElement>(null);
  const sectionHeadingRef = useRef<HTMLHeadingElement>(null);
  const authHeadingRef = useRef<HTMLHeadingElement>(null);
  const welcomeHeadingRef = useRef<HTMLHeadingElement>(null);
  const t = dictionary[locale];

  // استعادة تفضيلات الجهاز فقط؛ لا ترسل هذه البيانات إلى الخادم في هذه المرحلة.
  useEffect(() => {
    const savedLocale = localStorage.getItem("oscovia-locale") as Locale | null;
    const savedTheme = localStorage.getItem("oscovia-theme") as "light" | "dark" | null;
    if (savedLocale && ["ar", "en", "fr"].includes(savedLocale)) setLocale(savedLocale);
    if (savedTheme) setTheme(savedTheme);
    setWatchlist(parseStoredWatchlist(localStorage.getItem("oscovia-watchlist")));
    setAlerts(parseStoredAlerts(localStorage.getItem("oscovia-alerts")));
    const hashSection = location.hash.replace("#", "") as Section;
    if (["market", "watchlist", "forecasts", "learn", "account"].includes(hashSection)) {
      setSection(hashSection);
    }
    requestJson("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("session-check-failed");
        return response.json();
      })
      .then((data) => {
        if (!data.user) {
          setAppStage("auth");
          return;
        }
        setUser(data.user);
        setLocale(data.user.locale);
        setTheme(data.user.theme);
        const serverWatchlist = Array.isArray(data.watchlist) ? data.watchlist : [];
        const localWatchlist = parseStoredWatchlist(localStorage.getItem("oscovia-watchlist"));
        const mergedWatchlist = [...new Set([...serverWatchlist, ...localWatchlist])];
        setWatchlist(mergedWatchlist);
        if (data.user.emailVerified && mergedWatchlist.length > serverWatchlist.length) {
          requestJson("/api/watchlist", {
            method: "PUT", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ watchlist: mergedWatchlist }),
          }).catch(() => undefined);
        }
        setAlerts((data.alerts ?? []).map((alert: { id: string; assetId: string; symbol: string; type: "price" | "range" | "direction" | "risk"; operator: string; threshold: number; horizon: number }) => ({
          id: alert.id, assetId: alert.assetId, symbol: alert.symbol, type: alert.type,
          operator: alert.operator, value: alert.threshold, horizon: alert.horizon, server: true,
        })));
        setWelcomeKind("returning");
        setAppStage(sessionStorage.getItem(`oscovia-welcomed-${data.user.id}`) === "true" ? "app" : "welcome");
      })
      .catch(() => setAppStage("auth"));
    const beforeInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener("beforeinstallprompt", beforeInstall);
    const updateOnline = () => setOnline(navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) setUpdateAvailable(true);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) setUpdateAvailable(true);
          });
        });
      }).catch(() => undefined);
    }
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("beforeinstallprompt", beforeInstall);
    };
  }, []);

  // مزامنة اتجاه الصفحة والمظهر مع اختيارات المستخدم.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("oscovia-locale", locale);
    localStorage.setItem("oscovia-theme", theme);
    if (user) {
      requestJson("/api/auth/me", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, theme }),
      }).catch(() => undefined);
    }
  }, [locale, theme, user]);

  // نقل التركيز إلى عنوان شاشة الدخول أو الترحيب عند انتقال مرحلة التطبيق.
  useEffect(() => {
    if (appStage === "auth") authHeadingRef.current?.focus({ preventScroll: true });
    if (appStage === "welcome") welcomeHeadingRef.current?.focus({ preventScroll: true });
  }, [appStage, authMode]);

  // تحميل السجل والإدارة عند الحاجة فقط يخفف فتح السوق على الهاتف.
  useEffect(() => {
    if (section !== "forecasts" || historyState !== "idle") return;
    setHistoryState("loading");
    requestJson("/api/forecasts/history")
      .then(async (response) => {
        if (!response.ok) throw new Error("history-failed");
        const data = await response.json();
        setPublished(Array.isArray(data.forecasts) ? data.forecasts : []);
        setHistoryState("ready");
      })
      .catch(() => setHistoryState("error"));
  }, [section, historyState]);

  useEffect(() => {
    if (section !== "account" || !user) return;
    requestJson("/api/admin/status")
      .then((response) => setIsAdmin(response.ok))
      .catch(() => setIsAdmin(false));
  }, [section, user]);

  /** تنقل يزامن الرابط وينقل التركيز إلى عنوان القسم لقارئ الشاشة ولوحة المفاتيح. */
  function navigateSection(nextSection: Section) {
    setSection(nextSection);
    history.replaceState(null, "", `#${nextSection}`);
    requestAnimationFrame(() => sectionHeadingRef.current?.focus({ preventScroll: true }));
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  /** اختيار زوج مع إظهار التفاصيل فورا بدل تغيير صامت أسفل القائمة. */
  function selectAsset(assetId: string) {
    setSelectedId(assetId);
    requestAnimationFrame(() => {
      detailHeadingRef.current?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
      detailHeadingRef.current?.focus({ preventScroll: true });
    });
  }

  const selected = initialSnapshot.forex.find((item) => item.asset.id === selectedId) ?? initialSnapshot.forex[0];
  const selectedForecast = selected.forecasts.find((item) => item.horizon === horizon)!;
  const filtered = useMemo(() => {
    const items = initialSnapshot.forex.filter((item) =>
      `${item.asset.symbol} ${item.asset.names.ar} ${item.asset.names.en} ${item.asset.names.fr}`
        .toLowerCase().includes(query.trim().toLowerCase()),
    );
    const forecastOf = (item: AssetSnapshot) => item.forecasts.find((forecast) => forecast.horizon === horizon)!;
    const riskRank = { low: 1, medium: 2, high: 3 } as const;
    return [...items].sort((a, b) => {
      if (sortBy === "change") return b.changePercent - a.changePercent;
      if (sortBy === "probability") return forecastOf(b).probabilityUp - forecastOf(a).probabilityUp;
      if (sortBy === "risk") return riskRank[forecastOf(b).risk] - riskRank[forecastOf(a).risk];
      return a.asset.symbol.localeCompare(b.asset.symbol);
    });
  }, [initialSnapshot.forex, query, sortBy, horizon]);
  const watchedAssets = initialSnapshot.forex.filter((item) => watchlist.includes(item.asset.id));

  /** تبديل أصل في المتابعة مع تراجع واضح إذا رفض الخادم الحفظ. */
  async function toggleWatch(assetId: string) {
    const previous = watchlist;
    const next = watchlist.includes(assetId) ? watchlist.filter((id) => id !== assetId) : [...watchlist, assetId];
    setWatchlist(next);
    setStatusMessage("");
    if (!user || !user.emailVerified) {
      localStorage.setItem("oscovia-watchlist", JSON.stringify(next));
      setStatusMessage(t.saved);
      return;
    }
    setBusyAction(`watch-${assetId}`);
    try {
      const response = await requestJson("/api/watchlist", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watchlist: next }),
      });
      if (!response.ok) throw new Error("watchlist-save-failed");
      setStatusMessage(t.saved);
    } catch {
      setWatchlist(previous);
      setStatusMessage(t.actionFailed);
    } finally {
      setBusyAction(null);
    }
  }

  /** حفظ تنبيه خادمي للمستخدم المسجل أو محلي للزائر بعد التحقق من القيمة. */
  async function saveAlert(event: FormEvent) {
    event.preventDefault();
    const value = alertType === "price" ? Number(alertValue.replace(",", ".")) : 0;
    if (alertType === "price" && (!Number.isFinite(value) || value <= 0 || value > 1_000_000)) {
      setAlertError(t.invalidAlertValue);
      return;
    }
    setAlertError("");
    setBusyAction("save-alert");
    try {
      if (user?.emailVerified) {
        const response = await requestJson("/api/alerts", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId: selected.asset.id, type: alertType, operator: alertCondition, threshold: value, horizon }),
        });
        if (!response.ok) throw new Error("alert-save-failed");
        const data = await response.json();
        setAlerts([{ id: data.alert.id, assetId: data.alert.assetId, symbol: data.alert.symbol, type: data.alert.type,
          operator: data.alert.operator, value: data.alert.threshold, horizon: data.alert.horizon, server: true }, ...alerts]);
      } else {
        const next = [
          ...alerts,
          { id: crypto.randomUUID(), assetId: selected.asset.id, symbol: selected.asset.symbol, type: alertType, operator: alertCondition, value, horizon },
        ];
        setAlerts(next);
        localStorage.setItem("oscovia-alerts", JSON.stringify(next));
      }
      setAlertValue("");
      setStatusMessage(t.saved);
    } catch {
      setAlertError(t.actionFailed);
    } finally {
      setBusyAction(null);
    }
  }

  /** حذف تنبيه محلي أو خادمي من قائمة المستخدم. */
  async function removeAlert(alert: LocalAlert) {
    const previous = alerts;
    setBusyAction(`delete-alert-${alert.id}`);
    try {
      if (user && alert.server) {
        const response = await requestJson(`/api/alerts?id=${encodeURIComponent(alert.id)}`, { method: "DELETE" });
        if (!response.ok) throw new Error("alert-delete-failed");
      }
      const next = alerts.filter((item) => item.id !== alert.id);
      setAlerts(next);
      if (!user || !user.emailVerified) localStorage.setItem("oscovia-alerts", JSON.stringify(next));
      setStatusMessage(t.saved);
    } catch {
      setAlerts(previous);
      setStatusMessage(t.actionFailed);
    } finally {
      setBusyAction(null);
    }
  }

  /** إرسال نموذج الدخول أو التسجيل ثم الانتقال إلى صفحة الترحيب. */
  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setAuthMessage("");
    if (authMode === "register" && !acceptedTerms) {
      setAuthMessage(t.acceptTermsError);
      return;
    }
    setBusyAction("auth");
    try {
      const response = await requestJson(authMode === "register" ? "/api/auth/register" : "/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: authName, email: authEmail, password: authPassword }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const errorCode = typeof data?.error === "string" ? data.error : "";
        if (errorCode === "email-already-used") setAuthMessage(t.emailAlreadyUsed);
        else if (errorCode === "invalid-credentials") setAuthMessage(t.invalidCredentials);
        else if (errorCode === "too-many-attempts") setAuthMessage(t.tooManyAttempts);
        else if (response.status >= 500) setAuthMessage(t.serviceUnavailable);
        else setAuthMessage(t.authError);
        return;
      }
      setUser(data.user);
      setLocale(data.user.locale);
      setTheme(data.user.theme);
      setAuthPassword("");
      setEmailDeliveryFailed(data.emailDelivery === "failed");
      const me = await requestJson("/api/auth/me").then((item) => item.json()).catch(() => null);
      if (me?.user) {
        const serverWatchlist = Array.isArray(me.watchlist) ? me.watchlist : [];
        const localWatchlist = parseStoredWatchlist(localStorage.getItem("oscovia-watchlist"));
        setWatchlist([...new Set([...serverWatchlist, ...localWatchlist])]);
        setAlerts((Array.isArray(me.alerts) ? me.alerts : []).map((alert: { id: string; assetId: string; symbol: string; type: "price" | "range" | "direction" | "risk"; operator: string; threshold: number; horizon: number }) => ({
          id: alert.id, assetId: alert.assetId, symbol: alert.symbol, type: alert.type,
          operator: alert.operator, value: alert.threshold, horizon: alert.horizon, server: true,
        })));
      }
      setWelcomeKind(authMode === "register" ? "new" : "returning");
      setSection("market");
      setAppStage("welcome");
      history.replaceState(null, "", "#welcome");
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch {
      setAuthMessage(t.serviceUnavailable);
    } finally {
      setBusyAction(null);
    }
  }

  /** إنهاء صفحة الترحيب وفتح قسم التطبيق المطلوب. */
  function enterApp(nextSection: Section = "market") {
    if (user) sessionStorage.setItem(`oscovia-welcomed-${user.id}`, "true");
    setAppStage("app");
    setSection(nextSection);
    history.replaceState(null, "", `#${nextSection}`);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      sectionHeadingRef.current?.focus({ preventScroll: true });
      window.setTimeout(() => window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }), 80);
    });
  }

  /** إنهاء الجلسة والعودة إلى البيانات المحلية دون حذفها. */
  async function signOut() {
    setBusyAction("sign-out");
    try {
      await requestJson("/api/auth/logout", { method: "POST" });
    } catch {
      // حتى عند تعذر الشبكة ننهي العرض المحلي، وتنتهي جلسة الخادم بوقتها الطبيعي.
    } finally {
      if (user) sessionStorage.removeItem(`oscovia-welcomed-${user.id}`);
      setUser(null);
      setWatchlist(parseStoredWatchlist(localStorage.getItem("oscovia-watchlist")));
      setAlerts(parseStoredAlerts(localStorage.getItem("oscovia-alerts")));
      setAuthMode("login");
      setSection("market");
      setAppStage("auth");
      history.replaceState(null, "", "#login");
      setBusyAction(null);
    }
  }

  /** طلب رابط تأكيد جديد للمستخدم المسجل غير المؤكد. */
  async function resendVerification() {
    setBusyAction("resend-verification");
    const response = await requestJson("/api/auth/resend-verification", { method: "POST" }).catch(() => null);
    setAuthMessage(response?.ok ? t.verificationSent : t.authError);
    setBusyAction(null);
  }

  /** تحويل مفتاح VAPID العام إلى الصيغة التي يطلبها المتصفح. */
  function vapidKeyToBytes(base64: string): ArrayBuffer {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(normalized);
    return Uint8Array.from([...raw].map((char) => char.charCodeAt(0))).buffer;
  }

  /** طلب إذن الإشعارات عند إجراء واضح من المستخدم وحفظ اشتراك الجهاز. */
  async function enableNotifications() {
    setBusyAction("notifications");
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) throw new Error("unsupported");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("denied");
      const keyData = await requestJson("/api/push/subscribe").then((response) => response.json());
      if (!keyData.publicKey) throw new Error("not-configured");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyToBytes(keyData.publicKey),
      });
      const response = await requestJson("/api/push/subscribe", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error("save-failed");
      setPushMessage(t.notificationsEnabled);
    } catch {
      setPushMessage(t.notificationsUnavailable);
    } finally {
      setBusyAction(null);
    }
  }

  /** حفظ إعدادات الحساب مع تراجع فوري ورسالة واضحة عند فشل الخادم. */
  async function savePreferences(nextUser: AccountUser) {
    if (!user) return;
    const previous = user;
    setUser(nextUser);
    setBusyAction("preferences");
    try {
      const response = await requestJson("/api/auth/me", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale, theme, timezone: nextUser.timezone, displayName: nextUser.displayName,
          notificationEmailEnabled: nextUser.notificationEmailEnabled,
          notificationPushEnabled: nextUser.notificationPushEnabled,
        }),
      });
      if (!response.ok) throw new Error("preferences-save-failed");
      setAccountMessage(t.saved);
    } catch {
      setUser(previous);
      setAccountMessage(t.actionFailed);
    } finally {
      setBusyAction(null);
    }
  }

  const navItems: { id: Section; label: string; icon: string }[] = [
    { id: "market", label: t.market, icon: "M4 16l4-6 4 3 5-8 3 4" },
    { id: "watchlist", label: t.watchlist, icon: "M6 4h12v16l-6-4-6 4z" },
    { id: "forecasts", label: t.forecasts, icon: "M4 18V6m0 12h16M8 15l3-4 3 2 4-6" },
    { id: "learn", label: t.learn, icon: "M5 5a2 2 0 012-2h12v16H7a2 2 0 00-2 2zM5 19a2 2 0 012-2h12" },
    { id: "account", label: t.account, icon: "M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0" },
  ];

  return (
    <div className={`app-shell ${appStage !== "app" ? "entry-shell" : ""}`}>
      <a className="skip-link" href="#main-content">{locale === "ar" ? "تخطي إلى المحتوى" : locale === "fr" ? "Aller au contenu" : "Skip to content"}</a>
      <header className="topbar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width="42" height="42" />
          <div><strong>Oscovia</strong><span>{t.tagline}</span></div>
        </div>
        <div className="top-actions">
          {user && appStage !== "auth" && appStage !== "checking" && (
            <button type="button" className="user-chip" onClick={() => appStage === "app" ? navigateSection("account") : enterApp("account")} aria-label={`${t.account}: ${user.displayName}`}>
              <span aria-hidden="true">{user.displayName.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}</span>
              <strong>{user.displayName}</strong>
            </button>
          )}
          <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} aria-label={t.language}>
            <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option>
          </select>
          <button type="button" className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-pressed={theme === "dark"} aria-label={`${t.theme}: ${theme === "light" ? t.light : t.dark}`}>
            {theme === "light" ? "☾" : "☀"}
          </button>
        </div>
      </header>

      <div aria-live="polite">
        {!online && <div className="notice" role="status">{t.offline}</div>}
        {updateAvailable && <div className="notice" role="status">{t.updateAvailable} <button type="button" className="text-button" onClick={() => location.reload()}>{t.reload}</button></div>}
        {appStage === "app" && installPrompt && !installDismissed && <div className="notice notice-actions" role="status">
          <button type="button" className="primary-button" onClick={async () => {
            const promptEvent = installPrompt as Event & { prompt: () => Promise<void> };
            await promptEvent.prompt(); setInstallPrompt(null);
          }}>{t.installApp}</button>
          <button type="button" className="text-button" onClick={() => setInstallDismissed(true)}>{t.dismiss}</button>
        </div>}
        {appStage === "app" && Date.now() - new Date(`${selected.latest.date}T00:00:00Z`).getTime() > 4 * 24 * 60 * 60 * 1000 &&
          <div className="notice" role="status">{t.staleData} {selected.latest.date}</div>}
        {statusMessage && <div className="notice" role="status">{statusMessage}</div>}
      </div>

      <main id="main-content">

        {appStage === "checking" && (
          <section className="session-check" role="status" aria-live="polite">
            <img src="/favicon.svg" alt="" width="72" height="72" />
            <strong>Oscovia</strong>
            <span className="session-spinner" aria-hidden="true" />
            <p>{t.checkingSession}</p>
          </section>
        )}

        {appStage === "auth" && (
          <section className="entry-layout">
            <div className="entry-intro">
              <p className="eyebrow">{t.dailyReference} · ECB / Frankfurter</p>
              <h1>{t.authIntroTitle}</h1>
              <p>{t.authIntroText}</p>
              <ul className="entry-benefits">
                {t.authBenefits.map((benefit) => <li key={benefit}><span aria-hidden="true">✓</span>{benefit}</li>)}
              </ul>
              <div className="source-box entry-preview">
                <span>{t.updated}: <bdi dir="ltr">{selected.latest.date}</bdi></span>
                <div className="hero-forecast">
                  <strong dir="ltr">{selected.asset.symbol}</strong>
                  <span dir="ltr">P50 {formatPrice(selectedForecast.p50, "en")}</span>
                  <span>{t.range80} <bdi dir="ltr">{formatPrice(selectedForecast.p10, "en")}–{formatPrice(selectedForecast.p90, "en")}</bdi></span>
                  <span>{t.probabilityUp} <bdi dir="ltr">{Math.round(selectedForecast.probabilityUp * 100)}%</bdi> · {t.risk} {t[selectedForecast.risk]}</span>
                </div>
              </div>
              <p className="hero-disclaimer">{t.disclaimer}</p>
            </div>

            <section className="panel auth-card" aria-labelledby="auth-title">
              <div className="auth-brand">
                <img src="/favicon.svg" alt="" width="48" height="48" />
                <div><strong>Oscovia</strong><span>{t.tagline}</span></div>
              </div>
              <h2 id="auth-title" ref={authHeadingRef} tabIndex={-1}>{authMode === "login" ? t.loginTitle : t.registerTitle}</h2>
              <p className="auth-intro-text">{authMode === "login" ? t.loginText : t.registerText}</p>
              <div className="segmented auth-tabs" aria-label={t.account}>
                <button type="button" className={authMode === "login" ? "active" : ""} aria-pressed={authMode === "login"} onClick={() => { setAuthMode("login"); setAuthMessage(""); history.replaceState(null, "", "#login"); }}>{t.signIn}</button>
                <button type="button" className={authMode === "register" ? "active" : ""} aria-pressed={authMode === "register"} onClick={() => { setAuthMode("register"); setAuthMessage(""); history.replaceState(null, "", "#register"); }}>{t.signUp}</button>
              </div>
              <form className="account-form entry-form" onSubmit={submitAuth}>
                {authMode === "register" && (
                  <label htmlFor="entry-name">{t.displayName}
                    <input id="entry-name" required minLength={2} maxLength={80} value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" placeholder={locale === "ar" ? "مثال: أريج عوكل" : locale === "fr" ? "Ex. Areej Oukal" : "e.g. Areej Oukal"} />
                  </label>
                )}
                <label htmlFor="entry-email">{t.email}
                  <input id="entry-email" required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" dir="ltr" placeholder="name@example.com" />
                </label>
                <div className="form-field"><label htmlFor="entry-password">{t.password}</label>
                  <span className="password-field">
                    <input id="entry-password" required minLength={10} maxLength={128} type={showPassword ? "text" : "password"} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "register" ? "new-password" : "current-password"} dir="ltr" aria-describedby={authMode === "register" ? "entry-password-hint" : undefined} />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword} aria-label={showPassword ? t.hidePassword : t.showPassword}>
                      {showPassword ? "◉" : "◎"}
                    </button>
                  </span>
                  {authMode === "register" && <small id="entry-password-hint">{t.passwordHint}</small>}
                </div>
                {authMode === "register" && (
                  <label className="check-label terms-check">
                    <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
                    <span>{t.acceptTerms} <a href="/terms" target="_blank" rel="noreferrer">{t.termsLink}</a> · <a href="/privacy" target="_blank" rel="noreferrer">{t.privacyLink}</a></span>
                  </label>
                )}
                {authMessage && <p className="form-error" role="alert">{authMessage}</p>}
                <button type="submit" className="primary-button auth-submit" disabled={busyAction === "auth"}>
                  {busyAction === "auth" ? t.working : authMode === "register" ? t.signUp : t.signIn}
                </button>
              </form>
              {authMode === "login" && <a className="account-link auth-forgot" href="/forgot-password">{t.forgotPassword}</a>}
              <p className="auth-switch">
                {authMode === "login" ? t.newToOscovia : t.alreadyHaveAccount}{" "}
                <button type="button" className="text-button" onClick={() => { const nextMode = authMode === "login" ? "register" : "login"; setAuthMode(nextMode); setAuthMessage(""); history.replaceState(null, "", `#${nextMode}`); }}>
                  {authMode === "login" ? t.signUp : t.signIn}
                </button>
              </p>
            </section>
          </section>
        )}

        {appStage === "welcome" && user && (
          <section className="welcome-layout">
            <div className="welcome-hero">
              <div className="welcome-avatar" aria-hidden="true">{user.displayName.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("")}</div>
              <p className="eyebrow">{t.accountReady}</p>
              <h1 ref={welcomeHeadingRef} tabIndex={-1}>{t.welcome}، {user.displayName}</h1>
              <p>{welcomeKind === "new" ? t.welcomeNewText : t.welcomeBackText}</p>
              <div className="welcome-status">
                <span dir="ltr">{user.email}</span>
                <strong>{user.emailVerified ? t.emailVerified : t.verifyEmailNotice}</strong>
                {!user.emailVerified && <span>{t.localUntilVerified}</span>}
                {emailDeliveryFailed && <span>{t.emailDeliveryFailed}</span>}
                {!user.emailVerified && (
                  <button type="button" className="hero-secondary" disabled={busyAction === "resend-verification"} onClick={resendVerification}>
                    {busyAction === "resend-verification" ? t.working : t.resendVerification}
                  </button>
                )}
                {authMessage && <span role="status">{authMessage}</span>}
              </div>
              <div className="welcome-stats">
                <div><strong>{watchlist.length}</strong><span>{t.watchlist}</span></div>
                <div><strong>{alerts.length}</strong><span>{t.createAlert}</span></div>
                <div><strong dir="ltr">{selected.latest.date}</strong><span>{t.updated}</span></div>
              </div>
            </div>

            <section className="panel onboarding-panel" aria-labelledby="onboarding-title">
              <h2 id="onboarding-title">{t.choosePairsTitle}</h2>
              <p>{t.choosePairsText}</p>
              <p className="selected-count" aria-live="polite"><strong>{watchlist.length}</strong> {t.selectedPairs}</p>
              <div className="pair-chip-grid">
                {initialSnapshot.forex.map((snapshot) => {
                  const watched = watchlist.includes(snapshot.asset.id);
                  return (
                    <button type="button" key={snapshot.asset.id} className={`pair-chip ${watched ? "selected" : ""}`} aria-pressed={watched} onClick={() => toggleWatch(snapshot.asset.id)}>
                      <span dir="ltr">{snapshot.asset.symbol}</span>
                      <small>{snapshot.asset.names[locale]}</small>
                      <i aria-hidden="true">{watched ? "✓" : "+"}</i>
                    </button>
                  );
                })}
              </div>
              <ol className="onboarding-steps">
                {t.onboardingSteps.map(([title, text], index) => (
                  <li key={title}><span>{index + 1}</span><div><strong>{title}</strong><p>{text}</p></div></li>
                ))}
              </ol>
              <div className="welcome-actions">
                <button type="button" className="primary-button" onClick={() => enterApp("market")}>{t.startUsing}</button>
                <button type="button" className="secondary-button" onClick={() => { enterApp("market"); window.setTimeout(() => selectAsset(watchlist[0] ?? selected.asset.id), 80); }}>{t.createFirstAlert}</button>
                <button type="button" className="text-button" onClick={() => enterApp("forecasts")}>{t.reviewForecasts}</button>
              </div>
            </section>
          </section>
        )}

        {appStage === "app" && section === "market" && (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">{t.dailyReference} · ECB / Frankfurter</p>
                <h1>{t.heroTitle}</h1>
                <p>{t.heroText}</p>
                <div className="hero-actions">
                  <a className="primary-button hero-cta" href="#market-list">{t.heroCta}</a>
                  <button type="button" className="hero-secondary" onClick={() => navigateSection("account")}>{user ? t.account : t.heroAccountCta}</button>
                </div>
                <ul className="trust-list">{t.trustItems.map((item) => <li key={item}>{item}</li>)}</ul>
                <p className="hero-disclaimer">{t.disclaimer}</p>
              </div>
              <div className="source-box">
                <span>{t.source}</span><strong>{initialSnapshot.source}</strong>
                <span>{t.updated}: {selected.latest.date}</span>
                <div className="hero-forecast" dir="ltr">
                  <strong>{selected.asset.symbol}</strong>
                  <span>P50 {formatPrice(selectedForecast.p50, "en")}</span>
                  <span>{t.range80} {formatPrice(selectedForecast.p10, "en")}–{formatPrice(selectedForecast.p90, "en")}</span>
                  <span>{t.probabilityUp} {Math.round(selectedForecast.probabilityUp * 100)}% · {t.risk} {t[selectedForecast.risk]}</span>
                </div>
              </div>
            </section>

            <div className="tabs" aria-label={t.market}>
              <button type="button" className={marketTab === "forex" ? "active" : ""} aria-pressed={marketTab === "forex"} onClick={() => setMarketTab("forex")}>{t.forex}</button>
              <button type="button" className={marketTab === "stocks" ? "active" : ""} aria-pressed={marketTab === "stocks"} onClick={() => setMarketTab("stocks")}>{t.stocks}</button>
            </div>

            {marketTab === "stocks" ? (
              <section className="panel stocks-panel">
                <h2>{t.stocksSoon}</h2><p>{t.stocksReason}</p>
                <h3>{t.plannedStocks}</h3>
                <div className="symbol-cloud" dir="ltr">{initialSnapshot.stocks.symbols.map((symbol) => <span key={symbol}>{symbol}</span>)}</div>
              </section>
            ) : (
              <>
                <div className="controls" id="market-list">
                  <label className="search-field"><span className="sr-only">{t.search}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} autoComplete="off" /></label>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label={t.sort}>
                    <option value="symbol">{t.sortSymbol}</option>
                    <option value="change">{t.sortChange}</option>
                    <option value="probability">{t.sortProbability}</option>
                    <option value="risk">{t.sortRisk}</option>
                  </select>
                  <div className="segmented">
                    {([1, 5, 21] as Horizon[]).map((item) => (
                      <button type="button" key={item} className={horizon === item ? "active" : ""} aria-pressed={horizon === item} onClick={() => setHorizon(item)}>
                        {item === 1 ? t.tomorrow : item === 5 ? t.week : t.month}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="sr-only" aria-live="polite">{filtered.length} {t.results}</p>
                {filtered.length ? (
                  <section className="asset-grid">
                    {filtered.map((snapshot) => (
                      <AssetCard
                        key={snapshot.asset.id}
                        snapshot={snapshot}
                        horizon={horizon}
                        locale={locale}
                        watched={watchlist.includes(snapshot.asset.id)}
                        onSelect={() => selectAsset(snapshot.asset.id)}
                        onToggleWatch={() => toggleWatch(snapshot.asset.id)}
                      />
                    ))}
                  </section>
                 ) : <section className="panel empty-state"><h2>{t.noResults}</h2><button type="button" className="primary-button" onClick={() => setQuery("")}>{t.all}</button></section>}

                <section className="panel detail-panel" aria-labelledby="asset-detail-title">
                  <div className="detail-head">
                    <div><h2 id="asset-detail-title" ref={detailHeadingRef} tabIndex={-1} dir="ltr">{selected.asset.symbol}</h2><p>{selected.asset.names[locale]}</p></div>
                    <div className="detail-price" dir="ltr">
                      <span>{t.latestRate}</span><strong>{formatPrice(selected.latest.value, locale)}</strong>
                      <small>{selected.latest.date} · {t.dailyReference}</small>
                    </div>
                  </div>
                  <ForecastChart snapshot={selected} horizon={horizon} locale={locale} />
                  <div className="chart-legend">
                    <span><i className="legend-history" />{locale === "ar" ? "السعر التاريخي" : locale === "fr" ? "Prix historique" : "Historical price"}</span>
                    <span><i className="legend-forecast" />P50</span>
                    <span><i className="legend-range" />{t.range80}</span>
                  </div>
                  <details className="chart-data"><summary>{locale === "ar" ? "بيانات الرسم نصيا" : locale === "fr" ? "Données du graphique en texte" : "Chart data as text"}</summary>
                    <p dir="ltr">{selected.asset.symbol}: {formatPrice(selected.latest.value, "en")} ({selected.latest.date}) → P10 {formatPrice(selectedForecast.p10, "en")}, P50 {formatPrice(selectedForecast.p50, "en")}, P90 {formatPrice(selectedForecast.p90, "en")} ({selectedForecast.targetDate}).</p>
                  </details>
                  <div className="forecast-grid">
                    <div><span>P10</span><strong dir="ltr">{formatPrice(selectedForecast.p10, locale)}</strong></div>
                    <div><span>P50</span><strong dir="ltr">{formatPrice(selectedForecast.p50, locale)}</strong></div>
                    <div><span>P90</span><strong dir="ltr">{formatPrice(selectedForecast.p90, locale)}</strong></div>
                    <div><span>{t.probabilityUp}</span><strong>{Math.round(selectedForecast.probabilityUp * 100)}%</strong></div>
                    <div><span>{t.confidence}</span><strong>{t[selectedForecast.confidence]}</strong></div>
                    <div><span>{t.risk}</span><strong>{t[selectedForecast.risk]}</strong></div>
                    <div><span>{t.target}</span><strong>{selectedForecast.targetDate}</strong></div>
                    <div><span>{t.model}</span><strong dir="ltr">{selectedForecast.model}</strong></div>
                    <div><span>{t.support} 20/60</span><strong dir="ltr">{formatPrice(Math.min(...selected.history.slice(-20).map((point) => point.value)), locale)} / {formatPrice(Math.min(...selected.history.slice(-60).map((point) => point.value)), locale)}</strong></div>
                    <div><span>{t.resistance} 20/60</span><strong dir="ltr">{formatPrice(Math.max(...selected.history.slice(-20).map((point) => point.value)), locale)} / {formatPrice(Math.max(...selected.history.slice(-60).map((point) => point.value)), locale)}</strong></div>
                  </div>
                  <div className="two-columns">
                    <div><h3>{t.reasons}</h3><ul>{selectedForecast.reasons.map((reason) => <li key={reason}>{t[reason as keyof typeof t] as string}</li>)}</ul></div>
                    <div><h3>{t.invalidation}</h3><p>{t.closeOutside}</p><p className="muted">{selected.source}</p></div>
                  </div>
                  <div className="alert-box">
                    <h3>{t.createAlert}</h3>
                    <form className="alert-controls" onSubmit={saveAlert}>
                      <select value={alertType} aria-label={t.alertType} onChange={(event) => {
                        const nextType = event.target.value as typeof alertType;
                        setAlertType(nextType);
                        setAlertCondition(nextType === "price" ? "above" : nextType === "range" ? "enter" : nextType === "direction" ? "up" : "high");
                      }}>
                        <option value="price">{t.priceAlert}</option>
                        <option value="range">{t.rangeAlert}</option>
                        <option value="direction">{t.directionAlert}</option>
                        <option value="risk">{t.riskAlert}</option>
                      </select>
                      <select value={alertCondition} aria-label={t.alertCondition} onChange={(event) => setAlertCondition(event.target.value)}>
                        {alertType === "price" && <><option value="above">{t.alertAbove}</option><option value="below">{t.alertBelow}</option></>}
                        {alertType === "range" && <><option value="enter">{t.enterRange}</option><option value="exit">{t.exitRange}</option></>}
                        {alertType === "direction" && <><option value="up">{t.up}</option><option value="down">{t.down}</option><option value="neutral">{t.neutral}</option></>}
                        {alertType === "risk" && <><option value="medium">{t.medium}</option><option value="high">{t.high}</option></>}
                      </select>
                      {alertType === "price" && <label className="alert-value-field"><span className="sr-only">{t.alertValue}</span>
                        <input inputMode="decimal" dir="ltr" value={alertValue} aria-invalid={Boolean(alertError)} aria-describedby={alertError ? "alert-value-error" : undefined}
                          onChange={(event) => { setAlertValue(event.target.value); setAlertError(""); }} placeholder={formatPrice(selected.latest.value, "en")} />
                      </label>}
                      <button type="submit" className="primary-button" disabled={busyAction === "save-alert"}>{busyAction === "save-alert" ? t.working : t.saveAlert}</button>
                    </form>
                    {alertError && <p id="alert-value-error" className="form-error" role="alert">{alertError}</p>}
                    <p className="muted">{user?.emailVerified ? t.synced : user ? t.verifyEmailNotice : t.savedLocally}</p>
                  </div>
                </section>
              </>
            )}
            <section className="panel landing-panel">
              <h2>{t.valueTitle}</h2><p className="lead">{t.valueText}</p>
              <h2>{t.howTitle}</h2>
              <div className="learn-grid">
                {t.learnItems.map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}
              </div>
              <h3>{t.faqTitle}</h3>
              <details><summary>{locale === "ar" ? "هل الأسعار لحظية؟" : locale === "fr" ? "Les prix sont-ils en direct ?" : "Are prices live?"}</summary>
                <p>{locale === "ar" ? "لا. أسعار الفوركس الحالية مرجعية يومية من ECB عبر Frankfurter، وتصل التنبيهات بعد التحديث اليومي." : locale === "fr" ? "Non. Les prix Forex actuels sont des taux quotidiens de référence de la BCE via Frankfurter; les alertes suivent la mise à jour quotidienne." : "No. Current Forex prices are daily ECB reference rates via Frankfurter, and alerts follow the daily update."}</p></details>
              <details><summary>{locale === "ar" ? "هل التوقع توصية شراء أو بيع؟" : locale === "fr" ? "La prévision est-elle une recommandation ?" : "Is a forecast a buy or sell recommendation?"}</summary>
                <p>{t.disclaimer}</p></details>
              <details><summary>{locale === "ar" ? "متى تتفعل الأسهم؟" : locale === "fr" ? "Quand les actions seront-elles activées ?" : "When will stocks be activated?"}</summary>
                <p>{t.stocksReason}</p></details>
            </section>

          </>
        )}

        {appStage === "app" && section === "watchlist" && (
          <section>
            <h1 ref={sectionHeadingRef} tabIndex={-1}>{t.watchlist}</h1>
            {watchedAssets.length ? (
              <div className="asset-grid">{watchedAssets.map((snapshot) => (
                <AssetCard key={snapshot.asset.id} snapshot={snapshot} horizon={horizon} locale={locale} watched
                  onSelect={() => { navigateSection("market"); selectAsset(snapshot.asset.id); }}
                  onToggleWatch={() => toggleWatch(snapshot.asset.id)} />
              ))}</div>
             ) : <section className="panel empty-state"><h2>{t.noWatch}</h2><p>{t.valueText}</p><button type="button" className="primary-button" onClick={() => navigateSection("market")}>{t.heroCta}</button></section>}
            {alerts.length > 0 && <div className="panel"><h2>{t.createAlert}</h2>{alerts.map((alert) => (
              <p key={alert.id}><span dir="ltr">{alert.symbol} · {alert.type ?? "price"} · {alert.operator}{alert.type === "price" || !alert.type ? ` ${alert.value}` : ""} · {alert.horizon ?? 5}d</span>{alert.server ? ` · ${t.serverAlert}` : ""} <button type="button" className="text-button" disabled={busyAction === `delete-alert-${alert.id}`} onClick={() => removeAlert(alert)} aria-label={`${t.delete}: ${alert.symbol}`}>{busyAction === `delete-alert-${alert.id}` ? t.working : t.delete}</button></p>
            ))}</div>}
          </section>
        )}

        {appStage === "app" && section === "forecasts" && (
          <section>
            <h1 ref={sectionHeadingRef} tabIndex={-1}>{t.historyTitle}</h1><p className="lead">{t.historyText}</p>
            <div className="table-wrap" tabIndex={0} aria-label={t.historyTitle}><table>
              <caption className="sr-only">{t.historyTitle}</caption>
              <thead><tr><th scope="col">{t.market}</th><th scope="col">{t.sample}</th><th scope="col">{t.coverage}</th><th scope="col">{t.medianError}</th><th scope="col">{t.baselineError}</th></tr></thead>
              <tbody>{initialSnapshot.forex.map((snapshot) => {
                const forecast = snapshot.forecasts.find((item) => item.horizon === horizon)!;
                return <tr key={snapshot.asset.id}><td dir="ltr">{snapshot.asset.symbol}</td><td>{forecast.calibration.sampleSize}</td>
                  <td>{Math.round(forecast.calibration.coverage80 * 100)}%</td>
                  <td>{forecast.calibration.medianAbsoluteErrorPercent.toFixed(3)}%</td>
                  <td>{forecast.calibration.baselineMedianAbsoluteErrorPercent.toFixed(3)}%</td></tr>;
              })}</tbody>
            </table></div>
            <h2>{t.publishedHistory}</h2>
            <div className="segmented history-filter">
              <button type="button" className={historyStatus === "all" ? "active" : ""} aria-pressed={historyStatus === "all"} onClick={() => setHistoryStatus("all")}>{t.all}</button>
              <button type="button" className={historyStatus === "pending" ? "active" : ""} aria-pressed={historyStatus === "pending"} onClick={() => setHistoryStatus("pending")}>{t.pending}</button>
              <button type="button" className={historyStatus === "completed" ? "active" : ""} aria-pressed={historyStatus === "completed"} onClick={() => setHistoryStatus("completed")}>{t.completed}</button>
              <select value={historyAsset} onChange={(event) => setHistoryAsset(event.target.value)} aria-label={t.market}>
                <option value="all">{t.all}</option>
                {initialSnapshot.forex.map((item) => <option key={item.asset.id} value={item.asset.id}>{item.asset.symbol}</option>)}
              </select>
            </div>
            {historyState === "loading" && <p role="status">{t.historyLoading}</p>}
            {historyState === "error" && <div className="panel empty-state" role="alert"><p>{t.historyError}</p><button type="button" className="primary-button" onClick={() => setHistoryState("idle")}>{t.retry}</button></div>}
            {historyState === "ready" && published.length === 0 && <p className="panel empty-state">{t.historyEmpty}</p>}
            <div className="table-wrap" tabIndex={0} aria-label={t.publishedHistory}><table>
              <caption className="sr-only">{t.publishedHistory}</caption>
              <thead><tr><th scope="col">{t.market}</th><th scope="col">{t.target}</th><th scope="col">P10–P90</th><th scope="col">P50</th><th scope="col">{t.actual}</th><th scope="col">{t.coverage}</th></tr></thead>
              <tbody>{published
                .filter((item) => item.horizon === horizon && (historyAsset === "all" || item.asset_id === historyAsset))
                .filter((item) => historyStatus === "all" || (historyStatus === "completed" ? item.evaluated_at : !item.evaluated_at))
                .map((item) => <tr key={item.id}>
                  <td dir="ltr">{item.symbol}<br /><small>{item.issued_for_rate_date} · {item.model}</small></td>
                  <td>{item.target_date}</td>
                  <td dir="ltr">{formatPrice(item.p10, locale)} – {formatPrice(item.p90, locale)}</td>
                  <td dir="ltr">{formatPrice(item.p50, locale)}</td>
                  <td dir="ltr">{item.actual_value === null ? "—" : formatPrice(item.actual_value, locale)}</td>
                  <td>{item.evaluated_at ? (item.inside_range ? t.insideRange : t.outsideRange) : t.pending}</td>
                </tr>)}</tbody>
            </table></div>
          </section>
        )}

        {appStage === "app" && section === "learn" && (
          <section><h1 ref={sectionHeadingRef} tabIndex={-1}>{t.learnTitle}</h1><div className="learn-grid">
            {t.learnItems.map(([title, text]) => <article className="panel" key={title}><h2>{title}</h2><p>{text}</p></article>)}
          </div></section>
        )}

        {appStage === "app" && section === "account" && (
          <section className="panel account-panel">
            <h1 ref={sectionHeadingRef} tabIndex={-1}>{t.accountTitle}</h1>
            {user ? (
              <>
                <p><strong>{t.welcome}، {user.displayName}</strong><br /><span dir="ltr">{user.email}</span></p>
                <p>{user.emailVerified ? t.emailVerified : t.verifyEmailNotice}</p>
                {user.emailVerified && <p>{t.synced}</p>}
                {!user.emailVerified && <button type="button" className="primary-button" disabled={busyAction === "resend-verification"} onClick={resendVerification}>{busyAction === "resend-verification" ? t.working : t.resendVerification}</button>}
                {authMessage && <p className="muted" role="status">{authMessage}</p>}
                <button type="button" className="primary-button" disabled={busyAction === "notifications"} onClick={enableNotifications}>{busyAction === "notifications" ? t.working : t.enableNotifications}</button>
                {pushMessage && <p className="muted" role="status">{pushMessage}</p>}
                <button type="button" className="secondary-button" disabled={busyAction === "sign-out"} onClick={signOut}>{busyAction === "sign-out" ? t.working : t.signOut}</button>
              </>
            ) : (
              <>
                <p>{t.localOnly}</p>
                <div className="segmented">
                  <button type="button" className={authMode === "login" ? "active" : ""} aria-pressed={authMode === "login"} onClick={() => setAuthMode("login")}>{t.signIn}</button>
                  <button type="button" className={authMode === "register" ? "active" : ""} aria-pressed={authMode === "register"} onClick={() => setAuthMode("register")}>{t.signUp}</button>
                </div>
                <form className="account-form" onSubmit={submitAuth}>
                  {authMode === "register" && <label>{t.displayName}<input required minLength={2} maxLength={80} value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" /></label>}
                  <label>{t.email}<input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" dir="ltr" /></label>
                  <label>{t.password}<input required minLength={10} maxLength={128} type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "register" ? "new-password" : "current-password"} dir="ltr" aria-describedby="password-hint" /><small id="password-hint">{t.passwordHint}</small></label>
                  {authMessage && <p className="form-error" role="alert">{authMessage}</p>}
                  <button type="submit" className="primary-button" disabled={busyAction === "auth"}>{busyAction === "auth" ? t.working : authMode === "register" ? t.signUp : t.signIn}</button>
                </form>
                {authMode === "login" && <a className="account-link" href="/forgot-password">{t.forgotPassword}</a>}
              </>
            )}
            {user && <>
              <h2>{t.accountProfile}</h2>
              <p><strong>{t.currentPlan}:</strong> {user.plan === "free" ? t.freePlan : user.plan}</p>
              <label>{t.timezone}<input value={user.timezone} dir="ltr" onChange={(event) => setUser({ ...user, timezone: event.target.value })}
                onBlur={() => savePreferences(user)} /></label>
              <label className="check-label"><input type="checkbox" checked={user.notificationEmailEnabled} disabled={busyAction === "preferences"} onChange={(event) => {
                savePreferences({ ...user, notificationEmailEnabled: event.target.checked });
              }} />{t.emailNotifications}</label>
              <label className="check-label"><input type="checkbox" checked={user.notificationPushEnabled} disabled={busyAction === "preferences"} onChange={(event) => {
                savePreferences({ ...user, notificationPushEnabled: event.target.checked });
              }} />{t.pushNotifications}</label>
              <a className="secondary-button export-link" href="/api/account/export">{t.exportData}</a>
              <label>{locale === "ar" ? "الاسم المعروض" : locale === "fr" ? "Nom affiché" : "Display name"}
                <input value={user.displayName} onChange={(event) => setUser({ ...user, displayName: event.target.value })}
                  onBlur={() => savePreferences(user)} /></label>
              <h2>{t.accountSecurity}</h2>
              <label>{locale === "ar" ? "كلمة المرور الحالية" : locale === "fr" ? "Mot de passe actuel" : "Current password"}
                <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
              <label>{locale === "ar" ? "كلمة المرور الجديدة" : locale === "fr" ? "Nouveau mot de passe" : "New password"}
                <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
              <button type="button" className="secondary-button" onClick={async () => {
                const response = await requestJson("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ currentPassword, newPassword }) });
                setAccountMessage(response.ok ? (locale === "ar" ? "تم تغيير كلمة المرور." : "Password changed.") : t.authError);
                if (response.ok) { setCurrentPassword(""); setNewPassword(""); }
              }}>{locale === "ar" ? "تغيير كلمة المرور" : locale === "fr" ? "Changer le mot de passe" : "Change password"}</button>
              <button type="button" className="secondary-button" onClick={async () => {
                if (!("serviceWorker" in navigator)) return;
                const registration = await navigator.serviceWorker.ready;
                const subscription = await registration.pushManager.getSubscription();
                if (subscription) {
                  await requestJson("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ endpoint: subscription.endpoint }) });
                  await subscription.unsubscribe();
                }
                setAccountMessage(locale === "ar" ? "تم إيقاف إشعارات هذا الجهاز." : "Notifications disabled on this device.");
              }}>{locale === "ar" ? "إيقاف إشعارات هذا الجهاز" : locale === "fr" ? "Désactiver les notifications de cet appareil" : "Disable notifications on this device"}</button>
              {accountMessage && <p role="status">{accountMessage}</p>}
              {isAdmin && <div className="admin-box">
                <h2>{t.admin}</h2>
                <button type="button" className="secondary-button" onClick={async () => {
                  const response = await requestJson("/api/admin/status");
                  setAdminStatus(response.ok ? JSON.stringify(await response.json(), null, 2) : t.authError);
                }}>{t.admin}</button>
                <button type="button" className="secondary-button" onClick={async () => {
                  const response = await requestJson("/api/admin/status", { method: "POST" });
                  setAdminStatus(response.ok ? JSON.stringify(await response.json(), null, 2) : t.authError);
                }}>{t.rerunPipeline}</button>
                {adminStatus && <pre className="admin-status" dir="ltr">{adminStatus}</pre>}
              </div>}
            </>}
            {user && <div className="danger-zone">
              <h2>{t.dangerZone}</h2>
              <label>{t.password}<input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} /></label>
              <button type="button" className="danger-button" disabled={busyAction === "delete-account" || deletePassword.length < 10} onClick={async () => {
                if (!confirm(t.deleteAccountWarning)) return;
                setBusyAction("delete-account");
                try {
                  const response = await requestJson("/api/auth/me", {
                    method: "DELETE", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ password: deletePassword }),
                  });
                  if (!response.ok) throw new Error("delete-failed");
                  if (user) sessionStorage.removeItem(`oscovia-welcomed-${user.id}`);
                  setUser(null); setWatchlist([]); setAlerts([]); setDeletePassword("");
                  setAuthMode("register"); setSection("market"); setAppStage("auth");
                  history.replaceState(null, "", "#register");
                } catch {
                  setAccountMessage(t.actionFailed);
                } finally {
                  setBusyAction(null);
                }
              }}>{busyAction === "delete-account" ? t.working : t.deleteAccount}</button>
            </div>}
            <label>{t.language}<select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
              <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option>
            </select></label>
            <label>{t.theme}<select value={theme} onChange={(event) => setTheme(event.target.value as "light" | "dark")}>
              <option value="light">{t.light}</option><option value="dark">{t.dark}</option>
            </select></label>
          </section>
        )}
      </main>

      <footer className="legal-footer">
        <a href="/privacy">{locale === "ar" ? "سياسة الخصوصية" : locale === "fr" ? "Confidentialité" : "Privacy"}</a>
        <a href="/terms">{locale === "ar" ? "شروط الاستخدام" : locale === "fr" ? "Conditions" : "Terms"}</a>
        <a href="/disclaimer">{locale === "ar" ? "إخلاء المسؤولية" : locale === "fr" ? "Avertissement" : "Disclaimer"}</a>
        <a href="/methodology">{locale === "ar" ? "المنهجية" : locale === "fr" ? "Méthodologie" : "Methodology"}</a>
        <a href="/plans">{locale === "ar" ? "الخطط" : locale === "fr" ? "Formules" : "Plans"}</a>
        <a href="/support">{locale === "ar" ? "الدعم" : locale === "fr" ? "Assistance" : "Support"}</a>
        <a href="/cookies">{locale === "ar" ? "ملفات تعريف الارتباط" : locale === "fr" ? "Cookies" : "Cookies"}</a>
      </footer>

      {appStage === "app" && <nav className="bottom-nav" aria-label="Oscovia">
        {navItems.map((item) => (
          <button type="button" key={item.id} className={section === item.id ? "active" : ""} aria-current={section === item.id ? "page" : undefined} onClick={() => navigateSection(item.id)}>
            <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={item.icon} /></svg>{item.label}
          </button>
        ))}
      </nav>}
    </div>
  );
}
