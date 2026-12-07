import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { haversineKm, haversineMeters } from "@/lib/geo";
import { sanitizePartnerForClient } from "@/lib/crypto";
import { validateRiderOrderAssignment } from "@/lib/antiFraud";
import { checkPartnerSuspension } from "@/lib/suspensionCheck";
import {
  calculateIncentiveSlabs,
  calculatePartnerPayout,
  computeCodWalletState,
} from "@/lib/payoutAndCod";
import { reconcileAndComputePartnerReferralBonuses } from "@/lib/referral";
import type {
  AgroShop,
  DeliveryOrder,
  DeliveryPartner,
  OrderItem,
  OrderTrackingEvent,
} from "@/lib/types";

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
  payment_collected?: boolean;
  payment_method?: string | null;
  payment_status?: string | null;
  payment_collected_at?: string | null;
  payment_reference?: string | null;
  razorpay_qr_id?: string | null;
  razorpay_qr_image_url?: string | null;
  razorpay_qr_expires_at?: string | null;
  razorpay_payment_id?: string | null;
  otp_verified?: boolean;
  otp_verified_at?: string | null;
  offered_partner_id?: string | null;
  offer_expires_at?: string | null;
  declined_partner_ids?: string[] | null;
  search_radius_m?: number | null;
  buyer_lat?: number | null;
  buyer_lng?: number | null;
  distance_km?: number | null;
  partner_base_pay?: number | null;
  partner_distance_pay?: number | null;
  partner_surge_pay?: number | null;
  partner_first_mile_km?: number | null;
  partner_last_mile_km?: number | null;
  partner_total_payout?: number | null;
  created_at: string;
  updated_at: string;
}

const CONCENTRIC_RINGS_METERS = [100, 200, 300, 500, 1000] as const;
const OFFER_TTL_MS = 35 * 1000;

// In-memory process mirror so dispatch & OTP->QR gate work seamlessly even before SQL 006/007 runs
type GlobalDispatchState = {
  declined: Map<string, string[]>;
  offers: Map<string, { partnerId: string; expiresAt: number; radiusM: number }>;
  otpVerified: Set<string>;
  paidOrders: Set<string>;
};

const g = globalThis as unknown as { __mkDispatchState?: GlobalDispatchState };
if (!g.__mkDispatchState) {
  g.__mkDispatchState = {
    declined: new Map(),
    offers: new Map(),
    otpVerified: new Set(),
    paidOrders: new Set(),
  };
}
const dispatchMem = g.__mkDispatchState;

