"use client";

import React, { useEffect, useState } from "react";

export default function LaunchSplash() {
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");

  useEffect(() => {
    let alreadyShown = false;
    try {
      alreadyShown =
        typeof window !== "undefined" &&
        sessionStorage.getItem("mk_partner_splash_done") === "1";
      if (!alreadyShown && typeof window !== "undefined") {
        sessionStorage.setItem("mk_partner_splash_done", "1");
      }
    } catch {}

    if (alreadyShown) {
      const raf = window.requestAnimationFrame(() => setPhase("done"));
      return () => window.cancelAnimationFrame(raf);
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const holdMs = reduced ? 100 : 180;
    const unmountMs = holdMs + 120;

    const tFade = window.setTimeout(() => setPhase("fade"), holdMs);
    const tDone = window.setTimeout(() => setPhase("done"), unmountMs);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      role="status"
      aria-label="MeKisan Delivery Partner"
      onClick={() => setPhase("fade")}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-gradient-to-br from-[#F4FAF0] via-white to-[#EAF6E4] transition-all duration-200 dark:from-[#060D09] dark:via-[#0B150F] dark:to-[#0F2417] ${
        phase === "fade" ? "pointer-events-none scale-[1.03] opacity-0" : "opacity-100"
      }`}
    >
      <div className="w-44 h-44 rounded-3xl bg-white p-4 shadow-xl border border-emerald-100 flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mk-delivery-logo.png"
          alt="MK Delivery Partner"
          className="h-full w-full object-contain"
        />
      </div>
      <p className="mt-3 text-xs font-extrabold tracking-widest uppercase text-[#1B5E20]/90 dark:text-[#A5D6A7]">
        Delivery Partner
      </p>
    </div>
  );
}
