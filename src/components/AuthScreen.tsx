"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Globe, Loader2, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useApp } from "./AppProvider";
import { LANG_LABELS } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export function AuthScreen() {
  const { lang, setLang, t } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?app=delivery_partner`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authError);
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      if (isSignUp) {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?app=delivery_partner`,
            data: { app_role: "delivery_partner" },
          },
        });
        if (signUpErr) throw signUpErr;
        if (!data.session) {
          setInfoMsg("Partner account created! Please verify your email or sign in.");
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--background)]">
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col px-4 py-6 justify-between">
        {/* Top bar with language switcher */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-12 h-12 rounded-2xl bg-white border border-emerald-100 p-1 flex items-center justify-center shadow-md shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mk-delivery-logo.png"
                alt="MK Delivery Partner"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="font-bold text-sm text-emerald-950 dark:text-emerald-100 leading-tight">
                MeKisan Delivery
              </p>
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FDD835] text-emerald-950">
                {t.partnerTag}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-white dark:bg-[#102016] border border-emerald-200/70 dark:border-emerald-800/60 rounded-full p-1 shadow-sm">
            <Globe className="w-3.5 h-3.5 ml-2 text-emerald-700 dark:text-emerald-300" />
            {(["mr", "hi", "en"] as Lang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  lang === code
                    ? "mk-gradient text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/40"
                }`}
              >
                {LANG_LABELS[code]}
              </button>
            ))}
          </div>
        </div>

        {/* Hero Card */}
        <div className="my-6 rounded-[28px] mk-gradient p-7 text-white shadow-xl relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10 blur-xl pointer-events-none" />
          <div className="absolute -left-8 -bottom-10 w-36 h-36 rounded-full bg-[#FDD835]/20 blur-xl pointer-events-none" />

          <div className="mb-4 rounded-2xl bg-white/95 p-3 shadow-md flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mk-delivery-logo.png"
              alt="MK Delivery Partner"
              className="h-24 w-auto object-contain"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[#FDD835] text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Maharashtra • Goa • Karnataka
          </div>

          <h1 className="text-2xl font-extrabold leading-snug mb-3">{t.signInTitle}</h1>
          <p className="text-sm text-emerald-50/90 leading-relaxed mb-6">
            {t.signInSubtitle}
          </p>

          <div className="space-y-2.5 text-xs font-medium text-emerald-50">
            <div className="flex items-center gap-2.5 bg-white/10 rounded-2xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#FDD835] shrink-0" />
              <span>Instant nearby Agro Shop pickup alerts</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white/10 rounded-2xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#FDD835] shrink-0" />
              <span>₹40+ per delivery • Daily & weekly earnings tracker</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white/10 rounded-2xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#FDD835] shrink-0" />
              <span>1-tap Google Maps navigation & Farmer WhatsApp</span>
            </div>
          </div>
        </div>

        {/* Login CTA Card */}
        <div className="rounded-[24px] bg-white dark:bg-[#102016] p-5 shadow-lg border border-emerald-100 dark:border-emerald-900/60 space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium">
              {error}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {infoMsg}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full py-3.5 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm flex items-center justify-center gap-3 shadow-md hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{t.signingIn}</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.79 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.93 3.72-8.69z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.08.72-2.45 1.16-4.23 1.16-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
                <span>{t.signInGoogle}</span>
              </>
            )}
          </button>

          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-slate-200 dark:bg-emerald-900/60" />
            <span className="bg-white dark:bg-[#102016] px-3 text-[10px] font-extrabold uppercase text-slate-400">
              OR
            </span>
            <span className="h-px w-full bg-slate-200 dark:bg-emerald-900/60" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] px-3 py-2.5">
              <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="email"
                required
                placeholder="Partner Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-emerald-800 bg-slate-50 dark:bg-[#0a160f] px-3 py-2.5">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-2xl mk-gradient text-white text-xs font-extrabold shadow-sm disabled:opacity-60"
            >
              {isSignUp ? "Create Delivery Partner Account" : "Sign In with Email"}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp((v) => !v);
                setError(null);
                setInfoMsg(null);
              }}
              className="w-full text-center text-[11px] font-bold text-emerald-700 dark:text-emerald-300 underline"
            >
              {isSignUp ? "Already a partner? Sign In" : "New Partner? Sign Up with Email"}
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Secured with MeKisan Supabase OAuth
          </p>

          <div className="flex items-center justify-center gap-3 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <Link href="/legal" className="underline">
              {t.termsTitle}
            </Link>
            <span>•</span>
            <Link href="/legal" className="underline">
              {t.privacyTitle}
            </Link>
            <span>•</span>
            <Link href="/legal" className="underline">
              {t.rulesTitle}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
