import { createHmac, timingSafeEqual } from "crypto";

export interface RazorpayConfig {
  configured: boolean;
  keyId: string | null;
  keySecretConfigured: boolean;
  webhookSecretConfigured: boolean;
  payoutsConfigured: boolean;
  mode: "live" | "test" | "unconfigured";
}

function cleanEnvVal(value: string | undefined): string {
  if (!value) return "";
  return value.replace(/\\n/g, "").replace(/^['"\s]+|['"\s]+$/g, "").trim();
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId =
    cleanEnvVal(process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) ||
    null;
  const keySecret = cleanEnvVal(process.env.RAZORPAY_KEY_SECRET);
  const webhookSecret = cleanEnvVal(process.env.RAZORPAY_WEBHOOK_SECRET);
  const payoutAccount = cleanEnvVal(process.env.RAZORPAYX_ACCOUNT_NUMBER);

  const configured = Boolean(keyId && keySecret);
  const mode = !configured
    ? "unconfigured"
    : keyId!.startsWith("rzp_live_")
    ? "live"
    : "test";

  return {
    configured,
    keyId,
    keySecretConfigured: Boolean(keySecret),
    webhookSecretConfigured: Boolean(webhookSecret),
    payoutsConfigured: Boolean(configured && payoutAccount),
    mode,
  };
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  configured: boolean;
  mode: RazorpayConfig["mode"];
  keyId: string | null;
  order: {
    id: string;
    amount: number;
    currency: string;
    receipt: string;
    status: string;
  };
}> {
  const cfg = getRazorpayConfig();
  const amountPaise = Math.max(100, Math.round(Number(params.amountInr) * 100));
  const cleanReceipt = String(params.receipt || `rcpt_${Date.now()}`).slice(0, 40);

  if (!cfg.configured || !cfg.keyId) {
    return {
      configured: false,
      mode: "unconfigured",
      keyId: null,
      order: {
        id: `order_pending_setup_${Date.now()}`,
        amount: amountPaise,
        currency: "INR",
        receipt: cleanReceipt,
        status: "pre_live_ready",
      },
    };
  }

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${keySecret}`).toString("base64")}`;

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: cleanReceipt,
      notes: params.notes || {},
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    currency?: string;
    receipt?: string;
    status?: string;
    error?: { description?: string };
  };

  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.description || `Razorpay order creation failed (${res.status})`);
  }

  return {
    configured: true,
    mode: cfg.mode,
    keyId: cfg.keyId,
    order: {
      id: data.id,
      amount: Number(data.amount || amountPaise),
      currency: data.currency || "INR",
      receipt: data.receipt || cleanReceipt,
      status: data.status || "created",
    },
  };
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keySecret) return false;

  const orderId = String(params.orderId || "").trim();
  const paymentId = String(params.paymentId || "").trim();
  const signature = String(params.signature || "").trim();
  if (!orderId || !paymentId || !signature) return false;

  const expected = createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  headerSignature: string | null | undefined
): boolean {
  const secret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  const sig = String(headerSignature || "").trim();
  if (!secret || !sig || !rawBody) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function initiateRazorpayXPayout(params: {
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  amountInr: number;
  referenceId: string;
  purpose: "payout" | "vendor bill";
}): Promise<{
  mode: "razorpayx_imps" | "queued_pre_live";
  payoutId: string | null;
  status: string;
}> {
  const cfg = getRazorpayConfig();
  const sourceAccount = (process.env.RAZORPAYX_ACCOUNT_NUMBER || "").trim();
  if (!cfg.payoutsConfigured || !cfg.keyId || !sourceAccount) {
    return {
      mode: "queued_pre_live",
      payoutId: null,
      status: "queued_until_razorpayx_live",
    };
  }

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${keySecret}`).toString("base64")}`;
  const amountPaise = Math.max(100, Math.round(Number(params.amountInr) * 100));

  const res = await fetch("https://api.razorpay.com/v1/payouts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify({
      account_number: sourceAccount,
      amount: amountPaise,
      currency: "INR",
      mode: "IMPS",
      purpose: params.purpose,
      reference_id: params.referenceId,
      narration: `MKPartner ${params.referenceId}`.slice(0, 30),
      fund_account: {
        account_type: "bank_account",
        bank_account: {
          name: params.accountHolder,
          ifsc: params.ifsc,
          account_number: params.accountNumber,
        },
        contact: {
          name: params.accountHolder,
          type: "employee",
          reference_id: params.referenceId,
        },
      },
      queue_if_low_balance: true,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    error?: { description?: string };
  };

  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.description || `RazorpayX payout failed (${res.status})`);
  }

  return {
    mode: "razorpayx_imps",
    payoutId: data.id,
    status: data.status || "processing",
  };
}

