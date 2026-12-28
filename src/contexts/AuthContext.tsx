import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase, supabaseConfigStatus } from '../lib/supabase';
import type { Profile, UserRole } from '../types/database';

export interface AuthActionResult {
  error: string | null;
  profile?: Profile | null;
  requiresEmailConfirmation?: boolean;
  possibleDuplicateEmail?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  isLoading: boolean;
  isConfigured: boolean;
  configError: string | null;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'merchant':
      return '/merchant';
    case 'customer':
    default:
      return '/customer';
  }
}

function mapAuthErrorMessage(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'Invalid email address or password. Please check your credentials and try again.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.';
  }
  if (normalized.includes('user already registered') || normalized.includes('already been registered')) {
    return 'An account with this email address already exists. Please sign in instead.';
  }
  if (normalized.includes('password') && normalized.includes('weak')) {
    return 'Password does not meet security requirements. Use at least 8 characters with letters and numbers.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [profileError, setProfileError] = useState<string | null>(null);

  const authSyncIdRef = useRef(0);

  const loadUserProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    if (!supabase) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (error) {
      setProfileError('Unable to verify your account profile from the database. Please retry or sign out.');
      return null;
    }

    setProfileError(null);
    return data;
  }, []);

  const syncAuthState = useCallback(
    async (nextSession: Session | null) => {
      const requestId = ++authSyncIdRef.current;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession?.user) {
        setProfile(null);
        setProfileError(null);
        setIsLoading(false);
        return;
      }

      const loadedProfile = await loadUserProfile(nextSession.user.id);
      if (requestId !== authSyncIdRef.current) {
        return;
      }

      setProfile(loadedProfile);
      setIsLoading(false);
    },
    [loadUserProfile],
  );

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setProfileError('Failed to restore your authentication session.');
        setIsLoading(false);
        return;
      }
      void syncAuthState(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      void syncAuthState(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncAuthState]);

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    if (!user) return null;
    const loaded = await loadUserProfile(user.id);
    setProfile(loaded);
    return loaded;
  }, [loadUserProfile, user]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigStatus.invalidReason ??
            'Supabase is not configured. Check your .env.local variables.',
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: mapAuthErrorMessage(error.message) };
      }

      if (!data.session?.user) {
        return { error: 'Sign-in did not establish an active session. Please try again.' };
      }

      const loadedProfile = await loadUserProfile(data.session.user.id);
      setSession(data.session);
      setUser(data.session.user);
      setProfile(loadedProfile);
      setIsLoading(false);

      if (!loadedProfile) {
        return {
          error:
            'Signed in, but your profile record could not be verified. Please contact support or retry.',
        };
      }

      return { error: null, profile: loadedProfile };
    },
    [loadUserProfile],
  );

  const signUp = useCallback(
    async ({
      fullName,
      email,
      password,
    }: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<AuthActionResult> => {
      if (!supabase) {
        return {
          error:
            supabaseConfigStatus.invalidReason ??
            'Supabase is not configured. Check your .env.local variables.',
        };
      }

      // Note: Do not pass any privileged role metadata.
      // Database trigger handle_new_user() always assigns role = 'customer'.
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) {
        return { error: mapAuthErrorMessage(error.message) };
      }

      // Supabase returns empty identities array when email confirmation is enabled and email already exists
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          error: 'An account with this email address already exists. Please sign in instead.',
          possibleDuplicateEmail: true,
        };
      }

      if (!data.session) {
        return {
          error: null,
          requiresEmailConfirmation: true,
        };
      }

      const loadedProfile = await loadUserProfile(data.session.user.id);
      setSession(data.session);
      setUser(data.session.user);
      setProfile(loadedProfile);
      setIsLoading(false);

      return {
        error: null,
        profile: loadedProfile,
        requiresEmailConfirmation: false,
      };
    },
    [loadUserProfile],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role: profile?.role ?? null,
      isLoading,
      isConfigured: isSupabaseConfigured,
      configError: supabaseConfigStatus.invalidReason,
      profileError,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [isLoading, profile, profileError, refreshProfile, session, signIn, signOut, signUp, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
