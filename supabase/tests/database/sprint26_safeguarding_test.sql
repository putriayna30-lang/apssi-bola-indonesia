begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;
select plan(15);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('52600000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sprint26-reporter@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('52600000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sprint26-outsider@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('52600000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sprint26-safeguarding-officer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('52600000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'sprint26-super-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

insert into public.user_roles (user_id, role) values
  ('52600000-0000-4000-8000-000000000003', 'platform_security_admin'),
  ('52600000-0000-4000-8000-000000000004', 'platform_super_admin');

insert into public.safeguarding_reports (
  id, report_number, reporter_user_id, is_anonymous, incident_category,
  reported_person_name, reported_person_role, description
) values
  ('52600000-0000-4000-8000-000000000011', 'SAFEGUARD/202612/52600001', '52600000-0000-4000-8000-000000000001', false, 'bullying', 'Terlapor Satu', 'coach', 'Kronologi laporan pertama untuk pengujian keamanan.'),
  ('52600000-0000-4000-8000-000000000012', 'SAFEGUARD/202612/52600002', null, true, 'neglect', 'Terlapor Dua', 'official', 'Kronologi laporan anonim untuk pengujian keamanan.');

select has_table('public', 'safeguarding_reports', 'the safeguarding report table exists');
select is((select relrowsecurity from pg_class where oid = 'public.safeguarding_reports'::regclass), true, 'row level security is enabled');
select is((select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'safeguarding_reports' and policyname = 'safeguarding_reports_select_policy'), 1, 'the restricted select policy exists');
select ok(not has_table_privilege('anon', 'public.safeguarding_reports', 'SELECT'), 'anon has no report read grant');
select ok(has_table_privilege('authenticated', 'public.safeguarding_reports', 'SELECT'), 'authenticated has the required read grant');
select ok(not has_table_privilege('authenticated', 'public.safeguarding_reports', 'INSERT'), 'authenticated cannot insert reports directly');
select ok(not has_table_privilege('authenticated', 'public.safeguarding_reports', 'UPDATE'), 'authenticated cannot update reports directly');
select ok(not has_table_privilege('authenticated', 'public.safeguarding_reports', 'DELETE'), 'authenticated cannot delete reports directly');
select ok(not has_function_privilege('anon', 'public.submit_safeguarding_report(boolean,text,text,date,text,text,text,uuid,integer,text,text)', 'EXECUTE'), 'anon cannot execute the report submission RPC');
select ok(has_function_privilege('authenticated', 'public.submit_safeguarding_report(boolean,text,text,date,text,text,text,uuid,integer,text,text)', 'EXECUTE'), 'authenticated can execute the report submission RPC');

set local role authenticated;
select set_config('request.jwt.claim.sub', '52600000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.safeguarding_reports), 1, 'a named reporter sees only their own report');
select set_config('request.jwt.claim.sub', '52600000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.safeguarding_reports), 0, 'an unrelated authenticated user sees no reports');
select set_config('request.jwt.claim.sub', '52600000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.safeguarding_reports), 2, 'the safeguarding officer role can review all reports');
select set_config('request.jwt.claim.sub', '52600000-0000-4000-8000-000000000004', true);
select is((select count(*)::integer from public.safeguarding_reports), 2, 'the platform super admin can review all reports');
reset role;

set local role anon;
select throws_ok(
  $$select * from public.safeguarding_reports$$,
  '42501',
  null,
  'anon cannot read safeguarding reports'
);

select * from finish();
rollback;