import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { Profile, UserRewards } from '@/types';

import {
  mapAuthError,
  parseProfileRow,
  parseUserRewardsRow,
} from './auth-helpers';

export interface SignUpResult {
  error: string | null;
  needsEmailConfirmation: boolean;
}

export interface AuthActionResult {
  error: string | null;
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  rewards: UserRewards | null;
  badgeCount: number;
  isLoading: boolean;
  isRefreshingUserData: boolean;
  userDataError: string | null;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (fullName: string, email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<AuthActionResult>;
  updateFullName: (fullName: string) => Promise<AuthActionResult>;
  refreshUserData: () => Promise<void>;
  applyLocalRewardsUpdate: (
    patch: Partial<UserRewards>,
    badgeCountDelta?: number,
  ) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchProfileForUser(user: User): Promise<{
  profile: Profile | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    return { profile: null, error: mapAuthError(error) };
  }

  if (data) {
    return { profile: parseProfileRow(data, user.id), error: null };
  }

  const metadataName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : null;

  return {
    profile: {
      id: user.id,
      full_name: metadataName,
    },
    error: null,
  };
}

async function fetchRewardsForUser(userId: string): Promise<{
  rewards: UserRewards;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('user_rewards')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (!error) {
    return {
      rewards: parseUserRewardsRow(data, userId),
      error: null,
    };
  }

  // Fallback in case schema uses `id` as the user foreign key instead of `user_id`
  if (error.code === '42703') {
    const fallback = await supabase
      .from('user_rewards')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!fallback.error) {
      return {
        rewards: parseUserRewardsRow(fallback.data, userId),
        error: null,
      };
    }

    return {
      rewards: parseUserRewardsRow(null, userId),
      error: mapAuthError(fallback.error),
    };
  }

  return {
    rewards: parseUserRewardsRow(null, userId),
    error: mapAuthError(error),
  };
}

async function fetchBadgeCountForUser(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('user_badges')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) {
    return 0;
  }

  return typeof count === 'number' ? count : 0;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rewards, setRewards] = useState<UserRewards | null>(null);
  const [badgeCount, setBadgeCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingUserData, setIsRefreshingUserData] = useState(false);
  const [userDataError, setUserDataError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const activeUserIdRef = useRef<string | null>(null);

  const loadUserData = useCallback(async (user: User) => {
    setIsRefreshingUserData(true);
    setUserDataError(null);

    try {
      const [profileResult, rewardsResult, nextBadgeCount] = await Promise.all([
        fetchProfileForUser(user),
        fetchRewardsForUser(user.id),
        fetchBadgeCountForUser(user.id),
      ]);

      if (!isMountedRef.current || activeUserIdRef.current !== user.id) {
        return;
      }

      if (profileResult.profile) {
        setProfile(profileResult.profile);
      }
      setRewards(rewardsResult.rewards);
      setBadgeCount(nextBadgeCount);

      const combinedError = profileResult.error ?? rewardsResult.error;
      setUserDataError(combinedError);
    } catch (error: unknown) {
      if (!isMountedRef.current || activeUserIdRef.current !== user.id) {
        return;
      }
      setUserDataError(mapAuthError(error));
    } finally {
      if (isMountedRef.current) {
        setIsRefreshingUserData(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    let initialLoadDone = false;

    const handleSessionChange = async (nextSession: Session | null) => {
      if (!isMountedRef.current) {
        return;
      }

      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      activeUserIdRef.current = nextUser?.id ?? null;

      if (nextUser) {
        await loadUserData(nextUser);
      } else {
        setProfile(null);
        setRewards(null);
        setBadgeCount(0);
        setUserDataError(null);
      }
    };

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          throw error;
        }
        await handleSessionChange(data.session);
      } catch (error: unknown) {
        if (isMountedRef.current) {
          setUserDataError(mapAuthError(error));
        }
      } finally {
        initialLoadDone = true;
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    };

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!initialLoadDone) {
        return;
      }
      void handleSessionChange(nextSession);
    });

    return () => {
      isMountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [loadUserData]);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: mapAuthError(error) };
      }

      return { error: null };
    } catch (error: unknown) {
      return { error: mapAuthError(error) };
    }
  }, []);

  const signUp = useCallback(
    async (fullName: string, email: string, password: string): Promise<SignUpResult> => {
      try {
        const trimmedName = fullName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
          },
        });

        if (error) {
          return { error: mapAuthError(error), needsEmailConfirmation: false };
        }

        const needsEmailConfirmation = Boolean(data.user && !data.session);
        return { error: null, needsEmailConfirmation };
      } catch (error: unknown) {
        return { error: mapAuthError(error), needsEmailConfirmation: false };
      }
    },
    [],
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: mapAuthError(error) };
      }
      return { error: null };
    } catch (error: unknown) {
      return { error: mapAuthError(error) };
    }
  }, []);

  const updateFullName = useCallback(
    async (fullName: string): Promise<AuthActionResult> => {
      const currentUser = session?.user;
      if (!currentUser) {
        return { error: 'Sesi login tidak ditemukan. Silakan masuk kembali.' };
      }

      const trimmedName = fullName.trim();

      try {
        const { data: updatedRow, error: updateError } = await supabase
          .from('profiles')
          .update({ full_name: trimmedName })
          .eq('id', currentUser.id)
          .select('*')
          .maybeSingle();

        if (updateError) {
          return { error: mapAuthError(updateError) };
        }

        if (updatedRow) {
          setProfile(parseProfileRow(updatedRow, currentUser.id));
          return { error: null };
        }

        const { data: upsertedRow, error: upsertError } = await supabase
          .from('profiles')
          .upsert({ id: currentUser.id, full_name: trimmedName })
          .select('*')
          .single();

        if (upsertError) {
          return { error: mapAuthError(upsertError) };
        }

        setProfile(parseProfileRow(upsertedRow, currentUser.id));
        return { error: null };
      } catch (error: unknown) {
        return { error: mapAuthError(error) };
      }
    },
    [session],
  );

  const refreshUserData = useCallback(async () => {
    if (!session?.user) {
      return;
    }
    await loadUserData(session.user);
  }, [loadUserData, session]);

  const applyLocalRewardsUpdate = useCallback(
    (patch: Partial<UserRewards>, badgeCountDelta = 0) => {
      const uid = session?.user?.id ?? '';
      setRewards((prev) => ({
        user_id: prev?.user_id ?? uid,
        xp: patch.xp ?? prev?.xp ?? 0,
        level: patch.level ?? prev?.level ?? 1,
        current_streak: patch.current_streak ?? prev?.current_streak ?? 0,
        id: prev?.id,
        updated_at: new Date().toISOString(),
      }));
      if (badgeCountDelta > 0) {
        setBadgeCount((prev) => prev + badgeCountDelta);
      }
    },
    [session?.user?.id],
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        rewards,
        badgeCount,
        isLoading,
        isRefreshingUserData,
        userDataError,
        signIn,
        signUp,
        signOut,
        updateFullName,
        refreshUserData,
        applyLocalRewardsUpdate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
