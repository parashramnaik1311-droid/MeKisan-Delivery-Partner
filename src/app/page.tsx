"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  Power,
  QrCode,
  Radar,
  RefreshCw,
  Store,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { ActiveDeliveryCard } from "@/components/ActiveDeliveryCard";
import { BuyerQrPaymentCard } from "@/components/BuyerQrPaymentCard";
import { IncomingOrderAlertModal } from "@/components/IncomingOrderAlertModal";
import { useApp } from "@/components/AppProvider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPartnerDeviceId } from "@/lib/deviceFingerprint";
import type { CodWalletState, DeliveryOrder } from "@/lib/types";

export default function RadarHomePage() {
  const {
    t,
    partner,
    authFetch,
    toggleOnline,
    togglingDuty,
    setLiveSelfieModalOpen,
    showToast,
    notifyNewOrder,
    seenOrderIdsRef,
  } = useApp();

  const [activeOrders, setActiveOrders] = useState<DeliveryOrder[]>([]);
  const [availableOrders, setAvailableOrders] = useState<DeliveryOrder[]>([]);
  const [incomingAlertOrder, setIncomingAlertOrder] =
    useState<DeliveryOrder | null>(null);
  const [todayStats, setTodayStats] = useState({ deliveries: 0, earnings: 0 });
  const [codWallet, setCodWallet] = useState<CodWalletState | null>(null);
  const [waitingAvailableCount, setWaitingAvailableCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [showQuickQr, setShowQuickQr] = useState(false);
  const [isPreviewAlert, setIsPreviewAlert] = useState(false);
  const initialLoadDoneRef = useRef(false);
  const rejectedOrderIdsRef = useRef<Set<string>>(new Set());

  const activeOrder = activeOrders[0] ?? null;

  const fetchRadar = useCallback(
    async (silent = false) => {
      if (!partner) return;
      const cacheKey = `mekisan_radar_cache_v1_${partner.id}`;
      let hasCache = false;
      if (!silent) {
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (Array.isArray(parsed?.activeOrders)) setActiveOrders(parsed.activeOrders);
            if (Array.isArray(parsed?.availableOrders)) setAvailableOrders(parsed.availableOrders);
            if (parsed?.todayStats) setTodayStats(parsed.todayStats);
            hasCache = true;
          }
        } catch {}
      }
      if (hasCache) {
        setLoading(false);
      } else if (!silent) {
        setLoading(true);
      }
      try {
        const res = await authFetch("/api/deliveries?scope=radar", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();

        const nextActiveList = Array.isArray(data.activeOrders)
          ? (data.activeOrders as DeliveryOrder[])
          : data.activeOrder
          ? [data.activeOrder as DeliveryOrder]
          : [];
        const nextAvail = (data.availableOrders as DeliveryOrder[]) ?? [];
        const nextStats = data.todayStats ?? { deliveries: 0, earnings: 0 };

        setActiveOrders(nextActiveList);
        setAvailableOrders(nextAvail);
        setWaitingAvailableCount(Number(data.waitingAvailableCount ?? nextAvail.length));
        setTodayStats(nextStats);
        if (data.codWallet) setCodWallet(data.codWallet as CodWalletState);

        try {
          localStorage.setItem(
            cacheKey,
            JSON.stringify({
              activeOrders: nextActiveList.slice(0, 10),
              availableOrders: nextAvail.slice(0, 15),
              todayStats: nextStats,
            })
          );
        } catch {}

        // Notify on newly arrived available orders while partner is Online
        if (initialLoadDoneRef.current && partner.is_online) {
          for (const ord of nextAvail) {
            if (
              !seenOrderIdsRef.current.has(ord.id) &&
              !rejectedOrderIdsRef.current.has(ord.id)
            ) {
              seenOrderIdsRef.current.add(ord.id);
              setIsPreviewAlert(false);
              setIncomingAlertOrder(ord);
              notifyNewOrder(ord);
            }
          }
        } else {
          for (const ord of nextAvail) {
            seenOrderIdsRef.current.add(ord.id);
          }
          initialLoadDoneRef.current = true;
        }
      } finally {
        setLoading(false);
      }
    },
    [authFetch, notifyNewOrder, partner, seenOrderIdsRef]
  );

  // Initial fetch when partner loads
  useEffect(() => {
    if (!partner) return;
    const id = requestAnimationFrame(() => {
      void fetchRadar(false);
    });
    return () => cancelAnimationFrame(id);
  }, [partner, fetchRadar]);

  // Supabase Realtime + 6-second polling for instant order alerts
  useEffect(() => {
    if (!partner) return;

    const pollInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchRadar(true);
      }
    }, 4000);

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`delivery-radar-${partner.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const record = (payload.new || {}) as {
            id?: string;
            order_code?: string | null;
            delivery_mode?: string;
          };
          if (record.order_code?.toUpperCase().startsWith("ENQ-")) return;
          if (record.delivery_mode && record.delivery_mode !== "delivery") return;
          void fetchRadar(true);
        }
      )
      .subscribe();

    return () => {
      clearInterval(pollInterval);
      supabase.removeChannel(channel);
    };
  }, [partner, fetchRadar]);

  const handleAcceptOrder = async (orderId: string) => {
    setClaimingId(orderId);
    try {
      const res = await authFetch("/api/deliveries", {
        method: "PATCH",
        body: JSON.stringify({
          orderId,
          action: "accept",
          device_fingerprint_id: getPartnerDeviceId(),
          lat: partner?.lat ?? undefined,
          lng: partner?.lng ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.codWallet) setCodWallet(data.codWallet as CodWalletState);
        if (data.code === "LIVE_SELFIE_REQUIRED") {
          setLiveSelfieModalOpen(true);
        }
        const msg =
          data.code === "COD_LIMIT_EXCEEDED"
            ? t.codLimitExceededTitle
            : data.code === "ALREADY_CLAIMED"
            ? t.orderAlreadyClaimed
            : data.code === "ACTIVE_ORDER_EXISTS"
            ? t.activeOrderExists
            : data.error || "Failed to accept order";
        showToast({ title: t.appName, body: msg, type: "error" });
        void fetchRadar(true);
        return;
      }

      if (data.order) {
        setActiveOrders((prev) => [data.order as DeliveryOrder, ...prev.filter((x) => x.id !== data.order.id)]);
      }
      setIncomingAlertOrder(null);
      setAvailableOrders((prev) => prev.filter((o) => o.id !== orderId));
    } finally {
      setClaimingId(null);
    }
  };

  // Listen for manual "Preview Order Slider" event from Bell Drawer
  useEffect(() => {
    if (!partner) return;
    const handlePreview = () => {
      const sampleOrder: DeliveryOrder = availableOrders[0] || {
        id: "demo-order-preview",
        order_code: "MK-2048",
        farmer_name: "Ramesh Patil",
        mobile: "9876543210",
        village: partner.village || "Baramati",
        shop_id: "demo-shop",
        items: [
          { name: "IFFCO Urea 45kg", quantity: 2, unit: "Bags", price: 534 },
          { name: "Hybrid Maize Seed", quantity: 1, unit: "Packet", price: 420 },
        ],
        total_amount: 954,
        delivery_mode: "delivery",
        status: "accepted",
        delivery_partner_id: null,
        delivery_status: "ready_for_pickup",
        delivery_fee: 50,
        pickup_otp: null,
        delivery_otp: null,
        picked_up_at: null,
        delivered_at: null,
        partner_lat: partner.lat,
        partner_lng: partner.lng,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        shop: {
          id: "demo-shop",
          shop_name: "Shri Krishi Seva Kendra",
          village: partner.village || "Baramati",
          district: partner.district || "Pune",
          address: "Main Market Road",
          phone: "9876500000",
          lat: partner.lat ?? 18.1514,
          lng: partner.lng ?? 74.5777,
        },
        distance_km: 2.4,
      };
      setIsPreviewAlert(availableOrders.length === 0);
      setIncomingAlertOrder(sampleOrder);
      notifyNewOrder(sampleOrder);
    };

    window.addEventListener("mekisan:preview-order-alert", handlePreview);
    return () => {
      window.removeEventListener("mekisan:preview-order-alert", handlePreview);
    };
  }, [availableOrders, notifyNewOrder, partner]);

  const handleRejectOrder = async (orderId: string) => {
    rejectedOrderIdsRef.current.add(orderId);
    setIncomingAlertOrder(null);
    setIsPreviewAlert(false);
    setAvailableOrders((prev) => prev.filter((o) => o.id !== orderId));
    try {
      await authFetch("/api/deliveries", {
        method: "PATCH",
        body: JSON.stringify({ orderId, action: "decline" }),
      });
    } catch {}
    showToast({
      title: t.appName,
      body: t.orderRejectedToast,
      type: "info",
    });
  };

  return (
    <MobileShell>
      {/* Full Incoming Order Alert Modal with Direction Map & Big Accept/Reject Slider */}
      {incomingAlertOrder && (
        <IncomingOrderAlertModal
          order={incomingAlertOrder}
          isPreview={isPreviewAlert}
          busy={claimingId === incomingAlertOrder.id}
          onAccept={() => {
            if (isPreviewAlert) {
              setIncomingAlertOrder(null);
              setIsPreviewAlert(false);
              showToast({
                title: t.appName,
                body: "Demo order accepted!",
                type: "info",
              });
              return;
            }
            void handleAcceptOrder(incomingAlertOrder.id);
          }}
          onReject={() => handleRejectOrder(incomingAlertOrder.id)}
          onClose={() => {
            setIncomingAlertOrder(null);
            setIsPreviewAlert(false);
          }}
        />
      )}

      {/* Partner KYC Status Banner if pending / rejected */}
      {partner && (String(partner.kyc_status || "").toLowerCase() !== "verified" || partner.verified === false) && (
        <section
          className={`rounded-[20px] p-4 border shadow-sm space-y-2 ${
            String(partner.kyc_status || "").toLowerCase() === "rejected"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-amber-300 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-black uppercase">
                {String(partner.kyc_status || "").toLowerCase() === "rejected"
                  ? "❌ KYC Documents Rejected — Fix Required"
                  : "⏳ KYC Verification Pending Admin View-Only Approval"}
              </p>
              <p className="text-xs font-semibold mt-0.5">
                {String(partner.kyc_status || "").toLowerCase() === "rejected"
                  ? partner.kyc_rejection_reason ||
                    "Check highlighted documents in Profile and re-upload clear photos."
                  : "Your documents passed automated screening. Go Online unlocks once Admin verifies & approves your docs."}
              </p>
            </div>
            <Link
              href="/profile?panel=edit"
              className="shrink-0 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-black text-white"
            >
              Fix / View Docs
            </Link>
          </div>
          {partner.kyc_doc_errors && Object.keys(partner.kyc_doc_errors).length > 0 && (
            <ul className="list-disc pl-4 text-[11px] font-bold space-y-0.5">
              {Object.entries(partner.kyc_doc_errors).map(([k, msg]) => (
                <li key={k}>{msg}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Today's Stats Strip */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-[20px] bg-white dark:bg-[#102016] p-3 border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {t.todayDeliveries}
          </p>
          <p className="text-xl font-black text-emerald-900 dark:text-white mt-0.5">
            {todayStats.deliveries}
          </p>
        </div>

        <div className="rounded-[20px] bg-white dark:bg-[#102016] p-3 border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {t.todayEarnings}
          </p>
          <p className="text-xl font-black text-emerald-700 dark:text-[#FDD835] mt-0.5 flex items-center">
            <IndianRupee className="w-4 h-4 mr-0.5" />
            {todayStats.earnings}
          </p>
        </div>

        <div className="rounded-[20px] bg-white dark:bg-[#102016] p-3 border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
          <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {t.dutyStatus}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                partner?.is_online ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
              {partner?.is_online ? t.online : t.offline}
            </span>
          </div>
        </div>
      </section>

      {/* COD Cash Wallet Limit Banner / Status Bar */}
      {codWallet && codWallet.payableToCompany > 0 && (
        <Link
          href="/earnings#cod-wallet"
          className={`flex items-center justify-between gap-2.5 rounded-[20px] px-4 py-3 border shadow-sm transition ${
            codWallet.isLimitExceeded
              ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {codWallet.isLimitExceeded ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <Banknote className="w-5 h-5 text-amber-700 dark:text-[#FDD835] shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-black truncate">
                {codWallet.isLimitExceeded
                  ? t.codLimitExceededTitle
                  : `${t.payableToCompanyLabel}: -₹${codWallet.payableToCompany}`}
              </p>
              <p className="text-[11px] opacity-85 truncate">
                {t.codLimitLabel}: ₹{codWallet.payableToCompany} / ₹{codWallet.codCashLimit} ({codWallet.limitUsagePct}%)
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-extrabold ${
              codWallet.isLimitExceeded
                ? "bg-rose-600 text-white"
                : "bg-[#FDD835] text-emerald-950"
            }`}
          >
            {t.settleCodOnlineBtn} →
          </span>
        </Link>
      )}

      {/* Active Accepted Orders — Front and center at top of Home Screen */}
      {activeOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{t.activeDelivery}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                {activeOrders.length}
              </span>
            </h2>
          </div>
          <div className="space-y-4">
            {activeOrders.map((ord) => (
              <ActiveDeliveryCard
                key={ord.id}
                order={ord}
                onUpdated={(updated) => {
                  if (!updated) {
                    setActiveOrders((prev) => prev.filter((x) => x.id !== ord.id));
                    void fetchRadar(true);
                  } else {
                    setActiveOrders((prev) =>
                      prev.map((x) => (x.id === updated.id ? updated : x))
                    );
                  }
                }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Quick Buyer Payment QR Generator Trigger */}
      <section className="space-y-2.5">
        <button
          type="button"
          onClick={() => setShowQuickQr((prev) => !prev)}
          className="w-full rounded-[20px] bg-white dark:bg-[#102016] px-4 py-3 border border-emerald-200 dark:border-emerald-800 shadow-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {t.collectPayment}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {t.enterOrderNumber}
              </p>
            </div>
          </div>
          <span className="px-3 py-2 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black shadow-sm flex items-center gap-1 shrink-0">
            <QrCode className="w-3.5 h-3.5" />
            <span>Generate QR</span>
          </span>
        </button>

        {showQuickQr && (
          <BuyerQrPaymentCard
            initialOrder={activeOrder}
            onPaymentCollected={(updated) => {
              setActiveOrders((prev) =>
                prev.map((o) => (o.id === updated.id ? updated : o))
              );
            }}
            onClose={() => setShowQuickQr(false)}
          />
        )}
      </section>

      {/* Radar Available Nearby Orders Feed */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className="relative flex items-center justify-center w-7 h-7">
              {partner?.is_online && (
                <span className="absolute inset-0 rounded-full bg-emerald-500/30 radar-ping" />
              )}
              <Radar className="w-4 h-4 text-emerald-700 dark:text-emerald-300 relative" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                <span>{t.availableOrders}</span>
                {availableOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 text-[10px] font-black">
                    {availableOrders.length}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.nearbySubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchRadar(false)}
            className="px-2.5 py-1.5 rounded-full bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shadow-sm"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            <span>{t.refreshing}</span>
          </button>
        </div>

        {!partner?.is_online && (
          <div className="rounded-[24px] mk-gradient-subtle border border-emerald-300/70 dark:border-emerald-800 p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
                {t.goOnlineHint}
              </p>
              {waitingAvailableCount > 0 && (
                <p className="text-[11px] font-black text-emerald-700 dark:text-[#FDD835]">
                  {waitingAvailableCount} ऑर्डर जवळ उपलब्ध आहेत!
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={togglingDuty}
              onClick={toggleOnline}
              className="px-3.5 py-2 rounded-full mk-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 shadow-md"
            >
              <Power className="w-3.5 h-3.5 text-[#FDD835]" />
              <span>{t.goOnlineNow}</span>
            </button>
          </div>
        )}

        {loading && availableOrders.length === 0 && activeOrders.length === 0 ? (
          <div className="rounded-[24px] bg-white dark:bg-[#102016] p-8 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/60">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          </div>
        ) : availableOrders.length === 0 && activeOrders.length === 0 ? (
          <div className="rounded-[24px] bg-white dark:bg-[#102016] p-6 text-center border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-2">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t.noOrdersTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
              {t.noOrdersSubtitle}
            </p>
          </div>
        ) : availableOrders.length === 0 ? null : (
          <div className="space-y-3">
            {availableOrders.map((order) => {
              const partnerEarn =
                order.partner_earning ??
                Math.max(
                  0,
                  (order.delivery_fee ?? 20) -
                    Math.round((order.delivery_fee ?? 20) * 0.25)
                );
              return (
              <article
                key={order.id}
                className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-md space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-100 font-mono text-[11px] font-extrabold">
                      {order.order_code || order.id.slice(0, 8)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                      {order.distance_meters !== null && order.distance_meters !== undefined && order.distance_meters < 1000
                        ? `${order.distance_meters} m`
                        : order.distance_km !== null
                        ? `${order.distance_km} ${t.kmAway}`
                        : t.distanceUnknown}
                    </span>
                    {order.search_radius_m ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold">
                        Ring ≤{order.search_radius_m >= 1000 ? `${order.search_radius_m / 1000}km` : `${order.search_radius_m}m`}
                      </span>
                    ) : null}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block px-2.5 py-1 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black">
                      +₹{partnerEarn}
                    </span>
                  </div>
                </div>

                {/* Route Shop -> Farmer */}
                <div className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] p-3 space-y-2 border border-slate-100 dark:border-emerald-900/50">
                  <div className="flex items-center gap-2 text-xs">
                    <Store className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    <span className="font-extrabold text-slate-900 dark:text-white truncate">
                      {order.shop?.shop_name || "Agro Shop"}
                    </span>
                    {order.shop?.village && (
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        ({order.shop.village})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="font-bold truncate">
                      {order.farmer_name || "Farmer"}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      • {order.village || "Village"}
                    </span>
                  </div>
                </div>

                {/* Summary row */}
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-600 dark:text-slate-300 px-1">
                  <span>
                    {order.items?.length ?? 0} {t.itemsCount}
                    {order.payout_breakdown
                      ? ` • ${order.payout_breakdown.total_trip_km} km (${order.payout_breakdown.first_mile_km}+${order.payout_breakdown.last_mile_km})`
                      : ""}
                  </span>
                  <span className="font-bold">
                    {t.orderTotal}: ₹{order.total_amount ?? 0}
                  </span>
                </div>
                {order.payout_breakdown && (
                  <p className="px-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Base ₹{order.payout_breakdown.base_pay}
                    {order.payout_breakdown.long_distance_pay > 0
                      ? ` + Dist ₹${order.payout_breakdown.long_distance_pay}`
                      : ""}
                    {order.payout_breakdown.order_value_pay > 0
                      ? ` + Order Val ₹${order.payout_breakdown.order_value_pay}`
                      : ""}
                    {order.payout_breakdown.surge_pay > 0
                      ? ` + ${order.payout_breakdown.surge_label || "Surge"} ₹${order.payout_breakdown.surge_pay}`
                      : ""}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={claimingId !== null}
                    onClick={() => {
                      setIsPreviewAlert(false);
                      setIncomingAlertOrder(order);
                    }}
                    className="py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold"
                  >
                    {t.routeMapTitle.split(" ")[0]} / {t.slideToReject.replace("← ", "")}
                  </button>
                  <button
                    type="button"
                    disabled={claimingId !== null}
                    onClick={() => handleAcceptOrder(order.id)}
                    className="py-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    {claimingId === order.id && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>
                      {claimingId === order.id ? t.accepting : t.acceptDelivery}
                    </span>
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </MobileShell>
  );
}
