-- Fix: the store config document is {published, draft, ...}. The old function read the fields from the
-- top level, so visitors always got an empty config and the storefront ignored every Settings change.
-- Visitors now receive only the PUBLISHED config (never the draft), wrapped as {published: ...}.
create or replace function public.public_storefront_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('published', jsonb_strip_nulls(jsonb_build_object(
    'storeEnabled', pub->'storeEnabled',
    'maintenanceMode', pub->'maintenanceMode',
    'maintenanceMessageAr', pub->'maintenanceMessageAr',
    'maintenanceMessageEn', pub->'maintenanceMessageEn',
    'storeNameAr', pub->'storeNameAr',
    'storeNameEn', pub->'storeNameEn',
    'logoUrl', pub->'logoUrl',
    'phone', pub->'phone',
    'whatsapp', pub->'whatsapp',
    'email', pub->'email',
    'addressAr', pub->'addressAr',
    'addressEn', pub->'addressEn',
    'hoursWeekdayAr', pub->'hoursWeekdayAr',
    'hoursWeekdayEn', pub->'hoursWeekdayEn',
    'hoursFridayAr', pub->'hoursFridayAr',
    'hoursFridayEn', pub->'hoursFridayEn',
    'defaultLanguage', pub->'defaultLanguage',
    'currency', pub->'currency',
    'socialLinks', pub->'socialLinks',
    'seo', pub->'seo',
    'design', pub->'design',
    'announcement', pub->'announcement'
  )))
  from (
    select coalesce(record.data->'published', record.data) as pub
    from public.oms_records record
    where record.collection_name = 'store_config' and record.document_id = 'main'
    limit 1
  ) src;
$$;
revoke all on function public.public_storefront_config() from public, authenticated;
grant execute on function public.public_storefront_config() to anon, authenticated;
