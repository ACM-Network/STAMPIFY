import { useCallback, useEffect, useMemo, useState } from 'react';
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
  type MerchantProgramItem,
  type MerchantWorkspaceData,
  type ShopFormInput,
} from '../services/merchantWorkspace';
import type { Shop, ShopModerationLog } from '../types/database';

export interface UseMerchantWorkspaceResult {
  shops: Shop[];
  selectedShop: Shop | null;
  selectedShopId: string | null;
  setSelectedShopId: (id: string) => void;
  selectedShopPrograms: MerchantProgramItem[];
  selectedShopLogs: ShopModerationLog[];
  totalActivePrograms: number;
  totalEnrolledCards: number;
  isLoading: boolean;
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
  const [workspace, setWorkspace] = useState<MerchantWorkspaceData>({
    shops: [],
    programsByShop: {},
    moderationLogsByShop: {},
  });
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!user || profile?.role !== 'merchant') {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMerchantWorkspace(user.id);
      setWorkspace(data);
      setSelectedShopId((prev) => {
        if (prev && data.shops.some((shop) => shop.id === prev)) {
          return prev;
        }
        return data.shops[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load merchant workspace.');
    } finally {
      setIsLoading(false);
    }
  }, [profile?.role, user]);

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
      if (!user) {
        throw new Error('Authentication required.');
      }
      const created = await registerMerchantShop(user.id, input);
      await loadWorkspace();
      setSelectedShopId(created.id);
      return created;
    },
    [loadWorkspace, user],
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
    totalActivePrograms,
    totalEnrolledCards,
    isLoading,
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
