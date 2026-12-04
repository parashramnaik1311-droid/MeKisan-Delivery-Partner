import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";

export async function GET() {
  const cfg = getRazorpayConfig();
  return NextResponse.json({
    configured: cfg.configured,
    mode: cfg.mode,
    keyId: cfg.configured ? cfg.keyId : null,
    payoutsConfigured: cfg.payoutsConfigured,
  });
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: { amount?: number | string; partnerId?: string; bankCode?: string; paymentMethod?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const amount = Math.round(Number(body.amount || 0) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 1) {
    return NextResponse.json({ error: "Enter valid amount (>= ₹1)" }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner } = await supabase
    .from("delivery_partners")
    .select("id, full_name, phone")
    .eq("user_id", user.id)
    .maybeSingle();

  try {
    const rzpResult = await createRazorpayOrder({
      amountInr: amount,
      receipt: `MKCOD-${Date.now().toString(36).toUpperCase()}`,
      notes: {
        purpose: "cod_settlement",
        partner_id: partner?.id || String(body.partnerId || ""),
        user_id: user.id,
        ...(body.bankCode ? { selected_bank_code: String(body.bankCode).toUpperCase() } : {}),
        ...(body.paymentMethod ? { payment_method: String(body.paymentMethod) } : {}),
      },
    });

    try {
      await supabase.from("razorpay_transactions").insert({
        app_source: "cod_settlement",
        user_id: user.id,
        partner_id: partner?.id || null,
        razorpay_order_id: rzpResult.order.id,
        amount,
        currency: "INR",
        status: "created",
        notes: { mode: rzpResult.mode, receipt: rzpResult.order.receipt },
      });
    } catch {}

    return NextResponse.json({
      ok: true,
      configured: rzpResult.configured,
      mode: rzpResult.mode,
      keyId: rzpResult.keyId,
      order: rzpResult.order,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Razorpay order creation failed" },
      { status: 500 }
    );
  }
}
