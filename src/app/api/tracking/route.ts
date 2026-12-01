import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get("orderId");
  if (!orderId) {
    return NextResponse.json({ error: "orderId is required" }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_code, delivery_status, partner_lat, partner_lng, picked_up_at, delivered_at, updated_at")
    .eq("id", orderId)
    .maybeSingle();

  const { data: events } = await supabase
    .from("order_tracking_events")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  return NextResponse.json({
    order: order ?? null,
    events: events ?? [],
  });
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: {
    orderId?: string;
    lat?: number;
    lng?: number;
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.orderId || typeof body.lat !== "number" || typeof body.lng !== "number") {
    return NextResponse.json(
      { error: "orderId, lat, and lng are required" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner } = await supabase
    .from("delivery_partners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!partner) {
    return NextResponse.json({ error: "Partner not found" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const { data: order } = await supabase
    .from("orders")
    .update({
      partner_lat: body.lat,
      partner_lng: body.lng,
      updated_at: nowIso,
    })
    .eq("id", body.orderId)
    .eq("delivery_partner_id", partner.id)
    .select("id, delivery_status")
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Assigned order not found" }, { status: 404 });
  }

  try {
    await supabase.from("order_tracking_events").insert({
      order_id: body.orderId,
      partner_id: partner.id,
      status: order.delivery_status || "gps_ping",
      lat: body.lat,
      lng: body.lng,
      note: body.note || "Live GPS location updated",
    });
  } catch {
    // Non-fatal if tracking table migration hasn't run yet
  }

  return NextResponse.json({ ok: true, lat: body.lat, lng: body.lng, updatedAt: nowIso });
}
