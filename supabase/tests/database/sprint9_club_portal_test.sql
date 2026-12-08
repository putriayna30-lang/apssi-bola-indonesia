begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(14);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint9-manager-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('a1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint9-manager-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('a1000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sprint9-player-one@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('a1000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'sprint9-player-two@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('a1000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'sprint9-minor@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set full_name = 'Pengurus Klub A' where id = 'a1000000-0000-4000-8000-000000000001';
update public.profiles set full_name = 'Pengurus Klub B' where id = 'a1000000-0000-4000-8000-000000000002';
update public.profiles set full_name = 'Pemain Dewasa Satu' where id = 'a1000000-0000-4000-8000-000000000003';
update public.profiles set full_name = 'Pemain Dewasa Dua' where id = 'a1000000-0000-4000-8000-000000000004';
update public.profiles set full_name = 'Andi Rahman' where id = 'a1000000-0000-4000-8000-000000000005';

update public.football_ids set status = 'active'
where user_id in (
	'a1000000-0000-4000-8000-000000000003',
	'a1000000-0000-4000-8000-000000000004',
	'a1000000-0000-4000-8000-000000000005'
);

insert into public.user_roles (user_id, role) values
	('a1000000-0000-4000-8000-000000000001', 'club_manager'),
	('a1000000-0000-4000-8000-000000000002', 'club_manager');

insert into public.organizations (id, name, kind, regency, is_public) values
	('a2000000-0000-4000-8000-000000000001', 'Klub Sprint 9 A', 'club', 'Kota Makassar', true),
	('a2000000-0000-4000-8000-000000000002', 'Klub Sprint 9 B', 'club', 'Kota Makassar', true);
insert into public.organization_memberships (organization_id, user_id, position, status) values
	('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'Manager', 'active'),
	('a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002', 'Manager', 'active');

insert into public.teams (id, organization_id, age_category_id, name) values
	('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', (select id from public.age_categories where code = 'U15'), 'Klub A U-15'),
	('a3000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002', (select id from public.age_categories where code = 'U15'), 'Klub B U-15');

insert into public.identity_verifications (
	id, user_id, document_type, document_file_path, full_name, birth_date, city_id, status, verified_at
) values
	('a4000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003', 'ktp', 'a1000000-0000-4000-8000-000000000003/id.pdf', 'Pemain Dewasa Satu', '1999-01-01', 'Kota Makassar', 'verified', now()),
	('a4000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004', 'ktp', 'a1000000-0000-4000-8000-000000000004/id.pdf', 'Pemain Dewasa Dua', '1999-02-01', 'Kota Makassar', 'verified', now()),
	('a4000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', 'kia', 'a1000000-0000-4000-8000-000000000005/id.pdf', 'Andi Rahman', (current_date - interval '13 years')::date, 'Kota Makassar', 'verified', now());

insert into public.players (id, user_id, football_id, primary_position) values
	('a5000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003', (select id from public.football_ids where user_id = 'a1000000-0000-4000-8000-000000000003'), 'MF'),
	('a5000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004', (select id from public.football_ids where user_id = 'a1000000-0000-4000-8000-000000000004'), 'FW'),
	('a5000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', (select id from public.football_ids where user_id = 'a1000000-0000-4000-8000-000000000005'), 'DF');

insert into public.player_guardians (id, player_id, full_name, relationship, phone, verification_status, verified_at)
values ('a6000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', 'Rahman Wali', 'father', '+6281234567890', 'verified', now());
insert into public.consents (id, user_id, given_by, consent_type, status, relationship, consent_metadata)
values (
	'a7000000-0000-4000-8000-000000000005',
	'a1000000-0000-4000-8000-000000000005',
	'a1000000-0000-4000-8000-000000000005',
	'child_safeguarding_guardian_consent', 'granted', 'parent',
	'{"guardian_name":"Rahman Wali","relationship":"father"}'::jsonb
);

insert into public.player_registrations (id, team_id, player_id, jersey_number, position, status, guardian_consent_id) values
	('a8000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000003', 10, 'MF', 'approved', null),
	('a8000000-0000-4000-8000-000000000002', 'a3000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000004', 11, 'FW', 'pending', null),
	('a8000000-0000-4000-8000-000000000003', 'a3000000-0000-4000-8000-000000000002', 'a5000000-0000-4000-8000-000000000004', 10, 'FW', 'pending', null),
	('a8000000-0000-4000-8000-000000000005', 'a3000000-0000-4000-8000-000000000001', 'a5000000-0000-4000-8000-000000000005', 7, 'DF', 'approved', 'a7000000-0000-4000-8000-000000000005');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select throws_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000002', 'approved', 10, null)$$,
	'23505',
	'Nomor punggung 10 sudah dipakai di tim ini.',
	'nomor punggung ganda pada tim yang sama ditolak'
);
select throws_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000002', 'rejected', null, 'singkat')$$,
	'22023',
	'Alasan penolakan wajib minimal 10 karakter.',
	'penolakan tanpa alasan minimal sepuluh karakter ditolak'
);
select throws_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000002', null, null, null)$$,
	'22023',
	'Tindakan registrasi tidak valid.',
	'action NULL ditolak'
);
select throws_ok(
	$$select public.register_player_to_team('a3000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000005', null, null, null)$$,
	'23505',
	'Pemain sudah memiliki pendaftaran aktif atau menunggu pada tim ini.',
	'pemain yang sama tidak dapat didaftarkan ulang ke tim yang sama'
);
select lives_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000001', 'released', null, null)$$,
	'pengurus dapat melepas pemain yang disetujui'
);
select results_eq(
	$$select status::text, jersey_number from public.player_registrations where id = 'a8000000-0000-4000-8000-000000000001'$$,
	$$values ('released'::text, null::integer)$$,
	'pemain yang dilepas berstatus released dan nomor punggung dikosongkan'
);
select lives_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000005', 'update_jersey', 8, null)$$,
	'pengurus dapat mengganti nomor punggung pemain disetujui'
);
select results_eq(
	$$select jersey_number from public.player_registrations where id = 'a8000000-0000-4000-8000-000000000005'$$,
	$$values (8::integer)$$,
	'nomor punggung pemain tersimpan dengan nilai baru'
);
select lives_ok(
	$$select public.create_club_team('a2000000-0000-4000-8000-000000000001', (select id from public.age_categories where code = 'U13'), 'Klub A U-13 Baru', 'male')$$,
	'pengurus klub dapat membuat tim baru melalui RPC'
);

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
select lives_ok(
	$$select public.approve_player_registration('a8000000-0000-4000-8000-000000000003', 'approved', 10, null)$$,
	'nomor punggung yang sama dapat dipakai pada tim berbeda'
);
select throws_ok(
	$$select * from public.get_club_registration_queue('a2000000-0000-4000-8000-000000000001')$$,
	'42501',
	'Tidak berwenang mengakses antrean organisasi ini.',
	'manajer klub B tidak dapat membaca antrean klub A'
);
select is(
	(select display_name from public.get_public_team_roster('a3000000-0000-4000-8000-000000000001') where jersey_number = 7),
	'A. R.',
	'roster publik menyamarkan nama atlet anak menjadi inisial'
);

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select isnt_empty(
	$$select * from public.get_club_registration_queue('a2000000-0000-4000-8000-000000000001')$$,
	'manajer klub A dapat memuat antrean pemain klubnya dengan profil yang valid'
);
select results_eq(
	$$select pending_count, approved_count from public.get_club_registration_counts('a2000000-0000-4000-8000-000000000001')$$,
	$$values (1::bigint, 1::bigint)$$,
	'hitungan ringkas status pendaftaran akurat'
);

select * from finish();
rollback;
