begin;
select plan(7);

select is(
  (select count(*)::int from public.regencies),
  24,
  '24 Kabupaten/Kota se-Sulawesi Selatan harus terdaftar di master regencies'
);

select is(
  (select count(*)::int from public.organizations where kind = 'pssi' and org_level = 'regional'),
  24,
  '24 Cabang Askab/Askot PSSI harus terdaftar di tabel organizations'
);

select is(
  (select count(*)::int from public.organizations where kind = 'apssi' and org_level = 'regional'),
  24,
  '24 Cabang DPC APSSI Kab/Kota harus terdaftar di tabel organizations'
);

select ok(
  exists (select 1 from public.organizations where code = 'PSSI-SULSEL' and org_level = 'provincial'),
  'Asprov PSSI Sulsel terdaftar sebagai induk provincial PSSI'
);

select ok(
  exists (select 1 from public.organizations where code = 'APSSI-SULSEL' and org_level = 'provincial'),
  'DPD APSSI Sulsel terdaftar sebagai induk provincial APSSI'
);

select is(
  (select count(*)::int from public.get_regional_branches_summary()),
  24,
  'RPC get_regional_branches_summary harus mengembalikan tepat 24 baris wilayah'
);

select ok(
  exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'admin_mandates'
  ),
  'Tabel admin_mandates harus terbuat untuk pencatatan SK resmi'
);

select * from finish();
rollback;
