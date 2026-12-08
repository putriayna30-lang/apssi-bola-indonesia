-- Sprint 16.1: DSP integrity, saved lineup support, and public match detail grants

drop function if exists public.get_competition_team_roster(uuid);

create or replace function public.get_competition_team_roster(_competition_team_id uuid)
returns table (
	roster_id uuid,
	player_id uuid,
	full_name text,
	jersey_number integer,
	"position" text,
	position_name text,
	roster_source text,
	birth_date date,
	player_age integer,
	football_id_code text,
	screening_status text,
	screening_notes text,
	screened_at timestamptz
)
language sql security definer set search_path = public
as $$
	select
		cr.id as roster_id,
		p.id as player_id,
		prof.full_name,
		cr.jersey_number,
		cr.position as "position",
		cr.position as position_name,
		cr.roster_source::text,
		iv.birth_date,
		extract(year from age(c.start_date, iv.birth_date))::integer as player_age,
		fi.code as football_id_code,
		cr.screening_status::text,
		cr.screening_notes,
		cr.screened_at
	from public.competition_rosters cr
	join public.competition_teams ct on ct.id = cr.competition_team_id
	join public.competitions c on c.id = ct.competition_id
	join public.players p on p.id = cr.player_id
	join public.profiles prof on prof.id = p.user_id
	join public.football_ids fi on fi.id = p.football_id
	join lateral (
		select iv_sub.birth_date
		from public.identity_verifications iv_sub
		where iv_sub.user_id = p.user_id and iv_sub.status = 'verified'
		order by iv_sub.verified_at desc nulls last
		limit 1
	) iv on true
	where cr.competition_team_id = _competition_team_id
	order by cr.jersey_number;
$$;

revoke all on function public.get_competition_team_roster(uuid) from public, anon;
grant execute on function public.get_competition_team_roster(uuid) to authenticated;
grant execute on function public.get_match_detail(uuid) to anon, authenticated;
grant execute on function public.get_competition_standings(uuid) to anon, authenticated;
