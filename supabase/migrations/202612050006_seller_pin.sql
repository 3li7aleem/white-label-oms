begin;

create schema if not exists oms_private;
revoke all on schema oms_private from public, anon, authenticated;

-- Digests are keyed by the login server. The database never receives the PIN.
create table oms_private.seller_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  digest text not null unique check (digest ~ '^[0-9a-f]{64}$')
);

create function public.assign_seller_pin_digest(staff_id text, pin_digest text)
returns void language plpgsql security definer set search_path = '' as $$
declare seller_id uuid;
begin
  if not public.is_oms_admin() then raise exception 'Administrator required'; end if;
  select user_id into strict seller_id from public.staff_identities
    where legacy_staff_id = staff_id and active and staff_role = 'Seller';
  insert into oms_private.seller_pins as p (user_id, digest)
    values (seller_id, pin_digest)
    on conflict (user_id) do update set digest = excluded.digest;
end;
$$;
revoke all on function public.assign_seller_pin_digest(text,text) from public, anon;
grant execute on function public.assign_seller_pin_digest(text,text) to authenticated;

create function public.resolve_seller_pin_digest(pin_digest text)
returns table(user_id uuid, email text) language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text from oms_private.seller_pins p
    join public.staff_identities s on s.user_id = p.user_id
    join auth.users u on u.id = p.user_id
    where p.digest = pin_digest and s.active and s.staff_role = 'Seller'
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now());
$$;
revoke all on function public.resolve_seller_pin_digest(text) from public, anon, authenticated;
grant execute on function public.resolve_seller_pin_digest(text) to service_role;
create table oms_private.pin_windows (
  bucket text primary key, started timestamptz not null, attempts integer not null
);
create function public.allow_pin_attempt(bucket_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from oms_private.pin_windows where started < now() - interval '1 day';
  insert into oms_private.pin_windows as w values(bucket_id, now(), 1)
  on conflict(bucket) do update set
    attempts = case when w.started <= now()-interval '15 minutes' then 1 else least(w.attempts+1,101) end,
    started = case when w.started <= now()-interval '15 minutes' then now() else w.started end
  returning attempts into n;
  return n <= case when bucket_id='global' then 100 else 8 end;
end;
$$;
revoke all on function public.allow_pin_attempt(text) from public, anon, authenticated;
grant execute on function public.allow_pin_attempt(text) to service_role;
commit;
