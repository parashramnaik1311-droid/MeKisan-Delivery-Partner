import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";
import { createRazorpayDynamicQr, fetchRazorpayQrStatus } from "@/lib/razorpay";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function isMissingColumnErr(message?: string, code?: string): boolean {
  const m = (message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    m.includes("column") ||
    m.includes("schema cache")
  );
}

/**
 * POST /api/razorpay/create-qr
 * Generates (or reuses unexpired) single-use fixed-amount Me-Kisan OS Dynamic UPI QR code
 * for an assigned Delivery Partner collecting UPI Pay-on-Delivery at buyer drop-off.
 */
export async function POST(request: Request) {
  const { user, error: authErr } = await getAuthUserFromRequest(request);
  if (!user) {
    return jsonNoStore({ error: authErr || "Unauthorized" }, 401);
  }

  let body: { orderId?: string; order_id?: string };
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid JSON body" }, 400);
  }

  const orderId = String(body.orderId || body.order_id || "").trim();
  if (!orderId) {
    return jsonNoStore({ error: "orderId is required" }, 400);
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner, error: partnerErr } = await supabase
    .from("delivery_partners")
    .select("id, user_id, full_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (partnerErr || !partner) {
    return jsonNoStore({ error: "Delivery partner profile not found" }, 403);
  }

  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (orderErr || !order) {
    return jsonNoStore({ error: "Order not found" }, 404);
  }

  if (order.delivery_partner_id !== partner.id) {
    return jsonNoStore({ error: "You are not assigned to this order" }, 403);
  }

  const isAlreadyPaid =
    String(order.payment_status || "").toUpperCase() === "PAID" ||
    Boolean(order.payment_collected);

  if (isAlreadyPaid) {
    return jsonNoStore(
      {
        error: "Order payment is already confirmed as PAID",
        alreadyPaid: true,
        paymentStatus: "PAID",
        paymentCollected: true,
        orderNumber: order.order_code || order.id,
      },
      409
    );
  }

  const orderNumber = String(order.order_code || order.order_number || order.id);
  const amountInr = Number(order.total_amount ?? 0);

  // Reuse active unexpired QR code if one already exists
  if (
    order.razorpay_qr_id &&
    order.razorpay_qr_image_url &&
    order.razorpay_qr_expires_at &&
    new Date(order.razorpay_qr_expires_at).getTime() > Date.now()
  ) {
    return jsonNoStore({
      qrId: order.razorpay_qr_id,
      imageUrl: order.razorpay_qr_image_url,
      expiresAt: order.razorpay_qr_expires_at,
      amount: amountInr,
      orderNumber,
      reused: true,
    });
  }

  try {
    const qr = await createRazorpayDynamicQr({
      orderId: order.id,
      orderNumber,
      deliveryPartnerId: partner.id,
      amountInr,
    });

    const nowIso = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from("orders")
      .update({
        razorpay_qr_id: qr.qrId,
        razorpay_qr_image_url: qr.imageUrl,
        razorpay_qr_expires_at: qr.expiresAt,
        payment_method: "COD_UPI_QR",
        payment_status: "PENDING",
        payment_gateway: "razorpay_dynamic_qr",
        updated_at: nowIso,
      })
      .eq("id", order.id);

    if (updateErr && isMissingColumnErr(updateErr.message, updateErr.code)) {
      // Safe fallback before migration 016 is applied on remote DB
      await supabase
        .from("orders")
        .update({
          payment_method: "COD_UPI_QR",
          payment_reference: qr.qrId,
          updated_at: nowIso,
        })
        .eq("id", order.id);
    }

    return jsonNoStore({
      qrId: qr.qrId,
      imageUrl: qr.imageUrl,
      expiresAt: qr.expiresAt,
      amount: qr.amountInr,
      orderNumber,
      reused: false,
    });
  } catch (err) {
    return jsonNoStore(
      { error: err instanceof Error ? err.message : "Failed to create Razorpay QR" },
      502
    );
  }
}

/**
 * GET /api/razorpay/create-qr?orderId=...&qrId=...
 * Live status endpoint combining Supabase order state and Razorpay QR Payments API check
 * so real-time confirmation works even when webhooks cannot reach localhost.
 */
