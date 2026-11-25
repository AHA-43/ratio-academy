-- Every write is validated here; clients have no direct write access.

-- Links the signed-in account to the employee with the same confirmed email.
create function link_my_account() returns void
language sql security definer set search_path = '' as $$
  update public.employees e set auth_user_id = u.id
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null
    and e.email = lower(u.email) and e.auth_user_id is null and e.is_active
    and not exists (select 1 from public.employees x where x.auth_user_id = u.id)
$$;

create function require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_app_role() is distinct from 'admin'::public.app_role then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.current_employee_id();
end $$;

create function add_branch(p_code text, p_name_ar text, p_name_en text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_name_ar), '') = '' then raise exception 'invalid branch'; end if;
  insert into public.branches (code, name_ar, name_en) values (trim(p_code), trim(p_name_ar), nullif(trim(p_name_en), ''));
end $$;

create function update_settings(p_course_days int, p_theory numeric, p_field numeric, p_critical numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.require_admin();
begin
  update public.academy_settings set
    criteria_status = case when (theory_pass, field_pass, critical_pass) is distinct from (p_theory, p_field, p_critical)
      then 'draft'::public.approval_status else criteria_status end,
    course_days = p_course_days, theory_pass = p_theory, field_pass = p_field, critical_pass = p_critical,
    updated_at = now(), updated_by = me
  where id = 1;
end $$;

-- All-or-nothing. Never creates, changes or demotes an admin.
create function import_employees(p_rows jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare r jsonb; v_branch uuid; v_emp uuid; n int := 0;
begin
  perform public.require_admin();
  for r in select value from jsonb_array_elements(p_rows) loop
    if coalesce(r->>'role', '') not in ('trainee', 'supervisor') then raise exception 'invalid role'; end if;
    select id into v_branch from public.branches where code = r->>'branch_code';
    if v_branch is null then raise exception 'unknown branch %', r->>'branch_code'; end if;
    if exists (select 1 from public.employees where employee_no = r->>'employee_no' and role = 'admin') then
      raise exception 'cannot import over an admin';
    end if;
    insert into public.employees as e (employee_no, full_name_ar, full_name_en, email, role, branch_id)
    values (r->>'employee_no', r->>'full_name_ar', nullif(r->>'full_name_en', ''), nullif(lower(r->>'email'), ''),
      (r->>'role')::public.app_role, v_branch)
    on conflict (employee_no) do update set
      full_name_ar = excluded.full_name_ar,
      full_name_en = coalesce(excluded.full_name_en, e.full_name_en),
      email = case when e.auth_user_id is null then coalesce(excluded.email, e.email) else e.email end,
      role = excluded.role, branch_id = excluded.branch_id
    returning id into v_emp;
    if coalesce(r->>'stage', '') <> '' then
      insert into public.enrollments (employee_id, stage_code, start_date, course_days)
      select v_emp, r->>'stage', (r->>'start_date')::date, s.course_days from public.academy_settings s
      on conflict (employee_id, stage_code) do nothing;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Scores on the server. Questions pending Quality approval are not scored.
create function submit_theory_attempt(p_enrollment uuid, p_test uuid, p_answers jsonb) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_total int; v_answered int; v_correct int; v_score numeric;
begin
  if not exists (
    select 1 from public.enrollments n join public.theory_tests t on t.stage_code = n.stage_code
    where n.id = p_enrollment and n.employee_id = public.current_employee_id() and t.id = p_test and t.is_published
  ) then raise exception 'forbidden' using errcode = '42501'; end if;

  select count(*),
    count(*) filter (where exists (select 1 from jsonb_array_elements(q.options) o where o->>'id' = p_answers->>(q.id::text))),
    count(*) filter (where k.correct_option = p_answers->>(q.id::text))
  into v_total, v_answered, v_correct
  from public.questions q left join public.question_keys k on k.question_id = q.id
  where q.test_id = p_test and q.approval <> 'pending_quality';

  if v_total = 0 or v_answered <> v_total then raise exception 'incomplete answers'; end if;
  v_score := trunc(100.0 * v_correct / v_total, 2);
  insert into public.theory_attempts (enrollment_id, test_id, answers, score) values (p_enrollment, p_test, p_answers, v_score);
  return v_score;
end $$;

-- p_results: [{item_id, result, note}] covering exactly the scorable items.
create function submit_field_assessment(p_enrollment uuid, p_checklist uuid, p_results jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_employee_id(); v_id uuid; v_field numeric; v_crit numeric;
begin
  if public.current_app_role() is null or public.current_app_role() = 'trainee'
    or not public.can_see_enrollment(p_enrollment)
    or exists (select 1 from public.enrollments where id = p_enrollment and employee_id = v_me)
    or not exists (
      select 1 from public.enrollments n join public.checklists c on c.stage_code = n.stage_code
      where n.id = p_enrollment and c.id = p_checklist and c.is_published)
  then raise exception 'forbidden' using errcode = '42501'; end if;

  if jsonb_array_length(p_results) = 0 or exists (
    select 1 from (select id from public.checklist_items where checklist_id = p_checklist and approval <> 'pending_quality') i
    full join (select (value->>'item_id')::uuid as id from jsonb_array_elements(p_results)) r on r.id = i.id
    where i.id is null or r.id is null
  ) then raise exception 'incomplete results'; end if;

  select trunc(100.0 * count(*) filter (where r.value->>'result' = 'meets') / count(*), 2),
    trunc(100.0 * count(*) filter (where i.is_critical and r.value->>'result' = 'meets')
      / nullif(count(*) filter (where i.is_critical), 0), 2)
  into v_field, v_crit
  from jsonb_array_elements(p_results) r join public.checklist_items i on i.id = (r.value->>'item_id')::uuid;

  insert into public.field_assessments (enrollment_id, checklist_id, assessor_id, field_score, critical_score)
  values (p_enrollment, p_checklist, v_me, v_field, v_crit) returning id into v_id;
  insert into public.field_results (assessment_id, item_id, result, note)
  select v_id, (value->>'item_id')::uuid, (value->>'result')::public.check_result, nullif(trim(value->>'note'), '')
  from jsonb_array_elements(p_results); -- duplicates violate the primary key
  return v_id;
end $$;

do $$
declare f text;
begin
  foreach f in array array['current_employee_id()','current_app_role()','can_see_employee(uuid)','can_see_enrollment(uuid)',
    'link_my_account()','require_admin()','add_branch(text,text,text)','update_settings(int,numeric,numeric,numeric)',
    'import_employees(jsonb)','submit_theory_attempt(uuid,uuid,jsonb)','submit_field_assessment(uuid,uuid,jsonb)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
