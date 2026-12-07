"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bike,
  Car,
  Compass,
  Gift,
  Landmark,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { KycDocUpload } from "./KycDocUpload";
import { PartnerPolicyModal } from "./PartnerPolicyModal";
import { SERVICE_DISTRICTS, findNearestDistrict } from "@/lib/geo";
import { getPartnerDeviceId } from "@/lib/deviceFingerprint";
import type { VehicleType } from "@/lib/types";

const VEHICLE_TYPES: { id: VehicleType; icon: typeof Bike }[] = [
  { id: "bike", icon: Bike },
  { id: "scooter", icon: Bike },
  { id: "pickup", icon: Car },
  { id: "tempo", icon: Truck },
];

const STATES: Array<"Maharashtra" | "Goa" | "Karnataka"> = [
  "Maharashtra",
  "Goa",
  "Karnataka",
];

export function OnboardingForm() {
  const { user, lang, t, authFetch, setPartner } = useApp();

  const initialName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    "";

  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("bike");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [selectedState, setSelectedState] = useState<"Maharashtra" | "Goa" | "Karnataka">(
    "Maharashtra"
  );
  const [district, setDistrict] = useState("Pune");
  const [village, setVillage] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  // KYC Uploads
  const [aadhaarFrontUrl, setAadhaarFrontUrl] = useState<string | null>(null);
  const [aadhaarBackUrl, setAadhaarBackUrl] = useState<string | null>(null);
  const [panUrl, setPanUrl] = useState<string | null>(null);
  const [dlUrl, setDlUrl] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);

  // Bank Details (Encrypted in DB, No UPI ID)
  const [bankAccountHolder, setBankAccountHolder] = useState(initialName);
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankName, setBankName] = useState("");
  const [referralCode, setReferralCode] = useState("");

  // Terms & Legal Proof Consent acceptance
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedDocConsent, setAcceptedDocConsent] = useState(false);
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stateDistricts = SERVICE_DISTRICTS.filter((d) => d.state === selectedState);

  const handleStateChange = (nextState: "Maharashtra" | "Goa" | "Karnataka") => {
    setSelectedState(nextState);
    const first = SERVICE_DISTRICTS.find((d) => d.state === nextState);
    if (first) setDistrict(first.district);
  };

  const handleDetectGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus(t.gpsFailed);
      return;
    }

    setGpsLoading(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        const nearest = findNearestDistrict(lat, lng);
        setSelectedState(nearest.state);
        setDistrict(nearest.district);
        setGpsStatus(`${t.gpsDetected} (${nearest.district})`);
        setGpsLoading(false);
      },
      () => {
        setGpsStatus(t.gpsFailed);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedPhone = phone.replace(/\D/g, "");
    if (
      !fullName.trim() ||
      cleanedPhone.length !== 10 ||
      !vehicleNumber.trim() ||
      !village.trim()
    ) {
      setError("Please fill all required details with a valid 10-digit mobile number.");
      return;
    }

    if (
      !aadhaarFrontUrl ||
      !aadhaarBackUrl ||
      !panUrl ||
      !dlUrl ||
      !selfieUrl
    ) {
      setError(
        "Please upload all mandatory KYC documents: Aadhaar (Front/Back), PAN Card, Driving License (DL) & Live Selfie."
      );
      return;
    }

    if (!acceptedTerms) {
      setError(t.termsRequiredError);
      return;
    }

    if (!acceptedDocConsent) {
      setError(
        "Please accept the Document Privacy & Legal Proof Warning before submitting your KYC documents."
      );
      return;
    }

    setDocErrors({});
    setSubmitting(true);
    try {
      const districtCentroid = SERVICE_DISTRICTS.find((d) => d.district === district);
      const res = await authFetch("/api/partner", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: cleanedPhone,
          vehicle_type: vehicleType,
          vehicle_number: vehicleNumber.trim().toUpperCase(),
          village: village.trim(),
          district,
          lat: coords?.lat ?? districtCentroid?.lat ?? null,
          lng: coords?.lng ?? districtCentroid?.lng ?? null,
          aadhaar_front_url: aadhaarFrontUrl,
          aadhaar_back_url: aadhaarBackUrl,
          pan_url: panUrl,
          dl_url: dlUrl,
          selfie_url: selfieUrl,
          device_fingerprint_id: getPartnerDeviceId(),
          bank_account_holder: bankAccountHolder.trim() || fullName.trim(),
          bank_account_number: bankAccountNumber.replace(/\s+/g, ""),
          bank_ifsc: bankIfsc.trim().toUpperCase(),
          bank_name: bankName.trim(),
          ...(referralCode.trim()
            ? { referral_code: referralCode.trim().toUpperCase() }
            : {}),
          accepted_terms: true,
          kyc_consent_accepted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.docErrors && typeof data.docErrors === "object") {
          setDocErrors(data.docErrors as Record<string, string>);
        }
        setError(data.error || "Failed to save onboarding details");
        return;
      }
      setPartner(data.partner);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-6">
      <div className="max-w-md mx-auto space-y-5">
        <div className="rounded-[24px] mk-gradient p-6 text-white shadow-lg flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mk-delivery-logo.png"
              alt="MK Delivery Partner"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FDD835] text-emerald-950 mb-1.5">
              {t.partnerTag}
            </span>
            <h1 className="text-xl font-extrabold leading-snug">{t.onboardingTitle}</h1>
            <p className="text-xs text-emerald-50/90 mt-1 leading-relaxed">
              {t.onboardingSubtitle}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[24px] bg-white dark:bg-[#102016] p-5 shadow-md border border-emerald-100 dark:border-emerald-900/60 space-y-5"
        >
          {error && (
            <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
              {error}
            </div>
          )}

          {/* Basic + Vehicle Info */}
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t.fullName} *
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t.phone} *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  placeholder={t.phoneHint}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                {t.vehicleType} *
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {VEHICLE_TYPES.map((vt) => {
                  const Icon = vt.icon;
                  const active = vehicleType === vt.id;
                  return (
                    <button
                      key={vt.id}
                      type="button"
                      onClick={() => setVehicleType(vt.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
                        active
                          ? "mk-gradient text-white border-transparent shadow-md"
                          : "bg-slate-50 dark:bg-[#0a160f] border-slate-200 dark:border-emerald-800 text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{t.vehicleOptions[vt.id]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {t.vehicleNumber} *
              </label>
              <input
                type="text"
                required
                placeholder="MH 12 AB 1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-emerald-900/50 space-y-3">
              <button
                type="button"
                onClick={handleDetectGps}
                disabled={gpsLoading}
                className="w-full py-2.5 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
              >
                {gpsLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Compass className="w-4 h-4" />
                )}
                <span>{t.detectGps}</span>
              </button>
              {gpsStatus && (
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 text-center">
                  {gpsStatus}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {t.stateLabel}
                  </label>
                  <select
                    value={selectedState}
                    onChange={(e) =>
                      handleStateChange(
                        e.target.value as "Maharashtra" | "Goa" | "Karnataka"
                      )
                    }
                    className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
                  >
                    {STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {t.districtLabel}
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
                  >
                    {stateDistricts.map((d) => (
                      <option key={d.district} value={d.district}>
                        {d.district}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {t.villageLabel} *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="Baramati / Nipani / Mapusa"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* KYC Uploads: Aadhaar, PAN, DL & Live Selfie */}
          <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.kycSectionTitle}</span>
            </h2>
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
              Go Online unlocks after Admin verifies mandatory KYC documents (Aadhaar, PAN, Driving License (DL) & Live Selfie).
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <KycDocUpload
                kind="aadhaar_front"
                label={t.aadhaarFront}
                value={aadhaarFrontUrl}
                error={docErrors.aadhaar_front_url}
                onChange={(u) => {
                  setAadhaarFrontUrl(u);
                  setDocErrors((p) => ({ ...p, aadhaar_front_url: "" }));
                }}
              />
              <KycDocUpload
                kind="aadhaar_back"
                label={t.aadhaarBack}
                value={aadhaarBackUrl}
                error={docErrors.aadhaar_back_url}
                onChange={(u) => {
                  setAadhaarBackUrl(u);
                  setDocErrors((p) => ({ ...p, aadhaar_back_url: "" }));
                }}
              />
              <KycDocUpload
                kind="pan_card"
                label="PAN Card"
                value={panUrl}
                error={docErrors.pan_url}
                onChange={(u) => {
                  setPanUrl(u);
                  setDocErrors((p) => ({ ...p, pan_url: "" }));
                }}
              />
              <KycDocUpload
                kind="driving_license"
                label="Driving License (DL)"
                value={dlUrl}
                error={docErrors.dl_url}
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
              error={docErrors.selfie_url}
              onChange={(u) => {
                setSelfieUrl(u);
                setDocErrors((p) => ({ ...p, selfie_url: "" }));
              }}
              preferSelfieCamera
            />
          </div>

          {/* Bank Details */}
          <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Landmark className="w-4 h-4" />
              <span>{t.bankSectionTitle}</span>
            </h2>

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
                  value={bankAccountNumber}
                  onChange={(e) =>
                    setBankAccountNumber(e.target.value.replace(/\D/g, ""))
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t.ifscCode}
                </label>
                <input
                  type="text"
                  maxLength={11}
                  placeholder="SBIN0001234"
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
                placeholder="SBI / Bank of Maharashtra"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-semibold"
              />
            </div>
          </div>

          {/* Optional Referral Code */}
          <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
              <Gift className="w-4 h-4" />
              <span>Referral Code (Optional • ₹25 Extra Bonus)</span>
            </label>
            <input
              type="text"
              placeholder="MK-XXXXXX / MKBUY-... (Optional)"
              value={referralCode}
              onChange={(e) =>
                setReferralCode(e.target.value.toUpperCase().replace(/\s+/g, ""))
              }
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] text-xs font-mono font-bold uppercase"
            />
          </div>

          {/* Terms, Privacy, Document Safety & Legal Proof Warning */}
          <div className="pt-3 border-t border-slate-100 dark:border-emerald-900/50 space-y-2.5">
            <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-3 text-xs space-y-2">
              <p className="font-extrabold text-rose-900 dark:text-rose-200">
                🛡️ दस्तऐवज सुरक्षा व कायदेशीर सूचना (Document Privacy & Legal Proof Warning):
              </p>
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                तुमचे KYC दस्तऐवज फक्त Admin कडून View-Only ओळख पडताळणीसाठीच वापरले जातील — त्यांचा कुठेही गैरवापर होणार नाही. परंतु कोणताही फ्रॉड, नियमभंग, कॅश घोटाळा किंवा हिंसाचार (violence / unlawful activity) झाल्यास हे दस्तऐवज कायदेशीर पुरावा म्हणून वापरले जातील.
              </p>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedDocConsent}
                  onChange={(e) => setAcceptedDocConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-700 rounded"
                />
                <span className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug">
                  मी सहमत आहे: सर्व दस्तऐवज खरे आहेत व वरील सुरक्षितता व कायदेशीर अटी मला मान्य आहेत.
                </span>
              </label>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-700 rounded"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                {t.acceptTermsLabel}
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3 pl-6 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <button
                type="button"
                onClick={() => setPolicyModalOpen(true)}
                className="underline text-emerald-800 dark:text-[#FDD835] font-extrabold"
              >
                Partner KYC & Anti-Fraud Policy (EN / मराठी)
              </button>
              <Link href="/legal" target="_blank" className="underline">
                {t.termsTitle}
              </Link>
              <Link href="/legal" target="_blank" className="underline">
                {t.rulesTitle}
              </Link>
            </div>
          </div>

          <PartnerPolicyModal
            open={policyModalOpen}
            initialLang={lang}
            requireAcceptButton
            onAccept={() => setAcceptedTerms(true)}
            onClose={() => setPolicyModalOpen(false)}
          />

          <button
            type="submit"
            disabled={submitting || !acceptedDocConsent || !acceptedTerms}
            className="w-full py-3.5 rounded-2xl mk-gradient text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-45"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? t.saving : t.saveProfile}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
