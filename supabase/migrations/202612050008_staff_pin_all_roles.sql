begin;

-- PIN login for every active staff role (Admin PINs are 8 digits, enforced by the edge function).
create or replace function public.assign_seller_pin_digest(staff_id text, pin_digest text)
returns void language plpgsql security definer set search_path = '' as $$
declare target_id uuid;
begin
  if not public.is_oms_admin() then raise exception 'Administrator required'; end if;
  select user_id into strict target_id from public.staff_identities
    where legacy_staff_id = staff_id and active;
  insert into oms_private.seller_pins as p (user_id, digest)
    values (target_id, pin_digest)
    on conflict (user_id) do update set digest = excluded.digest;
end;
$$;

create or replace function public.resolve_seller_pin_digest(pin_digest text)
returns table(user_id uuid, email text) language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text from oms_private.seller_pins p
    join public.staff_identities s on s.user_id = p.user_id
    join auth.users u on u.id = p.user_id
    where p.digest = pin_digest and s.active
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now());
$$;

commit;
