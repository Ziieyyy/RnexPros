import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * SessionKeepAlive component
 * Monitors user activity and keeps the session alive by refreshing tokens
 * when the user is active on the page
 */
export function SessionKeepAlive() {
  useEffect(() => {
    let lastActivity = Date.now();
    let refreshTimeout: NodeJS.Timeout;

    // Track user activity
    const updateActivity = () => {
      lastActivity = Date.now();
    };

    // Activity events to monitor
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      window.addEventListener(event, updateActivity, { passive: true });
    });

    // Check if we need to refresh the session
    const checkAndRefreshSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) return;

      const now = Math.floor(Date.now() / 1000);
      const expiresAt = session.expires_at || 0;
      const timeUntilExpiry = expiresAt - now;
      
      // If user was active in the last 5 minutes and token expires in less than 10 minutes
      const wasRecentlyActive = (Date.now() - lastActivity) < 5 * 60 * 1000;
      const tokenExpiringSoon = timeUntilExpiry < 10 * 60;
      
      if (wasRecentlyActive && tokenExpiringSoon) {
        console.log('Refreshing session due to user activity');
        const { error } = await supabase.auth.refreshSession();
        if (error) {
          console.error('Failed to refresh session:', error);
        }
      }
    };

    // Check every 2 minutes
    const intervalId = setInterval(checkAndRefreshSession, 2 * 60 * 1000);

    // Also check on visibility change (tab becomes active)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndRefreshSession();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, updateActivity);
      });
      clearInterval(intervalId);
      clearTimeout(refreshTimeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return null; // This component doesn't render anything
}
