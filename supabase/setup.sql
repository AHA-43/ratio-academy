-- Ratio Coffee Academy: كل الـmigrations بالترتيب، للصق مرة واحدة في Supabase SQL Editor. لا تشغّل seed.sql.

-- ===== 20261125000001_schema.sql =====
-- Ratio Coffee Academy: core schema
create type app_role as enum ('trainee', 'supervisor', 'admin');
create type approval_status as enum ('draft', 'pending_quality', 'approved');
create type check_result as enum ('meets', 'does_not_meet');

create table branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text,
  is_demo boolean not null default false
);

create table employees (
  id uuid primary key default gen_random_uuid(),
  employee_no text not null unique,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name_ar text not null,
  full_name_en text,
  email text check (email = lower(email)),
  role app_role not null default 'trainee',
  branch_id uuid not null references branches (id),
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index employees_email_key on employees (email) where email is not null;
create index on employees (branch_id);

create table stages (
  code text primary key check (code in ('foundational', 'intermediate', 'advanced')),
  sort int not null unique,
  name_ar text not null,
  name_en text not null
);

-- Domain names are not approved yet, so they stay null.
create table domains (
  code text primary key check (code ~ '^[A-H]$'),
  name_ar text,
  name_en text,
  approval approval_status not null default 'draft'
);

-- Single row. The pass criteria are an unapproved draft and editable.
create table academy_settings (
  id int primary key default 1 check (id = 1),
  course_days int not null check (course_days between 1 and 365),
  theory_pass numeric(5,2) not null check (theory_pass between 0 and 100),
  field_pass numeric(5,2) not null check (field_pass between 0 and 100),
  critical_pass numeric(5,2) not null check (critical_pass between 0 and 100),
  criteria_status approval_status not null default 'draft',
  updated_at timestamptz not null default now(),
  updated_by uuid references employees (id)
);

create table enrollments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id),
  stage_code text not null references stages (code),
  start_date date not null,
  course_days int not null check (course_days > 0), -- snapshot of the setting
  unique (employee_id, stage_code)
);

create table theory_tests (
  id uuid primary key default gen_random_uuid(),
  stage_code text not null references stages (code),
  title_ar text not null,
  title_en text,
  is_published boolean not null default false,
  approval approval_status not null default 'draft',
  is_demo boolean not null default false
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references theory_tests (id) on delete restrict,
  domain_code text references domains (code),
  sort int not null,
  prompt_ar text not null,
  prompt_en text,
  options jsonb not null check (jsonb_typeof(options) = 'array'), -- [{id, ar, en}]
  approval approval_status not null default 'draft',
  unique (test_id, sort)
);

-- Separate table so trainees can never read the answers.
create table question_keys (
  question_id uuid primary key references questions (id) on delete cascade,
  correct_option text not null
);

create table theory_attempts (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id),
  test_id uuid not null references theory_tests (id),
  answers jsonb not null, -- {question_id: option_id}
  score numeric(5,2) not null check (score between 0 and 100),
  submitted_at timestamptz not null default clock_timestamp()
);
create index on theory_attempts (enrollment_id, test_id, submitted_at desc);

create table checklists (
  id uuid primary key default gen_random_uuid(),
  stage_code text not null references stages (code),
  title_ar text not null,
  title_en text,
  is_published boolean not null default false,
  approval approval_status not null default 'draft',
  is_demo boolean not null default false
);

create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references checklists (id) on delete restrict,
  domain_code text references domains (code),
  sort int not null,
  prompt_ar text not null,
  prompt_en text,
  is_critical boolean not null default false,
  approval approval_status not null default 'draft', -- pending_quality is shown but never scored
  unique (checklist_id, sort)
);

create table field_assessments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id),
  checklist_id uuid not null references checklists (id),
  assessor_id uuid not null references employees (id),
  field_score numeric(5,2) not null check (field_score between 0 and 100),
  critical_score numeric(5,2) check (critical_score between 0 and 100), -- null: no critical items
  submitted_at timestamptz not null default clock_timestamp()
);
create index on field_assessments (enrollment_id, checklist_id, submitted_at desc);

create table field_results (
  assessment_id uuid not null references field_assessments (id) on delete cascade,
  item_id uuid not null references checklist_items (id),
  result check_result not null,
  note text,
  primary key (assessment_id, item_id)
);

-- Append-only log of approval decisions. Starts empty: nothing is approved.
create table approvals (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('criteria', 'domain', 'theory_test', 'question', 'checklist', 'checklist_item')),
  entity_id text not null,
  decision approval_status not null,
  decided_by uuid not null references employees (id),
  note text,
  decided_at timestamptz not null default now()
);

insert into stages (code, sort, name_ar, name_en) values
  ('foundational', 1, 'التأسيسية', 'Foundational'),
  ('intermediate', 2, 'المتوسطة', 'Intermediate'),
  ('advanced', 3, 'المتقدمة', 'Advanced');
insert into domains (code) select chr(c) from generate_series(65, 72) c;
insert into academy_settings (course_days, theory_pass, field_pass, critical_pass) values (21, 80, 90, 100);

-- ===== 20261125000002_security.sql =====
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

-- ===== 20261125000003_functions.sql =====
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

-- ===== 20261125000004_content.sql =====
-- Content authoring and the approval log. Nothing is approved by default, and nothing here invents content.

-- Who may record "approved" is a decision made in the database, never through the app:
--   update employees set can_approve = true where employee_no = '<رقم>';  -- admins only
alter table employees add column can_approve boolean not null default false;

create function require_approver() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from public.employees
  where auth_user_id = auth.uid() and is_active and role = 'admin' and can_approve;
  if v is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return v;
end $$;

