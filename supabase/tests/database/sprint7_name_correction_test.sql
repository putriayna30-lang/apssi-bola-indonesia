begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(7);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('71000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint7-athlete@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('71000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint7-provincial@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('71000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sprint7-regional@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set full_name = 'Nama Lama Resmi' where id = '71000000-0000-4000-8000-000000000001';
insert into public.user_roles (user_id, role) values
	('71000000-0000-4000-8000-000000000002', 'pssi_provincial_admin'),
	('71000000-0000-4000-8000-000000000003', 'pssi_regional_admin');
insert into public.football_ids (id, user_id, code, status)
values ('72000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001', 'BID-2026-SPRINT7', 'active');

set local role authenticated;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000001', true);
select lives_ok(
	$$select public.submit_name_correction_request('Nama Baru Resmi', 'Perubahan nama berdasarkan akta pengadilan yang sah.', 'legal-corrections/71000000-0000-4000-8000-000000000001/akta.pdf')$$,
	'verified athlete can submit a legal name correction request'
);
select is(
	(select current_name from public.name_correction_requests where user_id = '71000000-0000-4000-8000-000000000001'),
	'Nama Lama Resmi',
	'name correction stores the original profile name'
);
select throws_ok(
	$$select public.submit_name_correction_request('Nama Lama Resmi', 'Nama sama dengan nama lama.', 'legal-corrections/71000000-0000-4000-8000-000000000001/akta.pdf')$$,
	'22023',
	'Nama baru tidak boleh sama dengan nama saat ini.',
	'name correction rejects an unchanged name'
);

select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000003', true);
select throws_ok(
	$$select public.review_name_correction_request((select id from public.name_correction_requests where user_id = '71000000-0000-4000-8000-000000000001'), 'approved', 'setujui', null)$$,
	'42501',
	'Hanya Admin Provinsi atau Admin Platform yang dapat memproses koreksi nama.',
	'regional admin cannot approve name correction'
);

select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000002', true);
select lives_ok(
	$$select public.review_name_correction_request((select id from public.name_correction_requests where user_id = '71000000-0000-4000-8000-000000000001'), 'approved', 'Akta telah diverifikasi', null)$$,
	'provincial admin can approve name correction'
);
select is(
	(select full_name from public.profiles where id = '71000000-0000-4000-8000-000000000001'),
	'Nama Baru Resmi',
	'approved correction updates the profile name despite integrity lock'
);
select is(
	(select status from public.name_correction_requests where user_id = '71000000-0000-4000-8000-000000000001'),
	'approved',
	'approved correction request is persisted'
);

select * from finish();
rollback;
