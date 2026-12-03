import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdminClient();
  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            method?: string;
          };
        };
      };
    };

    const event = String(payload.event || "");
    const entity = payload.payload?.payment?.entity;
    const rzpOrderId = entity?.order_id || null;
    const rzpPaymentId = entity?.id || null;
    const method = entity?.method || null;
    const nowIso = new Date().toISOString();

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

    return NextResponse.json({ ok: true, event });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing error" },
      { status: 400 }
    );
  }
}
