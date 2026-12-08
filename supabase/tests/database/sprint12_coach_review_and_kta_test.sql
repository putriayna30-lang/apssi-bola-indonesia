begin;
select plan(5);

select has_function('public', 'get_apssi_license_verification_queue', array['text'], 'Fungsi get_apssi_license_verification_queue terdaftar');
select has_function('public', 'review_coach_license', array['uuid', 'text', 'text', 'text'], 'Fungsi review_coach_license terdaftar');

select throws_ok(
	'select public.get_apssi_license_verification_queue()',
	'42501',
	'Akses ditolak: pengguna belum masuk.',
	'Antrean verifikasi APSSI menolak akses publik anonim'
);

select throws_ok(
	'select public.review_coach_license(gen_random_uuid(), ''verified'')',
	'42501',
	'Akses ditolak: pengguna belum masuk.',
	'Keputusan review_coach_license menolak akses publik anonim'
);

select ok(
	exists (select 1 from pg_proc where proname = 'review_coach_license' and prosecdef = true),
	'review_coach_license berjalan sebagai SECURITY DEFINER'
);

select * from finish();
rollback;
