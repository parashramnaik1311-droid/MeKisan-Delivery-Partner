"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function AuthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const supabase = getSupabaseBrowserClient();
    const nextPath = searchParams.get("next") || "/";
    const appTarget = searchParams.get("app");

    if (appTarget === "buyer_seller") {
      const frame = requestAnimationFrame(() => {
        if (active) {
          setErrorMsg(
            "This sign-in started from the Buyer / Seller (MeKisan OS) app. Please return to MeKisan OS and ensure your Supabase Redirect URLs include both domains."
          );
        }
      });
      return () => {
        active = false;
        cancelAnimationFrame(frame);
      };
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && active) {
        if (fallbackTimer) clearTimeout(fallbackTimer);
        router.replace(nextPath);
      }
    });

    async function completeAuth() {
      try {
        const errorParam =
          searchParams.get("error_description") || searchParams.get("error");
        if (errorParam) {
          if (active) setErrorMsg(errorParam);
          return;
        }

        const { data: initialData } = await supabase.auth.getSession();
        if (initialData.session && active) {
          router.replace(nextPath);
          return;
        }

        const code = searchParams.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            const { data: retryData } = await supabase.auth.getSession();
            if (retryData.session && active) {
              router.replace(nextPath);
              return;
            }
            if (active) setErrorMsg(error.message);
            return;
          }
          if (active) router.replace(nextPath);
          return;
        }

        fallbackTimer = setTimeout(async () => {
          const { data } = await supabase.auth.getSession();
          if (data.session && active) {
            router.replace(nextPath);
          } else if (active) {
            setErrorMsg(
              "Session not found after Google redirect. Please try signing in again."
            );
          }
        }, 3000);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Authentication failed");
        }
      }
    }

    completeAuth();

    return () => {
      active = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      sub.subscription.unsubscribe();
    };
  }, [router, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 mk-gradient">
      <div className="w-full max-w-sm rounded-[24px] bg-white dark:bg-[#102016] p-7 text-center shadow-2xl border border-white/20">
        {errorMsg ? (
          <div className="space-y-4">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Sign-in incomplete
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{errorMsg}</p>
            <button
              type="button"
              onClick={() => router.replace("/")}
              className="w-full py-3 rounded-2xl mk-gradient text-white font-semibold shadow-md"
            >
              Return to Login
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-white border border-emerald-100 p-2 flex items-center justify-center shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mk-delivery-logo.png"
                alt="MK Delivery Partner"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Verifying Google Sign-In</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Connecting to MeKisan Delivery...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center mk-gradient text-white">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      }
    >
      <AuthCallbackHandler />
    </Suspense>
  );
}
