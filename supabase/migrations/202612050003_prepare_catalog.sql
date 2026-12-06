begin;

-- Converts Firestore REST fields to application JSON inside the private import schema.
create function oms_import.decode_firestore_value(value jsonb)
returns jsonb language sql immutable strict set search_path = ''
as $$
  select case
    when value ? 'mapValue' then (
      select coalesce(jsonb_object_agg(field.key, oms_import.decode_firestore_value(field.value)), '{}'::jsonb)
      from jsonb_each(coalesce(value#>'{mapValue,fields}', '{}'::jsonb)) as field
    )
    when value ? 'arrayValue' then (
      select coalesce(jsonb_agg(oms_import.decode_firestore_value(item.value) order by item.position), '[]'::jsonb)
      from jsonb_array_elements(coalesce(value#>'{arrayValue,values}', '[]'::jsonb)) with ordinality as item(value, position)
    )
    when value ? 'integerValue' then to_jsonb((value->>'integerValue')::bigint)
    else coalesce(value->'stringValue', value->'doubleValue', value->'booleanValue',
      value->'timestampValue', value->'referenceValue', value->'bytesValue', value->'geoPointValue', value->'nullValue')
  end;
$$;

revoke all on function oms_import.decode_firestore_value(jsonb) from public, anon, authenticated;

create view oms_import.catalog_snapshot as
select collection, document_id, oms_import.decode_firestore_value(jsonb_build_object(
  'mapValue', jsonb_build_object('fields', fields)
)) as data, source_updated_at
from oms_import.firestore_documents
where collection in ('products', 'store_config', 'store_pages', 'promotions', 'coupons', 'bundles');

revoke all on oms_import.catalog_snapshot from public, anon, authenticated;

commit;
