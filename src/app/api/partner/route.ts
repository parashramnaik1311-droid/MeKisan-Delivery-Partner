import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { encryptBankValue, sanitizePartnerForClient } from "@/lib/crypto";
import { hashBankAccountNumber } from "@/lib/antiFraud";
import { checkPartnerSuspension } from "@/lib/suspensionCheck";
import { verifyPartnerKycDocuments, sendPartnerAppNotification } from "@/lib/kycAutoVerify";
import { claimPartnerReferralCode, ensurePartnerReferralCode } from "@/lib/referral";
import type { DeliveryPartner, VehicleType } from "@/lib/types";

const VALID_VEHICLES: VehicleType[] = ["bike", "scooter", "pickup", "tempo"];

function isMissingSchemaError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes("delivery_partners") &&
    !message.includes("column") &&
    (message.includes("does not exist") || message.includes("schema cache"))
  );
}

function isMissingColumnError(message?: string | null, code?: string | null): boolean {
  if (code === "PGRST204" || code === "42703") return true;
  if (!message) return false;
  const low = message.toLowerCase();
  return (
    low.includes("could not find") ||
    low.includes("schema cache") ||
    (low.includes("column") && low.includes("does not exist"))
  );
}

const BASE_005_KEYS = new Set([
  "user_id",
  "full_name",
  "phone",
  "vehicle_type",
  "vehicle_number",
  "village",
  "district",
  "lat",
  "lng",
  "is_online",
  "verified",
  "profile_photo",
  "updated_at",
]);

function pickBase005Columns(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (BASE_005_KEYS.has(k)) out[k] = v;
  }
  return out;
}

const PARTNER_014_KEYS = new Set([
  "email",
  "pan_url",
  "dl_url",
  "rc_url",
  "insurance_url",
  "primary_device_id",
  "device_fingerprint_id",
  "last_selfie_verified_at",
  "deliveries_since_selfie",
  "bank_account_hash",
  "pending_cod_cash",
  "cancel_count",
  "penalty_warnings",
  "kyc_consent_accepted",
  "kyc_consent_accepted_at",
  "kyc_rejection_reason",
  "kyc_doc_errors",
  "kyc_auto_check",
  "kyc_verified_docs",
  "kyc_submitted_at",
  "kyc_verified_at",
]);

function strip014Columns(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!PARTNER_014_KEYS.has(k)) out[k] = v;
  }
  return out;
}

