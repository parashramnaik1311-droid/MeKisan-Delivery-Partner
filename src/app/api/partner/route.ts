import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { encryptBankValue, sanitizePartnerForClient } from "@/lib/crypto";
import type { VehicleType } from "@/lib/types";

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
  if (!aadhaarFrontUrl || !aadhaarBackUrl || !selfieUrl) {
    return NextResponse.json(
      { error: "Aadhaar front, Aadhaar back, and selfie photo are required" },
      { status: 400 }
    );
  }
  if (!acceptedTerms) {
    return NextResponse.json(
      { error: "Please accept Terms & Conditions, Privacy Policy, and Partner Rules" },
      { status: 400 }
    );
  }

  const profilePhoto =
    selfieUrl ||
    (typeof body.profile_photo === "string" && body.profile_photo.trim()
      ? body.profile_photo.trim()
      : ((user.user_metadata?.avatar_url as string | undefined) ?? null));

  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    user_id: user.id,
    full_name: fullName,
    phone,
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
    kyc_status: "submitted",
    bank_account_holder: encryptBankValue(bankAccountHolder),
    bank_account_number: encryptBankValue(bankAccountNumber),
    bank_ifsc: encryptBankValue(bankIfsc),
    bank_name: encryptBankValue(bankName),
    upi_id: null,
    accepted_terms: true,
    accepted_terms_at: nowIso,
    verified: true,
    updated_at: nowIso,
  };

  const supabase = getSupabaseAdminClient();
  let { data: partner, error } = await supabase
    .from("delivery_partners")
    .upsert(payload, { onConflict: "user_id" })
    .select("*")
    .single();

  let schemaWarning = false;
  if (error && isMissingColumnError(error.message, error.code) && !isMissingSchemaError(error.message)) {
    schemaWarning = true;
    const basePayload = pickBase005Columns(payload);
    const retry = await supabase
      .from("delivery_partners")
      .upsert(basePayload, { onConflict: "user_id" })
      .select("*")
      .single();
    partner = retry.data;
    error = retry.error;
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

  return NextResponse.json({ partner: sanitizePartnerForClient(partner), schemaWarning }, { status: 201 });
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

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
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

  if (typeof body.is_online === "boolean") {
    updates.is_online = body.is_online;
  }

  if (typeof body.aadhaar_front_url === "string" && body.aadhaar_front_url.trim()) {
    updates.aadhaar_front_url = body.aadhaar_front_url.trim();
    updates.kyc_status = "submitted";
  }

  if (typeof body.aadhaar_back_url === "string" && body.aadhaar_back_url.trim()) {
    updates.aadhaar_back_url = body.aadhaar_back_url.trim();
    updates.kyc_status = "submitted";
  }

  if (typeof body.selfie_url === "string" && body.selfie_url.trim()) {
    updates.selfie_url = body.selfie_url.trim();
    updates.profile_photo = body.selfie_url.trim();
    updates.kyc_status = "submitted";
  }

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
    }
  }
  if (typeof body.bank_ifsc === "string") {
    updates.bank_ifsc = encryptBankValue(body.bank_ifsc.trim().toUpperCase());
  }
  if (typeof body.bank_name === "string") {
    updates.bank_name = encryptBankValue(body.bank_name);
  }
  updates.upi_id = null;

  const supabase = getSupabaseAdminClient();
  let { data: partner, error } = await supabase
    .from("delivery_partners")
    .update(updates)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  let schemaWarning = false;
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
    schemaWarning = true;
    const retry = await supabase
      .from("delivery_partners")
      .update(baseUpdates)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();
    partner = retry.data;
    error = retry.error;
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

  return NextResponse.json({ partner: sanitizePartnerForClient(partner), schemaWarning });
}
