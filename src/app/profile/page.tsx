"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Flame,
  Gift,
  HelpCircle,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Phone,
  Route,
  Save,
  Share2,
  ShieldCheck,
  Sun,
  UserCog,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { KycDocUpload } from "@/components/KycDocUpload";
import { PartnerPolicyModal } from "@/components/PartnerPolicyModal";
import { useApp } from "@/components/AppProvider";
import { COMPANY_SUPPORT_EMAIL, COMPANY_SUPPORT_PHONE } from "@/lib/company";
import { SERVICE_DISTRICTS } from "@/lib/geo";
import type { EarningsSummary, VehicleType } from "@/lib/types";

type ActiveProfilePanel =
  | null
  | "edit"
  | "incentives"
  | "notifications"
  | "refer"
  | "help";

export default function ProfilePage() {
  const {
    t,
    lang,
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
  } = useApp();

  const [activePanel, setActivePanel] = useState<ActiveProfilePanel>(null);
  const [earningsData, setEarningsData] = useState<EarningsSummary | null>(null);
  const [earningsLoading, setEarningsLoading] = useState(false);

  // Form states for Edit Partner & Vehicle Info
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
  const [panUrl, setPanUrl] = useState<string | null>(partner?.pan_url ?? null);
  const [dlUrl, setDlUrl] = useState<string | null>(partner?.dl_url ?? null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(
    partner?.selfie_url ?? null
  );
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [kycConsent, setKycConsent] = useState<boolean>(
    Boolean(partner?.kyc_consent_accepted)
  );
  const [docErrors, setDocErrors] = useState<Record<string, string>>(
    (partner?.kyc_doc_errors as Record<string, string> | undefined) || {}
  );

  // Encrypted Bank Details
  const [bankAccountHolder, setBankAccountHolder] = useState(
    partner?.bank_account_holder || partner?.full_name || ""
  );
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIfsc, setBankIfsc] = useState(partner?.bank_ifsc || "");
  const [bankName, setBankName] = useState(partner?.bank_name || "");
  const [saving, setSaving] = useState(false);

  const [referralData, setReferralData] = useState<{
    settings?: {
      referral_enabled: boolean;
      partner_referral_enabled: boolean;
      partner_referral_bonus_amount: number;
    };
    partner?: {
      ownCode: string;
      referredCount: number;
      totalBonusEarned: number;
      claim: {
        id: string;
        referral_code: string;
        status: string;
        reward_amount: number;
        configured_value: number;
        note: string | null;
      } | null;
    } | null;
  } | null>(null);
  const [refCodeInput, setRefCodeInput] = useState("");
  const [applyingRef, setApplyingRef] = useState(false);
  const [refStatusMsg, setRefStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadReferralState = useCallback(async () => {
    try {
      const res = await authFetch("/api/referrals", { cache: "no-store" });
      if (res.ok) {
        setReferralData(await res.json());
      }
    } catch {}
  }, [authFetch]);

  const loadEarningsStats = useCallback(async () => {
    if (!partner) return;
    setEarningsLoading(true);
    try {
      const res = await authFetch("/api/earnings", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as EarningsSummary;
        setEarningsData(data);
      }
    } finally {
      setEarningsLoading(false);
    }
  }, [authFetch, partner]);

  const validPanels: ReadonlyArray<Exclude<ActiveProfilePanel, null>> = [
    "edit",
    "incentives",
    "notifications",
    "refer",
    "help",
  ];

  const openPanel = (panel: Exclude<ActiveProfilePanel, null>) => {
    setActivePanel(panel);
    if (typeof window !== "undefined") {
      const current = new URLSearchParams(window.location.search).get("panel");
      if (current !== panel) {
        window.history.pushState({ profilePanel: panel }, "", `/profile?panel=${panel}`);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const closePanel = () => {
    if (
      typeof window !== "undefined" &&
      (window.history.state as { profilePanel?: string } | null)?.profilePanel
    ) {
      window.history.back();
      return;
    }
    setActivePanel(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/profile");
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncPanelFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const panelParam = sp.get("panel") as Exclude<ActiveProfilePanel, null> | null;
      if (panelParam && validPanels.includes(panelParam)) {
        setActivePanel(panelParam);
        if (panelParam === "edit" && sp.get("section") === "bank") {
          window.setTimeout(() => {
            document.getElementById("bank-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        }
      } else {
        setActivePanel(null);
      }
    };

    syncPanelFromUrl();
    window.addEventListener("popstate", syncPanelFromUrl);
    return () => window.removeEventListener("popstate", syncPanelFromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!partner) return;
    setFullName(partner.full_name || "");
    setPhone(partner.phone || "");
    setVehicleType(partner.vehicle_type || "bike");
    setVehicleNumber(partner.vehicle_number || "");
    setVillage(partner.village || "");
    setDistrict(partner.district || "Pune");
    setAadhaarFrontUrl(partner.aadhaar_front_url ?? null);
    setAadhaarBackUrl(partner.aadhaar_back_url ?? null);
    setPanUrl(partner.pan_url ?? null);
    setDlUrl(partner.dl_url ?? null);
    setSelfieUrl(partner.selfie_url ?? null);
    setKycConsent(Boolean(partner.kyc_consent_accepted));
    setDocErrors((partner.kyc_doc_errors as Record<string, string> | undefined) || {});
    setBankAccountHolder(partner.bank_account_holder || partner.full_name || "");
    setBankIfsc(partner.bank_ifsc || "");
    setBankName(partner.bank_name || "");
    void loadEarningsStats();
    void loadReferralState();
  }, [partner, loadEarningsStats, loadReferralState]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kycConsent && partner?.kyc_status !== "verified") {
      showToast({
        title: t.appName,
        body: "Please tick the KYC Document Safety & Legal Proof Warning box before submitting.",
        type: "error",
      });
      return;
    }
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
        pan_url: panUrl,
        dl_url: dlUrl,
        selfie_url: selfieUrl,
        kyc_consent_accepted: kycConsent || Boolean(partner?.kyc_consent_accepted),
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
        if (data?.docErrors && typeof data.docErrors === "object") {
          setDocErrors(data.docErrors as Record<string, string>);
        }
        showToast({
          title: t.appName,
          body: data.error || "Update failed",
          type: "error",
        });
        return;
      }
      setDocErrors({});
      setPartner(data.partner);
      closePanel();
      showToast({
        title: t.appName,
        body: t.profileUpdated,
        type: "info",
      });
    } finally {
      setSaving(false);
    }
  };

  const referralCode =
    referralData?.partner?.ownCode ||
    (partner?.id
      ? `MK-${partner.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`
      : "MK-PARTNER");

  const handleApplyReferralCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = refCodeInput.trim().toUpperCase();
    if (!clean || clean.length < 4) {
      setRefStatusMsg({
        type: "err",
        text: lang === "mr" ? "कृपया वैध रेफरल कोड टाका." : "Please enter a valid referral code.",
      });
      return;
    }
    setApplyingRef(true);
    setRefStatusMsg(null);
    try {
      const res = await authFetch("/api/referrals", {
        method: "POST",
        body: JSON.stringify({ referral_code: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRefStatusMsg({
          type: "err",
          text: data?.error || "Failed to apply referral code.",
        });
        return;
      }
      setRefCodeInput("");
      const bonusAmt = data?.settings?.partner_referral_bonus_amount ?? 25;
      setRefStatusMsg({
        type: "ok",
        text:
          lang === "mr"
            ? `कोड ${clean} लागू झाला ✓ — पुढील पूर्ण डिलिव्हरीवर ₹${bonusAmt} एक्स्ट्रा बोनस मिळेल!`
            : `Code ${clean} applied ✓ — Earn ₹${bonusAmt} extra bonus on your next completed delivery!`,
      });
      await loadReferralState();
      await loadEarningsStats();
    } catch {
      setRefStatusMsg({ type: "err", text: "Network error applying referral code." });
    } finally {
      setApplyingRef(false);
    }
  };

  const copyReferralCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
      showToast({ title: t.appName, body: t.copiedToast, type: "info" });
    } catch {}
  };

  const shareReferralOnWhatsApp = () => {
    const text =
      lang === "mr"
        ? `MeKisan Delivery Partner अ‍ॅप जॉईन करा आणि दररोज कमाई करा! माझा रेफरल कोड: ${referralCode}`
        : lang === "hi"
        ? `MeKisan Delivery Partner ऐप जॉइन करें और रोज़ कमाएं! मेरा रेफरल कोड: ${referralCode}`
        : `Join MeKisan Delivery Partner & earn daily with Base + Distance + Order Value payouts! Use my referral code: ${referralCode}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const inc = earningsData?.incentiveProgress;
  const rateCard = earningsData?.rateCard;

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

      {/* Sub-view Header Bar when any menu item is opened */}
      {activePanel !== null && (
        <button
          type="button"
          onClick={closePanel}
          className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#102016] border border-emerald-200 dark:border-emerald-800 px-3.5 py-2 text-xs font-extrabold text-emerald-800 dark:text-[#FDD835] shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToProfileBtn}</span>
        </button>
      )}

      {/* MAIN PROFILE MENU LIST (Clean Text + Arrow Rows) */}
      {activePanel === null && (
        <>
          <section className="rounded-[24px] bg-white dark:bg-[#102016] border border-emerald-100 dark:border-emerald-900/60 shadow-sm overflow-hidden divide-y divide-slate-100 dark:divide-emerald-900/50">
            {/* 1. Edit Partner & Vehicle Info */}
            <button
              type="button"
              onClick={() => openPanel("edit")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
                  <UserCog className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.editDetails}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 2. Daily Incentives, Order Slabs & Rate Card (Moved from Earnings) */}
            <button
              type="button"
              onClick={() => openPanel("incentives")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.incentivesAndRateCardRowTitle}
                </span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                {inc && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-extrabold">
                    {inc.weeklyOrders}/wk
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </span>
            </button>

            {/* 3. Live Order Notifications (Clean Row + Arrow -> ON/OFF) */}
            <button
              type="button"
              onClick={() => openPanel("notifications")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  {notificationsEnabled ? (
                    <Bell className="w-4 h-4" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.notificationsTitle}
                </span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    notificationsEnabled
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {notificationsEnabled ? "ON" : "OFF"}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </span>
            </button>

            {/* 4. Refer & Earn */}
            <button
              type="button"
              onClick={() => openPanel("refer")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.referAndEarnTitle}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 5. Help & Support */}
            <button
              type="button"
              onClick={() => openPanel("help")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.helpSupportTitle}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* 6. Terms & Conditions, Privacy Policy & Partner Rules */}
            <Link
              href="/legal"
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t.termsTitle}, {t.privacyTitle} & {t.rulesTitle}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </Link>

            <button
              type="button"
              onClick={() => setPolicyModalOpen(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-[#FDD835] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  Anti-Fraud, KYC & COD Policy (EN / मराठी)
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </section>

          <PartnerPolicyModal
            open={policyModalOpen}
            initialLang={lang}
            onClose={() => setPolicyModalOpen(false)}
          />

          {/* PWA + Theme + Sign Out */}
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
              className="w-full min-h-[48px] py-3 rounded-[12px] bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.signOut}</span>
            </button>
          </section>
        </>
      )}

      {/* SUB-VIEW 1: EDIT PARTNER, VEHICLE, KYC & BANK FORM */}
      {activePanel === "edit" && (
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
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    partner.kyc_status === "verified"
                      ? "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200"
                      : partner.kyc_status === "rejected"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {partner.kyc_status}
                </span>
              )}
            </div>

            {partner?.kyc_status === "rejected" && partner?.kyc_rejection_reason && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                ❌ KYC Rejected: {partner.kyc_rejection_reason}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <KycDocUpload
                kind="aadhaar_front"
                label={t.aadhaarFront}
                value={aadhaarFrontUrl}
                error={docErrors.aadhaar_front_url || partner?.kyc_doc_errors?.aadhaar_front_url}
                onChange={(u) => {
                  setAadhaarFrontUrl(u);
                  setDocErrors((p) => ({ ...p, aadhaar_front_url: "" }));
                }}
              />
              <KycDocUpload
                kind="aadhaar_back"
                label={t.aadhaarBack}
                value={aadhaarBackUrl}
                error={docErrors.aadhaar_back_url || partner?.kyc_doc_errors?.aadhaar_back_url}
                onChange={(u) => {
                  setAadhaarBackUrl(u);
                  setDocErrors((p) => ({ ...p, aadhaar_back_url: "" }));
                }}
              />
              <KycDocUpload
                kind="pan_card"
                label="PAN Card"
                value={panUrl}
                error={docErrors.pan_url || partner?.kyc_doc_errors?.pan_url}
                onChange={(u) => {
                  setPanUrl(u);
                  setDocErrors((p) => ({ ...p, pan_url: "" }));
                }}
              />
              <KycDocUpload
                kind="driving_license"
                label="Driving License (DL)"
                value={dlUrl}
                error={docErrors.dl_url || partner?.kyc_doc_errors?.dl_url}
                onChange={(u) => {
                  setDlUrl(u);
                  setDocErrors((p) => ({ ...p, dl_url: "" }));
                }}
              />
            </div>

            <KycDocUpload
              kind="selfie"
              label={t.selfiePhoto}
              value={selfieUrl}
              error={docErrors.selfie_url || partner?.kyc_doc_errors?.selfie_url}
              onChange={(u) => {
                setSelfieUrl(u);
                setDocErrors((p) => ({ ...p, selfie_url: "" }));
              }}
              preferSelfieCamera
            />

            <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-3 text-xs space-y-1.5">
              <p className="font-extrabold text-rose-900 dark:text-rose-200">
                🛡️ दस्तऐवज सुरक्षा व कायदेशीर सूचना (Document Safety & Proof Warning):
              </p>
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                हे दस्तऐवज केवळ View-Only आहेत व फक्त ओळख/KYC पडताळणीसाठीच वापरले जातील. कोणताही फ्रॉड, नियमभंग किंवा हिंसाचार झाल्यास ते कायदेशीर पुरावा म्हणून वापरले जातील.
              </p>
              <label className="flex items-start gap-2 cursor-pointer font-extrabold text-slate-900 dark:text-white">
                <input
                  type="checkbox"
                  checked={kycConsent}
                  onChange={(e) => setKycConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-700 rounded"
                />
                <span>मी सहमत आहे: सर्व दस्तऐवज खरे आहेत व वरील अटी मला मान्य आहेत.</span>
              </label>
            </div>
          </div>

          {/* Encrypted Bank Account Details */}
          <div id="bank-section" className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <Landmark className="w-4 h-4" />
                <span>{t.bankSectionTitle}</span>
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-extrabold">
                AES-256 🔒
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
            className="w-full min-h-[48px] py-3 rounded-[12px] mk-gradient text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4 text-[#FDD835]" />
            )}
            <span>{saving ? t.saving : t.updateProfile}</span>
          </button>
        </form>
      )}

      {/* SUB-VIEW 2: DAILY INCENTIVES, WEEKLY COMPLETED ORDERS & RATE CARD */}
      {activePanel === "incentives" && (
        <section className="rounded-[24px] bg-white dark:bg-[#102016] p-4 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-4">
          {earningsLoading && !earningsData ? (
            <div className="py-8 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-[#FDD835] flex items-center justify-center">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {t.incentivesProgressTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.todayBonusEarnedLabel}: ₹{inc?.todayBonusEarned ?? 0}
                    </p>
                  </div>
                </div>
                {inc?.nextDailyTargetOrders && (
                  <span className="px-2.5 py-1 rounded-full bg-[#FDD835] text-emerald-950 text-xs font-black shrink-0">
                    {inc.todayOrders}/{inc.nextDailyTargetOrders} (+₹{inc.nextDailyTargetBonus})
                  </span>
                )}
              </div>

              {/* Weekly Completed Orders & Payout Summary */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-emerald-50 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 p-3">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t.weeklyCompletedLabel}
                  </p>
                  <p className="text-xl font-black text-emerald-800 dark:text-[#FDD835] mt-1">
                    {inc?.weeklyOrders ?? earningsData?.weeklyDeliveries ?? 0} Orders
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 p-3">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t.weeklyEarnings}
                  </p>
                  <p className="text-xl font-black text-emerald-800 dark:text-white mt-1">
                    ₹{earningsData?.weeklyEarnings ?? 0}
                  </p>
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Daily Bonus: ₹{inc?.totalIncentiveBonuses ?? 0}
                  </p>
                </div>
              </div>

              {rateCard && (
                <>
                  {/* Daily Slabs */}
                  <div className="space-y-2">
                    <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                      {t.dailySlabsLabel}
                    </p>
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
                  </div>

                  {/* Weekly Slabs (hidden when weekly bonus is disabled) */}
                  {rateCard.weeklySlabs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        {t.weeklySlabsLabel}
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {rateCard.weeklySlabs.map((slab) => {
                          const hit = (inc?.weeklyOrders ?? 0) >= slab.orders;
                          return (
                            <div
                              key={slab.orders}
                              className={`rounded-xl p-2 text-center border ${
                                hit
                                  ? "bg-emerald-700 text-white border-emerald-700"
                                  : "bg-slate-50 dark:bg-[#0a160f] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-emerald-900"
                              }`}
                            >
                              <p className="text-[11px] font-bold">{slab.orders}/wk</p>
                              <p className="text-xs font-black mt-0.5">+₹{slab.bonus}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Payout Rate Card Formula */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-emerald-900/50 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Route className="w-4 h-4 text-emerald-600" />
                      <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {t.rateCardTitle}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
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
                          3. {t.orderValuePayLabel}
                        </span>
                        <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                          +₹{rateCard.orderValuePer500}/₹500 (max ₹{rateCard.orderValueCap})
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#0a160f] px-3 py-2">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          4. {t.surgePayLabel}
                        </span>
                        <span className="font-black text-emerald-700 dark:text-[#FDD835]">
                          +₹{rateCard.peakSurgePay} Fixed
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      )}

      {/* SUB-VIEW 3: NOTIFICATION ON / OFF CONTROL */}
      {activePanel === "notifications" && (
        <section className="rounded-[24px] bg-white dark:bg-[#102016] p-5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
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

          <button
            type="button"
            onClick={async () => {
              if (!notificationsEnabled && notifPermission === "default") {
                await enableNotifications();
              }
              await toggleNotificationsEnabled();
            }}
            className={`w-full min-h-[48px] py-3 px-4 rounded-[12px] text-sm font-extrabold flex items-center justify-between transition ${
              notificationsEnabled
                ? "mk-gradient text-white shadow-md"
                : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            }`}
          >
            <span className="flex items-center gap-2">
              {notificationsEnabled ? (
                <Bell className="w-4 h-4 text-[#FDD835]" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
              <span>
                {notificationsEnabled ? t.notificationsOn : t.notificationsOff}
              </span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-black">
              {notificationsEnabled ? "ON" : "OFF"}
            </span>
          </button>
        </section>
      )}

      {/* SUB-VIEW 4: REFER & EARN */}
      {activePanel === "refer" && (
        <section className="rounded-[24px] bg-white dark:bg-[#102016] p-5 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FDD835] text-emerald-950 flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t.referAndEarnTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.referAndEarnSubtitle}
                </p>
              </div>
            </div>
            {typeof referralData?.partner?.referredCount === "number" && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-[#FDD835] text-[11px] font-black shrink-0">
                {referralData.partner.referredCount} Referred
              </span>
            )}
          </div>

          {(() => {
            const masterOn = referralData?.settings?.referral_enabled ?? true;
            const partnerOn = referralData?.settings?.partner_referral_enabled ?? true;
            const bonusAmt = referralData?.settings?.partner_referral_bonus_amount ?? 25;
            if (!masterOn || !partnerOn) {
              return (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                  {lang === "mr"
                    ? "सध्या पार्टनर रेफरल बोनस Admin कडून बंद (Paused) आहे."
                    : "Partner referral bonus is currently paused by Admin."}
                </div>
              );
            }
            return (
              <div className="rounded-2xl bg-emerald-50 dark:bg-[#0a160f] border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-extrabold text-emerald-900 dark:text-[#FDD835]">
                {lang === "mr"
                  ? `🎁 पार्टनर ऑफर: रेफरल कोड जोडा आणि पुढील पूर्ण डिलिव्हरीवर ₹${bonusAmt} एक्स्ट्रा बोनस मिळवा!`
                  : `🎁 Partner Offer: Add a referral code & earn ₹${bonusAmt} Extra Bonus on your next completed delivery!`}
              </div>
            );
          })()}

          <div className="rounded-2xl bg-emerald-50 dark:bg-[#0a160f] border-2 border-dashed border-emerald-300 dark:border-emerald-700 p-4 text-center space-y-2">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              {t.referralCodeLabel}
            </p>
            <p className="text-2xl font-mono font-black tracking-widest text-emerald-800 dark:text-[#FDD835]">
              {referralCode}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={copyReferralCode}
              className="min-h-[48px] py-3 px-3 rounded-[12px] border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-[#0a160f] text-emerald-800 dark:text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-4 h-4" />
              <span>{t.copyCodeBtn}</span>
            </button>
            <button
              type="button"
              onClick={shareReferralOnWhatsApp}
              className="min-h-[48px] py-3 px-3 rounded-[12px] bg-[#25D366] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Share2 className="w-4 h-4" />
              <span>{t.shareReferralBtn}</span>
            </button>
          </div>

          {/* Add / Apply Referral Code */}
          <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2.5">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              {lang === "mr"
                ? "रेफरल कोड जोडा (Add Referral Code)"
                : lang === "hi"
                ? "रेफरल कोड जोड़ें (Add Referral Code)"
                : "Have a Referral Code? (Add & Claim Bonus)"}
            </p>

            {referralData?.partner?.claim ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-emerald-900 dark:text-[#FDD835]">
                    {referralData.partner.claim.referral_code}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      referralData.partner.claim.status === "rewarded"
                        ? "bg-emerald-600 text-white"
                        : referralData.partner.claim.status === "cancelled"
                        ? "bg-rose-600 text-white"
                        : "bg-[#FDD835] text-emerald-950"
                    }`}
                  >
                    {referralData.partner.claim.status === "rewarded"
                      ? `Credited ₹${referralData.partner.claim.reward_amount}`
                      : referralData.partner.claim.status === "cancelled"
                      ? "Cancelled"
                      : `Ready (+₹${referralData?.settings?.partner_referral_bonus_amount ?? 25} on Next Delivery)`}
                  </span>
                </div>
                {referralData.partner.claim.note && (
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                    {referralData.partner.claim.note}
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleApplyReferralCode} className="flex gap-2">
                <input
                  type="text"
                  value={refCodeInput}
                  onChange={(e) =>
                    setRefCodeInput(e.target.value.toUpperCase().replace(/\s+/g, ""))
                  }
                  placeholder="MK-XXXXXX / MKBUY-..."
                  className="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono font-extrabold uppercase"
                />
                <button
                  type="submit"
                  disabled={
                    applyingRef ||
                    !(referralData?.settings?.referral_enabled ?? true) ||
                    !(referralData?.settings?.partner_referral_enabled ?? true)
                  }
                  className="min-h-[44px] px-4 rounded-xl mk-gradient text-white text-xs font-extrabold shrink-0 disabled:opacity-50"
                >
                  {applyingRef ? "..." : lang === "mr" ? "लागू करा" : "Apply"}
                </button>
              </form>
            )}

            {refStatusMsg && (
              <p
                className={`rounded-xl px-3 py-2 text-xs font-bold ${
                  refStatusMsg.type === "ok"
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                }`}
              >
                {refStatusMsg.text}
              </p>
            )}
          </div>
        </section>
      )}

      {/* SUB-VIEW 5: HELP & SUPPORT */}
      {activePanel === "help" && (
        <section className="rounded-[24px] bg-white dark:bg-[#102016] p-5 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-[#FDD835] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t.helpSupportTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.helpSupportSubtitle}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {COMPANY_SUPPORT_PHONE && (
              <a
                href={`tel:${COMPANY_SUPPORT_PHONE}`}
                className="w-full min-h-[48px] py-3 px-4 rounded-[12px] mk-gradient text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
              >
                <Phone className="w-4 h-4 text-[#FDD835]" />
                <span>Call Helpline ({COMPANY_SUPPORT_PHONE})</span>
              </a>
            )}

            <a
              href={`mailto:${COMPANY_SUPPORT_EMAIL}?subject=${encodeURIComponent(
                `MeKisan Partner Support - ${partner?.full_name || ""} (${partner?.id?.slice(0, 8) || ""})`
              )}`}
              className="w-full min-h-[48px] py-3 px-4 rounded-[12px] border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-[#0a160f] text-emerald-900 dark:text-emerald-200 text-xs font-extrabold flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              <span>
                {t.contactEmailLabel}: {COMPANY_SUPPORT_EMAIL}
              </span>
            </a>

            {COMPANY_SUPPORT_PHONE && (
              <a
                href={`https://wa.me/91${COMPANY_SUPPORT_PHONE.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(
                  `Namaste MeKisan Support, Partner: ${partner?.full_name || ""} (${partner?.vehicle_number || ""}) needs help.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] py-3 px-4 rounded-[12px] bg-[#25D366] text-white text-xs font-extrabold flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.whatsappSupportBtn}</span>
              </a>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#0a160f] border border-slate-200/70 dark:border-emerald-900/50 p-3.5 space-y-2 text-xs">
            <p className="font-extrabold text-slate-900 dark:text-white">{t.faqTitle}</p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              • <strong>COD Cash Limit:</strong> UPI किंवा BillDesk द्वारे रोख रक्कम सेटल केल्यास ऑर्डर्स त्वरित सुरू होतात.
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              • <strong>Weekly Payout:</strong> दर आठवड्याच्या पूर्ण ऑर्डर्स, अंतर, ऑर्डर मूल्य व स्लॅब बोनस मधून शिल्लक COD कॅश वजा होऊन निव्वळ रक्कम बँक खात्यात येते.
            </p>
          </div>
        </section>
      )}
    </MobileShell>
  );
}
