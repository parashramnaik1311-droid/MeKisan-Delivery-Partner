import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { decryptBankValue, maskBankAccountNumber } from "@/lib/crypto";
import { initiateRazorpayXPayout } from "@/lib/razorpay";
import {
  calculateIncentiveSlabs,
  calculatePartnerPayout,
  computeCodWalletState,
  insertCodSettlement,
} from "@/lib/payoutAndCod";
import { reconcileAndComputePartnerReferralBonuses } from "@/lib/referral";
import type { DeliveryPartner, WithdrawalRecord } from "@/lib/types";

function isRealOrder(row: { order_code?: string | null; status?: string | null }): boolean {
  const code = row.order_code?.trim().toUpperCase();
  return (!code || !code.startsWith("ENQ-")) && row.status !== "cancelled" && row.status !== "rejected";
}

async function computeWalletMetrics(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  partner: DeliveryPartner
) {
  const { data: deliveredOrders, error: ordErr } = await supabase
    .from("orders")
    .select("*")
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", partner.id)
    .or("delivery_status.eq.delivered,status.eq.delivered")
    .or("order_code.is.null,order_code.not.like.ENQ-%");

  if (ordErr) throw new Error(ordErr.message);

  const realOrders = (deliveredOrders ?? []).filter(isRealOrder);
  const shopIds = Array.from(
    new Set(realOrders.map((o) => o.shop_id).filter((id): id is string => Boolean(id)))
  );
  const shopCoords = new Map<string, { lat?: number | null; lng?: number | null }>();
  if (shopIds.length > 0) {
    const { data: shops } = await supabase
      .from("agro_shops")
      .select("id, lat, lng")
      .in("id", shopIds);
    for (const s of shops ?? []) {
      shopCoords.set(s.id, { lat: s.lat, lng: s.lng });
    }
  }

  const totalOrderPay = realOrders.reduce((sum, row) => {
    if (Boolean((row as { payout_hold?: boolean }).payout_hold)) {
      return sum;
    }
    const sc = row.shop_id ? shopCoords.get(row.shop_id) : undefined;
    const payout = calculatePartnerPayout({
      partnerLat: row.partner_lat ?? partner.lat,
      partnerLng: row.partner_lng ?? partner.lng,
      shopLat: sc?.lat,
      shopLng: sc?.lng,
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
    return sum + payout.total_payout;
  }, 0);

  const slabs = calculateIncentiveSlabs(realOrders);
  const referralSummary = await reconcileAndComputePartnerReferralBonuses(supabase, partner);
  const totalEarnings = totalOrderPay + slabs.totalIncentiveBonuses + referralSummary.totalBonus;

  const [{ data: wdRows, error: wdErr }, codWallet] = await Promise.all([
    supabase
      .from("partner_withdrawals")
      .select("*")
      .eq("partner_id", partner.id)
      .order("created_at", { ascending: false }),
    computeCodWalletState(supabase, partner),
  ]);

  if (wdErr) throw new Error(wdErr.message);

  const validWithdrawals = (wdRows ?? []) as WithdrawalRecord[];
  const totalWithdrawn = validWithdrawals
    .filter((w) => w.status !== "failed")
    .reduce((sum, w) => sum + Number(w.amount ?? 0), 0);

  const grossAvailableBeforeCod = Math.max(
    0,
    Math.round((totalEarnings - totalWithdrawn) * 100) / 100
  );
  const availableBalance = Math.max(
    0,
    Math.round((grossAvailableBeforeCod - codWallet.payableToCompany) * 100) / 100
  );

  return {
    totalEarnings,
    totalWithdrawn,
    grossAvailableBeforeCod,
    availableBalance,
    codWallet,
    withdrawals: validWithdrawals,
  };
}

export async function GET(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!partner) {
    return NextResponse.json({ error: "Partner profile not found" }, { status: 404 });
  }

  try {
    const metrics = await computeWalletMetrics(supabase, partner as DeliveryPartner);
    return NextResponse.json(metrics);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load wallet" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: { amount?: number | string };
  try {
    body = (await request.json()) as { amount?: number | string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const amount = Math.round(Number(body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "Please enter a valid withdrawal amount" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data: partnerRow, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr || !partnerRow) {
    return NextResponse.json(
      { error: "Delivery partner profile not found" },
      { status: 404 }
    );
  }

  const partner = partnerRow as DeliveryPartner;
  const bankHolder = decryptBankValue(partner.bank_account_holder);
  const bankAccNum = decryptBankValue(partner.bank_account_number);
  const bankIfsc = decryptBankValue(partner.bank_ifsc).toUpperCase();
  const bankName = decryptBankValue(partner.bank_name);

  if (!bankHolder || !bankAccNum || !bankIfsc) {
    return NextResponse.json(
      {
        error: "Please save your encrypted bank account details in Profile before withdrawing.",
        code: "BANK_DETAILS_MISSING",
      },
      { status: 400 }
    );
  }

  try {
    const metrics = await computeWalletMetrics(supabase, partner);
    if (amount > metrics.availableBalance) {
      return NextResponse.json(
        {
          error: `Insufficient withdrawable payout after COD cash deduction (Available: ₹${metrics.availableBalance})`,
          code: "INSUFFICIENT_BALANCE",
          availableBalance: metrics.availableBalance,
        },
        { status: 400 }
      );
    }

    const referenceId = `MKWD-${Date.now().toString(36).toUpperCase()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    const nowIso = new Date().toISOString();

    let payoutHook: { mode: string; payoutId: string | null; status: string } = {
      mode: "queued_pre_live",
      payoutId: null,
      status: "transferred",
    };
    try {
      payoutHook = await initiateRazorpayXPayout({
        accountHolder: bankHolder,
        accountNumber: bankAccNum,
        ifsc: bankIfsc,
        amountInr: amount,
        referenceId,
        purpose: "payout",
      });
    } catch {}

    const baseInsert = {
      partner_id: partner.id,
      amount,
      bank_account_holder: bankHolder,
      bank_account_number: maskBankAccountNumber(bankAccNum),
      bank_ifsc: bankIfsc,
      bank_name: bankName || null,
      upi_id: null,
      status: "transferred",
      reference_id: payoutHook.payoutId || referenceId,
      transferred_at: nowIso,
    };
    const extendedInsert = {
      ...baseInsert,
      ...(payoutHook.payoutId ? { razorpay_payout_id: payoutHook.payoutId } : {}),
      payout_mode: payoutHook.mode,
    };

    let { data: withdrawal, error: insErr } = await supabase
      .from("partner_withdrawals")
      .insert(extendedInsert)
      .select("*")
      .single();

    if (insErr && /razorpay_payout_id|payout_mode/i.test(insErr.message || "")) {
      const retry = await supabase
        .from("partner_withdrawals")
        .insert(baseInsert)
        .select("*")
        .single();
      withdrawal = retry.data;
      insErr = retry.error;
    }

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    // Automatically settle pending COD cash from payout if partner held COD cash below limit
    const pendingCod = metrics.codWallet.payableToCompany;
    let deductedCodAmount = 0;
    if (pendingCod > 0 && metrics.grossAvailableBeforeCod >= pendingCod) {
      deductedCodAmount = pendingCod;
      await insertCodSettlement(supabase, {
        partner_id: partner.id,
        amount: deductedCodAmount,
        payment_method: "weekly_payout_deduction",
        payment_gateway: "Weekly Payout Auto-Deduction",
        reference_id: `DEDUCT-${referenceId}`,
        note: `Auto-deducted ₹${deductedCodAmount} COD cash from ₹${metrics.grossAvailableBeforeCod} payout`,
      });
    }

    const updatedBalance = Math.max(
      0,
      Math.round((metrics.availableBalance - amount) * 100) / 100
    );

    return NextResponse.json(
      {
        withdrawal,
        deductedCodAmount,
        availableBalance: updatedBalance,
        totalWithdrawn: metrics.totalWithdrawn + amount,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Withdrawal failed" },
      { status: 500 }
    );
  }
}
