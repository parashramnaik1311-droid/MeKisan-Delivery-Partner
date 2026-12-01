import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { haversineKm } from "@/lib/geo";
import type { AgroShop, DeliveryOrder, DeliveryPartner, OrderItem } from "@/lib/types";

interface RawOrderRow {
  id: string;
  order_code: string | null;
  farmer_user_id?: string | null;
  farmer_name: string | null;
  mobile: string | null;
  village: string | null;
  shop_id: string | null;
  items: OrderItem[] | null;
  total_amount: number | null;
  delivery_mode: "delivery" | "pickup";
  status: DeliveryOrder["status"];
  delivery_partner_id: string | null;
  delivery_status: DeliveryOrder["delivery_status"];
  delivery_fee: number | null;
  pickup_otp: string | null;
  delivery_otp: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  partner_lat: number | null;
  partner_lng: number | null;
  created_at: string;
  updated_at: string;
}

const ACTIVE_DELIVERY_STATUSES = [
  "ready_for_pickup",
  "assigned",
  "picked_up",
  "out_for_delivery",
] as const;

function isRealOrder(row: { order_code?: string | null }): boolean {
  const code = row.order_code?.trim().toUpperCase();
  return !code || !code.startsWith("ENQ-");
}

function getTodayStartIstIso(): string {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffsetMs);
  istDate.setUTCHours(0, 0, 0, 0);
  return new Date(istDate.getTime() - istOffsetMs).toISOString();
}

