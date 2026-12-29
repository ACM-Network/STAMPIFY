import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchAdminWorkspace,
  moderateShopStatus,
  type AdminModerationLogItem,
  type AdminShopRecord,
  type AdminWorkspaceStats,
  type ModerateShopInput,
} from '../services/adminModeration';
import type { ShopStatus } from '../types/database';

export type AdminShopFilter = 'all' | ShopStatus;

export interface UseAdminWorkspaceResult {
  shops: AdminShopRecord[];
  filteredShops: AdminShopRecord[];
  logs: AdminModerationLogItem[];
  stats: AdminWorkspaceStats;
  statusFilter: AdminShopFilter;
  setStatusFilter: (filter: AdminShopFilter) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  performModeration: (input: ModerateShopInput) => Promise<void>;
}

const INITIAL_STATS: AdminWorkspaceStats = {
  totalShops: 0,
  pendingShops: 0,
  activeShops: 0,
  suspendedShops: 0,
  totalUsers: 0,
  customerCount: 0,
  merchantCount: 0,
  adminCount: 0,
  totalPrograms: 0,
  totalLoyaltyCards: 0,
};

export function useAdminWorkspace(): UseAdminWorkspaceResult {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const userRole = profile?.role ?? null;
  const [shops, setShops] = useState<AdminShopRecord[]>([]);
  const [logs, setLogs] = useState<AdminModerationLogItem[]>([]);
  const [stats, setStats] = useState<AdminWorkspaceStats>(INITIAL_STATS);
  const [statusFilter, setStatusFilter] = useState<AdminShopFilter>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!userId || userRole !== 'admin') {
      loadedUserIdRef.current = null;
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    const isInitialLoad = loadedUserIdRef.current !== userId;
    if (isInitialLoad) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);
    try {
      const data = await fetchAdminWorkspace();
      setShops(data.shops);
      setLogs(data.logs);
      setStats(data.stats);
      loadedUserIdRef.current = userId;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin moderation workspace.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [userId, userRole]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const filteredShops = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return shops.filter((shop) => {
      const matchesStatus = statusFilter === 'all' || shop.status === statusFilter;
      const matchesQuery =
        query.length === 0 ||
        shop.shop_name.toLowerCase().includes(query) ||
        shop.category.toLowerCase().includes(query) ||
        shop.ownerName.toLowerCase().includes(query);

      return matchesStatus && matchesQuery;
    });
  }, [searchQuery, shops, statusFilter]);

  const performModeration = useCallback(
    async (input: ModerateShopInput) => {
      await moderateShopStatus(input);
      await loadWorkspace();
    },
    [loadWorkspace],
  );

  return {
    shops,
    filteredShops,
    logs,
    stats,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    isLoading,
    isRefreshing,
    error,
    refresh: loadWorkspace,
    performModeration,
  };
}
