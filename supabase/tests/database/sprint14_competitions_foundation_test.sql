begin;
select plan(7);

select has_table('public', 'competitions', 'Tabel competitions tersedia');
select has_table('public', 'competition_teams', 'Tabel competition_teams tersedia');
select has_function('public', 'create_competition', array['uuid','text','text','uuid','text','text','integer','integer','date','date','date','date','text','text','text','text'], 'Fungsi create_competition terdaftar');
select has_function('public', 'register_team_to_competition', array['uuid','uuid','text'], 'Fungsi register_team_to_competition terdaftar');
select has_function('public', 'review_competition_team', array['uuid','text','text','text'], 'Fungsi review_competition_team terdaftar');

select throws_ok(
  'select public.create_competition(gen_random_uuid(), ''Turnamen U13'', ''2026'', gen_random_uuid())',
  '42501', 'Akses ditolak: pengguna belum masuk.', 'create_competition menolak panggilan anonim'
);
select throws_ok(
  'select public.register_team_to_competition(gen_random_uuid(), gen_random_uuid())',
  '42501', 'Akses ditolak: pengguna belum masuk.', 'register_team_to_competition menolak panggilan anonim'
);

select * from finish();
rollback;
