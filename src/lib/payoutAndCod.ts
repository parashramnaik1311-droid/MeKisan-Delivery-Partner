import { haversineKm } from "@/lib/geo";
import type { getSupabaseAdminClient } from "@/lib/supabase/server";
import type {
  CodSettlementRecord,
  CodWalletState,
  DeliveryPartner,
  IncentiveSlabProgress,
  PartnerPayoutBreakdown,
  RateCardSummary,
} from "@/lib/types";

export const RATE_CARD: RateCardSummary = {
  basePay: 20, // ₹20 guaranteed base pay
  baseDistanceKm: 5, // Covers first 5 km (First Mile + Last Mile)
  extraPerKm: 8, // ₹8/km beyond 5 km
  orderValuePer500: 5, // +₹5 per ₹500 order value (bulk agri handling pay)
  orderValueCap: 40, // Max ₹40 order-value bonus per trip
  peakSurgePay: 20, // Fixed ₹20 surge pay
  lateNightSurgePay: 20, // Fixed ₹20 surge pay (9 PM – 6 AM IST)
  rainSurgePay: 20, // Fixed ₹20 rain/weather surge
  dailySlabs: [
    { orders: 5, bonus: 50 },
    { orders: 10, bonus: 120 },
    { orders: 15, bonus: 200 },
    { orders: 20, bonus: 300 },
  ],
  weeklySlabs: [],
};

// In-memory fallback mirror in case migration 011 has not yet been executed in Supabase
type GlobalCodStore = {
  settlements: Map<string, CodSettlementRecord[]>;
};

const g = globalThis as unknown as { __mkCodWalletStore?: GlobalCodStore };
if (!g.__mkCodWalletStore) {
  g.__mkCodWalletStore = { settlements: new Map() };
}
export const codWalletMemStore = g.__mkCodWalletStore;

export function getIstDateKey(isoOrDate: string | Date): string {
  const dt = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function getIstHour(isoOrDate: string | Date): number {
  const dt = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.getUTCHours();
}

export function getIstWeekBoundaries() {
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
    todayDateKey: istNow.toISOString().slice(0, 10),
  };
}

/**
 * Computes Zomato/Swiggy-style Partner Payout:
 * 1. Base Pay (₹20 for first 5 km, even for 1–2 km orders)
 * 2. Long Distance Pay (₹8/km after 5 km counting First Mile + Last Mile)
 * 3. Order Value Bonus (+₹5 per ₹500 order total, capped at ₹40)
 * 4. Surge Pay (Fixed ₹20 during peak / late night hours)
 */
