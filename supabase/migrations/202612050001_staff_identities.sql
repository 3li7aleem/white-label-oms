begin;

create table public.staff_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  legacy_staff_id text not null unique check (length(btrim(legacy_staff_id)) > 0),
  staff_role text not null check (staff_role in ('Admin', 'Seller')),
  active boolean not null default true
);

alter table public.staff_identities enable row level security;
revoke all on public.staff_identities from public, anon, authenticated;

create function public.current_staff_identity()
returns table (legacy_staff_id text, staff_role text)
language sql stable security definer set search_path = ''
as $$
  select identity.legacy_staff_id, identity.staff_role
  from public.staff_identities as identity
  where identity.user_id = auth.uid() and identity.active;
$$;

revoke all on function public.current_staff_identity() from public, anon, authenticated;
grant execute on function public.current_staff_identity() to authenticated;

commit;
