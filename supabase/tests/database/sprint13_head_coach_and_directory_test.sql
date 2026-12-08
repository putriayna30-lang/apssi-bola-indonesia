begin;
select plan(5);

select has_table('public', 'coaching_careers', 'Tabel coaching_careers tersedia');
select has_function('public', 'assign_team_head_coach', array['uuid', 'uuid'], 'Fungsi assign_team_head_coach terdaftar');
select has_function('public', 'get_public_coaches_directory', array['text', 'text', 'text', 'integer'], 'Fungsi get_public_coaches_directory terdaftar');

select throws_ok(
	'select public.assign_team_head_coach(gen_random_uuid(), gen_random_uuid())',
	'42501',
	'Akses ditolak: pengguna belum masuk.',
	'assign_team_head_coach menolak akses anonim'
);

select ok(
	exists (select 1 from pg_proc where proname = 'get_public_coaches_directory' and prosecdef = true),
	'get_public_coaches_directory berjalan sebagai SECURITY DEFINER'
);

select * from finish();
rollback;
