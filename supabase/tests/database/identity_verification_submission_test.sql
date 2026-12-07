begin;
select plan(8);

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) values (
  'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204',
  'authenticated',
  'authenticated',
  'identity-submission-test@example.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{"full_name":"Pengguna Uji"}'::jsonb,
  now(),
  now()
);

set local request.jwt.claim.sub = 'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204';

create temporary table submitted_identity (id uuid not null);
insert into submitted_identity
select public.submit_identity_verification(
  'ktp',
  null,
  'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204/' || gen_random_uuid() || '-document.pdf',
  null,
  'Pengguna Uji',
  '2000-01-01',
  'Kota Makassar'
);

select ok((select id is not null from submitted_identity), 'RPC returns the submitted verification ID');
select is(
  (select status from public.identity_verifications where id = (select id from submitted_identity)),
  'under_review',
  'a successful submission enters under_review'
);
select ok(
  exists (
    select 1 from public.governance_approvals
    where entity_type = 'identity_verification'
      and entity_id = (select id from submitted_identity)
      and requester_id = 'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204'
      and target_scope = 'platform'
      and scope_city_id = 'Kota Makassar'
      and status = 'pending'
  ),
  'submission creates a pending platform approval for the selected city'
);
select throws_ok(
  $$select public.submit_identity_verification(
    'ktp', null,
    'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204/' || gen_random_uuid() || '-document.pdf',
    null, 'Pengguna Uji', '2000-01-01', 'Kota Makassar'
  )$$,
  '23505',
  'Pengajuan identitas masih aktif',
  'a second submission is rejected while under_review'
);
select is(
  (select status::text from public.football_ids where user_id = 'f7d4be01-8f63-4fdb-8fe1-0ce69c23b204'),
  'pending',
  'identity submission does not activate the Football ID'
);
select ok(
  not has_table_privilege('authenticated', 'public.identity_verifications', 'INSERT')
  and not has_table_privilege('authenticated', 'public.identity_verifications', 'UPDATE'),
  'authenticated users cannot bypass the submission RPC with direct table writes'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.submit_identity_verification(text,text,text,text,text,date,text)',
    'EXECUTE'
  ),
  'anonymous users cannot execute the submission RPC'
);
select ok(
  not exists (
    select 1
    from pg_proc
    where oid = 'public.submit_identity_verification(text,text,text,text,text,date,text)'::regprocedure
      and proargnames && array['status', 'user_id', 'verified_by', 'verified_at']::text[]
  ),
  'the RPC accepts no client-controlled status or verification ownership fields'
);

select * from finish();
rollback;