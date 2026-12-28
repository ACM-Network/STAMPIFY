import { requireSupabaseClient } from '../lib/supabase';
import type {
  IssueCardQrTokenResult,
  LoyaltyCard,
  LoyaltyProgram,
  PublicShopDirectoryItem,
  QrTokenPurpose,
  RewardRedemption,
  StampTransaction,
} from '../types/database';

export interface CustomerCardItem extends LoyaltyCard {
  program: Pick<
    LoyaltyProgram,
    | 'id'
    | 'shop_id'
    | 'program_name'
    | 'description'
    | 'stamps_required'
    | 'reward_title'
    | 'reward_description'
    | 'is_active'
    | 'version'
  > | null;
  shop: Pick<PublicShopDirectoryItem, 'id' | 'shop_name' | 'category' | 'address' | 'logo_url'> | null;
  isRewardEligible: boolean;
}

export interface CustomerWalletData {
  cards: CustomerCardItem[];
  transactions: StampTransaction[];
  redemptions: RewardRedemption[];
  ledgerWarning: string | null;
}

export async function fetchCustomerLoyaltyWallet(customerId: string): Promise<CustomerWalletData> {
  const supabase = requireSupabaseClient();

  const { data: cardsData, error: cardsError } = await supabase
    .from('loyalty_cards')
    .select(
      'id, customer_id, program_id, public_card_id, current_stamps, total_stamps_earned, status, created_at, updated_at',
    )
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  if (cardsError) {
    throw new Error(cardsError.message || 'Unable to load your loyalty cards.');
  }

  const cards = cardsData ?? [];
  if (cards.length === 0) {
    return {
      cards: [],
      transactions: [],
      redemptions: [],
      ledgerWarning: null,
    };
  }

  const programIds = Array.from(new Set(cards.map((c) => c.program_id)));
  const cardIds = cards.map((c) => c.id);

  const [programsRes, txRes, redemptionsRes] = await Promise.all([
    supabase
      .from('loyalty_programs')
      .select(
        'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version',
      )
      .in('id', programIds),
    supabase
      .from('stamp_transactions')
      .select(
        'id, loyalty_card_id, merchant_id, transaction_reference, stamps_awarded, verification_mode, external_receipt_id, verified_by_system, qr_token_id, created_at',
      )
      .in('loyalty_card_id', cardIds)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('reward_redemptions')
      .select(
        'id, loyalty_card_id, merchant_id, reward_description, stamps_deducted, redemption_reference, status, qr_token_id, qualifying_garment_price_inr, discount_percent, discount_amount_inr, final_garment_price_inr, applied_garment_count, verification_mode, redeemed_at',
      )
      .in('loyalty_card_id', cardIds)
      .order('redeemed_at', { ascending: false })
      .limit(20),
  ]);

  const programs = programsRes.data ?? [];
  const programMap = new Map(programs.map((p) => [p.id, p]));

  const shopIds = Array.from(new Set(programs.map((p) => p.shop_id)));
  const shopMap = new Map<
    string,
    Pick<PublicShopDirectoryItem, 'id' | 'shop_name' | 'category' | 'address' | 'logo_url'>
  >();

  if (shopIds.length > 0) {
    const { data: shopsData } = await supabase
      .from('public_shops_directory')
      .select('id, shop_name, category, address, logo_url')
      .in('id', shopIds);

    for (const shop of shopsData ?? []) {
      shopMap.set(shop.id, shop);
    }
  }

  const enrichedCards: CustomerCardItem[] = cards.map((card) => {
    const program = programMap.get(card.program_id) ?? null;
    const shop = program ? shopMap.get(program.shop_id) ?? null : null;
    const required = program?.stamps_required ?? Number.MAX_SAFE_INTEGER;
    return {
      ...card,
      program,
      shop,
      isRewardEligible: card.status === 'active' && program !== null && card.current_stamps >= required,
    };
  });

  const ledgerWarning =
    txRes.error || redemptionsRes.error
      ? 'Loyalty cards loaded, but transaction history requires migration 0004 permissions.'
      : null;

  return {
    cards: enrichedCards,
    transactions: txRes.error ? [] : (txRes.data ?? []),
    redemptions: redemptionsRes.error ? [] : (redemptionsRes.data ?? []),
    ledgerWarning,
  };
}

export async function enrollInLoyaltyProgram(
  customerId: string,
  programId: string,
): Promise<LoyaltyCard> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('loyalty_cards')
    .insert({
      customer_id: customerId,
      program_id: programId,
    })
    .select(
      'id, customer_id, program_id, public_card_id, current_stamps, total_stamps_earned, status, created_at, updated_at',
    )
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('You are already enrolled in this loyalty programme.');
    }
    throw new Error(error.message || 'Unable to join this loyalty programme.');
  }

  return data;
}

export async function issueSingleUseQrToken(
  cardId: string,
  purpose: QrTokenPurpose,
  ttlSeconds = 120,
): Promise<IssueCardQrTokenResult> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase.rpc('issue_card_qr_token', {
    p_card_id: cardId,
    p_purpose: purpose,
    p_ttl_seconds: ttlSeconds,
  });

  if (error) {
    throw new Error(error.message || 'Unable to generate a single-use QR pass.');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error('QR token generation returned no token.');
  }

  return row;
}
