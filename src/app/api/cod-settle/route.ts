import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { computeCodWalletState, insertCodSettlement } from "@/lib/payoutAndCod";
import { getRazorpayConfig, verifyRazorpaySignature } from "@/lib/razorpay";
import type { CodSettlementMethod, DeliveryPartner } from "@/lib/types";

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

  if (partnerErr || !partnerRow) {
    return NextResponse.json({ error: "Partner profile not found" }, { status: 404 });
  }

  const codWallet = await computeCodWalletState(supabase, partnerRow as DeliveryPartner);
  return NextResponse.json({ codWallet });
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: {
    amount?: number | string;
    paymentMethod?: CodSettlementMethod;
    paymentGateway?: string;
    referenceId?: string;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partnerRow, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr || !partnerRow) {
    return NextResponse.json({ error: "Partner profile not found" }, { status: 404 });
  }

  const partner = partnerRow as DeliveryPartner;
  const currentWallet = await computeCodWalletState(supabase, partner);
  const requestedAmount = Math.round(Number(body.amount ?? currentWallet.payableToCompany) * 100) / 100;

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    return NextResponse.json({ error: "Enter a valid settlement amount" }, { status: 400 });
  }

  const settleAmount = requestedAmount;
  const isAdvance = currentWallet.payableToCompany <= 0 || settleAmount > currentWallet.payableToCompany;
  const requestedMethod = String(body.paymentMethod || "upi").trim();
  if (requestedMethod === "debit_card") {
    return NextResponse.json(
      { error: "Debit Card option is disabled. Please settle COD cash via Razorpay, UPI, Net Banking, or BillDesk." },
      { status: 400 }
    );
  }
  const method: CodSettlementMethod =
    requestedMethod === "billdesk"
      ? "billdesk"
      : requestedMethod === "net_banking"
      ? "net_banking"
      : requestedMethod === "razorpay"
      ? "razorpay"
      : "upi";

  if (
    method === "razorpay" ||
    (method === "net_banking" &&
      (body.razorpay_order_id || body.razorpay_payment_id || body.razorpay_signature))
  ) {
    const rzpCfg = getRazorpayConfig();
    if (rzpCfg.configured) {
      const ok = verifyRazorpaySignature({
        orderId: String(body.razorpay_order_id || ""),
        paymentId: String(body.razorpay_payment_id || ""),
        signature: String(body.razorpay_signature || ""),
      });
      if (!ok) {
        return NextResponse.json(
          { error: "Invalid Razorpay payment signature.", code: "RAZORPAY_SIGNATURE_INVALID" },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        {
          error: "Razorpay keys are not configured yet. Use UPI or BillDesk.",
          code: "RAZORPAY_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }
  }

  const gateway =
    String(body.paymentGateway || "").trim() ||
    (method === "billdesk"
      ? "BillDesk / Payments Bank"
      : method === "net_banking"
      ? "Net Banking"
      : method === "razorpay"
      ? "Razorpay Online"
      : "UPI (GPay / PhonePe / Paytm)");

  const referenceId =
    String(body.razorpay_payment_id || body.referenceId || "").trim().toUpperCase() ||
    `CODS-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const settlement = await insertCodSettlement(supabase, {
    partner_id: partner.id,
    amount: settleAmount,
    payment_method: method,
    payment_gateway: gateway,
    reference_id: referenceId,
    razorpay_order_id: body.razorpay_order_id || null,
    razorpay_payment_id: body.razorpay_payment_id || null,
    razorpay_signature: body.razorpay_signature || null,
    note: isAdvance
      ? `Advance / COD settlement via ${gateway}`
      : `Online COD settlement via ${gateway}`,
  });

  const updatedWallet = await computeCodWalletState(supabase, partner);

  return NextResponse.json(
    {
      ok: true,
      settlement,
      codWallet: updatedWallet,
    },
    { status: 201 }
  );
}
