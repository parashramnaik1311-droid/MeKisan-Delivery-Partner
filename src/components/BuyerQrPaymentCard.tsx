"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";
import type { DeliveryOrder } from "@/lib/types";

interface BuyerQrPaymentCardProps {
  initialOrder?: DeliveryOrder | null;
  onPaymentCollected?: (updatedOrder: DeliveryOrder) => void;
  onClose?: () => void;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function BuyerQrPaymentCard({
  initialOrder = null,
  onPaymentCollected,
  onClose,
}: BuyerQrPaymentCardProps) {
  const { authFetch, showToast } = useApp();
  const [orderCode, setOrderCode] = useState(initialOrder?.order_code || "");
  const [matchedOrder, setMatchedOrder] = useState<DeliveryOrder | null>(initialOrder);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(
    initialOrder?.razorpay_qr_image_url ?? null
  );
  const [qrId, setQrId] = useState<string | null>(initialOrder?.razorpay_qr_id ?? null);
  const [qrExpiresAt, setQrExpiresAt] = useState<string | null>(
    initialOrder?.razorpay_qr_expires_at ?? null
  );
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [lookingUp, setLookingUp] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [confirmingCash, setConfirmingCash] = useState(false);
  const [paidConfirmed, setPaidConfirmed] = useState(
    Boolean(
      initialOrder?.payment_collected ||
        String(initialOrder?.payment_status || "").toUpperCase() === "PAID"
    )
  );
  const [paymentId, setPaymentId] = useState<string | null>(
    initialOrder?.razorpay_payment_id || initialOrder?.payment_reference || null
  );

  // Sync if parent passes an updated initialOrder
  useEffect(() => {
    if (!initialOrder) return;
    setMatchedOrder(initialOrder);
    if (initialOrder.order_code) setOrderCode(initialOrder.order_code);
    if (initialOrder.razorpay_qr_image_url) setQrImageUrl(initialOrder.razorpay_qr_image_url);
    if (initialOrder.razorpay_qr_id) setQrId(initialOrder.razorpay_qr_id);
    if (initialOrder.razorpay_qr_expires_at) setQrExpiresAt(initialOrder.razorpay_qr_expires_at);
    const isPaid =
      Boolean(initialOrder.payment_collected) ||
      String(initialOrder.payment_status || "").toUpperCase() === "PAID";
    setPaidConfirmed(isPaid);
    if (initialOrder.razorpay_payment_id || initialOrder.payment_reference) {
      setPaymentId(initialOrder.razorpay_payment_id || initialOrder.payment_reference || null);
    }
  }, [initialOrder]);

  // Live expiry countdown
  useEffect(() => {
    if (!qrExpiresAt || paidConfirmed) {
      setCountdownSec(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.floor((new Date(qrExpiresAt).getTime() - Date.now()) / 1000);
      setCountdownSec(Math.max(0, diff));
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [qrExpiresAt, paidConfirmed]);

  const markConfirmedPaid = useCallback(
    (resolvedPaymentId: string | null, method = "COD_UPI_QR") => {
      setPaidConfirmed((already) => {
        if (!already) {
          showToast({
            title: "Payment Received ✓",
            body: "ग्राहकाचे पेमेंट Me-Kisan OS कंपनी खात्यात जमा झाले आहे! आता ऑर्डर Delivered अपडेट करा.",
            type: "info",
          });
        }
        return true;
      });
      if (resolvedPaymentId) setPaymentId(resolvedPaymentId);
      setMatchedOrder((prev) => {
        if (!prev) return prev;
        const nextOrder: DeliveryOrder = {
          ...prev,
          payment_collected: true,
          payment_status: "PAID",
          payment_method: method,
          razorpay_payment_id: resolvedPaymentId || prev.razorpay_payment_id,
          payment_reference: resolvedPaymentId || prev.payment_reference,
          payment_collected_at: new Date().toISOString(),
        };
        onPaymentCollected?.(nextOrder);
        return nextOrder;
      });
    },
    [onPaymentCollected, showToast]
  );

  // Supabase Realtime + Polling for instant payment confirmation
  const checkLiveQrStatus = useCallback(
    async (silent = true) => {
      if (!matchedOrder?.id || paidConfirmed) return;
      if (!silent) setCheckingStatus(true);
      try {
        const qs = new URLSearchParams({ orderId: matchedOrder.id });
        if (qrId) qs.set("qrId", qrId);
        const res = await authFetch(`/api/razorpay/create-qr?${qs.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          paymentStatus?: string;
          paymentCollected?: boolean;
          paymentId?: string | null;
          paymentMethod?: string;
          error?: string;
        };
        if (
          res.ok &&
          (data.paymentCollected || String(data.paymentStatus || "").toUpperCase() === "PAID")
        ) {
          markConfirmedPaid(data.paymentId ?? null, data.paymentMethod || "COD_UPI_QR");
        } else if (!silent) {
          showToast({
            title: "Awaiting Payment",
            body: "Payment not received yet. Ask customer to complete UPI scan.",
            type: "info",
          });
        }
      } catch {
        // Silent poll retry on next tick
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [authFetch, markConfirmedPaid, matchedOrder?.id, paidConfirmed, qrId, showToast]
  );

  useEffect(() => {
    if (!matchedOrder?.id || paidConfirmed) return;

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`order_qr_payment:${matchedOrder.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${matchedOrder.id}`,
        },
        (payload) => {
          const newRow = payload.new as Record<string, unknown> | undefined;
          if (!newRow) return;
          const isPaid =
            String(newRow.payment_status || "").toUpperCase() === "PAID" ||
            newRow.payment_collected === true;
          if (isPaid) {
            markConfirmedPaid(
              String(newRow.razorpay_payment_id || newRow.payment_reference || "") || null,
              String(newRow.payment_method || "COD_UPI_QR")
            );
          }
        }
      )
      .subscribe();

    const pollId = qrImageUrl
      ? window.setInterval(() => {
          void checkLiveQrStatus(true);
        }, 3500)
      : null;

    return () => {
      if (pollId) window.clearInterval(pollId);
      void supabase.removeChannel(channel);
    };
  }, [matchedOrder?.id, paidConfirmed, qrImageUrl, checkLiveQrStatus, markConfirmedPaid]);

  const handleLookupOrder = async (codeOverride?: string) => {
    const clean = (codeOverride ?? orderCode).trim().toUpperCase();
    if (!clean) {
      showToast({
        title: "MeKisan Delivery",
        body: "Enter Order Code (e.g. ORD-8821) first",
        type: "error",
      });
      return null;
    }
    setLookingUp(true);
    try {
      const res = await authFetch(`/api/deliveries?orderCode=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      const found: DeliveryOrder | undefined = data.matchedOrder || data.activeOrders?.[0];
      if (!found) {
        showToast({
          title: "Order Not Found",
          body: `No assigned delivery found for Order ${clean}`,
          type: "error",
        });
        return null;
      }
      setMatchedOrder(found);
      setOrderCode(found.order_code || clean);
      setQrImageUrl(found.razorpay_qr_image_url ?? null);
      setQrId(found.razorpay_qr_id ?? null);
      setQrExpiresAt(found.razorpay_qr_expires_at ?? null);
      const isPaid =
        Boolean(found.payment_collected) ||
        String(found.payment_status || "").toUpperCase() === "PAID";
      setPaidConfirmed(isPaid);
      setPaymentId(found.razorpay_payment_id || found.payment_reference || null);
      return found;
    } catch {
      showToast({
        title: "Lookup Error",
        body: "Could not verify order code right now.",
        type: "error",
      });
      return null;
    } finally {
      setLookingUp(false);
    }
  };

  const handleGenerateDynamicQr = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    let targetOrder = matchedOrder;
    const cleanInput = orderCode.trim().toUpperCase();

    if (
      !targetOrder ||
      (cleanInput && targetOrder.order_code?.trim().toUpperCase() !== cleanInput)
    ) {
      targetOrder = await handleLookupOrder(cleanInput);
      if (!targetOrder) return;
    }

    setGenerating(true);
    try {
      const res = await authFetch("/api/razorpay/create-qr", {
        method: "POST",
        body: JSON.stringify({ orderId: targetOrder.id }),
      });
      const data = (await res.json()) as {
        qrId?: string;
        imageUrl?: string;
        expiresAt?: string;
        amount?: number;
        orderNumber?: string;
        alreadyPaid?: boolean;
        paymentId?: string | null;
        error?: string;
      };

      if (res.status === 409 && data.alreadyPaid) {
        markConfirmedPaid(data.paymentId ?? null, "COD_UPI_QR");
        return;
      }

      if (!res.ok || !data.imageUrl || !data.qrId) {
        showToast({
          title: "QR Generation Failed",
          body: data.error || "Could not create Razorpay Dynamic UPI QR.",
          type: "error",
        });
        return;
      }

      setQrId(data.qrId);
      setQrImageUrl(data.imageUrl);
      setQrExpiresAt(data.expiresAt || null);
      setMatchedOrder((prev) =>
        prev
          ? {
              ...prev,
              razorpay_qr_id: data.qrId,
              razorpay_qr_image_url: data.imageUrl,
              razorpay_qr_expires_at: data.expiresAt || null,
              payment_method: "COD_UPI_QR",
              payment_status: "PENDING",
            }
          : prev
      );
    } catch {
      showToast({
        title: "Network Error",
        body: "Failed to contact Razorpay QR service.",
        type: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkCashCollected = async () => {
    if (!matchedOrder) return;
    setConfirmingCash(true);
    try {
      const res = await authFetch("/api/deliveries", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: matchedOrder.id,
          action: "collect_payment",
          orderCode: matchedOrder.order_code || orderCode.trim().toUpperCase(),
          paymentMethod: "cash",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({
          title: "Update Failed",
          body: data.error || "Could not record cash collection.",
          type: "error",
        });
        return;
      }
      setPaidConfirmed(true);
      if (data.order) {
        setMatchedOrder(data.order);
        onPaymentCollected?.(data.order);
      }
      showToast({
        title: "Cash Recorded ✓",
        body: "Cash collection recorded against your COD float limit.",
        type: "info",
      });
    } finally {
      setConfirmingCash(false);
    }
  };

  const amountDisplay = Number(matchedOrder?.total_amount ?? 0);

  return (
    <div className="rounded-[24px] bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800/80 p-4 shadow-lg space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
              Me-Kisan OS • Razorpay Dynamic UPI QR
            </h3>
            <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
              Single-use fixed amount • Direct to Company Account
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR panel"
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-emerald-950/60 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Order Lookup / Selection */}
      <form onSubmit={handleGenerateDynamicQr} className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
            placeholder="Order Code (e.g. ORD-8821)"
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono font-bold uppercase"
          />
          <button
            type="button"
            disabled={lookingUp}
            onClick={() => void handleLookupOrder()}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-emerald-950/70 text-slate-700 dark:text-emerald-200 text-xs font-bold flex items-center gap-1"
          >
            {lookingUp ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Find</span>
          </button>
        </div>

        {matchedOrder && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-3 py-2 flex items-center justify-between text-[11px]">
            <div>
              <span className="font-extrabold text-emerald-900 dark:text-emerald-100">
                #{matchedOrder.order_code || matchedOrder.id.slice(0, 8)} •{" "}
                {matchedOrder.farmer_name || "Buyer"}
              </span>
              <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                {matchedOrder.village} • {matchedOrder.items?.length ?? 0} items
              </p>
            </div>
            <span className="inline-flex items-center font-black text-emerald-900 dark:text-[#FDD835] text-sm">
              <IndianRupee className="w-3.5 h-3.5" />
              {amountDisplay.toFixed(2)}
            </span>
          </div>
        )}

        {!paidConfirmed && (
          <button
            type="submit"
            disabled={generating || !matchedOrder}
            className="w-full py-2.5 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <QrCode className="w-4 h-4" />
            )}
            <span>
              {qrImageUrl ? "Refresh / View Razorpay QR" : "Generate Razorpay UPI QR"}
            </span>
          </button>
        )}
      </form>

      {/* Payment Confirmed Banner */}
      {paidConfirmed && (
        <div className="rounded-2xl bg-emerald-600 text-white p-4 shadow-md space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-[#FDD835] shrink-0" />
            <div>
              <p className="text-sm font-black leading-tight">
                Payment Received in Company Account ✓
              </p>
              <p className="text-[11px] font-semibold text-emerald-100">
                रक्कम Me-Kisan OS कंपनी खात्यात यशस्वीरीत्या जमा झाली! आता ऑर्डर Delivered अपडेट करा.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-emerald-700/70 px-3 py-2 flex items-center justify-between text-[11px] font-bold">
            <span>Amount Paid: ₹{amountDisplay.toFixed(2)}</span>
            {paymentId && <span className="font-mono text-[#FDD835]">{paymentId}</span>}
          </div>
        </div>
      )}

      {/* Branded Razorpay Dynamic UPI QR Display */}
      {!paidConfirmed && qrImageUrl && (
        <div className="rounded-2xl bg-gradient-to-b from-emerald-50 to-white dark:from-emerald-950/60 dark:to-[#0a160f] p-4 flex flex-col items-center gap-2.5 border-2 border-emerald-300 dark:border-emerald-700 shadow-inner">
          <div className="w-full flex items-center justify-between text-[11px] font-black text-emerald-900 dark:text-emerald-200">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#FDD835]" />
              Me-Kisan OS Official UPI
            </span>
            {qrExpiresAt && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 font-mono text-[10px]">
                <Clock className="w-3 h-3" />
                {countdownSec > 0 ? formatCountdown(countdownSec) : "Expired"}
              </span>
            )}
          </div>

          <div className="rounded-2xl bg-white p-3 shadow-md border border-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrImageUrl}
              alt={`Me-Kisan OS Razorpay UPI QR for ₹${amountDisplay}`}
              className="w-52 h-52 object-contain rounded-xl"
            />
          </div>

          <div className="text-center space-y-0.5">
            <p className="text-lg font-black text-emerald-950 dark:text-white">
              ₹{amountDisplay.toFixed(2)}
            </p>
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Scan using PhonePe / Google Pay / Paytm / BHIM
            </p>
            <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
              Fixed amount locked • Auto-confirms once paid
            </p>
          </div>

          <div className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] font-bold text-amber-900 dark:text-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            <span>Waiting for real-time Razorpay confirmation...</span>
          </div>

          <div className="w-full flex gap-2">
            <button
              type="button"
              disabled={checkingStatus}
              onClick={() => void checkLiveQrStatus(false)}
              className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow disabled:opacity-60"
            >
              {checkingStatus ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Check Payment Status</span>
            </button>

            <button
              type="button"
              disabled={confirmingCash}
              onClick={() => void handleMarkCashCollected()}
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1"
            >
              {confirmingCash ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Banknote className="w-3.5 h-3.5" />
              )}
              <span>Cash</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
