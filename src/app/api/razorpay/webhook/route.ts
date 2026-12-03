import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature" },
      { status: 401 }
    );
  }

  const supabase = getSupabaseAdminClient();
  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        qr_code?: {
          entity?: {
            id?: string;
            notes?: Record<string, unknown>;
          };
        };
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            qr_code_id?: string;
            amount?: number;
            method?: string;
            notes?: Record<string, unknown>;
          };
        };
      };
    };

    const event = String(payload.event || "");
    const qrEntity = payload.payload?.qr_code?.entity;
    const payEntity = payload.payload?.payment?.entity;
    const rzpOrderId = payEntity?.order_id || null;
    const rzpPaymentId = payEntity?.id || null;
    const qrId = qrEntity?.id || payEntity?.qr_code_id || null;
    const qrNotes = qrEntity?.notes || {};
    const payNotes = payEntity?.notes || {};
    const orderIdFromNotes = String(qrNotes.order_id || payNotes.order_id || "").trim() || null;
    const method = payEntity?.method || null;
    const nowIso = new Date().toISOString();

    // 1. Update razorpay_transactions table for Checkout orders
    if (rzpOrderId && (event === "payment.captured" || event === "order.paid")) {
      try {
        await supabase
          .from("razorpay_transactions")
          .update({
            razorpay_payment_id: rzpPaymentId,
            status: "paid",
            method,
            raw_payload: payload,
            updated_at: nowIso,
          })
          .eq("razorpay_order_id", rzpOrderId);
      } catch {}
    } else if (rzpOrderId && event === "payment.failed") {
      try {
        await supabase
          .from("razorpay_transactions")
          .update({
            razorpay_payment_id: rzpPaymentId,
            status: "failed",
            method,
            raw_payload: payload,
            updated_at: nowIso,
          })
          .eq("razorpay_order_id", rzpOrderId);
      } catch {}
    }

    // 2. Handle Dynamic UPI QR Pay-on-Delivery confirmation (qr_code.credited / payment.captured)
    if (
      (event === "qr_code.credited" || event === "payment.captured") &&
      (orderIdFromNotes || qrId)
    ) {
      let order: Record<string, unknown> | null = null;
      if (orderIdFromNotes) {
        const res = await supabase.from("orders").select("*").eq("id", orderIdFromNotes).maybeSingle();
        order = (res.data as Record<string, unknown> | null) ?? null;
      }
      if (!order && qrId) {
        const res = await supabase.from("orders").select("*").eq("razorpay_qr_id", qrId).maybeSingle();
        order = (res.data as Record<string, unknown> | null) ?? null;
      }

      if (order) {
        const alreadyPaid =
          String(order.payment_status || "").toUpperCase() === "PAID" &&
          Boolean(order.payment_collected);

        if (!alreadyPaid) {
          const targetId = String(order.id);
          await supabase
            .from("orders")
            .update({
              payment_status: "PAID",
              payment_method: "COD_UPI_QR",
              payment_collected: true,
              payment_collected_at: nowIso,
              razorpay_payment_id: rzpPaymentId || order.razorpay_payment_id || null,
              payment_reference: rzpPaymentId || qrId || order.payment_reference || null,
              payment_gateway: "razorpay_dynamic_qr",
              updated_at: nowIso,
            })
            .eq("id", targetId);

          try {
            await supabase.from("order_tracking_events").insert({
              order_id: targetId,
              partner_id: (order.delivery_partner_id as string | null) ?? null,
              status: "payment_collected",
              note: `Razorpay Dynamic UPI QR credited to Me-Kisan OS (${rzpPaymentId || qrId})`,
              created_at: nowIso,
            });
          } catch {}

          try {
            if (rzpPaymentId) {
              await supabase.from("razorpay_transactions").upsert(
                {
                  app_source: "cod_upi_qr",
                  order_id: targetId,
                  partner_id: (order.delivery_partner_id as string | null) ?? null,
                  razorpay_payment_id: rzpPaymentId,
                  amount:
                    typeof payEntity?.amount === "number"
                      ? Number((payEntity.amount / 100).toFixed(2))
                      : Number(order.total_amount ?? 0),
                  currency: "INR",
                  status: "paid",
                  method: method || "upi",
                  notes: qrNotes,
                  raw_payload: payload,
                  updated_at: nowIso,
                },
                { onConflict: "razorpay_payment_id" }
              );
            }
          } catch {}
        }
      }
    }

    return NextResponse.json({ ok: true, event });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing error" },
      { status: 400 }
    );
  }
}
