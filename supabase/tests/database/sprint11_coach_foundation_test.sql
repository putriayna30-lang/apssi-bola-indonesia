begin;
select plan(6);

select has_table('public', 'coaches', 'Tabel coaches tersedia');
select has_table('public', 'coach_licenses', 'Tabel coach_licenses tersedia');

select has_function('public', 'register_coach_profile', array['text', 'text', 'integer'], 'Fungsi register_coach_profile terdaftar');
select has_function('public', 'submit_coach_license', array['uuid', 'public.coach_license_level', 'text', 'text', 'text', 'text', 'date', 'date'], 'Fungsi submit_coach_license terdaftar');

select throws_ok(
	'select public.register_coach_profile()',
	'42501',
	'Akses ditolak: pengguna belum masuk.',
	'register_coach_profile menolak eksekusi tanpa otentikasi'
);

select is(
	(select count(*) from storage.buckets where id = 'coach-certificates'),
	1::bigint,
	'Bucket privat coach-certificates berhasil dibuat'
);

select * from finish();
rollback;