function jsonNoStore(data: unknown, init?: ResponseInit) {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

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

async function logTrackingEvent(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  params: {
    orderId: string;
    partnerId: string;
    status: string;
    lat: number | null;
    lng: number | null;
    note: string;
  }
) {
  try {
    await supabase.from("order_tracking_events").insert({
      order_id: params.orderId,
      partner_id: params.partnerId,
      status: params.status,
      lat: params.lat,
      lng: params.lng,
      note: params.note,
    });
  } catch {
    // Non-fatal if migration 006/007 is not applied yet
  }
}

async function safeUpdateOrder(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  orderId: string,
  primaryPatch: Record<string, unknown>,
  fallback005Patch: Record<string, unknown>,
  extraFilters?: (q: ReturnType<ReturnType<typeof getSupabaseAdminClient>["from"]>) => unknown
) {
  void extraFilters;
  const first = await supabase
    .from("orders")
    .update(primaryPatch)
    .eq("id", orderId)
    .select("*")
    .maybeSingle();

  if (!first.error) return first;

  const msg = (first.error.message || "").toLowerCase();
  if (
    first.error.code === "PGRST204" ||
    first.error.code === "42703" ||
    msg.includes("schema cache") ||
    msg.includes("does not exist")
  ) {
    return supabase
      .from("orders")
      .update(fallback005Patch)
      .eq("id", orderId)
      .select("*")
      .maybeSingle();
  }
  return first;
}

async function enrichOrders(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  rows: RawOrderRow[],
  partnerLat: number | null,
  partnerLng: number | null,
  includeTracking = false
): Promise<DeliveryOrder[]> {
  const cleanRows = rows.filter(isRealOrder);
  const shopIds = Array.from(
    new Set(cleanRows.map((r) => r.shop_id).filter((id): id is string => Boolean(id)))
  );

  const shopsMap = new Map<string, AgroShop>();
  if (shopIds.length > 0) {
    const firstShopsRes = await supabase
      .from("agro_shops")
      .select(
        "id, owner_user_id, shop_name, owner_name, phone, whatsapp, address, village, taluka, district, lat, lng, verified"
      )
      .in("id", shopIds);

    let shops = firstShopsRes.data;
    if (firstShopsRes.error || !shops) {
      const retry = await supabase
        .from("agro_shops")
        .select("id, shop_name, owner_name, phone, address, village, district, lat, lng, verified")
        .in("id", shopIds);
      shops = retry.data as typeof shops;
    }

    for (const shop of (shops ?? []) as AgroShop[]) {
      shopsMap.set(shop.id, shop);
    }
  }

  const trackingMap = new Map<string, OrderTrackingEvent[]>();
  if (includeTracking && cleanRows.length > 0) {
    const orderIds = cleanRows.map((r) => r.id);
    const { data: events, error: trErr } = await supabase
      .from("order_tracking_events")
      .select("*")
      .in("order_id", orderIds)
      .order("created_at", { ascending: true });

    if (!trErr && events) {
      for (const ev of events as OrderTrackingEvent[]) {
        const list = trackingMap.get(ev.order_id) ?? [];
        list.push(ev);
        trackingMap.set(ev.order_id, list);
      }
    }
  }

  return cleanRows.map((row) => {
    const shop = row.shop_id ? shopsMap.get(row.shop_id) ?? null : null;
    const distanceKm = haversineKm(partnerLat, partnerLng, shop?.lat, shop?.lng);
    const distanceMeters = haversineMeters(partnerLat, partnerLng, shop?.lat, shop?.lng);
    const events = trackingMap.get(row.id) ?? [];
    const memOtp = dispatchMem.otpVerified.has(row.id) || events.some((e) => e.status === "otp_verified");
    const memPaid = dispatchMem.paidOrders.has(row.id) || events.some((e) => e.status === "payment_collected");
    const rawFee =
      typeof row.delivery_fee === "number" ? row.delivery_fee : Number(row.delivery_fee ?? 20);
    const payoutBreakdown = calculatePartnerPayout({
      partnerLat,
      partnerLng,
      shopLat: shop?.lat,
      shopLng: shop?.lng,
      buyerLat: row.buyer_lat,
      buyerLng: row.buyer_lng,
      orderDistanceKm: row.distance_km,
      orderTotalAmount: row.total_amount,
      legacyDeliveryFee: rawFee,
      createdAt: row.created_at,
      storedBreakdown: {
        partner_base_pay: row.partner_base_pay,
        partner_distance_pay: row.partner_distance_pay,
        partner_surge_pay: row.partner_surge_pay,
        partner_first_mile_km: row.partner_first_mile_km,
        partner_last_mile_km: row.partner_last_mile_km,
        partner_total_payout: row.partner_total_payout,
      },
    });
    const companyFee = Math.round(rawFee * 0.25);
    const partnerEarning = payoutBreakdown.total_payout;

    return {
      ...row,
      items: Array.isArray(row.items) ? row.items : [],
      delivery_fee: rawFee,
      company_fee: companyFee,
      partner_earning: partnerEarning,
      payout_breakdown: payoutBreakdown,
      total_amount:
        typeof row.total_amount === "number"
          ? row.total_amount
          : Number(row.total_amount ?? 0),
      otp_verified: Boolean(row.otp_verified) || memOtp,
      payment_collected:
        Boolean(row.payment_collected) ||
        String(row.payment_status || "").toUpperCase() === "PAID" ||
        memPaid,
      payment_status:
        String(row.payment_status || "").toUpperCase() === "PAID" ||
        Boolean(row.payment_collected) ||
        memPaid
          ? "PAID"
          : String(row.payment_status || "PENDING"),
      shop,
      distance_km: distanceKm,
      distance_meters: distanceMeters,
      tracking_events: events,
    };
  });
}

/**
 * Concentric radius dispatch: 100m -> 200m -> 300m -> 500m -> 1km around Shop,
 * prioritizing partners with the best delivery background score.
 * If top partner rejects or offer expires (35s), automatically cascades to next partner until accepted.
 */
async function assignConcentricDispatch(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  orders: DeliveryOrder[],
  currentPartner: DeliveryPartner
): Promise<DeliveryOrder[]> {
  if (orders.length === 0) return [];

  const { data: onlinePartners } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("is_online", true)
    .eq("verified", true);

  const onlineList = ((onlinePartners ?? []) as DeliveryPartner[]).filter(
    (cp) => String(cp.kyc_status || "").toLowerCase() === "verified"
  );
  const onlineById = new Map(onlineList.map((p) => [p.id, p]));
  if (
    !onlineById.has(currentPartner.id) &&
    currentPartner.is_online &&
    String(currentPartner.kyc_status || "").toLowerCase() === "verified"
  ) {
    onlineById.set(currentPartner.id, currentPartner);
    onlineList.push(currentPartner);
  }

  // Compute delivery background score per partner from real delivered orders
  const { data: deliveredRows } = await supabase
    .from("orders")
    .select("delivery_partner_id")
    .eq("delivery_mode", "delivery")
    .or("delivery_status.eq.delivered,status.eq.delivered")
    .not("delivery_partner_id", "is", null);

  const completedCounts = new Map<string, number>();
  for (const r of deliveredRows ?? []) {
    const pid = r.delivery_partner_id as string;
    if (pid) completedCounts.set(pid, (completedCounts.get(pid) ?? 0) + 1);
  }

  const getBgScore = (partner: DeliveryPartner) => {
    const completed = Math.max(
      partner.completed_deliveries ?? 0,
      completedCounts.get(partner.id) ?? 0
    );
    const declined = partner.declined_offers ?? 0;
    const kycBonus = partner.kyc_status === "verified" ? 15 : 5;
    const ratingBonus = Number(partner.rating_score ?? 5) * 4;
    return completed * 12 + kycBonus + ratingBonus - declined * 5;
  };

  const nowMs = Date.now();
  const visibleToCurrentPartner: DeliveryOrder[] = [];

  for (const ord of orders) {
    const dbDeclined = Array.isArray(ord.declined_partner_ids) ? ord.declined_partner_ids : [];
    const memDeclined = dispatchMem.declined.get(ord.id) ?? [];
    const declinedSet = new Set<string>([...dbDeclined, ...memDeclined]);

    // If current partner declined this order, hide from them
    if (declinedSet.has(currentPartner.id)) {
      continue;
    }

    const memOffer = dispatchMem.offers.get(ord.id);
    const dbOfferPartner = ord.offered_partner_id || null;
    const dbOfferExpMs = ord.offer_expires_at ? new Date(ord.offer_expires_at).getTime() : 0;

    let activeOfferPartnerId = dbOfferPartner || memOffer?.partnerId || null;
    let activeOfferExpires = dbOfferExpMs || memOffer?.expiresAt || 0;
    let chosenRadiusM = ord.search_radius_m || memOffer?.radiusM || 100;

    // Check if existing offer is expired, declined, or partner went offline
    const offerStillValid =
      activeOfferPartnerId &&
      activeOfferExpires > nowMs &&
      onlineById.has(activeOfferPartnerId) &&
      !declinedSet.has(activeOfferPartnerId);

    if (!offerStillValid) {
      const shopLat = ord.shop?.lat;
      const shopLng = ord.shop?.lng;

      // Build candidate pool with exact shop-to-partner distance in meters
      const scoredCandidates = onlineList
        .filter((p) => !declinedSet.has(p.id))
        .map((p) => {
          const distM = haversineMeters(p.lat, p.lng, shopLat, shopLng);
          return {
            partner: p,
            distM: distM ?? 999999,
            bgScore: getBgScore(p),
          };
        });

      let chosenCandidate: (typeof scoredCandidates)[number] | null = null;
      chosenRadiusM = 1000;

      // Concentric check: 100m -> 200m -> 300m -> 500m -> 1000m (1km)
      for (const ringM of CONCENTRIC_RINGS_METERS) {
        const inRing = scoredCandidates.filter((c) => c.distM <= ringM);
        if (inRing.length > 0) {
          inRing.sort((a, b) => {
            if (b.bgScore !== a.bgScore) return b.bgScore - a.bgScore;
            return a.distM - b.distM;
          });
          chosenCandidate = inRing[0];
          chosenRadiusM = ringM;
          break;
        }
      }

      // If no active partner exists within 1km yet, pick closest good-background partner overall so order is never stranded
      if (!chosenCandidate && scoredCandidates.length > 0) {
        scoredCandidates.sort((a, b) => {
          const aNearby = a.distM <= 5000 ? 1 : 0;
          const bNearby = b.distM <= 5000 ? 1 : 0;
          if (bNearby !== aNearby) return bNearby - aNearby;
          if (b.bgScore !== a.bgScore) return b.bgScore - a.bgScore;
          return a.distM - b.distM;
        });
        chosenCandidate = scoredCandidates[0];
        chosenRadiusM = Math.max(1000, Math.min(25000, chosenCandidate.distM));
      }

      if (chosenCandidate) {
        activeOfferPartnerId = chosenCandidate.partner.id;
        activeOfferExpires = nowMs + OFFER_TTL_MS;
        dispatchMem.offers.set(ord.id, {
          partnerId: activeOfferPartnerId,
          expiresAt: activeOfferExpires,
          radiusM: chosenRadiusM,
        });

        try {
          await supabase
            .from("orders")
            .update({
              offered_partner_id: activeOfferPartnerId,
              offer_expires_at: new Date(activeOfferExpires).toISOString(),
              search_radius_m: chosenRadiusM,
            })
            .eq("id", ord.id);
        } catch {}
      }
    }

    // Always show non-declined available orders on partner's Radar so an active order is never hidden
    // (while still marking offered_partner_id for priority incoming popup alerts)
    visibleToCurrentPartner.push({
      ...ord,
      offered_partner_id: activeOfferPartnerId,
      offer_expires_at: activeOfferExpires ? new Date(activeOfferExpires).toISOString() : null,
      search_radius_m: chosenRadiusM,
    });
  }

  return visibleToCurrentPartner;
}

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return jsonNoStore({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr) {
    return jsonNoStore({ error: partnerErr.message }, { status: 500 });
  }

  if (!partner) {
    return jsonNoStore({
      partner: null,
      activeOrder: null,
      activeOrders: [],
      availableOrders: [],
      historyOrders: [],
      todayStats: { deliveries: 0, earnings: 0 },
    });
  }

  const p = partner as DeliveryPartner;
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "radar";
  const filter = searchParams.get("filter") || "all";
  const orderCodeLookup = searchParams.get("orderCode")?.trim();

  if (orderCodeLookup) {
    if (orderCodeLookup.toUpperCase().startsWith("ENQ-")) {
      return jsonNoStore({ order: null });
    }
    const { data: matchedRows } = await supabase
      .from("orders")
      .select("*")
      .ilike("order_code", orderCodeLookup)
      .eq("delivery_mode", "delivery")
      .or("order_code.is.null,order_code.not.like.ENQ-%")
      .limit(1);

    const enriched = await enrichOrders(
      supabase,
      (matchedRows ?? []) as RawOrderRow[],
      p.lat,
      p.lng,
      true
    );
    return jsonNoStore({ order: enriched[0] ?? null });
  }

  // 1. ALL active orders assigned to this partner (separate flow per order, shown in Radar & Orders tab)
  const { data: activeRowsRaw, error: activeErr } = await supabase
    .from("orders")
    .select("*")
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", p.id)
    .or("order_code.is.null,order_code.not.like.ENQ-%")
    .order("updated_at", { ascending: false })
    .limit(30);

  if (activeErr) {
    return jsonNoStore({ error: activeErr.message }, { status: 500 });
  }

  const activeRows = (activeRowsRaw ?? []).filter(
    (row) =>
      row.status !== "cancelled" &&
      row.status !== "rejected" &&
      row.status !== "delivered" &&
      row.delivery_status !== "delivered"
  );

  // 2. Available nearby orders (accepted by shop or ready_for_pickup, unclaimed, not ENQ-%)
  const { data: availRowsRaw, error: availErr } = await supabase
    .from("orders")
    .select("*")
    .eq("delivery_mode", "delivery")
    .is("delivery_partner_id", null)
    .or("order_code.is.null,order_code.not.like.ENQ-%")
    .order("created_at", { ascending: false })
    .limit(60);

  if (availErr) {
    return jsonNoStore({ error: availErr.message }, { status: 500 });
  }

  const availRows = (availRowsRaw ?? []).filter(
    (row) =>
      (row.status === "accepted" || row.delivery_status === "ready_for_pickup") &&
      row.status !== "cancelled" &&
      row.status !== "rejected" &&
      row.status !== "delivered" &&
      row.delivery_status !== "delivered"
  );

  // 3. Today's stats for this partner + COD Floating Cash Wallet
  const todayStartIso = getTodayStartIstIso();
  const [{ data: todayRows }, codWallet] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("delivery_mode", "delivery")
      .eq("delivery_partner_id", p.id)
      .or("delivery_status.eq.delivered,status.eq.delivered")
      .gte("updated_at", todayStartIso),
    computeCodWalletState(supabase, p),
  ]);

  const validTodayRows = (todayRows ?? []).filter((row) => {
    if (!isRealOrder(row)) return false;
    const refTime = row.delivered_at || row.updated_at;
    return refTime >= todayStartIso;
  });

  const enrichedTodayRows = await enrichOrders(
    supabase,
    validTodayRows as RawOrderRow[],
    p.lat,
    p.lng,
    false
  );
  const todaySlabStats = calculateIncentiveSlabs(enrichedTodayRows);
  const todayOrderPay = enrichedTodayRows.reduce(
    (sum, r) => sum + Number(r.partner_earning ?? 0),
    0
  );
  const partnerRefSummary = await reconcileAndComputePartnerReferralBonuses(supabase, p);

  const todayStats = {
    deliveries: enrichedTodayRows.length,
    earnings: todayOrderPay + todaySlabStats.todayBonusEarned + partnerRefSummary.todayBonus,
  };

  // 4. Optional history list
  let historyOrders: DeliveryOrder[] = [];
  if (scope === "history") {
    const { data: histRows, error: histErr } = await supabase
      .from("orders")
      .select("*")
      .eq("delivery_mode", "delivery")
      .eq("delivery_partner_id", p.id)
      .or("order_code.is.null,order_code.not.like.ENQ-%")
      .order("updated_at", { ascending: false })
      .limit(100);

    if (histErr) {
      return jsonNoStore({ error: histErr.message }, { status: 500 });
    }

    const filteredHistRows = (histRows ?? []).filter((r) => {
      const isCancelledOrRejected =
        r.status === "cancelled" || r.status === "rejected";
      const isDelivered =
        !isCancelledOrRejected &&
        (r.delivery_status === "delivered" || r.status === "delivered");
      if (filter === "active") {
        return !isCancelledOrRejected && !isDelivered;
      }
      if (filter === "completed") {
        return isDelivered;
      }
      return true;
    });

    historyOrders = await enrichOrders(
      supabase,
      filteredHistRows as RawOrderRow[],
      p.lat,
      p.lng,
      true
    );
  }

  const enrichedActive = await enrichOrders(
    supabase,
    (activeRows ?? []) as RawOrderRow[],
    p.lat,
    p.lng,
    true
  );
  const enrichedAvailableRaw = await enrichOrders(
    supabase,
    (availRows ?? []) as RawOrderRow[],
    p.lat,
    p.lng,
    false
  );

  const isKycVerified =
    String(p.kyc_status || "").toLowerCase() === "verified" && p.verified !== false;
  const selfieRequired = (p.deliveries_since_selfie ?? 0) >= 5;

  // When COD float limit is exceeded, pause new COD assignments (allow prepaid orders only)
  const filteredAvailForCod = codWallet.isLimitExceeded
    ? enrichedAvailableRaw.filter(
        (o) =>
          (Boolean(o.payment_collected) || String(o.payment_status || "").toUpperCase() === "PAID") &&
          o.payment_method !== "cash" &&
          o.payment_method !== "cod" &&
          o.payment_method !== "COD_CASH"
      )
    : enrichedAvailableRaw;

  // Run Concentric Ring Dispatch ONLY if online, KYC verified, and selfie check passed
  const dispatchedOrders =
    p.is_online && isKycVerified && !selfieRequired
      ? await assignConcentricDispatch(supabase, filteredAvailForCod, p)
      : [];

  dispatchedOrders.sort((a, b) => {
    if (a.distance_km !== null && b.distance_km !== null) {
      if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
    } else if (a.distance_km !== null) {
      return -1;
    } else if (b.distance_km !== null) {
      return 1;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return jsonNoStore({
    partner: sanitizePartnerForClient(p),
    activeOrder: enrichedActive[0] ?? null,
    activeOrders: enrichedActive,
    availableOrders: dispatchedOrders,
    waitingAvailableCount: availRows.length,
    historyOrders,
    todayStats,
    codWallet,
    kycPendingApproval: !isKycVerified,
    selfieRequired,
  });
}

export async function PATCH(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return jsonNoStore({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: {
    orderId?: string;
    action?:
      | "accept"
      | "decline"
      | "cancel"
      | "pickup"
      | "out_for_delivery"
      | "verify_otp"
      | "collect_payment"
      | "deliver"
      | "update_status";
    targetStatus?:
      | "assigned"
      | "picked_up"
      | "out_for_delivery"
      | "delivered"
      | "cancelled";
    otp?: string;
    orderCode?: string;
    cancelReason?: string;
    validReasonCode?: string;
    pickupPhotoUrl?: string;
    dropPhotoUrl?: string;
    device_fingerprint_id?: string;
    lat?: number;
    lng?: number;
    paymentMethod?: "upi_qr" | "cash";
    paymentReference?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonNoStore({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { orderId, action, otp, orderCode, lat, lng } = body;
  if (!orderId || !action) {
    return jsonNoStore(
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
    return jsonNoStore(
      { error: "Delivery partner profile not found" },
      { status: 404 }
    );
  }

  const p = partner as DeliveryPartner;
  if (action !== "cancel") {
    const susp = checkPartnerSuspension({
      user,
      partner: p as DeliveryPartner & {
        fraud_strike_count?: number;
        blocked_until?: string;
        is_permanently_blocked?: boolean;
        suspension_reason?: string;
      },
    });
    if (susp.blocked) return susp.response!;
  }
  const nowIso = new Date().toISOString();
  const partnerLat = typeof lat === "number" && Number.isFinite(lat) ? lat : p.lat;
  const partnerLng = typeof lng === "number" && Number.isFinite(lng) ? lng : p.lng;

  if (action === "cancel") {
    const reason = String(body.cancelReason || "").trim();
    if (!reason || reason.length < 3) {
      return jsonNoStore(
        { error: "Cancellation reason is mandatory.", code: "REASON_REQUIRED" },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (!existing) {
      return jsonNoStore({ error: "Assigned order not found" }, { status: 404 });
    }
    if (existing.status === "delivered" || existing.delivery_status === "delivered") {
      return jsonNoStore({ error: "Delivered order cannot be cancelled" }, { status: 409 });
    }

    const { data: cancelled, error: cancelErr } = await safeUpdateOrder(
      supabase,
      orderId,
      {
        status: "cancelled",
        cancel_reason: reason,
        cancelled_by: "partner",
        cancelled_at: nowIso,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      },
      {
        status: "cancelled",
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      }
    );

    if (cancelErr) {
      return jsonNoStore({ error: cancelErr.message }, { status: 500 });
    }

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "cancelled",
      lat: partnerLat,
      lng: partnerLng,
      note: `Cancelled by partner (${p.full_name}): ${reason}`,
    });

    // Automated warning / penalty if cancelled after accepting without a valid operational reason
    const VALID_NO_PENALTY_CODES = new Set([
      "CUSTOMER_REFUSED",
      "CUSTOMER_UNREACHABLE",
      "INVALID_ADDRESS",
      "SHOP_CLOSED",
      "PAYMENT_REFUSED",
    ]);
    const reasonCode = String(body.validReasonCode || "").trim().toUpperCase();
    let penaltyApplied = false;
    if (!VALID_NO_PENALTY_CODES.has(reasonCode)) {
      penaltyApplied = true;
      const nextCancelCount = (p.cancel_count ?? 0) + 1;
      const nextWarnings = (p.penalty_warnings ?? 0) + 1;
      const fineAmount = (p.penalty_warnings ?? 0) >= 1 ? 50 : 0;
      try {
        await supabase
          .from("delivery_partners")
          .update({
            cancel_count: nextCancelCount,
            penalty_warnings: nextWarnings,
          })
          .eq("id", p.id);
      } catch {}
      try {
        await supabase.from("partner_penalties").insert({
          partner_id: p.id,
          order_id: orderId,
          reason,
          penalty_amount: fineAmount,
          warning_only: fineAmount === 0,
        });
      } catch {}
    }

    return jsonNoStore({ ok: true, order: cancelled, penaltyApplied });
  }

  if (action === "decline") {
    const existingMem = dispatchMem.declined.get(orderId) ?? [];
    if (!existingMem.includes(p.id)) {
      dispatchMem.declined.set(orderId, [...existingMem, p.id]);
    }
    dispatchMem.offers.delete(orderId);

    try {
      const { data: curOrd } = await supabase
        .from("orders")
        .select("declined_partner_ids")
        .eq("id", orderId)
        .maybeSingle();
      const dbList = Array.isArray(curOrd?.declined_partner_ids)
        ? (curOrd.declined_partner_ids as string[])
        : [];
      const merged = Array.from(new Set([...dbList, p.id]));
      await supabase
        .from("orders")
        .update({
          declined_partner_ids: merged,
          offered_partner_id: null,
          offer_expires_at: null,
          updated_at: nowIso,
        })
        .eq("id", orderId);
      await supabase
        .from("delivery_partners")
        .update({ declined_offers: (p.declined_offers ?? 0) + 1 })
        .eq("id", p.id);
    } catch {}

    return jsonNoStore({ ok: true, declined: true });
  }

  if (action === "accept") {
    const isKycVerified =
      String(p.kyc_status || "").toLowerCase() === "verified" && p.verified !== false;
    if (!isKycVerified) {
      return jsonNoStore(
        {
          error: "Your KYC must be VERIFIED by Admin before accepting orders.",
          code: "KYC_NOT_VERIFIED",
        },
        { status: 403 }
      );
    }

    const reqDeviceId = String(
      body.device_fingerprint_id || request.headers.get("x-device-id") || ""
    ).trim();
    if (p.primary_device_id && reqDeviceId && p.primary_device_id !== reqDeviceId) {
      try {
        await supabase.from("admin_fraud_alerts").insert({
          order_id: orderId,
          alert_type: "DEVICE_MISMATCH",
          severity: "high",
          rider_id: p.id,
          matched_identifiers: [`device:${reqDeviceId}`],
          details: `Rider ${p.full_name} attempted to accept order from unregistered device (${reqDeviceId}).`,
        });
      } catch {}
      return jsonNoStore(
        {
          error: "Account locked to your primary registered device. Proxy access blocked.",
          code: "DEVICE_LOCK_MISMATCH",
        },
        { status: 403 }
      );
    }

    if ((p.deliveries_since_selfie ?? 0) >= 5) {
      return jsonNoStore(
        {
          error: "5 deliveries completed! Complete a quick live selfie check before accepting the next order.",
          code: "LIVE_SELFIE_REQUIRED",
        },
        { status: 403 }
      );
    }

    const codWalletCheck = await computeCodWalletState(supabase, p);
    if (codWalletCheck.isLimitExceeded) {
      const { data: ordPay } = await supabase
        .from("orders")
        .select("payment_collected, payment_method, payment_status")
        .eq("id", orderId)
        .maybeSingle();
      const isCodOrder =
        (!ordPay?.payment_collected && String(ordPay?.payment_status || "").toUpperCase() !== "PAID") ||
        ordPay?.payment_method === "cash" ||
        ordPay?.payment_method === "cod" ||
        ordPay?.payment_method === "COD_CASH";
      if (isCodOrder) {
        return jsonNoStore(
          {
            error: `COD Cash Limit reached (₹${codWalletCheck.payableToCompany} / ₹${codWalletCheck.codCashLimit}). New COD orders paused — settle via UPI / Bank Transfer to unlock.`,
            code: "COD_LIMIT_EXCEEDED",
            codWallet: codWalletCheck,
          },
          { status: 403 }
        );
      }
    }

    // Critical Anti-Fraud & Same-User / Linked Identifier / GPS Proximity Validation
    const fraudCheck = await validateRiderOrderAssignment(supabase, {
      orderId,
      partner: p,
      requestDeviceId: reqDeviceId,
    });
    if (!fraudCheck.allowed) {
      return jsonNoStore(
        {
          error: fraudCheck.reason || "Order assignment rejected by Anti-Fraud rules.",
          code: fraudCheck.code || "ANTI_FRAUD_COLLUSION_BLOCKED",
          matchedIdentifiers: fraudCheck.matchedIdentifiers,
        },
        { status: 403 }
      );
    }

    const primaryClaim: Record<string, unknown> = {
      delivery_partner_id: p.id,
      delivery_status: "assigned",
      partner_lat: partnerLat,
      partner_lng: partnerLng,
      offered_partner_id: p.id,
      updated_at: nowIso,
      ...(fraudCheck.fraudFlagged
        ? {
            fraud_flagged: true,
            payout_hold: true,
            fraud_reason: fraudCheck.fraudReason,
          }
        : {}),
    };
    const fallbackClaim = {
      delivery_partner_id: p.id,
      delivery_status: "assigned",
      partner_lat: partnerLat,
      partner_lng: partnerLng,
      updated_at: nowIso,
    };

    let { data: claimed, error: claimErr } = await supabase
      .from("orders")
      .update(primaryClaim)
      .eq("id", orderId)
      .eq("delivery_mode", "delivery")
      .eq("status", "accepted")
      .is("delivery_partner_id", null)
      .or("order_code.is.null,order_code.not.like.ENQ-%")
      .select("*")
      .maybeSingle();

    if (claimErr && (claimErr.code === "PGRST204" || claimErr.message?.includes("schema cache"))) {
      const retry = await supabase
        .from("orders")
        .update(fallbackClaim)
        .eq("id", orderId)
        .eq("delivery_mode", "delivery")
        .eq("status", "accepted")
        .is("delivery_partner_id", null)
        .or("order_code.is.null,order_code.not.like.ENQ-%")
        .select("*")
        .maybeSingle();
      claimed = retry.data;
      claimErr = retry.error;
    }

    if (claimErr) {
      return jsonNoStore({ error: claimErr.message }, { status: 500 });
    }

    if (!claimed) {
      return jsonNoStore(
        {
          error: "Order was already claimed or is no longer available.",
          code: "ALREADY_CLAIMED",
        },
        { status: 409 }
      );
    }

    dispatchMem.offers.delete(orderId);
    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "assigned",
      lat: partnerLat,
      lng: partnerLng,
      note: `Accepted by ${p.full_name}`,
    });

    const enriched = await enrichOrders(
      supabase,
      [claimed as RawOrderRow],
      p.lat,
      p.lng,
      true
    );
    return jsonNoStore({ order: enriched[0] });
  }

  if (action === "pickup") {
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .in("delivery_status", ["assigned", "ready_for_pickup"])
      .maybeSingle();

    if (fetchErr) return jsonNoStore({ error: fetchErr.message }, { status: 500 });
    if (!existing) {
      return jsonNoStore(
        { error: "Order not found or invalid state transition for pickup" },
        { status: 409 }
      );
    }

    const inputPickupOtp = String(otp || "").trim();
    const requiredPickupOtp = existing.pickup_otp ? String(existing.pickup_otp).trim() : "";
    if (requiredPickupOtp && inputPickupOtp !== requiredPickupOtp) {
      return jsonNoStore(
        {
          error: "Invalid Seller Pickup OTP. Ask the Agro Shop for the 4-digit Pickup OTP.",
          code: "INVALID_PICKUP_OTP",
        },
        { status: 400 }
      );
    }

    const pickupPhotoUrl = String(body.pickupPhotoUrl || "").trim();
    if (
      !pickupPhotoUrl ||
      (!pickupPhotoUrl.startsWith("data:image/") && !pickupPhotoUrl.startsWith("http"))
    ) {
      return jsonNoStore(
        {
          error: "Mandatory parcel pickup photo proof is required before leaving shop.",
          code: "PICKUP_PHOTO_REQUIRED",
        },
        { status: 400 }
      );
    }

    const { data: updated, error: updErr } = await safeUpdateOrder(
      supabase,
      orderId,
      {
        delivery_status: "picked_up",
        picked_up_at: nowIso,
        pickup_photo_url: pickupPhotoUrl,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      },
      {
        delivery_status: "picked_up",
        picked_up_at: nowIso,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      }
    );

    if (updErr) return jsonNoStore({ error: updErr.message }, { status: 500 });
    if (!updated) {
      return jsonNoStore(
        { error: "Order not found or invalid state transition for pickup" },
        { status: 409 }
      );
    }

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "picked_up",
      lat: partnerLat,
      lng: partnerLng,
      note: "Picked up from Agro Shop (OTP + Photo Proof Verified ✓)",
    });

    try {
      await supabase
        .from("orders")
        .update({ order_status: "picked_up" })
        .eq("id", orderId);
    } catch {}

    const enriched = await enrichOrders(supabase, [updated as RawOrderRow], p.lat, p.lng, true);
    return jsonNoStore({ order: enriched[0] });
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

    if (updErr) return jsonNoStore({ error: updErr.message }, { status: 500 });
    if (!updated) {
      return jsonNoStore(
        { error: "Order not found or invalid state transition" },
        { status: 409 }
      );
    }

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "out_for_delivery",
      lat: partnerLat,
      lng: partnerLng,
      note: "Out for delivery to farmer",
    });

    try {
      await supabase
        .from("orders")
        .update({ order_status: "out_for_delivery" })
        .eq("id", orderId);
    } catch {}

    const enriched = await enrichOrders(supabase, [updated as RawOrderRow], p.lat, p.lng, true);
    return jsonNoStore({ order: enriched[0] });
  }

  if (action === "verify_otp") {
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return jsonNoStore({ error: "Assigned order not found" }, { status: 404 });
    }

    const cleanInputOtp = (otp || "").trim();
    const requiredOtp = existing.delivery_otp ? String(existing.delivery_otp).trim() : "";

    if (!cleanInputOtp || (requiredOtp && cleanInputOtp !== requiredOtp) || (!requiredOtp && cleanInputOtp.length < 4)) {
      return jsonNoStore(
        { error: "Invalid delivery OTP. Check the 4-digit OTP on the buyer's MeKisan OS app.", code: "INVALID_OTP" },
        { status: 400 }
      );
    }

    dispatchMem.otpVerified.add(orderId);

    const { data: updated, error: updErr } = await safeUpdateOrder(
      supabase,
      orderId,
      {
        otp_verified: true,
        otp_verified_at: nowIso,
        updated_at: nowIso,
      },
      { updated_at: nowIso }
    );

    if (updErr) return jsonNoStore({ error: updErr.message }, { status: 500 });

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "otp_verified",
      lat: partnerLat,
      lng: partnerLng,
      note: "Buyer OTP verified — Payment QR unlocked",
    });

    const enriched = await enrichOrders(
      supabase,
      [(updated || existing) as RawOrderRow],
      p.lat,
      p.lng,
      true
    );
    return jsonNoStore({ ok: true, otpVerified: true, order: enriched[0] });
  }

  if (action === "collect_payment") {
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return jsonNoStore({ error: "Assigned order not found" }, { status: 404 });
    }

    const expectedCode = String(existing.order_code || "").trim().toUpperCase();
    const enteredCode = String(orderCode || "").trim().toUpperCase();
    if (expectedCode && enteredCode && enteredCode !== expectedCode) {
      return jsonNoStore(
        { error: `Order ID does not match (${expectedCode})`, code: "ORDER_ID_MISMATCH" },
        { status: 400 }
      );
    }

    const method = body.paymentMethod === "cash" ? "COD_CASH" : "COD_UPI_QR";
    const ref =
      body.paymentReference?.trim() ||
      `QR-${(expectedCode || orderId.slice(0, 6)).toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-4)}`;

    dispatchMem.paidOrders.add(orderId);

    const { data: updated, error: payErr } = await safeUpdateOrder(
      supabase,
      orderId,
      {
        payment_collected: true,
        payment_status: "PAID",
        payment_method: method,
        payment_collected_at: nowIso,
        payment_reference: ref,
        updated_at: nowIso,
      },
      {
        payment_collected: true,
        payment_method: method,
        payment_collected_at: nowIso,
        payment_reference: ref,
        updated_at: nowIso,
      }
    );

    if (payErr) return jsonNoStore({ error: payErr.message }, { status: 500 });

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "payment_collected",
      lat: partnerLat,
      lng: partnerLng,
      note:
        method === "COD_CASH"
          ? `Cash collected on behalf of company (${ref})`
          : `Paid to Company Razorpay Account (${ref})`,
    });

    const enriched = await enrichOrders(
      supabase,
      [(updated || existing) as RawOrderRow],
      p.lat,
      p.lng,
      true
    );
    const updatedWallet = await computeCodWalletState(supabase, p);
    return jsonNoStore({ order: enriched[0], codWallet: updatedWallet });
  }

  if (action === "deliver") {
    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return jsonNoStore({ error: "Assigned order not found" }, { status: 404 });
    }

    const requiredOtp = existing.delivery_otp ? String(existing.delivery_otp).trim() : "";
    const otpAlreadyVerified =
      Boolean(existing.otp_verified) || dispatchMem.otpVerified.has(orderId);

    if (!otpAlreadyVerified && requiredOtp && (otp || "").trim() !== requiredOtp) {
      return jsonNoStore(
        { error: "Verify Buyer OTP before marking delivered.", code: "INVALID_OTP" },
        { status: 400 }
      );
    }

    const paymentAlreadyDone =
      Boolean(existing.payment_collected) ||
      String(existing.payment_status || "").toUpperCase() === "PAID" ||
      dispatchMem.paidOrders.has(orderId);
    if (!paymentAlreadyDone) {
      return jsonNoStore(
        { error: "Complete QR Payment verification before marking delivered.", code: "PAYMENT_REQUIRED" },
        { status: 400 }
      );
    }

    const dropPhotoUrl = String(body.dropPhotoUrl || "").trim();
    if (
      !dropPhotoUrl ||
      (!dropPhotoUrl.startsWith("data:image/") && !dropPhotoUrl.startsWith("http"))
    ) {
      return jsonNoStore(
        {
          error: "Mandatory delivery drop-off photo proof is required to complete delivery.",
          code: "DROP_PHOTO_REQUIRED",
        },
        { status: 400 }
      );
    }

    const { data: delivered, error: delErr } = await safeUpdateOrder(
      supabase,
      orderId,
      {
        delivery_status: "delivered",
        status: "delivered",
        delivered_at: nowIso,
        drop_photo_url: dropPhotoUrl,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      },
      {
        delivery_status: "delivered",
        status: "delivered",
        delivered_at: nowIso,
        partner_lat: partnerLat,
        partner_lng: partnerLng,
        updated_at: nowIso,
      }
    );

    if (delErr) {
      return jsonNoStore({ error: delErr.message }, { status: 500 });
    }

    try {
      const { error: pUpdErr } = await supabase
        .from("delivery_partners")
        .update({
          completed_deliveries: (p.completed_deliveries ?? 0) + 1,
          deliveries_since_selfie: (p.deliveries_since_selfie ?? 0) + 1,
        })
        .eq("id", p.id);
      if (pUpdErr) {
        await supabase
          .from("delivery_partners")
          .update({ completed_deliveries: (p.completed_deliveries ?? 0) + 1 })
          .eq("id", p.id);
      }
    } catch {}

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: "delivered",
      lat: partnerLat,
      lng: partnerLng,
      note: "Delivered to farmer (OTP + Drop Photo Proof Verified ✓)",
    });

    const enriched = await enrichOrders(
      supabase,
      delivered ? [delivered as RawOrderRow] : [],
      p.lat,
      p.lng,
      true
    );
    const completedOrder = enriched[0] ?? null;

    if (completedOrder?.payout_breakdown && delivered) {
      const pb = completedOrder.payout_breakdown;
      try {
        await safeUpdateOrder(
          supabase,
          orderId,
          {
            partner_base_pay: pb.base_pay,
            partner_distance_pay: pb.long_distance_pay,
            partner_surge_pay: pb.surge_pay,
            partner_first_mile_km: pb.first_mile_km,
            partner_last_mile_km: pb.last_mile_km,
            partner_total_payout: pb.total_payout,
          },
          { updated_at: nowIso }
        );
      } catch {}
    }

    const partnerReferral = await reconcileAndComputePartnerReferralBonuses(supabase, p);
    const updatedWallet = await computeCodWalletState(supabase, p);
    return jsonNoStore({
      order: completedOrder,
      codWallet: updatedWallet,
      referralBonusEarned: partnerReferral.totalBonus,
      referralClaim: partnerReferral.claim,
    });
  }

  if (action === "update_status") {
    const target = body.targetStatus;
    const validTargets = new Set([
      "assigned",
      "picked_up",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ]);
    if (!target || !validTargets.has(target)) {
      return jsonNoStore({ error: "Invalid targetStatus" }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .eq("delivery_partner_id", p.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return jsonNoStore({ error: "Assigned order not found" }, { status: 404 });
    }

    const primaryPatch: Record<string, unknown> = {
      partner_lat: partnerLat,
      partner_lng: partnerLng,
      updated_at: nowIso,
    };
    const fallbackPatch: Record<string, unknown> = {
      partner_lat: partnerLat,
      partner_lng: partnerLng,
      updated_at: nowIso,
    };

    if (target === "assigned") {
      primaryPatch.status = "accepted";
      primaryPatch.delivery_status = "assigned";
      fallbackPatch.status = "accepted";
      fallbackPatch.delivery_status = "assigned";
    } else if (target === "picked_up") {
      primaryPatch.status = "accepted";
      primaryPatch.delivery_status = "picked_up";
      primaryPatch.picked_up_at = existing.picked_up_at || nowIso;
      fallbackPatch.status = "accepted";
      fallbackPatch.delivery_status = "picked_up";
      fallbackPatch.picked_up_at = existing.picked_up_at || nowIso;
    } else if (target === "out_for_delivery") {
      primaryPatch.status = "accepted";
      primaryPatch.delivery_status = "out_for_delivery";
      primaryPatch.picked_up_at = existing.picked_up_at || nowIso;
      fallbackPatch.status = "accepted";
      fallbackPatch.delivery_status = "out_for_delivery";
      fallbackPatch.picked_up_at = existing.picked_up_at || nowIso;
    } else if (target === "delivered") {
      primaryPatch.status = "delivered";
      primaryPatch.delivery_status = "delivered";
      primaryPatch.delivered_at = existing.delivered_at || nowIso;
      fallbackPatch.status = "delivered";
      fallbackPatch.delivery_status = "delivered";
      fallbackPatch.delivered_at = existing.delivered_at || nowIso;
    } else if (target === "cancelled") {
      const reason = String(body.cancelReason || "Cancelled by partner").trim();
      primaryPatch.status = "cancelled";
      primaryPatch.cancel_reason = reason;
      primaryPatch.cancelled_by = "partner";
      primaryPatch.cancelled_at = nowIso;
      fallbackPatch.status = "cancelled";
    }

    const { data: updated, error: updErr } = await safeUpdateOrder(
      supabase,
      orderId,
      primaryPatch,
      fallbackPatch
    );

    if (updErr) {
      return jsonNoStore({ error: updErr.message }, { status: 500 });
    }

    if (target === "delivered" && existing.status !== "delivered") {
      try {
        await supabase
          .from("delivery_partners")
          .update({ completed_deliveries: (p.completed_deliveries ?? 0) + 1 })
          .eq("id", p.id);
      } catch {}
      await reconcileAndComputePartnerReferralBonuses(supabase, p);
    }

    await logTrackingEvent(supabase, {
      orderId,
      partnerId: p.id,
      status: target,
      lat: partnerLat,
      lng: partnerLng,
      note: `Status updated to ${target} by ${p.full_name}`,
    });

    const enriched = await enrichOrders(
      supabase,
      updated ? [updated as RawOrderRow] : [],
      p.lat,
      p.lng,
      true
    );
    return jsonNoStore({ order: enriched[0] ?? null });
  }

  return jsonNoStore({ error: "Unsupported action" }, { status: 400 });
}
