import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  enrollInLoyaltyProgram,
  fetchCustomerLoyaltyWallet,
  type CustomerCardItem,
} from '../services/customerLoyalty';
import type { RewardRedemption, StampTransaction } from '../types/database';

export interface UseCustomerWalletResult {
  cards: CustomerCardItem[];
  transactions: StampTransaction[];
  redemptions: RewardRedemption[];
  enrolledProgramIds: Set<string>;
  totalStamps: number;
  readyRewardsCount: number;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  ledgerWarning: string | null;
  refresh: () => Promise<void>;
  enroll: (programId: string) => Promise<void>;
}

export function useCustomerWallet(): UseCustomerWalletResult {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const userRole = profile?.role ?? null;
  const [cards, setCards] = useState<CustomerCardItem[]>([]);
  const [transactions, setTransactions] = useState<StampTransaction[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ledgerWarning, setLedgerWarning] = useState<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadWallet = useCallback(async () => {
    if (!userId || userRole !== 'customer') {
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
      const data = await fetchCustomerLoyaltyWallet(userId);
      setCards(data.cards);
      setTransactions(data.transactions);
      setRedemptions(data.redemptions);
      setLedgerWarning(data.ledgerWarning);
      loadedUserIdRef.current = userId;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your loyalty wallet.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [userId, userRole]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const enroll = useCallback(
    async (programId: string) => {
      if (!userId) {
        throw new Error('Authentication required to join a programme.');
      }
      await enrollInLoyaltyProgram(userId, programId);
      await loadWallet();
    },
    [loadWallet, userId],
  );

  const enrolledProgramIds = useMemo(
    () => new Set(cards.map((card) => card.program_id)),
    [cards],
  );

  const totalStamps = useMemo(
    () => cards.reduce((sum, card) => sum + card.current_stamps, 0),
    [cards],
  );

  const readyRewardsCount = useMemo(
    () => cards.filter((card) => card.isRewardEligible).length,
    [cards],
  );

  return {
    cards,
    transactions,
    redemptions,
    enrolledProgramIds,
    totalStamps,
    readyRewardsCount,
    isLoading,
    isRefreshing,
    error,
    ledgerWarning,
    refresh: loadWallet,
    enroll,
  };
}
