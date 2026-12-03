"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Phone,
  QrCode,
  Radio,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { BuyerQrPaymentCard } from "./BuyerQrPaymentCard";
import { DirectionRouteMap } from "./DirectionRouteMap";
import { KycDocUpload } from "./KycDocUpload";
import { buildGoogleMapsDirectionsUrl, buildWhatsAppUrl } from "@/lib/geo";
import { COMPANY_PAYEE_NAME, COMPANY_UPI_ID } from "@/lib/company";
import type { DeliveryOrder, OrderItem, OrderTrackingEvent } from "@/lib/types";

function formatItemLabel(item: OrderItem): string {
  const name = item.name || item.product_name || item.title || "Item";
  const qty = item.quantity ?? item.qty ?? 1;
  const unit = item.unit ? ` ${item.unit}` : "";
  return `${name} × ${qty}${unit}`;
}

const PARTNER_CANCEL_REASONS = [
  { code: "CUSTOMER_REFUSED", label: "ग्राहकाने ऑर्डर घेण्यास नकार दिला (Customer refused)" },
  { code: "CUSTOMER_UNREACHABLE", label: "ग्राहकाचा फोन लागत नाही / बंद आहे" },
  { code: "INVALID_ADDRESS", label: "ग्राहकाचा पत्ता चुकीचा / सापडत नाही" },
  { code: "PAYMENT_REFUSED", label: "ग्राहकाने रोख (Cash) किंवा QR पेमेंट करण्यास नकार दिला" },
  { code: "SHOP_CLOSED", label: "कृषी दुकान बंद आहे (Shop closed)" },
  { code: "VEHICLE_BREAKDOWN", label: "वाहन बिघाड / वैयक्तिक अडचण (Penalty Warning लागू शकते)" },
  { code: "OTHER", label: "इतर कारण (खाली लिहा — Penalty लागू शकते)" },
];

