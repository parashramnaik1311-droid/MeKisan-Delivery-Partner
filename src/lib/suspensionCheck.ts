import { NextResponse } from "next/server";

export interface PartnerSuspensionInput {
  fraud_strike_count?: number | null;
  blocked_until?: string | null;
  is_permanently_blocked?: boolean | null;
  suspension_reason?: string | null;
}

export function checkPartnerSuspension(params: {
  user?: { user_metadata?: Record<string, unknown> } | null;
  partner?: PartnerSuspensionInput | null;
}) {
  let strikeCount = 0;
  let blockedUntil: string | null = null;
  let permanent = false;
  let reason: string | null = null;

  const meta = params.user?.user_metadata || {};
  if (meta) {
    strikeCount = Math.max(strikeCount, Number(meta.fraud_strike_count || 0));
    if (meta.blocked_until) blockedUntil = String(meta.blocked_until);
    if (meta.is_permanently_blocked) permanent = true;
    if (meta.suspension_reason) reason = String(meta.suspension_reason);
  }

  if (params.partner) {
    strikeCount = Math.max(strikeCount, Number(params.partner.fraud_strike_count || 0));
    if (params.partner.blocked_until) blockedUntil = params.partner.blocked_until;
    if (params.partner.is_permanently_blocked) permanent = true;
    if (params.partner.suspension_reason) reason = params.partner.suspension_reason;
  }

  const activeTemp = Boolean(blockedUntil && new Date(blockedUntil).getTime() > Date.now());
  if (!permanent && !activeTemp) {
    return { blocked: false, strikeCount, blockedUntil, permanent: false, reason };
  }

  const why = reason ? ` Reason: ${reason}.` : "";
  const message =
    permanent || strikeCount >= 3
      ? `Me-Kisan OS Lifetime Block (Strike 3/3): Partner account permanently blocked due to repeated fraud / suspicious activity.${why}`
      : `Me-Kisan OS Warning ${Math.max(1, strikeCount)}/3: Partner account blocked for ${
          strikeCount >= 2 ? "7 Days" : "1 Day"
        } until ${
          blockedUntil
            ? new Date(blockedUntil).toLocaleString("en-IN")
            : strikeCount >= 2
            ? "7 days"
            : "1 day"
        } due to suspicious / fraud activity.${why}`;

  return {
    blocked: true,
    strikeCount,
    blockedUntil,
    permanent,
    reason,
    response: NextResponse.json(
      {
        error: message,
        code: "ACCOUNT_SUSPENDED",
        strikeCount,
        blockedUntil,
        permanent,
        reason,
      },
      { status: 403 }
    ),
  };
}
