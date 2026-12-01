"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Loader2,
  MapPin,
  Radio,
  Store,
  UserCheck,
  XCircle,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { ActiveDeliveryCard } from "@/components/ActiveDeliveryCard";
import { useApp } from "@/components/AppProvider";
import type { DeliveryOrder, DeliveryStatus } from "@/lib/types";

type FilterTab = "active" | "completed" | "all";

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function DeliveriesHistoryPage() {
  const { t, partner, authFetch } = useApp();
  const [filter, setFilter] = useState<FilterTab>("all");
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (silent = false) => {
      if (!partner) return;
      if (!silent) setLoading(true);
      try {
        const res = await authFetch(
          `/api/deliveries?scope=history&filter=${filter}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = await res.json();
          setOrders((data.historyOrders as DeliveryOrder[]) ?? []);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authFetch, filter, partner]
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void loadOrders(false);
    });
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadOrders(true);
      }
    }, 5000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(interval);
    };
  }, [loadOrders]);

  const filterButtons: { id: FilterTab; label: string }[] = [
    { id: "active", label: t.filterActive },
    { id: "completed", label: t.filterCompleted },
    { id: "all", label: t.filterAll },
  ];

  const getStatusLabel = (order: DeliveryOrder): string => {
    const ds = order.delivery_status as DeliveryStatus | null;
    if (ds && t.statusLabels[ds]) return t.statusLabels[ds];
    if (order.status === "delivered") return t.statusLabels.delivered;
    return order.status;
  };

  return (
    <MobileShell>
      {/* Filter Pills */}
      <div className="rounded-[24px] bg-white dark:bg-[#102016] p-1.5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm grid grid-cols-3 gap-1.5">
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => {
              setLoading(true);
              setFilter(btn.id);
            }}
            className={`py-2.5 rounded-[18px] text-xs font-extrabold transition-all ${
              filter === btn.id
                ? "mk-gradient text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/40"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-[24px] bg-white dark:bg-[#102016] p-10 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/60">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-[#102016] p-8 text-center border border-emerald-100 dark:border-emerald-900/60 space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
            <ClipboardList className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.noDeliveriesYet}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isCancelled =
              order.status === "cancelled" || order.status === "rejected";
            const isDone =
              !isCancelled &&
              (order.delivery_status === "delivered" || order.status === "delivered");
            const isActiveOrder = !isDone && !isCancelled;
            const isExpanded = expandedId === order.id;
            const partnerEarning =
              order.partner_earning ??
              Math.max(
                0,
                (order.delivery_fee ?? 20) -
                  Math.round((order.delivery_fee ?? 20) * 0.25)
              );

            if (isActiveOrder) {
              return (
                <div key={order.id} className="space-y-2">
                  <ActiveDeliveryCard
                    order={order}
                    onUpdated={(updated) => {
                      if (!updated) {
                        void loadOrders(true);
                      } else {
                        setOrders((prev) =>
                          prev.map((x) => (x.id === updated.id ? updated : x))
                        );
                      }
                    }}
                  />
                </div>
              );
            }

            return (
              <article
                key={order.id}
                className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-100 font-mono text-[11px] font-extrabold">
                      {order.order_code || order.id.slice(0, 8)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1 ${
                        isCancelled
                          ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                          : isDone
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200"
                      }`}
                    >
                      {isCancelled ? (
                        <XCircle className="w-3 h-3" />
                      ) : isDone ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : null}
                      {getStatusLabel(order)}
                    </span>
                    {order.payment_collected && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold border border-emerald-200 dark:border-emerald-800">
                        {t.paymentReceivedBadge}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-2.5 py-0.5 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black inline-block">
                      +₹{partnerEarning}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      {order.shop?.shop_name || order.village || "Shop"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-semibold">
                      {order.farmer_name || "Farmer"}
                    </span>
                    <span className="flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
                      <MapPin className="w-3 h-3" />
                      {order.village || "Village"}
                    </span>
                  </div>
                </div>

                {isCancelled && order.cancel_reason && (
                  <p className="rounded-xl bg-rose-50 dark:bg-rose-950/30 px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    रद्द कारण: {order.cancel_reason}
                  </p>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-emerald-900/50 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatTimestamp(order.delivered_at || order.updated_at)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {t.orderTotal}: ₹{order.total_amount ?? 0}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : order.id)
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1"
                    >
                      <Radio className="w-3 h-3" />
                      <span>{t.liveTimeline}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] p-3 border border-slate-100 dark:border-emerald-900/50 space-y-1.5">
                    {order.tracking_events && order.tracking_events.length > 0 ? (
                      order.tracking_events.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200"
                        >
                          <span className="truncate">
                            • {ev.note || ev.status}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {formatTimestamp(ev.created_at)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <p>• Created: {formatTimestamp(order.created_at)}</p>
                        {order.picked_up_at && (
                          <p>• Picked Up: {formatTimestamp(order.picked_up_at)}</p>
                        )}
                        {order.delivered_at && (
                          <p>• Delivered: {formatTimestamp(order.delivered_at)}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </MobileShell>
  );
}
