-- Fix: deleting a staff user that has no cloud login (for example a local-style account such as
-- sales@local) failed with "Staff account not found or cannot deactivate the current account".
-- Now: the current account can never be deactivated; an account without a cloud identity has
-- nothing to deactivate, so the caller may simply delete its profile record.
create or replace function public.deactivate_oms_staff_identity(p_legacy_staff_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user uuid;
begin
  if not public.is_oms_admin() then
    raise exception 'Only an active administrator may deactivate staff';
  end if;
  select user_id into target_user from public.staff_identities where legacy_staff_id = p_legacy_staff_id;
  if target_user is null then
    return; -- local-only account, no cloud login to deactivate
  end if;
  if target_user = auth.uid() then
    raise exception 'The current account cannot be deleted';
  end if;
  update public.staff_identities set active = false where user_id = target_user;
end;
$$;
revoke all on function public.deactivate_oms_staff_identity(text) from public, anon;
grant execute on function public.deactivate_oms_staff_identity(text) to authenticated;
