begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(26);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('51000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint5-child-no-guardian@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('51000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint5-child-with-guardian@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('51000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sprint5-adult@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('51000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'sprint5-admin-gowa@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('51000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'sprint5-admin-bone@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('51000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'sprint5-admin-prov@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set regency = 'Kab. Gowa' where id = '51000000-0000-4000-8000-000000000004';
update public.profiles set regency = 'Kab. Bone' where id = '51000000-0000-4000-8000-000000000005';
insert into public.user_roles (user_id, role) values
	('51000000-0000-4000-8000-000000000004', 'pssi_regional_admin'),
	('51000000-0000-4000-8000-000000000005', 'pssi_regional_admin'),
	('51000000-0000-4000-8000-000000000006', 'pssi_provincial_admin');

create temporary table sprint5_submissions (user_id uuid primary key, verification_id uuid not null);
grant select on sprint5_submissions to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000001', true);
select throws_ok(
	$$select public.submit_identity_verification(
		'kia', repeat('a', 64), '51000000-0000-4000-8000-000000000001/' || gen_random_uuid() || '-document.pdf',
		null, 'Atlet Tanpa Wali', (current_date - interval '17 years')::date, 'Kab. Bone'
	)$$,
	'22023',
	'Atlet di bawah 18 tahun wajib menyertakan persetujuan wali sah',
	'the legacy seven-argument RPC cannot bypass minor consent'
);
select is((select count(*)::integer from public.identity_verifications where user_id = '51000000-0000-4000-8000-000000000001'), 0, 'a rejected minor submission leaves no identity ticket');

select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000002', true);
select set_config('request.headers', '{"user-agent":"sprint5-pgtap","x-forwarded-for":"198.51.100.25"}', true);
insert into sprint5_submissions
select '51000000-0000-4000-8000-000000000002', public.submit_identity_verification_safeguarded(
	'kia', repeat('b', 64), '51000000-0000-4000-8000-000000000002/' || gen_random_uuid() || '-document.pdf',
	null, 'Atlet Dengan Wali', (current_date - interval '17 years')::date, 'Kab. Bone',
	'Nama Wali', 'mother', '08123456789',
	'51000000-0000-4000-8000-000000000002/' || gen_random_uuid() || '-guardian.pdf', true
);
select ok((select verification_id is not null from sprint5_submissions where user_id = '51000000-0000-4000-8000-000000000002'), 'a complete minor submission returns its verification ID');
select is((select count(*)::integer from public.player_guardians where player_id = '51000000-0000-4000-8000-000000000002'), 1, 'the minor has a primary guardian record');
select is((select count(*)::integer from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent' and status = 'granted'), 1, 'the RPC records one granted child-safeguarding consent');
select is((select relationship from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 'parent', 'parent consent relationship satisfies the consent schema');
select is((select consent_metadata ->> 'relationship' from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 'mother', 'consent metadata retains the specific family relationship');
select is((select terms_version from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 'v1.0', 'consent terms version is recorded');
select is((select consent_metadata ->> 'terms_version' from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 'v1.0', 'consent metadata repeats the terms version');
select is((select consent_metadata ->> 'guardian_phone' from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), '08123456789', 'guardian phone is stored only in consent and guardian records');
select is((select ip_address from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), '198.51.100.25', 'consent stores request IP metadata');
select is((select user_agent from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 'sprint5-pgtap', 'consent stores request user-agent metadata');

select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000003', true);
select lives_ok(
	$$select public.submit_identity_verification_safeguarded(
		'ktp', null, '51000000-0000-4000-8000-000000000003/' || gen_random_uuid() || '-document.pdf',
		null, 'Pemohon Dewasa', (current_date - interval '18 years')::date, 'Kota Makassar'
	)$$,
	'an adult can submit through the legacy-compatible RPC'
);
select is((select count(*)::integer from public.consents where user_id = '51000000-0000-4000-8000-000000000003' and consent_type = 'data_processing' and relationship = 'self'), 1, 'an adult receives a self data-processing consent');

select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000001', true);
select throws_ok(
	$$select public.submit_identity_verification_safeguarded(
		'ktp', null, '51000000-0000-4000-8000-000000000001/' || gen_random_uuid() || '-document.pdf',
		null, 'Atlet Dengan KTP', (current_date - interval '17 years')::date, 'Kab. Bone',
		'Nama Wali', 'father', '08123456789',
		'51000000-0000-4000-8000-000000000001/' || gen_random_uuid() || '-guardian.pdf', true
	)$$,
	'22023',
	'Pemohon di bawah 18 tahun wajib menggunakan dokumen identitas anak.',
	'a minor cannot submit an adult KTP document type'
);
select throws_ok(
	$$select public.submit_identity_verification(
		'kia', null, '51000000-0000-4000-8000-000000000001/' || gen_random_uuid() || '-document.pdf',
		null, 'Atlet Tanpa Bukti', (current_date - interval '17 years')::date, 'Kab. Bone',
		'Nama Wali', 'father', '08123456789', null, true
	)$$,
	'22023',
	'Path dokumen bukti perwalian tidak valid.',
	'a minor cannot submit without family relationship evidence'
);

select ok(
	not has_table_privilege('authenticated', 'public.consents', 'INSERT')
	and not has_table_privilege('authenticated', 'public.consents', 'UPDATE')
	and not has_table_privilege('authenticated', 'public.player_guardians', 'INSERT')
	and not has_table_privilege('authenticated', 'public.player_guardians', 'UPDATE'),
	'authenticated clients cannot directly write or mutate consent and guardian records'
);
reset role;

update public.governance_approvals
set target_scope = 'pssi_regional', scope_city_id = 'Kab. Bone'
where entity_type = 'identity_verification'
	and entity_id = (select verification_id from sprint5_submissions where user_id = '51000000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000004', true);
select is((select count(*)::integer from public.player_guardians where player_id = '51000000-0000-4000-8000-000000000002'), 0, 'regional admin outside the child regency cannot read guardian contact data');
select set_config('request.jwt.claim.sub', '51000000-0000-4000-8000-000000000005', true);
select is((select count(*)::integer from public.player_guardians where player_id = '51000000-0000-4000-8000-000000000002'), 1, 'regional admin for the assigned regency can read guardian contact data');
select is((select count(*)::integer from public.consents where user_id = '51000000-0000-4000-8000-000000000002' and consent_type = 'child_safeguarding_guardian_consent'), 1, 'authorized regional reviewer can read safeguarding consent');
select throws_ok(
	$$select public.review_identity_verification(
		(select id from public.governance_approvals where entity_id = (select verification_id from sprint5_submissions where user_id = '51000000-0000-4000-8000-000000000002')),
		'approved', 'Persetujuan langsung', null
	)$$,
	'42501',
	'Persetujuan atlet anak wajib melalui pemeriksaan safeguarding.',
	'the generic review RPC cannot approve a minor without safeguarding review'
);
select throws_ok(
	$$select public.review_minor_identity_verification(
		(select id from public.governance_approvals where entity_id = (select verification_id from sprint5_submissions where user_id = '51000000-0000-4000-8000-000000000002')),
		null, true, false
	)$$,
	'22023',
	'Checklist safeguarding belum lengkap.',
	'minor review rejects an incomplete admin checklist'
);
select lives_ok(
	$$select public.review_minor_identity_verification(
		(select id from public.governance_approvals where entity_id = (select verification_id from sprint5_submissions where user_id = '51000000-0000-4000-8000-000000000002')),
		'Pemeriksaan dokumen selesai', true, true
	)$$,
	'the authorized minor review RPC approves after both safeguarding checks'
);
select is((select verification_status from public.player_guardians where player_id = '51000000-0000-4000-8000-000000000002'), 'verified', 'successful minor approval marks the guardian verified');
select is((select count(*)::integer from public.audit_logs where table_name = 'player_guardians' and record_id = (select id from public.player_guardians where player_id = '51000000-0000-4000-8000-000000000002') and action = 'STATUS_CHANGE'), 1, 'guardian verification status is audited');
reset role;

select ok(
	not has_table_privilege('anon', 'public.consents', 'SELECT')
	and not has_table_privilege('anon', 'public.player_guardians', 'SELECT'),
	'anonymous public endpoints have no table privileges for child safeguarding data'
);

select * from finish();
rollback;