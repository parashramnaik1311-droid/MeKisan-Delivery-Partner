"use client";

import { useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Loader2, RefreshCw, Upload } from "lucide-react";
import { uploadOptimizedImage } from "@/lib/supabaseStorage";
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
  const { authFetch, showToast, partner } = useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastFileRef = useRef<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [optSummary, setOptSummary] = useState<string | null>(null);

  const isDeliveryProof = kind === "pickup_proof" || kind === "drop_proof";
  const bucketName = isDeliveryProof ? "delivery-proofs" : "partner-kyc";
  const folderPath = `${partner?.id || "partner"}/${kind}`;
  const category = isDeliveryProof ? "delivery_proof" : "kyc_doc";

  const runUpload = async (file: File) => {
    lastFileRef.current = file;
    setUploading(true);
    setUploadErr(null);
    setOptSummary(null);
    setProgressPct(10);
    setProgressText("Validating image...");

    try {
      const result = await uploadOptimizedImage({
        file,
        bucketName,
        folderPath,
        category,
        kind,
        oldImageUrl: value,
        authFetch,
        onProgress: (ev) => {
          setProgressText(ev.message);
          setProgressPct(ev.progress);
        },
      });
      const fmt = result.contentType === "image/webp" ? "WebP" : "JPEG";
      setOptSummary(`${fmt} • ${Math.max(1, Math.round(result.sizeBytes / 1024))} KB`);
      onChange(result.publicUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Upload failed. Check your connection and retry.";
      setUploadErr(msg);
      showToast({
        title: "Photo Upload Error",
        body: msg,
        type: "error",
      });
    } finally {
      setUploading(false);
      setProgressText(null);
      setProgressPct(0);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await runUpload(file);
  };

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2 ${
        error || uploadErr
          ? "border-rose-500 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/30"
          : "border-emerald-200/80 dark:border-emerald-800/70 bg-slate-50/70 dark:bg-[#0a160f]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
          {label}
          {required ? " *" : " (Optional)"}
        </span>
        {value && !uploading && (
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {optSummary || "OK"}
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
            className="w-full py-1.5 bg-black/65 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5 text-[#FDD835]" />
            )}
            <span>{uploading ? progressText || "Uploading..." : "Replace Photo"}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="w-full h-24 rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 flex flex-col items-center justify-center gap-1.5 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          ) : preferSelfieCamera ? (
            <Camera className="w-5 h-5 text-emerald-600" />
          ) : (
            <Upload className="w-5 h-5 text-emerald-600" />
          )}
          <span className="text-[11px] font-bold">
            {uploading ? progressText || "Optimizing & Uploading..." : "Upload Photo"}
          </span>
        </button>
      )}

      {uploading && progressPct > 0 && (
        <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-200"
            style={{ width: `${Math.min(100, progressPct)}%` }}
          />
        </div>
      )}

      {uploadErr && !uploading && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 dark:text-rose-200">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{uploadErr}</span>
          </span>
          {lastFileRef.current && (
            <button
              type="button"
              onClick={() => lastFileRef.current && void runUpload(lastFileRef.current)}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              Retry
            </button>
          )}
        </div>
      )}

      {error && !uploadErr && (
        <p className="text-[11px] font-black text-rose-700 dark:text-rose-300 leading-snug">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}
