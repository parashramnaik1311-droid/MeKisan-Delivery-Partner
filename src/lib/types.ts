export type Lang = "mr" | "hi" | "en";

export type VehicleType = "bike" | "scooter" | "pickup" | "tempo";

export type DeliveryStatus =
  | "ready_for_pickup"
  | "assigned"
  | "picked_up"
  | "out_for_delivery"
  | "delivered";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "delivered"
  | "cancelled";

export type KycStatus = "pending" | "submitted" | "verified" | "rejected";

export interface DeliveryPartner {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  vehicle_type: VehicleType;
  vehicle_number: string;
  village: string;
  district: string;
  lat: number | null;
  lng: number | null;
  is_online: boolean;
  verified: boolean;
  profile_photo: string | null;
  aadhaar_front_url?: string | null;
  aadhaar_back_url?: string | null;
  selfie_url?: string | null;
  pan_url?: string | null;
  dl_url?: string | null;
  rc_url?: string | null;
  insurance_url?: string | null;
  kyc_status?: KycStatus | null;
  kyc_rejection_reason?: string | null;
  kyc_doc_errors?: Record<string, string> | null;
  kyc_auto_check?: Record<string, unknown> | null;
  kyc_consent_accepted?: boolean;
  kyc_verified_docs?: string[] | null;
  email?: string | null;
  primary_device_id?: string | null;
  device_fingerprint_id?: string | null;
  last_selfie_verified_at?: string | null;
  deliveries_since_selfie?: number;
  pending_cod_cash?: number;
  cancel_count?: number;
  penalty_warnings?: number;
  bank_account_holder?: string | null;
  bank_account_number?: string | null;
  bank_account_hash?: string | null;
  bank_ifsc?: string | null;
  bank_name?: string | null;
  upi_id?: string | null;
  accepted_terms?: boolean;
  accepted_terms_at?: string | null;
  gps_updated_at?: string | null;
  completed_deliveries?: number;
  declined_offers?: number;
  rating_score?: number;
  cod_cash_limit?: number | null;
  created_at: string;
  updated_at: string;
}

export interface AgroShop {
  id: string;
  owner_user_id?: string | null;
  shop_name: string;
  owner_name?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  village?: string | null;
  taluka?: string | null;
  district?: string | null;
  lat?: number | null;
  lng?: number | null;
  verified?: boolean | null;
  photos?: string[] | null;
}

export interface OrderItem {
  name?: string;
  product_name?: string;
  title?: string;
  quantity?: number;
  qty?: number;
  unit?: string;
  price?: number;
  amount?: number;
}

export interface OrderTrackingEvent {
  id: string;
  order_id: string;
  partner_id?: string | null;
  status: string;
  lat?: number | null;
  lng?: number | null;
  note?: string | null;
  created_at: string;
}

export interface DeliveryOrder {
  id: string;
  order_code: string | null;
  farmer_user_id?: string | null;
  farmer_name: string | null;
  mobile: string | null;
  village: string | null;
  shop_id: string | null;
  items: OrderItem[] | null;
  total_amount: number | null;
  delivery_mode: "delivery" | "pickup" | "SELLER_SELF_DELIVERY";
  status: OrderStatus;
  delivery_partner_id: string | null;
  delivery_status: DeliveryStatus | null;
  delivery_fee: number | null;
  partner_earning?: number | null;
  company_fee?: number | null;
  partner_base_pay?: number | null;
  partner_distance_pay?: number | null;
  partner_surge_pay?: number | null;
  partner_first_mile_km?: number | null;
  partner_last_mile_km?: number | null;
  partner_total_payout?: number | null;
  payout_breakdown?: PartnerPayoutBreakdown;
  cancel_reason?: string | null;
  cancelled_by?: "buyer" | "seller" | "partner" | null;
  pickup_otp: string | null;
  delivery_otp: string | null;
  pickup_photo_url?: string | null;
  drop_photo_url?: string | null;
  fraud_flagged?: boolean;
  payout_hold?: boolean;
  fraud_reason?: string | null;
  rider_delivery_payout?: number | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  partner_lat: number | null;
  partner_lng: number | null;
  payment_collected?: boolean;
  payment_method?: "ONLINE_PREPAID" | "COD_CASH" | "COD_UPI_QR" | string | null;
  payment_status?: "PENDING" | "PAID" | "FAILED" | string | null;
  payment_collected_at?: string | null;
  payment_reference?: string | null;
  razorpay_qr_id?: string | null;
  razorpay_qr_image_url?: string | null;
  razorpay_qr_expires_at?: string | null;
  razorpay_payment_id?: string | null;
  otp_verified?: boolean;
  otp_verified_at?: string | null;
  offered_partner_id?: string | null;
  offer_expires_at?: string | null;
  declined_partner_ids?: string[] | null;
  search_radius_m?: number | null;
  distance_meters?: number | null;
  buyer_lat?: number | null;
  buyer_lng?: number | null;
  created_at: string;
  updated_at: string;
  shop: AgroShop | null;
  distance_km: number | null;
  tracking_events?: OrderTrackingEvent[];
}

