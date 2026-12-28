import { requireSupabaseClient } from '../lib/supabase';
import type { Shop, ShopModerationLog, ShopStatus, UserRole } from '../types/database';

export interface AdminShopRecord extends Shop {
  ownerName: string;
  ownerRole: UserRole | null;
  programCount: number;
  activeProgramCount: number;
  enrolledCardCount: number;
}

export interface AdminModerationLogItem extends ShopModerationLog {
  shopName: string;
  actorName: string | null;
}

export interface AdminWorkspaceStats {
  totalShops: number;
  pendingShops: number;
  activeShops: number;
  suspendedShops: number;
  totalUsers: number;
  customerCount: number;
  merchantCount: number;
  adminCount: number;
  totalPrograms: number;
  totalLoyaltyCards: number;
}

export interface AdminWorkspaceData {
  shops: AdminShopRecord[];
  logs: AdminModerationLogItem[];
  stats: AdminWorkspaceStats;
}

export interface ModerateShopInput {
  shopId: string;
  newStatus: ShopStatus;
  reason: string;
}

/**
 * Loads admin overview statistics, shop directory with merchant profile info,
 * and moderation audit history using only tables granted to `authenticated` admins.
 */
export async function fetchAdminWorkspace(): Promise<AdminWorkspaceData> {
  const supabase = requireSupabaseClient();

  const [shopsRes, profilesRes, programsRes, cardsRes, logsRes] = await Promise.all([
    supabase
      .from('shops')
      .select(
        'id, owner_id, shop_name, description, category, address, logo_url, status, created_at, updated_at',
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, full_name, role, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase.from('loyalty_programs').select('id, shop_id, is_active'),
    supabase.from('loyalty_cards').select('id, program_id'),
    supabase
      .from('shop_moderation_logs')
      .select('id, shop_id, acted_by, previous_status, new_status, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (shopsRes.error) {
    throw new Error(shopsRes.error.message || 'Failed to load shops for moderation.');
  }
  if (profilesRes.error) {
    throw new Error(profilesRes.error.message || 'Failed to load user profiles.');
  }
  if (programsRes.error) {
    throw new Error(programsRes.error.message || 'Failed to load loyalty programmes.');
  }
  if (cardsRes.error) {
    throw new Error(cardsRes.error.message || 'Failed to load loyalty card counts.');
  }
  if (logsRes.error) {
    throw new Error(logsRes.error.message || 'Failed to load moderation history.');
  }

  const shops = shopsRes.data ?? [];
  const profiles = profilesRes.data ?? [];
  const programs = programsRes.data ?? [];
  const cards = cardsRes.data ?? [];
  const rawLogs = logsRes.data ?? [];

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const shopNameMap = new Map(shops.map((s) => [s.id, s.shop_name]));

  const cardCountByProgram = new Map<string, number>();
  for (const card of cards) {
    cardCountByProgram.set(card.program_id, (cardCountByProgram.get(card.program_id) ?? 0) + 1);
  }

  const programMetricsByShop = new Map<
    string,
    { total: number; active: number; cardCount: number }
  >();
  for (const program of programs) {
    const prev = programMetricsByShop.get(program.shop_id) ?? {
      total: 0,
      active: 0,
      cardCount: 0,
    };
    prev.total += 1;
    if (program.is_active) prev.active += 1;
    prev.cardCount += cardCountByProgram.get(program.id) ?? 0;
    programMetricsByShop.set(program.shop_id, prev);
  }

  const enrichedShops: AdminShopRecord[] = shops.map((shop) => {
    const owner = profileMap.get(shop.owner_id);
    const metrics = programMetricsByShop.get(shop.id) ?? { total: 0, active: 0, cardCount: 0 };

    return {
      ...shop,
      ownerName: owner?.full_name?.trim() || 'Unnamed Merchant',
      ownerRole: owner?.role ?? null,
      programCount: metrics.total,
      activeProgramCount: metrics.active,
      enrolledCardCount: metrics.cardCount,
    };
  });

  const enrichedLogs: AdminModerationLogItem[] = rawLogs.map((log) => {
    const actor = log.acted_by ? profileMap.get(log.acted_by) : null;
    return {
      ...log,
      shopName: shopNameMap.get(log.shop_id) ?? 'Unknown Shop',
      actorName: log.acted_by ? actor?.full_name?.trim() || 'Admin User' : 'System / SQL',
    };
  });

  let pendingShops = 0;
  let activeShops = 0;
  let suspendedShops = 0;
  for (const shop of shops) {
    if (shop.status === 'pending') pendingShops += 1;
    else if (shop.status === 'active') activeShops += 1;
    else if (shop.status === 'suspended') suspendedShops += 1;
  }

  let customerCount = 0;
  let merchantCount = 0;
  let adminCount = 0;
  for (const profile of profiles) {
    if (profile.role === 'customer') customerCount += 1;
    else if (profile.role === 'merchant') merchantCount += 1;
    else if (profile.role === 'admin') adminCount += 1;
  }

  return {
    shops: enrichedShops,
    logs: enrichedLogs,
    stats: {
      totalShops: shops.length,
      pendingShops,
      activeShops,
      suspendedShops,
      totalUsers: profiles.length,
      customerCount,
      merchantCount,
      adminCount,
      totalPrograms: programs.length,
      totalLoyaltyCards: cards.length,
    },
  };
}

/**
 * Transitions a shop's status exclusively through the SECURITY DEFINER
 * `public.moderate_shop_status` RPC (never via direct table UPDATE).
 */
export async function moderateShopStatus({
  shopId,
  newStatus,
  reason,
}: ModerateShopInput): Promise<Shop> {
  const supabase = requireSupabaseClient();
  const trimmedReason = reason.trim();

  if (trimmedReason.length > 500) {
    throw new Error('Moderation reason cannot exceed 500 characters.');
  }

  if (newStatus === 'suspended' && trimmedReason.length < 3) {
    throw new Error('Please provide a brief reason (at least 3 characters) when suspending a shop.');
  }

  const { data, error } = await supabase.rpc('moderate_shop_status', {
    p_shop_id: shopId,
    p_new_status: newStatus,
    p_reason: trimmedReason || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to update shop status.');
  }

  return data;
}
