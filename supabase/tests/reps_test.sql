-- Tests for 0003_reps.sql. The final RAISE undoes everything.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); cid uuid; code text; v numeric; s text; r text := ''; ok int := 0; bad int := 0;
begin
  insert into auth.users (id, email, raw_user_meta_data) values (a, 'reps-a@vybe.test', '{"full_name":"Asha"}'), (b, 'reps-b@vybe.test', '{"full_name":"Bala"}');
  update profiles set username = 'reps_asha', city = 'Testville', country = 'ZZ' where id = a;
  update profiles set username = 'reps_bala', city = 'Testville', country = 'ZZ' where id = b;
  select invite_code into code from profiles where id = a;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform accept_invite(code);
  cid := create_challenge(array[a], 'push-ups', 'gym', 'reps', 0, 7);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform respond_challenge(cid, true);
  perform add_challenge_entry(cid, 42, 'video', '42 push-ups in 00:50');
  select progress into v from challenge_members where challenge_id = cid and user_id = a;
  select source into s from challenge_entries where challenge_id = cid;
  if v = 42 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL progress ' || v; end if;
  if s = 'video' then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL source ' || s; end if;
  begin
    perform create_challenge(array[b], 'x', 'gym', 'bananas', 0, 7);
    bad := bad + 1; r := r || ' FAIL accepts any metric';
  exception when check_violation then ok := ok + 1; end;
  raise exception 'RESULT: % passed, % failed%', ok, bad, r;
end $$;
