"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Landmark,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { openRazorpayCheckout } from "@/lib/razorpayClient";
import type { CodWalletState } from "@/lib/types";

interface CodWalletSettlementCardProps {
  codWallet: CodWalletState | null | undefined;
  partnerId?: string;
  onSettled: () => void | Promise<void>;
}

const NET_BANKING_BANKS = [
  "State Bank of India (SBI)",
  "HDFC Bank Net Banking",
  "ICICI Bank Net Banking",
  "Axis Bank Net Banking",
  "Bank of Maharashtra",
  "Kotak Mahindra Bank",
] as const;

const BILLDESK_OPTIONS = [
  "BillDesk Instant Gateway",
  "Airtel Payments Bank",
  "Jio Payments Bank",
] as const;

export function CodWalletSettlementCard({
  codWallet,
  partnerId = "PARTNER",
  onSettled,
}: CodWalletSettlementCardProps) {
  const { t, authFetch, showToast } = useApp();

  const payable = codWallet?.payableToCompany ?? 0;
  const advanceCredit = codWallet?.advanceCredit ?? 0;
  const limit = codWallet?.codCashLimit ?? 2500;
  const usagePct = codWallet?.limitUsagePct ?? 0;
  const isBlocked = Boolean(codWallet?.isLimitExceeded);
  const settlements = (codWallet?.settlements ?? []).filter(
    (s) => (s.payment_method as string) !== "debit_card"
  );

  const [settleOpen, setSettleOpen] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [selectedTab, setSelectedTab] = useState<"razorpay" | "net_banking" | "billdesk">("razorpay");
  const [selectedGateway, setSelectedGateway] = useState<string>(BILLDESK_OPTIONS[0]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (payable > 0 && !amountInput) {
      setAmountInput(String(payable));
    }
  }, [payable, amountInput]);

  const handleSettleWithRazorpay = async () => {
    const amt = Number(amountInput || payable);
    if (!Number.isFinite(amt) || amt < 1) return;
    setSubmitting(true);
    try {
      const res = await authFetch("/api/razorpay/create-order", {
        method: "POST",
        body: JSON.stringify({ amount: amt, partnerId }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ title: t.appName, body: json.error || "Razorpay init failed", type: "error" });
        return;
      }

      if (!json.configured || !json.keyId) {
        showToast({
          title: t.appName,
          body: "Razorpay Live Setup Ready! App live झाल्यावर Keys टाकल्यावर Razorpay सुरू होईल — सध्या खालील UPI / BillDesk वापरा.",
          type: "info",
        });
        return;
      }

      const rzpResp = await openRazorpayCheckout({
        keyId: json.keyId,
        orderId: json.order.id,
        amountPaise: json.order.amount,
        description: `MeKisan Partner COD Settlement (₹${amt})`,
        notes: { partner_id: partnerId },
      });

      const settleRes = await authFetch("/api/cod-settle", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          paymentMethod: "razorpay",
          paymentGateway: "Razorpay Online",
          ...rzpResp,
        }),
      });
      const settleJson = await settleRes.json();
      if (!settleRes.ok) {
        showToast({ title: t.appName, body: settleJson.error || "Settlement failed", type: "error" });
        return;
      }

      setSettleOpen(false);
      showToast({
        title: t.appName,
        body: `${t.codSettledSuccessToast} (₹${settleJson.settlement?.amount || amt})`,
        type: "info",
      });
      await onSettled();
    } catch (err) {
      showToast({
        title: t.appName,
        body: err instanceof Error ? err.message : "Razorpay checkout cancelled",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTab === "razorpay") {
      await handleSettleWithRazorpay();
      return;
    }

    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) return;

    setSubmitting(true);
    try {
      const res = await authFetch("/api/cod-settle", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          paymentMethod: selectedTab === "net_banking" ? "net_banking" : "billdesk",
          paymentGateway: selectedGateway,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({
          title: t.appName,
          body: data.error || "Settlement failed",
          type: "error",
        });
        return;
      }

      setSettleOpen(false);
      showToast({
        title: t.appName,
        body: `${t.codSettledSuccessToast} (₹${data.settlement?.amount || amt})`,
        type: "info",
      });
      await onSettled();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="cod-wallet"
      className={`rounded-[24px] p-4 border shadow-sm space-y-3.5 ${
        isBlocked
          ? "bg-rose-50/90 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800"
          : "bg-white dark:bg-[#102016] border-emerald-200 dark:border-emerald-800"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              payable > 0
                ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-[#FDD835]"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
            }`}
          >
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t.codWalletTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.payableToCompanyLabel} • {t.codLimitLabel}: ₹{limit}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-black shrink-0 ${
            isBlocked
              ? "bg-rose-600 text-white"
              : payable > 0
              ? "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-[#FDD835]"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
          }`}
        >
          {payable > 0 ? `-₹${payable}` : "₹0 ✓"}
        </span>
      </div>

      {/* Over-Limit Blocking Alert */}
      {isBlocked && (
        <div className="rounded-2xl bg-rose-100/90 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 p-3 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-black text-rose-900 dark:text-rose-200">
              {t.codLimitExceededTitle}
            </p>
            <p className="text-xs text-rose-800 dark:text-rose-300 mt-0.5 leading-relaxed">
              {t.codLimitExceededDesc}
            </p>
          </div>
        </div>
      )}

      {/* Limit Usage Progress Bar */}
      <div className="space-y-1.5 rounded-2xl bg-slate-50 dark:bg-[#0a160f] p-3 border border-slate-100 dark:border-emerald-900/50">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-slate-600 dark:text-slate-300">
            {t.payableToCompanyLabel}:{" "}
            <strong className={payable > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700"}>
              ₹{payable}
            </strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            ₹{payable} / ₹{limit} ({usagePct}%)
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              usagePct >= 100
                ? "bg-rose-600"
                : usagePct >= 75
                ? "bg-amber-500"
                : "bg-emerald-600"
            }`}
            style={{ width: `${usagePct}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-0.5">
          <span>COD Cash Collected: ₹{codWallet?.codCashCollected ?? 0}</span>
          <span>
            {t.codCashSettledLabel}: ₹{codWallet?.codCashSettled ?? 0}
          </span>
        </div>
        {advanceCredit > 0 && (
          <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            ✓ {t.advanceCreditLabel}: +₹{advanceCredit}
          </p>
        )}
      </div>

      {/* Settle Amount Button (Opens Razorpay / BillDesk Settlement) */}
      <button
        type="button"
        onClick={() => {
          setSelectedTab("razorpay");
          setSelectedGateway(BILLDESK_OPTIONS[0]);
          if (!amountInput || Number(amountInput) <= 0) {
            setAmountInput(payable > 0 ? String(payable) : "500");
          }
          setSettleOpen((v) => !v);
        }}
        className={`w-full min-h-[48px] py-3 px-4 rounded-[12px] text-sm font-extrabold flex items-center justify-center gap-2 shadow-md transition active:scale-[0.99] ${
          isBlocked
            ? "bg-rose-600 hover:bg-rose-700 text-white"
            : "mk-gradient text-white"
        }`}
      >
        <CreditCard className="w-4 h-4 text-[#FDD835] shrink-0" />
        <span>
          {payable > 0 ? `${t.settleAmountBtn} (₹${payable})` : t.settleAmountBtn}
        </span>
      </button>

      {settleOpen && (
        <form
          onSubmit={handleSettleSubmit}
          className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-3"
        >
          {/* Amount Picker + Quick Advance Chips */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                {t.paymentAmount}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[100, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className="px-2.5 py-1 rounded-full bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold"
                  >
                    ₹{preset}
                  </button>
                ))}
                {payable > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(payable))}
                    className="px-2.5 py-1 rounded-full bg-[#FDD835] text-emerald-950 text-xs font-black"
                  >
                    {t.payFullCodBtn} (₹{payable})
                  </button>
                )}
              </div>
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-emerald-800 bg-white dark:bg-[#102016] text-sm font-extrabold"
              />
            </div>
          </div>

              {/* 3 Digital Payment Channels: Razorpay (Primary), Net Banking & BillDesk */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTab("razorpay")}
                  className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    selectedTab === "razorpay"
                      ? "border-[#072654] bg-[#072654]/10 text-[#072654] dark:border-[#528FF0] dark:bg-[#072654]/40 dark:text-[#FDD835]"
                      : "border-slate-200 dark:border-emerald-900 bg-white dark:bg-[#102016] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Razorpay (UPI)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTab("net_banking");
                    setSelectedGateway(NET_BANKING_BANKS[0]);
                  }}
                  className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    selectedTab === "net_banking"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-[#FDD835]"
                      : "border-slate-200 dark:border-emerald-900 bg-white dark:bg-[#102016] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  <span>Net Banking</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTab("billdesk");
                    setSelectedGateway(BILLDESK_OPTIONS[0]);
                  }}
                  className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    selectedTab === "billdesk"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-[#FDD835]"
                      : "border-slate-200 dark:border-emerald-900 bg-white dark:bg-[#102016] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>BillDesk</span>
                </button>
              </div>

              {/* Net Banking Bank Selection */}
              {selectedTab === "net_banking" && (
                <div className="rounded-xl bg-white dark:bg-[#102016] p-3 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-[#FDD835]">
                    {t.codSettleNetBankingTitle}
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {NET_BANKING_BANKS.map((bank) => (
                      <label
                        key={bank}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-emerald-900 px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="codGateway"
                          checked={selectedGateway === bank}
                          onChange={() => setSelectedGateway(bank)}
                        />
                        <span>{bank}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* BillDesk Channel Options */}
              {selectedTab === "billdesk" && (
                <div className="rounded-xl bg-white dark:bg-[#102016] p-3 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-[#FDD835]">
                    {t.codSettleBillDeskTitle}
                  </p>
                  <div className="space-y-1.5">
                    {BILLDESK_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-emerald-900 px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="codGateway"
                          checked={selectedGateway === opt}
                          onChange={() => setSelectedGateway(opt)}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !amountInput || Number(amountInput) <= 0}
                className={`w-full min-h-[48px] py-3 rounded-[12px] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-50 ${
                  selectedTab === "razorpay" ? "bg-[#072654]" : "mk-gradient"
                }`}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : selectedTab === "razorpay" ? (
                  <CreditCard className="w-4 h-4 text-[#528FF0]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#FDD835]" />
                )}
                <span>
                  {selectedTab === "razorpay"
                    ? `Pay ₹${amountInput || payable || 0} via Razorpay →`
                    : t.confirmCodSettlementBtn}
                </span>
              </button>
            </form>
          )}

      {/* COD Settlement History */}
      {settlements.length > 0 && (
        <div className="space-y-2 pt-1 border-t border-slate-200/70 dark:border-emerald-900/50">
          <p className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
            {t.codSettlementHistoryTitle}
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {settlements.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2 border border-slate-100 dark:border-emerald-900/40 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white truncate">
                    {s.payment_gateway || s.payment_method}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {s.reference_id} •{" "}
                    {new Date(s.settled_at || s.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ₹{s.amount}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
