-- First-run administrator creation.
-- A fresh install has no staff account, so nobody can sign in. These two functions let the
-- installer create the first Administrator from the setup screen, choosing their own email and
-- password. No default credentials exist. Once any active Administrator exists, creating another
-- one this way is refused permanently (more staff are added from inside the app by an Admin).
begin;

create or replace function public.oms_setup_required()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.staff_identities where active and staff_role = 'Admin'
  );
$$;
revoke all on function public.oms_setup_required() from public;
grant execute on function public.oms_setup_required() to anon, authenticated;

create or replace function public.create_first_admin(p_email text, p_password text, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid := gen_random_uuid();
  clean_email text := lower(btrim(coalesce(p_email, '')));
  clean_name text := btrim(coalesce(p_name, ''));
begin
  perform pg_advisory_xact_lock(727001);
  if exists (select 1 from public.staff_identities where active and staff_role = 'Admin') then
    raise exception 'Setup already completed';
  end if;
  if clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'A valid email is required';
  end if;
  if length(coalesce(p_password, '')) < 8 or length(p_password) > 72 then
    raise exception 'Password must be 8 to 72 characters';
  end if;
  if exists (select 1 from auth.users where lower(email) = clean_email) then
    raise exception 'This email is already registered';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated', clean_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', clean_name), now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
  values (
    gen_random_uuid(), new_id, new_id::text,
    jsonb_build_object('sub', new_id::text, 'email', clean_email, 'email_verified', true),
    'email', now(), now(), now()
  );

  insert into public.staff_identities (user_id, legacy_staff_id, staff_role, active)
  values (new_id, new_id::text, 'Admin', true);

  return new_id;
end;
$$;
revoke all on function public.create_first_admin(text, text, text) from public;
grant execute on function public.create_first_admin(text, text, text) to anon, authenticated;

commit;
