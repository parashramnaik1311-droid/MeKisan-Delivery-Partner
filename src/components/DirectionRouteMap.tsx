"use client";

import { ArrowRight, MapPin, Navigation, Store, UserCheck } from "lucide-react";
import { useApp } from "./AppProvider";
import type { DeliveryOrder } from "@/lib/types";

interface DirectionRouteMapProps {
  order: DeliveryOrder;
  compact?: boolean;
}

export function DirectionRouteMap({ order, compact = false }: DirectionRouteMapProps) {
  const { t, partner } = useApp();

  const shopLat = order.shop?.lat;
  const shopLng = order.shop?.lng;
  const partnerLat = order.partner_lat ?? partner?.lat ?? null;
  const partnerLng = order.partner_lng ?? partner?.lng ?? null;

  const centerLat =
    typeof shopLat === "number"
      ? shopLat
      : typeof partnerLat === "number"
      ? partnerLat
      : 18.5204;
  const centerLng =
    typeof shopLng === "number"
      ? shopLng
      : typeof partnerLng === "number"
      ? partnerLng
      : 73.8567;

  const delta = 0.025;
  const bbox = `${(centerLng - delta).toFixed(5)},${(centerLat - delta).toFixed(
    5
  )},${(centerLng + delta).toFixed(5)},${(centerLat + delta).toFixed(5)}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${centerLat.toFixed(5)},${centerLng.toFixed(5)}`;

  const pickupLabel =
    [order.shop?.shop_name, order.shop?.village, order.shop?.district]
      .filter(Boolean)
      .join(", ") || "Agro Shop";

  const dropLabel =
    [order.village, order.shop?.district].filter(Boolean).join(", ") || "Farmer Village";

  const originParam =
    typeof partnerLat === "number" && typeof partnerLng === "number"
      ? `${partnerLat},${partnerLng}`
      : "";

  const pickupCoordOrQuery =
    typeof shopLat === "number" && typeof shopLng === "number"
      ? `${shopLat},${shopLng}`
      : pickupLabel;

  const googleDirUrl = originParam
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        originParam
      )}&waypoints=${encodeURIComponent(
        pickupCoordOrQuery
      )}&destination=${encodeURIComponent(dropLabel)}&travelmode=two_wheeler`
    : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        pickupCoordOrQuery
      )}&destination=${encodeURIComponent(dropLabel)}&travelmode=two_wheeler`;

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 overflow-hidden bg-slate-50 dark:bg-[#0a160f]">
      {/* Header strip */}
      <div className="px-3 py-2 bg-emerald-100/80 dark:bg-emerald-950/70 flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-emerald-700 dark:text-[#FDD835]" />
          <span>{t.routeMapTitle}</span>
        </span>
        {order.distance_km !== null && (
          <span className="px-2 py-0.5 rounded-full bg-white dark:bg-[#102016] text-emerald-800 dark:text-[#FDD835] text-[10px] font-black shadow-sm">
            {order.distance_km} {t.kmAway}
          </span>
        )}
      </div>

      {/* Embedded Live Map */}
      <div className={`relative w-full ${compact ? "h-32" : "h-40"} bg-emerald-50 dark:bg-[#08120c]`}>
        <iframe
          title={`Direction map for ${order.order_code || order.id}`}
          src={osmEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />

        {/* Floating Direction Pill Overlay */}
        <div className="absolute bottom-2 left-2 right-2 rounded-xl bg-white/95 dark:bg-[#102016]/95 backdrop-blur-sm border border-emerald-200 dark:border-emerald-800 px-3 py-2 shadow-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 text-[11px] font-bold">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
              A
            </span>
            <span className="truncate text-slate-800 dark:text-slate-100">
              {order.shop?.village || order.shop?.shop_name || "Shop"}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="w-5 h-5 rounded-full bg-[#FDD835] text-emerald-950 text-[10px] font-black flex items-center justify-center shrink-0">
              B
            </span>
            <span className="truncate text-slate-800 dark:text-slate-100">
              {order.village || "Farmer"}
            </span>
          </div>
        </div>
      </div>

      {/* Direction-wise Pickup -> Drop Breakdown */}
      <div className="p-3 space-y-2">
        <div className="flex items-start gap-2.5">
          <div className="flex flex-col items-center pt-0.5">
            <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center">
              <Store className="w-3.5 h-3.5" />
            </div>
            <div className="w-0.5 h-5 border-l-2 border-dashed border-emerald-400 my-0.5" />
            <div className="w-6 h-6 rounded-full bg-[#FDD835] text-emerald-950 flex items-center justify-center">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                {t.pickupLocationLabel}
              </p>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {order.shop?.shop_name || "MeKisan Agro Shop"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-emerald-600" />
                <span>
                  {[order.shop?.address, order.shop?.village, order.shop?.district]
                    .filter(Boolean)
                    .join(", ") || "Pickup address"}
                </span>
              </p>
            </div>

            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-[#FDD835]">
                {t.dropLocationLabel}
              </p>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {order.farmer_name || "Farmer"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-amber-600" />
                <span>{dropLabel}</span>
              </p>
            </div>
          </div>
        </div>

        <a
          href={googleDirUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-2 px-3 rounded-xl bg-white dark:bg-[#102016] border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>{t.openTurnByTurn}</span>
        </a>
      </div>
    </div>
  );
}
