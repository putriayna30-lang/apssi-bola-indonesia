begin;
set local role postgres;
select plan(3);

select ok(
  has_function('public', 'remove_match_event', array['uuid'])
  and has_function_privilege('authenticated', 'public.remove_match_event(uuid)', 'EXECUTE'),
  'RPC remove_match_event tersedia dan dapat dieksekusi authenticated'
);

select ok(
  pg_get_functiondef('public.remove_match_event(uuid)'::regprocedure) like '%Hanya panitia penyelenggara yang berhak menghapus kejadian pertandingan%',
  'remove_match_event menerapkan guard hak wewenang panitia'
);

select ok(
  pg_get_functiondef('public.remove_match_event(uuid)'::regprocedure) like '%insert into public.audit_logs%',
  'remove_match_event mencatat audit log penghapusan kejadian'
);

select * from finish();
rollback;
