import type { User } from "@supabase/supabase-js";
import type { getSupabaseAdminClient } from "@/lib/supabase/server";
import type { DeliveryPartner } from "@/lib/types";
import { getIstWeekBoundaries } from "@/lib/payoutAndCod";

type AdminSupabase = ReturnType<typeof getSupabaseAdminClient>;
export type ReferralRole = "buyer" | "seller" | "partner";

export interface ReferralProgramSettings {
  referral_enabled: boolean;
  buyer_referral_enabled: boolean;
  buyer_referral_discount_pct: number;
  seller_referral_enabled: boolean;
  seller_referral_bonus_pct: number;
  partner_referral_enabled: boolean;
  partner_referral_bonus_amount: number;
  referrer_bonus_enabled: boolean;
  referral_bonus_referrer: number;
}

export const DEFAULT_REFERRAL_SETTINGS: ReferralProgramSettings = {
  referral_enabled: true,
  buyer_referral_enabled: true,
  buyer_referral_discount_pct: 10,
  seller_referral_enabled: true,
  seller_referral_bonus_pct: 10,
  partner_referral_enabled: true,
  partner_referral_bonus_amount: 25,
  referrer_bonus_enabled: false,
  referral_bonus_referrer: 50,
};

export interface PartnerReferralClaimRow {
  id: string;
  referral_code: string;
  referrer_user_id: string | null;
  referrer_role: ReferralRole | null;
  referee_user_id: string;
  referee_role: ReferralRole;
  partner_id: string | null;
  reward_type: string;
  configured_value: number;
  status: "pending" | "applied" | "rewarded" | "cancelled";
  order_id: string | null;
  reward_amount: number;
  referrer_reward_amount: number;
  referrer_rewarded: boolean;
  note: string | null;
  claimed_at: string;
  rewarded_at: string | null;
}

function isMissingReferralSchemaError(err?: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  if (code === "PGRST205" || code === "PGRST204" || code === "42P01" || code === "42703") {
    return true;
  }
  const msg = String(err.message || "").toLowerCase();
  return msg.includes("does not exist") || msg.includes("schema cache") || msg.includes("could not find");
}

