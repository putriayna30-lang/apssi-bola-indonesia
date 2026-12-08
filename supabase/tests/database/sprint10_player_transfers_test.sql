begin;
select plan(7);

select has_function('public', 'cancel_player_transfer', ARRAY['uuid', 'text'], 'cancel_player_transfer function exists');

select function_returns(
	'public',
	'get_public_team_roster',
	ARRAY['uuid'],
	'table(jersey_number integer, position text, display_name text, is_loan boolean, loan_end_date date)',
	'get_public_team_roster returns loan metadata'
);

select throws_ok(
	$$ select public.request_player_transfer(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'permanent') $$,
	'42501',
	'Authentication required',
	'Unauthenticated request_player_transfer is rejected'
);

select throws_ok(
	$$ select public.cancel_player_transfer(gen_random_uuid(), 'Batal') $$,
	'42501',
	'Authentication required',
	'Unauthenticated cancel_player_transfer is rejected'
);

select throws_ok(
	$$ select public.approve_player_transfer_origin(gen_random_uuid(), 'approved') $$,
	'42501',
	'Authentication required',
	'Unauthenticated approve_player_transfer_origin is rejected'
);

select throws_ok(
	$$ select * from public.lookup_player_for_transfer(gen_random_uuid(), 'BID-TEST') $$,
	'42501',
	'Authentication required',
	'Unauthenticated lookup_player_for_transfer is rejected'
);

select throws_ok(
	$$ select * from public.get_club_transfers_queue(gen_random_uuid(), 'incoming') $$,
	'42501',
	'Authentication required',
	'Unauthenticated get_club_transfers_queue is rejected'
);

select * from finish();
rollback;
