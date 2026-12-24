-- Emails from the "Tell me when it's ready" form on govybe.fit. Safe to run more than once.
create table if not exists public.waitlist (
  email text primary key,
  tester boolean not null default false,   -- "I have an Android phone and want to test early"
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;   -- no policies: only you can read it, in the Supabase dashboard
revoke all on public.waitlist from anon, authenticated;

-- Says nothing about whether the email was already there, so nobody can check who signed up
create or replace function public.join_waitlist(p_email text, p_tester boolean) returns void
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if e is null or length(e) > 254 or e !~ '^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$' then raise exception 'Check your email address.'; end if;
  if (select count(*) from waitlist where created_at > now() - interval '1 day') >= 3000 then raise exception 'Too many sign-ups today. Try again tomorrow.'; end if;
  insert into waitlist (email, tester) values (e, coalesce(p_tester, false))
  on conflict (email) do update set tester = waitlist.tester or excluded.tester;
end $$;
revoke execute on function public.join_waitlist(text, boolean) from public;
grant execute on function public.join_waitlist(text, boolean) to anon, authenticated;
