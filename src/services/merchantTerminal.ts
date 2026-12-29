import { requireSupabaseClient } from '../lib/supabase';
import type {
  AwardStampsDemoResult,
  InspectCardQrTokenResult,
  RedeemRewardResult,
  RewardRedemption,
  StampTransaction,
} from '../types/database';

export function generateIdempotencyReference(prefix: 'STMP' | 'REDM'): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14).toUpperCase()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.toUpperCase();
  return `${prefix}-${raw}`;
}

export async function inspectCustomerQrToken(qrToken: string): Promise<InspectCardQrTokenResult> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase.rpc('inspect_card_qr_token', {
    p_qr_token: qrToken.trim(),
  });

  if (error) {
    throw new Error(error.message || 'Unable to verify QR token.');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('QR token verification returned no card details.');
  }

  return row;
}

export async function awardMerchantDemoStamp(params: {
  qrToken: string;
  idempotencyKey: string;
}): Promise<AwardStampsDemoResult> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase.rpc('award_stamps_merchant_demo', {
    p_qr_token: params.qrToken.trim(),
    p_idempotency_key: params.idempotencyKey.trim(),
    p_stamps_to_award: 1,
  });

  if (error) {
    throw new Error(error.message || 'Unable to award stamp.');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('Stamp issuance did not return a transaction record.');
  }

  return row;
}

export async function redeemMerchantReward(params: {
  qrToken: string;
  redemptionReference: string;
  qualifyingGarmentPriceInr: number;
}): Promise<RedeemRewardResult> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase.rpc('redeem_reward', {
    p_qr_token: params.qrToken.trim(),
    p_redemption_reference: params.redemptionReference.trim(),
    p_qualifying_garment_price_inr: params.qualifyingGarmentPriceInr,
  });

  if (error) {
    throw new Error(error.message || 'Unable to redeem reward.');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('Reward redemption did not return a confirmation record.');
  }

  return row;
}

export interface MerchantActivityData {
  transactions: StampTransaction[];
  redemptions: RewardRedemption[];
  warning: string | null;
}

export async function fetchMerchantRecentActivity(
  merchantId: string,
  limit = 25,
): Promise<MerchantActivityData> {
  const supabase = requireSupabaseClient();

  const [txRes, redemptionsRes] = await Promise.all([
    supabase
      .from('stamp_transactions')
      .select(
        'id, loyalty_card_id, merchant_id, transaction_reference, stamps_awarded, verification_mode, external_receipt_id, verified_by_system, qr_token_id, created_at',
      )
      .eq('merchant_id', merchantId)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('reward_redemptions')
      .select(
        'id, loyalty_card_id, merchant_id, reward_description, stamps_deducted, redemption_reference, status, qr_token_id, qualifying_garment_price_inr, discount_percent, discount_amount_inr, final_garment_price_inr, applied_garment_count, verification_mode, redeemed_at',
      )
      .eq('merchant_id', merchantId)
      .order('redeemed_at', { ascending: false })
      .limit(limit),
  ]);

  if (txRes.error || redemptionsRes.error) {
    return {
      transactions: [],
      redemptions: [],
      warning: 'Recent transaction history requires migration 0004 permissions.',
    };
  }

  return {
    transactions: txRes.data ?? [],
    redemptions: redemptionsRes.data ?? [],
    warning: null,
  };
}
