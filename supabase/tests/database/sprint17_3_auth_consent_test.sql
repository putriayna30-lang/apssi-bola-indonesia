begin;
select plan(5);

select has_table('public', 'consents', 'Tabel public.consents harus terpasang.');
select has_column('public', 'consents', 'consent_type', 'Kolom consent_type harus ada.');
select has_column('public', 'consents', 'terms_version', 'Kolom terms_version harus ada.');
select has_function('public', 'record_auth_consent', array['text', 'text'], 'RPC record_auth_consent harus ada.');
prepare test_anon_consent as select public.record_auth_consent('data_processing', 'v1.0');
select throws_ok('test_anon_consent', '42501', '%Hanya pengguna terautentikasi%', 'Panggilan anonim wajib ditolak 42501.');

select * from finish();
rollback;