-- Naming a domain returns it to draft; its name must be approved again.
create function save_domain(p_code text, p_name_ar text, p_name_en text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.domains set name_ar = nullif(trim(p_name_ar), ''), name_en = nullif(trim(p_name_en), ''), approval = 'draft'
  where code = p_code;
  if not found then raise exception 'unknown domain'; end if;
end $$;

-- Creates an unpublished draft theory test or checklist.
create function create_content(p_kind text, p_stage text, p_title_ar text, p_title_en text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  if p_kind = 'theory_test' then
    insert into public.theory_tests (stage_code, title_ar, title_en) values (p_stage, trim(p_title_ar), nullif(trim(p_title_en), ''))
    returning id into v_id;
  elsif p_kind = 'checklist' then
    insert into public.checklists (stage_code, title_ar, title_en) values (p_stage, trim(p_title_ar), nullif(trim(p_title_en), ''))
    returning id into v_id;
  else raise exception 'invalid kind'; end if;
  return v_id;
end $$;

-- p_options: [{id, ar, en}] with at least two options; p_correct is one of their ids. The key is stored apart.
create function add_question(p_test uuid, p_domain text, p_prompt_ar text, p_prompt_en text, p_options jsonb, p_correct text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ids text[];
begin
  perform public.require_admin();
  if not exists (select 1 from public.theory_tests where id = p_test) then raise exception 'unknown test'; end if;
  if coalesce(trim(p_prompt_ar), '') = '' then raise exception 'prompt required'; end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) < 2 then raise exception 'at least two options'; end if;
  select array_agg(o->>'id') into v_ids from jsonb_array_elements(p_options) o;
  if exists (select 1 from jsonb_array_elements(p_options) o where coalesce(o->>'id', '') = '' or coalesce(trim(o->>'ar'), '') = '')
    or (select count(distinct x) from unnest(v_ids) x) <> array_length(v_ids, 1) then raise exception 'invalid options'; end if;
  if not (p_correct = any (v_ids)) then raise exception 'correct option must be one of the options'; end if;
  insert into public.questions (test_id, domain_code, sort, prompt_ar, prompt_en, options)
  select p_test, nullif(p_domain, ''), coalesce(max(sort), 0) + 1, trim(p_prompt_ar), nullif(trim(p_prompt_en), ''), p_options
  from public.questions where test_id = p_test returning id into v_id;
  insert into public.question_keys (question_id, correct_option) values (v_id, p_correct);
  return v_id;
end $$;

create function add_item(p_checklist uuid, p_domain text, p_prompt_ar text, p_prompt_en text, p_critical boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.checklists where id = p_checklist) then raise exception 'unknown checklist'; end if;
  if coalesce(trim(p_prompt_ar), '') = '' then raise exception 'prompt required'; end if;
  insert into public.checklist_items (checklist_id, domain_code, sort, prompt_ar, prompt_en, is_critical)
  select p_checklist, nullif(p_domain, ''), coalesce(max(sort), 0) + 1, trim(p_prompt_ar), nullif(trim(p_prompt_en), ''),
    coalesce(p_critical, false)
  from public.checklist_items where checklist_id = p_checklist returning id into v_id;
  return v_id;
end $$;

create function set_published(p_kind text, p_id uuid, p_published boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_kind = 'theory_test' then update public.theory_tests set is_published = p_published where id = p_id;
  elsif p_kind = 'checklist' then update public.checklists set is_published = p_published where id = p_id;
  else raise exception 'invalid kind'; end if;
  if not found then raise exception 'not found'; end if;
end $$;

-- Append-only log. Admins may send something to Quality or back to draft; only an approver may record "approved".
create function record_approval(p_type text, p_id text, p_decision public.approval_status, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_by uuid;
begin
  if p_decision = 'approved' then v_by := public.require_approver(); else v_by := public.require_admin(); end if;
  if p_type = 'criteria' then
    update public.academy_settings set criteria_status = p_decision where id = 1;
  elsif p_type = 'domain' then
    if p_decision = 'approved' and exists (select 1 from public.domains where code = p_id and name_ar is null) then
      raise exception 'name the domain first'; end if;
    update public.domains set approval = p_decision where code = p_id;
  elsif p_type = 'theory_test' then update public.theory_tests set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'question' then update public.questions set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'checklist' then update public.checklists set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'checklist_item' then update public.checklist_items set approval = p_decision where id = p_id::uuid;
  else raise exception 'invalid type'; end if;
  if not found then raise exception 'not found'; end if;
  insert into public.approvals (entity_type, entity_id, decision, decided_by, note) values (p_type, p_id, p_decision, v_by, nullif(trim(p_note), ''));
end $$;

do $$
declare f text;
begin
  foreach f in array array['require_approver()','save_domain(text,text,text)','create_content(text,text,text,text)',
    'add_question(uuid,text,text,text,jsonb,text)','add_item(uuid,text,text,text,boolean)','set_published(text,uuid,boolean)',
    'record_approval(text,text,public.approval_status,text)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- ===== 20261125000005_regions.sql =====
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

-- ===== الخطوة الأولى: الفرع والمسؤول الأول (عدّل القيم ثم شغّل هذا الجزء وحده) =====
-- insert into branches (code, name_ar) values ('<رمز الفرع>', '<اسم الفرع>');
-- insert into employees (employee_no, full_name_ar, email, role, branch_id, can_approve)
-- select '<الرقم الوظيفي>', '<الاسم>', '<البريد بحروف صغيرة>', 'admin', id, false from branches where code = '<رمز الفرع>';
-- لتحديد من يسجّل الاعتماد النهائي (قراركم):
-- update employees set can_approve = true where employee_no = '<رقم>' and role = 'admin';
-- بعد الدخول: من شاشة «استيراد الموظفين» استورد الفروع الـ133 والمناطق من ملف CSV.