export function calculatePartnerPayout(params: {
  partnerLat?: number | null;
  partnerLng?: number | null;
  shopLat?: number | null;
  shopLng?: number | null;
  buyerLat?: number | null;
  buyerLng?: number | null;
  orderDistanceKm?: number | null;
  orderTotalAmount?: number | null;
  legacyDeliveryFee?: number | null;
  createdAt?: string | null;
  storedBreakdown?: {
    partner_base_pay?: number | null;
    partner_distance_pay?: number | null;
    partner_surge_pay?: number | null;
    partner_first_mile_km?: number | null;
    partner_last_mile_km?: number | null;
    partner_total_payout?: number | null;
  } | null;
}): PartnerPayoutBreakdown {
  const orderAmt = Math.max(0, Number(params.orderTotalAmount ?? 0));
  const orderValuePay = Math.min(
    RATE_CARD.orderValueCap,
    Math.floor(orderAmt / 500) * RATE_CARD.orderValuePer500
  );

  const sb = params.storedBreakdown;
  if (sb && typeof sb.partner_total_payout === "number" && sb.partner_total_payout > 0) {
    const fm = Number(sb.partner_first_mile_km ?? 0.8);
    const lm = Number(sb.partner_last_mile_km ?? 1.5);
    const totalTripKm = Math.round((fm + lm) * 10) / 10;
    const basePay = Number(sb.partner_base_pay ?? RATE_CARD.basePay);
    const longDist = Number(sb.partner_distance_pay ?? 0);
    const surgePay = Number(sb.partner_surge_pay ?? 0);
    return {
      first_mile_km: fm,
      last_mile_km: lm,
      total_trip_km: totalTripKm,
      base_km_covered: RATE_CARD.baseDistanceKm,
      extra_km: Math.max(0, Math.round((totalTripKm - RATE_CARD.baseDistanceKm) * 10) / 10),
      base_pay: basePay,
      long_distance_pay: longDist,
      order_value_pay: orderValuePay,
      surge_pay: surgePay,
      surge_label: surgePay > 0 ? "Fixed Surge" : "",
      total_payout: Math.round(sb.partner_total_payout),
    };
  }

  // First Mile: Partner -> Agro Shop
  const computedFirstMile = haversineKm(
    params.partnerLat,
    params.partnerLng,
    params.shopLat,
    params.shopLng
  );
  const firstMileKm =
    computedFirstMile !== null && Number.isFinite(computedFirstMile)
      ? Math.max(0.2, Math.round(computedFirstMile * 10) / 10)
      : 0.8;

  // Last Mile: Agro Shop -> Buyer
  const computedLastMile = haversineKm(
    params.shopLat,
    params.shopLng,
    params.buyerLat,
    params.buyerLng
  );
  const lastMileKm =
    computedLastMile !== null && Number.isFinite(computedLastMile)
      ? Math.max(0.3, Math.round(computedLastMile * 10) / 10)
      : typeof params.orderDistanceKm === "number" &&
        Number.isFinite(params.orderDistanceKm) &&
        params.orderDistanceKm > 0
      ? Math.round(params.orderDistanceKm * 10) / 10
      : 1.8;

  const totalTripKm = Math.round((firstMileKm + lastMileKm) * 10) / 10;
  const extraKm = Math.max(
    0,
    Math.round((totalTripKm - RATE_CARD.baseDistanceKm) * 10) / 10
  );

  const basePay = RATE_CARD.basePay;
  const longDistancePay = Math.round(extraKm * RATE_CARD.extraPerKm);

  const hour = getIstHour(params.createdAt || new Date().toISOString());
  let surgePay = 0;
  let surgeLabel = "";
  if (hour >= 21 || hour < 6) {
    surgePay = RATE_CARD.lateNightSurgePay;
    surgeLabel = "Fixed Surge";
  } else if ((hour >= 7 && hour <= 10) || (hour >= 17 && hour <= 20)) {
    surgePay = RATE_CARD.peakSurgePay;
    surgeLabel = "Fixed Surge";
  }

  const rateCardTotal = basePay + longDistancePay + orderValuePay + surgePay;

  return {
    first_mile_km: firstMileKm,
    last_mile_km: lastMileKm,
    total_trip_km: totalTripKm,
    base_km_covered: RATE_CARD.baseDistanceKm,
    extra_km: extraKm,
    base_pay: basePay,
    long_distance_pay: longDistancePay,
    order_value_pay: orderValuePay,
    surge_pay: surgePay,
    surge_label: surgeLabel,
    total_payout: Math.round(rateCardTotal),
  };
}

/**
 * Awards highest reached Daily Slab Bonus (5/10/15/20 orders/day -> ₹50/₹120/₹200/₹300)
 * plus Weekly Slab Bonus (35/60 orders -> ₹250/₹500).
 */
