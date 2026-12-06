-- Calls the push function when a storefront order is stored. Only the new row id is sent.
create extension if not exists pg_net with schema extensions;
create or replace function public.notify_new_store_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.collection_name = 'requests' and new.data->>'source' = 'website' and new.data->>'requestType' = 'store_order' then
    perform net.http_post(
      url := 'https://YOUR-PROJECT.supabase.co/functions/v1/rapid-worker',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('id', new.document_id));
  end if;
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.notify_new_store_order() from public, anon, authenticated;
drop trigger if exists oms_records_push_new_order on public.oms_records;
create trigger oms_records_push_new_order after insert on public.oms_records
  for each row execute function public.notify_new_store_order();
