begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(4);

insert into auth.users (
	id, aud, role, email, encrypted_password, email_confirmed_at,
	raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
	('91000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'fase2-no-fid@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('91000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'fase2-adult@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('91000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'fase2-manager-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
	('91000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'fase2-manager-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.user_roles (user_id, role) values
	('91000000-0000-4000-8000-000000000003', 'club_manager'),
	('91000000-0000-4000-8000-000000000004', 'club_manager');

insert into public.organizations (id, name, kind, regency, is_public)
values
	('92000000-0000-4000-8000-000000000001', 'Klub A', 'club', 'Kota Makassar', true),
	('92000000-0000-4000-8000-000000000002', 'Klub B', 'club', 'Kota Makassar', true);

insert into public.organization_memberships (organization_id, user_id, position, status) values
	('92000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000003', 'Manager', 'active'),
	('92000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000004', 'Manager', 'active');

insert into public.teams (id, organization_id, age_category_id, name)
select '93000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001', id, 'Klub A U-12'
from public.age_categories where code = 'U12';
insert into public.teams (id, organization_id, age_category_id, name)
select '93000000-0000-4000-8000-000000000002', '92000000-0000-4000-8000-000000000002', id, 'Klub B U-12'
from public.age_categories where code = 'U12';

insert into public.football_ids (id, user_id, code, status)
values ('94000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000002', 'BID-2026-FASE2-ADULT', 'active');

insert into public.identity_verifications (
	id, user_id, document_type, document_file_path, full_name, birth_date, city_id, status, verified_at
) values
	('95000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000002', 'ktp', '91000000-0000-4000-8000-000000000002/document.pdf', 'Pemain Dewasa', '1985-06-01', 'Kota Makassar', 'verified', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000001', true);
select throws_ok(
	$$select public.register_player_to_team('93000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000001', null, 'MF', null)$$,
	'42501',
	'Pendaftaran ditolak: Football ID pemain belum aktif.',
	'player without active Football ID is rejected'
);

select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000002', true);
select throws_ok(
	$$select public.register_player_to_team('93000000-0000-4000-8000-000000000001', '91000000-0000-4000-8000-000000000002', 10, 'MF', null)$$,
	'22023',
	'Ineligible age category: usia pemain melebihi batas kategori.',
	'over-age player is rejected by category age limit'
);

select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000004', true);
select lives_ok(
	$$select public.register_player_to_team('93000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000002', 12, 'MF', null)$$,
	'manager B can register adult player to team B'
);

select set_config('request.jwt.claim.sub', '91000000-0000-4000-8000-000000000003', true);
select throws_ok(
	$$select public.approve_player_registration((select id from public.player_registrations where team_id = '93000000-0000-4000-8000-000000000002'), 'approved', 12)$$,
	'42501',
	'Tidak berwenang menyetujui registrasi tim ini.',
	'manager A cannot approve registration on team B'
);

select * from finish();
rollback;
