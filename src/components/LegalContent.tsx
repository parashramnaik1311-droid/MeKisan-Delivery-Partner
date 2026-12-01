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
                  MeKisan Delivery Partner म्हणून नोंदणी करण्यासाठी वैध आधार कार्ड, वाहन नोंदणी क्रमांक आणि सक्रिय बँक खाते आवश्यक आहे.
                </li>
                <li>
                  स्वीकारलेल्या प्रत्येक ऑर्डरसाठी कृषी दुकानातून माल ताब्यात घेऊन शेतकऱ्यापर्यंत सुरक्षित व वेळेवर पोहोचवणे बंधनकारक आहे.
                </li>
                <li>
                  पूर्ण झालेल्या डिलिव्हरीचे शुल्क तुमच्या ॲप वॉलेटमध्ये जमा होते आणि तुम्ही कधीही तुमच्या लिंक केलेल्या बँक खात्यात ट्रान्सफर करू शकता.
                </li>
                <li>
                  खरेदीदाराकडून QR किंवा रोख स्वरूपात घेतलेले ऑर्डर पेमेंट वेळेवर दुकानाशी/प्रणालीशी सेटल करणे आवश्यक आहे.
                </li>
              </ul>
            ) : isHi ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  MeKisan Delivery Partner के रूप में पंजीकरण के लिए वैध आधार कार्ड, वाहन नंबर और सक्रिय बैंक खाता अनिवार्य है।
                </li>
                <li>
                  स्वीकार किए गए प्रत्येक ऑर्डर को कृषि दुकान से प्राप्त कर किसान तक सुरक्षित व समय पर पहुंचाना आवश्यक है।
                </li>
                <li>
                  पूर्ण डिलीवरी का शुल्क आपके ऐप वॉलेट में जुड़ता है जिसे आप अपने बैंक खाते में ट्रांसफर कर सकते हैं।
                </li>
                <li>
                  ग्राहक से QR या नकद द्वारा ली गई ऑर्डर राशि का समय पर निपटान करना अनिवार्य है।
                </li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 space-y-2">
                <li>
                  Delivery partners must provide authentic Aadhaar KYC, valid vehicle details, and an active bank account for payouts.
                </li>
                <li>
                  Accepted agro-input orders must be picked up from the assigned MeKisan agro shop and delivered safely to the farmer.
                </li>
                <li>
                  Completed delivery fees are credited to your in-app wallet and can be withdrawn directly to your linked bank account.
                </li>
                <li>
                  Any buyer payment collected via UPI QR or cash must be settled accurately against the corresponding order code.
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
                <li>खोटी माहिती, फसवणूक किंवा पेमेंटमध्ये तफावत आढळल्यास खाते बंद केले जाईल.</li>
              </ul>
            ) : isHi ? (
              <ul className="list-disc pl-4 space-y-2">
                <li>बीज, खाद या कीटनाशक के पैकेट के साथ कोई छेड़छाड़ न करें।</li>
                <li>दुकानदार और किसानों के साथ हमेशा विनम्र व्यवहार करें।</li>
                <li>डिलीवरी पूरा करने से पहले OTP या QR भुगतान अवश्य सत्यापित करें।</li>
                <li>वाहन चलाते समय हेलमेट और यातायात नियमों का पालन करें।</li>
                <li>गलत KYC या भुगतान में गड़बड़ी पाए जाने पर पार्टनर खाता निलंबित किया जा सकता है।</li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 space-y-2">
                <li>Never open, tamper with, or substitute sealed seeds, fertilizers, or agro-chemicals.</li>
                <li>Maintain respectful, farmer-first conduct with both agro shop owners and farmers.</li>
                <li>Verify delivery OTP or buyer QR payment before marking an order as Delivered.</li>
                <li>Always wear a helmet/seatbelt and follow local traffic safety laws.</li>
                <li>Fraudulent KYC documents or payment misappropriation will result in permanent suspension.</li>
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
