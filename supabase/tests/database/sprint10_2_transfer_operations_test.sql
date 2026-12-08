begin;
select plan(5);

select has_function('public', 'expire_concluded_loans', array['uuid'], 'Fungsi expire_concluded_loans harus terpasang');

prepare anon_expire as select public.expire_concluded_loans();
select throws_ok('anon_expire', '42501', 'Tidak terautentikasi.', 'Panggilan anonim ke expire_concluded_loans harus ditolak');

select has_function('public', 'request_player_transfer', array['uuid', 'uuid', 'uuid', 'text', 'integer', 'text', 'text', 'date', 'date', 'uuid', 'text'], 'Fungsi request_player_transfer harus memiliki signature lengkap');

select function_privs_are(
  'public', 'expire_concluded_loans', array['uuid'], 'authenticated', array['EXECUTE'],
  'Authenticated harus memiliki izin execute pada expire_concluded_loans'
);

select function_privs_are(
  'public', 'expire_concluded_loans', array['uuid'], 'anon', array[]::text[],
  'Anonim tidak boleh memiliki izin execute pada expire_concluded_loans'
);

select * from finish();
rollback;
