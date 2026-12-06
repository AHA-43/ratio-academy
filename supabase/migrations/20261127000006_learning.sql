-- Learning library, live training sessions, in-app notifications and certificates.
-- No training content is created here; courses and lessons are authored by the academy and start as drafts.

create type lesson_kind as enum ('article', 'video', 'document', 'link');
create type attendance_status as enum ('invited', 'attended', 'absent', 'excused');

create table courses (
  id uuid primary key default gen_random_uuid(),
  stage_code text references stages (code), -- null: open to every employee
  title_ar text not null,
  title_en text,
  summary_ar text,
  summary_en text,
  sort int not null default 0,
  is_published boolean not null default false,
  approval approval_status not null default 'draft',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses (id) on delete cascade,
  sort int not null,
  kind lesson_kind not null,
  title_ar text not null,
  title_en text,
  body_ar text,
  body_en text,
  url text check (url is null or url ~ '^https://'),
  minutes int check (minutes between 1 and 600),
  approval approval_status not null default 'draft',
  unique (course_id, sort)
);

create table lesson_progress (
  employee_id uuid not null references employees (id),
  lesson_id uuid not null references lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (employee_id, lesson_id)
);

create table training_sessions (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text,
  course_id uuid references courses (id),
  branch_id uuid references branches (id),
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity int check (capacity > 0),
  created_by uuid not null references employees (id),
  is_demo boolean not null default false,
  check (ends_at > starts_at)
);
create index on training_sessions (starts_at);

create table session_attendees (
  session_id uuid not null references training_sessions (id) on delete cascade,
  employee_id uuid not null references employees (id),
  status attendance_status not null default 'invited',
  marked_by uuid references employees (id),
  marked_at timestamptz,
  primary key (session_id, employee_id)
);
create index on session_attendees (employee_id);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id),
  kind text not null,
  title_ar text not null,
  title_en text,
  link text,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz
);
create index on notifications (employee_id, created_at desc);

-- One certificate per enrollment. The code is printed on the certificate and checked on the public verify page.
create table certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  enrollment_id uuid not null unique references enrollments (id),
  issued_by uuid not null references employees (id),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text
);

alter table approvals drop constraint approvals_entity_type_check;
alter table approvals add constraint approvals_entity_type_check check (entity_type in
  ('criteria', 'domain', 'theory_test', 'question', 'checklist', 'checklist_item', 'course', 'lesson'));

-- Row level security: read-only for signed-in users, scoped by role. Writes go through the functions below.
do $$
declare t text;
begin
  foreach t in array array['courses','lessons','lesson_progress','training_sessions','session_attendees','notifications','certificates']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy read_courses on courses for select to authenticated using (
  current_app_role() = 'admin' or (is_published and current_employee_id() is not null));
create policy read_lessons on lessons for select to authenticated using (
  exists (select 1 from courses c where c.id = course_id));
create policy read_progress on lesson_progress for select to authenticated using (can_see_employee(employee_id));
create policy read_attendees on session_attendees for select to authenticated using (
  current_app_role() = 'admin' or can_see_employee(employee_id));
create policy read_sessions on training_sessions for select to authenticated using (
  current_app_role() = 'admin' or created_by = current_employee_id()
  or exists (select 1 from session_attendees a where a.session_id = id));
create policy read_notifications on notifications for select to authenticated using (employee_id = current_employee_id());
create policy read_certificates on certificates for select to authenticated using (can_see_enrollment(enrollment_id));