export function buildDeterministicReferralCode(seedId: string, role: ReferralRole): string {
  const clean = String(seedId || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const suffix = clean || "2026";
  if (role === "partner") return `MK-${suffix}`;
  if (role === "seller") return `MKSELL-${suffix}`;
  return `MKBUY-${suffix}`;
}

export async function loadReferralSettings(supabase: AdminSupabase): Promise<ReferralProgramSettings> {
  try {
    const { data, error } = await supabase
      .from("app_system_settings")
      .select("*")
      .eq("setting_key", "default")
      .maybeSingle();

    if (error || !data) return { ...DEFAULT_REFERRAL_SETTINGS };
    const row = data as Record<string, unknown>;
    const num = (k: string, def: number, min = 0, max = 50000) => {
      const v = Number(row[k]);
      return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
    };
    const bool = (k: string, def: boolean) =>
      typeof row[k] === "boolean" ? (row[k] as boolean) : def;

    return {
      referral_enabled: bool("referral_enabled", true),
      buyer_referral_enabled: bool("buyer_referral_enabled", true),
      buyer_referral_discount_pct: num("buyer_referral_discount_pct", 10, 0, 100),
      seller_referral_enabled: bool("seller_referral_enabled", true),
      seller_referral_bonus_pct: num("seller_referral_bonus_pct", 10, 0, 100),
      partner_referral_enabled: bool("partner_referral_enabled", true),
      partner_referral_bonus_amount: num("partner_referral_bonus_amount", 25, 0, 10000),
      referrer_bonus_enabled: bool("referrer_bonus_enabled", false),
      referral_bonus_referrer: num("referral_bonus_referrer", 50, 0, 10000),
    };
  } catch {
    return { ...DEFAULT_REFERRAL_SETTINGS };
  }
}

export async function ensurePartnerReferralCode(
  supabase: AdminSupabase,
  params: { userId: string; partnerId?: string | null }
): Promise<string> {
  const code = buildDeterministicReferralCode(params.partnerId || params.userId, "partner");
  try {
    const { data: existing, error } = await supabase
      .from("referral_codes")
      .select("code")
      .eq("user_id", params.userId)
      .eq("role", "partner")
      .maybeSingle();

    if (!error && existing?.code) {
      return String(existing.code);
    }
    if (error && isMissingReferralSchemaError(error)) {
      return code;
    }

    const { data: upserted } = await supabase
      .from("referral_codes")
      .upsert(
        {
          user_id: params.userId,
          role: "partner",
          code,
          partner_id: params.partnerId || null,
        },
        { onConflict: "user_id,role" }
      )
      .select("code")
      .maybeSingle();

    if (upserted?.code) return String(upserted.code);
  } catch {}
  return code;
}

export async function resolveReferralCodeOwner(
  supabase: AdminSupabase,
  rawCode: string
): Promise<{
  code: string;
  userId: string;
  role: ReferralRole;
  shopId: string | null;
  partnerId: string | null;
} | null> {
  const cleanCode = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleanCode || cleanCode.length < 4) return null;

  try {
    const { data, error } = await supabase
      .from("referral_codes")
      .select("code, user_id, role, shop_id, partner_id")
      .eq("code", cleanCode)
      .maybeSingle();

    if (!error && data?.user_id) {
      return {
        code: String(data.code),
        userId: String(data.user_id),
        role: (data.role as ReferralRole) || "partner",
        shopId: data.shop_id ? String(data.shop_id) : null,
        partnerId: data.partner_id ? String(data.partner_id) : null,
      };
    }
  } catch {}

  if (cleanCode.startsWith("MK-")) {
    const { data: partners } = await supabase
      .from("delivery_partners")
      .select("id, user_id")
      .limit(500);
    for (const p of partners || []) {
      if (!p.user_id || !p.id) continue;
      if (buildDeterministicReferralCode(String(p.id), "partner") === cleanCode) {
        await ensurePartnerReferralCode(supabase, {
          userId: String(p.user_id),
          partnerId: String(p.id),
        });
        return {
          code: cleanCode,
          userId: String(p.user_id),
          role: "partner",
          shopId: null,
          partnerId: String(p.id),
        };
      }
    }
  }

  if (cleanCode.startsWith("MKSELL-")) {
    const { data: shops } = await supabase
      .from("agro_shops")
      .select("id, owner_user_id")
      .not("owner_user_id", "is", null)
      .limit(500);
    for (const s of shops || []) {
      if (!s.owner_user_id) continue;
      if (buildDeterministicReferralCode(String(s.owner_user_id), "seller") === cleanCode) {
        return {
          code: cleanCode,
          userId: String(s.owner_user_id),
          role: "seller",
          shopId: String(s.id),
          partnerId: null,
        };
      }
    }
  }

  if (cleanCode.startsWith("MKBUY-") || cleanCode.startsWith("MKSELL-")) {
    const targetRole: ReferralRole = cleanCode.startsWith("MKSELL-") ? "seller" : "buyer";
    try {
      const { data: usersPage } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of usersPage?.users || []) {
        if (buildDeterministicReferralCode(u.id, targetRole) === cleanCode) {
          return {
            code: cleanCode,
            userId: u.id,
            role: targetRole,
            shopId: null,
            partnerId: null,
          };
        }
      }
    } catch {}
  }

  return null;
}