async function syncSecurityProfileBestEffort(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  params: {
    userId: string;
    phone?: string | null;
    email?: string | null;
    deviceFingerprintId?: string | null;
    bankAccountHash?: string | null;
  }
) {
  try {
    await supabase.from("user_security_profiles").upsert(
      {
        user_id: params.userId,
        role: "partner",
        ...(params.phone ? { phone_number: params.phone } : {}),
        ...(params.email ? { email: params.email.toLowerCase() } : {}),
        ...(params.deviceFingerprintId ? { device_fingerprint_id: params.deviceFingerprintId } : {}),
        ...(params.bankAccountHash ? { bank_account_hash: params.bankAccountHash } : {}),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  } catch { }
}

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (isMissingSchemaError(error.message)) {
      return NextResponse.json(
        {
          error: "Database migration 005_delivery_partners.sql has not been applied yet.",
          migrationRequired: true,
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    partner: sanitizePartnerForClient(partner),
    user: {
      id: user.id,
      email: user.email ?? null,
      full_name:
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        "",
      avatar_url: (user.user_metadata?.avatar_url as string | undefined) || null,
    },
  });
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const fullName = String(body.full_name ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\D/g, "");
  const vehicleType = String(body.vehicle_type ?? "").toLowerCase() as VehicleType;
  const vehicleNumber = String(body.vehicle_number ?? "").trim().toUpperCase();
  const village = String(body.village ?? "").trim();
  const district = String(body.district ?? "").trim();
  const lat = typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : null;
  const lng = typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : null;

  const aadhaarFrontUrl =
    typeof body.aadhaar_front_url === "string" && body.aadhaar_front_url.trim()
      ? body.aadhaar_front_url.trim()
      : null;
  const aadhaarBackUrl =
    typeof body.aadhaar_back_url === "string" && body.aadhaar_back_url.trim()
      ? body.aadhaar_back_url.trim()
      : null;
  const selfieUrl =
    typeof body.selfie_url === "string" && body.selfie_url.trim()
      ? body.selfie_url.trim()
      : null;
  const panUrl =
    typeof body.pan_url === "string" && body.pan_url.trim() ? body.pan_url.trim() : null;
  const dlUrl =
    typeof body.dl_url === "string" && body.dl_url.trim() ? body.dl_url.trim() : null;
  const deviceFingerprintId =
    String(body.device_fingerprint_id || request.headers.get("x-device-id") || "").trim() || null;

  const bankAccountHolder =
    typeof body.bank_account_holder === "string" ? body.bank_account_holder.trim() : null;
  const rawBankAccNum =
    typeof body.bank_account_number === "string"
      ? body.bank_account_number.replace(/\s+/g, "")
      : null;
  const bankAccountNumber =
    rawBankAccNum && !rawBankAccNum.includes("•") ? rawBankAccNum.replace(/\D/g, "") : null;
  const bankIfsc =
    typeof body.bank_ifsc === "string" ? body.bank_ifsc.trim().toUpperCase() : null;
  const bankName = typeof body.bank_name === "string" ? body.bank_name.trim() : null;
  const acceptedTerms = Boolean(body.accepted_terms);

  if (!fullName || fullName.length < 2) {
    return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  }
  if (!/^\d{10}$/.test(phone)) {
    return NextResponse.json(
      { error: "Valid 10-digit mobile number is required" },
      { status: 400 }
    );
  }
  if (!VALID_VEHICLES.includes(vehicleType)) {
    return NextResponse.json({ error: "Invalid vehicle type" }, { status: 400 });
  }
  if (!vehicleNumber || vehicleNumber.length < 4) {
    return NextResponse.json({ error: "Vehicle number is required" }, { status: 400 });
  }
  if (!village || !district) {
    return NextResponse.json(
      { error: "Village and district are required" },
      { status: 400 }
    );
  }
  if (!aadhaarFrontUrl || !aadhaarBackUrl || !selfieUrl || !panUrl || !dlUrl) {
    return NextResponse.json(
      {
        error:
          "Mandatory KYC documents (Aadhaar Front & Back, PAN Card, Driving License & Live Selfie) are required.",
      },
      { status: 400 }
    );
  }
  if (!acceptedTerms) {
    return NextResponse.json(
      { error: "Please accept Terms & Conditions, Privacy Policy, and Partner Rules" },
      { status: 400 }
    );
  }
  const kycConsentAccepted = Boolean(body.kyc_consent_accepted);
  if (!kycConsentAccepted) {
    return NextResponse.json(
      {
        error: "Please accept the Document Safety & Legal Proof Warning before submitting KYC.",
        code: "KYC_CONSENT_REQUIRED",
      },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  const autoKyc = await verifyPartnerKycDocuments({
    supabase,
    userId: user.id,
    vehicleNumber,
    deviceFingerprintId,
    docs: {
      aadhaar_front_url: aadhaarFrontUrl,
      aadhaar_back_url: aadhaarBackUrl,
      pan_url: panUrl,
      dl_url: dlUrl,
      selfie_url: selfieUrl,
    },
  });
  if (!autoKyc.passed) {
    return NextResponse.json(
      {
        error: autoKyc.summary,
        code: "KYC_AUTO_VERIFY_FAILED",
        docErrors: autoKyc.docErrors,
        autoVerify: autoKyc,
      },
      { status: 422 }
    );
  }

  const profilePhoto =
    selfieUrl ||
    (typeof body.profile_photo === "string" && body.profile_photo.trim()
      ? body.profile_photo.trim()
      : ((user.user_metadata?.avatar_url as string | undefined) ?? null));

  const nowIso = new Date().toISOString();
  const bankHash = hashBankAccountNumber(bankAccountNumber);
  const payload: Record<string, unknown> = {
    user_id: user.id,
    full_name: fullName,
    phone,
    email: user.email ?? null,
    vehicle_type: vehicleType,
    vehicle_number: vehicleNumber,
    village,
    district,
    lat,
    lng,
    ...(typeof lat === "number" && typeof lng === "number" ? { gps_updated_at: nowIso } : {}),
    profile_photo: profilePhoto,
    aadhaar_front_url: aadhaarFrontUrl,
    aadhaar_back_url: aadhaarBackUrl,
    selfie_url: selfieUrl,
    pan_url: panUrl,
    dl_url: dlUrl,
    primary_device_id: deviceFingerprintId,
    device_fingerprint_id: deviceFingerprintId,
    last_selfie_verified_at: selfieUrl ? nowIso : null,
    deliveries_since_selfie: 0,
    cod_cash_limit: 2500,
    kyc_status: "submitted",
    kyc_consent_accepted: true,
    kyc_consent_accepted_at: nowIso,
    kyc_submitted_at: nowIso,
    kyc_doc_errors: {},
    kyc_auto_check: autoKyc,
    bank_account_holder: encryptBankValue(bankAccountHolder),
    bank_account_number: encryptBankValue(bankAccountNumber),
    bank_account_hash: bankHash,
    bank_ifsc: encryptBankValue(bankIfsc),
    bank_name: encryptBankValue(bankName),
    upi_id: null,
    accepted_terms: true,
    accepted_terms_at: nowIso,
    verified: false,
    updated_at: nowIso,
  };

  const supabaseClient = supabase;
  let { data: partner, error } = await supabaseClient
    .from("delivery_partners")
    .upsert(payload, { onConflict: "user_id" })
    .select("*")
    .single();

  let schemaWarning = false;
  if (error && isMissingColumnError(error.message, error.code) && !isMissingSchemaError(error.message)) {
    schemaWarning = true;
    const pre014Payload = strip014Columns(payload);
    const retry014 = await supabase
      .from("delivery_partners")
      .upsert(pre014Payload, { onConflict: "user_id" })
      .select("*")
      .single();
    partner = retry014.data;
    error = retry014.error;

    if (error && isMissingColumnError(error.message, error.code) && !isMissingSchemaError(error.message)) {
      const basePayload = pickBase005Columns(payload);
      const retry = await supabase
        .from("delivery_partners")
        .upsert(basePayload, { onConflict: "user_id" })
        .select("*")
        .single();
      partner = retry.data;
      error = retry.error;
    }
  }

  if (partner) {
    await syncSecurityProfileBestEffort(supabase, {
      userId: user.id,
      phone,
      email: user.email,
      deviceFingerprintId,
      bankAccountHash: bankHash,
    });
  }

  if (error) {
    if (isMissingSchemaError(error.message)) {
      return NextResponse.json(
        {
          error: "Database migration 005_delivery_partners.sql has not been applied yet.",
          migrationRequired: true,
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (partner) {
    await ensurePartnerReferralCode(supabase, {
      userId: user.id,
      partnerId: partner.id,
    });
    await sendPartnerAppNotification(supabase, {
      target_user_id: user.id,
      title: "KYC Documents Auto-Verified ✓",
      message: `${fullName}: Your KYC docs passed automated screening and are queued for Admin View-Only Approval.`,
      badge: "KYC_SUBMITTED",
      action_route: "/profile?panel=edit",
      cta_label: "View KYC Status",
    });
  }

  let referralClaim = null;
  let referralWarning: string | null = null;
  const optionalReferralCode = typeof body.referral_code === "string" ? body.referral_code.trim() : "";
  if (optionalReferralCode && partner) {
    const refRes = await claimPartnerReferralCode(supabase, {
      user,
      rawCode: optionalReferralCode,
      partnerId: partner.id,
      deviceId: deviceFingerprintId,
      phone,
      email: user.email ?? null,
    });
    if (refRes.ok) {
      referralClaim = refRes.claim ?? null;
    } else {
      referralWarning = refRes.error ?? "Referral code could not be applied.";
    }
  }

  return NextResponse.json({
    partner: sanitizePartnerForClient(partner),
    autoVerify: autoKyc,
    schemaWarning,
    referralClaim,
    referralWarning,
  }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: existingRow, error: fetchExistingErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchExistingErr) {
    return NextResponse.json({ error: fetchExistingErr.message }, { status: 500 });
  }
  if (!existingRow) {
    return NextResponse.json({ error: "Partner profile not found" }, { status: 404 });
  }
  const existingPartner = existingRow as DeliveryPartner;
  const nowIso = new Date().toISOString();
  const reqDeviceId = String(body.device_fingerprint_id || request.headers.get("x-device-id") || "").trim();

  const updates: Record<string, unknown> = {
    updated_at: nowIso,
    ...(user.email && !existingPartner.email ? { email: user.email } : {}),
  };

  if (typeof body.full_name === "string") {
    const trimmed = body.full_name.trim();
    if (trimmed.length < 2) {
      return NextResponse.json({ error: "Full name is too short" }, { status: 400 });
    }
    updates.full_name = trimmed;
  }

  if (typeof body.phone === "string") {
    const digits = body.phone.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      return NextResponse.json(
        { error: "Valid 10-digit mobile number is required" },
        { status: 400 }
      );
    }
    updates.phone = digits;
  }

  if (typeof body.vehicle_type === "string") {
    const vt = body.vehicle_type.toLowerCase() as VehicleType;
    if (!VALID_VEHICLES.includes(vt)) {
      return NextResponse.json({ error: "Invalid vehicle type" }, { status: 400 });
    }
    updates.vehicle_type = vt;
  }

  if (typeof body.vehicle_number === "string") {
    const vn = body.vehicle_number.trim().toUpperCase();
    if (vn.length < 4) {
      return NextResponse.json({ error: "Vehicle number is required" }, { status: 400 });
    }
    updates.vehicle_number = vn;
  }

  if (typeof body.village === "string" && body.village.trim()) {
    updates.village = body.village.trim();
  }

  if (typeof body.district === "string" && body.district.trim()) {
    updates.district = body.district.trim();
  }

  if (typeof body.lat === "number" && Number.isFinite(body.lat)) {
    updates.lat = body.lat;
    updates.gps_updated_at = updates.updated_at;
  }

  if (typeof body.lng === "number" && Number.isFinite(body.lng)) {
    updates.lng = body.lng;
    updates.gps_updated_at = updates.updated_at;
  }

  const liveSelfieUrl =
    typeof body.live_selfie_url === "string" && body.live_selfie_url.trim()
      ? body.live_selfie_url.trim()
      : null;

  if (liveSelfieUrl) {
    updates.selfie_url = liveSelfieUrl;
    updates.profile_photo = liveSelfieUrl;
    updates.last_selfie_verified_at = nowIso;
    updates.deliveries_since_selfie = 0;
  }

  if (typeof body.is_online === "boolean") {
    if (body.is_online) {
      const susp = checkPartnerSuspension({
        user,
        partner: existingPartner as DeliveryPartner & {
          fraud_strike_count?: number;
          blocked_until?: string;
          is_permanently_blocked?: boolean;
          suspension_reason?: string;
        },
      });
      if (susp.blocked) return susp.response!;

      // 1. Mandatory KYC & Admin Approval Gate
      const isKycVerified =
        String(existingPartner.kyc_status || "").toLowerCase() === "verified" &&
        existingPartner.verified !== false;
      if (!isKycVerified) {
        return NextResponse.json(
          {
            error:
              "Cannot go Online until KYC (Aadhaar, PAN, Driving License & Selfie) is VERIFIED by Admin.",
            code: "KYC_NOT_VERIFIED",
          },
          { status: 403 }
        );
      }

      // 2. Anti-Proxy Single Device Lock
      if (existingPartner.primary_device_id && reqDeviceId && existingPartner.primary_device_id !== reqDeviceId) {
        try {
          await supabase.from("admin_fraud_alerts").insert({
            alert_type: "DEVICE_MISMATCH",
            severity: "high",
            rider_id: existingPartner.id,
            matched_identifiers: [`device:${reqDeviceId}`],
            details: `Rider ${existingPartner.full_name} attempted Go Online from secondary/proxy device (${reqDeviceId}) instead of bound device (${existingPartner.primary_device_id}).`,
          });
        } catch { }
        return NextResponse.json(
          {
            error:
              "This partner account is locked to your primary registered device. Proxy access from another device is blocked.",
            code: "DEVICE_LOCK_MISMATCH",
          },
          { status: 403 }
        );
      }

      if (!existingPartner.primary_device_id && reqDeviceId) {
        updates.primary_device_id = reqDeviceId;
        updates.device_fingerprint_id = reqDeviceId;
      }

      // 3. Random / Pre-duty & Every-5-Deliveries Live Selfie Verification
      const deliveriesSince = Number(existingPartner.deliveries_since_selfie ?? 0);
      const lastSelfieMs = existingPartner.last_selfie_verified_at
        ? new Date(existingPartner.last_selfie_verified_at).getTime()
        : 0;
      const staleSelfie = !lastSelfieMs || Date.now() - lastSelfieMs > 12 * 60 * 60 * 1000;
      if (!liveSelfieUrl && (deliveriesSince >= 5 || staleSelfie)) {
        return NextResponse.json(
          {
            error:
              deliveriesSince >= 5
                ? "5 deliveries completed! Quick live selfie verification required to continue Online."
                : "Live selfie verification required before going Online (Anti-Proxy security check).",
            code: "LIVE_SELFIE_REQUIRED",
          },
          { status: 403 }
        );
      }
    }
    updates.is_online = body.is_online;
  }

  const hasKycDocPatch = Boolean(
    (typeof body.aadhaar_front_url === "string" && body.aadhaar_front_url.trim()) ||
      (typeof body.aadhaar_back_url === "string" && body.aadhaar_back_url.trim()) ||
      (typeof body.pan_url === "string" && body.pan_url.trim()) ||
      (typeof body.dl_url === "string" && body.dl_url.trim()) ||
      (typeof body.selfie_url === "string" && body.selfie_url.trim())
  );

  if (hasKycDocPatch && body.kyc_consent_accepted !== undefined && !body.kyc_consent_accepted) {
    return NextResponse.json(
      {
        error: "Please accept the Document Safety & Legal Proof Warning before submitting KYC.",
        code: "KYC_CONSENT_REQUIRED",
      },
      { status: 400 }
    );
  }

  if (typeof body.aadhaar_front_url === "string" && body.aadhaar_front_url.trim()) {
    updates.aadhaar_front_url = body.aadhaar_front_url.trim();
  }

  if (typeof body.aadhaar_back_url === "string" && body.aadhaar_back_url.trim()) {
    updates.aadhaar_back_url = body.aadhaar_back_url.trim();
  }

  if (typeof body.selfie_url === "string" && body.selfie_url.trim()) {
    updates.selfie_url = body.selfie_url.trim();
    updates.profile_photo = body.selfie_url.trim();
    updates.last_selfie_verified_at = nowIso;
  }

  if (typeof body.pan_url === "string" && body.pan_url.trim()) {
    updates.pan_url = body.pan_url.trim();
  }

  if (typeof body.dl_url === "string" && body.dl_url.trim()) {
    updates.dl_url = body.dl_url.trim();
  }

  let autoVerifyPatch: Awaited<ReturnType<typeof verifyPartnerKycDocuments>> | null = null;
  if (hasKycDocPatch) {
    const mergedDocs = {
      aadhaar_front_url:
        (updates.aadhaar_front_url as string | undefined) || existingPartner.aadhaar_front_url,
      aadhaar_back_url:
        (updates.aadhaar_back_url as string | undefined) || existingPartner.aadhaar_back_url,
      pan_url: (updates.pan_url as string | undefined) || existingPartner.pan_url,
      dl_url: (updates.dl_url as string | undefined) || existingPartner.dl_url,
      selfie_url: (updates.selfie_url as string | undefined) || existingPartner.selfie_url,
    };
    const docsChanged =
      mergedDocs.aadhaar_front_url !== existingPartner.aadhaar_front_url ||
      mergedDocs.aadhaar_back_url !== existingPartner.aadhaar_back_url ||
      mergedDocs.pan_url !== existingPartner.pan_url ||
      mergedDocs.dl_url !== existingPartner.dl_url ||
      mergedDocs.selfie_url !== existingPartner.selfie_url ||
      String(existingPartner.kyc_status || "").toLowerCase() === "rejected";

    if (docsChanged) {
      autoVerifyPatch = await verifyPartnerKycDocuments({
        supabase,
        userId: user.id,
        vehicleNumber:
          (updates.vehicle_number as string | undefined) || existingPartner.vehicle_number,
        deviceFingerprintId: reqDeviceId || existingPartner.device_fingerprint_id,
        docs: mergedDocs,
      });

      if (!autoVerifyPatch.passed) {
        try {
          await supabase
            .from("delivery_partners")
            .update({
              ...updates,
              kyc_status: "rejected",
              kyc_rejection_reason: autoVerifyPatch.summary,
              kyc_doc_errors: autoVerifyPatch.docErrors,
              kyc_auto_check: autoVerifyPatch,
              verified: false,
            })
            .eq("user_id", user.id);
        } catch {}

        await sendPartnerAppNotification(supabase, {
          target_user_id: user.id,
          title: "KYC Document Issue Found ❌",
          message: autoVerifyPatch.summary,
          badge: "KYC_REJECTED",
          action_route: "/profile?panel=edit",
          cta_label: "Fix Documents",
          metadata: { docErrors: autoVerifyPatch.docErrors },
        });

        return NextResponse.json(
          {
            error: autoVerifyPatch.summary,
            code: "KYC_AUTO_VERIFY_FAILED",
            docErrors: autoVerifyPatch.docErrors,
            autoVerify: autoVerifyPatch,
          },
          { status: 422 }
        );
      }

      updates.kyc_status = "submitted";
      updates.verified = false;
      updates.kyc_rejection_reason = null;
      updates.kyc_doc_errors = {};
      updates.kyc_auto_check = autoVerifyPatch;
      updates.kyc_submitted_at = nowIso;
      if (body.kyc_consent_accepted) {
        updates.kyc_consent_accepted = true;
        updates.kyc_consent_accepted_at = nowIso;
      }
    }
  }

  let newBankHash: string | null = null;
  if (typeof body.bank_account_holder === "string") {
    updates.bank_account_holder = encryptBankValue(body.bank_account_holder);
  }
  if (typeof body.bank_account_number === "string") {
    const cleanAcc = body.bank_account_number.replace(/\s+/g, "");
    if (cleanAcc && !cleanAcc.includes("•")) {
      const digitsOnly = cleanAcc.replace(/\D/g, "");
      if (digitsOnly.length < 6) {
        return NextResponse.json(
          { error: "Please enter a valid bank account number (min 6 digits)." },
          { status: 400 }
        );
      }
      updates.bank_account_number = encryptBankValue(digitsOnly);
      newBankHash = hashBankAccountNumber(digitsOnly);
      updates.bank_account_hash = newBankHash;
    }
  }
  if (typeof body.bank_ifsc === "string") {
    updates.bank_ifsc = encryptBankValue(body.bank_ifsc.trim().toUpperCase());
  }
  if (typeof body.bank_name === "string") {
    updates.bank_name = encryptBankValue(body.bank_name);
  }
  updates.upi_id = null;

  let { data: partner, error } = await supabase
    .from("delivery_partners")
    .update(updates)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  let schemaWarning = false;
  if (error && isMissingColumnError(error.message, error.code)) {
    schemaWarning = true;
    const pre014Updates = strip014Columns(updates);
    const retry014 = await supabase
      .from("delivery_partners")
      .update(pre014Updates)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();
    partner = retry014.data;
    error = retry014.error;

    if (error && isMissingColumnError(error.message, error.code)) {
      const baseUpdates = pickBase005Columns(updates);
      if (Object.keys(baseUpdates).length <= 1 && (body.bank_account_holder || body.aadhaar_front_url)) {
        return NextResponse.json(
          {
            error: "Please run supabase/migrations/007_zomato_dispatch.sql in Supabase SQL Editor to save bank & KYC fields.",
            migrationRequired: true,
          },
          { status: 503 }
        );
      }
      const retry = await supabase
        .from("delivery_partners")
        .update(baseUpdates)
        .eq("user_id", user.id)
        .select("*")
        .maybeSingle();
      partner = retry.data;
      error = retry.error;
    }
  }

  if (partner) {
    await syncSecurityProfileBestEffort(supabase, {
      userId: user.id,
      phone: typeof updates.phone === "string" ? updates.phone : existingPartner.phone,
      email: user.email,
      deviceFingerprintId: reqDeviceId || existingPartner.primary_device_id,
      bankAccountHash: newBankHash,
    });
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!partner) {
    return NextResponse.json({ error: "Partner profile not found" }, { status: 404 });
  }

  // Keep active order partner coordinates synced when GPS updates
  if (typeof updates.lat === "number" && typeof updates.lng === "number") {
    await supabase
      .from("orders")
      .update({
        partner_lat: updates.lat,
        partner_lng: updates.lng,
      })
      .eq("delivery_partner_id", partner.id)
      .in("delivery_status", ["assigned", "picked_up", "out_for_delivery"]);
  }

  if (partner && autoVerifyPatch) {
    await sendPartnerAppNotification(supabase, {
      target_user_id: user.id,
      title: "KYC Documents Auto-Verified ✓",
      message: `${partner.full_name || "Rider"}: Your updated KYC docs passed automated verification and are queued for Admin View-Only Approval.`,
      badge: "KYC_SUBMITTED",
      action_route: "/profile?panel=edit",
      cta_label: "View KYC Status",
    });
  }

  return NextResponse.json({
    partner: sanitizePartnerForClient(partner),
    autoVerify: autoVerifyPatch,
    schemaWarning,
  });
}
