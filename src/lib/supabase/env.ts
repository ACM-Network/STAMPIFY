export interface SupabaseEnvConfig {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
  missingKeys: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'>;
  invalidReason: string | null;
}

const LOCAL_HTTP_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function validateSupabaseUrl(value: string, isProd: boolean): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return 'VITE_SUPABASE_URL must be a valid URL.';
  }

  if (parsed.protocol === 'https:') {
    return null;
  }

  if (parsed.protocol === 'http:') {
    if (!isProd && LOCAL_HTTP_HOSTS.has(parsed.hostname)) {
      return null;
    }
    return isProd
      ? 'VITE_SUPABASE_URL must use https:// in production builds.'
      : 'VITE_SUPABASE_URL may only use http:// for localhost or 127.0.0.1.';
  }

  return 'VITE_SUPABASE_URL must use https:// (or http:// for local development).';
}

function isServiceRoleOrSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) {
    return true;
  }

  const parts = key.split('.');
  if (parts.length !== 3) {
    return false;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { role?: unknown };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

/**
 * Reads and validates public Supabase environment variables without throwing at import time.
 */
export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
  const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

  const missingKeys: Array<'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'> = [];
  if (!rawUrl) missingKeys.push('VITE_SUPABASE_URL');
  if (!rawAnonKey) missingKeys.push('VITE_SUPABASE_ANON_KEY');

  if (missingKeys.length > 0) {
    return {
      url: rawUrl || null,
      anonKey: rawAnonKey || null,
      isConfigured: false,
      missingKeys,
      invalidReason: `Missing required environment variable(s): ${missingKeys.join(', ')}.`,
    };
  }

  const urlError = validateSupabaseUrl(rawUrl, import.meta.env.PROD);
  if (urlError) {
    return {
      url: null,
      anonKey: null,
      isConfigured: false,
      missingKeys: [],
      invalidReason: urlError,
    };
  }

  if (isServiceRoleOrSecretKey(rawAnonKey)) {
    return {
      url: null,
      anonKey: null,
      isConfigured: false,
      missingKeys: [],
      invalidReason:
        'VITE_SUPABASE_ANON_KEY must be a public anon/publishable key, never a service_role or sb_secret_ key.',
    };
  }

  return {
    url: rawUrl,
    anonKey: rawAnonKey,
    isConfigured: true,
    missingKeys: [],
    invalidReason: null,
  };
}
