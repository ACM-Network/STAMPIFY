import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  createLoyaltyProgram,
  createLoyaltyProgramVersion,
  fetchMerchantWorkspace,
  registerMerchantShop,
  toggleLoyaltyProgramActive,
  updateLoyaltyProgram,
  updateMerchantShop,
  type CreateProgramVersionInput,
  type LoyaltyProgramFormInput,
  type MerchantEnrolledCardItem,
  type MerchantProgramItem,
  type MerchantWorkspaceData,
  type ShopFormInput,
} from '../services/merchantWorkspace';
import {
  fetchMerchantRecentActivity,
  type MerchantActivityData,
} from '../services/merchantTerminal';
import type { Shop, ShopModerationLog } from '../types/database';

export interface UseMerchantWorkspaceResult {
  shops: Shop[];
  selectedShop: Shop | null;
  selectedShopId: string | null;
  setSelectedShopId: (id: string) => void;
  selectedShopPrograms: MerchantProgramItem[];
  selectedShopLogs: ShopModerationLog[];
  enrolledCards: MerchantEnrolledCardItem[];
  activity: MerchantActivityData;
  totalActivePrograms: number;
  totalEnrolledCards: number;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  submitNewShop: (input: ShopFormInput) => Promise<Shop>;
  saveShopEdits: (shopId: string, input: ShopFormInput) => Promise<Shop>;
  submitNewProgram: (input: LoyaltyProgramFormInput) => Promise<void>;
  saveProgramEdits: (
    programId: string,
    input: Omit<LoyaltyProgramFormInput, 'shopId'> & { isActive: boolean },
  ) => Promise<void>;
  setProgramActive: (programId: string, isActive: boolean) => Promise<void>;
  submitProgramVersion: (input: CreateProgramVersionInput) => Promise<void>;
}

export function useMerchantWorkspace(): UseMerchantWorkspaceResult {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const userRole = profile?.role ?? null;
  const [workspace, setWorkspace] = useState<MerchantWorkspaceData>({
    shops: [],
    programsByShop: {},
    moderationLogsByShop: {},
    enrolledCards: [],
  });
  const [activity, setActivity] = useState<MerchantActivityData>({
    transactions: [],
    redemptions: [],
    warning: null,
  });
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!userId || userRole !== 'merchant') {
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
      const [data, activityData] = await Promise.all([
        fetchMerchantWorkspace(userId),
        fetchMerchantRecentActivity(userId, 50),
      ]);
      setWorkspace(data);
      setActivity(activityData);
      setSelectedShopId((prev) => {
        if (prev && data.shops.some((shop) => shop.id === prev)) {
          return prev;
        }
        return data.shops[0]?.id ?? null;
      });
      loadedUserIdRef.current = userId;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load merchant workspace.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [userId, userRole]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const selectedShop = useMemo(
    () => workspace.shops.find((shop) => shop.id === selectedShopId) ?? workspace.shops[0] ?? null,
    [selectedShopId, workspace.shops],
  );

  const selectedShopPrograms = useMemo(
    () => (selectedShop ? workspace.programsByShop[selectedShop.id] ?? [] : []),
    [selectedShop, workspace.programsByShop],
  );

  const selectedShopLogs = useMemo(
    () => (selectedShop ? workspace.moderationLogsByShop[selectedShop.id] ?? [] : []),
    [selectedShop, workspace.moderationLogsByShop],
  );

  const totalActivePrograms = useMemo(
    () =>
      Object.values(workspace.programsByShop)
        .flat()
        .filter((program) => program.is_active).length,
    [workspace.programsByShop],
  );

  const totalEnrolledCards = useMemo(
    () =>
      Object.values(workspace.programsByShop)
        .flat()
        .reduce((sum, program) => sum + program.enrolledCardCount, 0),
    [workspace.programsByShop],
  );

  const submitNewShop = useCallback(
    async (input: ShopFormInput): Promise<Shop> => {
      if (!userId) {
        throw new Error('Authentication required.');
      }
      const created = await registerMerchantShop(userId, input);
      await loadWorkspace();
      setSelectedShopId(created.id);
      return created;
    },
    [loadWorkspace, userId],
  );

  const saveShopEdits = useCallback(
    async (shopId: string, input: ShopFormInput): Promise<Shop> => {
      const updated = await updateMerchantShop(shopId, input);
      await loadWorkspace();
      return updated;
    },
    [loadWorkspace],
  );

  const submitNewProgram = useCallback(
    async (input: LoyaltyProgramFormInput): Promise<void> => {
      await createLoyaltyProgram(input);
      await loadWorkspace();
    },
    [loadWorkspace],
  );

  const saveProgramEdits = useCallback(
    async (
      programId: string,
      input: Omit<LoyaltyProgramFormInput, 'shopId'> & { isActive: boolean },
    ): Promise<void> => {
      await updateLoyaltyProgram(programId, input);
      await loadWorkspace();
    },
    [loadWorkspace],
  );

  const setProgramActive = useCallback(
    async (programId: string, isActive: boolean): Promise<void> => {
      await toggleLoyaltyProgramActive(programId, isActive);
      await loadWorkspace();
    },
    [loadWorkspace],
  );

  const submitProgramVersion = useCallback(
    async (input: CreateProgramVersionInput): Promise<void> => {
      await createLoyaltyProgramVersion(input);
      await loadWorkspace();
    },
    [loadWorkspace],
  );

  return {
    shops: workspace.shops,
    selectedShop,
    selectedShopId,
    setSelectedShopId,
    selectedShopPrograms,
    selectedShopLogs,
    enrolledCards: workspace.enrolledCards,
    activity,
    totalActivePrograms,
    totalEnrolledCards,
    isLoading,
    isRefreshing,
    error,
    refresh: loadWorkspace,
    submitNewShop,
    saveShopEdits,
    submitNewProgram,
    saveProgramEdits,
    setProgramActive,
    submitProgramVersion,
  };
}
