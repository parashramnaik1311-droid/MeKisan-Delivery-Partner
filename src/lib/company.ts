export const COMPANY_UPI_ID =
  process.env.NEXT_PUBLIC_COMPANY_UPI_ID || "mekisan.company@okaxis";

export const COMPANY_PAYEE_NAME =
  process.env.NEXT_PUBLIC_COMPANY_NAME || "MeKisan AgriTech Pvt Ltd";

export const COMPANY_SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@mekisan.in";

export const COMPANY_SUPPORT_PHONE =
  process.env.NEXT_PUBLIC_SUPPORT_PHONE || "";

export function computeOrderSettlement(totalAmount: number, deliveryFee: number) {
  const total = Math.max(0, Number(totalAmount || 0));
  const fee = Math.max(0, Number(deliveryFee || 0));
  const companyFee = Math.round(fee * 0.25);
  const partnerEarning = Math.max(0, fee - companyFee);
  const companyOrderCredit = Math.max(0, total - partnerEarning);

  return {
    totalAmount: total,
    deliveryFee: fee,
    companyFee,
    partnerEarning,
    companyOrderCredit,
  };
}
