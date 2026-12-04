"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Globe } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { LegalContent } from "@/components/LegalContent";
import { LANG_LABELS } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export default function LegalPage() {
  const router = useRouter();
  const { lang, setLang, t } = useApp();

  const handleBack = () => {
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer.startsWith(window.location.origin)
    ) {
      router.back();
      return;
    }
    router.push("/profile");
  };

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-5">
      <div className="max-w-md mx-auto space-y-4">
        <header className="rounded-[24px] mk-gradient p-4 text-white shadow-lg flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-sm font-extrabold">{t.appName}</h1>
              <p className="text-[11px] text-emerald-100">
                {t.termsTitle} • {t.privacyTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-black/20 rounded-full p-0.5">
            <Globe className="w-3 h-3 ml-1.5 text-[#FDD835]" />
            {(["mr", "hi", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                  lang === code ? "bg-[#FDD835] text-emerald-950" : "text-white/85"
                }`}
              >
                {LANG_LABELS[code]}
              </button>
            ))}
          </div>
        </header>

        <LegalContent />
      </div>
    </div>
  );
}
