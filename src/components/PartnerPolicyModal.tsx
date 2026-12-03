"use client";

import React, { useState } from "react";
import { ShieldCheck, X, CheckCircle2, FileText, Globe } from "lucide-react";

const PARTNER_CLAUSES = {
  en: [
    {
      title: "1. Mandatory KYC Approval Gate",
      body: "Partners cannot go Online until mandatory documents—Aadhaar (Front & Back), PAN Card, Driving License, Vehicle RC, and Live Selfie—are uploaded and approved as VERIFIED by Admin. Vehicle Insurance is optional.",
    },
    {
      title: "2. Anti-Proxy Device Lock & Selfie Check",
      body: "Your active partner session is locked to your primary registered device ID to stop account sharing/proxy riders. Random live selfie checks are triggered before going Online and after every 5 completed deliveries.",
    },
    {
      title: "3. COD Cash Float Limit (₹2,500 Max)",
      body: "Cash collected on COD orders is tracked against your pending COD wallet. If pending COD cash reaches or exceeds ₹2,500, new COD assignments pause automatically until you settle via UPI or BillDesk.",
    },
    {
      title: "4. Photo + OTP Order Integrity & Cancellation Penalties",
      body: "Mandatory parcel photo proof and 4-digit OTP verification are required at both Pickup (Seller) and Drop-off (Buyer). Cancelling accepted orders without a valid verified reason triggers automated penalty warnings.",
    },
    {
      title: "5. Anti-Collusion & GPS Fraud Policy",
      body: "You may not accept orders where you are the Buyer or Seller, or share a phone, email, bank account, UPI ID, or device fingerprint. Repeated pickups and drops within 50m GPS are flagged and payouts held for admin review.",
    },
  ],
  mr: [
    {
      title: "१. अनिवार्य KYC पडताळणी (VERIFIED नंतरच Online)",
      body: "आधार कार्ड (पुढे व मागे), पॅन कार्ड (PAN), ड्रायव्हिंग लायसन्स (DL), वाहन RC आणि लाइव्ह सेल्फी अपलोड करून अ‍ॅडमिनकडून VERIFIED मंजुरी मिळेपर्यंत तुम्ही Online ड्युटी सुरू करू शकणार नाही. वाहन इन्शुरन्स ऐच्छिक (Optional) आहे.",
    },
    {
      title: "२. डिव्हाइस लॉक आणि दर ५ डिलिव्हरीनंतर लाइव्ह सेल्फी",
      body: "खाते शेअरिंग (Proxy Riding) रोखण्यासाठी तुमचे खाते एकाच प्राथमिक डिव्हाइस ID वर लॉक केले जाते. Online जाण्यापूर्वी आणि दर ५ पूर्ण डिलिव्हरीनंतर लाइव्ह सेल्फी तपासणी बंधनकारक आहे.",
    },
    {
      title: "३. COD कॅश मर्यादा (₹२,५०० कमाल लिमिट)",
      body: "COD ऑर्डर्समधून गोळा केलेली रोख रक्कम तुमच्या खात्यात मोजली जाते. प्रलंबित रक्कम ₹२,५०० किंवा त्यापेक्षा जास्त झाल्यास नवीन COD ऑर्डर्स आपोआप थांबतात; UPI / BillDesk ने रक्कम भरल्यावरच ऑर्डर्स पुन्हा सुरू होतील.",
    },
    {
      title: "४. पिकअप व ड्रॉप वेळी फोटो पुरावा + OTP आणि रद्दीकरण दंड",
      body: "दुकानातून माल घेताना (Pickup) आणि शेतकऱ्याला देताना (Drop-off) पार्सलचा फोटो व 4-अंकी OTP तपासणे अनिवार्य आहे. वैध कारणाशिवाय स्वीकारलेली ऑर्डर रद्द केल्यास दंड व चेतावणी नोंदवली जाईल.",
    },
    {
      title: "५. अँटी-फ्रॉड आणि GPS नियम",
      body: "तुम्ही स्वतः खरेदीदार किंवा विक्रेता असलेल्या ऑर्डर्स घेऊ शकत नाही किंवा फोन, ईमेल, बँक खाते, UPI किंवा डिव्हाइस शेअर करू शकत नाही. ५० मीटरच्या आतील वारंवार डिलिव्हरीवर पेआउट होल्ड केले जाते.",
    },
  ],
};

export function PartnerPolicyModal({
  open,
  initialLang = "en",
  onClose,
  onAccept,
  requireAcceptButton = false,
}: {
  open: boolean;
  initialLang?: string;
  onClose: () => void;
  onAccept?: () => void;
  requireAcceptButton?: boolean;
}) {
  const [modalLang, setModalLang] = useState<"en" | "mr">(
    initialLang === "mr" ? "mr" : "en"
  );

  if (!open) return null;

  const clauses = PARTNER_CLAUSES[modalLang];
  const heading =
    modalLang === "mr"
      ? "MK Delivery Partner अटी, KYC व अँटी-फ्रॉड धोरण"
      : "MK Delivery Partner Terms, KYC & Anti-Fraud Policy";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white text-slate-900 shadow-2xl dark:border dark:border-emerald-900/60 dark:bg-[#102016] dark:text-white sm:rounded-[28px]">
        <div className="mk-gradient flex items-center justify-between gap-2 px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#FDD835]" />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold">{heading}</h3>
              <p className="text-[11px] text-emerald-100/90">MK Delivery Partner Policy</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setModalLang((l) => (l === "en" ? "mr" : "en"))}
              className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/30"
            >
              <Globe className="h-3 w-3" />
              {modalLang === "en" ? "मराठी" : "English"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs leading-relaxed">
          {clauses.map((c) => (
            <div
              key={c.title}
              className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-[#0a160f]"
            >
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900 dark:text-[#FDD835]">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                {c.title}
              </p>
              <p className="mt-1.5 text-slate-700 dark:text-slate-300">{c.body}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-emerald-100 bg-white px-5 py-3.5 dark:border-emerald-900/60 dark:bg-[#102016]">
          {requireAcceptButton && onAccept ? (
            <button
              type="button"
              onClick={() => {
                onAccept();
                onClose();
              }}
              className="mk-gradient flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow"
            >
              <CheckCircle2 className="h-4 w-4 text-[#FDD835]" />
              {modalLang === "mr" ? "मी सर्व नियम व अटी स्वीकारतो" : "I Accept Partner Terms & Policies"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50/60 text-xs font-bold text-emerald-900 dark:border-emerald-900/60 dark:bg-[#0a160f] dark:text-emerald-200"
            >
              {modalLang === "mr" ? "बंद करा" : "Close"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
