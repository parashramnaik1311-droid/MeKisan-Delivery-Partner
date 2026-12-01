import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import type { EarningsBreakdownItem, EarningsSummary } from "@/lib/types";

function getIstBoundaries() {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);

  const todayStartIst = new Date(istNow);
  todayStartIst.setUTCHours(0, 0, 0, 0);

  const weekStartIst = new Date(todayStartIst);
  weekStartIst.setUTCDate(weekStartIst.getUTCDate() - 6);

  return {
    todayStartMs: todayStartIst.getTime() - istOffsetMs,
    weekStartMs: weekStartIst.getTime() - istOffsetMs,
  };
}

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr) {
    return NextResponse.json({ error: partnerErr.message }, { status: 500 });
  }

  if (!partner) {
    const empty: EarningsSummary = {
      todayEarnings: 0,
      todayDeliveries: 0,
      weeklyEarnings: 0,
      weeklyDeliveries: 0,
      totalEarnings: 0,
      totalDeliveries: 0,
      breakdown: [],
    };
    return NextResponse.json(empty);
  }

  const { data: orders, error: ordersErr } = await supabase
    .from("orders")
    .select(
      "id, order_code, farmer_name, village, shop_id, delivery_fee, total_amount, delivered_at, updated_at, delivery_status, status"
    )
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", partner.id)
    .or("delivery_status.eq.delivered,status.eq.delivered")
    .or("order_code.is.null,order_code.not.like.ENQ-%")
    .order("delivered_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false });

  if (ordersErr) {
    return NextResponse.json({ error: ordersErr.message }, { status: 500 });
  }

  const realOrders = (orders ?? []).filter((o) => {
    const code = o.order_code?.trim().toUpperCase();
    return !code || !code.startsWith("ENQ-");
  });

  const shopIds = Array.from(
    new Set(realOrders.map((o) => o.shop_id).filter((id): id is string => Boolean(id)))
  );
  const shopNames = new Map<string, string>();
  if (shopIds.length > 0) {
    const { data: shops } = await supabase
      .from("agro_shops")
      .select("id, shop_name")
      .in("id", shopIds);
    for (const shop of shops ?? []) {
      shopNames.set(shop.id, shop.shop_name);
    }
  }

  const { todayStartMs, weekStartMs } = getIstBoundaries();
  let todayEarnings = 0;
  let todayDeliveries = 0;
  let weeklyEarnings = 0;
  let weeklyDeliveries = 0;
  let totalEarnings = 0;

  const breakdown: EarningsBreakdownItem[] = realOrders.map((row) => {
    const fee = Number(row.delivery_fee ?? 40);
    const ts = new Date(row.delivered_at || row.updated_at).getTime();

    totalEarnings += fee;
    if (ts >= weekStartMs) {
      weeklyEarnings += fee;
      weeklyDeliveries += 1;
    }
    if (ts >= todayStartMs) {
      todayEarnings += fee;
      todayDeliveries += 1;
    }

    return {
      id: row.id,
      order_code: row.order_code,
      farmer_name: row.farmer_name,
      village: row.village,
      shop_name: row.shop_id ? shopNames.get(row.shop_id) ?? null : null,
      delivery_fee: fee,
      total_amount: Number(row.total_amount ?? 0),
      delivered_at: row.delivered_at,
      updated_at: row.updated_at,
    };
  });

  const summary: EarningsSummary = {
    todayEarnings,
    todayDeliveries,
    weeklyEarnings,
    weeklyDeliveries,
    totalEarnings,
    totalDeliveries: realOrders.length,
    breakdown,
  };

  return NextResponse.json(summary);
}
