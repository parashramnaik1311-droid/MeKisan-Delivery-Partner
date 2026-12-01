"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  Bike,
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  Moon,
  Save,
  Sun,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { useApp } from "@/components/AppProvider";
import { SERVICE_DISTRICTS } from "@/lib/geo";
import { playOrderAlertSound, triggerBrowserNotification } from "@/lib/notifications";
import type { VehicleType } from "@/lib/types";

export default function ProfilePage() {
  const {
    t,
    user,
    partner,
    setPartner,
    authFetch,
    theme,
    toggleTheme,
    signOut,
    showToast,
    canInstallPwa,
    isStandalone,
    installPwa,
  } = useApp();

  const [fullName, setFullName] = useState(partner?.full_name || "");
  const [phone, setPhone] = useState(partner?.phone || "");
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    partner?.vehicle_type || "bike"
  );
  const [vehicleNumber, setVehicleNumber] = useState(partner?.vehicle_number || "");
  const [village, setVillage] = useState(partner?.village || "");
  const [district, setDistrict] = useState(partner?.district || "Pune");
  const [saving, setSaving] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>("default");

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const id = requestAnimationFrame(() => {
      setNotifPerm(Notification.permission);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch("/api/partner", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.replace(/\D/g, ""),
          vehicle_type: vehicleType,
          vehicle_number: vehicleNumber.trim().toUpperCase(),
          village: village.trim(),
          district,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({
          title: t.appName,
          body: data.error || "Update failed",
          type: "error",
        });
        return;
      }
      setPartner(data.partner);
      showToast({
        title: t.appName,
        body: t.profileUpdated,
        type: "info",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAllowNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      playOrderAlertSound();
      await triggerBrowserNotification({
        title: `🛵 ${t.appName}`,
        body: t.notificationsAllowed,
        tag: "mekisan-perm-ok",
      });
    }
  };

  const handleTestAlert = async () => {
    playOrderAlertSound();
    showToast({
      title: `🛵 ${t.appName}`,
      body: t.newOrderToast,
      type: "order",
    });
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        const perm = await Notification.requestPermission();
        setNotifPerm(perm);
      }
      if (Notification.permission === "granted") {
        await triggerBrowserNotification({
          title: `🛵 ${t.appName}`,
          body: `${t.newOrderToast} • #MK-TEST • ₹45`,
          tag: "mekisan-test-alert",
        });
      }
    }
  };

  return (
    <MobileShell>
      {/* Partner Header Card */}
      <section className="rounded-[24px] mk-gradient p-5 text-white shadow-lg flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 overflow-hidden">
          {partner?.profile_photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={partner.profile_photo}
              alt={partner.full_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <Bike className="w-7 h-7 text-[#FDD835]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="text-base font-extrabold truncate">
              {partner?.full_name}
            </h1>
            {partner?.verified && (
              <CheckCircle2 className="w-4 h-4 text-[#FDD835] shrink-0" />
            )}
          </div>
          <p className="text-xs text-emerald-100 truncate">{user?.email}</p>
          <p className="text-[11px] font-mono text-[#FDD835] font-bold mt-0.5">
            {partner?.vehicle_type.toUpperCase()} • {partner?.vehicle_number}
          </p>
        </div>
      </section>

      {/* Edit Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-3"
      >
        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
          {t.editDetails}
        </h2>

        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {t.fullName}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.phone}
              </label>
              <input
                type="tel"
                maxLength={10}
                required
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.vehicleType}
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
              >
                {(["bike", "scooter", "pickup", "tempo"] as VehicleType[]).map(
                  (vt) => (
                    <option key={vt} value={vt}>
                      {t.vehicleOptions[vt]}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.vehicleNumber}
              </label>
              <input
                type="text"
                required
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono uppercase font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.districtLabel}
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
              >
                {SERVICE_DISTRICTS.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district} ({d.state})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {t.villageLabel}
            </label>
            <input
              type="text"
              required
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4 text-[#FDD835]" />
          )}
          <span>{saving ? t.saving : t.updateProfile}</span>
        </button>
      </form>

      {/* Live Notifications Card */}
      <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t.notificationsTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.notificationsDesc}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {notifPerm !== "granted" ? (
            <button
              type="button"
              onClick={handleAllowNotifications}
              className="flex-1 py-2.5 px-3 rounded-2xl mk-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <BellRing className="w-4 h-4 text-[#FDD835]" />
              <span>
                {notifPerm === "denied"
                  ? t.notificationsBlocked
                  : t.allowNotifications}
              </span>
            </button>
          ) : (
            <div className="flex-1 py-2.5 px-3 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t.notificationsAllowed}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleTestAlert}
            className="py-2.5 px-4 rounded-2xl bg-[#FDD835] text-emerald-950 text-xs font-black shrink-0 shadow-sm"
          >
            {t.testAlert}
          </button>
        </div>
      </section>

      {/* PWA Install + Theme + Sign Out */}
      <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-3">
        {(canInstallPwa || isStandalone) && (
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-emerald-900/50">
            <div>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                {t.installApp}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isStandalone ? t.installedBadge : t.installDesc}
              </p>
            </div>
            {canInstallPwa && !isStandalone && (
              <button
                type="button"
                onClick={installPwa}
                className="px-3.5 py-2 rounded-xl mk-gradient text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#FDD835]" />
                <span>Install</span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-900 dark:text-white">
            {t.appearance}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#0a160f] border border-slate-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#FDD835]" />
                <span>{t.lightMode}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-emerald-700" />
                <span>{t.darkMode}</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="w-full py-3 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 text-xs font-extrabold flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.signOut}</span>
        </button>
      </section>
    </MobileShell>
  );
}
