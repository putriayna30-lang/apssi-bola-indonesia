drop policy if exists "public read matches" on public.matches;
drop policy if exists "public read lineups" on public.match_lineups;
drop policy if exists "public read match events" on public.match_events;
revoke select on public.matches, public.match_lineups, public.match_events from anon;