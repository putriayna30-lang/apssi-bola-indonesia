begin;
select plan(5);

select has_table('storage', 'buckets', 'Tabel storage.buckets tersedia');
select results_eq(
  $$ select id, public, file_size_limit from storage.buckets where id = 'mandate-documents' $$,
  $$ values ('mandate-documents'::text, false, 5242880::bigint) $$,
  'Bucket mandate-documents terdaftar sebagai privat dengan batas 5MB'
);

select policies_are(
  'storage',
  'objects',
  array[
    'identity documents owner read',
    'identity documents admin read',
    'identity documents owner upload',
    'coach certificate apssi review read',
    'coaches upload certificate files',
    'coaches read own certificate files',
    'referee upload certificate files',
    'referee certificate pssi review read',
    'mandate documents admin upload',
    'mandate documents authorized read'
  ],
  'Kebijakan RLS storage.objects mencakup mandate-documents'
);

select has_index('public', 'admin_mandates', 'idx_admin_mandates_user_status', 'Indeks admin_mandates user-status tersedia');
select has_index('public', 'coaches', 'idx_coaches_verification_status', 'Indeks coaches verification status tersedia');

select * from finish();
rollback;