export function calculateIncentiveSlabs(
  orders: Array<{ delivered_at?: string | null; updated_at: string }>
): IncentiveSlabProgress {
  const { todayStartMs, weekStartMs, todayDateKey } = getIstWeekBoundaries();
  const dailyCounts = new Map<string, number>();
  let todayOrders = 0;
  let weeklyOrders = 0;

  for (const row of orders) {
    const iso = row.delivered_at || row.updated_at;
    const ms = new Date(iso).getTime();
    const dayKey = getIstDateKey(iso);
    dailyCounts.set(dayKey, (dailyCounts.get(dayKey) || 0) + 1);
    if (ms >= todayStartMs || dayKey === todayDateKey) todayOrders += 1;
    if (ms >= weekStartMs) weeklyOrders += 1;
  }

  const pickDailyBonus = (count: number) => {
    let best = 0;
    for (const slab of RATE_CARD.dailySlabs) {
      if (count >= slab.orders) best = slab.bonus;
    }
    return best;
  };

  let totalDailyBonuses = 0;
  let todayDailyBonus = 0;
  let weeklyDailyBonuses = 0;

  for (const [dayKey, count] of dailyCounts.entries()) {
    const bonus = pickDailyBonus(count);
    totalDailyBonuses += bonus;
    if (dayKey === todayDateKey) todayDailyBonus = bonus;
    const dayMs = new Date(`${dayKey}T00:00:00+05:30`).getTime();
    if (dayMs >= weekStartMs) weeklyDailyBonuses += bonus;
  }

  let weeklyMilestoneBonus = 0;
  for (const wSlab of RATE_CARD.weeklySlabs) {
    if (weeklyOrders >= wSlab.orders) weeklyMilestoneBonus = wSlab.bonus;
  }

  const nextDailyTarget =
    RATE_CARD.dailySlabs.find((s) => todayOrders < s.orders) || null;
  const nextWeeklyTarget =
    RATE_CARD.weeklySlabs.find((s) => weeklyOrders < s.orders) || null;

  return {
    todayOrders,
    todayBonusEarned: todayDailyBonus,
    nextDailyTargetOrders: nextDailyTarget ? nextDailyTarget.orders : null,
    nextDailyTargetBonus: nextDailyTarget ? nextDailyTarget.bonus : null,
    weeklyOrders,
    weeklyBonusEarned: weeklyMilestoneBonus,
    nextWeeklyTargetOrders: nextWeeklyTarget ? nextWeeklyTarget.orders : null,
    nextWeeklyTargetBonus: nextWeeklyTarget ? nextWeeklyTarget.bonus : null,
    totalIncentiveBonuses: totalDailyBonuses + weeklyMilestoneBonus,
    weeklyIncentiveBonuses: weeklyDailyBonuses + weeklyMilestoneBonus,
  };
}

export async function listCodSettlements(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  partnerId: string
): Promise<CodSettlementRecord[]> {
  const isAllowedMethod = (m: unknown) =>
    m !== "net_banking" && m !== "debit_card";

  const rawMemRows = codWalletMemStore.settlements.get(partnerId) || [];
  const memRows = rawMemRows.filter((m) => isAllowedMethod(m.payment_method));
  if (memRows.length !== rawMemRows.length) {
    codWalletMemStore.settlements.set(partnerId, memRows);
  }

  try {
    // Purge legacy Net Banking / Debit Card settlements if any exist
    await supabase
      .from("partner_cod_settlements")
      .delete()
      .eq("partner_id", partnerId)
      .in("payment_method", ["net_banking", "debit_card"]);
  } catch {}

  try {
    const { data, error } = await supabase
      .from("partner_cod_settlements")
      .select("*")
      .eq("partner_id", partnerId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && Array.isArray(data)) {
      const cleanDbRows = (data as CodSettlementRecord[]).filter((r) =>
        isAllowedMethod(r.payment_method)
      );
      const dbIds = new Set(cleanDbRows.map((r) => r.reference_id));
      const extraMem = memRows.filter((m) => !dbIds.has(m.reference_id));
      return [...extraMem, ...cleanDbRows];
    }
  } catch {
    // Graceful fallback before migration 011
  }
  return memRows;
}

