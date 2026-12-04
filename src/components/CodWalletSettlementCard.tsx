"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  IndianRupee,
  Landmark,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { openRazorpayCheckout } from "@/lib/razorpayClient";
import {
  ALL_INDIAN_BANKS,
  POPULAR_INDIAN_BANKS,
  type IndianBankOption,
} from "@/lib/indianBanks";
import {
  POPULAR_UPI_APPS,
  buildUpiAppDeepLink,
  type UpiAppOption,
} from "@/lib/upiApps";
import type { CodWalletState } from "@/lib/types";

interface CodWalletSettlementCardProps {
  codWallet: CodWalletState | null | undefined;
  partnerId?: string;
  onSettled: () => void | Promise<void>;
}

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
  const { partner, t, authFetch, showToast } = useApp();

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
  const [selectedBank, setSelectedBank] = useState<IndianBankOption | null>(null);
  const [selectedUpiApp, setSelectedUpiApp] = useState<UpiAppOption | null>(POPULAR_UPI_APPS[0]);
  const [upiIdInput, setUpiIdInput] = useState("");
  const [bankSearch, setBankSearch] = useState("");
  const [receiptName, setReceiptName] = useState(partner?.full_name || "");
  const [receiptPhone, setReceiptPhone] = useState(partner?.phone || "");
  const [selectedGateway, setSelectedGateway] = useState<string>(BILLDESK_OPTIONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [nbError, setNbError] = useState<string | null>(null);
  const [settlementError, setSettlementError] = useState<string | null>(null);
  const [settlementSuccessBanner, setSettlementSuccessBanner] = useState<{
    amount: number;
    method: string;
    refId: string;
  } | null>(null);

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return ALL_INDIAN_BANKS;
    return ALL_INDIAN_BANKS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.marathiName.toLowerCase().includes(q)
    );
  }, [bankSearch]);

  useEffect(() => {
    if (payable > 0 && !amountInput) {
      setAmountInput(String(payable));
    }
  }, [payable, amountInput]);

  useEffect(() => {
    if (partner?.full_name && !receiptName) setReceiptName(partner.full_name);
    if (partner?.phone && !receiptPhone) setReceiptPhone(partner.phone);
  }, [partner?.full_name, partner?.phone, receiptName, receiptPhone]);

  const handleSettleWithRazorpay = async (opts?: {
    bankOption?: IndianBankOption | null;
    upiOption?: UpiAppOption | null;
  }) => {
    const bankOption = opts?.bankOption ?? null;
    const upiOption = opts?.upiOption ?? null;
    const amt = Number(amountInput || payable);
    if (!Number.isFinite(amt) || amt < 1) return;
    setNbError(null);
    setSettlementError(null);
    setSettlementSuccessBanner(null);
    setSubmitting(true);
    try {
      const cleanPhone = receiptPhone.replace(/\D/g, "").slice(-10);
      const customUpiId = upiIdInput.trim();
      const res = await authFetch("/api/razorpay/create-order", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          partnerId,
          ...(bankOption
            ? { bankCode: bankOption.code, paymentMethod: "net_banking" }
            : upiOption
            ? { upiApp: upiOption.id, paymentMethod: "razorpay_upi" }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error || "Razorpay initialization failed";
        if (bankOption) setNbError(msg);
        setSettlementError(msg);
        showToast({ title: "Me-Kisan OS • Payment Failed", body: msg, type: "error" });
        return;
      }

      if (!json.configured || !json.keyId) {
        const cfgErr =
          "Me-Kisan OS • Payment Gateway Error: Razorpay live API keys are missing on server deployment. Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET & NEXT_PUBLIC_RAZORPAY_KEY_ID.";
        if (bankOption) setNbError(cfgErr);
        setSettlementError(cfgErr);
        showToast({
          title: "Me-Kisan OS • Gateway Config Missing",
          body: cfgErr,
          type: "error",
        });
        return;
      }

      const rzpResp = await openRazorpayCheckout({
        keyId: json.keyId,
        orderId: json.order.id,
        amountPaise: json.order.amount,
        name: "Me-Kisan OS",
        description: bankOption
          ? `Me-Kisan OS • COD Settlement (${bankOption.shortName} • ₹${amt})`
          : upiOption
          ? `Me-Kisan OS • COD Settlement (${upiOption.shortName} UPI • ₹${amt})`
          : `Me-Kisan OS • COD Settlement (₹${amt})`,
        prefill: {
          name: receiptName.trim() || partner?.full_name || undefined,
          contact: cleanPhone || partner?.phone || undefined,
          email: partner?.email || undefined,
          ...(bankOption
            ? { method: "netbanking" as const, bank: bankOption.code }
            : upiOption
            ? {
                method: "upi" as const,
                ...(customUpiId ? { vpa: customUpiId } : {}),
              }
            : {}),
        },
        notes: {
          partner_id: partnerId,
          ...(bankOption ? { selected_bank_code: bankOption.code } : {}),
          ...(upiOption ? { upi_app: upiOption.shortName } : {}),
        },
      });

      const settleRes = await authFetch("/api/cod-settle", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          paymentMethod: bankOption ? "net_banking" : "razorpay",
          paymentGateway: bankOption
            ? `${bankOption.name} (${bankOption.code})`
            : upiOption
            ? `${upiOption.shortName} UPI (Razorpay)`
            : "Razorpay Online",
          ...rzpResp,
        }),
      });
      const settleJson = await settleRes.json();
      if (!settleRes.ok) {
        const msg = settleJson.error || "Settlement verification failed";
        if (bankOption) setNbError(msg);
        setSettlementError(msg);
        showToast({ title: "Me-Kisan OS • Payment Failed", body: msg, type: "error" });
        return;
      }

      const settledAmt = Number(settleJson.settlement?.amount || amt);
      const methodUsed = bankOption
        ? `${bankOption.shortName} NetBanking`
        : upiOption
        ? `${upiOption.shortName} UPI`
        : "Razorpay Online";
      setSettlementSuccessBanner({
        amount: settledAmt,
        method: methodUsed,
        refId: settleJson.settlement?.reference_id || rzpResp.razorpay_payment_id,
      });
      setSettleOpen(false);
      setSelectedBank(null);
      showToast({
        title: "Me-Kisan OS • Payment Successful ✓",
        body: `${t.codSettledSuccessToast} (₹${settledAmt} • ${methodUsed})`,
        type: "info",
      });
      await onSettled();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Razorpay checkout cancelled";
      if (bankOption) setNbError(msg);
      setSettlementError(msg);
      showToast({
        title: "Me-Kisan OS • Payment Failed",
        body: msg,
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTab === "razorpay") {
      await handleSettleWithRazorpay({ upiOption: selectedUpiApp });
      return;
    }
    if (selectedTab === "net_banking") {
      if (!selectedBank) return;
      await handleSettleWithRazorpay({ bankOption: selectedBank });
      return;
    }

    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) return;

    setSettlementError(null);
    setSettlementSuccessBanner(null);
    setSubmitting(true);
    try {
      const res = await authFetch("/api/cod-settle", {
        method: "POST",
        body: JSON.stringify({
          amount: amt,
          paymentMethod: "billdesk",
          paymentGateway: selectedGateway,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Settlement failed";
        setSettlementError(msg);
        showToast({
          title: "Me-Kisan OS • Payment Failed",
          body: msg,
          type: "error",
        });
        return;
      }

      const settledAmt = Number(data.settlement?.amount || amt);
      setSettlementSuccessBanner({
        amount: settledAmt,
        method: selectedGateway,
        refId: data.settlement?.reference_id || "BILLDESK",
      });
      setSettleOpen(false);
      showToast({
        title: "Me-Kisan OS • Payment Successful ✓",
        body: `${t.codSettledSuccessToast} (₹${settledAmt})`,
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

      {/* Branded Me-Kisan OS Payment Success Banner */}
      {settlementSuccessBanner && (
        <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 dark:border-emerald-700 p-3 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-[#8BC34A] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-black text-emerald-900 dark:text-[#8BC34A]">
                Me-Kisan OS • Payment Successful ✓ (पेमेंट यशस्वी)
              </p>
              <p className="font-bold text-emerald-800 dark:text-emerald-200 mt-0.5">
                ₹{settlementSuccessBanner.amount} settled via {settlementSuccessBanner.method}
              </p>
              <p className="font-mono text-[10.5px] text-emerald-700 dark:text-emerald-300">
                Ref: {settlementSuccessBanner.refId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettlementSuccessBanner(null)}
            className="text-emerald-700 dark:text-emerald-300"
          >
            <X className="w-4 h-4" />
          </button>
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
                    setNbError(null);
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

              {/* UPI App Selector & Direct App Redirection (GPay, PhonePe, Paytm, BHIM) */}
              {selectedTab === "razorpay" && (
                <div className="rounded-xl bg-white dark:bg-[#102016] p-3 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-900 dark:text-[#FDD835] flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      Choose UPI App (GPay / PhonePe / Paytm)
                    </span>
                    <span className="text-[10px] font-black text-emerald-700 dark:text-[#8BC34A]">
                      Me-Kisan OS
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {POPULAR_UPI_APPS.map((app) => {
                      const active = selectedUpiApp?.id === app.id;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => {
                            setSelectedUpiApp(app);
                            setSettlementError(null);
                          }}
                          className={`rounded-xl border p-2 flex flex-col items-center gap-1 text-center transition ${
                            active
                              ? "border-2 border-emerald-700 bg-emerald-50 dark:border-[#FDD835] dark:bg-emerald-950/60"
                              : "border-slate-200 dark:border-emerald-900 bg-slate-50 dark:bg-[#0a160f]"
                          }`}
                        >
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${app.badgeBg} ${app.badgeText}`}
                          >
                            {app.shortName}
                          </span>
                          <span className="text-[10px] font-bold leading-tight line-clamp-1">
                            {app.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={upiIdInput}
                    onChange={(e) => setUpiIdInput(e.target.value)}
                    placeholder={`Optional UPI ID (e.g. ${selectedUpiApp?.vpaHint || "name@oksbi"})`}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
                  />
                  {selectedUpiApp && (
                    <a
                      href={buildUpiAppDeepLink({
                        app: selectedUpiApp,
                        payeeVpa: "mekisan.pay@okaxis",
                        payeeName: "Me-Kisan OS",
                        amountInr: Number(amountInput || payable || 1),
                        note: `Me-Kisan OS Partner Settlement (${partnerId})`,
                      })}
                      className="flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl border border-emerald-600 bg-emerald-50 dark:bg-[#0a160f] dark:border-emerald-700 text-emerald-800 dark:text-[#8BC34A] text-xs font-extrabold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open {selectedUpiApp.shortName} App Directly →</span>
                    </a>
                  )}
                </div>
              )}

              {/* Multi-step Net Banking Bank Selection + Confirmation Form Card */}
              {selectedTab === "net_banking" && (
                <div className="rounded-xl bg-white dark:bg-[#102016] p-3 border border-emerald-200 dark:border-emerald-800 space-y-3">
                  <p className="text-xs font-extrabold text-emerald-800 dark:text-[#FDD835]">
                    Popular Indian Banks
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {POPULAR_INDIAN_BANKS.map((bank) => {
                      const active = selectedBank?.code === bank.code;
                      return (
                        <button
                          key={bank.code}
                          type="button"
                          onClick={() => {
                            setSelectedBank(bank);
                            setNbError(null);
                          }}
                          className={`rounded-xl border p-2 flex flex-col items-center gap-1 text-center transition ${
                            active
                              ? "border-2 border-emerald-700 bg-emerald-50 dark:border-[#FDD835] dark:bg-emerald-950/60"
                              : "border-slate-200 dark:border-emerald-900 bg-slate-50 dark:bg-[#0a160f]"
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black ${bank.accentBg} ${bank.accentText}`}
                          >
                            {bank.shortName}
                          </span>
                          <span className="text-[10.5px] font-bold leading-tight line-clamp-1">
                            {bank.shortName}
                          </span>
                          <span className="text-[9px] font-mono text-slate-400">
                            {bank.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Real-time Bank Search */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      placeholder="Search your bank / तुमची बँक शोधा"
                      className="w-full pl-8 pr-7 py-2 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
                    />
                    {bankSearch && (
                      <button
                        type="button"
                        onClick={() => setBankSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {filteredBanks.map((bank) => {
                      const active = selectedBank?.code === bank.code;
                      return (
                        <button
                          key={bank.code}
                          type="button"
                          onClick={() => {
                            setSelectedBank(bank);
                            setNbError(null);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs ${
                            active
                              ? "border-emerald-700 bg-emerald-50 dark:border-[#FDD835] dark:bg-emerald-950/60"
                              : "border-slate-200 dark:border-emerald-900/60"
                          }`}
                        >
                          <span className="font-bold truncate">
                            {bank.name} ({bank.code})
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 shrink-0">
                            {bank.shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Confirmation Form Card when Bank Selected */}
                  {selectedBank && (
                    <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50/70 dark:bg-[#0a160f] p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-emerald-900 dark:text-[#FDD835]">
                          {selectedBank.name} ({selectedBank.code})
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedBank(null)}
                          className="text-[10.5px] font-extrabold px-2 py-0.5 rounded bg-white dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                        >
                          Change Bank
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={receiptName}
                          onChange={(e) => setReceiptName(e.target.value)}
                          placeholder="Account Holder Name"
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#102016] text-[11px] font-semibold"
                        />
                        <input
                          type="tel"
                          maxLength={10}
                          value={receiptPhone}
                          onChange={(e) => setReceiptPhone(e.target.value.replace(/\D/g, ""))}
                          placeholder="Mobile Number"
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#102016] text-[11px] font-semibold"
                        />
                      </div>
                      <p className="flex items-start gap-1.5 text-[10.5px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 rounded-lg p-2">
                        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {`You will be securely redirected to ${selectedBank.name}'s official login page to complete payment via Customer ID/Password & OTP.`}
                        </span>
                      </p>
                    </div>
                  )}

                  {nbError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] font-bold text-rose-700 space-y-1.5">
                      <p>{nbError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTab("razorpay");
                          setNbError(null);
                        }}
                        className="w-full py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-extrabold"
                      >
                        Retry with UPI or Another Bank
                      </button>
                    </div>
                  )}

                  {submitting && selectedBank && (
                    <div className="rounded-xl bg-amber-50 border border-amber-300 p-2.5 text-[11px] font-bold text-amber-900 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>
                        {`Connecting to ${selectedBank.name}... Do not press back or close the app.`}
                      </span>
                    </div>
                  )}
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

              {settlementError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-black">Me-Kisan OS • Payment Failed</p>
                    <p className="font-semibold">{settlementError}</p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  !amountInput ||
                  Number(amountInput) <= 0 ||
                  (selectedTab === "net_banking" && !selectedBank)
                }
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
                    ? `Pay ₹${amountInput || payable || 0} via ${selectedUpiApp?.shortName || "Razorpay"} UPI →`
                    : selectedTab === "net_banking"
                    ? selectedBank
                      ? `Pay ₹${amountInput || payable || 0} via ${selectedBank.shortName} NetBanking`
                      : "Select a Bank to Pay"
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