export async function GET(request: Request) {
  const { user, error: authErr } = await getAuthUserFromRequest(request);
  if (!user) {
    return jsonNoStore({ error: authErr || "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const orderId = String(url.searchParams.get("orderId") || "").trim();
  const hintQrId = String(url.searchParams.get("qrId") || "").trim();
  if (!orderId) {
    return jsonNoStore({ error: "orderId is required" }, 400);
  }

  const supabase = getSupabaseAdminClient();
  const { data: partner } = await supabase
    .from("delivery_partners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!partner) {
    return jsonNoStore({ error: "Delivery partner profile not found" }, 403);
  }

  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("delivery_partner_id", partner.id)
    .maybeSingle();

  if (orderErr || !order) {
    return jsonNoStore({ error: "Assigned order not found" }, 404);
  }

  const dbPaid =
    String(order.payment_status || "").toUpperCase() === "PAID" ||
    Boolean(order.payment_collected);

  if (dbPaid) {
    return jsonNoStore({
      orderId: order.id,
      orderNumber: order.order_code || order.id,
      paymentStatus: "PAID",
      paymentCollected: true,
      paymentMethod: order.payment_method || "COD_UPI_QR",
      paymentId: order.razorpay_payment_id || order.payment_reference || null,
      qrId: order.razorpay_qr_id || hintQrId || null,
      imageUrl: order.razorpay_qr_image_url || null,
      expiresAt: order.razorpay_qr_expires_at || null,
    });
  }

  const activeQrId = String(order.razorpay_qr_id || hintQrId || "").trim();
  if (activeQrId) {
    try {
      const rzpStatus = await fetchRazorpayQrStatus(activeQrId);
      if (rzpStatus.paid) {
        const nowIso = new Date().toISOString();
        const paymentRef = rzpStatus.paymentId || activeQrId;
        const { error: updErr } = await supabase
          .from("orders")
          .update({
            payment_status: "PAID",
            payment_method: "COD_UPI_QR",
            payment_collected: true,
            payment_collected_at: nowIso,
            razorpay_payment_id: rzpStatus.paymentId,
            payment_reference: paymentRef,
            payment_gateway: "razorpay_dynamic_qr",
            updated_at: nowIso,
          })
          .eq("id", order.id);

        if (updErr && isMissingColumnErr(updErr.message, updErr.code)) {
          await supabase
            .from("orders")
            .update({
              payment_method: "COD_UPI_QR",
              payment_collected: true,
              payment_collected_at: nowIso,
              payment_reference: paymentRef,
              updated_at: nowIso,
            })
            .eq("id", order.id);
        }

        try {
          await supabase.from("order_tracking_events").insert({
            order_id: order.id,
            partner_id: partner.id,
            status: "payment_collected",
            note: `Razorpay Dynamic UPI QR paid to Me-Kisan OS (${paymentRef})`,
            created_at: nowIso,
          });
        } catch {}

        try {
          if (rzpStatus.paymentId) {
            await supabase.from("razorpay_transactions").upsert(
              {
                app_source: "cod_upi_qr",
                order_id: order.id,
                partner_id: partner.id,
                razorpay_payment_id: rzpStatus.paymentId,
                amount: Number(order.total_amount ?? 0),
                currency: "INR",
                status: "paid",
                method: "upi",
                notes: { brand: "Me-Kisan OS", qr_id: activeQrId },
                updated_at: nowIso,
              },
              { onConflict: "razorpay_payment_id" }
            );
          }
        } catch {}

        return jsonNoStore({
          orderId: order.id,
          orderNumber: order.order_code || order.id,
          paymentStatus: "PAID",
          paymentCollected: true,
          paymentMethod: "COD_UPI_QR",
          paymentId: paymentRef,
          qrId: activeQrId,
          imageUrl: order.razorpay_qr_image_url || null,
          expiresAt: order.razorpay_qr_expires_at || null,
        });
      }
    } catch {
      // Return current DB status cleanly if Razorpay poll fails momentarily
    }
  }

  return jsonNoStore({
    orderId: order.id,
    orderNumber: order.order_code || order.id,
    paymentStatus: String(order.payment_status || "PENDING").toUpperCase(),
    paymentCollected: false,
    paymentMethod: order.payment_method || "COD_UPI_QR",
    paymentId: null,
    qrId: activeQrId || null,
    imageUrl: order.razorpay_qr_image_url || null,
    expiresAt: order.razorpay_qr_expires_at || null,
  });
}
