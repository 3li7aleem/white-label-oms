begin;

create or replace function public.link_oms_staff_identity(
  p_user_id uuid,
  p_legacy_staff_id text,
  p_staff_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_oms_admin() then
    raise exception 'Only an active administrator may assign staff roles';
  end if;
  if p_staff_role not in ('Admin', 'Seller') then
    raise exception 'Invalid staff role';
  end if;
  if p_user_id is null or length(btrim(coalesce(p_legacy_staff_id, ''))) = 0 then
    raise exception 'Staff account and legacy ID are required';
  end if;

  insert into public.staff_identities (user_id, legacy_staff_id, staff_role, active)
  values (p_user_id, btrim(p_legacy_staff_id), p_staff_role, true)
  on conflict (user_id) do update
    set legacy_staff_id = excluded.legacy_staff_id,
        staff_role = excluded.staff_role,
        active = true;
end;
$$;

create or replace function public.set_oms_staff_role(
  p_legacy_staff_id text,
  p_staff_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_oms_admin() then
    raise exception 'Only an active administrator may assign staff roles';
  end if;
  if p_staff_role not in ('Admin', 'Seller') then
    raise exception 'Invalid staff role';
  end if;
  update public.staff_identities
     set staff_role = p_staff_role
   where legacy_staff_id = p_legacy_staff_id and active;
  if not found then
    raise exception 'Active staff account not found';
  end if;
end;
$$;

create or replace function public.deactivate_oms_staff_identity(p_legacy_staff_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_oms_admin() then
    raise exception 'Only an active administrator may deactivate staff';
  end if;
  update public.staff_identities
     set active = false
   where legacy_staff_id = p_legacy_staff_id and user_id <> auth.uid();
  if not found then
    raise exception 'Staff account not found or cannot deactivate the current account';
  end if;
end;
$$;

revoke all on function public.link_oms_staff_identity(uuid, text, text) from public, anon;
revoke all on function public.set_oms_staff_role(text, text) from public, anon;
revoke all on function public.deactivate_oms_staff_identity(text) from public, anon;
grant execute on function public.link_oms_staff_identity(uuid, text, text) to authenticated;
grant execute on function public.set_oms_staff_role(text, text) to authenticated;
grant execute on function public.deactivate_oms_staff_identity(text) to authenticated;

commit;
