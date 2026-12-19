-- VYBE safety: private invite codes, blocking and reporting people (Google Play needs block + report).
-- Run once in Supabase → SQL Editor, after 0001_vybe_social.sql. Safe to run again.

-- ============================================================ BLOCKS + REPORTS
create table if not exists public.user_blocks (
  blocker    uuid not null references public.profiles(id) on delete cascade,
  blocked    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked);
alter table public.user_blocks enable row level security;

-- Read these in Supabase → Table Editor → user_reports. The app can only add to it.
create table if not exists public.user_reports (
  id         bigint generated always as identity primary key,
  reporter   uuid references public.profiles(id) on delete set null,
  reported   uuid references public.profiles(id) on delete set null,
  reported_username text,
  reported_name     text,
  reason     text not null check (reason in ('name', 'harassment', 'cheating', 'spam', 'other')),
  details    text check (char_length(details) <= 500),
  status     text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
alter table public.user_reports enable row level security;
revoke all on public.user_blocks, public.user_reports from anon, authenticated;

create or replace function public.blocked_pair(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- Only answers for the person asking, so nobody can look up other people's blocks
create or replace function public.blocked_with_me(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select blocked_pair(auth.uid(), p_user)
$$;

-- Blocking ends the friendship and any running duel between the two
create or replace function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or p_user is null or p_user = me then raise exception 'Invalid user'; end if;
  insert into user_blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  delete from friendships where (requester = me and addressee = p_user) or (requester = p_user and addressee = me);
  update challenges c set status = 'cancelled'
   where c.kind = 'duel' and c.status in ('pending', 'active')
     and exists (select 1 from challenge_members m where m.challenge_id = c.id and m.user_id = me)
     and exists (select 1 from challenge_members m where m.challenge_id = c.id and m.user_id = p_user);
end $$;

create or replace function public.unblock_user(p_user uuid) returns void
language sql security definer set search_path = public as $$
  delete from user_blocks where blocker = auth.uid() and blocked = p_user
$$;

create or replace function public.my_blocks() returns table (id uuid, username text, display_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name from user_blocks b join profiles p on p.id = b.blocked
  where b.blocker = auth.uid() order by b.created_at desc
$$;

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
  insert into user_reports (reporter, reported, reported_username, reported_name, reason, details)
  values (me, p_user, p.username, p.display_name, p_reason, left(p_details, 500));
end $$;

-- Blocked people cannot become friends or challenge each other, whichever function is used
create or replace function public.stop_blocked_friendship() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if blocked_pair(new.requester, new.addressee) then raise exception 'You cannot add this person'; end if;
  return new;
end $$;
drop trigger if exists stop_blocked_friendship on public.friendships;
create trigger stop_blocked_friendship before insert or update on public.friendships
  for each row execute function public.stop_blocked_friendship();

create or replace function public.stop_blocked_challenge() returns trigger
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = new.challenge_id;
  if c.creator <> new.user_id and blocked_pair(c.creator, new.user_id) then
    if c.kind = 'duel' then raise exception 'You cannot challenge this person'; end if;
    return null;   -- group: just leave them out
  end if;
  return new;
end $$;
drop trigger if exists stop_blocked_challenge on public.challenge_members;
create trigger stop_blocked_challenge before insert on public.challenge_members
  for each row execute function public.stop_blocked_challenge();

-- Random matches skip blocked people
create or replace function public.random_match(p_activity text, p_metric text, p_target numeric, p_days integer)
returns uuid
language plpgsql security definer set search_path = public as $$
declare me profiles; opp uuid; premium boolean;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Please sign in'; end if;
  premium := is_premium_user(me.id);
  if not premium and coalesce(trim(me.city), '') = '' then raise exception 'Add your city in Profile to get matched with people near you'; end if;
  select id into opp from profiles
   where id <> me.id and open_to_match and username is not null
     and not blocked_pair(me.id, profiles.id)
     and (premium or (country = me.country and lower(trim(city)) = lower(trim(me.city))))
     and not exists (select 1 from challenge_members cm1 join challenge_members cm2 using (challenge_id)
                     join challenges c on c.id = cm1.challenge_id
                     where cm1.user_id = me.id and cm2.user_id = profiles.id and c.status in ('pending', 'active'))
   order by random() limit 1;
  if opp is null then raise exception 'No one available to match right now. Invite friends to VYBE!'; end if;
  return create_challenge(array[opp], 'Random ' || p_activity || ' battle', p_activity, p_metric, p_target, p_days, false, true);
end $$;

-- Leaderboards hide them too
create or replace function public.leaderboard(p_scope text) returns table (
  rank bigint, id uuid, username text, display_name text, avatar text, city text, country text, xp integer, is_me boolean
)
language sql stable security definer set search_path = public as $$
  with me as (select * from profiles where id = auth.uid()),
  pool as (
    select p.* from profiles p, me
    where p.username is not null and not blocked_pair(me.id, p.id) and (
      p_scope = 'global'
      or (p_scope = 'country' and p.country = me.country)
      or (p_scope = 'city' and p.country = me.country and lower(trim(p.city)) = lower(trim(me.city)))
      or (p_scope = 'friends' and (p.id = me.id or are_friends(me.id, p.id))))
  ),
  ranked as (select row_number() over (order by xp desc, created_at) as rank, * from pool)
  select r.rank, r.id, r.username, r.display_name, r.avatar, r.city, r.country, r.xp, r.id = auth.uid()
  from ranked r where r.rank <= 50 or r.id = auth.uid() order by r.rank
$$;

-- ============================================================ PRIVATE PROFILE FIELDS
-- Before this, any signed-in user could read everyone's invite code (and use it to become their friend).
create or replace function public.my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid()
$$;
revoke select on public.profiles from authenticated;
grant select (id, username, display_name, avatar, city, country, xp, is_premium) on public.profiles to authenticated;

-- People who blocked each other no longer see each other (search and friends use this)
drop policy if exists "profiles readable by signed-in users" on public.profiles;
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated
  using (not blocked_with_me(id));

-- ============================================================ WHO MAY CALL WHAT
revoke execute on all functions in schema public from public, anon;
revoke execute on function public.blocked_pair(uuid, uuid) from authenticated;
grant execute on function public.blocked_with_me(uuid), public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(),
  public.report_user(uuid, text, text), public.my_profile() to authenticated;
