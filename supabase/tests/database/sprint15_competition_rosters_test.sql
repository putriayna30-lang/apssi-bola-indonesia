begin;
select plan(7);

select has_table('public', 'competition_rosters', 'Tabel competition_rosters tersedia');
select has_function('public', 'add_player_to_competition_roster', array['uuid','uuid','integer','text'], 'Fungsi add_player_to_competition_roster terdaftar');
select has_function('public', 'remove_player_from_competition_roster', array['uuid'], 'Fungsi remove_player_from_competition_roster terdaftar');
select has_function('public', 'screen_competition_roster_player', array['uuid','text','text'], 'Fungsi screen_competition_roster_player terdaftar');
select has_function('public', 'get_competition_team_roster', array['uuid'], 'Fungsi get_competition_team_roster terdaftar');
select has_function('public', 'get_available_players_for_competition_roster', array['uuid'], 'Fungsi get_available_players_for_competition_roster terdaftar');

select throws_ok(
  'select public.add_player_to_competition_roster(gen_random_uuid(), gen_random_uuid(), 10, ''FW'')',
  '42501', 'Akses ditolak: pengguna belum masuk.', 'add_player_to_competition_roster menolak panggilan anonim'
);

select * from finish();
rollback;
