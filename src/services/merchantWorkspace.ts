import { requireSupabaseClient } from '../lib/supabase';
import type { LoyaltyCard, LoyaltyProgram, Shop, ShopModerationLog } from '../types/database';

export interface MerchantProgramItem extends LoyaltyProgram {
  enrolledCardCount: number;
  isSuperseded: boolean;
}

export interface MerchantEnrolledCardItem extends LoyaltyCard {
  shopId: string;
  shopName: string;
  programName: string;
  stampsRequired: number;
  rewardTitle: string;
  isRewardEligible: boolean;
}

export interface MerchantWorkspaceData {
  shops: Shop[];
  programsByShop: Record<string, MerchantProgramItem[]>;
  moderationLogsByShop: Record<string, ShopModerationLog[]>;
  enrolledCards: MerchantEnrolledCardItem[];
}

export interface ShopFormInput {
  shopName: string;
  description: string;
  category: string;
  address: string;
  logoUrl: string;
}

export interface LoyaltyProgramFormInput {
  shopId: string;
  programName: string;
  description: string;
  stampsRequired: number;
  rewardTitle: string;
  rewardDescription: string;
}

export interface CreateProgramVersionInput {
  sourceProgramId: string;
  programName: string;
  description: string;
  stampsRequired: number;
  rewardTitle: string;
  rewardDescription: string;
  deactivatePrevious: boolean;
}

export const PILOT_PROGRAM_DEFAULTS = {
  programName: 'Stitch & Save Pilot',
  description:
    'One stamp per individual garment. A garment qualifies after stitching is completed and payment is confirmed.',
  stampsRequired: 5,
  rewardTitle: '50% discount on one qualifying garment',
  rewardDescription:
    '50% discount on one qualifying garment. Minimum regular stitching price: ₹350. Discount applies to one garment only, not the entire bill.',
} as const;

export function validateOptionalHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return null;
    }
    return 'Logo URL must start with https:// or http://.';
  } catch {
    return 'Please enter a valid logo URL (or leave it blank).';
  }
}

export async function fetchMerchantWorkspace(merchantId: string): Promise<MerchantWorkspaceData> {
  const supabase = requireSupabaseClient();

  const { data: shopsData, error: shopsError } = await supabase
    .from('shops')
    .select(
      'id, owner_id, shop_name, description, category, address, logo_url, status, created_at, updated_at',
    )
    .eq('owner_id', merchantId)
    .order('created_at', { ascending: true });

  if (shopsError) {
    throw new Error(shopsError.message || 'Failed to load your shop records.');
  }

  const shops = shopsData ?? [];
  if (shops.length === 0) {
    return {
      shops: [],
      programsByShop: {},
      moderationLogsByShop: {},
      enrolledCards: [],
    };
  }

  const shopIds = shops.map((shop) => shop.id);
  const shopMap = new Map(shops.map((shop) => [shop.id, shop]));

  const [programsRes, logsRes] = await Promise.all([
    supabase
      .from('loyalty_programs')
      .select(
        'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version, supersedes_program_id, created_at, updated_at',
      )
      .in('shop_id', shopIds)
      .order('version', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('shop_moderation_logs')
      .select('id, shop_id, acted_by, previous_status, new_status, reason, created_at')
      .in('shop_id', shopIds)
      .order('created_at', { ascending: false }),
  ]);

  if (programsRes.error) {
    throw new Error(programsRes.error.message || 'Failed to load loyalty programmes.');
  }

  const programs = programsRes.data ?? [];
  const programIds = programs.map((program) => program.id);
  const programMap = new Map(programs.map((program) => [program.id, program]));

  // Load enrolled customer loyalty cards for merchant programmes (threshold lock + Customers tab)
  const cardCountsByProgram = new Map<string, number>();
  const enrolledCards: MerchantEnrolledCardItem[] = [];
  if (programIds.length > 0) {
    const { data: cardsData, error: cardsError } = await supabase
      .from('loyalty_cards')
      .select(
        'id, customer_id, program_id, public_card_id, current_stamps, total_stamps_earned, status, created_at, updated_at',
      )
      .in('program_id', programIds)
      .order('updated_at', { ascending: false });

    if (!cardsError && cardsData) {
      for (const card of cardsData) {
        cardCountsByProgram.set(
          card.program_id,
          (cardCountsByProgram.get(card.program_id) ?? 0) + 1,
        );
        const program = programMap.get(card.program_id);
        const shop = program ? shopMap.get(program.shop_id) : undefined;
        const required = program?.stamps_required ?? Number.MAX_SAFE_INTEGER;
        enrolledCards.push({
          ...card,
          shopId: shop?.id ?? program?.shop_id ?? '',
          shopName: shop?.shop_name ?? 'Shop',
          programName: program?.program_name ?? 'Loyalty Programme',
          stampsRequired: program?.stamps_required ?? 0,
          rewardTitle: program?.reward_title ?? 'Reward',
          isRewardEligible:
            card.status === 'active' && program !== undefined && card.current_stamps >= required,
        });
      }
    }
  }

  const supersededIds = new Set<string>();
  for (const program of programs) {
    if (program.supersedes_program_id) {
      supersededIds.add(program.supersedes_program_id);
    }
  }

  const programsByShop: Record<string, MerchantProgramItem[]> = {};
  for (const program of programs) {
    const list = programsByShop[program.shop_id] ?? [];
    list.push({
      ...program,
      enrolledCardCount: cardCountsByProgram.get(program.id) ?? 0,
      isSuperseded: supersededIds.has(program.id),
    });
    programsByShop[program.shop_id] = list;
  }

  const moderationLogsByShop: Record<string, ShopModerationLog[]> = {};
  for (const log of logsRes.data ?? []) {
    const list = moderationLogsByShop[log.shop_id] ?? [];
    list.push(log);
    moderationLogsByShop[log.shop_id] = list;
  }

  return {
    shops,
    programsByShop,
    moderationLogsByShop,
    enrolledCards,
  };
}

export async function registerMerchantShop(
  merchantId: string,
  input: ShopFormInput,
): Promise<Shop> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('shops')
    .insert({
      owner_id: merchantId,
      shop_name: input.shopName.trim(),
      description: input.description.trim() || null,
      category: input.category.trim(),
      address: input.address.trim() || null,
      logo_url: input.logoUrl.trim() || null,
      status: 'pending',
    })
    .select(
      'id, owner_id, shop_name, description, category, address, logo_url, status, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to register shop.');
  }

  return data;
}

