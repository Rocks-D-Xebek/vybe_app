-- Tests for 0007_avatars.sql. The final RAISE undoes everything. Run on a test database (it adds rows to storage.objects).
do $$
declare u uuid[] := array(select gen_random_uuid() from generate_series(1, 5));
  pic text; v text; n int; r text := ''; ok int := 0; bad int := 0;
begin
  for i in 1..5 loop
    insert into auth.users (id, email, raw_user_meta_data) values (u[i], 'av-' || i || '@vybe.test', '{"full_name":"A"}');
    update profiles set username = 'av_user' || i where id = u[i];
  end loop;
  pic := 'ai:' || u[1] || '/abcd1234.jpg';
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u[1])::text, true);

  insert into storage.objects (bucket_id, name) values ('avatars', u[1] || '/abcd1234.jpg'); ok := ok + 1;
  begin insert into storage.objects (bucket_id, name) values ('avatars', u[2] || '/abcd1234.jpg'); bad := bad + 1; r := r || ' FAIL other folder';
  exception when insufficient_privilege then ok := ok + 1; end;
  foreach v in array array['preset:3', 'mrvyb', pic, null] loop
    begin update profiles set avatar = v where id = u[1]; ok := ok + 1;
    exception when raise_exception then bad := bad + 1; r := r || ' FAIL allowed ' || coalesce(v, 'null'); end;
  end loop;
  foreach v in array array['https://evil.test/x.jpg', 'ai:' || u[2] || '/abcd1234.jpg', pic || '?x', 'ai:' || u[1] || '/../abcd1234.jpg', 'preset:999'] loop
    begin update profiles set avatar = v where id = u[1]; bad := bad + 1; r := r || ' FAIL refused ' || v;
    exception when raise_exception then ok := ok + 1; end;
  end loop;
  begin perform picture_reports(pic); bad := bad + 1; r := r || ' FAIL counts are private'; exception when insufficient_privilege then ok := ok + 1; end;
  update profiles set avatar = pic where id = u[1];

  perform set_config('request.jwt.claims', json_build_object('sub', u[2])::text, true);
  select count(*) into n from storage.objects; if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL lists others'; end if;
  delete from storage.objects where bucket_id = 'avatars'; get diagnostics n = row_count; if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL deletes others'; end if;
  for i in 1..3 loop perform report_user(u[1], 'picture'); end loop;   -- one person three times counts once
  perform set_config('request.jwt.claims', json_build_object('sub', u[3])::text, true); perform report_user(u[1], 'picture');
  perform set_config('request.jwt.claims', json_build_object('sub', u[4])::text, true); perform report_user(u[1], 'spam');
  select avatar into v from profiles where id = u[1]; if v = pic then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL two reporters'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u[5])::text, true); perform report_user(u[1], 'picture');
  select avatar into v from profiles where id = u[1]; if v is null then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL three reporters remove it'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u[1])::text, true);
  begin update profiles set avatar = pic where id = u[1]; bad := bad + 1; r := r || ' FAIL put back'; exception when raise_exception then ok := ok + 1; end;
  delete from storage.objects where bucket_id = 'avatars'; get diagnostics n = row_count; if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL delete own'; end if;

  perform set_config('role', 'none', true);
  raise exception 'RESULT: % passed, % failed%', ok, bad, r;
end $$;
