begin;
select plan(3);

select has_table('public', 'player_transfers', 'Tabel player_transfers tersedia');

select ok(
	exists (
		select 1 from pg_policies
		where schemaname = 'public'
			and tablename = 'player_transfers'
			and policyname = 'players and guardians read their own transfers'
	),
	'Kebijakan RLS players and guardians read their own transfers terdaftar'
);

select is(
	(select count(*) from pg_policies where schemaname = 'public' and tablename = 'player_transfers'),
	2::bigint,
	'Tabel player_transfers memiliki tepat 2 kebijakan SELECT (pengurus klub dan atlet/wali)'
);

select * from finish();
rollback;
