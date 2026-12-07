begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(16);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin-gowa@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin-bone@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'admin-pssi-prov@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'admin-apssi-bone@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'requester-one@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'requester-two@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'requester-three@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'verified-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 'requester-central@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('10000000-0000-4000-8000-000000000010', 'authenticated', 'authenticated', 'admin-platform@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set regency = 'Kab. Gowa' where id = '10000000-0000-4000-8000-000000000001';
update public.profiles set regency = 'Kab. Bone' where id = '10000000-0000-4000-8000-000000000002';
update public.profiles set regency = 'Kota Makassar' where id = '10000000-0000-4000-8000-000000000003';
update public.profiles set regency = 'Kab. Bone' where id = '10000000-0000-4000-8000-000000000004';

insert into public.user_roles (user_id, role) values
	('10000000-0000-4000-8000-000000000001', 'pssi_regional_admin'),
	('10000000-0000-4000-8000-000000000002', 'pssi_regional_admin'),
	('10000000-0000-4000-8000-000000000003', 'pssi_provincial_admin'),
	('10000000-0000-4000-8000-000000000004', 'apssi_regional_admin'),
	('10000000-0000-4000-8000-000000000010', 'platform_super_admin');

insert into public.identity_verifications (
	id, user_id, document_type, document_number_hash, document_file_path,
	full_name, birth_date, city_id, status, verified_by, verified_at
) values
	('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 'ktp', null,
		'10000000-0000-4000-8000-000000000005/' || gen_random_uuid() || '-document.pdf', 'Pemohon Satu', '2000-01-01', 'Kab. Bone', 'under_review', null, null),
	('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006', 'ktp', repeat('b', 64),
		'10000000-0000-4000-8000-000000000006/' || gen_random_uuid() || '-document.pdf', 'Pemohon Dua', '2000-01-01', 'Kab. Bone', 'under_review', null, null),
	('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007', 'ktp', null,
		'10000000-0000-4000-8000-000000000007/' || gen_random_uuid() || '-document.pdf', 'Pemohon Tiga', '2000-01-01', 'Kab. Bone', 'under_review', null, null),
	('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000008', 'ktp', repeat('b', 64),
		'10000000-0000-4000-8000-000000000008/' || gen_random_uuid() || '-document.pdf', 'Pemilik Terverifikasi', '2000-01-01', 'Kab. Bone', 'verified', '10000000-0000-4000-8000-000000000003', now()),
	('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000009', 'ktp', null,
		'10000000-0000-4000-8000-000000000009/' || gen_random_uuid() || '-document.pdf', 'Pemohon Pusat', '2000-01-01', 'Kota Makassar', 'under_review', null, null);

insert into public.governance_approvals (
	id, entity_type, entity_id, requester_id, target_scope, scope_city_id, status
) values
	('30000000-0000-4000-8000-000000000001', 'identity_verification', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 'pssi_regional', 'Kab. Bone', 'pending'),
	('30000000-0000-4000-8000-000000000002', 'identity_verification', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006', 'pssi_regional', 'Kab. Bone', 'pending'),
	('30000000-0000-4000-8000-000000000003', 'identity_verification', '20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000007', 'pssi_regional', 'Kab. Bone', 'pending'),
	('30000000-0000-4000-8000-000000000004', 'identity_verification', '20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000009', 'platform', 'Kota Makassar', 'pending');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
	$$select public.review_identity_verification('30000000-0000-4000-8000-000000000001', 'approved', null, null)$$,
	'42501',
	'Tidak berwenang meninjau tiket pada instansi atau wilayah ini.',
	'regional admin cannot review another city'
);
select throws_ok(
	$$update public.profiles set regency = 'Kab. Bone' where id = '10000000-0000-4000-8000-000000000001'$$,
	'42501',
	'Wilayah tugas admin hanya dapat diubah oleh administrator platform.',
	'regional admin cannot change their own territory'
);
select is(
	(select count(*)::integer from public.governance_approvals where id = '30000000-0000-4000-8000-000000000001'),
	0,
	'regional reviewer cannot read another city approval'
);
select is(
	(select count(*)::integer from public.identity_verifications where id = '20000000-0000-4000-8000-000000000001'),
	0,
	'regional reviewer cannot read another city identity details'
);
reset role;
select is(
	(select status from public.governance_approvals where id = '30000000-0000-4000-8000-000000000001'),
	'pending',
	'a denied regional decision leaves the ticket pending'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is(
	(select count(*)::integer from public.governance_approvals where id = '30000000-0000-4000-8000-000000000001'),
	1,
	'provincial reviewer can read a regional ticket in its institution'
);
select is(
	(select count(*)::integer from public.identity_verifications where id = '20000000-0000-4000-8000-000000000001'),
	1,
	'provincial reviewer can read identity details in its institution'
);
select lives_ok(
	$$select public.review_identity_verification('30000000-0000-4000-8000-000000000001', 'approved', 'Data sesuai', null)$$,
	'provincial admin can approve a ticket from any city in its institution'
);
reset role;
select is(
	(select status from public.identity_verifications where id = '20000000-0000-4000-8000-000000000001'),
	'verified',
	'approval verifies the identity in the same transaction'
);
select is(
	(select status::text from public.football_ids where user_id = '10000000-0000-4000-8000-000000000005'),
	'active',
	'approval activates the applicant Football ID atomically'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select throws_ok(
	$$select public.review_identity_verification('30000000-0000-4000-8000-000000000003', 'approved', null, null)$$,
	'42501',
	'Tidak berwenang meninjau tiket pada instansi atau wilayah ini.',
	'APSSI regional admin cannot review a PSSI ticket'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is(
	(select count(*)::integer from public.check_identity_duplicate_alerts('20000000-0000-4000-8000-000000000002')),
	1,
	'duplicate alert returns only the other matching applicant'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select throws_ok(
	$$select public.review_identity_verification('30000000-0000-4000-8000-000000000002', 'approved', null, null)$$,
	'42501',
	'Potensi duplikat identitas terdeteksi. Hanya Admin Provinsi yang berwenang memutus verifikasi ini.',
	'regional admin cannot approve a verified document duplicate'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select throws_ok(
	$$select public.review_identity_verification('30000000-0000-4000-8000-000000000003', 'rejected', null, '  ')$$,
	'22023',
	'Alasan penolakan wajib diisi minimal 5 karakter.',
	'rejection without a reason is invalid'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000010', true);
select lives_ok(
	$$select public.assign_identity_verification_scope('30000000-0000-4000-8000-000000000004', 'apssi')$$,
	'platform super admin can assign a central ticket to an institution'
);
reset role;
select is(
	(select target_scope from public.governance_approvals where id = '30000000-0000-4000-8000-000000000004'),
	'apssi_regional',
	'central assignment moves the ticket to the selected regional institution queue'
);

select * from finish();
rollback;