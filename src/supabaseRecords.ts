import { supabaseStaffAuth } from './supabaseStaffAuth';

const apiUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const apiKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function config() {
  const origin = new URL(apiUrl);
  if (origin.protocol !== 'https:' || origin.username || origin.password || !apiKey) {
    throw new Error('Supabase data access is not configured for this deployment.');
  }
  return { origin, apiKey };
}

async function request(path: string, init: RequestInit = {}) {
  const { origin, apiKey: anonKey } = config();
  const session = await supabaseStaffAuth.getSession();
  const headers = new Headers(init.headers);
  headers.set('apikey', anonKey);
  headers.set('Authorization', `Bearer ${session?.access_token || anonKey}`);
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(new URL(path, origin), { ...init, headers, signal: init.signal || AbortSignal.timeout(20000) });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Supabase data operation failed (${response.status})${body ? `: ${body}` : ''}`);
  }
  if (response.status === 204) return null;
  const content = await response.text();
  return content.trim() ? JSON.parse(content) : null;
}

export async function listSupabaseRecords<T>(collection: string): Promise<T[]> {
  if (collection === 'products' && !(await supabaseStaffAuth.getSession())) {
    const rows = await request('/rest/v1/rpc/public_storefront_catalog', { method: 'POST', body: '{}' });
    return Array.isArray(rows) ? rows.map((row: any) => ({ ...(row.data || {}), id: row.document_id })) : [];
  }
  if (collection !== 'products' && !(await supabaseStaffAuth.getSession())) {
    // Visitors may only read the public catalog and public store settings; everything else stays staff-only.
    if (collection !== 'store_config') return [];
    const config = await getSupabaseRecord<T>('store_config', 'main');
    return config ? [config] : [];
  }
  const params = new URLSearchParams({ select: 'document_id,data', collection_name: `eq.${collection}`, order: 'updated_at.desc' });
  const rows = await request(`/rest/v1/oms_records?${params}`);
  return Array.isArray(rows) ? rows.map((row: any) => ({ ...(row.data || {}), id: row.document_id })) : [];
}

export async function getSupabaseRecord<T>(collection: string, id: string): Promise<T | null> {
  if (collection === 'products' && !(await supabaseStaffAuth.getSession())) {
    const rows = await listSupabaseRecords<T>('products');
    return rows.find((row: any) => row.id === id) || null;
  }
  if (collection === 'store_config' && id === 'main' && !(await supabaseStaffAuth.getSession())) {
    const data = await request('/rest/v1/rpc/public_storefront_config', { method: 'POST', body: '{}' });
    return data && typeof data === 'object' ? ({ ...(data as object), id } as T) : null;
  }
  const params = new URLSearchParams({ select: 'document_id,data', collection_name: `eq.${collection}`, document_id: `eq.${id}`, limit: '1' });
  const rows = await request(`/rest/v1/oms_records?${params}`);
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? ({ ...(row.data || {}), id: row.document_id } as T) : null;
}

export async function saveSupabaseRecord<T extends Record<string, any>>(
  collection: string,
  id: string,
  payload: T,
  merge = true,
): Promise<T & { id: string }> {
  const old = merge ? await getSupabaseRecord<Record<string, any>>(collection, id) : null;
  const data = { ...(old || {}), ...payload };
  delete data.id;
  const params = new URLSearchParams({ on_conflict: 'collection_name,document_id' });
  await request(`/rest/v1/oms_records?${params}`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ collection_name: collection, document_id: id, data }),
  });
  return { ...data, id } as T & { id: string };
}

export async function createSupabaseRecord<T extends Record<string, any>>(
  collection: string,
  payload: T,
): Promise<T & { id: string }> {
  if (collection === 'requests' && payload.source === 'website' && payload.requestType === 'store_order' &&
    !(await supabaseStaffAuth.getSession())) {
    const result = await request('/rest/v1/rpc/submit_storefront_request', {
      method: 'POST', body: JSON.stringify({ request_data: payload }),
    });
    const id = typeof result?.id === 'string' ? result.id : '';
    if (!id) throw new Error('Supabase did not return the storefront request ID.');
    return { ...payload, id };
  }
  const id = String(payload.id || crypto.randomUUID());
  return saveSupabaseRecord(collection, id, payload, false);
}

export async function deleteSupabaseRecord(collection: string, id: string): Promise<void> {
  const params = new URLSearchParams({ collection_name: `eq.${collection}`, document_id: `eq.${id}` });
  await request(`/rest/v1/oms_records?${params}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

export async function getPublicInvoiceShare(token: string): Promise<Record<string, any> | null> {
  if (!/^[a-f0-9]{48}$/.test(token)) return null;
  const result = await request('/rest/v1/rpc/public_invoice_share', {
    method: 'POST', body: JSON.stringify({ share_token: token }),
  });
  return result && typeof result === 'object' ? result : null;
}

export function subscribeSupabaseCollection<T>(
  collection: string,
  setter: (rows: T[]) => void,
  intervalMs = 20000,
) {
  let active = true;
  let inFlight = false;
  let lastFingerprint = '';
  const refresh = async () => {
    if (!active || inFlight) return;
    inFlight = true;
    try {
      const rows = await listSupabaseRecords<T>(collection);
      const fingerprint = JSON.stringify(rows);
      if (active && fingerprint !== lastFingerprint) {
        lastFingerprint = fingerprint;
        setter(rows);
      }
    } catch (error) {
      console.warn(`Supabase ${collection} subscription refresh failed:`, error);
    } finally {
      inFlight = false;
    }
  };
  void refresh();
  const timer = window.setInterval(() => void refresh(), intervalMs);
  return () => {
    active = false;
    window.clearInterval(timer);
  };
}

export async function callSupabaseRpc<T = any>(name: string, args: Record<string, unknown> = {}): Promise<T | null> {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) throw new Error('Invalid Supabase function name.');
  return request(`/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
}

/** Upload a file to a Supabase Storage bucket (staff session required) and return its public URL. */
export async function uploadSupabaseObject(bucket: string, objectPath: string, blob: Blob, cacheSeconds = 31536000): Promise<string> {
  if (!/^[a-z0-9-]+$/.test(bucket)) throw new Error('Invalid storage bucket.');
  const { origin, apiKey: anonKey } = config();
  const session = await supabaseStaffAuth.getSession();
  if (!session) throw new Error('Sign in as staff before uploading files.');
  const encoded = objectPath.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(new URL(`/storage/v1/object/${bucket}/${encoded}`, origin), {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': blob.type || 'application/octet-stream',
      'Cache-Control': `max-age=${cacheSeconds}`,
      'x-upsert': 'true',
    },
    body: blob,
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error(`Supabase upload failed (${response.status}).`);
  return new URL(`/storage/v1/object/public/${bucket}/${encoded}`, origin).toString();
}
