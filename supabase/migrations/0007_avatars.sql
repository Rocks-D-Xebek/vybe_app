-- AI avatars that other VYBE users can see, and reports for bad profile pictures.
-- Run once in Supabase → SQL Editor, after 0002_safety.sql. Safe to run again.

-- Pictures up to 500 KB: avatars/<user id>/<name>.jpg. Public: anyone who has a picture's link can open it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 512000, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 512000, allowed_mime_types = array['image/jpeg'];

drop policy if exists "avatars: add own" on storage.objects;
create policy "avatars: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: list own" on storage.objects;
create policy "avatars: list own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- New report reason 'picture'. The report keeps which picture it was about.
alter table public.user_reports add column if not exists avatar text;
alter table public.user_reports drop constraint if exists user_reports_reason_check;
alter table public.user_reports add constraint user_reports_reason_check
  check (reason in ('name', 'picture', 'harassment', 'cheating', 'spam', 'other'));

create or replace function public.picture_reports(p_avatar text) returns bigint
language sql stable security definer set search_path = public as $$
  select count(distinct reporter) from user_reports where avatar = p_avatar and reason = 'picture'
$$;
revoke execute on function public.picture_reports(text) from public, anon, authenticated;

-- Only the app's own avatars or your own uploaded picture: no links to other websites, no reported pictures
create or replace function public.check_avatar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar is null or new.avatar is not distinct from old.avatar then return new; end if;
  if new.avatar !~ '^(mrvyb|preset:[0-9]{1,2})$' and new.avatar !~ ('^ai:' || new.id || '/[a-z0-9]{8,40}\.jpg$') then
    raise exception 'That picture cannot be used.';
  end if;
  if picture_reports(new.avatar) >= 3 then raise exception 'That picture was reported and cannot be used.'; end if;
  return new;
end $$;
revoke execute on function public.check_avatar() from public, anon, authenticated;
drop trigger if exists check_avatar on public.profiles;
create trigger check_avatar before update of avatar on public.profiles for each row execute function public.check_avatar();

-- Same as before, plus: three different people reporting a picture removes it from the profile
create or replace function public.report_user(p_user uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p profiles;
begin
  if me is null or p_user = me then raise exception 'Invalid user'; end if;
  select * into p from profiles where id = p_user;
  if p.id is null then raise exception 'User not found'; end if;
  if (select count(*) from user_reports where reporter = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today. Email support@govybe.fit if it is urgent.';
  end if;
  insert into user_reports (reporter, reported, reported_username, reported_name, reason, details, avatar)
  values (me, p_user, p.username, p.display_name, p_reason, left(p_details, 500), p.avatar);
  if p.avatar like 'ai:%' and picture_reports(p.avatar) >= 3 then update profiles set avatar = null where id = p_user; end if;
end $$;
