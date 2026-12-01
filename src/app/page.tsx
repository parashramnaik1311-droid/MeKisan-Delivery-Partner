"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  Power,
  Radar,
  RefreshCw,
  Store,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { ActiveDeliveryCard } from "@/components/ActiveDeliveryCard";
import { useApp } from "@/components/AppProvider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { DeliveryOrder } from "@/lib/types";

export default function RadarHomePage() {
  const {
    t,
    partner,
    authFetch,
    toggleOnline,
    togglingDuty,
    showToast,
    notifyNewOrder,
    seenOrderIdsRef,
  } = useApp();

  const [activeOrder, setActiveOrder] = useState<DeliveryOrder | null>(null);
  const [availableOrders, setAvailableOrders] = useState<DeliveryOrder[]>([]);
  const [todayStats, setTodayStats] = useState({ deliveries: 0, earnings: 0 });
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const initialLoadDoneRef = useRef(false);

  const fetchRadar = useCallback(
    async (silent = false) => {
      if (!partner) return;
      if (!silent) setLoading(true);
      try {
        const res = await authFetch("/api/deliveries?scope=radar", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();

        const nextActive = (data.activeOrder as DeliveryOrder | null) ?? null;
        const nextAvail = (data.availableOrders as DeliveryOrder[]) ?? [];
        const nextStats = data.todayStats ?? { deliveries: 0, earnings: 0 };

        setActiveOrder(nextActive);
        setAvailableOrders(nextAvail);
        setTodayStats(nextStats);

        // Notify on newly arrived available orders while partner is Online
        if (initialLoadDoneRef.current && partner.is_online) {
          for (const ord of nextAvail) {
            if (!seenOrderIdsRef.current.has(ord.id)) {
              seenOrderIdsRef.current.add(ord.id);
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

  // Supabase Realtime + 8-second polling when Online
  useEffect(() => {
    if (!partner) return;

    const pollInterval = setInterval(() => {
      fetchRadar(true);
    }, 8000);

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`delivery-radar-${partner.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: "delivery_mode=eq.delivery",
        },
        (payload) => {
          const record = (payload.new || {}) as {
            id?: string;
            order_code?: string | null;
            status?: string;
            delivery_partner_id?: string | null;
          };
          if (record.order_code?.toUpperCase().startsWith("ENQ-")) {
            return;
          }
          fetchRadar(true);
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
          lat: partner?.lat ?? undefined,
          lng: partner?.lng ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.code === "ALREADY_CLAIMED"
            ? t.orderAlreadyClaimed
            : data.code === "ACTIVE_ORDER_EXISTS"
            ? t.activeOrderExists
            : data.error || "Failed to accept order";
        showToast({ title: t.appName, body: msg, type: "error" });
        fetchRadar(true);
        return;
      }

      setActiveOrder(data.order ?? null);
      setAvailableOrders((prev) => prev.filter((o) => o.id !== orderId));
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <MobileShell>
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

      {/* Active Delivery Workflow */}
      {activeOrder && (
        <ActiveDeliveryCard
          order={activeOrder}
          onUpdated={(updated) => {
            setActiveOrder(updated);
            if (!updated) {
              fetchRadar(true);
            }
          }}
        />
      )}

      {/* Available Nearby Orders Feed */}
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
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                {t.availableOrders}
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
            <p className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
              {t.goOnlineHint}
            </p>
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

        {loading && availableOrders.length === 0 ? (
          <div className="rounded-[24px] bg-white dark:bg-[#102016] p-8 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/60">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          </div>
        ) : availableOrders.length === 0 ? (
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
        ) : (
          <div className="space-y-3">
            {availableOrders.map((order) => (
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
                      {order.distance_km !== null
                        ? `${order.distance_km} ${t.kmAway}`
                        : t.distanceUnknown}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block px-2.5 py-1 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black">
                      +₹{order.delivery_fee ?? 40}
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
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 px-1">
                  <span>
                    {order.items?.length ?? 0} {t.itemsCount}
                  </span>
                  <span className="font-bold">
                    {t.orderTotal}: ₹{order.total_amount ?? 0}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={claimingId !== null || Boolean(activeOrder)}
                  onClick={() => handleAcceptOrder(order.id)}
                  className="w-full py-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-50"
                >
                  {claimingId === order.id && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {claimingId === order.id
                      ? t.accepting
                      : activeOrder
                      ? t.activeOrderExists
                      : t.acceptDelivery}
                  </span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </MobileShell>
  );
}
