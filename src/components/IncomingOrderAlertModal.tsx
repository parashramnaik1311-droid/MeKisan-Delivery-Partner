"use client";

import { BellRing, Package, X } from "lucide-react";
import { useApp } from "./AppProvider";
import { DirectionRouteMap } from "./DirectionRouteMap";
import { AcceptRejectSlider } from "./AcceptRejectSlider";
import type { DeliveryOrder, OrderItem } from "@/lib/types";

interface IncomingOrderAlertModalProps {
  order: DeliveryOrder;
  busy?: boolean;
  isPreview?: boolean;
  onAccept: () => void;
  onReject: () => void;
  onClose: () => void;
}

function formatItem(item: OrderItem): string {
  const name = item.name || item.product_name || item.title || "Item";
  const qty = item.quantity ?? item.qty ?? 1;
  const unit = item.unit ? ` ${item.unit}` : "";
  return `${name} × ${qty}${unit}`;
}

export function IncomingOrderAlertModal({
  order,
  busy = false,
  isPreview = false,
  onAccept,
  onReject,
  onClose,
}: IncomingOrderAlertModalProps) {
  const { t } = useApp();

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-[28px] bg-white dark:bg-[#102016] border-2 border-[#FDD835] shadow-2xl">
        {/* Urgent Incoming Order Header */}
        <div className="mk-gradient px-4 py-3.5 text-white flex items-center justify-between gap-2 sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FDD835] text-emerald-950 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <p className="text-xs font-black text-[#FDD835] uppercase tracking-wide">
                {t.incomingOrderTitle} {isPreview ? "(DEMO)" : ""}
              </p>
              <p className="text-xs font-mono font-bold text-white">
                {order.order_code || order.id.slice(0, 8)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#FDD835] text-emerald-950 text-xs font-black">
              +₹
              {order.partner_earning ??
                Math.max(
                  0,
                  (order.delivery_fee ?? 20) -
                    Math.round((order.delivery_fee ?? 20) * 0.25)
                )}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/25"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Direction-Wise Pickup -> Delivery Map */}
          <DirectionRouteMap order={order} />

          {/* Rate Card Payout Breakdown */}
          {order.payout_breakdown && (
            <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between font-extrabold text-emerald-900 dark:text-[#FDD835]">
                <span>{t.firstPlusLastMileLabel}: {order.payout_breakdown.total_trip_km} km</span>
                <span>+₹{order.payout_breakdown.total_payout}</span>
              </div>
              <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                Base (0–5 km): ₹{order.payout_breakdown.base_pay}
                {order.payout_breakdown.long_distance_pay > 0
                  ? ` • Long Dist (${order.payout_breakdown.extra_km} km): +₹${order.payout_breakdown.long_distance_pay}`
                  : ""}
                {order.payout_breakdown.order_value_pay > 0
                  ? ` • Order Val: +₹${order.payout_breakdown.order_value_pay}`
                  : ""}
                {order.payout_breakdown.surge_pay > 0
                  ? ` • ${order.payout_breakdown.surge_label}: +₹${order.payout_breakdown.surge_pay}`
                  : ""}
              </p>
            </div>
          )}

          {/* Order Items & Amount Details (directly above slider) */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] border border-slate-200/80 dark:border-emerald-800/70 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-emerald-600" />
                <span>
                  {order.items?.length ?? 0} {t.itemsCount}
                </span>
              </span>
              <span className="font-black text-emerald-800 dark:text-[#FDD835]">
                {t.orderTotal}: ₹{order.total_amount ?? 0}
              </span>
            </div>

            {Array.isArray(order.items) && order.items.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-emerald-900/50">
                {order.items.slice(0, 4).map((item, idx) => (
                  <p
                    key={idx}
                    className="text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between"
                  >
                    <span>• {formatItem(item)}</span>
                    {item.price ? <span className="font-bold">₹{item.price}</span> : null}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Big Accept / Reject Slider */}
          <AcceptRejectSlider
            busy={busy}
            onAccept={onAccept}
            onReject={onReject}
          />
        </div>
      </div>
    </div>
  );
}