function normPhone10(v: unknown): string {
  const digits = String(v ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : "";
}

export async function claimPartnerReferralCode(
  supabase: AdminSupabase,
  params: {
    user: User;
    rawCode: string;
    partnerId?: string | null;
    deviceId?: string | null;
    phone?: string | null;
    email?: string | null;
  }
): Promise<{
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  claim?: PartnerReferralClaimRow;
  settings?: ReferralProgramSettings;
}> {
  const settings = await loadReferralSettings(supabase);
  if (!settings.referral_enabled || !settings.partner_referral_enabled) {
    return {
      ok: false,
      status: 403,
      code: "REFERRAL_DISABLED",
      error: "Partner referral bonus program is currently turned off by Admin.",
    };
  }

  const cleanCode = String(params.rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleanCode || cleanCode.length < 4) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_CODE",
      error: "Please enter a valid referral code.",
    };
  }

  const { data: existingClaim, error: existErr } = await supabase
    .from("referral_claims")
    .select("*")
    .eq("referee_user_id", params.user.id)
    .eq("referee_role", "partner")
    .maybeSingle();

  if (existErr && isMissingReferralSchemaError(existErr)) {
    return {
      ok: false,
      status: 503,
      code: "MIGRATION_REQUIRED",
      error: "Database migration 026_referral_program_system.sql is required.",
    };
  }

  if (existingClaim) {
    return {
      ok: false,
      status: 409,
      code: "ALREADY_CLAIMED",
      error: `Referral code ${existingClaim.referral_code} is already applied on your Partner account.`,
    };
  }

  const owner = await resolveReferralCodeOwner(supabase, cleanCode);
  if (!owner) {
    return {
      ok: false,
      status: 404,
      code: "CODE_NOT_FOUND",
      error: "Referral code not found. Please check and try again.",
    };
  }

  if (owner.userId === params.user.id) {
    return {
      ok: false,
      status: 403,
      code: "SELF_REFERRAL_BLOCKED",
      error: "You cannot apply your own referral code.",
    };
  }

  try {
    const [{ data: refSec }, { data: meSec }] = await Promise.all([
      supabase
        .from("user_security_profiles")
        .select("phone_number, email, device_fingerprint_id, bank_account_hash")
        .eq("user_id", owner.userId)
        .maybeSingle(),
      supabase
        .from("user_security_profiles")
        .select("phone_number, email, device_fingerprint_id, bank_account_hash")
        .eq("user_id", params.user.id)
        .maybeSingle(),
    ]);

    const myPhone = normPhone10(params.phone || meSec?.phone_number || params.user.phone || "");
    const myEmail = String(params.email || meSec?.email || params.user.email || "").trim().toLowerCase();
    const myDevice = String(params.deviceId || meSec?.device_fingerprint_id || "").trim();

    if (refSec) {
      if (myPhone && refSec.phone_number && normPhone10(refSec.phone_number) === myPhone) {
        return {
          ok: false,
          status: 403,
          code: "SELF_REFERRAL_BLOCKED",
          error: "Self-referral using the same mobile number is not allowed.",
        };
      }
      if (myEmail && refSec.email && String(refSec.email).trim().toLowerCase() === myEmail) {
        return {
          ok: false,
          status: 403,
          code: "SELF_REFERRAL_BLOCKED",
          error: "Self-referral using the same email is not allowed.",
        };
      }
      if (myDevice && refSec.device_fingerprint_id && refSec.device_fingerprint_id === myDevice) {
        return {
          ok: false,
          status: 403,
          code: "SELF_REFERRAL_BLOCKED",
          error: "Referral from the same device is not allowed.",
        };
      }
      if (
        meSec?.bank_account_hash &&
        refSec.bank_account_hash &&
        meSec.bank_account_hash === refSec.bank_account_hash
      ) {
        return {
          ok: false,
          status: 403,
          code: "SELF_REFERRAL_BLOCKED",
          error: "Referral using the same bank account is not allowed.",
        };
      }
    }
  } catch {}

  const bonusAmt = settings.partner_referral_bonus_amount;
  const nowIso = new Date().toISOString();

  const { data: inserted, error: insErr } = await supabase
    .from("referral_claims")
    .insert({
      referral_code: owner.code,
      referrer_user_id: owner.userId,
      referrer_role: owner.role,
      referee_user_id: params.user.id,
      referee_role: "partner",
      partner_id: params.partnerId || null,
      reward_type: "partner_bonus_flat",
      configured_value: bonusAmt,
      max_cap_amount: 0,
      status: "pending",
      note: `₹${bonusAmt} extra bonus on next completed delivery`,
      claimed_at: nowIso,
      updated_at: nowIso,
    })
    .select("*")
    .single();

  if (insErr) {
    return {
      ok: false,
      status: 500,
      code: "DB_ERROR",
      error: insErr.message,
    };
  }

  return {
    ok: true,
    status: 201,
    claim: inserted as PartnerReferralClaimRow,
    settings,
  };
}

