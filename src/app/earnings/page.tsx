"use client";

import { useEffect, useState } from "react";
import {
  Award,
  CalendarDays,
  CheckCircle2,
  IndianRupee,
  Loader2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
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

export default function EarningsPage() {
  const { t, partner, authFetch } = useApp();
  const [summary, setSummary] = useState<EarningsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!partner) return;
    let active = true;
    (async () => {
      try {
        const res = await authFetch("/api/earnings", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as EarningsSummary;
          setSummary(data);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authFetch, partner]);

  return (
    <MobileShell>
      {loading && !summary ? (
        <div className="rounded-[24px] bg-white dark:bg-[#102016] p-10 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/60">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* Total Earnings Hero Card */}
          <section className="rounded-[24px] mk-gradient p-5 text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-100/90">
                  {t.totalEarnings}
                </p>
                <p className="text-3xl font-black mt-1 flex items-center">
                  <IndianRupee className="w-6 h-6 mr-0.5 text-[#FDD835]" />
                  {summary?.totalEarnings ?? 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-[#FDD835]" />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-100">
                <Award className="w-4 h-4 text-[#FDD835]" />
                {t.completedCount}
              </span>
              <span className="px-3 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 font-black">
                {summary?.totalDeliveries ?? 0}
              </span>
            </div>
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
                {summary.breakdown.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[20px] bg-white dark:bg-[#102016] p-3.5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {item.order_code || item.id.slice(0, 8)} •{" "}
                          {item.farmer_name || "Farmer"}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[item.shop_name, item.village].filter(Boolean).join(" → ")}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {formatDate(item.delivered_at || item.updated_at)}
                        </p>
                      </div>
                    </div>

                    <span className="px-3 py-1 rounded-xl bg-[#FDD835] text-emerald-950 text-xs font-black shrink-0">
                      +₹{item.delivery_fee}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </MobileShell>
  );
}