export function ActiveDeliveryCard({
  order,
  onUpdated,
}: {
  order: DeliveryOrder;
  onUpdated: (updated: DeliveryOrder | null) => void;
}) {
  const { t, authFetch, showToast } = useApp();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pickupOtpInput, setPickupOtpInput] = useState("");
  const [pickupOtpError, setPickupOtpError] = useState<string | null>(null);
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState<string | null>(
    order.pickup_photo_url ?? null
  );
  const [dropPhotoUrl, setDropPhotoUrl] = useState<string | null>(
    order.drop_photo_url ?? null
  );
  const [otpInput, setOtpInput] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [localOtpVerified, setLocalOtpVerified] = useState(Boolean(order.otp_verified));
  const [orderIdInput, setOrderIdInput] = useState(order.order_code || "");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [localPaid, setLocalPaid] = useState(Boolean(order.payment_collected));
  const [showQrModal, setShowQrModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelChoice, setCancelChoice] = useState(PARTNER_CANCEL_REASONS[0].code);
  const [cancelCustom, setCancelCustom] = useState("");
  const [cancelErr, setCancelErr] = useState<string | null>(null);
  const [liveCoords, setLiveCoords] = useState<{
    lat: number;
    lng: number;
    updatedAt: string;
  } | null>(
    typeof order.partner_lat === "number" && typeof order.partner_lng === "number"
      ? {
          lat: order.partner_lat,
          lng: order.partner_lng,
          updatedAt: order.updated_at,
        }
      : null
  );
  const [trackingEventsOverride, setTrackingEvents] = useState<
    OrderTrackingEvent[] | null
  >(null);
  const trackingEvents = trackingEventsOverride ?? order.tracking_events ?? [];

  const lastDbSyncRef = useRef<number>(0);
  const broadcastChannelRef = useRef<ReturnType<
    ReturnType<typeof getSupabaseBrowserClient>["channel"]
  > | null>(null);
  const channelSubscribedRef = useRef<boolean>(false);

  // High-frequency Supabase Realtime Broadcast (every 3.5s / GPS move) + throttled DB checkpoint (every 24s)
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase.channel(`order_tracking:${order.id}`, {
      config: { broadcast: { self: false } },
    });
    broadcastChannelRef.current = channel;
    channelSubscribedRef.current = false;
    channel.subscribe((status) => {
      channelSubscribedRef.current = status === "SUBSCRIBED";
    });

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return () => {
        channelSubscribedRef.current = false;
        broadcastChannelRef.current = null;
        supabase.removeChannel(channel);
      };
    }

    const emitPosition = async (pos: GeolocationPosition, forceDb = false) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const heading =
        typeof pos.coords.heading === "number" && Number.isFinite(pos.coords.heading)
          ? pos.coords.heading
          : null;
      const speed =
        typeof pos.coords.speed === "number" && Number.isFinite(pos.coords.speed)
          ? pos.coords.speed
          : null;
      const nowIso = new Date().toISOString();

      setLiveCoords({ lat, lng, updatedAt: nowIso });

      if (channelSubscribedRef.current) {
        channel
          .send({
            type: "broadcast",
            event: "location_update",
            payload: {
              orderId: order.id,
              latitude: lat,
              longitude: lng,
              heading,
              speed,
              delivery_status: order.delivery_status || "assigned",
              timestamp: nowIso,
            },
          })
          .catch(() => {});
      }

      const nowMs = Date.now();
      if (forceDb || nowMs - lastDbSyncRef.current >= 24000) {
        lastDbSyncRef.current = nowMs;
        try {
          await authFetch("/api/tracking", {
            method: "POST",
            body: JSON.stringify({
              orderId: order.id,
              lat,
              lng,
              note: `Live GPS (${order.delivery_status || "active"})`,
            }),
          });
        } catch {
          // Silent retry next cycle
        }
      }
    };

    const pollGps = (forceDb = false) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => void emitPosition(pos, forceDb),
        () => {},
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 3000 }
      );
    };

    pollGps(true);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => void emitPosition(pos, false),
      () => {},
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 2500 }
    );
    const timer = setInterval(() => pollGps(false), 3500);

    return () => {
      clearInterval(timer);
      navigator.geolocation.clearWatch(watchId);
      channelSubscribedRef.current = false;
      broadcastChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [authFetch, order.id, order.delivery_status]);

  const isPickedUp =
    order.delivery_status === "picked_up" ||
    order.delivery_status === "out_for_delivery";
  const isOutForDelivery = order.delivery_status === "out_for_delivery";
  const isOtpVerified = localOtpVerified || Boolean(order.otp_verified);
  const isPaymentCollected = localPaid || Boolean(order.payment_collected);

  const runAction = async (
    action:
      | "pickup"
      | "out_for_delivery"
      | "verify_otp"
      | "collect_payment"
      | "deliver"
      | "cancel",
    extra?: {
      otp?: string;
      orderCode?: string;
      paymentMethod?: "upi_qr" | "cash";
      cancelReason?: string;
      validReasonCode?: string;
      pickupPhotoUrl?: string | null;
      dropPhotoUrl?: string | null;
    }
  ): Promise<boolean> => {
    setBusyAction(action);
    setOtpError(null);
    setPickupOtpError(null);
    setQrError(null);
    setCancelErr(null);
    try {
      const res = await authFetch("/api/deliveries", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: order.id,
          action,
          otp: extra?.otp,
          orderCode: extra?.orderCode,
          cancelReason: extra?.cancelReason,
          validReasonCode: extra?.validReasonCode,
          pickupPhotoUrl: extra?.pickupPhotoUrl ?? undefined,
          dropPhotoUrl: extra?.dropPhotoUrl ?? undefined,
          lat: liveCoords?.lat,
          lng: liveCoords?.lng,
          paymentMethod: extra?.paymentMethod ?? "upi_qr",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "INVALID_OTP") {
          setOtpError(data.error || t.invalidOtp);
        } else if (data.code === "INVALID_PICKUP_OTP" || data.code === "PICKUP_PHOTO_REQUIRED") {
          setPickupOtpError(data.error || "Pickup OTP & Photo Proof required");
        } else if (data.code === "ORDER_ID_MISMATCH") {
          setQrError(data.error || "Order ID mismatch");
        } else if (data.code === "REASON_REQUIRED") {
          setCancelErr(data.error || "रद्द करण्याचे कारण आवश्यक आहे.");
        } else {
          showToast({
            title: t.appName,
            body: data.error || "Action failed",
            type: "error",
          });
        }
        return false;
      }

      if (action === "verify_otp") {
        setLocalOtpVerified(true);
        showToast({
          title: t.appName,
          body: order.payment_collected
            ? "OTP Verified ✓ — ऑर्डर आधीच पेड आहे, आता Mark Delivered दाबा."
            : "OTP Verified ✓ — आता Cash Received किंवा QR पेमेंट घ्या.",
          type: "info",
        });
      }
      if (action === "collect_payment") {
        setLocalPaid(true);
        showToast({
          title: t.appName,
          body:
            extra?.paymentMethod === "cash"
              ? `${order.order_code || ""} • Cash Received ✓ आता Mark Delivered दाबा.`
              : `${order.order_code || ""} • QR पेमेंट पूर्ण ✓ आता Mark Delivered दाबा.`,
          type: "info",
        });
      }

      if (action === "pickup" || action === "out_for_delivery" || action === "deliver") {
        const nextDs =
          action === "pickup"
            ? "picked_up"
            : action === "out_for_delivery"
            ? "out_for_delivery"
            : "delivered";
        if (broadcastChannelRef.current && channelSubscribedRef.current) {
          broadcastChannelRef.current
            .send({
              type: "broadcast",
              event: "location_update",
              payload: {
                orderId: order.id,
                ...(liveCoords
                  ? { latitude: liveCoords.lat, longitude: liveCoords.lng }
                  : {}),
                delivery_status: nextDs,
                order_status: nextDs,
                timestamp: new Date().toISOString(),
              },
            })
            .catch(() => {});
        }
      }

      if (action === "deliver" || action === "cancel") {
        onUpdated(null);
        const earned =
          order.partner_earning ??
          Math.max(0, (order.delivery_fee ?? 20) - Math.round((order.delivery_fee ?? 20) * 0.25));
        showToast({
          title: t.appName,
          body:
            action === "cancel"
              ? `${order.order_code || ""} • ऑर्डर रद्द केली`
              : `${order.order_code || ""} • कमाई +₹${earned} ✓`,
          type: action === "cancel" ? "error" : "info",
        });
      } else {
        const nextOrder = (data.order as DeliveryOrder | null) ?? null;
        if (nextOrder?.tracking_events) {
          setTrackingEvents(nextOrder.tracking_events);
        }
        onUpdated(nextOrder);
      }
      return true;
    } catch {
      showToast({
        title: t.appName,
        body: "Network error. Please retry.",
        type: "error",
      });
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmPartnerCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = PARTNER_CANCEL_REASONS.find((r) => r.code === cancelChoice);
    const isOther = cancelChoice === "OTHER";
    const reason = (isOther ? cancelCustom : chosen?.label || cancelChoice).trim();
    if (reason.length < 3) {
      setCancelErr("कृपया ऑर्डर रद्द करण्याचे स्पष्ट कारण लिहा.");
      return;
    }
    const ok = await runAction("cancel", {
      cancelReason: reason,
      validReasonCode: cancelChoice,
    });
    if (ok) {
      setShowCancelModal(false);
    }
  };

  const handleGenerateInlineQr = async () => {
    setQrError(null);
    const entered = orderIdInput.trim().toUpperCase();
    const expected = String(order.order_code || "").trim().toUpperCase();
    if (!entered) {
      setQrError("कृपया Order ID प्रविष्ट करा.");
      return;
    }
    if (expected && entered !== expected) {
      setQrError(`Order ID जुळत नाही (${expected} टाका).`);
      return;
    }
    try {
      const QRCode = (await import("qrcode")).default;
      const targetUpi = COMPANY_UPI_ID;
      const amt = Math.max(1, Number(order.total_amount ?? 0));
      const payee = COMPANY_PAYEE_NAME;
      const upiUri = `upi://pay?pa=${encodeURIComponent(targetUpi)}&pn=${encodeURIComponent(
        payee
      )}&am=${amt.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
        `MeKisan Order ${entered}`
      )}&tr=${encodeURIComponent(entered)}`;
      const url = await QRCode.toDataURL(upiUri, {
        width: 240,
        margin: 2,
        color: { dark: "#14532D", light: "#FFFFFF" },
      });
      setQrUrl(url);
    } catch {
      setQrError("Could not generate QR code");
    }
  };

  const shopMapsUrl = buildGoogleMapsDirectionsUrl({
    lat: order.shop?.lat,
    lng: order.shop?.lng,
    query: `${order.shop?.shop_name || "Agro Shop"} ${order.shop?.village || ""}`,
  });

  const farmerMapsUrl = buildGoogleMapsDirectionsUrl({
    query: `${order.village || ""} ${order.shop?.district || ""}`,
  });

  const liveRouteUrl = liveCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${liveCoords.lat},${liveCoords.lng}&destination=${encodeURIComponent(
        isPickedUp
          ? `${order.village || ""} ${order.shop?.district || ""}`
          : order.shop?.lat && order.shop?.lng
          ? `${order.shop.lat},${order.shop.lng}`
          : `${order.shop?.shop_name || ""} ${order.shop?.village || ""}`
      )}`
    : isPickedUp
    ? farmerMapsUrl
    : shopMapsUrl;

  const steps = [
    {
      key: "assigned",
      label: t.statusLabels.assigned,
      done: true,
    },
    {
      key: "picked_up",
      label: t.statusLabels.picked_up,
      done:
        order.delivery_status === "picked_up" ||
        order.delivery_status === "out_for_delivery" ||
        order.delivery_status === "delivered",
    },
    {
      key: "out_for_delivery",
      label: t.statusLabels.out_for_delivery,
      done:
        order.delivery_status === "out_for_delivery" ||
        order.delivery_status === "delivered",
    },
    {
      key: "delivered",
      label: t.statusLabels.delivered,
      done: order.delivery_status === "delivered",
    },
  ];

  return (
    <section className="rounded-[24px] bg-white dark:bg-[#102016] border-2 border-emerald-500/70 dark:border-emerald-500/60 shadow-xl overflow-hidden">
      {/* Banner Header */}
      <div className="mk-gradient px-4 py-3 text-white flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FDD835] animate-pulse" />
          <span className="text-xs font-extrabold uppercase tracking-wide">
            {t.activeDelivery}
          </span>
          {order.order_code && (
            <span className="px-2 py-0.5 rounded-full bg-white/15 font-mono text-[11px] font-bold">
              {order.order_code}
            </span>
          )}
        </div>
        <div className="flex flex-col items-end">
          <span className="px-2.5 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 text-xs font-black">
            +₹
            {order.partner_earning ??
              Math.max(0, (order.delivery_fee ?? 20) - Math.round((order.delivery_fee ?? 20) * 0.25))}
          </span>
          <span className="text-[9.5px] font-bold text-white/85 mt-0.5">
            Fee ₹{order.delivery_fee ?? 20} (75% Partner)
          </span>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* GPS Proximity Anti-Fraud Payout Hold Warning */}
        {(order.fraud_flagged || order.payout_hold) && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold">GPS Proximity Alert — Payout Held for Admin Review</p>
              <p className="text-[11px] opacity-90 mt-0.5">
                {order.fraud_reason ||
                  "Pickup & drop coordinates are within 50m across multiple deliveries. Payout will be released after Admin verification."}
              </p>
            </div>
          </div>
        )}

        {/* Direction-Wise Map */}
        <DirectionRouteMap order={order} compact />

        {/* Live Tracking Bar & Timeline */}
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200">
              <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
              <span>{t.liveTrackingOn}</span>
            </span>
            <a
              href={liveRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-emerald-700 dark:text-[#FDD835] underline flex items-center gap-1"
            >
              <Navigation className="w-3 h-3" />
              <span>{t.openLiveRoute}</span>
            </a>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {steps.map((st) => (
              <div key={st.key} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    st.done
                      ? "bg-emerald-600 dark:bg-[#FDD835]"
                      : "bg-slate-200 dark:bg-slate-800"
                  }`}
                />
                <p
                  className={`text-[9px] font-bold truncate ${
                    st.done
                      ? "text-emerald-900 dark:text-emerald-100"
                      : "text-slate-400"
                  }`}
                >
                  {st.label}
                </p>
              </div>
            ))}
          </div>

          {liveCoords && (
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              GPS: {liveCoords.lat.toFixed(4)}, {liveCoords.lng.toFixed(4)} •{" "}
              {new Date(liveCoords.updatedAt).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </p>
          )}

          {trackingEvents.length > 0 && (
            <div className="pt-1.5 border-t border-emerald-200/60 dark:border-emerald-900/50 space-y-1 max-h-24 overflow-y-auto">
              {trackingEvents.slice(-3).map((ev) => (
                <p
                  key={ev.id}
                  className="text-[10px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2"
                >
                  <span className="truncate">• {ev.note || ev.status}</span>
                  <span className="font-mono text-slate-400 shrink-0">
                    {new Date(ev.created_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Step 1: Shop Pickup Card */}
        <div
          className={`rounded-2xl p-3.5 border transition-all ${
            !isPickedUp
              ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
              : "bg-slate-50/70 dark:bg-[#0a160f] border-slate-200/80 dark:border-emerald-900/50 opacity-80"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                {t.stepPickupTitle}
              </p>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                {order.shop?.shop_name || "MeKisan Agro Shop"}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {[order.shop?.address, order.shop?.village, order.shop?.district]
                    .filter(Boolean)
                    .join(", ") || "Location details"}
                </span>
              </p>
            </div>
            {isPickedUp && (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            {order.shop?.phone && (
              <a
                href={`tel:${order.shop.phone}`}
                className="flex-1 min-w-[90px] py-2 px-3 rounded-xl bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{t.call}</span>
              </a>
            )}
            <a
              href={shopMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{t.directions}</span>
            </a>
          </div>

          {!isPickedUp && (
            <div className="mt-3 pt-3 border-t border-emerald-200/60 dark:border-emerald-800/60 space-y-2.5">
              {order.pickup_otp && (
                <div>
                  <label className="block text-[11px] font-extrabold text-emerald-900 dark:text-[#FDD835] mb-1">
                    Seller Pickup 4-Digit OTP (Mandatory)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Ask Agro Shop for 4-digit Pickup OTP"
                    value={pickupOtpInput}
                    onChange={(e) => {
                      setPickupOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setPickupOtpError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#102016] text-xs font-mono tracking-widest font-bold"
                  />
                </div>
              )}

              <KycDocUpload
                kind="pickup_proof"
                label="Mandatory Parcel Pickup Photo Proof"
                value={pickupPhotoUrl}
                onChange={(url) => {
                  setPickupPhotoUrl(url);
                  setPickupOtpError(null);
                }}
              />

              {pickupOtpError && (
                <p className="text-[11px] text-rose-600 font-bold">{pickupOtpError}</p>
              )}

              <button
                type="button"
                disabled={
                  busyAction !== null ||
                  !pickupPhotoUrl ||
                  Boolean(order.pickup_otp && pickupOtpInput.length < 4)
                }
                onClick={() =>
                  runAction("pickup", {
                    otp: pickupOtpInput,
                    pickupPhotoUrl,
                  })
                }
                className="w-full py-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
              >
                {busyAction === "pickup" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PackageCheck className="w-4 h-4 text-[#FDD835]" />
                )}
                <span>{t.markPickedUp}</span>
              </button>
            </div>
          )}
        </div>

        {/* Step 2: Farmer Delivery & Buyer Payment QR */}
        <div
          className={`rounded-2xl p-3.5 border transition-all ${
            isPickedUp
              ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700"
              : "bg-slate-50/60 dark:bg-[#0a160f] border-slate-200/70 dark:border-emerald-900/40"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                {t.stepDropTitle}
              </p>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                {order.farmer_name || "Farmer"}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{order.village || "Village"}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {t.orderTotal}
              </p>
              <p className="text-sm font-black text-emerald-800 dark:text-emerald-300">
                ₹{order.total_amount ?? 0}
              </p>
              {order.payment_collected && (
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold">
                  {t.paymentReceivedBadge}
                </span>
              )}
            </div>
          </div>

          {Array.isArray(order.items) && order.items.length > 0 && (
            <div className="mt-2.5 rounded-xl bg-white/80 dark:bg-[#102016] p-2.5 border border-emerald-100 dark:border-emerald-900/60 space-y-1">
              {order.items.map((item, i) => (
                <p
                  key={i}
                  className="text-[11px] font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between"
                >
                  <span>• {formatItemLabel(item)}</span>
                  {item.price ? (
                    <span className="font-bold">₹{item.price}</span>
                  ) : null}
                </p>
              ))}
            </div>
          )}

          {/* Call / WhatsApp / Directions */}
          <div className="grid grid-cols-3 gap-2 mt-3">
            {order.mobile && (
              <a
                href={`tel:${order.mobile}`}
                className="py-2 px-2 rounded-xl bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{t.call}</span>
              </a>
            )}
            {order.mobile && (
              <a
                href={buildWhatsAppUrl(
                  order.mobile,
                  `Namaste ${order.farmer_name || ""}, MeKisan Delivery Partner is on the way with order ${order.order_code || ""}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t.whatsapp}</span>
              </a>
            )}
            <a
              href={farmerMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2 px-2 rounded-xl bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{t.directions}</span>
            </a>
          </div>

          {/* Buyer Payment QR Button */}
          <button
            type="button"
            onClick={() => setShowQrModal((prev) => !prev)}
            className="w-full mt-2.5 py-2.5 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
          >
            <QrCode className="w-4 h-4" />
            <span>{t.collectPayment}</span>
          </button>

          {showQrModal && (
            <div className="mt-3">
              <BuyerQrPaymentCard
                initialOrder={order}
                onPaymentCollected={(upd) => onUpdated(upd)}
                onClose={() => setShowQrModal(false)}
              />
            </div>
          )}

          {isPickedUp && (
            <div className="mt-3 space-y-3 pt-3 border-t border-emerald-200/70 dark:border-emerald-800/60">
              {/* Step 2A: Mark Out for Delivery */}
              {order.delivery_status === "picked_up" && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => runAction("out_for_delivery")}
                  className="w-full py-3 rounded-2xl bg-[#FDD835] text-emerald-950 text-xs font-black flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                >
                  {busyAction === "out_for_delivery" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Truck className="w-4 h-4" />
                  )}
                  <span>{t.markOutForDelivery}</span>
                </button>
              )}

              {/* Step 2B: Strict Out for Delivery -> OTP Verify -> Order ID + QR -> Mark Delivered */}
              {isOutForDelivery && (
                <div className="space-y-3">
                  {/* Step B1: OTP Verification */}
                  {!isOtpVerified ? (
                    <div className="rounded-2xl bg-white dark:bg-[#102016] border-2 border-emerald-400/70 p-3 space-y-2.5">
                      <p className="text-[11px] font-black text-emerald-800 dark:text-[#FDD835]">
                        पायरी १: शेतकऱ्याकडील 4-अंकी Delivery OTP टाका
                      </p>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="4-digit Buyer OTP"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-slate-50 dark:bg-[#0a160f] text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      {otpError && (
                        <p className="text-[11px] text-red-600 font-bold">{otpError}</p>
                      )}
                      <button
                        type="button"
                        disabled={busyAction !== null || otpInput.length < 4}
                        onClick={() => runAction("verify_otp", { otp: otpInput })}
                        className="w-full py-2.5 rounded-xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {busyAction === "verify_otp" ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <KeyRound className="w-4 h-4 text-[#FDD835]" />
                        )}
                        <span>Verify OTP & Unlock Payment ✓</span>
                      </button>
                    </div>
                  ) : !isPaymentCollected ? (
                    /* Step B2: COD Payment Section — Cash Received OR UPI QR Payment */
                    <div className="rounded-2xl bg-white dark:bg-[#102016] border-2 border-[#FDD835] p-3.5 space-y-3 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-emerald-900 dark:text-[#FDD835]">
                          पायरी २: COD पेमेंट घ्या (Cash किंवा UPI QR)
                        </span>
                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                          ₹{order.total_amount ?? 0}
                        </span>
                      </div>

                      {/* Cash Received option (for Cash on Delivery buyers) */}
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          runAction("collect_payment", {
                            paymentMethod: "cash",
                            orderCode: order.order_code || orderIdInput,
                          })
                        }
                        className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow disabled:opacity-60"
                      >
                        {busyAction === "collect_payment" ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Banknote className="w-4 h-4 text-[#FDD835]" />
                        )}
                        <span>Cash Received ₹{order.total_amount ?? 0} ✓</span>
                      </button>

                      <div className="relative flex items-center justify-center text-[10px] font-bold text-slate-400">
                        <span className="bg-white dark:bg-[#102016] px-2">किंवा QR ने पेमेंट घ्या</span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={orderIdInput}
                          onChange={(e) => setOrderIdInput(e.target.value.toUpperCase())}
                          placeholder={`Enter Order ID (${order.order_code || "ORD-..."})`}
                          className="flex-1 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono font-bold uppercase"
                        />
                        <button
                          type="button"
                          onClick={() => void handleGenerateInlineQr()}
                          className="px-3 py-2 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black flex items-center gap-1 shrink-0"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Generate QR</span>
                        </button>
                      </div>
                      {qrError && (
                        <p className="text-[11px] text-red-600 font-bold">{qrError}</p>
                      )}
                      {qrUrl && (
                        <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 dark:bg-[#0a160f] p-3 border border-emerald-200 dark:border-emerald-800">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={qrUrl}
                            alt="UPI Payment QR"
                            className="w-44 h-44 rounded-xl bg-white p-1.5 shadow"
                          />
                          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 text-center">
                            कंपनीच्या QR वर ₹{order.total_amount ?? 0} भरण्यास सांगा ({COMPANY_UPI_ID})
                          </p>
                          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 text-center">
                            {COMPANY_PAYEE_NAME} • तुमचे डिलिव्हरी चार्जेस Admin Panel द्वारे ऑटो-क्रेडिट होतील
                          </p>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() =>
                              runAction("collect_payment", {
                                paymentMethod: "upi_qr",
                                orderCode: orderIdInput,
                              })
                            }
                            className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow disabled:opacity-60"
                          >
                            {busyAction === "collect_payment" ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
                            <span>QR Payment Success ✓</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Step B3: Final Mark Delivered ONLY after OTP + Payment + Drop-Off Photo Proof */
                    <div className="space-y-2.5">
                      <div className="rounded-xl bg-emerald-100 dark:bg-emerald-950/60 px-3 py-2 text-[11px] font-extrabold text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
                        <span>
                          OTP Verified ✓ •{" "}
                          {order.payment_method === "cash"
                            ? "Cash Received ✓"
                            : "Online / QR Paid ✓"}
                        </span>
                        <span>₹{order.total_amount ?? 0}</span>
                      </div>

                      <KycDocUpload
                        kind="drop_proof"
                        label="Mandatory Delivery Drop-off Photo Proof"
                        value={dropPhotoUrl}
                        onChange={setDropPhotoUrl}
                      />

                      <button
                        type="button"
                        disabled={busyAction !== null || !dropPhotoUrl}
                        onClick={() => runAction("deliver", { dropPhotoUrl })}
                        className="w-full py-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                      >
                        {busyAction === "deliver" ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#FDD835]" />
                        )}
                        <span>{t.markDelivered}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Partner Cancel Order button (e.g., customer refused at location) */}
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => {
              setCancelChoice(PARTNER_CANCEL_REASONS[0].code);
              setCancelCustom("");
              setCancelErr(null);
              setShowCancelModal(true);
            }}
            className="w-full mt-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold flex items-center justify-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>ऑर्डर रद्द करा (ग्राहक नकार / अडचण)</span>
          </button>
        </div>
      </div>

      {/* PARTNER MANDATORY CANCEL REASON MODAL */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmPartnerCancel}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#102016] p-5 text-slate-900 dark:text-white shadow-2xl border border-rose-200 dark:border-rose-900/50 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-rose-700 dark:text-rose-300">
                ऑर्डर रद्द करा • {order.order_code || ""}
              </h3>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="rounded-full bg-slate-100 dark:bg-[#0a160f] p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-300">
              लोकेशनवर गेल्यानंतर ग्राहक ऑर्डर घेत नसल्यास कारण निवडणे अनिवार्य आहे (अवैध कारणामुळे पेनल्टी चेतावणी लागू होऊ शकते):
            </p>
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {PARTNER_CANCEL_REASONS.map((reason) => (
                <label
                  key={reason.code}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 font-bold ${
                    cancelChoice === reason.code
                      ? "border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                      : "border-slate-200 dark:border-emerald-900/50 bg-slate-50 dark:bg-[#0a160f]"
                  }`}
                >
                  <input
                    type="radio"
                    name="partner_cancel_reason"
                    checked={cancelChoice === reason.code}
                    onChange={() => {
                      setCancelChoice(reason.code);
                      setCancelErr(null);
                    }}
                    className="accent-rose-600"
                  />
                  <span>{reason.label}</span>
                </label>
              ))}
              {cancelChoice === "OTHER" && (
                <textarea
                  rows={2}
                  value={cancelCustom}
                  onChange={(e) => setCancelCustom(e.target.value)}
                  placeholder="ऑर्डर रद्द करण्याचे कारण येथे लिहा..."
                  className="w-full rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] px-3 py-2 text-xs font-semibold"
                />
              )}
              {cancelErr && <p className="font-bold text-rose-600">{cancelErr}</p>}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-emerald-800 py-2.5 font-extrabold"
                >
                  मागे जा
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "cancel"}
                  className="flex-1 rounded-xl bg-rose-600 py-2.5 font-extrabold text-white disabled:opacity-60"
                >
                  {busyAction === "cancel" ? "रद्द होत आहे..." : "Cancel Confirm करा"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