export interface PartnerPayoutBreakdown {
  first_mile_km: number;
  last_mile_km: number;
  total_trip_km: number;
  base_km_covered: number;
  extra_km: number;
  base_pay: number;
  long_distance_pay: number;
  order_value_pay: number;
  surge_pay: number;
  surge_label: string;
  total_payout: number;
}

export interface RateCardSummary {
  basePay: number;
  baseDistanceKm: number;
  extraPerKm: number;
  orderValuePer500: number;
  orderValueCap: number;
  peakSurgePay: number;
  lateNightSurgePay: number;
  rainSurgePay: number;
  dailySlabs: Array<{ orders: number; bonus: number }>;
  weeklySlabs: Array<{ orders: number; bonus: number }>;
}

export interface IncentiveSlabProgress {
  todayOrders: number;
  todayBonusEarned: number;
  nextDailyTargetOrders: number | null;
  nextDailyTargetBonus: number | null;
  weeklyOrders: number;
  weeklyBonusEarned: number;
  nextWeeklyTargetOrders: number | null;
  nextWeeklyTargetBonus: number | null;
  totalIncentiveBonuses: number;
  weeklyIncentiveBonuses: number;
}

export type CodSettlementMethod =
  | "upi"
  | "net_banking"
  | "billdesk"
  | "razorpay"
  | "weekly_payout_deduction";

export interface CodSettlementRecord {
  id: string;
  partner_id: string;
  amount: number;
  payment_method: CodSettlementMethod;
  payment_gateway: string | null;
  reference_id: string;
  status: "pending" | "settled" | "failed";
  note: string | null;
  created_at: string;
  settled_at: string | null;
}

export interface CodWalletState {
  codCashCollected: number;
  codCashSettled: number;
  payableToCompany: number;
  advanceCredit?: number;
  walletBalanceSigned: number;
  codCashLimit: number;
  limitUsagePct: number;
  isLimitExceeded: boolean;
  settlements: CodSettlementRecord[];
}

export interface EarningsBreakdownItem {
  id: string;
  order_code: string | null;
  farmer_name: string | null;
  village: string | null;
  shop_name: string | null;
  delivery_fee: number;
  total_amount: number;
  payment_method?: string | null;
  payout_breakdown?: PartnerPayoutBreakdown;
  payout_hold?: boolean;
  delivered_at: string | null;
  updated_at: string;
}

export interface WithdrawalRecord {
  id: string;
  partner_id: string;
  amount: number;
  bank_account_holder: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_name: string | null;
  upi_id: string | null;
  status: "pending" | "processing" | "transferred" | "failed";
  reference_id: string;
  created_at: string;
  transferred_at: string | null;
}

export interface EarningsSummary {
  todayEarnings: number;
  todayDeliveries: number;
  weeklyEarnings: number;
  weeklyDeliveries: number;
  totalEarnings: number;
  heldEarnings?: number;
  totalDeliveries: number;
  totalWithdrawn: number;
  grossAvailableBeforeCod?: number;
  availableBalance: number;
  bankConfigured: boolean;
  bankSummary: {
    bank_account_holder: string | null;
    bank_account_number: string | null;
    bank_ifsc: string | null;
    bank_name: string | null;
    upi_id: string | null;
  } | null;
  breakdown: EarningsBreakdownItem[];
  withdrawals: WithdrawalRecord[];
  codWallet?: CodWalletState;
  rateCard?: RateCardSummary;
  incentiveProgress?: IncentiveSlabProgress;
  referralBonusEarned?: number;
  referralBonuses?: Array<{
    id: string;
    code: string;
    amount: number;
    order_id: string | null;
    rewarded_at: string | null;
    kind: "referee" | "referrer";
  }>;
  referralClaim?: {
    id: string;
    referral_code: string;
    status: string;
    reward_amount: number;
    note: string | null;
  } | null;
}
