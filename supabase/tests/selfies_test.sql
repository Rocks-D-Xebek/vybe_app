-- Tests for 0005_selfies.sql. The final RAISE undoes everything.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r text := ''; ok int := 0; bad int := 0;
begin
  insert into auth.users (id, email, raw_user_meta_data) values (a, 'selfie-a@vybe.test', '{"full_name":"Asha"}'), (b, 'selfie-b@vybe.test', '{"full_name":"Bala"}');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  if selfie_ready() then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL not ready at start'; end if;
  perform claim_selfie();
  if selfie_ready() then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL failed picture used the month'; end if;
  perform claim_selfie(); perform finish_selfie();
  if not selfie_ready() then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL ready after a picture'; end if;
  begin perform claim_selfie(); bad := bad + 1; r := r || ' FAIL second picture allowed';
  exception when raise_exception then ok := ok + 1; end;
  update selfies set month = (month - interval '1 month')::date where user_id = a;
  if selfie_ready() then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL next month still locked'; end if;
  perform claim_selfie(); ok := ok + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform claim_selfie(); perform claim_selfie(); perform claim_selfie();
  begin perform claim_selfie(); bad := bad + 1; r := r || ' FAIL 4 tries allowed';
  exception when raise_exception then ok := ok + 1; end;
  if not has_table_privilege('authenticated', 'selfies', 'select,insert,update,delete') then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL table open'; end if;
  if not has_function_privilege('anon', 'claim_selfie()', 'execute') then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL signed-out can claim'; end if;
  perform set_config('request.jwt.claims', '{}', true);
  begin perform claim_selfie(); bad := bad + 1; r := r || ' FAIL no user allowed';
  exception when raise_exception then ok := ok + 1; end;
  raise exception 'RESULT: % passed, % failed%', ok, bad, r;
end $$;
