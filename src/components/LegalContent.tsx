"use client";

import { useState } from "react";
import { FileText, Lock, ShieldCheck } from "lucide-react";
import { useApp } from "./AppProvider";

type LegalTab = "terms" | "privacy" | "rules";

export function LegalContent() {
  const { t, lang } = useApp();
  const [tab, setTab] = useState<LegalTab>("terms");

  const tabs: { id: LegalTab; label: string; icon: typeof FileText }[] = [
    { id: "terms", label: t.termsTitle, icon: FileText },
    { id: "privacy", label: t.privacyTitle, icon: Lock },
    { id: "rules", label: t.rulesTitle, icon: ShieldCheck },
  ];

  const isMr = lang === "mr";
  const isHi = lang === "hi";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 bg-white dark:bg-[#102016] p-1.5 rounded-[20px] border border-emerald-100 dark:border-emerald-900/60 shadow-sm">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 px-2 rounded-2xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all ${
                active
                  ? "mk-gradient text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-[24px] bg-white dark:bg-[#102016] p-5 border border-emerald-100 dark:border-emerald-900/60 shadow-sm space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
        {tab === "terms" && (
          <>
            <h2 className="text-base font-extrabold text-emerald-900 dark:text-white">
              {t.termsTitle}
            </h2>
            {isMr ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  MeKisan Delivery Partner म्हणून नोंदणी करण्यासाठी वैध आधार कार्ड, पॅन कार्ड (PAN), ड्रायव्हिंग लायसन्स (DL), वाहन RC आणि लाइव्ह सेल्फी अ‍ॅडमिनकडून VERIFIED होणे आवश्यक आहे (वाहन इन्शुरन्स ऐच्छिक आहे).
                </li>
                <li>
                  खाते शेअरिंग (Proxy Riding) टाळण्यासाठी प्राथमिक डिव्हाइस लॉक आणि Online होण्यापूर्वी व दर ५ डिलिव्हरीनंतर लाइव्ह सेल्फी तपासणी बंधनकारक आहे.
                </li>
                <li>
                  स्वीकारलेल्या प्रत्येक ऑर्डरसाठी दुकानातून Pickup करताना व शेतकऱ्याला Drop-off करताना पार्सल फोटो पुरावा आणि 4-अंकी OTP पडताळणी अनिवार्य आहे.
                </li>
                <li>
                  COD कॅश मर्यादा (₹२,५००) ओलांडल्यास नवीन COD ऑर्डर्स थांबतील; UPI / BillDesk द्वारे रक्कम भरल्यावर ऑर्डर्स पुन्हा सुरू होतील.
                </li>
              </ul>
            ) : isHi ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  MeKisan Delivery Partner के रूप में पंजीकरण के लिए वैध आधार, PAN, ड्राइविंग लाइसेंस, वाहन RC और सेल्फी एडमिन से VERIFIED होना अनिवार्य है (इंश्योरेंस वैकल्पिक है)।
                </li>
                <li>
                  खाता शेयरिंग रोकने के लिए प्राइमरी डिवाइस लॉक और Online जाने से पहले व हर 5 डिलीवरी के बाद लाइव सेल्फी जांच अनिवार्य है।
                </li>
                <li>
                  दुकान से Pickup और किसान को Drop-off करते समय पार्सल फोटो और 4-अंकीय OTP सत्यापन अनिवार्य है।
                </li>
                <li>
                  COD कैश लिमिट (₹2,500) पूरी होने पर नए COD ऑर्डर रुक जाएंगे; UPI / BillDesk द्वारा निपटान करने पर फिर से शुरू होंगे।
                </li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  Delivery partners must upload Aadhaar (Front & Back), PAN Card, Driving License, Vehicle RC, and Live Selfie and be VERIFIED by Admin before going Online (Vehicle Insurance is optional).
                </li>
                <li>
                  Sessions are locked to one primary device ID with mandatory live selfie checks before going Online and after every 5 completed deliveries.
                </li>
                <li>
                  Mandatory parcel photo proof and 4-digit OTP verification are required at both Pickup (Seller) and Drop-off (Buyer).
                </li>
                <li>
                  Pending COD float cash above ₹2,500 automatically pauses new COD assignments until settled via UPI or BillDesk.
                </li>
              </ul>
            )}
          </>
        )}

        {tab === "privacy" && (
          <>
            <h2 className="text-base font-extrabold text-emerald-900 dark:text-white">
              {t.privacyTitle}
            </h2>
            {isMr ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  तुमचा आधार फोटो (फ्रंट व बॅक) आणि सेल्फी फक्त ओळख पडताळणी (KYC) आणि सुरक्षिततेसाठी वापरला जातो.
                </li>
                <li>
                  बँक खाते क्रमांक व IFSC फक्त तुमची कमाई ट्रान्सफर करण्यासाठी आणि UPI QR पेमेंटसाठी वापरला जातो.
                </li>
                <li>
                  ड्युटी **Online** असताना तुमचे लाइव्ह GPS लोकेशन जवळच्या ऑर्डर दाखवण्यासाठी व सक्रिय ऑर्डर ट्रॅकिंगसाठी वापरले जाते.
                </li>
                <li>
                  तुमची वैयक्तिक माहिती कोणत्याही बाह्य जाहिरातदाराला विकली जात नाही.
                </li>
              </ul>
            ) : isHi ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  आपका आधार फोटो और सेल्फी केवल पहचान सत्यापन (KYC) और सुरक्षा के लिए उपयोग किए जाते हैं।
                </li>
                <li>
                  बैंक खाता नंबर व IFSC केवल आपकी कमाई बैंक में भेजने और QR भुगतान के लिए उपयोग होता है।
                </li>
                <li>
                  ड्यूटी **Online** रहने पर आपका लाइव GPS स्थान नजदीकी ऑर्डर दिखाने और सक्रिय ऑर्डर ट्रैकिंग के लिए उपयोग होता है।
                </li>
                <li>
                  आपकी व्यक्तिगत जानकारी किसी तीसरे पक्ष को नहीं बेची जाती।
                </li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  Your Aadhaar front/back images and selfie are used strictly for partner identity verification (KYC) and platform safety.
                </li>
                <li>
                  Bank account details and UPI ID are stored securely and used solely for wallet withdrawals and buyer QR settlements.
                </li>
                <li>
                  Live GPS coordinates are collected only while you are Online or fulfilling an active delivery for distance matching and live order tracking.
                </li>
                <li>
                  We never sell or share partner personal data with third-party marketers.
                </li>
              </ul>
            )}
          </>
        )}

        {tab === "rules" && (
          <>
            <h2 className="text-base font-extrabold text-emerald-900 dark:text-white">
              {t.rulesTitle}
            </h2>
            {isMr ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>बियाणे, खते व कीटकनाशकांचे पॅकेट उघडू नका किंवा छेडछाड करू नका.</li>
                <li>दुकानदार व शेतकऱ्यांशी नेहमी नम्र व सन्मानपूर्वक वागा.</li>
                <li>डिलिव्हरी देताना OTP किंवा QR पेमेंट तपासूनच ऑर्डर पूर्ण (Delivered) करा.</li>
                <li>दुचाकी चालवताना हेल्मेट आणि वाहतूक नियमांचे पालन करा.</li>
                <li>खोटी माहिती, स्वतःच्याच दुकानाची ऑर्डर (Self-Order Collusion), ५० मीटरच्या आतील वारंवार बनावट डिलिव्हरी किंवा अवैध रद्दीकरण केल्यास पेआउट होल्ड आणि दंड लागू केला जाईल.</li>
              </ul>
            ) : isHi ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>बीज, खाद या कीटनाशक के पैकेट के साथ कोई छेड़छाड़ न करें।</li>
                <li>दुकानदार और किसानों के साथ हमेशा विनम्र व्यवहार करें।</li>
                <li>डिलीवरी पूरा करने से पहले OTP या QR भुगतान अवश्य सत्यापित करें।</li>
                <li>वाहन चलाते समय हेलमेट और यातायात नियमों का पालन करें।</li>
                <li>स्वयं की दुकान के ऑर्डर लेना, 50m GPS फ़ेक ऑर्डर या बिना वैध कारण ऑर्डर रद्द करने पर पेआउट होल्ड व पेनल्टी लागू होगी।</li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 space-y-2">
                <li>Never open, tamper with, or substitute sealed seeds, fertilizers, or agro-chemicals.</li>
                <li>Maintain respectful, farmer-first conduct with both agro shop owners and farmers.</li>
                <li>Verify pickup/delivery OTPs, parcel photo proofs, and buyer payments before marking Delivered.</li>
                <li>Always wear a helmet/seatbelt and follow local traffic safety laws.</li>
                <li>Same-user collusion (matching phone/email/bank/UPI/device), repeated 50m GPS proximity orders, or invalid post-accept cancellations trigger payout holds, penalties, and account suspension.</li>
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
