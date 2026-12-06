begin;

-- Application data store for the staff website. Firestore document IDs and
-- camelCase payloads are preserved so the UI can migrate collection by
-- collection without rewriting business records during the cutover.
create table if not exists public.oms_records (
  collection_name text not null check (collection_name ~ '^[a-z][a-z0-9_]{0,62}$'),
  document_id text not null check (length(document_id) between 1 and 512),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (collection_name, document_id)
);

create index if not exists oms_records_collection_updated_idx
  on public.oms_records (collection_name, updated_at desc);
create unique index if not exists oms_records_request_order_number_uidx
  on public.oms_records ((data->>'orderNumber'))
  where collection_name = 'requests' and data ? 'orderNumber';

alter table public.oms_records enable row level security;
revoke all on public.oms_records from public, anon, authenticated;
grant select, insert, update, delete on public.oms_records to authenticated;

create or replace function public.is_active_oms_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_identities staff
    where staff.user_id = auth.uid() and staff.active
  );
$$;

create or replace function public.is_oms_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_identities staff
    where staff.user_id = auth.uid() and staff.active and staff.staff_role = 'Admin'
  );
$$;

revoke all on function public.is_active_oms_staff() from public, anon;
revoke all on function public.is_oms_admin() from public, anon;
grant execute on function public.is_active_oms_staff() to authenticated;
grant execute on function public.is_oms_admin() to authenticated;

drop policy if exists oms_records_staff_select on public.oms_records;
create policy oms_records_staff_select on public.oms_records
  for select to authenticated
  using (public.is_active_oms_staff());

drop policy if exists oms_records_staff_insert on public.oms_records;
create policy oms_records_staff_insert on public.oms_records
  for insert to authenticated
  with check (public.is_active_oms_staff());

drop policy if exists oms_records_staff_update on public.oms_records;
create policy oms_records_staff_update on public.oms_records
  for update to authenticated
  using (public.is_active_oms_staff())
  with check (public.is_active_oms_staff());

-- Only an active Admin may remove application records. This also protects
-- invoices and audit records from accidental removal by a Seller account.
drop policy if exists oms_records_admin_delete on public.oms_records;
create policy oms_records_admin_delete on public.oms_records
  for delete to authenticated
  using (public.is_oms_admin());

create or replace function public.touch_oms_record_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists oms_records_touch_updated_at on public.oms_records;
create trigger oms_records_touch_updated_at
  before update on public.oms_records
  for each row execute function public.touch_oms_record_updated_at();

-- The storefront may read only a deliberately small public field set. It never
-- receives purchase cost, supplier details, staff IDs, or other record data.
create or replace function public.public_storefront_catalog()
returns table(document_id text, data jsonb)
language sql stable security definer set search_path = '' as $$
  select record.document_id,
    jsonb_strip_nulls(jsonb_build_object(
      'id', record.document_id,
      'name', record.data->'name',
      'nameAr', record.data->'nameAr',
      'arabicName', record.data->'arabicName',
      'nameEn', record.data->'nameEn',
      'description', record.data->'description',
      'descriptionAr', record.data->'descriptionAr',
      'category', record.data->'category',
      'categoryAr', record.data->'categoryAr',
      'sku', record.data->'sku',
      'barcode', record.data->'barcode',
      'salePrice', record.data->'salePrice',
      'price', record.data->'price',
      'stock', record.data->'stock',
      'imageUrl', record.data->'imageUrl',
      'images', record.data->'images',
      'galleryImages', record.data->'galleryImages',
      'brand', record.data->'brand',
      'model', record.data->'model',
      'warrantyMonths', record.data->'warrantyMonths',
      'status', record.data->'status',
      'isFeatured', record.data->'isFeatured',
      'featured', record.data->'featured',
      'isPublished', record.data->'isPublished',
      'showInStorefront', record.data->'showInStorefront',
      'storefrontDescription', record.data->'storefrontDescription',
      'storefrontCategory', record.data->'storefrontCategory',
      'options', record.data->'options',
      'variants', record.data->'variants'
    ))
  from public.oms_records record
  where record.collection_name = 'products'
    and record.data->>'status' = 'Active'
    and coalesce(record.data->>'isPublished', 'true') = 'true'
    and coalesce(record.data->>'showInStorefront', 'true') = 'true';
$$;

