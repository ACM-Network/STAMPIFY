import { useCallback, useEffect, useMemo, useState } from 'react';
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
  error: string | null;
  ledgerWarning: string | null;
  refresh: () => Promise<void>;
  enroll: (programId: string) => Promise<void>;
}

export function useCustomerWallet(): UseCustomerWalletResult {
  const { user, profile } = useAuth();
  const [cards, setCards] = useState<CustomerCardItem[]>([]);
  const [transactions, setTransactions] = useState<StampTransaction[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ledgerWarning, setLedgerWarning] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    if (!user || profile?.role !== 'customer') {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchCustomerLoyaltyWallet(user.id);
      setCards(data.cards);
      setTransactions(data.transactions);
      setRedemptions(data.redemptions);
      setLedgerWarning(data.ledgerWarning);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your loyalty wallet.');
    } finally {
      setIsLoading(false);
    }
  }, [profile?.role, user]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const enroll = useCallback(
    async (programId: string) => {
      if (!user) {
        throw new Error('Authentication required to join a programme.');
      }
      await enrollInLoyaltyProgram(user.id, programId);
      await loadWallet();
    },
    [loadWallet, user],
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
    error,
    ledgerWarning,
    refresh: loadWallet,
    enroll,
  };
}
