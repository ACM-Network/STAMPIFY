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
  const userIdRef = useRef<string | null>(null);
  const profileRef = useRef<Profile | null>(null);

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
    async (event: string, nextSession: Session | null) => {
      const requestId = ++authSyncIdRef.current;

      if (!nextSession?.user) {
        userIdRef.current = null;
        profileRef.current = null;
        setSession(null);
        setUser(null);
        setProfile(null);
        setProfileError(null);
        setIsLoading(false);
        return;
      }

      const nextUserId = nextSession.user.id;
      const isSameVerifiedUser =
        userIdRef.current === nextUserId && profileRef.current !== null;

      // Supabase fires SIGNED_IN / TOKEN_REFRESHED on tab refocus (visibilitychange).
      // Preserve the existing user reference and verified profile so dashboards do not reset.
      if (isSameVerifiedUser && event !== 'USER_UPDATED') {
        setSession(nextSession);
        setUser((prev) => (prev && prev.id === nextUserId ? prev : nextSession.user));
        setProfileError(null);
        setIsLoading(false);
        return;
      }

      // Hold route guards in loading state while fetching profile for a new/unverified session
      // so guards never evaluate with session+user present and profile temporarily null.
      if (!isSameVerifiedUser) {
        setIsLoading(true);
        profileRef.current = null;
        setProfile(null);
        setProfileError(null);
      }

      setSession(nextSession);
      setUser((prev) =>
        prev && prev.id === nextUserId && event !== 'USER_UPDATED' ? prev : nextSession.user,
      );
      userIdRef.current = nextUserId;

      try {
        const loadedProfile = await loadUserProfile(nextUserId);
        if (requestId !== authSyncIdRef.current) {
          return;
        }

        if (loadedProfile) {
          profileRef.current = loadedProfile;
          setProfile(loadedProfile);
          return;
        }

        // If this was a background USER_UPDATED event and we already have a verified profile, keep it.
        if (isSameVerifiedUser) {
          setProfileError(null);
          return;
        }

        // On initial restoration from storage, verify whether the session is actually invalid/revoked.
        if (event === 'INITIAL_SESSION' && supabase) {
          try {
            const { error: userCheckError } = await supabase.auth.getUser();
            if (requestId !== authSyncIdRef.current) {
              return;
            }
            if (userCheckError) {
              const msg = userCheckError.message.toLowerCase();
              const isNetworkError =
                msg.includes('fetch') || msg.includes('network') || msg.includes('timeout');
              if (!isNetworkError) {
                try {
                  await supabase.auth.signOut({ scope: 'local' });
                } catch {
                  // Ignore local storage cleanup errors
                }
                if (requestId !== authSyncIdRef.current) {
                  return;
                }
                userIdRef.current = null;
                profileRef.current = null;
                setSession(null);
                setUser(null);
                setProfile(null);
                setProfileError(null);
                return;
              }
            }
          } catch {
            // Keep session and show profile verification retry UI on unexpected network failure
          }
        }

        profileRef.current = null;
        setProfile(null);
      } finally {
        if (requestId === authSyncIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [loadUserProfile],
  );

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      void syncAuthState(event, nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncAuthState]);

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    if (!user) return null;
    const requestId = ++authSyncIdRef.current;
    const loaded = await loadUserProfile(user.id);
    if (requestId !== authSyncIdRef.current) {
      return null;
    }
    if (loaded) {
      profileRef.current = loaded;
      setProfile(loaded);
    }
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

      const requestId = ++authSyncIdRef.current;
      userIdRef.current = data.session.user.id;
      profileRef.current = null;
      setIsLoading(true);
      setSession(data.session);
      setUser(data.session.user);
      setProfile(null);
      setProfileError(null);

      try {
        const loadedProfile = await loadUserProfile(data.session.user.id);
        if (requestId !== authSyncIdRef.current) {
          return { error: null, profile: null };
        }

        profileRef.current = loadedProfile;
        setProfile(loadedProfile);

        if (!loadedProfile) {
          return {
            error:
              'Signed in, but your profile record could not be verified. Please contact support or retry.',
          };
        }

        return { error: null, profile: loadedProfile };
      } finally {
        if (requestId === authSyncIdRef.current) {
          setIsLoading(false);
        }
      }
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

      const requestId = ++authSyncIdRef.current;
      userIdRef.current = data.session.user.id;
      profileRef.current = null;
      setIsLoading(true);
      setSession(data.session);
      setUser(data.session.user);
      setProfile(null);
      setProfileError(null);

      try {
        const loadedProfile = await loadUserProfile(data.session.user.id);
        if (requestId !== authSyncIdRef.current) {
          return {
            error: null,
            profile: null,
            requiresEmailConfirmation: false,
          };
        }

        profileRef.current = loadedProfile;
        setProfile(loadedProfile);

        return {
          error: null,
          profile: loadedProfile,
          requiresEmailConfirmation: false,
        };
      } finally {
        if (requestId === authSyncIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [loadUserProfile],
  );

  const signOut = useCallback(async () => {
    authSyncIdRef.current += 1;
    userIdRef.current = null;
    profileRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setIsLoading(false);

    if (!supabase) return;

    try {
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      if (error) {
        await supabase.auth.signOut({ scope: 'local' });
      }
    } catch {
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Ignore fallback signOut error
      }
    }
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
