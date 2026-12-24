-- VYBE friends feed: photos that only accepted friends can see, likes, reports.
-- Run once in Supabase → SQL Editor, after 0003_reps.sql. Safe to run again.

create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  photo      text not null unique,          -- file in the private "feed" bucket: <user id>/<name>.jpg
  caption    text check (char_length(caption) <= 200),
  hidden     boolean not null default false, -- true = taken down (3 reports, or set by you in Table Editor)
  created_at timestamptz not null default now()
);
create index if not exists posts_user_idx on public.posts (user_id, created_at desc);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (post_id, user_id)
);

-- Read these in Supabase → Table Editor → post_reports. The app can only add to it.
create table if not exists public.post_reports (
  id         bigint generated always as identity primary key,
  post_id    uuid references public.posts(id) on delete set null,
  reporter   uuid references public.profiles(id) on delete set null,
  author     uuid references public.profiles(id) on delete set null,
  photo      text not null,
  reason     text not null check (reason in ('nudity', 'harassment', 'dangerous', 'spam', 'other')),
  status     text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter)
);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_reports enable row level security;
revoke all on public.posts, public.post_likes, public.post_reports from anon, authenticated;
grant select, delete on public.posts to authenticated;
grant select, insert, delete on public.post_likes to authenticated;

create or replace function public.reported_by_me(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from post_reports where post_id = p_post and reporter = auth.uid())
$$;

-- Your own photos, and your friends' photos. Blocking ends the friendship, so it hides the photos too.
drop policy if exists "see own and friends posts" on public.posts;
create policy "see own and friends posts" on public.posts for select to authenticated
  using (user_id = auth.uid() or (not hidden and are_friends(auth.uid(), user_id) and not reported_by_me(id)));
drop policy if exists "delete own posts" on public.posts;
create policy "delete own posts" on public.posts for delete to authenticated using (user_id = auth.uid());

-- Likes follow the photo: if you can see it, you can see and give likes (the inner select obeys the rule above)
drop policy if exists "see likes" on public.post_likes;
create policy "see likes" on public.post_likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "give likes" on public.post_likes;
create policy "give likes" on public.post_likes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "take back likes" on public.post_likes;
create policy "take back likes" on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- ============================================================ PHOTO FILES (private bucket, JPEG up to 1 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feed', 'feed', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists "feed: add own photos" on storage.objects;
create policy "feed: add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'feed' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "feed: see photos" on storage.objects;
create policy "feed: see photos" on storage.objects for select to authenticated
  using (bucket_id = 'feed' and ((storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.posts p where p.photo = objects.name)));
drop policy if exists "feed: delete own photos" on storage.objects;
create policy "feed: delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'feed' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================ FUNCTIONS
create or replace function public.create_post(p_photo text, p_caption text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); new_id uuid;
begin
  if me is null then raise exception 'Please sign in'; end if;
  if not exists (select 1 from profiles where id = me and username is not null) then raise exception 'Pick a username first'; end if;
  if p_photo not like me::text || '/%' or not exists (select 1 from storage.objects where bucket_id = 'feed' and name = p_photo) then
    raise exception 'Photo not found';
  end if;
  if (select count(*) from posts where user_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You can post 10 photos a day. Try again tomorrow.';
  end if;
  insert into posts (user_id, photo, caption) values (me, p_photo, nullif(trim(left(p_caption, 200)), '')) returning id into new_id;
  return new_id;
end $$;

-- Newest first, 20 at a time. Runs as the person asking, so the rules above decide what comes back.
create or replace function public.feed(p_before timestamptz default null)
returns table (id uuid, user_id uuid, username text, display_name text, avatar text, photo text, caption text,
               hidden boolean, created_at timestamptz, likes bigint, liked boolean)
language sql stable security invoker set search_path = public as $$
  select p.id, p.user_id, u.username, u.display_name, u.avatar, p.photo, p.caption, p.hidden, p.created_at,
         (select count(*) from post_likes l where l.post_id = p.id),
         exists (select 1 from post_likes l where l.post_id = p.id and l.user_id = auth.uid())
  from posts p join profiles u on u.id = p.user_id
  where p_before is null or p.created_at < p_before
  order by p.created_at desc limit 20
$$;

-- Three different people reporting a photo takes it down until you look at it
create or replace function public.report_post(p_post uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p posts;
begin
  select * into p from posts where id = p_post;
  if me is null or p.id is null or p.user_id = me or not are_friends(me, p.user_id) then raise exception 'Photo not found'; end if;
  insert into post_reports (post_id, reporter, author, photo, reason) values (p.id, me, p.user_id, p.photo, p_reason)
  on conflict (post_id, reporter) do nothing;
  if (select count(*) from post_reports where post_id = p.id) >= 3 then update posts set hidden = true where id = p.id; end if;
end $$;

revoke execute on function public.create_post(text, text), public.feed(timestamptz), public.report_post(uuid, text), public.reported_by_me(uuid) from public, anon;
grant execute on function public.create_post(text, text), public.feed(timestamptz), public.report_post(uuid, text), public.reported_by_me(uuid) to authenticated;
