"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellOff,
  BellRing,
  Camera,
  Check,
  CheckCheck,
  ClipboardList,
  Database,
  Download,
  FlaskConical,
  IndianRupee,
  Loader2,
  MapPin,
  Moon,
  Power,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sun,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { AuthScreen } from "./AuthScreen";
import { OnboardingForm } from "./OnboardingForm";
import { KycDocUpload } from "./KycDocUpload";
import LaunchSplash from "./LaunchSplash";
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
    liveSelfieModalOpen,
    setLiveSelfieModalOpen,
    submitLiveSelfieGoOnline,
    toast,
    dismissToast,
    refreshPartner,
    notificationsEnabled,
    notifPermission,
    alertLogs,
    unreadCount,
    enableNotifications,
    toggleNotificationsEnabled,
    markAlertRead,
    markAlertsRead,
    appConfigStatus,
    refreshAppConfig,
    needsDailyGps,
    updatingGps,
    updateDailyGps,
  } = useApp();

  const [bellOpen, setBellOpen] = useState(false);
  const [liveSelfieDraft, setLiveSelfieDraft] = useState<string | null>(null);
  const [dismissedUpdateVer, setDismissedUpdateVer] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return sessionStorage.getItem("mk_partner_dismissed_update_ver");
    } catch {
      return null;
    }
  });
  const [reloadingUpdate, setReloadingUpdate] = useState(false);

  const handleApplyPartnerUpdate = async () => {
    if (appConfigStatus?.storeUrl) {
      window.open(appConfigStatus.storeUrl, "_blank", "noopener,noreferrer");
      return;
    }
    setReloadingUpdate(true);
    try {
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {}
    window.location.reload();
  };

  if (appConfigStatus?.maintenanceMode) {
    return (
      <div className="min-h-screen flex items-center justify-center mk-gradient p-5 text-white">
        <div className="w-full max-w-md rounded-[28px] border border-white/15 bg-white/10 p-6 text-center backdrop-blur-md shadow-2xl space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FDD835] text-emerald-950 shadow-lg">
            <Wrench className="h-8 w-8" />
          </div>
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FDD835]">
            PARTNER APP • MAINTENANCE MODE
          </span>
          <h2 className="text-xl font-black">System Maintenance in Progress</h2>
          <p className="text-sm font-medium leading-relaxed text-emerald-50">
            {appConfigStatus.maintenanceMessage ||
              "MeKisan Delivery Partner app is undergoing scheduled maintenance. Please check back shortly."}
          </p>
          {appConfigStatus.maintenanceEndsAt && (
            <p className="rounded-xl bg-black/25 px-3 py-2 text-xs font-bold text-[#FDD835]">
              Expected Online:{" "}
              {new Date(appConfigStatus.maintenanceEndsAt).toLocaleString("en-IN")}
            </p>
          )}
          <button
            type="button"
            onClick={() => void refreshAppConfig()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FDD835] px-5 py-3 text-sm font-black text-emerald-950 shadow-md"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Check Status Again</span>
          </button>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center mk-gradient text-white gap-4">
        <LaunchSplash />
        <div className="w-24 h-24 rounded-[24px] bg-white p-2.5 flex items-center justify-center shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/mk-delivery-logo.png"
            alt="MK Delivery Partner"
            className="w-full h-full object-contain"
          />
        </div>
        <Loader2 className="w-6 h-6 animate-spin text-[#FDD835]" />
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
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white border border-emerald-200 p-1.5 flex items-center justify-center shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mk-delivery-logo.png"
                alt="MK Delivery Partner"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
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

  const isNotifActive = notificationsEnabled && notifPermission !== "denied";
  const isKycVerified =
    String(partner.kyc_status || "").toLowerCase() === "verified" &&
    partner.verified !== false;
  const needsEvery5Selfie = (partner.deliveries_since_selfie ?? 0) >= 5;

  return (
    <div className="min-h-screen bg-[var(--background)] flex justify-center">
      <LaunchSplash />
      <div className="w-full max-w-md min-h-screen flex flex-col relative pb-24">
        {/* Top Brand Bar */}
        <header className="sticky top-0 z-30 mk-gradient text-white px-4 pt-3.5 pb-4 rounded-b-[24px] shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white p-1 flex items-center justify-center shrink-0 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/mk-delivery-logo.png"
                  alt="MK Delivery Partner"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm truncate">{t.appName}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 text-[9px] font-black uppercase tracking-wide shrink-0">
                    PARTNER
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

              {/* Bell Notification Button */}
              <button
                type="button"
                onClick={() => {
                  setBellOpen((prev) => !prev);
                }}
                aria-label={t.notificationsTitle}
                className="relative w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
              >
                {isNotifActive ? (
                  <Bell className="w-4 h-4 text-[#FDD835]" />
                ) : (
                  <BellOff className="w-4 h-4 text-white/75" />
                )}
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center shadow">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : (
                  <span
                    className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                      notifPermission === "granted" && notificationsEnabled
                        ? "bg-emerald-400"
                        : "bg-[#FDD835]"
                    }`}
                  />
                )}
              </button>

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
          {/* Daily Mandatory GPS Check Banner */}
          {needsDailyGps && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl bg-[#FDD835] px-3 py-2 text-emerald-950 shadow">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 shrink-0" />
                <p className="text-[11px] font-extrabold leading-tight">
                  आजचे लाइव्ह GPS लोकेशन अपडेट करा (100m–1km ऑर्डरसाठी आवश्यक)
                </p>
              </div>
              <button
                type="button"
                disabled={updatingGps}
                onClick={() => void updateDailyGps()}
                className="shrink-0 rounded-full bg-emerald-950 px-3 py-1 text-[10.5px] font-black text-white disabled:opacity-60"
              >
                {updatingGps ? "..." : "Update GPS"}
              </button>
            </div>
          )}
        </header>

        {/* Bell Notification Drawer */}
        {bellOpen && (
          <div className="mx-4 mt-3 rounded-[24px] bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 shadow-2xl p-4 space-y-3 z-30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-emerald-700 dark:text-[#FDD835]" />
                <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {t.notificationsTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBellOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-emerald-900/50"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {/* Notification Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleNotificationsEnabled}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
                  notificationsEnabled
                    ? "mk-gradient text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                {notificationsEnabled ? (
                  <Bell className="w-3.5 h-3.5 text-[#FDD835]" />
                ) : (
                  <BellOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {notificationsEnabled ? t.notificationsOn : t.notificationsOff}
                </span>
              </button>
            </div>

            {pathname === "/" && (
              <button
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  window.dispatchEvent(new CustomEvent("mekisan:preview-order-alert"));
                }}
                className="w-full py-2 px-3 rounded-xl bg-emerald-900 text-[#FDD835] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{t.previewOrderAlert}</span>
              </button>
            )}

            {notifPermission === "default" && (
              <button
                type="button"
                onClick={enableNotifications}
                className="w-full py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{t.allowNotifications}</span>
              </button>
            )}

            {/* Recent Alerts List */}
            <div className="pt-2 border-t border-slate-100 dark:border-emerald-900/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t.recentAlerts}
                </span>
                {alertLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={markAlertsRead}
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1"
                  >
                    <CheckCheck className="w-3 h-3" />
                    <span>{t.markAllRead}</span>
                  </button>
                )}
              </div>

              {alertLogs.length === 0 ? (
                <p className="text-[11px] text-slate-400 text-center py-2">
                  {t.noAlertsYet}
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {alertLogs.slice(0, 12).map((item) => {
                    const cardContent = (
                      <div
                        className={`rounded-xl px-3 py-2 border transition ${
                          item.read
                            ? "bg-slate-50/70 dark:bg-[#09120c] border-slate-100 dark:border-emerald-900/30 opacity-75"
                            : "bg-emerald-50/70 dark:bg-[#0d1f14] border-emerald-200 dark:border-emerald-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.badge && (
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                  item.badge === "URGENT" || item.badge === "KYC_REJECTED"
                                    ? "bg-rose-600 text-white"
                                    : item.badge === "PROMO" || item.badge === "INCENTIVE"
                                    ? "bg-[#FDD835] text-emerald-950"
                                    : "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200"
                                }`}
                              >
                                {item.badge.replace(/_/g, " ")}
                              </span>
                            )}
                            <p className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                              {item.title}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-slate-400">
                              {new Date(item.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            {!item.read ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  markAlertRead(item.id);
                                }}
                                className="rounded-md border border-emerald-300 bg-white px-1.5 py-0.5 text-[9px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-[#FDD835]"
                              >
                                <Check className="inline w-2.5 h-2.5 mr-0.5" />
                                Read
                              </button>
                            ) : (
                              <span className="text-[9px] font-bold text-slate-400">Read ✓</span>
                            )}
                          </div>
                        </div>
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                          {item.body}
                        </p>
                      </div>
                    );
                    return item.actionRoute ? (
                      <Link
                        key={item.id}
                        href={item.actionRoute}
                        onClick={() => {
                          markAlertRead(item.id);
                          setBellOpen(false);
                        }}
                        className="block hover:brightness-95"
                      >
                        {cardContent}
                      </Link>
                    ) : (
                      <div key={item.id}>{cardContent}</div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quick Browser Notification Enable Strip if permission not granted yet */}
        {notificationsEnabled && notifPermission === "default" && !bellOpen && (
          <div className="mx-4 mt-3">
            <button
              type="button"
              onClick={enableNotifications}
              className="w-full rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left shadow-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="w-4 h-4 text-amber-700 dark:text-[#FDD835] shrink-0" />
                <span className="text-xs font-bold text-amber-950 dark:text-amber-100 truncate">
                  {t.tapToEnableNotifs}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#FDD835] text-emerald-950 text-[10px] font-black shrink-0">
                ON
              </span>
            </button>
          </div>
        )}

        {/* Mandatory KYC Pending Verification Gate Banner */}
        {!isKycVerified && (
          <div className="mx-4 mt-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-sm">
            <div className="flex items-start gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-black text-rose-900 dark:text-rose-200">
                  KYC Verification Pending ({String(partner.kyc_status || "submitted").toUpperCase()})
                </p>
                <p className="text-[10.5px] font-medium text-rose-800/90 dark:text-rose-300 leading-snug">
                  You cannot go Online until Aadhaar, PAN, Driving License (DL) & Selfie are VERIFIED by Admin.
                </p>
              </div>
            </div>
            <Link
              href="/profile?panel=edit"
              className="shrink-0 rounded-full bg-rose-600 px-3 py-1.5 text-[10px] font-black text-white"
            >
              Docs →
            </Link>
          </div>
        )}

        {/* Anti-Proxy Live Selfie Gate Banner after 5 deliveries */}
        {isKycVerified && needsEvery5Selfie && (
          <div className="mx-4 mt-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Camera className="w-4 h-4 text-amber-700 dark:text-[#FDD835] shrink-0" />
              <p className="text-[11px] font-extrabold text-amber-950 dark:text-amber-100 leading-tight">
                5 Deliveries Complete — Quick Live Selfie check required to receive new orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveSelfieDraft(null);
                setLiveSelfieModalOpen(true);
              }}
              className="shrink-0 rounded-full bg-[#FDD835] px-3 py-1.5 text-[10.5px] font-black text-emerald-950"
            >
              Verify Selfie
            </button>
          </div>
        )}

        {/* Anti-Proxy Live Selfie Modal */}
        {liveSelfieModalOpen && (
          <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 backdrop-blur-[2px] sm:items-center sm:p-4">
            <div className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#102016] p-5 border border-emerald-200 dark:border-emerald-800 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-5 h-5 text-emerald-700 dark:text-[#FDD835]" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Live Selfie Check (Anti-Proxy Guard)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveSelfieModalOpen(false)}
                  className="p-1.5 rounded-full bg-slate-100 dark:bg-[#0a160f]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Take a fresh live selfie on your primary registered device before going Online or continuing after 5 deliveries.
              </p>
              <KycDocUpload
                kind="live_selfie"
                label="Capture Live Selfie"
                value={liveSelfieDraft}
                onChange={setLiveSelfieDraft}
                preferSelfieCamera
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLiveSelfieModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-emerald-800 text-xs font-extrabold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!liveSelfieDraft || togglingDuty}
                  onClick={() => {
                    if (liveSelfieDraft) void submitLiveSelfieGoOnline(liveSelfieDraft);
                  }}
                  className="flex-1 py-2.5 rounded-xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {togglingDuty && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Verify & Go Online ✓</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live In-App Zomato Push Notification Banner */}
        {toast && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
            <div
              className={`rounded-2xl p-3.5 shadow-2xl border-2 flex items-start gap-3 ${
                toast.type === "error"
                  ? "bg-red-600 text-white border-red-300"
                  : "bg-emerald-950 text-white border-[#FDD835]"
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-[#FDD835] text-emerald-950 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                {toast.badge && (
                  <span className="inline-block mb-0.5 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#FDD835]">
                    {toast.badge.replace(/_/g, " ")}
                  </span>
                )}
                <p className="text-xs font-extrabold text-[#FDD835]">{toast.title}</p>
                <p className="text-xs text-white/95 mt-0.5 leading-snug">{toast.body}</p>
                {toast.actionRoute && (
                  <Link
                    href={toast.actionRoute}
                    onClick={dismissToast}
                    className="mt-2 inline-flex items-center rounded-lg bg-[#FDD835] px-2.5 py-1 text-[10.5px] font-black text-emerald-950"
                  >
                    {toast.ctaLabel || "Open"} →
                  </Link>
                )}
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

        {/* Partner App Staged Testing Rollout / Mandatory Force Update Overlay */}
        {appConfigStatus?.updateAvailable &&
          (appConfigStatus.isForceUpdate ||
            dismissedUpdateVer !== appConfigStatus.latestVersion) && (
            <div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 p-4 backdrop-blur-[2px] sm:items-center">
              <div className="w-full max-w-md rounded-[28px] border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#102016] p-5 shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        appConfigStatus.isForceUpdate
                          ? "bg-rose-600 text-white"
                          : "mk-gradient text-[#FDD835]"
                      }`}
                    >
                      {appConfigStatus.rolloutMode === "testing" ? (
                        <FlaskConical className="w-6 h-6" />
                      ) : (
                        <Download className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                            appConfigStatus.isForceUpdate
                              ? "bg-rose-600 text-white"
                              : "bg-indigo-600 text-white"
                          }`}
                        >
                          {appConfigStatus.isForceUpdate
                            ? "Mandatory Update"
                            : appConfigStatus.rolloutMode === "testing"
                            ? "Beta / Test Rollout"
                            : "Update Available"}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-500">
                          v{appConfigStatus.currentVersion || "1.0.0"} → v{appConfigStatus.latestVersion}
                        </span>
                      </div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                        {appConfigStatus.updateTitle || "New Delivery Partner App Update"}
                      </h3>
                    </div>
                  </div>
                  {!appConfigStatus.isForceUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedUpdateVer(appConfigStatus.latestVersion);
                        try {
                          sessionStorage.setItem(
                            "mk_partner_dismissed_update_ver",
                            appConfigStatus.latestVersion
                          );
                        } catch {}
                      }}
                      className="p-1.5 rounded-full bg-slate-100 dark:bg-[#0a160f] text-slate-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] p-3.5 text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                  {appConfigStatus.updateNotes ||
                    "Performance improvements, bug fixes, and latest features."}
                </p>

                <div className="flex gap-2.5">
                  {!appConfigStatus.isForceUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedUpdateVer(appConfigStatus.latestVersion);
                        try {
                          sessionStorage.setItem(
                            "mk_partner_dismissed_update_ver",
                            appConfigStatus.latestVersion
                          );
                        } catch {}
                      }}
                      className="flex-1 rounded-2xl border border-slate-200 dark:border-emerald-800 py-3 text-xs font-extrabold text-slate-600 dark:text-slate-300"
                    >
                      Later
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={reloadingUpdate}
                    onClick={() => void handleApplyPartnerUpdate()}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-2xl py-3 text-xs font-black text-white shadow-md ${
                      appConfigStatus.isForceUpdate ? "bg-rose-600 hover:bg-rose-700" : "mk-gradient"
                    }`}
                  >
                    <Download className="w-4 h-4" />
                    <span>{reloadingUpdate ? "Updating..." : "Update Now"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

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
