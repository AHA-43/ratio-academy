-- Lesson files (PDF, video, images) uploaded to a private Storage bucket. Signed-in employees read; admins upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-files', 'lesson-files', false, 52428800,
  array['application/pdf', 'video/mp4', 'video/webm', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy lesson_files_read on storage.objects for select to authenticated
  using (bucket_id = 'lesson-files' and public.current_employee_id() is not null);
create policy lesson_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'lesson-files' and public.current_app_role() = 'admin');
create policy lesson_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-files' and public.current_app_role() = 'admin');

alter table lessons add column file_path text check (file_path is null or (file_path ~ '^lessons/[0-9a-f-]+/[^/]+$' and file_path !~ '\.\.'));

-- Replaces add_lesson: a non-article lesson needs either a link or an uploaded file.
drop function add_lesson(uuid, public.lesson_kind, text, text, text, text, text, int);
create function add_lesson(p_course uuid, p_kind public.lesson_kind, p_title_ar text, p_title_en text,
  p_body_ar text, p_body_en text, p_url text, p_minutes int, p_file_path text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.courses where id = p_course) then raise exception 'unknown course'; end if;
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  if p_kind = 'article' and coalesce(trim(p_body_ar), '') = '' then raise exception 'article needs text'; end if;
  if p_kind <> 'article' and coalesce(trim(p_url), '') = '' and coalesce(p_file_path, '') = '' then raise exception 'url required'; end if;
  insert into public.lessons (course_id, sort, kind, title_ar, title_en, body_ar, body_en, url, minutes, file_path)
  select p_course, coalesce(max(sort), 0) + 1, p_kind, trim(p_title_ar), nullif(trim(p_title_en), ''),
    nullif(trim(p_body_ar), ''), nullif(trim(p_body_en), ''), nullif(trim(p_url), ''), p_minutes, nullif(p_file_path, '')
  from public.lessons where course_id = p_course
  returning id into v_id;
  return v_id;
end $$;
revoke all on function add_lesson(uuid, public.lesson_kind, text, text, text, text, text, int, text) from public, anon;
grant execute on function add_lesson(uuid, public.lesson_kind, text, text, text, text, text, int, text) to authenticated;
