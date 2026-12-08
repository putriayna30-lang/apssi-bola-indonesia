begin;
set local role postgres;
select plan(5);

select ok(
  has_function('public', 'schedule_competition_match', array['uuid','integer','text','uuid','uuid','timestamp with time zone','text','text'])
  and has_function_privilege('authenticated', 'public.schedule_competition_match(uuid,integer,text,uuid,uuid,timestamp with time zone,text,text)', 'EXECUTE'),
  'RPC schedule_competition_match tersedia dan dapat dieksekusi authenticated'
);
select ok(
  has_function('public', 'toggle_competition_team_roster_lock', array['uuid','boolean','text'])
  and has_function_privilege('authenticated', 'public.toggle_competition_team_roster_lock(uuid,boolean,text)', 'EXECUTE'),
  'RPC toggle_competition_team_roster_lock tersedia dan dapat dieksekusi authenticated'
);
select ok(
  has_function('public', 'get_match_dsp_print_data', array['uuid','uuid'])
  and has_function_privilege('authenticated', 'public.get_match_dsp_print_data(uuid,uuid)', 'EXECUTE'),
  'RPC get_match_dsp_print_data tersedia dan dapat dieksekusi authenticated'
);
select has_column('public', 'competition_teams', 'is_roster_locked', 'Kolom is_roster_locked tersedia');
select ok(
  pg_get_functiondef('public.schedule_competition_match(uuid,integer,text,uuid,uuid,timestamp with time zone,text,text)'::regprocedure) like '%Tim tuan rumah dan tim tamu tidak boleh sama%',
  'Penjadwalan menolak tim tuan rumah yang sama dengan tim tamu'
);

select * from finish();
rollback;
