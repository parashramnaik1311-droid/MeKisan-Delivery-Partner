import { createHash } from "crypto";
import type { getSupabaseAdminClient } from "@/lib/supabase/server";
import { decryptBankValue } from "@/lib/crypto";
import { haversineMeters } from "@/lib/geo";
import type { DeliveryPartner } from "@/lib/types";

type AdminSupabase = ReturnType<typeof getSupabaseAdminClient>;

export function hashBankAccountNumber(raw: string | null | undefined): string | null {
  const plain = decryptBankValue(raw).replace(/\D/g, "");
  if (!plain || plain.length < 6) return null;
  return createHash("sha256").update(`mekisan-bank-v1:${plain}`).digest("hex");
}

function normPhone10(val: unknown): string {
  const digits = String(val ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : "";
}

function normEmail(val: unknown): string {
  return String(val ?? "").trim().toLowerCase();
}

function normId(val: unknown): string {
  return String(val ?? "").trim().toLowerCase();
}

export interface AssignmentValidationResult {
  allowed: boolean;
  code?: string;
  reason?: string;
  matchedIdentifiers: string[];
  fraudFlagged: boolean;
  payoutHold: boolean;
  fraudReason: string | null;
  gpsDistanceMeters: number | null;
}

/**
 * Validates rider assignment against:
 * 1) Same user checks (rider_user_id === buyer_user_id || seller_owner_id)
 * 2) Linked identifier matching (phone, email, bank_account_hash, upi_id, device_fingerprint_id)
 * 3) Repeated <= 50m GPS proximity collusion detection & payout hold
 * 4) Optional Supabase Edge Function 'validate-order-assignment' verification
 */
export async function validateRiderOrderAssignment(
  supabase: AdminSupabase,
  params: {
    orderId: string;
    partner: DeliveryPartner;
    requestDeviceId?: string | null;
  }
): Promise<AssignmentValidationResult> {
  const { orderId, partner, requestDeviceId } = params;

  const { data: order } = await supabase
    .from("orders")
    .select(
      "*, agro_shops(id, owner_user_id, shop_name, phone, whatsapp, lat, lng, device_fingerprint_id, upi_id, bank_account_hash)"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (!order) {
    return {
      allowed: false,
      code: "ORDER_NOT_FOUND",
      reason: "Order not found.",
      matchedIdentifiers: [],
      fraudFlagged: false,
      payoutHold: false,
      fraudReason: null,
      gpsDistanceMeters: null,
    };
  }

  if (order.delivery_mode === "SELLER_SELF_DELIVERY") {
    return {
      allowed: false,
      code: "SELF_DELIVERY_ORDER",
      reason: "This order is fulfilled directly by the Merchant (SELLER_SELF_DELIVERY).",
      matchedIdentifiers: [],
      fraudFlagged: false,
      payoutHold: false,
      fraudReason: null,
      gpsDistanceMeters: null,
    };
  }

  if (String(partner.kyc_status || "").toLowerCase() !== "verified") {
    return {
      allowed: false,
      code: "KYC_NOT_VERIFIED",
      reason: "Your KYC must be VERIFIED by Admin before accepting orders.",
      matchedIdentifiers: [],
      fraudFlagged: false,
      payoutHold: false,
      fraudReason: null,
      gpsDistanceMeters: null,
    };
  }

  // If Supabase Edge Function URL & Service Key are configured, invoke it as well
  const edgeUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (edgeUrl && serviceKey && process.env.ENABLE_EDGE_FRAUD_WEBHOOK === "true") {
    try {
      const efRes = await fetch(`${edgeUrl}/functions/v1/validate-order-assignment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          orderId,
          riderPartnerId: partner.id,
          deviceFingerprintId: requestDeviceId || partner.primary_device_id || partner.device_fingerprint_id || "",
        }),
        signal: AbortSignal.timeout(3500),
      });
      if (efRes.status === 403 || efRes.status === 409) {
        const efJson = await efRes.json().catch(() => ({}));
        if (efJson?.allowed === false) {
          return {
            allowed: false,
            code: String(efJson.code || "ANTI_FRAUD_COLLUSION_BLOCKED"),
            reason: String(efJson.error || "Blocked by anti-fraud validation"),
            matchedIdentifiers: Array.isArray(efJson.matchedIdentifiers) ? efJson.matchedIdentifiers : [],
            fraudFlagged: false,
            payoutHold: false,
            fraudReason: null,
            gpsDistanceMeters: null,
          };
        }
      }
    } catch {
      // Fallback transparently to built-in server validation below
    }
  }

  const shop = order.agro_shops as {
    id?: string;
    owner_user_id?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    lat?: number | null;
    lng?: number | null;
    device_fingerprint_id?: string | null;
    upi_id?: string | null;
    bank_account_hash?: string | null;
  } | null;

  const buyerUserId = order.farmer_user_id ? String(order.farmer_user_id) : null;
  const sellerOwnerId = shop?.owner_user_id ? String(shop.owner_user_id) : null;
  const riderUserId = partner.user_id ? String(partner.user_id) : null;

  const matched: string[] = [];
  if (riderUserId && buyerUserId && riderUserId === buyerUserId) {
    matched.push("user_id (rider===buyer)");
  }
  if (riderUserId && sellerOwnerId && riderUserId === sellerOwnerId) {
    matched.push("user_id (rider===seller_owner)");
  }

  let buyerSec: Record<string, unknown> | null = null;
  let sellerSec: Record<string, unknown> | null = null;
  let riderSec: Record<string, unknown> | null = null;
  let buyerEmail = "";
  let sellerEmail = "";
  let riderEmail = normEmail(partner.email);

  try {
    const [bS, sS, rS, bU, sU, rU] = await Promise.all([
      buyerUserId
        ? supabase.from("user_security_profiles").select("*").eq("user_id", buyerUserId).maybeSingle()
        : Promise.resolve({ data: null }),
      sellerOwnerId
        ? supabase.from("user_security_profiles").select("*").eq("user_id", sellerOwnerId).maybeSingle()
        : Promise.resolve({ data: null }),
      riderUserId
        ? supabase.from("user_security_profiles").select("*").eq("user_id", riderUserId).maybeSingle()
        : Promise.resolve({ data: null }),
      buyerUserId ? supabase.auth.admin.getUserById(buyerUserId).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      sellerOwnerId ? supabase.auth.admin.getUserById(sellerOwnerId).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      riderUserId ? supabase.auth.admin.getUserById(riderUserId).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
    ]);
    buyerSec = (bS?.data as Record<string, unknown>) || null;
    sellerSec = (sS?.data as Record<string, unknown>) || null;
    riderSec = (rS?.data as Record<string, unknown>) || null;
    buyerEmail = normEmail(bU?.data?.user?.email || buyerSec?.email);
    sellerEmail = normEmail(sU?.data?.user?.email || sellerSec?.email);
    if (!riderEmail) riderEmail = normEmail(rU?.data?.user?.email || riderSec?.email);
  } catch {}

  const buyerPhones = new Set([normPhone10(order.mobile), normPhone10(buyerSec?.phone_number)].filter(Boolean));
  const sellerPhones = new Set([normPhone10(shop?.phone), normPhone10(shop?.whatsapp), normPhone10(sellerSec?.phone_number)].filter(Boolean));
  const riderPhones = new Set([normPhone10(partner.phone), normPhone10(riderSec?.phone_number)].filter(Boolean));

  for (const rp of riderPhones) {
    if (buyerPhones.has(rp)) matched.push(`phone_number:buyer(${rp})`);
    if (sellerPhones.has(rp)) matched.push(`phone_number:seller(${rp})`);
  }

  if (riderEmail) {
    if (buyerEmail && riderEmail === buyerEmail) matched.push("email:buyer");
    if (sellerEmail && riderEmail === sellerEmail) matched.push("email:seller");
  }

  const riderDevices = new Set(
    [
      normId(partner.primary_device_id),
      normId(partner.device_fingerprint_id),
      normId(riderSec?.device_fingerprint_id),
      normId(requestDeviceId),
    ].filter(Boolean)
  );
  const buyerDevices = new Set([normId(order.buyer_device_id), normId(buyerSec?.device_fingerprint_id)].filter(Boolean));
  const sellerDevices = new Set(
    [normId(order.seller_device_id), normId(shop?.device_fingerprint_id), normId(sellerSec?.device_fingerprint_id)].filter(Boolean)
  );

  for (const rd of riderDevices) {
    if (buyerDevices.has(rd)) matched.push("device_fingerprint_id:buyer");
    if (sellerDevices.has(rd)) matched.push("device_fingerprint_id:seller");
  }

  const riderUpi = normId(partner.upi_id || riderSec?.upi_id);
  const buyerUpi = normId(buyerSec?.upi_id);
  const sellerUpi = normId(shop?.upi_id || sellerSec?.upi_id);
  if (riderUpi) {
    if (buyerUpi && riderUpi === buyerUpi) matched.push("upi_id:buyer");
    if (sellerUpi && riderUpi === sellerUpi) matched.push("upi_id:seller");
  }

  const riderBankHash =
    normId(partner.bank_account_hash) ||
    normId(hashBankAccountNumber(partner.bank_account_number)) ||
    normId(riderSec?.bank_account_hash);
  const buyerBankHash = normId(buyerSec?.bank_account_hash);
  const sellerBankHash = normId(shop?.bank_account_hash || sellerSec?.bank_account_hash);
  if (riderBankHash) {
    if (buyerBankHash && riderBankHash === buyerBankHash) matched.push("bank_account_number:buyer");
    if (sellerBankHash && riderBankHash === sellerBankHash) matched.push("bank_account_number:seller");
  }

  if (matched.length > 0) {
    const details = `Assignment rejected: matched linked identifiers between Rider and Buyer/Seller (${matched.join(", ")})`;
    try {
      await supabase.from("admin_fraud_alerts").insert({
        order_id: orderId,
        alert_type: "COLLUSION_IDENTIFIER_MATCH",
        severity: "critical",
        buyer_user_id: buyerUserId,
        seller_user_id: sellerOwnerId,
        rider_id: partner.id,
        matched_identifiers: matched,
        details,
      });
    } catch {}

    return {
      allowed: false,
      code: "ANTI_FRAUD_COLLUSION_BLOCKED",
      reason: details,
      matchedIdentifiers: matched,
      fraudFlagged: true,
      payoutHold: true,
      fraudReason: details,
      gpsDistanceMeters: null,
    };
  }

  // GPS Proximity Fraud Flag <= 50 meters across multiple orders for same rider
  const gpsDistM = haversineMeters(shop?.lat, shop?.lng, order.buyer_lat, order.buyer_lng);
  let fraudFlagged = false;
  let payoutHold = false;
  let fraudReason: string | null = null;

  if (gpsDistM !== null && gpsDistM <= 50) {
    try {
      const { data: priorRows } = await supabase
        .from("orders")
        .select("id, shop_id, buyer_lat, buyer_lng")
        .eq("delivery_partner_id", partner.id)
        .neq("id", orderId)
        .limit(30);

      const priorShopIds = Array.from(
        new Set((priorRows || []).map((r) => r.shop_id).filter(Boolean))
      );
      const shopCoordMap = new Map<string, { lat: number | null; lng: number | null }>();
      if (priorShopIds.length > 0) {
        const { data: sRows } = await supabase
          .from("agro_shops")
          .select("id, lat, lng")
          .in("id", priorShopIds);
        for (const sr of sRows || []) {
          shopCoordMap.set(sr.id, { lat: sr.lat, lng: sr.lng });
        }
      }

      const closeCount = (priorRows || []).filter((po) => {
        const sc = po.shop_id ? shopCoordMap.get(po.shop_id) : null;
        const d = haversineMeters(sc?.lat, sc?.lng, po.buyer_lat, po.buyer_lng);
        return d !== null && d <= 50;
      }).length;

      if (closeCount >= 1) {
        fraudFlagged = true;
        payoutHold = true;
        fraudReason = `Suspected Collusion / Fake Order: Shop pickup & Buyer drop coordinates within ${gpsDistM.toFixed(
          1
        )}m repeatedly (${closeCount + 1} orders by same rider). Rider payout held for admin review.`;

        await supabase.from("admin_fraud_alerts").insert({
          order_id: orderId,
          alert_type: "GPS_PROXIMITY_COLLUSION",
          severity: "high",
          buyer_user_id: buyerUserId,
          seller_user_id: sellerOwnerId,
          rider_id: partner.id,
          matched_identifiers: [`gps_distance_${gpsDistM.toFixed(1)}m`],
          gps_distance_m: gpsDistM,
          details: fraudReason,
        });
      }
    } catch {}
  }

  return {
    allowed: true,
    matchedIdentifiers: [],
    fraudFlagged,
    payoutHold,
    fraudReason,
    gpsDistanceMeters: gpsDistM,
  };
}
