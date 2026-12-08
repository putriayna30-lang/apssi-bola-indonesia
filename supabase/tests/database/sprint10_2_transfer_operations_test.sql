begin;
select plan(9);

-- 1. Verifikasi instalasi fungsi
select has_function('public', 'expire_concluded_loans', array['uuid'], 'Fungsi expire_concluded_loans terpasang');
select has_function('public', 'request_player_transfer', array['uuid', 'uuid', 'uuid', 'text', 'integer', 'text', 'text', 'date', 'date', 'uuid', 'text'], 'Fungsi request_player_transfer memiliki signature lengkap');

-- 2. Hak akses fungsi
select function_privs_are(
  'public', 'expire_concluded_loans', array['uuid'], 'authenticated', array['EXECUTE'],
  'Authenticated memiliki izin execute pada expire_concluded_loans'
);
select function_privs_are(
  'public', 'expire_concluded_loans', array['uuid'], 'anon', array[]::text[],
  'Anonim tidak boleh memiliki izin execute pada expire_concluded_loans'
);

-- 3. Anonymous call ditolak
prepare anon_expire as select public.expire_concluded_loans();
select throws_ok('anon_expire', '42501', 'Tidak terautentikasi.', 'Panggilan anonim ke expire_concluded_loans harus ditolak');

-- 4. Unauthenticated request_player_transfer ditolak
prepare anon_req as select public.request_player_transfer(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'permanent');
select throws_ok('anon_req', '42501', 'Tidak terautentikasi.', 'Panggilan anonim ke request_player_transfer harus ditolak');

-- 5. Simulasi otorisasi & proteksi celah wewenang global
DO $$
declare
  v_test_user uuid := gen_random_uuid();
begin
  insert into public.profiles (id, full_name, email)
  values (v_test_user, 'Pengguna Uji Biasa', 'test_user@example.com');

  perform set_config('request.jwt.claim.sub', v_test_user::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
end;
$$;

-- 6. Pengguna biasa yang memanggil expire_concluded_loans(null) harus ditolak
prepare user_global_expire as select public.expire_concluded_loans(null);
select throws_ok(
  'user_global_expire',
  '42501',
  'Hanya administrator provinsi atau sistem yang berwenang menjalankan kedaluwarsa untuk seluruh organisasi.',
  'Celah wewenang tertutup: pengguna non-admin dilarang menjalankan kedaluwarsa global'
);

-- 7. Pengguna biasa yang memanggil expire_concluded_loans(org_id) tanpa membership harus ditolak
prepare user_unauth_org_expire as select public.expire_concluded_loans(gen_random_uuid());
select throws_ok(
  'user_unauth_org_expire',
  '42501',
  'Tidak memiliki wewenang mengelola organisasi ini.',
  'Pengguna tanpa jabatan pengurus dilarang menjalankan kedaluwarsa organisasi lain'
);

-- 8. Validasi tanggal loan masa lampau pada request_player_transfer
prepare invalid_past_loan as select public.request_player_transfer(
  gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
  'loan', 10, 'FW', 'Turnamen Uji',
  (current_date - interval '10 days')::date,
  (current_date - interval '2 days')::date
);
select throws_ok(
  'invalid_past_loan',
  '22023',
  'Masa peminjaman tidak boleh berakhir di masa lampau.',
  'Peminjaman dengan tanggal berakhir di masa lampau ditolak'
);

select * from finish();
rollback;
