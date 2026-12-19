-- Tests for 0002_safety.sql. Like rules_test.sql: the final RAISE undoes everything.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  r text := ''; ok int := 0; bad int := 0; cid uuid; n int; code text;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, 'safe-a@vybe.test', '{"full_name":"Asha"}'), (b, 'safe-b@vybe.test', '{"full_name":"Bala"}'), (c, 'safe-c@vybe.test', '{"full_name":"Chitra"}');
  update profiles set username = 'safe_asha', city = 'Testville', country = 'ZZ' where id = a;
  update profiles set username = 'safe_bala', city = 'Testville', country = 'ZZ' where id = b;
  update profiles set username = 'safe_chitra', city = 'Elsewhere', country = 'ZZ' where id = c;
  select invite_code into code from profiles where id = a;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform accept_invite(code);
  cid := create_challenge(array[a], 'duel', 'run', 'minutes', 0, 7);

  -- as a normal app user
  execute 'set local role authenticated';
  begin
    execute 'select invite_code from profiles limit 1';
    bad := bad + 1; r := r || E'\nFAIL invite codes readable';
  exception when insufficient_privilege then ok := ok + 1; r := r || E'\nPASS invite codes hidden'; end;
  execute 'select count(*) from profiles where username like ''safe_%''' into n;
  if n = 3 then ok := ok + 1; r := r || E'\nPASS search sees 3 people'; else bad := bad + 1; r := r || E'\nFAIL search sees ' || n; end if;
  select count(*) into n from my_profile();
  if n = 1 then ok := ok + 1; r := r || E'\nPASS own full profile'; else bad := bad + 1; r := r || E'\nFAIL my_profile ' || n; end if;
  begin
    execute 'select count(*) from user_reports' into n;
    bad := bad + 1; r := r || E'\nFAIL reports readable';
  exception when insufficient_privilege then ok := ok + 1; r := r || E'\nPASS reports private'; end;
  execute 'reset role';

  -- Asha blocks Bala
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform report_user(b, 'cheating', 'fake runs');
  perform block_user(b);
  execute 'select count(*) from profiles where username = ''safe_bala''' into n;
  if n = 0 then ok := ok + 1; r := r || E'\nPASS blocker cannot see them'; else bad := bad + 1; r := r || E'\nFAIL still visible'; end if;
  select count(*) into n from leaderboard('city');
  if n = 1 then ok := ok + 1; r := r || E'\nPASS leaderboard hides them'; else bad := bad + 1; r := r || E'\nFAIL leaderboard ' || n; end if;
  select count(*) into n from my_blocks();
  if n = 1 then ok := ok + 1; r := r || E'\nPASS block list'; else bad := bad + 1; r := r || E'\nFAIL block list ' || n; end if;
  execute 'reset role';
  select count(*) into n from user_reports where reported = b;
  if n = 1 then ok := ok + 1; r := r || E'\nPASS report saved'; else bad := bad + 1; r := r || E'\nFAIL report'; end if;
  if not are_friends(a, b) then ok := ok + 1; r := r || E'\nPASS friendship ended'; else bad := bad + 1; r := r || E'\nFAIL still friends'; end if;
  if (select status from challenges where id = cid) = 'cancelled' then ok := ok + 1; r := r || E'\nPASS duel cancelled'; else bad := bad + 1; r := r || E'\nFAIL duel still on'; end if;

  -- Bala tries every way back in
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute 'select count(*) from profiles where username = ''safe_asha''' into n;
  if n = 0 then ok := ok + 1; r := r || E'\nPASS blocked person cannot see blocker'; else bad := bad + 1; r := r || E'\nFAIL blocker visible'; end if;
  begin perform send_friend_request(a); bad := bad + 1; r := r || E'\nFAIL request allowed';
  exception when others then ok := ok + 1; r := r || E'\nPASS request stopped: ' || sqlerrm; end;
  begin perform accept_invite(code); bad := bad + 1; r := r || E'\nFAIL invite allowed';
  exception when others then ok := ok + 1; r := r || E'\nPASS invite stopped: ' || sqlerrm; end;
  begin perform random_match('run', 'minutes', 0, 3); bad := bad + 1; r := r || E'\nFAIL random matched blocked person';
  exception when others then if sqlerrm like 'No one%' then ok := ok + 1; r := r || E'\nPASS random skips them'; else bad := bad + 1; r := r || E'\nFAIL random: ' || sqlerrm; end if; end;
  execute 'reset role';

  -- even Premium cannot challenge someone who blocked them; groups leave them out
  update profiles set is_premium = true where id = b;
  begin perform create_challenge(array[a], 'x', 'run', 'minutes', 0, 7); bad := bad + 1; r := r || E'\nFAIL premium duel allowed';
  exception when others then ok := ok + 1; r := r || E'\nPASS premium duel stopped: ' || sqlerrm; end;
  cid := create_challenge(array[a, c], 'grp', 'run', 'minutes', 0, 7);
  select count(*) into n from challenge_members where challenge_id = cid;
  if n = 2 then ok := ok + 1; r := r || E'\nPASS group leaves them out'; else bad := bad + 1; r := r || E'\nFAIL group has ' || n; end if;

  -- unblock works, and deleting an account still works
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform unblock_user(b);
  if send_friend_request(b) = 'requested' then ok := ok + 1; r := r || E'\nPASS unblock'; else bad := bad + 1; r := r || E'\nFAIL unblock'; end if;
  perform block_user(b); perform delete_my_account();
  select count(*) into n from profiles where id = a;
  if n = 0 then ok := ok + 1; r := r || E'\nPASS account deletion'; else bad := bad + 1; r := r || E'\nFAIL account deletion'; end if;

  raise exception E'VYBE SAFETY TESTS: % passed, % failed (all test data rolled back)%', ok, bad, r;
end $$;
