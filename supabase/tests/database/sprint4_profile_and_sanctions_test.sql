begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(21);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('41000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint4-reg-gowa@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint4-reg-bone@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sprint4-prov-pssi@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'sprint4-prov-apssi@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'sprint4-athlete-gowa@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'sprint4-athlete-bone@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'sprint4-coach@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000008', 'authenticated', 'authenticated', 'sprint4-old-duplicate@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('41000000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 'sprint4-new-duplicate@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set regency = 'Kab. Gowa' where id in ('41000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000005');
update public.profiles set regency = 'Kab. Bone' where id in ('41000000-0000-4000-8000-000000000002', '41000000-0000-4000-8000-000000000006', '41000000-0000-4000-8000-000000000007');
insert into public.user_roles (user_id, role) values
	('41000000-0000-4000-8000-000000000001', 'pssi_regional_admin'),
	('41000000-0000-4000-8000-000000000002', 'pssi_regional_admin'),
	('41000000-0000-4000-8000-000000000003', 'pssi_provincial_admin'),
	('41000000-0000-4000-8000-000000000004', 'apssi_provincial_admin'),
	('41000000-0000-4000-8000-000000000005', 'player'),
	('41000000-0000-4000-8000-000000000006', 'player'),
	('41000000-0000-4000-8000-000000000007', 'coach');

create temporary table sprint4_fids as
select user_id, id, code from public.football_ids
where user_id in (
	'41000000-0000-4000-8000-000000000005',
	'41000000-0000-4000-8000-000000000006',
	'41000000-0000-4000-8000-000000000007',
	'41000000-0000-4000-8000-000000000009'
);
grant select on sprint4_fids to authenticated;
update public.football_ids set status = 'active' where user_id in (
	'41000000-0000-4000-8000-000000000005',
	'41000000-0000-4000-8000-000000000006',
	'41000000-0000-4000-8000-000000000007'
);

insert into public.identity_verifications (
	id, user_id, document_type, document_number_hash, document_file_path,
	full_name, birth_date, city_id, status, verified_at
) values
	('42000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000005', 'ktp', repeat('a', 64),
		'41000000-0000-4000-8000-000000000005/' || gen_random_uuid() || '-document.pdf', 'Atlet Gowa', '2000-01-01', 'Kab. Gowa', 'verified', now()),
	('42000000-0000-4000-8000-000000000002', '41000000-0000-4000-8000-000000000008', 'ktp', repeat('b', 64),
		'41000000-0000-4000-8000-000000000008/' || gen_random_uuid() || '-document.pdf', 'Akun Lama', '2000-01-01', 'Kab. Bone', 'verified', now()),
	('42000000-0000-4000-8000-000000000003', '41000000-0000-4000-8000-000000000009', 'ktp', repeat('b', 64),
		'41000000-0000-4000-8000-000000000009/' || gen_random_uuid() || '-document.pdf', 'Pengajuan Baru', '2000-01-01', 'Kab. Bone', 'under_review', null);
insert into public.governance_approvals (
	id, entity_type, entity_id, requester_id, target_scope, scope_city_id, status
) values (
	'43000000-0000-4000-8000-000000000001', 'identity_verification', '42000000-0000-4000-8000-000000000003',
	'41000000-0000-4000-8000-000000000009', 'pssi_regional', 'Kab. Bone', 'pending'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000005', true);
select throws_ok(
	$$update public.profiles set full_name = 'Nama Diubah' where id = '41000000-0000-4000-8000-000000000005'$$,
	'42501',
	'Nama profil telah diverifikasi dan dikunci sesuai dokumen resmi. Perubahan nama hanya dapat diajukan melalui prosedur koreksi administrasi.',
	'verified profile owner cannot change their legal name'
);
select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000006', true);
select throws_ok(
	$$update public.profiles set full_name = 'Nama Diubah' where id = '41000000-0000-4000-8000-000000000006'$$,
	'42501',
	'Nama profil telah diverifikasi dan dikunci sesuai dokumen resmi. Perubahan nama hanya dapat diajukan melalui prosedur koreksi administrasi.',
	'active Football ID also locks the owner profile name'
);

select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000001', true);
select lives_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000005'), 'suspended', 'Investigasi disiplin resmi', null)$$,
	'regional admin suspends a Football ID in their own regency'
);
select is((select status::text from public.football_ids where user_id = '41000000-0000-4000-8000-000000000005'), 'suspended', 'the regional suspension is persisted');
select throws_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000006'), 'suspended', 'Investigasi disiplin resmi', null)$$,
	'42501',
	'Tidak berwenang mengelola Football ID pada instansi atau wilayah ini.',
	'regional admin cannot suspend an ID from another regency'
);
select is((select status::text from public.football_ids where user_id = '41000000-0000-4000-8000-000000000006'), 'active', 'a denied cross-regency suspension leaves the ID active');
select throws_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000005'), 'revoked', 'Pelanggaran disiplin resmi', null)$$,
	'42501',
	'Pencabutan permanen hanya dapat dilakukan Admin Provinsi atau Admin Platform.',
	'regional admin cannot revoke an ID'
);
select throws_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000005'), 'active', 'singkat', null)$$,
	'22023',
	'Alasan resmi wajib diisi minimal 10 karakter.',
	'sanction reason shorter than ten characters is rejected'
);

