// Sends Web Push to staff devices when a new storefront order arrives.
// Called by a database trigger (pg_net) with only the new row id. No secret is needed because the
// function re-reads the row with the service role and only acts on a fresh, unsent website store order.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req) => {
  const body = await req.json().catch(() => null);
  const id = String(body?.id || body?.record?.document_id || '');
  if (!id) return new Response('ignored');
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rec } = await db.from('oms_records').select('data,created_at').eq('collection_name', 'requests').eq('document_id', id).maybeSingle();
  const d = rec?.data;
  if (!d || d.source !== 'website' || d.requestType !== 'store_order' || d.pushSentAt) return new Response('ignored');
  if (Date.now() - new Date(rec!.created_at).getTime() > 5 * 60 * 1000) return new Response('stale');
  await db.from('oms_records').update({ data: { ...d, pushSentAt: new Date().toISOString() } }).eq('collection_name', 'requests').eq('document_id', id);
  webpush.setVapidDetails('mailto:manager@example.com', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  const { data: subs } = await db.from('push_subscriptions').select('endpoint,p256dh,auth');
  const payload = JSON.stringify({
    title: 'طلب جديد من المتجر / New store order',
    body: `${String(d.customerName || '').slice(0, 60)} - ${d.orderNumber || ''}`,
    url: '/',
  });
  let sent = 0;
  await Promise.all((subs || []).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload); sent++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); }
  }));
  return new Response(JSON.stringify({ sent }));
});
