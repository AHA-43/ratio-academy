-- Row level security. All writes go through the functions in the next migration.
create function current_employee_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.employees where auth_user_id = auth.uid() and is_active
$$;
create function current_app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.employees where auth_user_id = auth.uid() and is_active
$$;
create function can_see_employee(p_employee uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.employees me, public.employees e
    where me.auth_user_id = auth.uid() and me.is_active and e.id = p_employee
      and (me.role = 'admin' or me.id = e.id or (me.role = 'supervisor' and me.branch_id = e.branch_id))
  )
$$;
create function can_see_enrollment(p_enrollment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments n where n.id = p_enrollment and public.can_see_employee(n.employee_id))
$$;

do $$
declare t text;
begin
  foreach t in array array['branches','employees','stages','domains','academy_settings','enrollments','theory_tests',
    'questions','question_keys','theory_attempts','checklists','checklist_items','field_assessments','field_results','approvals']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy read_branches on branches for select to authenticated using (current_employee_id() is not null);
create policy read_stages on stages for select to authenticated using (current_employee_id() is not null);
create policy read_domains on domains for select to authenticated using (current_employee_id() is not null);
create policy read_settings on academy_settings for select to authenticated using (current_employee_id() is not null);
create policy read_employees on employees for select to authenticated using (can_see_employee(id));
create policy read_enrollments on enrollments for select to authenticated using (can_see_employee(employee_id));
create policy read_attempts on theory_attempts for select to authenticated using (can_see_enrollment(enrollment_id));
create policy read_assessments on field_assessments for select to authenticated using (can_see_enrollment(enrollment_id));
create policy read_results on field_results for select to authenticated using (
  exists (select 1 from field_assessments a where a.id = assessment_id));
create policy read_tests on theory_tests for select to authenticated using (
  current_app_role() = 'admin' or (is_published and current_employee_id() is not null));
create policy read_questions on questions for select to authenticated using (
  exists (select 1 from theory_tests t where t.id = test_id));
create policy read_keys on question_keys for select to authenticated using (current_app_role() = 'admin');
create policy read_checklists on checklists for select to authenticated using (
  current_app_role() = 'admin' or (is_published and current_employee_id() is not null));
create policy read_items on checklist_items for select to authenticated using (
  exists (select 1 from checklists c where c.id = checklist_id));
create policy read_approvals on approvals for select to authenticated using (current_app_role() = 'admin');
