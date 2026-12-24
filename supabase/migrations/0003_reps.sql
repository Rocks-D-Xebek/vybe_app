-- Challenges can count reps (gym battles recorded in the app). Safe to run more than once.
alter table public.challenges drop constraint if exists challenges_metric_check;
alter table public.challenges add constraint challenges_metric_check check (metric in ('minutes', 'sessions', 'kcal', 'km', 'reps'));