-- Internal helper: not granted to clients.
create function notify(p_employee uuid, p_kind text, p_title_ar text, p_title_en text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (employee_id, kind, title_ar, title_en, link) values (p_employee, p_kind, p_title_ar, p_title_en, p_link)
$$;
revoke all on function notify(uuid, text, text, text, text) from public, anon, authenticated;

create function create_course(p_stage text, p_title_ar text, p_title_en text, p_summary_ar text, p_summary_en text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  insert into public.courses (stage_code, title_ar, title_en, summary_ar, summary_en, sort)
  select nullif(p_stage, ''), trim(p_title_ar), nullif(trim(p_title_en), ''), nullif(trim(p_summary_ar), ''), nullif(trim(p_summary_en), ''),
    coalesce(max(sort), 0) + 1 from public.courses
  returning id into v_id;
  return v_id;
end $$;

create function add_lesson(p_course uuid, p_kind public.lesson_kind, p_title_ar text, p_title_en text,
  p_body_ar text, p_body_en text, p_url text, p_minutes int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.courses where id = p_course) then raise exception 'unknown course'; end if;
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  if p_kind = 'article' and coalesce(trim(p_body_ar), '') = '' then raise exception 'article needs text'; end if;
  if p_kind <> 'article' and coalesce(trim(p_url), '') = '' then raise exception 'url required'; end if;
  insert into public.lessons (course_id, sort, kind, title_ar, title_en, body_ar, body_en, url, minutes)
  select p_course, coalesce(max(sort), 0) + 1, p_kind, trim(p_title_ar), nullif(trim(p_title_en), ''),
    nullif(trim(p_body_ar), ''), nullif(trim(p_body_en), ''), nullif(trim(p_url), ''), p_minutes
  from public.lessons where course_id = p_course
  returning id into v_id;
  return v_id;
end $$;

-- Replaces the version from the content migration: courses can now be published too.
create or replace function set_published(p_kind text, p_id uuid, p_published boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_kind = 'theory_test' then update public.theory_tests set is_published = p_published where id = p_id;
  elsif p_kind = 'checklist' then update public.checklists set is_published = p_published where id = p_id;
  elsif p_kind = 'course' then update public.courses set is_published = p_published where id = p_id;
  else raise exception 'invalid kind'; end if;
  if not found then raise exception 'not found'; end if;
end $$;

create or replace function record_approval(p_type text, p_id text, p_decision public.approval_status, p_note text) returns void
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
  elsif p_type = 'course' then update public.courses set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'lesson' then update public.lessons set approval = p_decision where id = p_id::uuid;
  else raise exception 'invalid type'; end if;
  if not found then raise exception 'not found'; end if;
  insert into public.approvals (entity_type, entity_id, decision, decided_by, note) values (p_type, p_id, p_decision, v_by, nullif(trim(p_note), ''));
end $$;

-- The signed-in employee marks a lesson they can see as done. Lessons pending Quality approval cannot be completed.
create function complete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_employee_id();
begin
  if v_me is null or not exists (
    select 1 from public.lessons l join public.courses c on c.id = l.course_id
    where l.id = p_lesson and c.is_published and l.approval <> 'pending_quality'
  ) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.lesson_progress (employee_id, lesson_id) values (v_me, p_lesson) on conflict do nothing;
end $$;

-- Admins and supervisors schedule sessions; a supervisor only for their own branch.
create function create_session(p_title_ar text, p_title_en text, p_course uuid, p_branch uuid, p_location text,
  p_starts timestamptz, p_ends timestamptz, p_capacity int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_employee_id(); v_role public.app_role := public.current_app_role(); v_id uuid;
begin
  if v_role is null or v_role = 'trainee' then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_role = 'supervisor' and p_branch is distinct from (select branch_id from public.employees where id = v_me) then
    raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  insert into public.training_sessions (title_ar, title_en, course_id, branch_id, location, starts_at, ends_at, capacity, created_by)
  values (trim(p_title_ar), nullif(trim(p_title_en), ''), p_course, p_branch, nullif(trim(p_location), ''), p_starts, p_ends, p_capacity, v_me)
  returning id into v_id;
  return v_id;
end $$;

create function can_manage_session(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_app_role() = 'admin'
    or exists (select 1 from public.training_sessions s where s.id = p_session and s.created_by = public.current_employee_id())
$$;

-- Invites employees the caller can see; respects capacity; notifies each new invitee.
create function invite_to_session(p_session uuid, p_employees uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare e uuid; n int := 0; v_title text; v_title_en text; v_cap int;
begin
  if not coalesce(public.can_manage_session(p_session), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  select title_ar, title_en, capacity into v_title, v_title_en, v_cap from public.training_sessions where id = p_session;
  foreach e in array p_employees loop
    if not public.can_see_employee(e) then raise exception 'forbidden' using errcode = '42501'; end if;
    insert into public.session_attendees (session_id, employee_id) values (p_session, e) on conflict do nothing;
    if found then
      n := n + 1;
      perform public.notify(e, 'session', 'دعوة لجلسة تدريب: ' || v_title, 'Training session invite: ' || coalesce(v_title_en, v_title), '/sessions');
    end if;
  end loop;
  if v_cap is not null and (select count(*) from public.session_attendees where session_id = p_session) > v_cap then
    raise exception 'over capacity';
  end if;
  return n;
end $$;

create function mark_attendance(p_session uuid, p_employee uuid, p_status public.attendance_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.can_manage_session(p_session), false) or p_employee = public.current_employee_id() then
    raise exception 'forbidden' using errcode = '42501'; end if;
  update public.session_attendees set status = p_status, marked_by = public.current_employee_id(), marked_at = now()
  where session_id = p_session and employee_id = p_employee;
  if not found then raise exception 'not invited'; end if;
end $$;

create function mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where employee_id = public.current_employee_id() and read_at is null
$$;

-- Latest result per published test or checklist; the lowest one counts. Mirrors scoresFor in src/lib/readiness.ts.
create function enrollment_scores(p_enrollment uuid, out theory numeric, out field numeric, out critical numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_stage text; v_missing boolean;
begin
  select stage_code into v_stage from public.enrollments where id = p_enrollment;
  select bool_or(a.score is null), min(a.score) into v_missing, theory
  from public.theory_tests t
  left join lateral (select score from public.theory_attempts x where x.enrollment_id = p_enrollment and x.test_id = t.id
    order by submitted_at desc limit 1) a on true
  where t.stage_code = v_stage and t.is_published;
  if v_missing is not false then theory := null; end if;
  select bool_or(a.field_score is null), min(a.field_score), min(a.critical_score) into v_missing, field, critical
  from public.checklists c
  left join lateral (select field_score, critical_score from public.field_assessments x where x.enrollment_id = p_enrollment and x.checklist_id = c.id
    order by submitted_at desc limit 1) a on true
  where c.stage_code = v_stage and c.is_published;
  if v_missing is not false then field := null; critical := null; end if;
end $$;
revoke all on function enrollment_scores(uuid) from public, anon, authenticated;

-- Only a designated approver, only once the pass criteria are approved, and only for a Fully Ready enrollment.
create function issue_certificate(p_enrollment uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_by uuid := public.require_approver(); s record; c record; v_code text; v_emp uuid;
begin
  select * into c from public.academy_settings where id = 1;
  if c.criteria_status <> 'approved' then raise exception 'criteria not approved'; end if;
  select * into s from public.enrollment_scores(p_enrollment);
  if s.theory is null or s.field is null or s.critical is null
    or s.theory < c.theory_pass or s.field < c.field_pass or s.critical < c.critical_pass then
    raise exception 'not fully ready'; end if;
  insert into public.certificates (enrollment_id, issued_by) values (p_enrollment, v_by) returning code into v_code;
  select employee_id into v_emp from public.enrollments where id = p_enrollment;
  perform public.notify(v_emp, 'certificate', 'صدرت شهادتك', 'Your certificate was issued', '/');
  return v_code;
end $$;

create function revoke_certificate(p_certificate uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_approver();
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason required'; end if;
  update public.certificates set revoked_at = now(), revoke_reason = trim(p_reason) where id = p_certificate and revoked_at is null;
  if not found then raise exception 'not found'; end if;
end $$;

-- Public check of a printed code. Returns only what is printed on the certificate.
create function verify_certificate(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name_ar', e.full_name_ar, 'name_en', e.full_name_en, 'stage_ar', s.name_ar, 'stage_en', s.name_en,
    'issued_at', c.issued_at, 'revoked', c.revoked_at is not null)
  from public.certificates c join public.enrollments n on n.id = c.enrollment_id
  join public.employees e on e.id = n.employee_id join public.stages s on s.code = n.stage_code
  where c.code = upper(trim(p_code))
$$;

-- The trainee hears about every field assessment.
create function notify_assessment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify((select employee_id from public.enrollments where id = new.enrollment_id), 'assessment',
    'أُضيف تقييم ميداني جديد لك', 'A new field assessment was recorded', '/');
  return new;
end $$;
revoke all on function notify_assessment() from public, anon, authenticated;
create trigger field_assessment_notify after insert on field_assessments for each row execute function notify_assessment();

do $$
declare f text;
begin
  foreach f in array array['create_course(text,text,text,text,text)',
    'add_lesson(uuid,public.lesson_kind,text,text,text,text,text,int)', 'set_published(text,uuid,boolean)',
    'record_approval(text,text,public.approval_status,text)', 'complete_lesson(uuid)',
    'create_session(text,text,uuid,uuid,text,timestamptz,timestamptz,int)', 'can_manage_session(uuid)',
    'invite_to_session(uuid,uuid[])', 'mark_attendance(uuid,uuid,public.attendance_status)', 'mark_notifications_read()',
    'issue_certificate(uuid)', 'revoke_certificate(uuid,text)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'revoke all on function public.verify_certificate(text) from public';
  execute 'grant execute on function public.verify_certificate(text) to anon, authenticated';
end $$;
