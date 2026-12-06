-- Web Push subscriptions for staff devices (Android app and browsers). Staff only.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid(),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
drop policy if exists push_sub_own_all on public.push_subscriptions;
create policy push_sub_own_all on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid() and public.is_active_oms_staff())
  with check (user_id = auth.uid() and public.is_active_oms_staff());
