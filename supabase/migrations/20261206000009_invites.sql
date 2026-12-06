-- Sign-in is by invitation only: an email may get a set-password link only if
-- an administrator has added it to an active employee record.
create function is_invited(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.employees where email = lower(trim(p_email)) and is_active)
$$;
revoke all on function public.is_invited(text) from public;
grant execute on function public.is_invited(text) to anon, authenticated;
