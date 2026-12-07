begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(5);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('81000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint8-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('81000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint8-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.user_roles (user_id, role)
values ('81000000-0000-4000-8000-000000000002', 'pssi_provincial_admin');

insert into public.data_access_logs (
	accessor_user_id, target_user_id, access_type, access_reason, resource_path, metadata
) values (
	'81000000-0000-4000-8000-000000000002',
	'81000000-0000-4000-8000-000000000001',
	'view_identity_document',
	'Verifikasi KTP pemohon Football ID',
	'81000000-0000-4000-8000-000000000001/document.pdf',
	'{"expires_seconds":60}'::jsonb
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000001', true);
select lives_ok(
	$$select public.request_phone_verification_otp('081234567890')$$,
	'owner can request an OTP for their own Indonesian phone'
);
select throws_ok(
	$$select public.request_phone_verification_otp('081234567890')$$,
	'42900',
	'Terlalu sering meminta OTP. Coba lagi setelah 60 detik.',
	'second OTP request within 60 seconds is rate limited'
);
select throws_ok(
	$$select public.verify_phone_verification_otp('+62811234567890', '123456')$$,
	'22023',
	'Kode OTP tidak ditemukan atau sudah kedaluwarsa.',
	'user cannot verify an OTP ticket belonging to another phone'
);
select is(
	(select count(*)::integer from public.get_my_data_access_logs()),
	1,
	'data subject can read their own access log through the PDP RPC'
);
select set_config('request.jwt.claim.sub', '81000000-0000-4000-8000-000000000002', true);
select is(
	(select count(*)::integer from public.get_my_data_access_logs()),
	0,
	'admin cannot use PDP transparency RPC to read a subject log belonging to another user'
);

select * from finish();
rollback;