select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000003', true);
select lives_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000006'), 'revoked', 'Keputusan komisi disiplin', 'BA-001')$$,
	'provincial admin revokes an ID from any regency'
);
select is((select status::text from public.football_ids where user_id = '41000000-0000-4000-8000-000000000006'), 'revoked', 'provincial revocation is persisted');
select throws_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000007'), 'suspended', 'Keputusan disiplin resmi', null)$$,
	'42501',
	'Tidak berwenang mengelola Football ID pada instansi atau wilayah ini.',
	'PSSI provincial admin cannot manage APSSI coach IDs'
);

select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000004', true);
select lives_ok(
	$$select public.manage_football_id_status((select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000007'), 'suspended', 'Keputusan disiplin resmi', null)$$,
	'APSSI provincial admin can manage coach IDs'
);

select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000002', true);
select throws_ok(
	$$select count(*) from public.get_duplicate_investigation_details('42000000-0000-4000-8000-000000000003')$$,
	'42501',
	'Investigasi duplikasi hanya dapat diakses Admin Provinsi instansi terkait.',
	'regional admin cannot access duplicate investigation details'
);
select set_config('request.jwt.claim.sub', '41000000-0000-4000-8000-000000000003', true);
select is(
	(select count(*)::integer from public.get_duplicate_investigation_details('42000000-0000-4000-8000-000000000003')),
	2,
	'provincial admin receives the current and matching duplicate verification'
);
select throws_ok(
	$$select public.resolve_identity_duplicate('42000000-0000-4000-8000-000000000003', '42000000-0000-4000-8000-000000000002', 'replace_and_archive_old', 'singkat')$$,
	'22023',
	'Justifikasi berita acara wajib diisi minimal 10 karakter.',
	'duplicate resolution requires a ten-character justification'
);
select lives_ok(
	$$select public.resolve_identity_duplicate('42000000-0000-4000-8000-000000000003', '42000000-0000-4000-8000-000000000002', 'replace_and_archive_old', 'Hasil investigasi resmi')$$,
	'provincial admin can replace and archive a verified duplicate account'
);
reset role;

select is((select status from public.identity_verifications where id = '42000000-0000-4000-8000-000000000002'), 'rejected', 'old verified identity is archived by status');
select is((select status::text from public.football_ids where user_id = '41000000-0000-4000-8000-000000000008'), 'suspended', 'old Football ID is suspended, not deleted');
select is((select status from public.identity_verifications where id = '42000000-0000-4000-8000-000000000003'), 'verified', 'new identity is verified by the replacement decision');
select is((select status::text from public.football_ids where user_id = '41000000-0000-4000-8000-000000000009'), 'active', 'new Football ID is activated atomically');
select is(
	(select new_data ->> 'reason' from public.audit_logs
	 where record_id = (select id from sprint4_fids where user_id = '41000000-0000-4000-8000-000000000006')
		and new_data ->> 'reason' = 'Keputusan komisi disiplin'
	 order by created_at desc limit 1),
	'Keputusan komisi disiplin',
	'official sanction reason is retained in the audit log'
);

select * from finish();
rollback;