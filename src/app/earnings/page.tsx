"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  Award,
  CalendarDays,
  CheckCircle2,
  Flame,
  IndianRupee,
  Landmark,
  Loader2,
  Route,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { CodWalletSettlementCard } from "@/components/CodWalletSettlementCard";
import { useApp } from "@/components/AppProvider";
import type { EarningsSummary } from "@/lib/types";

function formatDate(iso: string | null): string {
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

function maskAccountNumber(num: string | null | undefined): string {
  if (!num) return "";
  if (num.length <= 4) return num;
  return `•••• ${num.slice(-4)}`;
}

export default function EarningsPage() {
  const { t, partner, authFetch, showToast } = useApp();
  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);

  const loadEarnings = useCallback(async () => {
    if (!partner) return;
    const cacheKey = `mekisan_earnings_cache_v2_${partner.id}`;
    let hasCache = false;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        setSummary(JSON.parse(cached) as EarningsSummary);
        setLoading(false);
        hasCache = true;
      }
    } catch {}
    if (!hasCache) setLoading(true);
    try {
      const res = await authFetch("/api/earnings", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as EarningsSummary;
        setSummary(data);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {}
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, partner]);

  useEffect(() => {
    if (!partner) return;
    const id = requestAnimationFrame(() => {
      void loadEarnings();
    });
    return () => cancelAnimationFrame(id);
  }, [partner, loadEarnings]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(withdrawAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    if (summary && amt > summary.availableBalance) {
      showToast({
        title: t.appName,
        body: t.insufficientBalance,
        type: "error",
      });
      return;
    }

    setWithdrawing(true);
    try {
      const res = await authFetch("/api/withdrawals", {
        method: "POST",
        body: JSON.stringify({ amount: amt }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({
          title: t.appName,
          body: data.error || "Withdrawal failed",
          type: "error",
        });
        return;
      }

      setWithdrawAmount("");
      const deductedMsg =
        data.deductedCodAmount > 0 ? ` • COD Deducted: ₹${data.deductedCodAmount}` : "";
      showToast({
        title: t.appName,
        body: `${t.withdrawSuccess} (${data.withdrawal?.reference_id || ""}${deductedMsg})`,
        type: "info",
      });
      await loadEarnings();
    } finally {
      setWithdrawing(false);
    }
  };

  const availableBalance = summary?.availableBalance ?? 0;
  const payableCod = summary?.codWallet?.payableToCompany ?? 0;
  const grossAvailable = summary?.grossAvailableBeforeCod ?? availableBalance;
  const rateCard = summary?.rateCard;
  const inc = summary?.incentiveProgress;

  return (
    <MobileShell>
      {loading && !summary ? (
        <div className="rounded-[24px] bg-white dark:bg-[#102016] p-10 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/60">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* Wallet Balance Hero Card */}
          <section className="rounded-[24px] mk-gradient p-5 text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-100/90">
                  {t.walletBalance}
                </p>
                <p className="text-3xl font-black mt-1 flex items-center">
                  <IndianRupee className="w-6 h-6 mr-0.5 text-[#FDD835]" />
                  {availableBalance}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-[#FDD835]" />
              </div>
            </div>

            {payableCod > 0 && (
              <div className="rounded-xl bg-black/20 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-emerald-100">
                  {t.grossEarnedLabel}: <strong>₹{grossAvailable}</strong> − {t.codDeductedLabel}:{" "}
                  <strong className="text-[#FDD835]">₹{payableCod}</strong>
                </span>
                <span className="font-black text-white">
                  {t.netBankPayoutLabel}: ₹{availableBalance}
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15 text-xs">
              <div>
                <p className="text-[11px] text-emerald-100/80">{t.totalEarnings}</p>
                <p className="font-black">₹{summary?.totalEarnings ?? 0}</p>
              </div>
              <div>
                <p className="text-[11px] text-emerald-100/80">{t.totalWithdrawn}</p>
                <p className="font-black text-[#FDD835]">
                  ₹{summary?.totalWithdrawn ?? 0}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-emerald-100/80 flex items-center justify-end gap-1">
                  <Award className="w-3 h-3 text-[#FDD835]" />
                  {t.completedCount}
                </p>
                <p className="font-black">{summary?.totalDeliveries ?? 0}</p>
              </div>
            </div>
          </section>

          {/* Zomato-Style COD Floating Cash Wallet & Limit Settlement */}
          <CodWalletSettlementCard
            codWallet={summary?.codWallet}
            partnerId={partner?.id}
            onSettled={loadEarnings}
          />

          {/* Bank Withdrawal Section (with Weekly COD Auto-Deduction Formula) */}
          <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center">
                  <Landmark className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t.withdrawToBank}
                </h2>
              </div>
            </div>

            {payableCod > 0 && (
              <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs space-y-1">
                <p className="font-extrabold text-emerald-900 dark:text-[#FDD835]">
                  {t.weeklyDeductionBannerTitle}
                </p>
                <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">
                  {t.grossEarnedLabel} (<strong>₹{grossAvailable}</strong>) − {t.codDeductedLabel}{" "}
                  (<strong>₹{payableCod}</strong>) = {t.netBankPayoutLabel}{" "}
                  <strong>₹{availableBalance}</strong>
                </p>
              </div>
            )}

            {!summary?.bankConfigured ? (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 space-y-2">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  {t.addBankFirst}
                </p>
                <Link
                  href="/profile"
                  className="inline-block px-3.5 py-2 rounded-xl mk-gradient text-white text-xs font-extrabold"
                >
                  {t.editDetails} →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleWithdraw} className="space-y-3">
                <div className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] px-3.5 py-2.5 border border-slate-100 dark:border-emerald-900/50 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-extrabold text-slate-900 dark:text-white">
                      {summary.bankSummary?.bank_account_holder}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {summary.bankSummary?.bank_name || "Bank"} •{" "}
                      {maskAccountNumber(summary.bankSummary?.bank_account_number)} •{" "}
                      {summary.bankSummary?.bank_ifsc}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>

                {/* Quick Amount Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {[100, 200, 500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={availableBalance < amt}
                      onClick={() => setWithdrawAmount(String(amt))}
                      className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 disabled:opacity-40"
                    >
                      ₹{amt}
                    </button>
                  ))}
                  {availableBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(String(availableBalance))}
                      className="px-3 py-1.5 rounded-full bg-[#FDD835] text-emerald-950 text-xs font-black"
                    >
                      {t.fullBalance} (₹{availableBalance})
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <IndianRupee className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min="1"
                      max={availableBalance > 0 ? availableBalance : undefined}
                      step="0.01"
                      required
                      placeholder={t.enterWithdrawAmount}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-sm font-extrabold"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      withdrawing ||
                      availableBalance <= 0 ||
                      !withdrawAmount ||
                      Number(withdrawAmount) <= 0
                    }
                    className="px-4 py-2.5 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md disabled:opacity-50 shrink-0"
                  >
                    {withdrawing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowDownToLine className="w-4 h-4 text-[#FDD835]" />
                    )}
                    <span>{withdrawing ? t.withdrawing : t.withdrawNow}</span>
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Daily & Weekly Summary Cards */}
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t.dailyEarnings}
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-emerald-900 dark:text-white mt-1.5">
                ₹{summary?.todayEarnings ?? 0}
              </p>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                {summary?.todayDeliveries ?? 0} {t.completedCount}
              </p>
            </div>

            <div className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t.weeklyEarnings}
                </span>
                <CalendarDays className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-emerald-900 dark:text-white mt-1.5">
                ₹{summary?.weeklyEarnings ?? 0}
              </p>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                {summary?.weeklyDeliveries ?? 0} {t.completedCount}
              </p>
            </div>
          </section>

          {/* Daily Incentive Slabs + Zomato/Swiggy Style Rate Card */}
          <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-[#FDD835] flex items-center justify-center">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {t.incentivesProgressTitle}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.todayBonusEarnedLabel}: ₹{inc?.todayBonusEarned ?? 0}
                  </p>
                </div>
              </div>
              {inc?.nextDailyTargetOrders && (
                <span className="px-2.5 py-1 rounded-full bg-[#FDD835] text-emerald-950 text-[11px] font-black shrink-0">
                  {inc.todayOrders}/{inc.nextDailyTargetOrders} (+₹{inc.nextDailyTargetBonus})
                </span>
              )}
            </div>

            {rateCard && (
              <>
                {/* Daily Slab Chips */}
                <div className="grid grid-cols-4 gap-1.5">
                  {rateCard.dailySlabs.map((slab) => {
                    const hit = (inc?.todayOrders ?? 0) >= slab.orders;
                    return (
                      <div
                        key={slab.orders}
                        className={`rounded-xl p-2 text-center border ${
                          hit
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-slate-50 dark:bg-[#0a160f] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-emerald-900"
                        }`}
                      >
                        <p className="text-[11px] font-bold">{slab.orders} Orders</p>
                        <p className="text-xs font-black mt-0.5">+₹{slab.bonus}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Transparent 3-Part Rate Card */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-emerald-900/50 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Route className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {t.rateCardTitle}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.rateCardSubtitle}
                  </p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        1. {t.basePayLabel}
                      </span>
                      <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                        ₹{rateCard.basePay} (0–{rateCard.baseDistanceKm} km)
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        2. {t.longDistancePayLabel}
                      </span>
                      <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                        +₹{rateCard.extraPerKm} / km
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        3. {t.surgePayLabel}
                      </span>
                      <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                        +₹{rateCard.peakSurgePay} – ₹{rateCard.rainSurgePay}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        4. {t.weeklySlabsLabel}
                      </span>
                      <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                        {rateCard.weeklySlabs.map((w) => `${w.orders}→₹${w.bonus}`).join(" • ")}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Bank Withdrawal History */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white px-1">
              {t.withdrawalHistory}
            </h2>
            {!summary?.withdrawals?.length ? (
              <div className="rounded-[24px] bg-white dark:bg-[#102016] p-5 text-center border border-emerald-100 dark:border-emerald-900/60 text-xs text-slate-500 dark:text-slate-400">
                {t.noWithdrawalsYet}
              </div>
            ) : (
              <div className="space-y-2">
                {summary.withdrawals.map((wd) => (
                  <div
                    key={wd.id}
                    className="rounded-[20px] bg-white dark:bg-[#102016] p-3.5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-extrabold text-slate-900 dark:text-white truncate">
                        {wd.reference_id}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {wd.bank_name || "Bank"}{" "}
                        {maskAccountNumber(wd.bank_account_number)} • {wd.bank_ifsc}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatDate(wd.transferred_at || wd.created_at)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block text-sm font-black text-emerald-700 dark:text-[#FDD835]">
                        ₹{wd.amount}
                      </span>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold uppercase">
                        {wd.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Per-Order Breakdown */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white px-1">
              {t.earningsBreakdown}
            </h2>

            {!summary?.breakdown?.length ? (
              <div className="rounded-[24px] bg-white dark:bg-[#102016] p-7 text-center border border-emerald-100 dark:border-emerald-900/60 text-xs text-slate-500 dark:text-slate-400">
                {t.noEarningsYet}
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.breakdown.map((item) => {
                  const pb = item.payout_breakdown;
                  return (
                    <div
                      key={item.id}
                      className="rounded-[20px] bg-white dark:bg-[#102016] p-3.5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {item.order_code || item.id.slice(0, 8)} •{" "}
                              {item.farmer_name || "Farmer"}
                            </p>
                            {item.payment_method === "cash" && (
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                COD CASH ₹{item.total_amount}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {[item.shop_name, item.village].filter(Boolean).join(" → ")}
                          </p>
                          {pb && (
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                              {pb.total_trip_km} km ({pb.first_mile_km}+{pb.last_mile_km}) • Base ₹
                              {pb.base_pay}
                              {pb.long_distance_pay > 0 ? ` + Dist ₹${pb.long_distance_pay}` : ""}
                              {pb.surge_pay > 0 ? ` + Surge ₹${pb.surge_pay}` : ""}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatDate(item.delivered_at || item.updated_at)}
                          </p>
                        </div>
                      </div>

                      <span className="px-3 py-1 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black shrink-0">
                        +₹{item.delivery_fee}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </MobileShell>
  );
}
