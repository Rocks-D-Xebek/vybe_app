-- Tests for 0006_waitlist.sql. The final RAISE undoes everything.
do $$
declare r text := ''; ok int := 0; bad int := 0; n int; t boolean; x text;
begin
  perform join_waitlist('  Asha.Test@Vybe.Test ', false);
  select count(*) into n from waitlist where email = 'asha.test@vybe.test';
  if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL not saved'; end if;
  perform join_waitlist('asha.test@vybe.test', true); perform join_waitlist('asha.test@vybe.test', false);
  select count(*), bool_or(tester) into n, t from waitlist where email = 'asha.test@vybe.test';
  if n = 1 and t then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL second sign-up'; end if;
  foreach x in array array['', 'asha', 'asha@vybe', 'a b@vybe.test', '<b>@vybe.test', repeat('a', 250) || '@vybe.test'] loop
    begin perform join_waitlist(x, false); bad := bad + 1; r := r || ' FAIL accepted ' || left(x, 20);
    exception when raise_exception then ok := ok + 1; end;
  end loop;
  begin perform join_waitlist(null, false); bad := bad + 1; r := r || ' FAIL accepted null';
  exception when raise_exception then ok := ok + 1; end;
  if not has_table_privilege('anon', 'waitlist', 'select,insert,update,delete') and not has_table_privilege('authenticated', 'waitlist', 'select,insert,update,delete')
    then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL list is readable'; end if;
  if has_function_privilege('anon', 'join_waitlist(text, boolean)', 'execute') then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL visitors cannot join'; end if;
  insert into waitlist (email) select 'n' || g || '@vybe.test' from generate_series(1, 3000) g;
  begin perform join_waitlist('late@vybe.test', false); bad := bad + 1; r := r || ' FAIL no daily limit';
  exception when raise_exception then ok := ok + 1; end;
  raise exception 'RESULT: % passed, % failed%', ok, bad, r;
end $$;