export async function insertCodSettlement(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  record: {
    partner_id: string;
    amount: number;
    payment_method: CodSettlementRecord["payment_method"];
    payment_gateway?: string | null;
    reference_id: string;
    note?: string | null;
    razorpay_order_id?: string | null;
    razorpay_payment_id?: string | null;
    razorpay_signature?: string | null;
  }
): Promise<CodSettlementRecord> {
  const nowIso = new Date().toISOString();
  const fallbackRecord: CodSettlementRecord = {
    id: `cod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    partner_id: record.partner_id,
    amount: record.amount,
    payment_method: record.payment_method,
    payment_gateway: record.payment_gateway || null,
    reference_id: record.reference_id,
    status: "settled",
    note: record.note || null,
    created_at: nowIso,
    settled_at: nowIso,
  };

  try {
    const baseRow = {
      partner_id: record.partner_id,
      amount: record.amount,
      payment_method: record.payment_method,
      payment_gateway: record.payment_gateway || null,
      reference_id: record.reference_id,
      status: "settled",
      note: record.note || null,
      settled_at: nowIso,
    };
    const extendedRow = {
      ...baseRow,
      ...(record.razorpay_order_id ? { razorpay_order_id: record.razorpay_order_id } : {}),
      ...(record.razorpay_payment_id ? { razorpay_payment_id: record.razorpay_payment_id } : {}),
      ...(record.razorpay_signature ? { razorpay_signature: record.razorpay_signature } : {}),
    };
    let { data, error } = await supabase
      .from("partner_cod_settlements")
      .insert(extendedRow)
      .select("*")
      .single();

    if (error && /razorpay_/i.test(error.message || "")) {
      const retry = await supabase
        .from("partner_cod_settlements")
        .insert(baseRow)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (!error && data) {
      return data as CodSettlementRecord;
    }
  } catch {
    // Fallback to process mirror if migration 011 not yet applied
  }

  const prev = codWalletMemStore.settlements.get(record.partner_id) || [];
  codWalletMemStore.settlements.set(record.partner_id, [fallbackRecord, ...prev]);
  return fallbackRecord;
}

export async function computeCodWalletState(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  partner: DeliveryPartner
): Promise<CodWalletState> {
  const { data: cashOrders } = await supabase
    .from("orders")
    .select("id, order_code, total_amount, payment_collected, payment_method, status, delivery_status")
    .eq("delivery_partner_id", partner.id)
    .eq("delivery_mode", "delivery")
    .in("payment_method", ["cash", "cod", "COD_CASH"])
    .or("order_code.is.null,order_code.not.like.ENQ-%");

  const validCashOrders = (cashOrders ?? []).filter((o) => {
    const code = o.order_code?.trim().toUpperCase();
    const isCollectedOrDelivered =
      Boolean(o.payment_collected) ||
      o.status === "delivered" ||
      o.delivery_status === "delivered";
    return (
      isCollectedOrDelivered &&
      (!code || !code.startsWith("ENQ-")) &&
      o.status !== "cancelled" &&
      o.status !== "rejected"
    );
  });

  const codCashCollected = Math.round(
    validCashOrders.reduce((sum, r) => sum + Number(r.total_amount ?? 0), 0) * 100
  ) / 100;

  const settlements = await listCodSettlements(supabase, partner.id);
  const codCashSettled = Math.round(
    settlements
      .filter((s) => s.status === "settled")
      .reduce((sum, s) => sum + Number(s.amount ?? 0), 0) * 100
  ) / 100;

  const payableToCompany = Math.max(
    0,
    Math.round((codCashCollected - codCashSettled) * 100) / 100
  );
  const advanceCredit = Math.max(
    0,
    Math.round((codCashSettled - codCashCollected) * 100) / 100
  );

  const defaultTierLimit = 2500;
  const codCashLimit =
    typeof partner.cod_cash_limit === "number" && partner.cod_cash_limit > 0
      ? Number(partner.cod_cash_limit)
      : defaultTierLimit;

  const isLimitExceeded = payableToCompany >= codCashLimit;
  const limitUsagePct =
    codCashLimit > 0
      ? Math.min(100, Math.round((payableToCompany / codCashLimit) * 100))
      : 0;

  try {
    await supabase
      .from("delivery_partners")
      .update({ pending_cod_cash: payableToCompany })
      .eq("id", partner.id);
  } catch {}

  return {
    codCashCollected,
    codCashSettled,
    payableToCompany,
    advanceCredit,
    walletBalanceSigned: payableToCompany > 0 ? -payableToCompany : advanceCredit,
    codCashLimit,
    limitUsagePct,
    isLimitExceeded,
    settlements,
  };
}
