export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = 'customer' | 'merchant' | 'admin';
export type ShopStatus = 'pending' | 'active' | 'suspended';
export type LoyaltyCardStatus = 'active' | 'suspended' | 'archived';
export type RedemptionStatus = 'pending' | 'redeemed' | 'cancelled';
export type PurchaseVerificationStatus =
  | 'merchant_demo_unverified'
  | 'pos_webhook_verified'
  | 'payment_gateway_verified';
export type QrTokenPurpose = 'stamp_earn' | 'reward_redeem';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          // role is enforced server-side as 'customer' on signup
          created_at?: string;
          updated_at?: string;
        };
        // Only full_name is client-mutable; id, role, and timestamps are immutable
        Update: {
          full_name?: string;
        };
        Relationships: [];
      };
      shops: {
        Row: {
          id: string;
          owner_id: string;
          shop_name: string;
          description: string | null;
          category: string;
          address: string | null;
          logo_url: string | null;
          status: ShopStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          shop_name: string;
          description?: string | null;
          category: string;
          address?: string | null;
          logo_url?: string | null;
          status?: 'pending';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          shop_name?: string;
          description?: string | null;
          category?: string;
          address?: string | null;
          logo_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'shops_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      loyalty_programs: {
        Row: {
          id: string;
          shop_id: string;
          program_name: string;
          description: string | null;
          stamps_required: number;
          reward_title: string;
          reward_description: string | null;
          is_active: boolean;
          version: number;
          supersedes_program_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          program_name: string;
          description?: string | null;
          stamps_required: number;
          reward_title: string;
          reward_description?: string | null;
          is_active?: boolean;
          version?: 1;
          supersedes_program_id?: null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          program_name?: string;
          description?: string | null;
          stamps_required?: number;
          reward_title?: string;
          reward_description?: string | null;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'loyalty_programs_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'loyalty_programs_supersedes_program_id_fkey';
            columns: ['supersedes_program_id'];
            isOneToOne: false;
            referencedRelation: 'loyalty_programs';
            referencedColumns: ['id'];
          },
        ];
      };
      loyalty_cards: {
        Row: {
          id: string;
          customer_id: string;
          program_id: string;
          public_card_id: string;
          current_stamps: number;
          total_stamps_earned: number;
          status: LoyaltyCardStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          customer_id: string;
          program_id: string;
          // public_card_id, stamp counts, and status are server-enforced
          created_at?: string;
          updated_at?: string;
        };
        // Direct client updates are revoked; stamps mutate only via RPCs
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'loyalty_cards_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'loyalty_cards_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'loyalty_programs';
            referencedColumns: ['id'];
          },
        ];
      };
      card_qr_tokens: {
        Row: {
          id: string;
          loyalty_card_id: string;
          customer_id: string;
          purpose: QrTokenPurpose;
          token_hash: string;
          expires_at: string;
          revoked_at: string | null;
          consumed_at: string | null;
          consumed_by_merchant_id: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'card_qr_tokens_loyalty_card_id_fkey';
            columns: ['loyalty_card_id'];
            isOneToOne: false;
            referencedRelation: 'loyalty_cards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'card_qr_tokens_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'card_qr_tokens_consumed_by_merchant_id_fkey';
            columns: ['consumed_by_merchant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      stamp_transactions: {
        Row: {
          id: string;
          loyalty_card_id: string;
          merchant_id: string;
          transaction_reference: string;
          stamps_awarded: number;
          verification_mode: PurchaseVerificationStatus;
          external_receipt_id: string | null;
          verified_by_system: boolean;
          qr_token_id: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'stamp_transactions_loyalty_card_id_fkey';
            columns: ['loyalty_card_id'];
            isOneToOne: false;
            referencedRelation: 'loyalty_cards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stamp_transactions_merchant_id_fkey';
            columns: ['merchant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stamp_transactions_qr_token_id_fkey';
            columns: ['qr_token_id'];
            isOneToOne: false;
            referencedRelation: 'card_qr_tokens';
            referencedColumns: ['id'];
          },
        ];
      };
      reward_redemptions: {
        Row: {
          id: string;
          loyalty_card_id: string;
          merchant_id: string;
          reward_description: string;
          stamps_deducted: number;
          redemption_reference: string;
          status: RedemptionStatus;
          qr_token_id: string | null;
          qualifying_garment_price_inr: number | null;
          discount_percent: number;
          discount_amount_inr: number | null;
          final_garment_price_inr: number | null;
          applied_garment_count: number;
          verification_mode: PurchaseVerificationStatus;
          redeemed_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'reward_redemptions_loyalty_card_id_fkey';
            columns: ['loyalty_card_id'];
            isOneToOne: false;
            referencedRelation: 'loyalty_cards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reward_redemptions_merchant_id_fkey';
            columns: ['merchant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reward_redemptions_qr_token_id_fkey';
            columns: ['qr_token_id'];
            isOneToOne: false;
            referencedRelation: 'card_qr_tokens';
            referencedColumns: ['id'];
          },
        ];
      };
      shop_moderation_logs: {
        Row: {
          id: string;
          shop_id: string;
          acted_by: string | null;
          previous_status: ShopStatus | null;
          new_status: ShopStatus;
          reason: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: 'shop_moderation_logs_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'shop_moderation_logs_acted_by_fkey';
            columns: ['acted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      public_shops_directory: {
        Row: {
          id: string;
          shop_name: string;
          description: string | null;
          category: string;
          address: string | null;
          logo_url: string | null;
          created_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      issue_card_qr_token: {
        Args: {
          p_card_id: string;
          p_purpose?: QrTokenPurpose;
          p_ttl_seconds?: number;
        };
        Returns: {
          token_id: string;
          qr_token: string;
          purpose: QrTokenPurpose;
          expires_at: string;
        }[];
      };
      award_stamps_merchant_demo: {
        Args: {
          p_qr_token: string;
          p_idempotency_key: string;
          p_stamps_to_award?: number;
        };
        Returns: {
          transaction_id: string;
          loyalty_card_id: string;
          public_card_id: string;
          stamps_awarded: number;
          current_stamps: number;
          total_stamps_earned: number;
          stamps_required: number;
          reward_available: boolean;
          verification_mode: PurchaseVerificationStatus;
          created_at: string;
        }[];
      };
      award_stamps_pos_verified: {
        Args: {
          p_card_id: string;
          p_idempotency_key: string;
          p_external_receipt_id: string;
          p_verification_source: PurchaseVerificationStatus;
          p_stamps_to_award?: number;
        };
        Returns: {
          transaction_id: string;
          loyalty_card_id: string;
          stamps_awarded: number;
          current_stamps: number;
          verification_mode: PurchaseVerificationStatus;
          created_at: string;
        }[];
      };
      inspect_card_qr_token: {
        Args: {
          p_qr_token: string;
        };
        Returns: {
          token_id: string;
          purpose: QrTokenPurpose;
          expires_at: string;
          loyalty_card_id: string;
          public_card_id: string;
          customer_name: string;
          shop_id: string;
          shop_name: string;
          program_id: string;
          program_name: string;
          current_stamps: number;
          stamps_required: number;
          reward_title: string;
          reward_description: string | null;
          reward_eligible: boolean;
        }[];
      };
      redeem_reward: {
        Args: {
          p_qr_token: string;
          p_redemption_reference: string;
          p_qualifying_garment_price_inr: number;
        };
        Returns: {
          redemption_id: string;
          loyalty_card_id: string;
          public_card_id: string;
          stamps_deducted: number;
          remaining_stamps: number;
          reward_description: string;
          qualifying_garment_price_inr: number;
          discount_percent: number;
          discount_amount_inr: number;
          final_garment_price_inr: number;
          applied_garment_count: number;
          verification_mode: PurchaseVerificationStatus;
          status: RedemptionStatus;
          redeemed_at: string;
        }[];
      };
      create_loyalty_program_version: {
        Args: {
          p_source_program_id: string;
          p_program_name: string;
          p_description: string | null;
          p_stamps_required: number;
          p_reward_title: string;
          p_reward_description: string | null;
          p_deactivate_previous?: boolean;
        };
        Returns: Database['public']['Tables']['loyalty_programs']['Row'];
      };
      moderate_shop_status: {
        Args: {
          p_shop_id: string;
          p_new_status: ShopStatus;
          p_reason?: string | null;
        };
        Returns: Database['public']['Tables']['shops']['Row'];
      };
    };
    Enums: {
      user_role: UserRole;
      shop_status: ShopStatus;
      loyalty_card_status: LoyaltyCardStatus;
      redemption_status: RedemptionStatus;
      purchase_verification_status: PurchaseVerificationStatus;
      qr_token_purpose: QrTokenPurpose;
    };
    CompositeTypes: Record<string, never>;
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Shop = Database['public']['Tables']['shops']['Row'];
export type PublicShopDirectoryItem = Database['public']['Views']['public_shops_directory']['Row'];
export type LoyaltyProgram = Database['public']['Tables']['loyalty_programs']['Row'];
export type LoyaltyCard = Database['public']['Tables']['loyalty_cards']['Row'];
export type CardQrToken = Database['public']['Tables']['card_qr_tokens']['Row'];
export type StampTransaction = Database['public']['Tables']['stamp_transactions']['Row'];
export type RewardRedemption = Database['public']['Tables']['reward_redemptions']['Row'];
export type ShopModerationLog = Database['public']['Tables']['shop_moderation_logs']['Row'];

export type IssueCardQrTokenResult =
  Database['public']['Functions']['issue_card_qr_token']['Returns'][number];
export type InspectCardQrTokenResult =
  Database['public']['Functions']['inspect_card_qr_token']['Returns'][number];
export type AwardStampsDemoResult =
  Database['public']['Functions']['award_stamps_merchant_demo']['Returns'][number];
export type RedeemRewardResult =
  Database['public']['Functions']['redeem_reward']['Returns'][number];
