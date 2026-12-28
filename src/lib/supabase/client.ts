import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database';
import { getSupabaseEnvConfig } from './env';

export type TypedSupabaseClient = SupabaseClient<Database>;

const envConfig = getSupabaseEnvConfig();

if (!envConfig.isConfigured && import.meta.env.DEV) {
  console.info(
    `[STAMPIFY] Supabase client not initialized: ${envConfig.invalidReason ?? 'Missing configuration.'} Copy .env.example to .env to connect a Supabase project.`,
  );
}

/**
 * Shared typed Supabase client instance.
 * Remains `null` when environment variables are not configured so UI shells render safely.
 */
export const supabase: TypedSupabaseClient | null =
  envConfig.isConfigured && envConfig.url && envConfig.anonKey
    ? createClient<Database>(envConfig.url, envConfig.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export const isSupabaseConfigured = envConfig.isConfigured;
export const supabaseConfigStatus = envConfig;

/**
 * Returns the initialized Supabase client or throws a descriptive configuration error.
 */
export function requireSupabaseClient(): TypedSupabaseClient {
  if (!supabase) {
    throw new Error(
      `Supabase is not configured. ${envConfig.invalidReason ?? 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.'}`,
    );
  }
  return supabase;
}
