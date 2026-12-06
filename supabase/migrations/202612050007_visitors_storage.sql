begin;

-- Storefront visitor counter (replaces the Firebase store_visitors / store_visitor_stats collections).
create table if not exists public.store_visitors (
  day date not null,
  visitor_id text not null check (visitor_id ~ '^[a-f0-9]{16,64}$'),
  visited_at timestamptz not null default now(),
  primary key (day, visitor_id)
);
alter table public.store_visitors enable row level security;
revoke all on public.store_visitors from public, anon, authenticated;

-- Counts one visit per visitor per day. Returns true only when it was a new visit.
create or replace function public.record_store_visit(p_visitor_id text, p_day date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare inserted int;
begin
  if p_day < (current_date - 2) or p_day > (current_date + 2) then
    return false;
  end if;
  insert into public.store_visitors(day, visitor_id) values (p_day, p_visitor_id)
    on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted = 1;
end;
$$;

create or replace function public.store_visitor_stats(p_day date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.store_visitors),
    'today', (select count(*) from public.store_visitors where day = p_day)
  );
$$;

revoke all on function public.record_store_visit(text, date) from public, anon, authenticated;
revoke all on function public.store_visitor_stats(date) from public, anon, authenticated;
grant execute on function public.record_store_visit(text, date) to anon, authenticated;
grant execute on function public.store_visitor_stats(date) to authenticated;

-- Public image buckets: anyone can read, only active staff can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('store-banners', 'store-banners', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('product-images', 'product-images', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists oms_images_staff_insert on storage.objects;
create policy oms_images_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('store-banners','product-images') and public.is_active_oms_staff());
drop policy if exists oms_images_staff_update on storage.objects;
create policy oms_images_staff_update on storage.objects for update to authenticated
  using (bucket_id in ('store-banners','product-images') and public.is_active_oms_staff())
  with check (bucket_id in ('store-banners','product-images') and public.is_active_oms_staff());
drop policy if exists oms_images_admin_delete on storage.objects;
create policy oms_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id in ('store-banners','product-images') and public.is_oms_admin());

commit;
