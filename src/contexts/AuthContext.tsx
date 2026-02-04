
import { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';

// Define the user profile structure, strictly from DB
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'Client' | 'Sub-Contractor' | 'Project Coordinator' | 'Main-Contractor';
}

interface AuthContextType {
  session: Session | null;
  user: UserProfile | null;
  authReady: boolean; // True ONLY when session AND profile are loaded
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Keep track of the last processed user ID to prevent unnecessary profile refetches
  // and UI blocking (Initializing Session screen) on token refreshes/tab switches.
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        // 1. Get initial session
        const { data: { session: initialSession } } = await supabase.auth.getSession();

        if (mounted) {
          setSession(initialSession);
          if (initialSession?.user) {
            lastUserId.current = initialSession.user.id;
            const profile = await ensureUserProfile(initialSession.user);
            if (mounted) setUser(profile);
          }
        }
      } catch (error) {
        console.error("Auth initialization failed:", error);
      } finally {
        if (mounted) setAuthReady(true);
      }
    };

    // 2. Listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        console.log(`Auth Event: ${event}`);
        if (!mounted) return;

        setSession(currentSession);

        if (currentSession?.user) {
          const currentUserId = currentSession.user.id;

          // Optimization: If the user hasn't changed, especially for token refreshes,
          // DO NOT block the UI by setting authReady(false). Use the existing profile.
          // This prevents the "Initializing Session..." flicker when switching tabs.
          if (currentUserId === lastUserId.current && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN')) {
            return;
          }

          // New user or different event requiring verification
          lastUserId.current = currentUserId;

          // If we logged in, we MUST have a profile before we are "ready"
          // We set authReady false temporarily if it was true, to block UI
          setAuthReady(false);
          const profile = await ensureUserProfile(currentSession.user);

          if (mounted) {
            setUser(profile);
            setAuthReady(true);
          }
        } else {
          // Logged out
          lastUserId.current = null;
          if (mounted) {
            setUser(null);
            setAuthReady(true);
          }
        }
      }
    );

    initializeAuth();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const ensureUserProfile = async (supabaseUser: SupabaseUser): Promise<UserProfile | null> => {
    try {
      // 1. Try to get existing profile
      const { data: profile, error } = await supabase
        .from('users')
        .select('id, name, role')
        .eq('id', supabaseUser.id)
        .single();

      if (profile) {
        return { ...profile, email: supabaseUser.email! };
      }

      // 2. If missing, CREATE IT (Critical: Enforce 1-to-1)
      // 2. If missing, CREATE IT (Critical: Enforce 1-to-1)
      console.log('Profile missing, creating default...');

      // Safety: Metadata might be missing
      const fullName = supabaseUser.user_metadata?.full_name ||
        (supabaseUser.email ? supabaseUser.email.split('@')[0] : 'User');
      const role = supabaseUser.user_metadata?.role || 'Sub-Contractor';

      const { data: newProfile, error: insertError } = await supabase
        .from('users')
        .insert({
          id: supabaseUser.id,
          name: fullName,
          role: role,
        })
        .select('id, name, role')
        .single();

      if (insertError) {
        console.error('Failed to create profile:', insertError);
        return null;
      }

      return { ...newProfile, email: supabaseUser.email! };

    } catch (err) {
      console.error("Unexpected error in ensureUserProfile:", err);
      return null;
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
  };

  const value = {
    session,
    user,
    authReady,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}