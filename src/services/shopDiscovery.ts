import { requireSupabaseClient } from '../lib/supabase';
import type { LoyaltyProgram, PublicShopDirectoryItem } from '../types/database';

export type PublicLoyaltyProgramSummary = Pick<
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
  | 'created_at'
>;

export interface DiscoverableShop extends PublicShopDirectoryItem {
  programs: PublicLoyaltyProgramSummary[];
}

export interface ShopDiscoveryResult {
  shops: DiscoverableShop[];
  programsWarning: string | null;
}

/**
 * Fetches active participating shops from `public_shops_directory` (omits owner_id)
 * and pairs them with readable active `loyalty_programs`.
 */
export async function fetchDiscoverableShops(): Promise<ShopDiscoveryResult> {
  const supabase = requireSupabaseClient();

  const { data: shopsData, error: shopsError } = await supabase
    .from('public_shops_directory')
    .select('id, shop_name, description, category, address, logo_url, created_at')
    .order('shop_name', { ascending: true });

  if (shopsError) {
    throw new Error(shopsError.message || 'Failed to load participating shops.');
  }

  const shops = shopsData ?? [];
  if (shops.length === 0) {
    return { shops: [], programsWarning: null };
  }

  const shopIds = shops.map((shop) => shop.id);

  const { data: programsData, error: programsError } = await supabase
    .from('loyalty_programs')
    .select(
      'id, shop_id, program_name, description, stamps_required, reward_title, reward_description, is_active, version, created_at',
    )
    .eq('is_active', true)
    .in('shop_id', shopIds)
    .order('stamps_required', { ascending: true });

  if (programsError) {
    return {
      shops: shops.map((shop) => ({ ...shop, programs: [] })),
      programsWarning:
        'Shop listings loaded, but loyalty program details could not be read due to database permissions.',
    };
  }

  const programsByShop = new Map<string, PublicLoyaltyProgramSummary[]>();
  for (const program of programsData ?? []) {
    const existing = programsByShop.get(program.shop_id) ?? [];
    existing.push(program);
    programsByShop.set(program.shop_id, existing);
  }

  return {
    shops: shops.map((shop) => ({
      ...shop,
      programs: programsByShop.get(shop.id) ?? [],
    })),
    programsWarning: null,
  };
}
