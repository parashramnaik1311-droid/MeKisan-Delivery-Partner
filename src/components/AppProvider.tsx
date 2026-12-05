"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { TRANSLATIONS } from "@/lib/i18n";
import type { DeliveryOrder, DeliveryPartner, Lang } from "@/lib/types";
import { playOrderAlertSound, triggerBrowserNotification } from "@/lib/notifications";
import { getPartnerDeviceId } from "@/lib/deviceFingerprint";
import {
  CURRENT_PARTNER_APP_VERSION,
  type ClientAppEvaluation,
} from "@/lib/appConfig";

interface ToastMessage {
  id: string;
  title: string;
  body: string;
  type?: "order" | "info" | "error";
  badge?: string;
  actionRoute?: string;
  ctaLabel?: string;
}

export interface AlertLogItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  badge?: string;
  actionRoute?: string;
  ctaLabel?: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (typeof TRANSLATIONS)["mr"];
  theme: "light" | "dark";
  toggleTheme: () => void;
  session: Session | null;
  user: User | null;
  partner: DeliveryPartner | null;
  setPartner: React.Dispatch<React.SetStateAction<DeliveryPartner | null>>;
  authLoading: boolean;
  partnerLoading: boolean;
  migrationRequired: boolean;
  togglingDuty: boolean;
  toggleOnline: () => Promise<void>;
  liveSelfieModalOpen: boolean;
  setLiveSelfieModalOpen: (open: boolean) => void;
  submitLiveSelfieGoOnline: (selfieUrl: string) => Promise<void>;
  refreshPartner: () => Promise<DeliveryPartner | null>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  signOut: () => Promise<void>;
  toast: ToastMessage | null;
  showToast: (msg: Omit<ToastMessage, "id">) => void;
  dismissToast: () => void;
  notifyNewOrder: (order: Partial<DeliveryOrder>) => void;
  notificationsEnabled: boolean;
  notifPermission: NotificationPermission | "unsupported";
  alertLogs: AlertLogItem[];
  unreadCount: number;
  enableNotifications: () => Promise<void>;
  toggleNotificationsEnabled: () => Promise<void>;
  markAlertRead: (id: string) => void;
  markAlertsRead: () => void;
  appConfigStatus: ClientAppEvaluation | null;
  refreshAppConfig: () => Promise<void>;
  seenOrderIdsRef: React.MutableRefObject<Set<string>>;
  canInstallPwa: boolean;
  isStandalone: boolean;
  installPwa: () => Promise<boolean>;
  needsDailyGps: boolean;
  updatingGps: boolean;
  updateDailyGps: () => Promise<boolean>;
}

