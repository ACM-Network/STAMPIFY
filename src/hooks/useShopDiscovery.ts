import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchDiscoverableShops, type DiscoverableShop } from '../services/shopDiscovery';

export interface UseShopDiscoveryResult {
  shops: DiscoverableShop[];
  filteredShops: DiscoverableShop[];
  categories: string[];
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  isLoading: boolean;
  error: string | null;
  programsWarning: string | null;
  refresh: () => Promise<void>;
  clearFilters: () => void;
  totalActivePrograms: number;
}

export function useShopDiscovery(): UseShopDiscoveryResult {
  const [shops, setShops] = useState<DiscoverableShop[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(
    isSupabaseConfigured ? null : 'Supabase client is not configured.',
  );
  const [programsWarning, setProgramsWarning] = useState<string | null>(null);

  const loadShops = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      setError('Supabase client is not configured.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchDiscoverableShops();
      setShops(result.shops);
      setProgramsWarning(result.programsWarning);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load participating shops right now.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShops();
  }, [loadShops]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const shop of shops) {
      if (shop.category?.trim()) {
        unique.add(shop.category.trim());
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [shops]);

  const filteredShops = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return shops.filter((shop) => {
      const matchesCategory =
        selectedCategory === 'All' || shop.category.trim() === selectedCategory;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        shop.shop_name.toLowerCase().includes(normalizedQuery);

      return matchesCategory && matchesQuery;
    });
  }, [searchQuery, selectedCategory, shops]);

  const totalActivePrograms = useMemo(
    () => shops.reduce((sum, shop) => sum + shop.programs.length, 0),
    [shops],
  );

  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('All');
  }, []);

  return {
    shops,
    filteredShops,
    categories,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    isLoading,
    error,
    programsWarning,
    refresh: loadShops,
    clearFilters,
    totalActivePrograms,
  };
}
