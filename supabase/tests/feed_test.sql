-- Tests for 0004_feed.sql. The final RAISE undoes everything. Run on a test database (it adds rows to storage.objects).
do $$
declare u uuid[] := array(select gen_random_uuid() from generate_series(1, 5)); -- 1 author, 2-4 friends, 5 stranger
  code text; pid uuid; n int; r text := ''; ok int := 0; bad int := 0; path text;
begin
  for i in 1..5 loop
    insert into auth.users (id, email, raw_user_meta_data) values (u[i], 'feed-' || i || '@vybe.test', '{"full_name":"F"}');
    update profiles set username = 'feed_user' || i where id = u[i];
  end loop;
  select invite_code into code from profiles where id = u[1];
  for i in 2..4 loop perform set_config('request.jwt.claims', json_build_object('sub', u[i])::text, true); perform accept_invite(code); end loop;
  path := u[1] || '/a.jpg';

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u[1])::text, true);
  begin perform create_post(path, 'x'); bad := bad + 1; r := r || ' FAIL post without file'; exception when raise_exception then ok := ok + 1; end;
  insert into storage.objects (bucket_id, name) values ('feed', path);
  begin insert into storage.objects (bucket_id, name) values ('feed', u[2] || '/b.jpg'); bad := bad + 1; r := r || ' FAIL other folder';
  exception when insufficient_privilege then ok := ok + 1; end;
  pid := create_post(path, 'Leg day');
  begin insert into posts (user_id, photo) values (u[1], u[1] || '/z.jpg'); bad := bad + 1; r := r || ' FAIL direct insert';
  exception when insufficient_privilege then ok := ok + 1; end;

  perform set_config('request.jwt.claims', json_build_object('sub', u[2])::text, true);
  select count(*) into n from feed(); if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL friend sees'; end if;
  select count(*) into n from storage.objects where name = path; if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL friend file'; end if;
  insert into post_likes values (pid, u[2]);
  select likes into n from feed() where liked; if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL like'; end if;
  begin insert into post_likes values (pid, u[3]); bad := bad + 1; r := r || ' FAIL like as someone else'; exception when insufficient_privilege then ok := ok + 1; end;
  delete from posts where id = pid; get diagnostics n = row_count; if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL friend deletes'; end if;
  begin perform create_post(path, 'mine now'); bad := bad + 1; r := r || ' FAIL steal photo'; exception when raise_exception then ok := ok + 1; end;

  perform set_config('request.jwt.claims', json_build_object('sub', u[5])::text, true);
  select (select count(*) from feed()) + (select count(*) from storage.objects) + (select count(*) from post_likes) into n;
  if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL stranger sees ' || n; end if;
  begin perform report_post(pid, 'spam'); bad := bad + 1; r := r || ' FAIL stranger reports'; exception when raise_exception then ok := ok + 1; end;

  perform set_config('request.jwt.claims', json_build_object('sub', u[2])::text, true); perform report_post(pid, 'nudity'); perform report_post(pid, 'spam');
  select count(*) into n from feed(); if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL reporter still sees'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u[4])::text, true);
  select count(*) into n from feed(); if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL one report hides for all'; end if;
  perform report_post(pid, 'other');
  perform set_config('request.jwt.claims', json_build_object('sub', u[3])::text, true);
  select count(*) into n from feed(); if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL two reports'; end if;
  perform report_post(pid, 'other');
  perform set_config('request.jwt.claims', json_build_object('sub', u[1])::text, true);
  select count(*) into n from feed() where hidden; if n = 1 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL three reports take down'; end if;

  -- a blocked friend loses access
  insert into storage.objects (bucket_id, name) values ('feed', u[1] || '/c.jpg'); perform create_post(u[1] || '/c.jpg', null);
  perform block_user(u[4]);
  perform set_config('request.jwt.claims', json_build_object('sub', u[4])::text, true);
  select (select count(*) from feed()) + (select count(*) from storage.objects) into n; if n = 0 then ok := ok + 1; else bad := bad + 1; r := r || ' FAIL blocked sees'; end if;

  -- 10 photos a day
  perform set_config('request.jwt.claims', json_build_object('sub', u[1])::text, true);
  insert into storage.objects (bucket_id, name) select 'feed', u[1] || '/n' || g || '.jpg' from generate_series(1, 9) g;
  begin for g in 1..9 loop perform create_post(u[1] || '/n' || g || '.jpg', null); end loop; bad := bad + 1; r := r || ' FAIL daily limit';
  exception when raise_exception then ok := ok + 1; end;

  -- signed-out people get nothing
  perform set_config('role', 'anon', true);
  begin perform count(*) from feed(); bad := bad + 1; r := r || ' FAIL signed out'; exception when insufficient_privilege then ok := ok + 1; end;
  perform set_config('role', 'none', true);
  raise exception 'RESULT: % passed, % failed%', ok, bad, r;
end $$;