async function enrichOrders(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  rows: RawOrderRow[],
  partnerLat: number | null,
  partnerLng: number | null
): Promise<DeliveryOrder[]> {
  const cleanRows = rows.filter(isRealOrder);
  const shopIds = Array.from(
    new Set(cleanRows.map((r) => r.shop_id).filter((id): id is string => Boolean(id)))
  );

  const shopsMap = new Map<string, AgroShop>();
  if (shopIds.length > 0) {
    const { data: shops } = await supabase
      .from("agro_shops")
      .select(
        "id, owner_user_id, shop_name, owner_name, phone, whatsapp, address, village, taluka, district, lat, lng, verified, photos"
      )
      .in("id", shopIds);

    for (const shop of (shops ?? []) as AgroShop[]) {
      shopsMap.set(shop.id, shop);
    }
  }

  return cleanRows.map((row) => {
    const shop = row.shop_id ? shopsMap.get(row.shop_id) ?? null : null;
    const distanceKm = haversineKm(partnerLat, partnerLng, shop?.lat, shop?.lng);
    return {
      ...row,
      items: Array.isArray(row.items) ? row.items : [],
      delivery_fee: typeof row.delivery_fee === "number" ? row.delivery_fee : Number(row.delivery_fee ?? 40),
      total_amount: typeof row.total_amount === "number" ? row.total_amount : Number(row.total_amount ?? 0),
      shop,
      distance_km: distanceKm,
    };
  });
}

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr) {
    return NextResponse.json({ error: partnerErr.message }, { status: 500 });
  }

  if (!partner) {
    return NextResponse.json({
      partner: null,
      activeOrder: null,
      availableOrders: [],
      historyOrders: [],
      todayStats: { deliveries: 0, earnings: 0 },
    });
  }

  const p = partner as DeliveryPartner;
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "radar";
  const filter = searchParams.get("filter") || "all";

  // 1. Active order assigned to this partner
  const { data: activeRows, error: activeErr } = await supabase
    .from("orders")
    .select("*")
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", p.id)
    .in("delivery_status", [...ACTIVE_DELIVERY_STATUSES])
    .not("status", "in", "(cancelled,rejected,delivered)")
    .or("order_code.is.null,order_code.not.like.ENQ-%")
    .order("updated_at", { ascending: false })
    .limit(1);

  if (activeErr) {
    return NextResponse.json({ error: activeErr.message }, { status: 500 });
  }

  // 2. Available nearby orders (accepted by shop, unclaimed, not ENQ-%)
  const { data: availRows, error: availErr } = await supabase
    .from("orders")
    .select("*")
    .eq("delivery_mode", "delivery")
    .eq("status", "accepted")
    .is("delivery_partner_id", null)
    .or("order_code.is.null,order_code.not.like.ENQ-%")
    .order("created_at", { ascending: false })
    .limit(50);

  if (availErr) {
    return NextResponse.json({ error: availErr.message }, { status: 500 });
  }

  // 3. Today's stats for this partner
  const todayStartIso = getTodayStartIstIso();
  const { data: todayRows } = await supabase
    .from("orders")
    .select("id, order_code, delivery_fee, delivered_at, updated_at")
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", p.id)
    .or("delivery_status.eq.delivered,status.eq.delivered")
    .gte("updated_at", todayStartIso);

  const validTodayRows = (todayRows ?? []).filter((row) => {
    if (!isRealOrder(row)) return false;
    const refTime = row.delivered_at || row.updated_at;
    return refTime >= todayStartIso;
  });

  const todayStats = {
    deliveries: validTodayRows.length,
    earnings: validTodayRows.reduce(
      (sum, row) => sum + Number(row.delivery_fee ?? 40),
      0
    ),
  };

  // 4. Optional history list
  let historyOrders: DeliveryOrder[] = [];
  if (scope === "history") {
    let query = supabase
      .from("orders")
      .select("*")
      .eq("delivery_mode", "delivery")
      .eq("delivery_partner_id", p.id)
      .or("order_code.is.null,order_code.not.like.ENQ-%")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (filter === "active") {
      query = query.in("delivery_status", [...ACTIVE_DELIVERY_STATUSES]);
    } else if (filter === "completed") {
      query = query.or("delivery_status.eq.delivered,status.eq.delivered");
    }

    const { data: histRows, error: histErr } = await query;
    if (histErr) {
      return NextResponse.json({ error: histErr.message }, { status: 500 });
    }
    historyOrders = await enrichOrders(
      supabase,
      (histRows ?? []) as RawOrderRow[],
      p.lat,
      p.lng
    );
  }

  const enrichedActive = await enrichOrders(
    supabase,
    (activeRows ?? []) as RawOrderRow[],
    p.lat,
    p.lng
  );
  const enrichedAvailable = await enrichOrders(
    supabase,
    (availRows ?? []) as RawOrderRow[],
    p.lat,
    p.lng
  );

  // Sort available orders by distance ascending (nulls last), then newest first
  enrichedAvailable.sort((a, b) => {
    if (a.distance_km !== null && b.distance_km !== null) {
      if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
    } else if (a.distance_km !== null) {
      return -1;
    } else if (b.distance_km !== null) {
      return 1;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return NextResponse.json({
    partner: p,
    activeOrder: enrichedActive[0] ?? null,
    availableOrders: enrichedAvailable,
    historyOrders,
    todayStats,
  });
}

export async function PATCH(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: {
    orderId?: string;
    action?: "accept" | "pickup" | "out_for_delivery" | "deliver";
    otp?: string;
    lat?: number;
    lng?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { orderId, action, otp, lat, lng } = body;
  if (!orderId || !action) {
    return NextResponse.json(
      { error: "orderId and action are required" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr || !partner) {
    return NextResponse.json(
      { error: "Delivery partner profile not found" },
      { status: 404 }
    );
  }

  const p = partner as DeliveryPartner;
  const nowIso = new Date().toISOString();
  const partnerLat = typeof lat === "number" && Number.isFinite(lat) ? lat : p.lat;
  const partnerLng = typeof lng === "number" && Number.isFinite(lng) ? lng : p.lng;

  if (action === "accept") {
    // Prevent accepting a second simultaneous active order
    const { data: existingActive } = await supabase
      .from("orders")
      .select("id")
      .eq("delivery_partner_id", p.id)
      .in("delivery_status", [...ACTIVE_DELIVERY_STATUSES])
      .limit(1);

    if (existingActive && existingActive.length > 0) {
      return NextResponse.json(
        {
          error: "Complete your current active delivery first.",
          code: "ACTIVE_ORDER_EXISTS",
        },
        { status: 409 }
      );
    }

    // Atomic conditional claim: only succeeds if delivery_partner_id IS NULL
    const { data: claimed, error: claimErr } = await supabase
      .from("orders")
      .update({
        delivery_partner_id: p.id,
        delivery_status: "assigned",
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      })
      .eq("id", orderId)
      .eq("delivery_mode", "delivery")
      .eq("status", "accepted")
      .is("delivery_partner_id", null)
      .or("order_code.is.null,order_code.not.like.ENQ-%")
      .select("*")
      .maybeSingle();

    if (claimErr) {
      return NextResponse.json({ error: claimErr.message }, { status: 500 });
    }

    if (!claimed) {
      return NextResponse.json(
        {
          error: "Order was already claimed or is no longer available.",
          code: "ALREADY_CLAIMED",
        },
        { status: 409 }
      );
    }

    const enriched = await enrichOrders(supabase, [claimed as RawOrderRow], p.lat, p.lng);
    return NextResponse.json({ order: enriched[0] });
  }

  if (action === "pickup") {
    const { data: updated, error: updErr } = await supabase
      .from("orders")
      .update({
        delivery_status: "picked_up",
        picked_up_at: nowIso,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      })
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .in("delivery_status", ["assigned", "ready_for_pickup"])
      .select("*")
      .maybeSingle();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json(
        { error: "Order not found or invalid state transition for pickup" },
        { status: 409 }
      );
    }

    const enriched = await enrichOrders(supabase, [updated as RawOrderRow], p.lat, p.lng);
    return NextResponse.json({ order: enriched[0] });
  }

  if (action === "out_for_delivery") {
    const { data: updated, error: updErr } = await supabase
      .from("orders")
      .update({
        delivery_status: "out_for_delivery",
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      })
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .in("delivery_status", ["picked_up", "assigned"])
      .select("*")
      .maybeSingle();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json(
        { error: "Order not found or invalid state transition" },
        { status: 409 }
      );
    }

    const enriched = await enrichOrders(supabase, [updated as RawOrderRow], p.lat, p.lng);
    return NextResponse.json({ order: enriched[0] });
  }

  if (action === "deliver") {
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Assigned order not found" }, { status: 404 });
    }

    const requiredOtp = existing.delivery_otp ? String(existing.delivery_otp).trim() : "";
    if (requiredOtp && (otp || "").trim() !== requiredOtp) {
      return NextResponse.json(
        { error: "Invalid delivery OTP", code: "INVALID_OTP" },
        { status: 400 }
      );
    }

    const { data: delivered, error: delErr } = await supabase
      .from("orders")
      .update({
        delivery_status: "delivered",
        status: "delivered",
        delivered_at: nowIso,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      })
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .select("*")
      .maybeSingle();

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    const enriched = await enrichOrders(
      supabase,
      delivered ? [delivered as RawOrderRow] : [],
      p.lat,
      p.lng
    );
    return NextResponse.json({ order: enriched[0] ?? null });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
