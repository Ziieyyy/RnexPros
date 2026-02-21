
import { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'Client' | 'Sub-Contractor' | 'Project Coordinator' | 'Main-Contractor';
  group_id: string | null;
}

/** Reasons the profile lookup can fail — used to show context-aware UI */
export type ProfileErrorReason =
  | 'no_account'      // Auth succeeded but no row in public.users (not provisioned)
  | 'fetch_error'     // Network / DB error during lookup
  | 'timeout'         // DB query timed out
  | null;

interface AuthContextType {
  session: Session | null;
  user: UserProfile | null;
  authReady: boolean;
  profileErrorReason: ProfileErrorReason;
  logout: () => Promise<void>;
  retryProfileFetch: () => Promise<void>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileErrorReason, setProfileErrorReason] = useState<ProfileErrorReason>(null);

  const lastUserId = useRef<string | null>(null);
  const lastFetchedProfileId = useRef<string | null>(null);
  const hasProfile = useRef<boolean>(false);

  // ── Core profile lookup (NO auto-create) ────────────────────────────────────
  /**
   * Looks up the user's profile in public.users.
   * Returns:
   *   - { profile, reason: null }          → found
   *   - { profile: null, reason: 'no_account' }   → auth OK but no DB row (not provisioned)
   *   - { profile: null, reason: 'fetch_error' }  → DB / network error
   *   - { profile: null, reason: 'timeout' }       → query timed out
   */
  const fetchUserProfile = async (
    supabaseUser: SupabaseUser
  ): Promise<{ profile: UserProfile | null; reason: ProfileErrorReason }> => {

    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    const attemptFetch = () => {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), 12000)  // 12s per attempt
      );
      const profilePromise = supabase
        .from('users')
        .select('id, name, role, email')   // group_id excluded — column not in DB yet
        .eq('id', supabaseUser.id)
        .maybeSingle();
      return Promise.race([profilePromise, timeoutPromise]);
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { data: profile, error } = await attemptFetch();

        if (error) {
          console.error(`[AuthContext] Profile fetch error (attempt ${attempt}/3):`, error.message);
          if (attempt < 3) { await sleep(1500); continue; }
          return { profile: null, reason: 'fetch_error' };
        }

        if (!profile) {
          console.warn(`[AuthContext] No public.users row for uid ${supabaseUser.id} — signing out.`);
          await supabase.auth.signOut();
          return { profile: null, reason: 'no_account' };
        }

        return {
          profile: {
            id: profile.id,
            name: profile.name,
            role: profile.role,
            email: profile.email ?? supabaseUser.email!,
            group_id: null,   // column not in DB; set to null until migration runs
          },
          reason: null,
        };
      } catch (err: any) {
        if (err?.message === 'timeout') {
          console.warn(`[AuthContext] Profile fetch timed out (attempt ${attempt}/3)`);
          if (attempt < 3) { await sleep(1500); continue; }
          return { profile: null, reason: 'timeout' };
        }
        console.error('[AuthContext] Unexpected error:', err);
        return { profile: null, reason: 'fetch_error' };
      }
    }

    return { profile: null, reason: 'timeout' };
  };

  // ── applyProfileResult: centralised state updater ───────────────────────────
  const applyProfileResult = (
    userId: string,
    result: { profile: UserProfile | null; reason: ProfileErrorReason }
  ) => {
    const { profile, reason } = result;
    setUser(profile);
    setProfileErrorReason(reason);
    if (profile) {
      lastFetchedProfileId.current = userId;
      hasProfile.current = true;
    } else {
      lastFetchedProfileId.current = null;
      hasProfile.current = false;
    }
  };

  // ── Auth lifecycle ───────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession();

        if (mounted) {
          setSession(initialSession);
          if (initialSession?.user) {
            lastUserId.current = initialSession.user.id;
            const result = await fetchUserProfile(initialSession.user);
            if (mounted) applyProfileResult(initialSession.user.id, result);
          }
        }
      } catch (error) {
        console.error('Auth initialization failed:', error);
        if (mounted) setProfileErrorReason('fetch_error');
      } finally {
        if (mounted) setAuthReady(true);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        console.log(`Auth Event: ${event}`);
        if (!mounted) return;

        setSession(currentSession);

        if (currentSession?.user) {
          const currentUserId = currentSession.user.id;

          // Skip refetch on token refresh if we already have a valid profile
          if (
            currentUserId === lastUserId.current &&
            currentUserId === lastFetchedProfileId.current &&
            event === 'TOKEN_REFRESHED' &&
            hasProfile.current
          ) {
            console.log('Skipping profile refetch on TOKEN_REFRESHED — user unchanged');
            return;
          }

          lastUserId.current = currentUserId;

          const needsProfileFetch =
            currentUserId !== lastFetchedProfileId.current || !hasProfile.current;

          if (needsProfileFetch) setAuthReady(false);

          const result = await fetchUserProfile(currentSession.user);

          if (mounted) {
            applyProfileResult(currentUserId, result);
            setAuthReady(true);
          }
        } else {
          // Signed out (either manually or forced by no_account handler above)
          lastUserId.current = null;
          lastFetchedProfileId.current = null;
          hasProfile.current = false;
          if (mounted) {
            setUser(null);
            // Only clear the error if the sign-out was deliberate (not forced)
            if (event === 'SIGNED_OUT') {
              setProfileErrorReason(null);
            }
            setAuthReady(true);
          }
        }
      }
    );

    initializeAuth();

    // Keep session alive — proactively refresh before expiry
    const keepAliveInterval = setInterval(async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (currentSession?.expires_at) {
        const expiresIn = currentSession.expires_at - Math.floor(Date.now() / 1000);
        if (expiresIn < 300) {
          console.log('Proactively refreshing session');
          await supabase.auth.refreshSession();
        }
      }
    }, 60000);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      clearInterval(keepAliveInterval);
    };
  }, []);

  // ── logout ───────────────────────────────────────────────────────────────────
  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfileErrorReason(null);
    lastUserId.current = null;
    lastFetchedProfileId.current = null;
    hasProfile.current = false;
  };

  // ── retryProfileFetch ────────────────────────────────────────────────────────
  const retryProfileFetch = async () => {
    if (!session?.user) {
      console.error('Cannot retry: no active session');
      return;
    }

    setProfileErrorReason(null);
    setAuthReady(false);

    try {
      const result = await fetchUserProfile(session.user);
      applyProfileResult(session.user.id, result);
    } catch (error) {
      console.error('Profile retry failed:', error);
      setProfileErrorReason('fetch_error');
    } finally {
      setAuthReady(true);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <AuthContext.Provider
      value={{ session, user, authReady, profileErrorReason, logout, retryProfileFetch }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}