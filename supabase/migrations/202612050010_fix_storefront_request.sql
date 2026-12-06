-- Fix: item.position does not exist; the ordinality column belongs to the input alias.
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
         ) order by input.position), '[]'::jsonb),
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
  -- Anonymous visitors cannot write notifications, so the staff alert is created here.
  insert into public.oms_records (collection_name, document_id, data)
  values ('notifications', gen_random_uuid()::text, jsonb_build_object(
    'messageKey', 'header.notifications.new_website_request',
    'screen', 'requests',
    'messageParams', jsonb_build_object('customerName', safe_data->>'customerName'),
    'relatedId', new_id,
    'read', false,
    'date', now()::text,
    'createdAt', now()::text,
    'updatedAt', now()::text));
  return jsonb_build_object('id', new_id);
end;
$$;
revoke all on function public.submit_storefront_request(jsonb) from public, authenticated;
grant execute on function public.submit_storefront_request(jsonb) to anon, authenticated;
