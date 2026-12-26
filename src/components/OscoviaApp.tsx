// واجهة Oscovia التفاعلية للنسخة الأولى.
// تعرض الفوركس الفعلي ووحدة الأسهم غير المفعلة، مع متابعة وتنبيهات محلية حتى مرحلة الحسابات.
"use client";

import { useEffect, useMemo, useState } from "react";
import { dictionary } from "@/lib/i18n";
import type { AssetSnapshot, Horizon, Locale, MarketSnapshot } from "@/lib/types";

type Section = "market" | "watchlist" | "forecasts" | "learn" | "account";
type MarketTab = "forex" | "stocks";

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
function ForecastChart({ snapshot, horizon }: { snapshot: AssetSnapshot; horizon: Horizon }) {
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
  return (
    <svg className="chart" viewBox="0 0 640 220" role="img" aria-label={`${snapshot.asset.symbol} forecast chart`}>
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
      <text x="20" y="212">{history[0]?.date}</text>
      <text x="470" y="212">{snapshot.latest.date}</text>
      <text x="560" y="212">{forecast.targetDate}</text>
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
        <button className="asset-title" onClick={onSelect}>
          <strong dir="ltr">{snapshot.asset.symbol}</strong>
          <span>{snapshot.asset.names[locale]}</span>
        </button>
        <button className="icon-button" onClick={onToggleWatch} aria-label={watched ? t.removeWatch : t.addWatch}>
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
      <button className="secondary-button" onClick={onSelect}>{t.details}</button>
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
  const t = dictionary[locale];

  // استعادة تفضيلات الجهاز فقط؛ لا ترسل هذه البيانات إلى الخادم في هذه المرحلة.
  useEffect(() => {
    const savedLocale = localStorage.getItem("oscovia-locale") as Locale | null;
    const savedTheme = localStorage.getItem("oscovia-theme") as "light" | "dark" | null;
    if (savedLocale && ["ar", "en", "fr"].includes(savedLocale)) setLocale(savedLocale);
    if (savedTheme) setTheme(savedTheme);
    try {
      setWatchlist(JSON.parse(localStorage.getItem("oscovia-watchlist") ?? "[]"));
      setAlerts(JSON.parse(localStorage.getItem("oscovia-alerts") ?? "[]"));
    } catch {
      setWatchlist([]);
      setAlerts([]);
    }
    fetch("/api/auth/me")
      .then((response) => response.json())
      .then((data) => {
        if (!data.user) return;
        setUser(data.user);
        setLocale(data.user.locale);
        setTheme(data.user.theme);
        setWatchlist(data.watchlist ?? []);
        setAlerts((data.alerts ?? []).map((alert: { id: string; assetId: string; symbol: string; type: "price" | "range" | "direction" | "risk"; operator: string; threshold: number; horizon: number }) => ({
          id: alert.id, assetId: alert.assetId, symbol: alert.symbol, type: alert.type,
          operator: alert.operator, value: alert.threshold, horizon: alert.horizon, server: true,
        })));
      })
      .catch(() => undefined);
    fetch("/api/admin/status").then((response) => setIsAdmin(response.ok)).catch(() => undefined);
    fetch("/api/forecasts/history").then((response) => response.json())
      .then((data) => setPublished(data.forecasts ?? [])).catch(() => undefined);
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
      fetch("/api/auth/me", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, theme }),
      }).catch(() => undefined);
    }
  }, [locale, theme, user]);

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

  /** تبديل أصل في قائمة المتابعة المحلية. */
  function toggleWatch(assetId: string) {
    const next = watchlist.includes(assetId) ? watchlist.filter((id) => id !== assetId) : [...watchlist, assetId];
    setWatchlist(next);
    localStorage.setItem("oscovia-watchlist", JSON.stringify(next));
    if (user) {
      fetch("/api/watchlist", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watchlist: next }),
      }).catch(() => undefined);
    }
  }

  /** حفظ تنبيه خادمي للمستخدم المسجل أو محلي للزائر بعد التحقق من القيمة. */
  async function saveAlert() {
    const value = alertType === "price" ? Number(alertValue) : 0;
    if (alertType === "price" && (!Number.isFinite(value) || value <= 0)) return;
    if (user) {
      const response = await fetch("/api/alerts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: selected.asset.id, type: alertType, operator: alertCondition, threshold: value, horizon }),
      });
      if (!response.ok) { setAuthMessage(t.authError); return; }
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
  }

  /** حذف تنبيه محلي أو خادمي من قائمة المستخدم. */
  async function removeAlert(alert: LocalAlert) {
    if (user && alert.server) {
      await fetch(`/api/alerts?id=${encodeURIComponent(alert.id)}`, { method: "DELETE" }).catch(() => undefined);
    }
    const next = alerts.filter((item) => item.id !== alert.id);
    setAlerts(next);
    if (!user) localStorage.setItem("oscovia-alerts", JSON.stringify(next));
  }

  /** إرسال نموذج الدخول أو التسجيل ثم تحميل البيانات المتزامنة. */
  async function submitAuth() {
    setAuthMessage("");
    const response = await fetch(authMode === "register" ? "/api/auth/register" : "/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: authName, email: authEmail, password: authPassword }),
    });
    if (!response.ok) { setAuthMessage(t.authError); return; }
    const data = await response.json();
    setUser(data.user);
    setAuthPassword("");
    const me = await fetch("/api/auth/me").then((item) => item.json()).catch(() => null);
    if (me?.user) {
      setWatchlist(me.watchlist ?? []);
      setAlerts((me.alerts ?? []).map((alert: { id: string; assetId: string; symbol: string; type: "price" | "range" | "direction" | "risk"; operator: string; threshold: number; horizon: number }) => ({
        id: alert.id, assetId: alert.assetId, symbol: alert.symbol, type: alert.type,
        operator: alert.operator, value: alert.threshold, horizon: alert.horizon, server: true,
      })));
    }
  }

  /** إنهاء الجلسة والعودة إلى البيانات المحلية دون حذفها. */
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
    try {
      setWatchlist(JSON.parse(localStorage.getItem("oscovia-watchlist") ?? "[]"));
      setAlerts(JSON.parse(localStorage.getItem("oscovia-alerts") ?? "[]"));
    } catch { setWatchlist([]); setAlerts([]); }
  }

  /** طلب رابط تأكيد جديد للمستخدم المسجل غير المؤكد. */
  async function resendVerification() {
    const response = await fetch("/api/auth/resend-verification", { method: "POST" }).catch(() => null);
    setAuthMessage(response?.ok ? t.verificationSent : t.authError);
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
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) throw new Error("unsupported");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("denied");
      const keyData = await fetch("/api/push/subscribe").then((response) => response.json());
      if (!keyData.publicKey) throw new Error("not-configured");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyToBytes(keyData.publicKey),
      });
      const response = await fetch("/api/push/subscribe", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error("save-failed");
      setPushMessage(t.notificationsEnabled);
    } catch {
      setPushMessage(t.notificationsUnavailable);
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
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{locale === "ar" ? "تخطي إلى المحتوى" : locale === "fr" ? "Aller au contenu" : "Skip to content"}</a>
      <header className="topbar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width="42" height="42" />
          <div><strong>Oscovia</strong><span>{t.tagline}</span></div>
        </div>
        <div className="top-actions">
          <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)} aria-label={t.language}>
            <option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option>
          </select>
          <button className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-label={t.theme}>
            {theme === "light" ? "☾" : "☀"}
          </button>
        </div>
      </header>

      {!online && <div className="notice">{t.offline}</div>}
      {updateAvailable && <div className="notice">{t.updateAvailable} <button className="text-button" onClick={() => location.reload()}>{t.reload}</button></div>}
      {installPrompt && <div className="notice"><button className="primary-button" onClick={async () => {
        const promptEvent = installPrompt as Event & { prompt: () => Promise<void> };
        await promptEvent.prompt(); setInstallPrompt(null);
      }}>{t.installApp}</button></div>}
      {Date.now() - new Date(`${selected.latest.date}T00:00:00Z`).getTime() > 4 * 24 * 60 * 60 * 1000 &&
        <div className="notice">{t.staleData} {selected.latest.date}</div>}

      <main id="main-content">
        {section === "market" && (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">{t.dailyReference} · ECB / Frankfurter</p>
                <h1>{t.heroTitle}</h1>
                <p>{t.heroText}</p>
                <div className="hero-actions">
                  <a className="primary-button hero-cta" href="#market-list">{t.heroCta}</a>
                  <button className="hero-secondary" onClick={() => setSection("account")}>{t.heroAccountCta}</button>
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

            <div className="tabs" role="tablist">
              <button className={marketTab === "forex" ? "active" : ""} onClick={() => setMarketTab("forex")}>{t.forex}</button>
              <button className={marketTab === "stocks" ? "active" : ""} onClick={() => setMarketTab("stocks")}>{t.stocks}</button>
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
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} />
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label={t.sort}>
                    <option value="symbol">{t.sortSymbol}</option>
                    <option value="change">{t.sortChange}</option>
                    <option value="probability">{t.sortProbability}</option>
                    <option value="risk">{t.sortRisk}</option>
                  </select>
                  <div className="segmented">
                    {([1, 5, 21] as Horizon[]).map((item) => (
                      <button key={item} className={horizon === item ? "active" : ""} onClick={() => setHorizon(item)}>
                        {item === 1 ? t.tomorrow : item === 5 ? t.week : t.month}
                      </button>
                    ))}
                  </div>
                </div>
                {filtered.length ? (
                  <section className="asset-grid">
                    {filtered.map((snapshot) => (
                      <AssetCard
                        key={snapshot.asset.id}
                        snapshot={snapshot}
                        horizon={horizon}
                        locale={locale}
                        watched={watchlist.includes(snapshot.asset.id)}
                        onSelect={() => setSelectedId(snapshot.asset.id)}
                        onToggleWatch={() => toggleWatch(snapshot.asset.id)}
                      />
                    ))}
                  </section>
                 ) : <section className="panel empty-state"><h2>{t.noResults}</h2><button className="primary-button" onClick={() => setQuery("")}>{t.all}</button></section>}

                <section className="panel detail-panel">
                  <div className="detail-head">
                    <div><h2 dir="ltr">{selected.asset.symbol}</h2><p>{selected.asset.names[locale]}</p></div>
                    <div className="detail-price" dir="ltr">
                      <span>{t.latestRate}</span><strong>{formatPrice(selected.latest.value, locale)}</strong>
                      <small>{selected.latest.date} · {t.dailyReference}</small>
                    </div>
                  </div>
                  <ForecastChart snapshot={selected} horizon={horizon} />
                  <div className="chart-legend" aria-label={t.details}>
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
                    <div className="alert-controls">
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
                      <select value={alertCondition} onChange={(event) => setAlertCondition(event.target.value)}>
                        {alertType === "price" && <><option value="above">{t.alertAbove}</option><option value="below">{t.alertBelow}</option></>}
                        {alertType === "range" && <><option value="enter">{t.enterRange}</option><option value="exit">{t.exitRange}</option></>}
                        {alertType === "direction" && <><option value="up">{t.up}</option><option value="down">{t.down}</option><option value="neutral">{t.neutral}</option></>}
                        {alertType === "risk" && <><option value="medium">{t.medium}</option><option value="high">{t.high}</option></>}
                      </select>
                      {alertType === "price" && <input inputMode="decimal" value={alertValue} onChange={(event) => setAlertValue(event.target.value)} placeholder={formatPrice(selected.latest.value, "en")} />}
                      <button className="primary-button" onClick={saveAlert}>{t.saveAlert}</button>
                    </div>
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

        {section === "watchlist" && (
          <section>
            <h1>{t.watchlist}</h1>
            {watchedAssets.length ? (
              <div className="asset-grid">{watchedAssets.map((snapshot) => (
                <AssetCard key={snapshot.asset.id} snapshot={snapshot} horizon={horizon} locale={locale} watched
                  onSelect={() => { setSelectedId(snapshot.asset.id); setSection("market"); }}
                  onToggleWatch={() => toggleWatch(snapshot.asset.id)} />
              ))}</div>
             ) : <section className="panel empty-state"><h2>{t.noWatch}</h2><p>{t.valueText}</p><button className="primary-button" onClick={() => setSection("market")}>{t.heroCta}</button></section>}
            {alerts.length > 0 && <div className="panel"><h2>{t.createAlert}</h2>{alerts.map((alert) => (
              <p key={alert.id}><span dir="ltr">{alert.symbol} · {alert.type ?? "price"} · {alert.operator}{alert.type === "price" || !alert.type ? ` ${alert.value}` : ""} · {alert.horizon ?? 5}d</span>{alert.server ? ` · ${t.serverAlert}` : ""} <button className="text-button" onClick={() => removeAlert(alert)}>{t.delete}</button></p>
            ))}</div>}
          </section>
        )}

        {section === "forecasts" && (
          <section>
            <h1>{t.historyTitle}</h1><p className="lead">{t.historyText}</p>
            <div className="table-wrap"><table>
              <thead><tr><th>{t.market}</th><th>{t.sample}</th><th>{t.coverage}</th><th>{t.medianError}</th><th>{t.baselineError}</th></tr></thead>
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
              <button className={historyStatus === "all" ? "active" : ""} onClick={() => setHistoryStatus("all")}>{t.all}</button>
              <button className={historyStatus === "pending" ? "active" : ""} onClick={() => setHistoryStatus("pending")}>{t.pending}</button>
              <button className={historyStatus === "completed" ? "active" : ""} onClick={() => setHistoryStatus("completed")}>{t.completed}</button>
              <select value={historyAsset} onChange={(event) => setHistoryAsset(event.target.value)} aria-label={t.market}>
                <option value="all">{t.all}</option>
                {initialSnapshot.forex.map((item) => <option key={item.asset.id} value={item.asset.id}>{item.asset.symbol}</option>)}
              </select>
            </div>
            <div className="table-wrap"><table>
              <thead><tr><th>{t.market}</th><th>{t.target}</th><th>P10–P90</th><th>P50</th><th>{t.actual}</th><th>{t.coverage}</th></tr></thead>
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

        {section === "learn" && (
          <section><h1>{t.learnTitle}</h1><div className="learn-grid">
            {t.learnItems.map(([title, text]) => <article className="panel" key={title}><h2>{title}</h2><p>{text}</p></article>)}
          </div></section>
        )}

        {section === "account" && (
          <section className="panel account-panel">
            <h1>{t.accountTitle}</h1>
            {user ? (
              <>
                <p><strong>{t.welcome}، {user.displayName}</strong><br /><span dir="ltr">{user.email}</span></p>
                <p>{user.emailVerified ? t.emailVerified : t.verifyEmailNotice}</p>
                {user.emailVerified && <p>{t.synced}</p>}
                {!user.emailVerified && <button className="primary-button" onClick={resendVerification}>{t.resendVerification}</button>}
                {authMessage && <p className="muted">{authMessage}</p>}
                <button className="primary-button" onClick={enableNotifications}>{t.enableNotifications}</button>
                {pushMessage && <p className="muted">{pushMessage}</p>}
                <button className="secondary-button" onClick={signOut}>{t.signOut}</button>
                <button className="danger-button" onClick={async () => {
                  if (!confirm(t.deleteAccount)) return;
                  await fetch("/api/auth/me", { method: "DELETE" });
                  setUser(null); setWatchlist([]); setAlerts([]);
                }}>{t.deleteAccount}</button>
              </>
            ) : (
              <>
                <p>{t.localOnly}</p>
                <div className="segmented">
                  <button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>{t.signIn}</button>
                  <button className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>{t.signUp}</button>
                </div>
                {authMode === "register" && <label>{t.displayName}<input value={authName} onChange={(event) => setAuthName(event.target.value)} autoComplete="name" /></label>}
                <label>{t.email}<input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" dir="ltr" /></label>
                <label>{t.password}<input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "register" ? "new-password" : "current-password"} dir="ltr" /><small>{t.passwordHint}</small></label>
                {authMessage && <p className="negative">{authMessage}</p>}
                <button className="primary-button" onClick={submitAuth}>{authMode === "register" ? t.signUp : t.signIn}</button>
                {authMode === "login" && <a className="account-link" href="/forgot-password">{t.forgotPassword}</a>}
              </>
            )}
            {user && <>
              <p><strong>{t.currentPlan}:</strong> {user.plan === "free" ? t.freePlan : user.plan}</p>
              <label>{t.timezone}<input value={user.timezone} dir="ltr" onChange={(event) => setUser({ ...user, timezone: event.target.value })}
                onBlur={() => fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ locale, theme, timezone: user.timezone, notificationEmailEnabled: user.notificationEmailEnabled, notificationPushEnabled: user.notificationPushEnabled }) })} /></label>
              <label className="check-label"><input type="checkbox" checked={user.notificationEmailEnabled} onChange={(event) => {
                const next = { ...user, notificationEmailEnabled: event.target.checked }; setUser(next);
                fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ locale, theme, timezone: next.timezone, notificationEmailEnabled: next.notificationEmailEnabled, notificationPushEnabled: next.notificationPushEnabled }) });
              }} />{t.emailNotifications}</label>
              <label className="check-label"><input type="checkbox" checked={user.notificationPushEnabled} onChange={(event) => {
                const next = { ...user, notificationPushEnabled: event.target.checked }; setUser(next);
                fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ locale, theme, timezone: next.timezone, notificationEmailEnabled: next.notificationEmailEnabled, notificationPushEnabled: next.notificationPushEnabled }) });
              }} />{t.pushNotifications}</label>
              <a className="secondary-button export-link" href="/api/account/export">{t.exportData}</a>
              <label>{locale === "ar" ? "الاسم المعروض" : locale === "fr" ? "Nom affiché" : "Display name"}
                <input value={user.displayName} onChange={(event) => setUser({ ...user, displayName: event.target.value })}
                  onBlur={() => fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ locale, theme, timezone: user.timezone, displayName: user.displayName,
                      notificationEmailEnabled: user.notificationEmailEnabled, notificationPushEnabled: user.notificationPushEnabled }) })} /></label>
              <label>{locale === "ar" ? "كلمة المرور الحالية" : locale === "fr" ? "Mot de passe actuel" : "Current password"}
                <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
              <label>{locale === "ar" ? "كلمة المرور الجديدة" : locale === "fr" ? "Nouveau mot de passe" : "New password"}
                <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
              <button className="secondary-button" onClick={async () => {
                const response = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ currentPassword, newPassword }) });
                setAccountMessage(response.ok ? (locale === "ar" ? "تم تغيير كلمة المرور." : "Password changed.") : t.authError);
                if (response.ok) { setCurrentPassword(""); setNewPassword(""); }
              }}>{locale === "ar" ? "تغيير كلمة المرور" : locale === "fr" ? "Changer le mot de passe" : "Change password"}</button>
              <button className="secondary-button" onClick={async () => {
                if (!("serviceWorker" in navigator)) return;
                const registration = await navigator.serviceWorker.ready;
                const subscription = await registration.pushManager.getSubscription();
                if (subscription) {
                  await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ endpoint: subscription.endpoint }) });
                  await subscription.unsubscribe();
                }
                setAccountMessage(locale === "ar" ? "تم إيقاف إشعارات هذا الجهاز." : "Notifications disabled on this device.");
              }}>{locale === "ar" ? "إيقاف إشعارات هذا الجهاز" : locale === "fr" ? "Désactiver les notifications de cet appareil" : "Disable notifications on this device"}</button>
              {accountMessage && <p role="status">{accountMessage}</p>}
              {isAdmin && <div className="admin-box">
                <h2>{t.admin}</h2>
                <button className="secondary-button" onClick={async () => {
                  const response = await fetch("/api/admin/status");
                  setAdminStatus(response.ok ? JSON.stringify(await response.json(), null, 2) : t.authError);
                }}>{t.admin}</button>
                <button className="secondary-button" onClick={async () => {
                  const response = await fetch("/api/admin/status", { method: "POST" });
                  setAdminStatus(response.ok ? JSON.stringify(await response.json(), null, 2) : t.authError);
                }}>{t.rerunPipeline}</button>
                {adminStatus && <pre className="admin-status" dir="ltr">{adminStatus}</pre>}
              </div>}
            </>}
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

      <nav className="bottom-nav" aria-label="Oscovia">
        {navItems.map((item) => (
          <button key={item.id} className={section === item.id ? "active" : ""} aria-current={section === item.id ? "page" : undefined} onClick={() => setSection(item.id)}>
            <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={item.icon} /></svg>{item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
