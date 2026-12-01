"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellRing,
  Bike,
  ClipboardList,
  Database,
  IndianRupee,
  Loader2,
  Moon,
  Power,
  Radio,
  Sun,
  User,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { AuthScreen } from "./AuthScreen";
import { OnboardingForm } from "./OnboardingForm";
import type { Lang } from "@/lib/types";

export function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    lang,
    setLang,
    t,
    theme,
    toggleTheme,
    user,
    partner,
    authLoading,
    partnerLoading,
    migrationRequired,
    togglingDuty,
    toggleOnline,
    toast,
    dismissToast,
    refreshPartner,
  } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center mk-gradient text-white gap-3">
        <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center">
          <Bike className="w-7 h-7 animate-pulse text-[#FDD835]" />
        </div>
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (migrationRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5 bg-[var(--background)]">
        <div className="max-w-md w-full rounded-[24px] bg-white dark:bg-[#102016] p-6 shadow-xl border border-amber-300 dark:border-amber-700 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Database className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Apply Database Migration 005
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            The shared Supabase project needs the additive{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
              supabase/migrations/005_delivery_partners.sql
            </code>{" "}
            migration before delivery partners can register. Existing MeKisan OS tables remain untouched.
          </p>
          <button
            type="button"
            onClick={() => refreshPartner()}
            className="w-full py-3 rounded-2xl mk-gradient text-white text-sm font-bold"
          >
            Re-check Database Schema
          </button>
        </div>
      </div>
    );
  }

  if (partnerLoading && !partner) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--background)] gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
      </div>
    );
  }

  if (!partner) {
    return <OnboardingForm />;
  }

  const navItems = [
    { href: "/", label: t.navRadar, icon: Radio },
    { href: "/deliveries", label: t.navDeliveries, icon: ClipboardList },
    { href: "/earnings", label: t.navEarnings, icon: IndianRupee },
    { href: "/profile", label: t.navProfile, icon: User },
  ];

  return (
    <div className="min-h-screen bg-[var(--background)] flex justify-center">
      <div className="w-full max-w-md min-h-screen flex flex-col relative pb-24">
        {/* Top Brand Bar */}
        <header className="sticky top-0 z-30 mk-gradient text-white px-4 pt-3.5 pb-4 rounded-b-[24px] shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0 border border-white/20">
                <Bike className="w-5 h-5 text-[#FDD835]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm truncate">{t.appName}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 text-[9px] font-black uppercase tracking-wide shrink-0">
                    PRO
                  </span>
                </div>
                <p className="text-[11px] text-emerald-100/90 truncate">
                  {partner.full_name} • {partner.village}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Language pill */}
              <div className="flex items-center bg-black/20 rounded-full p-0.5">
                {(["mr", "hi", "en"] as Lang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase transition-colors ${
                      lang === code
                        ? "bg-[#FDD835] text-emerald-950"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              {/* Theme toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
              >
                {theme === "dark" ? (
                  <Sun className="w-4 h-4 text-[#FDD835]" />
                ) : (
                  <Moon className="w-4 h-4 text-white" />
                )}
              </button>
            </div>
          </div>

          {/* Prominent Duty Mode Toggle Strip */}
          <div className="mt-3 flex items-center justify-between bg-black/20 backdrop-blur-sm rounded-2xl px-3.5 py-2 border border-white/10">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  partner.is_online
                    ? "bg-[#FDD835] shadow-[0_0_10px_#FDD835]"
                    : "bg-slate-400"
                }`}
              />
              <span className="text-xs font-bold">
                {partner.is_online ? t.online : t.offline}
              </span>
              {!partner.is_online && (
                <span className="text-[10px] text-emerald-100/80 hidden xs:inline">
                  • {t.goOnlineHint}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={togglingDuty}
              onClick={toggleOnline}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm ${
                partner.is_online
                  ? "bg-[#FDD835] text-emerald-950 hover:bg-yellow-300"
                  : "bg-white text-emerald-950 hover:bg-emerald-50"
              }`}
            >
              {togglingDuty ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Power className="w-3.5 h-3.5" />
              )}
              <span>{partner.is_online ? t.online : t.offline}</span>
            </button>
          </div>
        </header>

        {/* Live In-App Notification Toast */}
        {toast && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
            <div
              className={`rounded-2xl p-3.5 shadow-2xl border flex items-start gap-3 ${
                toast.type === "error"
                  ? "bg-red-600 text-white border-red-400"
                  : "bg-emerald-950 text-white border-[#FDD835]/60"
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-[#FDD835] text-emerald-950 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-[#FDD835]">{toast.title}</p>
                <p className="text-xs text-white/95 mt-0.5 leading-snug">{toast.body}</p>
              </div>
              <button
                type="button"
                onClick={dismissToast}
                className="p-1 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Page Content */}
        <main className="flex-1 px-4 pt-4 space-y-4">{children}</main>

        {/* Floating BottomNav */}
        <nav className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[420px] rounded-[24px] bg-white/95 dark:bg-[#102016]/95 backdrop-blur-md border border-emerald-200/80 dark:border-emerald-800/70 shadow-2xl px-2 py-1.5">
          <div className="grid grid-cols-4 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-[18px] transition-all ${
                    isActive
                      ? "mk-gradient text-white shadow-md"
                      : "text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/40"
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? "text-[#FDD835]" : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  />
                  <span className="text-[10px] font-bold mt-1 leading-none">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
