import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import type { VehicleType } from "@/lib/types";

const VALID_VEHICLES: VehicleType[] = ["bike", "scooter", "pickup", "tempo"];

function isMissingSchemaError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes("delivery_partners") &&
    (message.includes("does not exist") || message.includes("schema cache"))
  );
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
    partner: partner ?? null,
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

  if (!fullName || fullName.length < 2) {
    return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  }
  if (!/^\d{10}$/.test(phone)) {
    return NextResponse.json({ error: "Valid 10-digit mobile number is required" }, { status: 400 });
  }
  if (!VALID_VEHICLES.includes(vehicleType)) {
    return NextResponse.json({ error: "Invalid vehicle type" }, { status: 400 });
  }
  if (!vehicleNumber || vehicleNumber.length < 4) {
    return NextResponse.json({ error: "Vehicle number is required" }, { status: 400 });
  }
  if (!village || !district) {
    return NextResponse.json({ error: "Village and district are required" }, { status: 400 });
  }

  const profilePhoto =
    typeof body.profile_photo === "string" && body.profile_photo.trim()
      ? body.profile_photo.trim()
      : ((user.user_metadata?.avatar_url as string | undefined) ?? null);

  const supabase = getSupabaseAdminClient();
  const { data: partner, error } = await supabase
    .from("delivery_partners")
    .upsert(
      {
        user_id: user.id,
        full_name: fullName,
        phone,
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber,
        village,
        district,
        lat,
        lng,
        profile_photo: profilePhoto,
        verified: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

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

  return NextResponse.json({ partner }, { status: 201 });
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
      return NextResponse.json({ error: "Valid 10-digit mobile number is required" }, { status: 400 });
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
  }

  if (typeof body.lng === "number" && Number.isFinite(body.lng)) {
    updates.lng = body.lng;
  }

  if (typeof body.is_online === "boolean") {
    updates.is_online = body.is_online;
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error } = await supabase
    .from("delivery_partners")
    .update(updates)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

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

  return NextResponse.json({ partner });
}
