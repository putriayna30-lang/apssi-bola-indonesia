begin;
select plan(4);

select has_function('public', 'get_competition_team_roster', array['uuid'], 'get_competition_team_roster should exist');
select function_privs_are('public', 'get_competition_team_roster', array['uuid'], 'authenticated', array['EXECUTE'], 'authenticated can execute roster query');
select function_privs_are('public', 'get_match_detail', array['uuid'], 'anon', array['EXECUTE'], 'anon can execute get_match_detail');
select function_privs_are('public', 'get_competition_standings', array['uuid'], 'anon', array['EXECUTE'], 'anon can execute get_competition_standings');

select * from finish();
rollback;
