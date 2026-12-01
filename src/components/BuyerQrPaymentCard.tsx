"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  IndianRupee,
  Loader2,
  QrCode,
  Search,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import type { DeliveryOrder } from "@/lib/types";

interface BuyerQrPaymentCardProps {
  initialOrder?: DeliveryOrder | null;
  onPaymentCollected?: (updatedOrder: DeliveryOrder) => void;
  onClose?: () => void;
}

async function buildQrDataUrl(
  code: string,
  amtStr: string,
  targetUpi: string,
  payeeName: string
): Promise<string | null> {
  const cleanCode = code.trim().toUpperCase();
  const amount = Number(amtStr);
  if (!cleanCode || !Number.isFinite(amount) || amount <= 0 || !targetUpi.trim()) {
    return null;
  }

  const upiUri = `upi://pay?pa=${encodeURIComponent(
    targetUpi.trim()
  )}&pn=${encodeURIComponent(payeeName)}&am=${amount.toFixed(
    2
  )}&cu=INR&tn=${encodeURIComponent(
    `MeKisan Order ${cleanCode}`
  )}&tr=${encodeURIComponent(cleanCode)}`;

  return QRCode.toDataURL(upiUri, {
    width: 280,
    margin: 2,
    color: {
      dark: "#14532D",
      light: "#FFFFFF",
    },
  });
}

export function BuyerQrPaymentCard({
  initialOrder = null,
  onPaymentCollected,
  onClose,
}: BuyerQrPaymentCardProps) {
  const { t, partner, authFetch, showToast } = useApp();

  const [orderCode, setOrderCode] = useState(initialOrder?.order_code || "");
  const [matchedOrder, setMatchedOrder] = useState<DeliveryOrder | null>(initialOrder);
  const [amountInput, setAmountInput] = useState(
    initialOrder?.total_amount ? String(initialOrder.total_amount) : ""
  );
  const [upiId, setUpiId] = useState(
    partner?.upi_id?.trim() || "mekisan.delivery@okaxis"
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const payeeName = partner?.full_name || "MeKisan Delivery Partner";

  // Auto-generate when initialized with an active order
  useEffect(() => {
    const code = initialOrder?.order_code;
    const total = initialOrder?.total_amount;
    if (!code || !total) return;

    let active = true;
    const targetUpi = partner?.upi_id?.trim() || "mekisan.delivery@okaxis";
    buildQrDataUrl(code, String(total), targetUpi, payeeName)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [initialOrder?.order_code, initialOrder?.total_amount, partner?.upi_id, payeeName]);

  const generateQrCode = async (code: string, amtStr: string, targetUpi: string) => {
    setGenerating(true);
    try {
      const url = await buildQrDataUrl(code, amtStr, targetUpi, payeeName);
      setQrDataUrl(url);
    } catch {
      setQrDataUrl(null);
    } finally {
      setGenerating(false);
    }
  };

  const handleLookupOrder = async () => {
    const clean = orderCode.trim();
    if (!clean) return;
    setLookingUp(true);
    try {
      const res = await authFetch(
        `/api/deliveries?orderCode=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.order) {
        const ord = data.order as DeliveryOrder;
        setMatchedOrder(ord);
        const amt = ord.total_amount ? String(ord.total_amount) : amountInput;
        setAmountInput(amt);
        if (amt) {
          await generateQrCode(ord.order_code || clean, amt, upiId);
        }
      } else {
        setMatchedOrder(null);
        if (amountInput) {
          await generateQrCode(clean, amountInput, upiId);
        } else {
          showToast({
            title: t.appName,
            body: "Order not found — enter amount manually to generate QR.",
            type: "info",
          });
        }
      }
    } finally {
      setLookingUp(false);
    }
  };

  const handleGenerateClick = async (e: React.FormEvent) => {
    e.preventDefault();
    await generateQrCode(orderCode, amountInput, upiId);
  };

  const handleMarkCollected = async () => {
    if (!matchedOrder) {
      showToast({
        title: t.appName,
        body: `${orderCode.toUpperCase()} • ₹${amountInput} ${t.paymentReceivedBadge}`,
        type: "info",
      });
      return;
    }

    setConfirming(true);
    try {
      const res = await authFetch("/api/deliveries", {
        method: "PATCH",
        body: JSON.stringify({
          orderId: matchedOrder.id,
          orderCode: orderCode.trim().toUpperCase(),
          action: "collect_payment",
          paymentMethod: "upi_qr",
          paymentReference: `QR-${(matchedOrder.order_code || orderCode).toUpperCase()}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setMatchedOrder(data.order);
        onPaymentCollected?.(data.order);
        showToast({
          title: t.appName,
          body: `${matchedOrder.order_code || ""} • ${t.paymentReceivedBadge}`,
          type: "info",
        });
      } else {
        showToast({
          title: t.appName,
          body: data.error || "Could not update payment status",
          type: "error",
        });
      }
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="rounded-[24px] bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 shadow-lg p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl mk-gradient text-white flex items-center justify-center">
            <QrCode className="w-4 h-4 text-[#FDD835]" />
          </div>
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
            {t.collectPayment}
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-emerald-900/40"
          >
            <X className="w-4 h-4 text-slate-500" />
          </button>
        )}
      </div>

      <form onSubmit={handleGenerateClick} className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            required
            placeholder={t.enterOrderNumber}
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
            className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono uppercase font-bold"
          />
          <button
            type="button"
            disabled={lookingUp || !orderCode.trim()}
            onClick={handleLookupOrder}
            className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold flex items-center gap-1.5 shrink-0"
          >
            {lookingUp ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{t.lookupOrder}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t.paymentAmount}
            </label>
            <div className="relative">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-extrabold"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t.qrUpiLabel}
            </label>
            <input
              type="text"
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={generating || !orderCode.trim() || !amountInput}
          className="w-full py-2.5 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <QrCode className="w-4 h-4 text-[#FDD835]" />
          )}
          <span>{t.generateQr}</span>
        </button>
      </form>

      {qrDataUrl && (
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 p-4 text-center space-y-2.5">
          <p className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
            {t.buyerScanQrTitle}
          </p>

          <div className="mx-auto w-52 h-52 rounded-2xl bg-white p-2.5 shadow-md flex items-center justify-center border border-emerald-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`UPI QR for ${orderCode}`}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-0.5">
            <p className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
              {orderCode.toUpperCase()} • ₹{Number(amountInput).toFixed(2)}
            </p>
            {matchedOrder?.farmer_name && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {matchedOrder.farmer_name} ({matchedOrder.village || ""})
              </p>
            )}
            <p className="text-[10px] font-mono text-slate-500">UPI: {upiId}</p>
          </div>

          {matchedOrder?.payment_collected ? (
            <div className="py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#FDD835]" />
              <span>{t.paymentReceivedBadge}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={confirming}
              onClick={handleMarkCollected}
              className="w-full py-2.5 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
            >
              {confirming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{t.markPaymentReceived}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