export async function reconcileAndComputePartnerReferralBonuses(
  supabase: AdminSupabase,
  partner: DeliveryPartner
): Promise<{
  totalBonus: number;
  todayBonus: number;
  weeklyBonus: number;
  claim: PartnerReferralClaimRow | null;
  bonuses: Array<{
    id: string;
    code: string;
    amount: number;
    order_id: string | null;
    rewarded_at: string | null;
    kind: "referee" | "referrer";
  }>;
}> {
  try {
    const settings = await loadReferralSettings(supabase);
    const { data: myClaimRow, error: claimErr } = await supabase
      .from("referral_claims")
      .select("*")
      .eq("referee_user_id", partner.user_id)
      .eq("referee_role", "partner")
      .maybeSingle();

    if (claimErr && isMissingReferralSchemaError(claimErr)) {
      return { totalBonus: 0, todayBonus: 0, weeklyBonus: 0, claim: null, bonuses: [] };
    }

    let myClaim = (myClaimRow as PartnerReferralClaimRow | null) || null;

    if (
      myClaim &&
      myClaim.status === "pending" &&
      settings.referral_enabled &&
      settings.partner_referral_enabled &&
      settings.partner_referral_bonus_amount > 0
    ) {
      const { data: deliveredOrders } = await supabase
        .from("orders")
        .select("id, order_code, status, delivery_status, payout_hold, delivered_at, updated_at, created_at")
        .eq("delivery_mode", "delivery")
        .eq("delivery_partner_id", partner.id)
        .or("delivery_status.eq.delivered,status.eq.delivered")
        .gte("updated_at", myClaim.claimed_at)
        .order("updated_at", { ascending: true })
        .limit(20);

      const eligibleOrder = (deliveredOrders || []).find((o) => {
        const code = String(o.order_code || "").toUpperCase();
        const held = Boolean((o as { payout_hold?: boolean }).payout_hold);
        return (
          !held &&
          (!code || !code.startsWith("ENQ-")) &&
          o.status !== "cancelled" &&
          o.status !== "rejected"
        );
      });

      if (eligibleOrder) {
        const bonusAmt = Math.round(settings.partner_referral_bonus_amount * 100) / 100;
        const nowIso = new Date().toISOString();
        const { data: updated } = await supabase
          .from("referral_claims")
          .update({
            status: "rewarded",
            order_id: eligibleOrder.id,
            partner_id: partner.id,
            configured_value: bonusAmt,
            reward_amount: bonusAmt,
            rewarded_at: eligibleOrder.delivered_at || nowIso,
            updated_at: nowIso,
            note: `₹${bonusAmt} extra bonus on delivery #${eligibleOrder.order_code || String(eligibleOrder.id).slice(0, 6)}`,
          })
          .eq("id", myClaim.id)
          .eq("status", "pending")
          .select("*")
          .maybeSingle();

        if (updated) {
          myClaim = updated as PartnerReferralClaimRow;
          try {
            await supabase
              .from("orders")
              .update({ partner_referral_bonus: bonusAmt })
              .eq("id", eligibleOrder.id);
          } catch {}

          if (
            settings.referrer_bonus_enabled &&
            settings.referral_bonus_referrer > 0 &&
            myClaim.referrer_user_id &&
            !myClaim.referrer_rewarded
          ) {
            const refAmt = Math.round(settings.referral_bonus_referrer * 100) / 100;
            await supabase
              .from("referral_claims")
              .update({
                referrer_reward_amount: refAmt,
                referrer_rewarded: true,
                updated_at: nowIso,
              })
              .eq("id", myClaim.id)
              .eq("referrer_rewarded", false);

            if (myClaim.referrer_role === "buyer") {
              try {
                await supabase.from("buyer_wallet_transactions").insert({
                  user_id: myClaim.referrer_user_id,
                  order_id: eligibleOrder.id,
                  tx_type: "referral_credit",
                  amount: refAmt,
                  note: `Referral reward for code ${myClaim.referral_code}`,
                  created_at: nowIso,
                });
              } catch {}
            }
          }
        }
      }
    }

    const bonuses: Array<{
      id: string;
      code: string;
      amount: number;
      order_id: string | null;
      rewarded_at: string | null;
      kind: "referee" | "referrer";
    }> = [];

    if (myClaim && myClaim.status === "rewarded" && Number(myClaim.reward_amount || 0) > 0) {
      bonuses.push({
        id: myClaim.id,
        code: myClaim.referral_code,
        amount: Number(myClaim.reward_amount),
        order_id: myClaim.order_id,
        rewarded_at: myClaim.rewarded_at,
        kind: "referee",
      });
    }

    const { data: referrerClaims } = await supabase
      .from("referral_claims")
      .select("id, referral_code, referrer_reward_amount, order_id, rewarded_at")
      .eq("referrer_user_id", partner.user_id)
      .eq("referrer_role", "partner")
      .eq("referrer_rewarded", true)
      .gt("referrer_reward_amount", 0);

    for (const rc of referrerClaims || []) {
      bonuses.push({
        id: String(rc.id),
        code: String(rc.referral_code),
        amount: Number(rc.referrer_reward_amount || 0),
        order_id: rc.order_id ? String(rc.order_id) : null,
        rewarded_at: rc.rewarded_at ? String(rc.rewarded_at) : null,
        kind: "referrer",
      });
    }

    const { todayStartMs, weekStartMs } = getIstWeekBoundaries();
    let totalBonus = 0;
    let todayBonus = 0;
    let weeklyBonus = 0;

    for (const b of bonuses) {
      totalBonus += b.amount;
      const ms = b.rewarded_at ? new Date(b.rewarded_at).getTime() : 0;
      if (ms >= weekStartMs) weeklyBonus += b.amount;
      if (ms >= todayStartMs) todayBonus += b.amount;
    }

    return {
      totalBonus: Math.round(totalBonus * 100) / 100,
      todayBonus: Math.round(todayBonus * 100) / 100,
      weeklyBonus: Math.round(weeklyBonus * 100) / 100,
      claim: myClaim,
      bonuses,
    };
  } catch {
    return { totalBonus: 0, todayBonus: 0, weeklyBonus: 0, claim: null, bonuses: [] };
  }
}
