"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Loader2,
  LogOut,
  Moon,
  Save,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { KycDocUpload } from "@/components/KycDocUpload";
import { useApp } from "@/components/AppProvider";
import { SERVICE_DISTRICTS } from "@/lib/geo";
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
    notificationsEnabled,
    notifPermission,
    enableNotifications,
    toggleNotificationsEnabled,
    sendTestNotification,
  } = useApp();

  const [fullName, setFullName] = useState(partner?.full_name || "");
  const [phone, setPhone] = useState(partner?.phone || "");
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    partner?.vehicle_type || "bike"
  );
  const [vehicleNumber, setVehicleNumber] = useState(partner?.vehicle_number || "");
  const [village, setVillage] = useState(partner?.village || "");
  const [district, setDistrict] = useState(partner?.district || "Pune");

  // KYC
  const [aadhaarFrontUrl, setAadhaarFrontUrl] = useState<string | null>(
    partner?.aadhaar_front_url ?? null
  );
  const [aadhaarBackUrl, setAadhaarBackUrl] = useState<string | null>(
    partner?.aadhaar_back_url ?? null
  );
  const [selfieUrl, setSelfieUrl] = useState<string | null>(
    partner?.selfie_url ?? null
  );

  // Encrypted Bank Details (No UPI ID — Company handles payouts & settlement)
  const [bankAccountHolder, setBankAccountHolder] = useState(
    partner?.bank_account_holder || partner?.full_name || ""
  );
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIfsc, setBankIfsc] = useState(partner?.bank_ifsc || "");
  const [bankName, setBankName] = useState(partner?.bank_name || "");

  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        full_name: fullName.trim(),
        phone: phone.replace(/\D/g, ""),
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber.trim().toUpperCase(),
        village: village.trim(),
        district,
        aadhaar_front_url: aadhaarFrontUrl,
        aadhaar_back_url: aadhaarBackUrl,
        selfie_url: selfieUrl,
        bank_account_holder: bankAccountHolder.trim(),
        bank_ifsc: bankIfsc.trim().toUpperCase(),
        bank_name: bankName.trim(),
      };
      const cleanNewAcc = bankAccountNumber.replace(/\D/g, "");
      if (cleanNewAcc) {
        payload.bank_account_number = cleanNewAcc;
      }
      const res = await authFetch("/api/partner", {
        method: "PATCH",
        body: JSON.stringify(payload),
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

  return (
    <MobileShell>
      {/* Partner Header Card */}
      <section className="rounded-[24px] mk-gradient p-5 text-white shadow-lg flex items-center gap-3.5">
        <div className="w-14 h-14 rounded-2xl bg-white p-1 border border-white/20 flex items-center justify-center shrink-0 overflow-hidden shadow-md">
          {partner?.selfie_url || partner?.profile_photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={partner.selfie_url || partner.profile_photo || ""}
              alt={partner.full_name}
              className="w-full h-full object-cover rounded-xl"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/images/mk-delivery-logo.png"
              alt="MK Delivery Partner"
              className="w-full h-full object-contain"
            />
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

      {/* Edit Details + KYC + Bank Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-4"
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

        {/* KYC Section */}
        <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.kycSectionTitle}</span>
            </h3>
            {partner?.kyc_status && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold uppercase">
                {partner.kyc_status}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <KycDocUpload
              kind="aadhaar_front"
              label={t.aadhaarFront}
              value={aadhaarFrontUrl}
              onChange={setAadhaarFrontUrl}
            />
            <KycDocUpload
              kind="aadhaar_back"
              label={t.aadhaarBack}
              value={aadhaarBackUrl}
              onChange={setAadhaarBackUrl}
            />
          </div>

          <KycDocUpload
            kind="selfie"
            label={t.selfiePhoto}
            value={selfieUrl}
            onChange={setSelfieUrl}
            preferSelfieCamera
          />
        </div>

        {/* Encrypted Bank Account Details (No UPI ID) */}
        <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Landmark className="w-4 h-4" />
              <span>{t.bankSectionTitle}</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[9.5px] font-extrabold">
              AES-256 Encrypted 🔒
            </span>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {t.accountHolder}
            </label>
            <input
              type="text"
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.accountNumber}
              </label>
              <input
                type="text"
                inputMode="numeric"
                placeholder={partner?.bank_account_number || "Enter Account No."}
                value={bankAccountNumber}
                onChange={(e) =>
                  setBankAccountNumber(e.target.value.replace(/\D/g, ""))
                }
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono"
              />
              {partner?.bank_account_number && !bankAccountNumber && (
                <p className="mt-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Saved: {partner.bank_account_number}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                {t.ifscCode}
              </label>
              <input
                type="text"
                maxLength={11}
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              {t.bankName}
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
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

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={toggleNotificationsEnabled}
            className={`py-2.5 px-3.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
              notificationsEnabled
                ? "mk-gradient text-white shadow-sm"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            {notificationsEnabled ? (
              <Bell className="w-4 h-4 text-[#FDD835]" />
            ) : (
              <BellOff className="w-4 h-4" />
            )}
            <span>{notificationsEnabled ? t.notificationsOn : t.notificationsOff}</span>
          </button>

          {notifPermission !== "granted" ? (
            <button
              type="button"
              onClick={enableNotifications}
              className="flex-1 py-2.5 px-3 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 border border-emerald-200 dark:border-emerald-800"
            >
              <BellRing className="w-4 h-4" />
              <span>
                {notifPermission === "denied"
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
            onClick={sendTestNotification}
            className="py-2.5 px-4 rounded-2xl bg-[#FDD835] text-emerald-950 text-xs font-black shrink-0 shadow-sm"
          >
            {t.testAlert}
          </button>
        </div>
      </section>

      {/* Legal + PWA + Theme + Sign Out */}
      <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-3">
        <Link
          href="/legal"
          className="flex items-center justify-between py-2 px-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-xs font-extrabold text-emerald-900 dark:text-emerald-100"
        >
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-700 dark:text-[#FDD835]" />
            <span>
              {t.termsTitle}, {t.privacyTitle} & {t.rulesTitle}
            </span>
          </span>
          <span>→</span>
        </Link>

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
