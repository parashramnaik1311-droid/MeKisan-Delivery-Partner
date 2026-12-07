import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { decryptBankValue, maskBankAccountNumber } from "@/lib/crypto";
import {
  calculateIncentiveSlabs,
  calculatePartnerPayout,
  computeCodWalletState,
  getIstWeekBoundaries,
  RATE_CARD,
} from "@/lib/payoutAndCod";
import { reconcileAndComputePartnerReferralBonuses } from "@/lib/referral";
import type {
  DeliveryPartner,
  EarningsBreakdownItem,
  EarningsSummary,
  WithdrawalRecord,
} from "@/lib/types";

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partnerRow, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr) {
    return NextResponse.json({ error: partnerErr.message }, { status: 500 });
  }

  if (!partnerRow) {
    const empty: EarningsSummary = {
      todayEarnings: 0,
      todayDeliveries: 0,
      weeklyEarnings: 0,
      weeklyDeliveries: 0,
      totalEarnings: 0,
      totalDeliveries: 0,
      totalWithdrawn: 0,
      grossAvailableBeforeCod: 0,
      availableBalance: 0,
      bankConfigured: false,
      bankSummary: null,
      breakdown: [],
      withdrawals: [],
      rateCard: RATE_CARD,
    };
    return NextResponse.json(empty);
  }

  const partner = partnerRow as DeliveryPartner;

  const { data: orders, error: ordersErr } = await supabase
    .from("orders")
    .select("*")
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
    return (!code || !code.startsWith("ENQ-")) && o.status !== "cancelled" && o.status !== "rejected";
  });

  const shopIds = Array.from(
    new Set(realOrders.map((o) => o.shop_id).filter((id): id is string => Boolean(id)))
  );
  const shopMap = new Map<string, { shop_name: string; lat?: number | null; lng?: number | null }>();
  if (shopIds.length > 0) {
    const { data: shops } = await supabase
      .from("agro_shops")
      .select("id, shop_name, lat, lng")
      .in("id", shopIds);
    for (const shop of shops ?? []) {
      shopMap.set(shop.id, {
        shop_name: shop.shop_name,
        lat: shop.lat,
        lng: shop.lng,
      });
    }
  }

  const { todayStartMs, weekStartMs } = getIstWeekBoundaries();
  let todayOrderPay = 0;
  let todayDeliveries = 0;
  let weeklyOrderPay = 0;
  let weeklyDeliveries = 0;
  let totalOrderPay = 0;
  let heldEarnings = 0;

  const breakdown: EarningsBreakdownItem[] = realOrders.map((row) => {
    const shop = row.shop_id ? shopMap.get(row.shop_id) : undefined;
    const payout = calculatePartnerPayout({
      partnerLat: row.partner_lat ?? partner.lat,
      partnerLng: row.partner_lng ?? partner.lng,
      shopLat: shop?.lat,
      shopLng: shop?.lng,
      buyerLat: row.buyer_lat,
      buyerLng: row.buyer_lng,
      orderDistanceKm: row.distance_km,
      orderTotalAmount: row.total_amount,
      legacyDeliveryFee: row.delivery_fee,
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

    const fee = payout.total_payout;
    const isHeld = Boolean((row as { payout_hold?: boolean }).payout_hold);
    const ts = new Date(row.delivered_at || row.updated_at).getTime();

    if (isHeld) {
      heldEarnings += fee;
    } else {
      totalOrderPay += fee;
      if (ts >= weekStartMs) {
        weeklyOrderPay += fee;
        weeklyDeliveries += 1;
      }
      if (ts >= todayStartMs) {
        todayOrderPay += fee;
        todayDeliveries += 1;
      }
    }

    return {
      id: row.id,
      order_code: row.order_code,
      farmer_name: row.farmer_name,
      village: row.village,
      shop_name: shop?.shop_name ?? null,
      delivery_fee: fee,
      total_amount: Number(row.total_amount ?? 0),
      payment_method: row.payment_method ?? null,
      payout_breakdown: payout,
      payout_hold: isHeld,
      delivered_at: row.delivered_at,
      updated_at: row.updated_at,
    };
  });

  const incentiveProgress = calculateIncentiveSlabs(realOrders);
  const referralSummary = await reconcileAndComputePartnerReferralBonuses(supabase, partner);
  const todayEarnings = todayOrderPay + incentiveProgress.todayBonusEarned + referralSummary.todayBonus;
  const weeklyEarnings = weeklyOrderPay + incentiveProgress.weeklyIncentiveBonuses + referralSummary.weeklyBonus;
  const totalEarnings = totalOrderPay + incentiveProgress.totalIncentiveBonuses + referralSummary.totalBonus;

  let withdrawals: WithdrawalRecord[] = [];
  const [{ data: wdRows, error: wdErr }, codWallet] = await Promise.all([
    supabase
      .from("partner_withdrawals")
      .select("*")
      .eq("partner_id", partner.id)
      .order("created_at", { ascending: false })
      .limit(50),
    computeCodWalletState(supabase, partner),
  ]);

  if (!wdErr && wdRows) {
    withdrawals = (wdRows as WithdrawalRecord[]).map((w) => ({
      ...w,
      bank_account_holder: decryptBankValue(w.bank_account_holder) || w.bank_account_holder,
      bank_account_number: maskBankAccountNumber(w.bank_account_number) || w.bank_account_number,
      bank_ifsc: decryptBankValue(w.bank_ifsc) || w.bank_ifsc,
      bank_name: decryptBankValue(w.bank_name) || w.bank_name,
      upi_id: null,
    }));
  }

  const totalWithdrawn = withdrawals
    .filter((w) => w.status !== "failed")
    .reduce((sum, w) => sum + Number(w.amount ?? 0), 0);

  const grossAvailableBeforeCod = Math.max(
    0,
    Math.round((totalEarnings - totalWithdrawn) * 100) / 100
  );

  // Weekly Payout Deduction: automatically deduct held COD cash from withdrawable earnings
  const availableBalance = Math.max(
    0,
    Math.round((grossAvailableBeforeCod - codWallet.payableToCompany) * 100) / 100
  );

  const holderPlain = decryptBankValue(partner.bank_account_holder);
  const accPlain = decryptBankValue(partner.bank_account_number);
  const ifscPlain = decryptBankValue(partner.bank_ifsc);
  const bankNamePlain = decryptBankValue(partner.bank_name);

  const bankConfigured = Boolean(holderPlain && accPlain && ifscPlain);

  const summary: EarningsSummary = {
    todayEarnings,
    todayDeliveries,
    weeklyEarnings,
    weeklyDeliveries,
    totalEarnings,
    heldEarnings,
    totalDeliveries: realOrders.length,
    totalWithdrawn,
    grossAvailableBeforeCod,
    availableBalance,
    bankConfigured,
    bankSummary: bankConfigured
      ? {
          bank_account_holder: holderPlain,
          bank_account_number: maskBankAccountNumber(partner.bank_account_number),
          bank_ifsc: ifscPlain,
          bank_name: bankNamePlain || null,
          upi_id: null,
        }
      : null,
    breakdown,
    withdrawals,
    codWallet,
    rateCard: RATE_CARD,
    incentiveProgress,
    referralBonusEarned: referralSummary.totalBonus,
    referralBonuses: referralSummary.bonuses,
    referralClaim: referralSummary.claim,
  };

  return NextResponse.json(summary);
}
