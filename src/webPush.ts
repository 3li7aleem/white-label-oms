import { supabaseStaffAuth } from './supabaseStaffAuth';

const apiUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const apiKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const VAPID_PUBLIC_KEY = String(import.meta.env.VITE_VAPID_PUBLIC_KEY || 'BNA1lz30S3cKWkUZsj-FoohNosV98kFW3dmBZds0WSRbq2-VvTSdm3G1256AVs4qTrESr5A_KTPZjLB7CqorW4U');

export const isPushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function getPushState(): Promise<'unsupported' | 'denied' | 'on' | 'off'> {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Staff only: asks permission, subscribes, and stores the subscription under the signed-in staff user. */
export async function enableStaffPush(): Promise<void> {
  if (!isPushSupported()) throw new Error('Push is not supported on this device.');
  const session = await supabaseStaffAuth.getSession();
  if (!session) throw new Error('Sign in as staff first.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notification permission was not granted.');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  const j = sub.toJSON();
  const res = await fetch(`${apiUrl}/rest/v1/push_subscriptions?on_conflict=endpoint`, {
    method: 'POST',
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, user_agent: navigator.userAgent.slice(0, 200) }),
  });
  if (!res.ok) throw new Error(`Could not save subscription (${res.status})`);
}

export async function disableStaffPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const session = await supabaseStaffAuth.getSession();
  if (session) {
    await fetch(`${apiUrl}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, {
      method: 'DELETE', headers: { apikey: apiKey, Authorization: `Bearer ${session.access_token}` },
    }).catch(() => {});
  }
  await sub.unsubscribe();
}
