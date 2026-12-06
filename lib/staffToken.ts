import { supabaseStaffAuth } from '../src/supabaseStaffAuth';

/** Staff access token for calling Supabase functions. On desktop, PIN logins keep the session in the main process, so ask it. */
export async function getStaffAccessToken(): Promise<string | null> {
  const session = await supabaseStaffAuth.getSession();
  if (session?.access_token) return session.access_token;
  const desktop = typeof window !== 'undefined' ? (window as any).omsDesktop : null;
  if (desktop?.call) {
    try {
      const token = await desktop.call('cloudToken');
      if (typeof token === 'string' && token) return token;
    } catch {}
  }
  return null;
}