create or replace function public.public_storefront_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'storeEnabled', record.data->'storeEnabled',
    'maintenanceMode', record.data->'maintenanceMode',
    'maintenanceMessageAr', record.data->'maintenanceMessageAr',
    'maintenanceMessageEn', record.data->'maintenanceMessageEn',
    'storeNameAr', record.data->'storeNameAr',
    'storeNameEn', record.data->'storeNameEn',
    'logoUrl', record.data->'logoUrl',
    'phone', record.data->'phone',
    'whatsapp', record.data->'whatsapp',
    'email', record.data->'email',
    'addressAr', record.data->'addressAr',
    'addressEn', record.data->'addressEn',
    'hoursWeekdayAr', record.data->'hoursWeekdayAr',
    'hoursWeekdayEn', record.data->'hoursWeekdayEn',
    'hoursFridayAr', record.data->'hoursFridayAr',
    'hoursFridayEn', record.data->'hoursFridayEn',
    'defaultLanguage', record.data->'defaultLanguage',
    'currency', record.data->'currency',
    'socialLinks', record.data->'socialLinks',
    'seo', record.data->'seo',
    'design', record.data->'design',
    'announcement', record.data->'announcement'
  ))
  from public.oms_records record
  where record.collection_name = 'store_config' and record.document_id = 'main'
  limit 1;
$$;

create or replace function public.submit_storefront_request(request_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  new_id text := gen_random_uuid()::text;
  order_no text := trim(coalesce(request_data->>'orderNumber', ''));
  safe_data jsonb;
  canonical_items jsonb;
  canonical_subtotal numeric;
  item_count integer;
  matched_count integer;
  delivery_fee numeric;
begin
  if jsonb_typeof(request_data) <> 'object'
    or request_data->>'requestType' <> 'store_order'
    or request_data->>'source' <> 'website'
    or order_no !~ '^WEB-[A-Z0-9-]{8,64}$'
    or length(trim(coalesce(request_data->>'customerName', ''))) < 2
    or length(trim(coalesce(request_data->>'customerPhone', ''))) < 5
    or jsonb_typeof(request_data->'items') <> 'array'
    or jsonb_array_length(request_data->'items') < 1
    or jsonb_array_length(request_data->'items') > 40 then
    raise exception 'Invalid storefront order';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'productId', product.document_id,
           'quantity', item.quantity,
           'name', product.data->>'name',
           'sku', product.data->>'sku',
           'estimatedPrice', coalesce(product.data->>'salePrice', product.data->>'price')::numeric
         ) order by item.position), '[]'::jsonb),
         coalesce(sum(coalesce(product.data->>'salePrice', product.data->>'price')::numeric * item.quantity), 0),
         count(*)::integer,
         count(product.document_id)::integer
    into canonical_items, canonical_subtotal, item_count, matched_count
    from jsonb_array_elements(request_data->'items') with ordinality as input(value, position)
    cross join lateral (
      select trim(coalesce(input.value->>'productId', '')) as product_id,
             case when input.value->>'quantity' ~ '^[0-9]+$'
               then (input.value->>'quantity')::integer else 0 end as quantity
    ) item
    left join public.oms_records product
      on product.collection_name = 'products'
     and product.document_id = item.product_id
     and product.data->>'status' = 'Active'
     and coalesce(product.data->>'isPublished', 'true') = 'true'
     and coalesce(product.data->>'showInStorefront', 'true') = 'true';

  if item_count <> jsonb_array_length(request_data->'items')
    or matched_count <> item_count
    or exists (
      select 1 from jsonb_array_elements(request_data->'items') item(value)
      where coalesce(item.value->>'quantity', '') !~ '^[1-9][0-9]{0,3}$'
    ) then
    raise exception 'One or more storefront products are unavailable';
  end if;

  delivery_fee := greatest(0, coalesce(nullif(request_data->>'deliveryFee', '')::numeric, 0));

  safe_data := request_data || jsonb_build_object(
    'id', new_id,
    'status', 'Pending',
    'source', 'website',
    'requestType', 'store_order',
    'items', canonical_items,
    'subtotal', canonical_subtotal,
    'deliveryFee', delivery_fee,
    'total', canonical_subtotal + delivery_fee,
    'date', coalesce(request_data->>'date', now()::text),
    'createdAt', now()::text,
    'updatedAt', now()::text
  );

  insert into public.oms_records (collection_name, document_id, data)
  values ('requests', new_id, safe_data);
  return jsonb_build_object('id', new_id);
end;
$$;

create or replace function public.public_invoice_share(share_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select record.data->'snapshot'
  from public.oms_records record
  where record.collection_name = 'invoice_shares'
    and record.document_id = share_token
    and share_token ~ '^[a-f0-9]{48}$'
  limit 1;
$$;

revoke all on function public.public_storefront_catalog() from public, authenticated;
revoke all on function public.public_storefront_config() from public, authenticated;
revoke all on function public.submit_storefront_request(jsonb) from public, authenticated;
revoke all on function public.public_invoice_share(text) from public, authenticated;
grant execute on function public.public_storefront_catalog() to anon, authenticated;
grant execute on function public.public_storefront_config() to anon, authenticated;
grant execute on function public.submit_storefront_request(jsonb) to anon, authenticated;
grant execute on function public.public_invoice_share(text) to anon, authenticated;

commit;