export async function createRazorpayDynamicQr(params: {
  orderId: string;
  orderNumber: string;
  deliveryPartnerId: string;
  amountInr: number;
  closeByUnix?: number;
}): Promise<{
  qrId: string;
  imageUrl: string;
  expiresAt: string;
  closeByUnix: number;
  amountInr: number;
}> {
  const cfg = getRazorpayConfig();
  if (!cfg.configured || !cfg.keyId) {
    throw new Error("Razorpay API credentials are not configured.");
  }

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${keySecret}`).toString("base64")}`;
  const amountPaise = Math.round(Number(params.amountInr) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw new Error("Order amount must be at least ₹1.00 to generate a Razorpay QR.");
  }

  const closeByUnix = params.closeByUnix ?? Math.floor(Date.now() / 1000) + 15 * 60;
  const res = await fetch("https://api.razorpay.com/v1/payments/qr_codes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify({
      type: "upi_qr",
      name: "Me-Kisan OS",
      usage: "single_use",
      fixed_amount: true,
      payment_amount: amountPaise,
      description: `Me-Kisan OS • Order #${params.orderNumber}`,
      close_by: closeByUnix,
      notes: {
        brand: "Me-Kisan OS",
        order_id: params.orderId,
        order_number: params.orderNumber,
        delivery_partner_id: params.deliveryPartnerId,
      },
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    image_url?: string;
    close_by?: number;
    error?: { description?: string };
  };

  if (!res.ok || !data?.id || !data?.image_url) {
    throw new Error(data?.error?.description || `Razorpay QR creation failed (${res.status})`);
  }

  const resolvedCloseBy = Number(data.close_by || closeByUnix);
  return {
    qrId: data.id,
    imageUrl: data.image_url,
    expiresAt: new Date(resolvedCloseBy * 1000).toISOString(),
    closeByUnix: resolvedCloseBy,
    amountInr: Number((amountPaise / 100).toFixed(2)),
  };
}

export async function fetchRazorpayQrStatus(qrId: string): Promise<{
  paid: boolean;
  paymentId: string | null;
  status: string;
  paymentsCountReceived: number;
  amountReceivedInr: number;
}> {
  const cfg = getRazorpayConfig();
  if (!cfg.configured || !cfg.keyId || !qrId) {
    return {
      paid: false,
      paymentId: null,
      status: "unknown",
      paymentsCountReceived: 0,
      amountReceivedInr: 0,
    };
  }

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${keySecret}`).toString("base64")}`;

  const [qrRes, paymentsRes] = await Promise.all([
    fetch(`https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}`, {
      headers: { Authorization: authHeader },
      signal: AbortSignal.timeout(8000),
    }),
    fetch(`https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/payments`, {
      headers: { Authorization: authHeader },
      signal: AbortSignal.timeout(8000),
    }),
  ]);

  const qrData = (await qrRes.json().catch(() => ({}))) as {
    status?: string;
    payments_count_received?: number;
    payments_amount_received?: number;
  };
  const payList = (await paymentsRes.json().catch(() => ({}))) as {
    items?: Array<{ id?: string; status?: string; amount?: number }>;
  };

  const capturedPayment = (payList.items ?? []).find(
    (item) => item.status === "captured" || item.status === "authorized"
  );
  const count = Number(qrData.payments_count_received ?? 0);
  const paid = Boolean(capturedPayment?.id) || count > 0;

  return {
    paid,
    paymentId: capturedPayment?.id || null,
    status: String(qrData.status || "active"),
    paymentsCountReceived: count,
    amountReceivedInr: Number(((Number(qrData.payments_amount_received ?? 0)) / 100).toFixed(2)),
  };
}
