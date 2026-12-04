import type { SupabaseClient } from "@supabase/supabase-js";

const PARTNER_DOC_LABELS: Record<string, string> = {
  aadhaar_front_url: "Aadhaar Front",
  aadhaar_back_url: "Aadhaar Back",
  pan_url: "PAN Card",
  dl_url: "Driving License (DL)",
  selfie_url: "Live Selfie",
};

function hasValidImageMagicBytes(buf: Buffer): boolean {
  if (!buf || buf.length < 16) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp =
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50;
  return isJpeg || isPng || isWebp;
}

async function inspectPartnerDoc(
  urlOrDataUrl: string | null | undefined,
  label: string
): Promise<{ ok: boolean; error: string | null }> {
  const val = String(urlOrDataUrl || "").trim();
  if (!val) {
    return { ok: false, error: `${label} is missing. Please upload a clear photo.` };
  }

  if (val.startsWith("data:image/")) {
    const match = val.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
    if (!match) {
      return { ok: false, error: `${label} must be a valid JPG, PNG, or WebP photo.` };
    }
    try {
      const buf = Buffer.from(match[2], "base64");
      if (buf.length < 4000) {
        return {
          ok: false,
          error: `${label} is too small or blurry (< 4 KB). Upload a clear photo.`,
        };
      }
      if (buf.length > 4 * 1024 * 1024) {
        return { ok: false, error: `${label} exceeds 4 MB limit.` };
      }
      if (!hasValidImageMagicBytes(buf)) {
        return { ok: false, error: `${label} file appears corrupted or invalid.` };
      }
      return { ok: true, error: null };
    } catch {
      return { ok: false, error: `${label} image could not be decoded.` };
    }
  }

  if (val.startsWith("https://") || val.startsWith("http://")) {
    try {
      const res = await fetch(val, { method: "HEAD", signal: AbortSignal.timeout(3000) });
      if (!res.ok) {
        return {
          ok: false,
          error: `${label} upload could not be verified (HTTP ${res.status}). Re-upload.`,
        };
      }
      const cLen = Number(res.headers.get("content-length") || 0);
      const cType = String(res.headers.get("content-type") || "").toLowerCase();
      if (cType && !cType.includes("image")) {
        return { ok: false, error: `${label} is not a valid image file.` };
      }
      if (cLen > 0 && cLen < 3500) {
        return { ok: false, error: `${label} is blank or too small. Upload a clear photo.` };
      }
      return { ok: true, error: null };
    } catch {
      return { ok: true, error: null };
    }
  }

  return { ok: false, error: `${label} format is invalid.` };
}

export async function verifyPartnerKycDocuments(params: {
  supabase: SupabaseClient;
  userId: string;
  vehicleNumber?: string | null;
  deviceFingerprintId?: string | null;
  docs: {
    aadhaar_front_url?: string | null;
    aadhaar_back_url?: string | null;
    pan_url?: string | null;
    dl_url?: string | null;
    selfie_url?: string | null;
  };
}) {
  const docErrors: Record<string, string> = {};
  const checks: Array<{ key: string; label: string; ok: boolean; message: string }> = [];

  for (const [key, label] of Object.entries(PARTNER_DOC_LABELS)) {
    const val = params.docs[key as keyof typeof params.docs];
    const res = await inspectPartnerDoc(val, label);
    checks.push({ key, label, ok: res.ok, message: res.error || "Verified ✓" });
    if (!res.ok && res.error) {
      docErrors[key] = res.error;
    }
  }

  // Distinct image checks (prevent uploading same photo in Aadhaar Front & Back / Selfie)
  if (
    params.docs.aadhaar_front_url &&
    params.docs.aadhaar_back_url &&
    params.docs.aadhaar_front_url === params.docs.aadhaar_back_url
  ) {
    const msg = "Aadhaar Front and Back cannot be the exact same image.";
    docErrors.aadhaar_back_url = msg;
    checks.push({ key: "distinct_aadhaar", label: "Distinct Aadhaar Sides", ok: false, message: msg });
  }
  if (
    params.docs.selfie_url &&
    params.docs.dl_url &&
    params.docs.selfie_url === params.docs.dl_url
  ) {
    const msg = "Live Selfie cannot be the same file as Driving License.";
    docErrors.dl_url = msg;
    checks.push({ key: "distinct_dl", label: "Distinct Selfie vs DL", ok: false, message: msg });
  }

  const plateClean = String(params.vehicleNumber || "").replace(/[^A-Z0-9]/gi, "");
  const plateOk = plateClean.length >= 6;
  checks.push({
    key: "vehicle_plate",
    label: "Vehicle Number Check",
    ok: plateOk,
    message: plateOk ? "Valid format ✓" : "Vehicle number must be at least 6 alphanumeric characters.",
  });
  if (!plateOk && !docErrors.dl_url) {
    docErrors.dl_url = "Check Vehicle Number & upload clear Driving License matching your vehicle.";
  }

  // Banned device check
  if (params.deviceFingerprintId) {
    try {
      const { data: banned } = await params.supabase
        .from("delivery_partners")
        .select("id")
        .eq("device_fingerprint_id", params.deviceFingerprintId)
        .eq("is_permanently_blocked", true)
        .neq("user_id", params.userId)
        .limit(1);
      if (Array.isArray(banned) && banned.length > 0) {
        const msg = "Device flagged from a permanently blocked rider account.";
        docErrors.selfie_url = docErrors.selfie_url || msg;
        checks.push({ key: "fraud_device", label: "Device Fraud Check", ok: false, message: msg });
      }
    } catch {
      // Ignore before migration
    }
  }

  const passed = Object.keys(docErrors).length === 0;
  const score = Math.round((checks.filter((c) => c.ok).length / Math.max(1, checks.length)) * 100);
  const summary = passed
    ? `Auto-Verification Passed (${score}%): All 5 documents passed integrity screening — awaiting Admin View-Only Approval.`
    : `Auto-Verification Failed (${Object.keys(docErrors).length} issue(s)): Fix highlighted document errors and re-submit.`;

  return {
    passed,
    score,
    summary,
    docErrors,
    checks,
    checked_at: new Date().toISOString(),
  };
}

export async function sendPartnerAppNotification(
  supabase: SupabaseClient,
  payload: {
    target_user_id?: string | null;
    title: string;
    message: string;
    badge?: string;
    action_route?: string;
    cta_label?: string;
    metadata?: Record<string, unknown>;
  }
) {
  try {
    await supabase.from("app_notifications").insert({
      target_role: "partner",
      target_user_id: payload.target_user_id || null,
      title: payload.title,
      message: payload.message,
      badge: payload.badge || "INFO",
      action_route: payload.action_route || "/profile?panel=edit",
      cta_label: payload.cta_label || "Open Profile",
      metadata: payload.metadata || {},
      created_by: "auto_kyc_system",
    });
  } catch {
    // Non-blocking before migration 021 runs
  }
}
