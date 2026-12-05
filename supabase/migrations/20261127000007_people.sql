-- People management and development plans (goals with due dates, e.g. a 30/60/90-day onboarding plan).
-- Goal wording is written by supervisors; nothing is pre-filled.

create type goal_status as enum ('open', 'done', 'dropped');

create table development_goals (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id),
  title_ar text not null,
  title_en text,
  due_date date,
  status goal_status not null default 'open',
  created_by uuid not null references employees (id),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index on development_goals (employee_id, due_date);

alter table development_goals enable row level security;
revoke all on development_goals from anon, authenticated;
grant select on development_goals to authenticated;
create policy read_goals on development_goals for select to authenticated using (can_see_employee(employee_id));

-- Supervisors and admins set goals for people they can see, never for themselves.
create function add_goal(p_employee uuid, p_title_ar text, p_title_en text, p_due date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_employee_id(); v_id uuid;
begin
  if public.current_app_role() is null or public.current_app_role() = 'trainee'
    or not public.can_see_employee(p_employee) or p_employee = v_me then
    raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  insert into public.development_goals (employee_id, title_ar, title_en, due_date, created_by)
  values (p_employee, trim(p_title_ar), nullif(trim(p_title_en), ''), p_due, v_me) returning id into v_id;
  perform public.notify(p_employee, 'goal', 'هدف تطوير جديد: ' || trim(p_title_ar), 'New development goal: ' || coalesce(nullif(trim(p_title_en), ''), trim(p_title_ar)), '/');
  return v_id;
end $$;

-- The owner or a manager who can see them updates the status.
create function set_goal_status(p_goal uuid, p_status public.goal_status) returns void
language plpgsql security definer set search_path = '' as $$
declare v_emp uuid;
begin
  select employee_id into v_emp from public.development_goals where id = p_goal;
  if v_emp is null or not public.can_see_employee(v_emp)
    or (p_status = 'dropped' and v_emp = public.current_employee_id()) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  update public.development_goals set status = p_status, done_at = case when p_status = 'done' then now() end where id = p_goal;
end $$;

-- Admin: activate or deactivate an employee. Never an admin, never yourself.
create function set_employee_active(p_employee uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.employees set is_active = p_active where id = p_employee and role <> 'admin' and id <> public.current_employee_id();
  if not found then raise exception 'not allowed'; end if;
end $$;

-- Admin: switch between trainee and supervisor. Admin roles are only set in the database.
create function set_employee_role(p_employee uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_role not in ('trainee', 'supervisor') then raise exception 'invalid role'; end if;
  update public.employees set role = p_role, scope_region_id = case when p_role = 'supervisor' then scope_region_id end
  where id = p_employee and role <> 'admin';
  if not found then raise exception 'not allowed'; end if;
end $$;

-- Admin: enrol an employee in a stage, using the current course length.
create function enroll_employee(p_employee uuid, p_stage text, p_start date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if p_start is null then raise exception 'start date required'; end if;
  insert into public.enrollments (employee_id, stage_code, start_date, course_days)
  select p_employee, p_stage, p_start, s.course_days from public.academy_settings s
  returning id into v_id;
  return v_id;
end $$;

do $$
declare f text;
begin
  foreach f in array array['add_goal(uuid,text,text,date)', 'set_goal_status(uuid,public.goal_status)',
    'set_employee_active(uuid,boolean)', 'set_employee_role(uuid,public.app_role)', 'enroll_employee(uuid,text,date)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
