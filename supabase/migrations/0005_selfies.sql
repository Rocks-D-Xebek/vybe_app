-- Graffiti selfies cost money per picture: 1 per person per month (India time).
-- The AI server calls claim_selfie before drawing and finish_selfie after a picture came out.
-- A failed picture does not use up the month, but 3 tries a month is the most. Safe to run more than once.
create table if not exists public.selfies (
  user_id uuid not null references public.profiles(id) on delete cascade,
  month date not null,
  tries int not null default 0,
  done boolean not null default false,
  primary key (user_id, month)
);
alter table public.selfies enable row level security;   -- no policies: only the functions below can touch it
revoke all on public.selfies from anon, authenticated;

create or replace function public.selfie_month() returns date
language sql stable set search_path = public as $$ select date_trunc('month', now() at time zone 'Asia/Kolkata')::date $$;

create or replace function public.claim_selfie() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); s selfies;
begin
  if me is null then raise exception 'Sign in to make a graffiti selfie.'; end if;
  insert into selfies (user_id, month) values (me, selfie_month()) on conflict do nothing;
  select * into s from selfies where user_id = me and month = selfie_month() for update;
  if s.done then raise exception 'You already made your graffiti selfie this month. A new one unlocks on the 1st.'; end if;
  if s.tries >= 3 then raise exception 'That was 3 tries this month. Try again on the 1st.'; end if;
  update selfies set tries = tries + 1 where user_id = me and month = s.month;
end $$;

create or replace function public.finish_selfie() returns void
language sql security definer set search_path = public as $$
  update selfies set done = true where user_id = auth.uid() and month = selfie_month()
$$;

-- For the app: can I make one now? Asked before the camera opens.
create or replace function public.selfie_ready() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from selfies where user_id = auth.uid() and month = selfie_month() and (done or tries >= 3))
$$;

revoke execute on function public.selfie_month(), public.claim_selfie(), public.finish_selfie(), public.selfie_ready() from public, anon;
grant execute on function public.claim_selfie(), public.finish_selfie(), public.selfie_ready() to authenticated;
