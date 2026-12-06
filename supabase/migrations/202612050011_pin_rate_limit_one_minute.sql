begin;
-- PIN attempts: 8 per IP and 40 for the whole shop per rolling 1-minute window.
create or replace function public.allow_pin_attempt(bucket_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from oms_private.pin_windows where started < now() - interval '1 day';
  insert into oms_private.pin_windows as w values(bucket_id, now(), 1)
  on conflict(bucket) do update set
    attempts = case when w.started <= now()-interval '1 minute' then 1 else least(w.attempts+1,101) end,
    started = case when w.started <= now()-interval '1 minute' then now() else w.started end
  returning attempts into n;
  return n <= case when bucket_id='global' then 40 else 8 end;
end;
$$;
revoke all on function public.allow_pin_attempt(text) from public, anon, authenticated;
grant execute on function public.allow_pin_attempt(text) to service_role;
commit;
