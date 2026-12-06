import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Cache-Control': 'no-store',
};
const reply = (status: number, data: object) => Response.json(data, { status, headers });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply(405, {});
  try {
    const { action, pin, staffId, password } = await req.json();
    if (action !== 'set_password' && (typeof pin !== 'string' || !/^(\d{6}|\d{8})$/.test(pin))) return reply(400, {});
    const url = Deno.env.get('SUPABASE_URL')!;
    const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const options = { auth: { persistSession: false, autoRefreshToken: false } };
    const admin = createClient(url, secret, options);
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      ...options, global: { headers: { Authorization: req.headers.get('authorization') || '' } }
    });
    if (action === 'set_password') {
      // Admin only: change the sign-in password of another (or their own) cloud staff account.
      if (typeof password !== 'string' || password.length < 8 || password.length > 72 || typeof staffId !== 'string') return reply(400, {});
      const { data: isAdmin } = await caller.rpc('is_oms_admin');
      if (isAdmin !== true) return reply(403, {});
      const { data: target } = await admin.from('staff_identities').select('user_id').eq('legacy_staff_id', staffId).eq('active', true).maybeSingle();
      if (!target) return reply(404, {});
      const { error } = await admin.auth.admin.updateUserById(target.user_id, { password });
      return reply(error ? 400 : 200, {});
    }
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('oms/seller-pin/v1/' + pin));
    const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
    if (action === 'assign') {
      // Admin PINs must be 8 digits, every other staff PIN 6 digits.
      const { data: target } = await admin.from('staff_identities').select('staff_role').eq('legacy_staff_id', staffId).eq('active', true).maybeSingle();
      if (!target || (target.staff_role === 'Admin') !== (pin.length === 8)) return reply(400, {});
      const { error } = await caller.rpc('assign_seller_pin_digest', { staff_id: staffId, pin_digest: digest });
      return reply(error ? 403 : 200, {});
    }
    if (action !== 'login') return reply(400, {});
    const ip = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'unknown';
    for (const bucket of ['ip/' + ip, 'global']) {
      const { data, error } = await admin.rpc('allow_pin_attempt', { bucket_id: bucket });
      if (error || data !== true) return reply(error ? 503 : 429, {});
    }
    const { data: staff, error } = await admin.rpc('resolve_seller_pin_digest', { pin_digest: digest }).maybeSingle();
    if (error || !staff) return reply(401, {});
    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: staff.email });
    if (link.error || link.data.user.id !== staff.user_id) return reply(401, {});
    const result = await caller.auth.verifyOtp({ type: 'magiclink', token_hash: link.data.properties.hashed_token });
    if (result.error || result.data.user?.id !== staff.user_id || !result.data.session) return reply(401, {});
    return reply(200, result.data.session);
  } catch { return reply(503, {}); }
});
