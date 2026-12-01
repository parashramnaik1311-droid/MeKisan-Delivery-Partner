import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { decryptBankValue, maskBankAccountNumber } from "@/lib/crypto";
import type { DeliveryPartner, WithdrawalRecord } from "@/lib/types";

function isRealOrder(row: { order_code?: string | null }): boolean {
  const code = row.order_code?.trim().toUpperCase();
  return !code || !code.startsWith("ENQ-");
}

async function computeWalletMetrics(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  partnerId: string
) {
  const { data: deliveredOrders, error: ordErr } = await supabase
    .from("orders")
    .select("id, order_code, delivery_fee")
    .eq("delivery_mode", "delivery")
    .eq("delivery_partner_id", partnerId)
    .or("delivery_status.eq.delivered,status.eq.delivered")
    .or("order_code.is.null,order_code.not.like.ENQ-%");

  if (ordErr) throw new Error(ordErr.message);

  const totalEarnings = (deliveredOrders ?? [])
    .filter(isRealOrder)
    .reduce((sum, row) => {
      const rawFee = Number(row.delivery_fee ?? 20);
      const companyFee = Math.round(rawFee * 0.25);
      return sum + Math.max(0, rawFee - companyFee);
    }, 0);

  const { data: withdrawals, error: wdErr } = await supabase
    .from("partner_withdrawals")
    .select("*")
    .eq("partner_id", partnerId)
    .order("created_at", { ascending: false });

  if (wdErr) throw new Error(wdErr.message);

  const validWithdrawals = (withdrawals ?? []) as WithdrawalRecord[];
  const totalWithdrawn = validWithdrawals
    .filter((w) => w.status !== "failed")
    .reduce((sum, w) => sum + Number(w.amount ?? 0), 0);

  const availableBalance = Math.max(0, Math.round((totalEarnings - totalWithdrawn) * 100) / 100);

  return {
    totalEarnings,
    totalWithdrawn,
    availableBalance,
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
    const metrics = await computeWalletMetrics(supabase, partner.id);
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
    const metrics = await computeWalletMetrics(supabase, partner.id);
    if (amount > metrics.availableBalance) {
      return NextResponse.json(
        {
          error: `Insufficient wallet balance (Available: ₹${metrics.availableBalance})`,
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

    const { data: withdrawal, error: insErr } = await supabase
      .from("partner_withdrawals")
      .insert({
        partner_id: partner.id,
        amount,
        bank_account_holder: bankHolder,
        bank_account_number: maskBankAccountNumber(bankAccNum),
        bank_ifsc: bankIfsc,
        bank_name: bankName || null,
        upi_id: null,
        status: "transferred",
        reference_id: referenceId,
        transferred_at: nowIso,
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    const updatedBalance = Math.max(
      0,
      Math.round((metrics.availableBalance - amount) * 100) / 100
    );

    return NextResponse.json(
      {
        withdrawal,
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
