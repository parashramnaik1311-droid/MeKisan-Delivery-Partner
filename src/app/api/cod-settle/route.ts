import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { computeCodWalletState, insertCodSettlement } from "@/lib/payoutAndCod";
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
  if (currentWallet.payableToCompany <= 0) {
    return NextResponse.json({ error: "No pending COD cash payable right now." }, { status: 400 });
  }

  const settleAmount = Math.min(requestedAmount, currentWallet.payableToCompany);
  const validMethods = new Set<CodSettlementMethod>([
    "upi",
    "net_banking",
    "debit_card",
    "billdesk",
  ]);
  const method: CodSettlementMethod =
    body.paymentMethod && validMethods.has(body.paymentMethod)
      ? body.paymentMethod
      : "upi";

  const gateway =
    String(body.paymentGateway || "").trim() ||
    (method === "upi"
      ? "UPI (GPay / PhonePe / Paytm)"
      : method === "billdesk"
      ? "BillDesk / Payments Bank"
      : method === "debit_card"
      ? "Debit Card"
      : "Net Banking");

  const referenceId =
    String(body.referenceId || "").trim().toUpperCase() ||
    `CODS-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const settlement = await insertCodSettlement(supabase, {
    partner_id: partner.id,
    amount: settleAmount,
    payment_method: method,
    payment_gateway: gateway,
    reference_id: referenceId,
    note: `Online COD settlement via ${gateway}`,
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
