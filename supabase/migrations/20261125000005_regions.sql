-- Regions and regional supervisors. A supervisor with scope_region_id set sees every branch in that region.
create table regions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text,
  is_demo boolean not null default false
);
alter table branches add column region_id uuid references regions (id);
alter table employees add column scope_region_id uuid references regions (id);
create index on branches (region_id);

alter table regions enable row level security;
revoke all on regions from anon, authenticated;
grant select on regions to authenticated;
create policy read_regions on regions for select to authenticated using (current_employee_id() is not null);

create or replace function can_see_employee(p_employee uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees me
    join public.employees e on e.id = p_employee
    left join public.branches eb on eb.id = e.branch_id
    where me.auth_user_id = auth.uid() and me.is_active
      and (me.role = 'admin' or me.id = e.id
        or (me.role = 'supervisor' and (me.branch_id = e.branch_id
          or (me.scope_region_id is not null and eb.region_id = me.scope_region_id))))
  )
$$;

-- All-or-nothing. Rows: {code, name_ar, name_en, region_code, region_name_ar, region_name_en}.
create function import_branches(p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare r jsonb; v_region uuid; n int := 0;
begin
  perform public.require_admin();
  for r in select value from jsonb_array_elements(p_rows) loop
    if coalesce(trim(r->>'code'), '') = '' or coalesce(trim(r->>'name_ar'), '') = '' then raise exception 'invalid branch'; end if;
    v_region := null;
    if coalesce(trim(r->>'region_code'), '') <> '' then
      insert into public.regions as g (code, name_ar, name_en)
      values (trim(r->>'region_code'), coalesce(nullif(trim(r->>'region_name_ar'), ''), trim(r->>'region_code')), nullif(trim(r->>'region_name_en'), ''))
      on conflict (code) do update set
        name_ar = coalesce(nullif(trim(r->>'region_name_ar'), ''), g.name_ar),
        name_en = coalesce(nullif(trim(r->>'region_name_en'), ''), g.name_en)
      returning id into v_region;
    end if;
    insert into public.branches as b (code, name_ar, name_en, region_id)
    values (trim(r->>'code'), trim(r->>'name_ar'), nullif(trim(r->>'name_en'), ''), v_region)
    on conflict (code) do update set
      name_ar = excluded.name_ar, name_en = coalesce(excluded.name_en, b.name_en), region_id = coalesce(excluded.region_id, b.region_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Gives a supervisor visibility over a region, or clears it with a null region. Supervisors only.
create function set_region_scope(p_employee_no text, p_region_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_region uuid;
begin
  perform public.require_admin();
  if coalesce(p_region_code, '') <> '' then
    select id into v_region from public.regions where code = p_region_code;
    if v_region is null then raise exception 'unknown region'; end if;
  end if;
  update public.employees set scope_region_id = v_region where employee_no = p_employee_no and role = 'supervisor';
  if not found then raise exception 'supervisor not found'; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['can_see_employee(uuid)','import_branches(jsonb)','set_region_scope(text,text)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
