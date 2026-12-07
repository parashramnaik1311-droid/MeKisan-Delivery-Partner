import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import {
  claimPartnerReferralCode,
  ensurePartnerReferralCode,
  loadReferralSettings,
  reconcileAndComputePartnerReferralBonuses,
} from "@/lib/referral";
import type { DeliveryPartner } from "@/lib/types";

export async function GET(request: Request) {
  const settings = await loadReferralSettings(getSupabaseAdminClient());
  const { user } = await getAuthUserFromRequest(request);

  if (!user) {
    return NextResponse.json(
      { settings, authenticated: false, partner: null },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const supabase = getSupabaseAdminClient();
  const { data: partnerRow } = await supabase
    .from("delivery_partners")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const partner = (partnerRow as DeliveryPartner | null) || null;
  const ownCode = await ensurePartnerReferralCode(supabase, {
    userId: user.id,
    partnerId: partner?.id || null,
  });

  let referredCount = 0;
  try {
    const { data: refRows } = await supabase
      .from("referral_claims")
      .select("id, status")
      .eq("referrer_user_id", user.id);
    if (Array.isArray(refRows)) {
      referredCount = refRows.filter((r) => r.status !== "cancelled").length;
    }
  } catch {}

  let claim = null;
  let totalBonusEarned = 0;
  let bonuses: Array<{
    id: string;
    code: string;
    amount: number;
    order_id: string | null;
    rewarded_at: string | null;
    kind: "referee" | "referrer";
  }> = [];

  if (partner) {
    const rec = await reconcileAndComputePartnerReferralBonuses(supabase, partner);
    claim = rec.claim;
    totalBonusEarned = rec.totalBonus;
    bonuses = rec.bonuses;
  } else {
    try {
      const { data: c } = await supabase
        .from("referral_claims")
        .select("*")
        .eq("referee_user_id", user.id)
        .eq("referee_role", "partner")
        .maybeSingle();
      claim = c || null;
    } catch {}
  }

  return NextResponse.json(
    {
      settings,
      authenticated: true,
      partner: {
        ownCode,
        claim,
        referredCount,
        totalBonusEarned,
        bonuses,
      },
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: partnerRow } = await supabase
    .from("delivery_partners")
    .select("id, phone")
    .eq("user_id", user.id)
    .maybeSingle();

  const rawCode = String(body.referral_code ?? body.code ?? "").trim();
  const deviceId =
    String(body.device_fingerprint_id || request.headers.get("x-device-id") || "").trim() || null;

  const result = await claimPartnerReferralCode(supabase, {
    user,
    rawCode,
    partnerId: partnerRow?.id ? String(partnerRow.id) : null,
    deviceId,
    phone: partnerRow?.phone ? String(partnerRow.phone) : null,
    email: user.email || null,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status }
    );
  }

  return NextResponse.json(
    { ok: true, claim: result.claim, settings: result.settings },
    { status: 201 }
  );
}
