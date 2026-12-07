begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(9);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('61000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint6-active@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('61000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint6-pending@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.football_ids set status = 'active', issued_at = now()
where user_id = '61000000-0000-4000-8000-000000000001';

create temporary table sprint6_codes as
select user_id, code from public.football_ids
where user_id in ('61000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002');
create temporary table sprint6_token (payload jsonb);
grant select on sprint6_codes to authenticated, anon;
grant select, insert on sprint6_token to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
insert into sprint6_token select public.get_my_dynamic_qr_token();
select ok(((select payload ->> 'token' from sprint6_token) ~ '^[0-9a-f]{24}$'), 'active owner receives a 96-bit HMAC token');
select is((select payload ->> 'status' from sprint6_token), 'active', 'dynamic token payload carries the current active status');
select ok((select (payload ->> 'expires_in')::integer between 1 and 30 from sprint6_token), 'token payload expires within the 30-second window');
select is(
	(select is_live_token_valid from public.verify_football_id_v2(
		(select code from sprint6_codes where user_id = '61000000-0000-4000-8000-000000000001'),
		(select payload ->> 'token' from sprint6_token),
		(select (payload ->> 'window')::bigint from sprint6_token)
	)),
	true,
	'public verifier accepts the matching live token'
);
select is(
	(select is_live_token_valid from public.verify_football_id_v2(
		(select code from sprint6_codes where user_id = '61000000-0000-4000-8000-000000000001'),
		(select payload ->> 'token' from sprint6_token),
		(select (payload ->> 'window')::bigint - 2 from sprint6_token)
	)),
	false,
	'public verifier rejects a token outside the previous-window tolerance'
);
select ok(
	not has_column_privilege('authenticated', 'public.football_ids', 'qr_security_salt', 'SELECT'),
	'authenticated users cannot read the per-ID HMAC salt'
);
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
select ok(
	(select public.get_my_dynamic_qr_token() -> 'token') = 'null'::jsonb,
	'pending owner receives no dynamic token'
);
reset role;

update public.football_ids set status = 'suspended'
where user_id = '61000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
select ok(
	(select public.get_my_dynamic_qr_token() -> 'token') = 'null'::jsonb,
	'suspended owner receives no dynamic token'
);
reset role;

set local role anon;
select is(
	(select verification_mode from public.verify_football_id_v2(
		(select code from sprint6_codes where user_id = '61000000-0000-4000-8000-000000000001')
	)),
	'inactive_id',
	'public verifier returns only inactive status mode for a suspended ID'
);
reset role;

select * from finish();
rollback;