function getTodayIstDateKey(): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("mr");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [session, setSession] = useState<Session | null>(null);
  const [partner, setPartner] = useState<DeliveryPartner | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [partnerLoading, setPartnerLoading] = useState(true);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [togglingDuty, setTogglingDuty] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [alertLogs, setAlertLogs] = useState<AlertLogItem[]>([]);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [updatingGps, setUpdatingGps] = useState(false);
  const [gpsDateKey, setGpsDateKey] = useState<string | null>(null);
  const [liveSelfieModalOpen, setLiveSelfieModalOpen] = useState(false);
  const [appConfigStatus, setAppConfigStatus] = useState<ClientAppEvaluation | null>(null);

  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: Omit<ToastMessage, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToast({ ...msg, id });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const timeoutMs = msg.badge ? 15000 : 6000;
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, timeoutMs);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Load persisted preferences & register service worker + PWA prompt
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const savedLang = localStorage.getItem("mekisan_lang") as Lang | null;
      if (savedLang && (savedLang === "mr" || savedLang === "hi" || savedLang === "en")) {
        setLangState(savedLang);
        document.documentElement.lang = savedLang;
      }

      const savedTheme = localStorage.getItem("mekisan_theme") as "light" | "dark" | null;
      if (savedTheme === "dark") {
        setTheme("dark");
        document.documentElement.classList.add("dark");
      }

      const savedNotif = localStorage.getItem("mekisan_notif_enabled");
      if (savedNotif === "false") {
        setNotificationsEnabled(false);
      }

      if ("Notification" in window) {
        setNotifPermission(Notification.permission);
      } else {
        setNotifPermission("unsupported");
      }

      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
      setIsStandalone(standalone);
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const setLang = useCallback((nextLang: Lang) => {
    setLangState(nextLang);
    localStorage.setItem("mekisan_lang", nextLang);
    document.documentElement.lang = nextLang;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("mekisan_theme", next);
      if (next === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      return next;
    });
  }, []);

  // Supabase Auth session listener
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthLoading(false);
      if (!data.session) {
        setPartnerLoading(false);
      } else {
        try {
          const cached = localStorage.getItem("mekisan_partner_cache_v1");
          if (cached) {
            const parsed = JSON.parse(cached) as DeliveryPartner;
            if (parsed && parsed.user_id === data.session.user?.id) {
              setPartner(parsed);
              setPartnerLoading(false);
            }
          }
        } catch {}
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthLoading(false);
      if (!nextSession) {
        setPartner(null);
        setPartnerLoading(false);
      } else {
        try {
          const cached = localStorage.getItem("mekisan_partner_cache_v1");
          if (cached) {
            const parsed = JSON.parse(cached) as DeliveryPartner;
            if (parsed && parsed.user_id === nextSession.user?.id) {
              setPartner(parsed);
              setPartnerLoading(false);
              return;
            }
          }
        } catch {}
        setPartnerLoading(true);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const authFetch = useCallback(
    async (input: string, init?: RequestInit) => {
      const supabase = getSupabaseBrowserClient();
      const currentToken =
        session?.access_token || (await supabase.auth.getSession()).data.session?.access_token;

      const headers = new Headers(init?.headers);
      if (currentToken) {
        headers.set("Authorization", `Bearer ${currentToken}`);
      }
      const devId = getPartnerDeviceId();
      if (devId && !headers.has("x-device-id")) {
        headers.set("x-device-id", devId);
      }
      if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      return fetch(input, {
        ...init,
        headers,
      });
    },
    [session?.access_token]
  );

  const refreshPartner = useCallback(async (): Promise<DeliveryPartner | null> => {
    if (!session?.user) {
      setPartner(null);
      return null;
    }

    setPartnerLoading(true);
    try {
      const res = await authFetch("/api/partner", { cache: "no-store" });
      const data = await res.json();
      if (res.status === 503 && data?.migrationRequired) {
        setMigrationRequired(true);
        return null;
      }
      setMigrationRequired(false);
      if (res.ok) {
        setPartner(data.partner ?? null);
        try {
          if (data.partner) {
            localStorage.setItem("mekisan_partner_cache_v1", JSON.stringify(data.partner));
          } else {
            localStorage.removeItem("mekisan_partner_cache_v1");
          }
        } catch {}
        return data.partner ?? null;
      }
      return null;
    } catch {
      return null;
    } finally {
      setPartnerLoading(false);
    }
  }, [authFetch, session?.user]);

  useEffect(() => {
    let active = true;
    const userId = session?.user?.id;
    if (!userId) {
      return;
    }

    (async () => {
      try {
        const res = await authFetch("/api/partner", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;
        if (res.status === 401) {
          await getSupabaseBrowserClient().auth.signOut();
          if (active) {
            setSession(null);
            setPartner(null);
          }
          return;
        }
        if (res.status === 503 && data?.migrationRequired) {
          setMigrationRequired(true);
          return;
        }
        setMigrationRequired(false);
        if (res.ok) {
          setPartner(data.partner ?? null);
          try {
            if (data.partner) {
              localStorage.setItem("mekisan_partner_cache_v1", JSON.stringify(data.partner));
            }
          } catch {}
        }
      } catch {
        // Ignore network error on initial load
      } finally {
        if (active) setPartnerLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authFetch, session?.user?.id]);

  const t = TRANSLATIONS[lang];

  const appendAlertLog = useCallback((title: string, body: string) => {
    const item: AlertLogItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setAlertLogs((prev) => [item, ...prev].slice(0, 25));
  }, []);

  const markAlertRead = useCallback(
    (id: string) => {
      setAlertLogs((prev) => {
        const next = prev.map((a) => (a.id === id ? { ...a, read: true } : a));
        try {
          const prevRead: string[] = JSON.parse(
            localStorage.getItem("mk_partner_read_notif_ids_v1") || "[]"
          );
          const merged = Array.from(new Set([id, ...prevRead])).slice(0, 250);
          localStorage.setItem("mk_partner_read_notif_ids_v1", JSON.stringify(merged));
        } catch {}
        return next;
      });
      if (session?.user?.id && id.startsWith("adm:")) {
        void authFetch("/api/notifications", {
          method: "POST",
          body: JSON.stringify({
            action: "mark_read",
            notificationId: id.slice(4),
          }),
        }).catch(() => {});
      }
    },
    [authFetch, session?.user?.id]
  );

  const markAlertsRead = useCallback(() => {
    setAlertLogs((prev) => {
      const next = prev.map((a) => ({ ...a, read: true }));
      try {
        const prevRead: string[] = JSON.parse(
          localStorage.getItem("mk_partner_read_notif_ids_v1") || "[]"
        );
        const merged = Array.from(new Set([...next.map((n) => n.id), ...prevRead])).slice(0, 250);
        localStorage.setItem("mk_partner_read_notif_ids_v1", JSON.stringify(merged));
      } catch {}
      return next;
    });
    if (session?.user?.id) {
      void authFetch("/api/notifications", {
        method: "POST",
        body: JSON.stringify({ action: "mark_all_read" }),
      }).catch(() => {});
    }
  }, [authFetch, session?.user?.id]);

  const unreadCount = useMemo(
    () => alertLogs.filter((a) => !a.read).length,
    [alertLogs]
  );

  const enableNotifications = useCallback(async () => {
    setNotificationsEnabled(true);
    localStorage.setItem("mekisan_notif_enabled", "true");

    if (typeof window !== "undefined" && "Notification" in window) {
      let perm = Notification.permission;
      if (perm === "default") {
        perm = await Notification.requestPermission();
      }
      setNotifPermission(perm);

      if (perm === "granted") {
        playOrderAlertSound();
        showToast({
          title: t.appName,
          body: t.notificationsAllowed,
          type: "info",
        });
        await triggerBrowserNotification({
          title: t.appName,
          body: t.notificationsAllowed,
          tag: "mekisan-notif-enabled",
          url: "/",
        });
      } else {
        showToast({
          title: t.appName,
          body: t.notificationsBlocked,
          type: "error",
        });
      }
    }
  }, [showToast, t.appName, t.notificationsAllowed, t.notificationsBlocked]);

  const toggleNotificationsEnabled = useCallback(async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      localStorage.setItem("mekisan_notif_enabled", "false");
      showToast({
        title: t.appName,
        body: t.notificationsOff,
        type: "info",
      });
    } else {
      await enableNotifications();
    }
  }, [enableNotifications, notificationsEnabled, showToast, t.appName, t.notificationsOff]);

  const notifyNewOrder = useCallback(
    (order: Partial<DeliveryOrder>) => {
      if (!notificationsEnabled) return;

      const code = order.order_code ? `#${order.order_code}` : "";
      const village = order.village ? ` • ${order.village}` : "";
      const fee = order.delivery_fee ? ` • ₹${order.delivery_fee}` : "";
      const body = `${t.newOrderToast} ${code}${village}${fee}`.trim();

      playOrderAlertSound();
      appendAlertLog(t.appName, body);
      showToast({
        title: t.appName,
        body,
        type: "order",
      });

      triggerBrowserNotification({
        title: t.appName,
        body,
        tag: `order-${order.id || "new"}`,
        url: "/",
      });
    },
    [appendAlertLog, notificationsEnabled, showToast, t.appName, t.newOrderToast]
  );

  // Periodic GPS location updates while partner is Online
  useEffect(() => {
    if (!partner?.is_online || !session?.user) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;

    const pushGps = () => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          try {
            const res = await authFetch("/api/partner", {
              method: "PATCH",
              body: JSON.stringify({ lat, lng }),
            });
            if (res.ok) {
              const json = await res.json();
              if (json.partner) setPartner(json.partner);
            }
          } catch {
            // Silent GPS sync retry next cycle
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
      );
    };

    pushGps();
    const interval = setInterval(pushGps, 30000);
    return () => clearInterval(interval);
  }, [partner?.is_online, session?.user, authFetch]);

  const updateDailyGps = useCallback(async (): Promise<boolean> => {
    if (!partner || !session?.user || typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return false;
    }
    setUpdatingGps(true);
    try {
      const coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
        );
      });
      if (!coords) {
        showToast({
          title: t.appName,
          body: "कृपया फोनमधील GPS / Location चालू करा.",
          type: "error",
        });
        return false;
      }
      const res = await authFetch("/api/partner", {
        method: "PATCH",
        body: JSON.stringify({ lat: coords.lat, lng: coords.lng }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.partner) setPartner(json.partner);
        const todayKey = getTodayIstDateKey();
        setGpsDateKey(todayKey);
        try {
          localStorage.setItem(`mekisan_gps_date_${partner.id}`, todayKey);
        } catch {}
        showToast({
          title: t.appName,
          body: "आजचे लाइव्ह GPS लोकेशन अपडेट झाले ✓",
          type: "info",
        });
        return true;
      }
      return false;
    } finally {
      setUpdatingGps(false);
    }
  }, [authFetch, partner, session?.user, showToast, t.appName]);

  useEffect(() => {
    if (!partner?.id) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(`mekisan_gps_date_${partner.id}`);
        if (saved) {
          setGpsDateKey(saved);
          return;
        }
      } catch {}
      if (partner.gps_updated_at) {
        const istStr = new Date(
          new Date(partner.gps_updated_at).getTime() + 5.5 * 3600000
        )
          .toISOString()
          .slice(0, 10);
        setGpsDateKey(istStr);
      } else {
        setGpsDateKey(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [partner?.id, partner?.gps_updated_at]);

  const needsDailyGps = Boolean(
    partner &&
      (typeof partner.lat !== "number" ||
        typeof partner.lng !== "number" ||
        gpsDateKey !== getTodayIstDateKey())
  );

  // Global Zomato-style Realtime Order Radar across ALL Partner App tabs when Online
  useEffect(() => {
    if (!partner?.is_online || !session?.user) return;
    const supabase = getSupabaseBrowserClient();

    const checkIncomingOrders = async () => {
      if (typeof window !== "undefined" && window.location.pathname === "/") return;
      try {
        const res = await authFetch("/api/deliveries?scope=radar", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const avail = (data.availableOrders as DeliveryOrder[]) ?? [];
        for (const ord of avail) {
          if (!seenOrderIdsRef.current.has(ord.id)) {
            seenOrderIdsRef.current.add(ord.id);
            notifyNewOrder(ord);
          }
        }
      } catch {}
    };

    const channel = supabase
      .channel(`global-partner-orders-${partner.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const rec = (payload.new || {}) as {
            id?: string;
            order_code?: string | null;
            delivery_mode?: string;
            status?: string;
            delivery_partner_id?: string | null;
          };
          if (rec.order_code?.toUpperCase().startsWith("ENQ-")) return;
          if (rec.delivery_mode && rec.delivery_mode !== "delivery") return;
          if (rec.status === "accepted" && !rec.delivery_partner_id) {
            void checkIncomingOrders();
          }
        }
      )
      .subscribe();

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkIncomingOrders();
      }
    }, 5000);

    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [partner?.id, partner?.is_online, session?.user, authFetch, notifyNewOrder]);

  // Listen for Zomato-style Admin Push Notifications & KYC Status Updates
  useEffect(() => {
    if (!session?.user?.id) return;
    const supabase = getSupabaseBrowserClient();

    const syncAdminNotifications = async () => {
      try {
        const res = await authFetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          notifications?: Array<{
            id: string;
            title: string;
            message: string;
            badge?: string;
            action_route?: string | null;
            cta_label?: string | null;
            is_read?: boolean;
            created_at: string;
          }>;
        };
        const rows = json.notifications ?? [];
        let seen: string[] = [];
        let readIds: string[] = [];
        try {
          seen = JSON.parse(localStorage.getItem("mk_partner_seen_admin_notifs") || "[]");
          readIds = JSON.parse(localStorage.getItem("mk_partner_read_notif_ids_v1") || "[]");
        } catch {}
        const seenSet = new Set(seen);
        const readSet = new Set(readIds);

        // Always keep Bell Drawer alertLogs hydrated with persisted Admin pushes + local order alerts
        if (rows.length > 0) {
          setAlertLogs((prev) => {
            const adminItems: AlertLogItem[] = rows.map((r) => {
              const id = `adm:${r.id}`;
              return {
                id,
                title: r.title,
                body: r.message,
                createdAt: r.created_at,
                read: Boolean(r.is_read) || readSet.has(id),
                badge: r.badge || "INFO",
                actionRoute: r.action_route || "/",
                ctaLabel: r.cta_label || undefined,
              };
            });
            const adminIdSet = new Set(adminItems.map((a) => a.id));
            const localOrderItems = prev.filter((p) => !p.id.startsWith("adm:") && !adminIdSet.has(p.id));
            return [...adminItems, ...localOrderItems]
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 25);
          });
        }

        const isVisible =
          typeof document === "undefined" || document.visibilityState === "visible";
        const fresh = rows.filter((r) => !seenSet.has(r.id));
        if (fresh.length > 0 && isVisible) {
          const updatedSeen = [...fresh.map((f) => f.id), ...seen].slice(0, 150);
          try {
            localStorage.setItem("mk_partner_seen_admin_notifs", JSON.stringify(updatedSeen));
          } catch {}
          const top = fresh[0];
          showToast({
            title: top.title,
            body: top.message,
            type: top.badge === "KYC_REJECTED" || top.badge === "URGENT" ? "error" : "info",
            badge: top.badge || "LIVE",
            actionRoute: top.action_route || (String(top.badge || "").startsWith("KYC") ? "/profile?panel=edit" : "/"),
            ctaLabel: top.cta_label || "Open",
          });
          if (notificationsEnabled) {
            void playOrderAlertSound();
            void triggerBrowserNotification({
              title: top.title,
              body: top.message,
              url: top.action_route || "/profile?panel=edit",
              tag: `mekisan-admin-${top.id}`,
            });
          }
          if (fresh.some((f) => String(f.badge || "").startsWith("KYC"))) {
            const pRes = await authFetch("/api/partner", { cache: "no-store" });
            if (pRes.ok) {
              const pJson = await pRes.json();
              if (pJson?.partner) setPartner(pJson.partner);
            }
          }
        }
      } catch {}
    };

    void syncAdminNotifications();

    const channel = supabase
      .channel(`partner-admin-notifs-${session.user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "app_notifications" },
        () => {
          void syncAdminNotifications();
        }
      )
      .subscribe();

    const onFocusOrVis = () => {
      if (document.visibilityState === "visible") {
        void syncAdminNotifications();
      }
    };
    window.addEventListener("focus", onFocusOrVis);
    document.addEventListener("visibilitychange", onFocusOrVis);

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncAdminNotifications();
      }
    }, 5000);

    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", onFocusOrVis);
      document.removeEventListener("visibilitychange", onFocusOrVis);
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, authFetch, showToast, notificationsEnabled]);

  const refreshAppConfig = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        platform: "android",
        version: CURRENT_PARTNER_APP_VERSION,
      });
      if (session?.user?.id) qs.set("userId", session.user.id);
      if (partner?.phone) qs.set("phone", partner.phone);
      if (session?.user?.email) qs.set("email", session.user.email);
      const res = await fetch(`/api/app-config?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as ClientAppEvaluation;
        setAppConfigStatus(json);
      }
    } catch {}
  }, [partner?.phone, session?.user?.email, session?.user?.id]);

  useEffect(() => {
    void refreshAppConfig();
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshAppConfig();
      }
    }, 10000);
    const onVisOrFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshAppConfig();
      }
    };
    window.addEventListener("focus", onVisOrFocus);
    document.addEventListener("visibilitychange", onVisOrFocus);

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel("partner-app-config")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_system_settings" },
        () => {
          void refreshAppConfig();
        }
      )
      .subscribe();

    return () => {
      clearInterval(poll);
      window.removeEventListener("focus", onVisOrFocus);
      document.removeEventListener("visibilitychange", onVisOrFocus);
      supabase.removeChannel(channel);
    };
  }, [refreshAppConfig]);

  const toggleOnline = useCallback(async () => {
    if (!partner || togglingDuty) return;
    setTogglingDuty(true);

    const nextOnline = !partner.is_online;

    // Request browser notification permission on the Go Online user gesture
    if (
      nextOnline &&
      notificationsEnabled &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      Notification.requestPermission()
        .then((perm) => setNotifPermission(perm))
        .catch(() => {});
    }

    let lat = partner.lat;
    let lng = partner.lng;

    if (nextOnline && typeof navigator !== "undefined" && "geolocation" in navigator) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            resolve();
          },
          () => resolve(),
          { enableHighAccuracy: true, timeout: 4500 }
        );
      });
    }

    try {
      const res = await authFetch("/api/partner", {
        method: "PATCH",
        body: JSON.stringify({
          is_online: nextOnline,
          lat,
          lng,
          device_fingerprint_id: getPartnerDeviceId(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data.partner) setPartner(data.partner);
      } else {
        if (data.code === "LIVE_SELFIE_REQUIRED") {
          setLiveSelfieModalOpen(true);
        }
        showToast({
          title: t.appName,
          body: data.error || "Unable to update duty status",
          type: "error",
        });
      }
    } finally {
      setTogglingDuty(false);
    }
  }, [authFetch, notificationsEnabled, partner, showToast, t.appName, togglingDuty]);

  const submitLiveSelfieGoOnline = useCallback(
    async (selfieUrl: string) => {
      if (!partner || !selfieUrl.trim()) return;
      setTogglingDuty(true);
      try {
        const res = await authFetch("/api/partner", {
          method: "PATCH",
          body: JSON.stringify({
            is_online: true,
            live_selfie_url: selfieUrl.trim(),
            device_fingerprint_id: getPartnerDeviceId(),
            lat: partner.lat,
            lng: partner.lng,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast({
            title: t.appName,
            body: data.error || "Live selfie verification failed",
            type: "error",
          });
          return;
        }
        if (data.partner) setPartner(data.partner);
        setLiveSelfieModalOpen(false);
        showToast({
          title: t.appName,
          body: "Live Selfie Verified ✓ You are now Online!",
          type: "info",
        });
      } finally {
        setTogglingDuty(false);
      }
    },
    [authFetch, partner, showToast, t.appName]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    try {
      localStorage.removeItem("mekisan_partner_cache_v1");
    } catch {}
    setSession(null);
    setPartner(null);
  }, []);

  const installPwa = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      t,
      theme,
      toggleTheme,
      session,
      user: session?.user ?? null,
      partner,
      setPartner,
      authLoading,
      partnerLoading,
      migrationRequired,
      togglingDuty,
      toggleOnline,
      liveSelfieModalOpen,
      setLiveSelfieModalOpen,
      submitLiveSelfieGoOnline,
      refreshPartner,
      authFetch,
      signOut,
      toast,
      showToast,
      dismissToast,
      notifyNewOrder,
      notificationsEnabled,
      notifPermission,
      alertLogs,
      unreadCount,
      enableNotifications,
      toggleNotificationsEnabled,
      markAlertRead,
      markAlertsRead,
      appConfigStatus,
      refreshAppConfig,
      seenOrderIdsRef,
      canInstallPwa: Boolean(deferredPrompt),
      isStandalone,
      installPwa,
      needsDailyGps,
      updatingGps,
      updateDailyGps,
    }),
    [
      lang,
      setLang,
      t,
      theme,
      toggleTheme,
      session,
      partner,
      authLoading,
      partnerLoading,
      migrationRequired,
      togglingDuty,
      toggleOnline,
      liveSelfieModalOpen,
      submitLiveSelfieGoOnline,
      refreshPartner,
      authFetch,
      signOut,
      toast,
      showToast,
      dismissToast,
      notifyNewOrder,
      notificationsEnabled,
      notifPermission,
      alertLogs,
      unreadCount,
      enableNotifications,
      toggleNotificationsEnabled,
      markAlertRead,
      markAlertsRead,
      appConfigStatus,
      refreshAppConfig,
      deferredPrompt,
      isStandalone,
      installPwa,
      needsDailyGps,
      updatingGps,
      updateDailyGps,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