export async function updateMerchantShop(shopId: string, input: ShopFormInput): Promise<Shop> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('shops')
    .update({
      shop_name: input.shopName.trim(),
      description: input.description.trim() || null,
      category: input.category.trim(),
      address: input.address.trim() || null,
      logo_url: input.logoUrl.trim() || null,
    })
    .eq('id', shopId)
    .select(
      'id, owner_id, shop_name, description, category, address, logo_url, status, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update shop details.');
  }

  return data;
}

export async function createLoyaltyProgram(
  input: LoyaltyProgramFormInput,
): Promise<LoyaltyProgram> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('loyalty_programs')
    .insert({
      shop_id: input.shopId,
      program_name: input.programName.trim(),
      description: input.description.trim() || null,
      stamps_required: input.stampsRequired,
      reward_title: input.rewardTitle.trim(),
      reward_description: input.rewardDescription.trim() || null,
      is_active: true,
      version: 1,
      supersedes_program_id: null,
    })
    .select(
      'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version, supersedes_program_id, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to create loyalty programme.');
  }

  return data;
}

export async function updateLoyaltyProgram(
  programId: string,
  input: Omit<LoyaltyProgramFormInput, 'shopId'> & { isActive: boolean },
): Promise<LoyaltyProgram> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('loyalty_programs')
    .update({
      program_name: input.programName.trim(),
      description: input.description.trim() || null,
      stamps_required: input.stampsRequired,
      reward_title: input.rewardTitle.trim(),
      reward_description: input.rewardDescription.trim() || null,
      is_active: input.isActive,
    })
    .eq('id', programId)
    .select(
      'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version, supersedes_program_id, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update loyalty programme.');
  }

  return data;
}

export async function toggleLoyaltyProgramActive(
  programId: string,
  isActive: boolean,
): Promise<LoyaltyProgram> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase
    .from('loyalty_programs')
    .update({ is_active: isActive })
    .eq('id', programId)
    .select(
      'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version, supersedes_program_id, created_at, updated_at',
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to change programme status.');
  }

  return data;
}

export async function createLoyaltyProgramVersion(
  input: CreateProgramVersionInput,
): Promise<LoyaltyProgram> {
  const supabase = requireSupabaseClient();

  const { data, error } = await supabase.rpc('create_loyalty_program_version', {
    p_source_program_id: input.sourceProgramId,
    p_program_name: input.programName.trim(),
    p_description: input.description.trim() || null,
    p_stamps_required: input.stampsRequired,
    p_reward_title: input.rewardTitle.trim(),
    p_reward_description: input.rewardDescription.trim() || null,
    p_deactivate_previous: input.deactivatePrevious,
  });

  if (error) {
    throw new Error(error.message || 'Unable to create new programme version.');
  }

  return data;
}
