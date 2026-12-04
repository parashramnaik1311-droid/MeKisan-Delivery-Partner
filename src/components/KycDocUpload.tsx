"use client";

import { useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, Upload } from "lucide-react";
import { compressImageToDataUrl } from "@/lib/image";
import { useApp } from "./AppProvider";

interface KycDocUploadProps {
  kind:
    | "aadhaar_front"
    | "aadhaar_back"
    | "selfie"
    | "pan_card"
    | "driving_license"
    | "vehicle_rc"
    | "insurance"
    | "live_selfie"
    | "pickup_proof"
    | "drop_proof";
  label: string;
  value: string | null;
  onChange: (url: string) => void;
  preferSelfieCamera?: boolean;
  required?: boolean;
  error?: string | null;
}

export function KycDocUpload({
  kind,
  label,
  value,
  onChange,
  preferSelfieCamera = false,
  required = true,
  error = null,
}: KycDocUploadProps) {
  const { t, authFetch, showToast } = useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file, 900, 0.72);
      const res = await authFetch("/api/kyc-upload", {
        method: "POST",
        body: JSON.stringify({ kind, dataUrl: compressed }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        onChange(data.url);
      } else {
        // Fallback to compressed local data URL
        onChange(compressed);
      }
    } catch {
      showToast({
        title: t.appName,
        body: "Could not process photo. Please choose another image.",
        type: "error",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2 ${
        error
          ? "border-rose-500 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/30"
          : "border-emerald-200/80 dark:border-emerald-800/70 bg-slate-50/70 dark:bg-[#0a160f]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
          {label}
          {required ? " *" : " (Optional)"}
        </span>
        {value && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            OK
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={preferSelfieCamera ? "user" : undefined}
        onChange={handleFile}
        className="hidden"
      />

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#102016]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={label}
            className="w-full h-28 object-cover"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="w-full py-1.5 bg-black/65 text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5 text-[#FDD835]" />
            )}
            <span>{t.changePhoto}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="w-full h-24 rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 flex flex-col items-center justify-center gap-1.5 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors"
        >
          {uploading ? (
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          ) : preferSelfieCamera ? (
            <Camera className="w-5 h-5 text-emerald-600" />
          ) : (
            <Upload className="w-5 h-5 text-emerald-600" />
          )}
          <span className="text-[11px] font-bold">{t.uploadPhoto}</span>
        </button>
      )}
      {error && (
        <p className="text-[11px] font-black text-rose-700 dark:text-rose-300 leading-snug">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
